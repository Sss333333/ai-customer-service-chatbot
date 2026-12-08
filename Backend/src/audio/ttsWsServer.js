import {
  createDashScopeTtsStream,
  isDashScopeTtsEnabled,
} from "./dashscopeTts.js";
import { sanitizeTextForTTS } from "./sanitizer.js";
import { extractSentences } from "./sentenceSplitter.js";
import {
  hasLamClient,
  sendAvatarAudioBuffer,
  sendAvatarInterrupt,
  sendAvatarSpeechEnd,
  sendAvatarSpeechStart,
} from "../avatar/lamService.js";

/**
 * sessionId -> { turnId: number, activeAbort?: () => void }
 * 每个前端会话（caseRef）共享一个递增 turnId，用于管理 3D 数字人 TTS 旁路轮次与打断。
 */
const sessions = new Map();

function getOrCreateSession(sessionId) {
  let entry = sessions.get(sessionId);
  if (!entry) {
    entry = { turnId: 0, activeAbort: null };
    sessions.set(sessionId, entry);
  }
  return entry;
}

/**
 * 主动打断某个会话当前轮次的语音合成与数字人播报
 */
export function interruptTtsSession(sessionId, { notifyAvatar = true } = {}) {
  if (!sessionId) return;
  const entry = sessions.get(sessionId);
  if (entry) {
    entry.turnId++;
    if (typeof entry.activeAbort === "function") {
      try { entry.activeAbort(); } catch {}
      entry.activeAbort = null;
    }
  }
  if (notifyAvatar) {
    sendAvatarInterrupt(sessionId).catch(() => {});
  }
}

/** 从流式累积文本中剥离 <think> 思考过程，避免误读 */
function stripThinkTags(raw, isFinal) {
  let text = raw.replace(/<think>[\s\S]*?<\/think>/g, "");
  const openThink = text.indexOf("<think>");
  if (openThink !== -1) text = text.slice(0, openThink);
  if (!isFinal) {
    const lt = text.lastIndexOf("<");
    if (lt !== -1 && text.indexOf(">", lt) === -1) text = text.slice(0, lt);
  }
  return text;
}

/**
 * 为一次 /chat 回复创建 3D 数字人 TTS 旁路通道（阿里云百炼 DashScope qwen-audio-3.1-tts-flash）：
 * 接收 LLM 文本增量 -> 后端切句 -> 双向流式 WebSocket 直出 24kHz PCM -> 进程内直推 LAM 数字人
 * 未开启数字人或 LAM 未连接时直接返回 null（不再提供 /ws/tts 纯音频兜底）。
 */
export function createTtsSideChannel(
  sessionId,
  { useAvatar = false } = {}
) {
  if (!sessionId || !useAvatar || !isDashScopeTtsEnabled() || !hasLamClient(sessionId)) {
    return null;
  }

  const entry = getOrCreateSession(sessionId);
  const turnId = ++entry.turnId;
  const speechId = `${sessionId}:${turnId}`;

  let avatarStarted = false;
  let dashStream = null;
  let dashAvatarInitPromise = null;
  let dashAudioChain = Promise.resolve();

  const isActive = () => {
    const cur = sessions.get(sessionId);
    return Boolean(cur && cur.turnId === turnId && hasLamClient(sessionId));
  };

  entry.activeAbort = () => {
    if (dashStream) {
      const s = dashStream;
      dashStream = null;
      s.abort();
    }
  };

  let rawBuffer = "";
  let offset = 0;
  let emitted = 0;
  let finished = false;

  const ensureDashAvatarStream = () => {
    if (dashStream) return dashStream;
    if (!hasLamClient(sessionId)) return null;

    dashAvatarInitPromise = sendAvatarSpeechStart(sessionId, speechId, "pcm24k", {
      sliceMs: 600,
    }).then((ok) => {
      if (ok) avatarStarted = true;
      return ok;
    });

    dashStream = createDashScopeTtsStream({
      format: "pcm",
      sampleRate: 24000,
      onAudioChunk: (pcmChunk) => {
        if (!isActive()) {
          dashStream?.abort();
          return;
        }
        dashAudioChain = dashAudioChain
          .then(async () => {
            if (!isActive()) return;
            const ok = dashAvatarInitPromise ? await dashAvatarInitPromise : avatarStarted;
            if (!ok || !isActive()) return;
            await sendAvatarAudioBuffer(sessionId, pcmChunk);
          })
          .catch((err) => {
            console.warn(`[TTS-DashScope] Avatar audio forward error (${sessionId}):`, err?.message || err);
          });
      },
      onError: (err) => {
        console.warn(`[TTS-DashScope] Stream error (${sessionId}):`, err?.message || err);
      },
    });

    return dashStream;
  };

  const enqueueSentence = (sentenceText) => {
    const clean = sanitizeTextForTTS(sentenceText);
    if (!clean || !isActive()) return;

    const stream = ensureDashAvatarStream();
    if (stream) {
      stream.sendText(clean);
    }
  };

  const processText = (isFinal) => {
    if (!isActive()) return;
    const speakable = stripThinkTags(rawBuffer, isFinal);
    const { sentences, nextOffset } = extractSentences(speakable, offset, {
      final: isFinal,
      firstChunk: emitted === 0,
    });
    offset = nextOffset;
    emitted += sentences.length;
    for (const s of sentences) {
      enqueueSentence(s);
    }
  };

  return {
    pushDelta(delta) {
      if (finished || !delta || !isActive()) return;
      rawBuffer += delta;
      processText(false);
    },
    finish() {
      if (finished) return;
      finished = true;
      processText(true);
      Promise.resolve()
        .then(async () => {
          if (!isActive()) return;
          if (dashStream) {
            const stream = dashStream;
            dashStream = null;
            await stream.finish().catch((err) => {
              console.warn(`[TTS-DashScope] finish error (${sessionId}):`, err?.message || err);
            });
            await dashAudioChain.catch(() => {});
            if (isActive() && avatarStarted) {
              await sendAvatarSpeechEnd(sessionId, speechId);
            }
          } else if (avatarStarted) {
            await sendAvatarSpeechEnd(sessionId, speechId);
          }
        })
        .catch((err) => {
          console.warn(`[TTS] finish error (${sessionId}):`, err?.message || err);
        });
    },
    abort() {
      finished = true;
      if (sessions.get(sessionId)?.turnId === turnId) {
        interruptTtsSession(sessionId, { notifyAvatar: avatarStarted });
      }
    },
  };
}
