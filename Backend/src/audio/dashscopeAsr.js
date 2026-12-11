import crypto from "crypto";
import { WebSocket } from "ws";
import { getWsProxyAgent } from "./proxy.js";

const DASHSCOPE_WS_ENDPOINT = "wss://dashscope.aliyuncs.com/api-ws/v1/inference";
export const DEFAULT_DASHSCOPE_ASR_MODEL = "qwen-audio-3.1-asr-flash-streaming";

export class DashScopeAsrClient {
  constructor(apiKey, model) {
    this.apiKey = (apiKey || "").trim() || (process.env.DASHSCOPE_API_KEY || "").trim();
    this.model = model || process.env.DASHSCOPE_ASR_MODEL || DEFAULT_DASHSCOPE_ASR_MODEL;
    this.endpoint = DASHSCOPE_WS_ENDPOINT;
    this.sampleRate = 16000;
  }

  _buildWsOptions() {
    const wsOptions = {
      headers: {
        Authorization: `Bearer ${this.apiKey}`
      }
    };

    const agent = getWsProxyAgent();
    if (agent) {
      wsOptions.agent = agent;
    }

    return wsOptions;
  }

  /**
   * 创建实时双向流式转写会话（用于前端按住说话实时出字幕）
   * @param {{
   *   onStarted?: () => void,
   *   onTranscript?: (payload: { text: string, isFinal: boolean }) => void,
   *   onFinished?: (payload: { text: string }) => void,
   *   onError?: (err: Error) => void
   * }} handlers
   */
  createRealtimeSession(handlers = {}) {
    if (!this.apiKey || this.apiKey.startsWith("your-")) {
      throw new Error("语音识别不可用：DASHSCOPE_API_KEY 未配置或仍为占位值");
    }

    const { onStarted, onTranscript, onFinished, onError } = handlers;
    const taskId = crypto.randomUUID().replace(/-/g, "");
    const ws = new WebSocket(this.endpoint, this._buildWsOptions());

    let fullText = "";
    let lastSentence = "";
    let taskStarted = false;
    let finishRequested = false;
    let isEnded = false;
    const pendingChunks = [];

    const safeError = (err) => {
      if (isEnded) return;
      isEnded = true;
      try { ws.close(); } catch {}
      onError?.(err instanceof Error ? err : new Error(String(err)));
    };

    const sendFinishTask = () => {
      if (ws.readyState !== WebSocket.OPEN) return;
      ws.send(JSON.stringify({
        header: {
          action: "finish-task",
          task_id: taskId,
          streaming: "duplex"
        },
        payload: {
          input: {}
        }
      }));
    };

    ws.on("open", () => {
      ws.send(JSON.stringify({
        header: {
          action: "run-task",
          task_id: taskId,
          streaming: "duplex"
        },
        payload: {
          task_group: "audio",
          task: "asr",
          function: "recognition",
          model: this.model,
          parameters: {
            format: "pcm",
            sample_rate: this.sampleRate,
            semantic_punctuation_enabled: true
          },
          input: {}
        }
      }));
    });

    ws.on("message", (data) => {
      let resp;
      try {
        resp = JSON.parse(data.toString());
      } catch {
        return;
      }

      const header = resp?.header || {};
      const event = header.event;

      if (event === "task-started") {
        taskStarted = true;
        while (pendingChunks.length > 0 && ws.readyState === WebSocket.OPEN) {
          ws.send(pendingChunks.shift());
        }
        onStarted?.();
        if (finishRequested) {
          sendFinishTask();
        }
        return;
      }

      if (event === "task-failed" || header.error_message) {
        if (header.error_code === "NO_VALID_AUDIO_ERROR") {
          return safeError(new Error("未检测到有效语音输入，请靠近麦克风重新说话"));
        }
        return safeError(new Error(`百炼 ASR 错误 [${header.error_code || "FAIL"}]: ${header.error_message}`));
      }

      if (event === "result-generated") {
        const sentence = resp?.payload?.output?.sentence;
        if (sentence) {
          if (sentence.sentence_end) {
            if (sentence.text) {
              fullText += sentence.text;
            }
            lastSentence = "";
          } else {
            lastSentence = sentence.text || "";
          }
          onTranscript?.({
            text: (fullText + lastSentence).trim(),
            isFinal: false
          });
        }
        return;
      }

      if (event === "task-finished") {
        if (!isEnded) {
          isEnded = true;
          try { ws.close(); } catch {}
          if (lastSentence) {
            fullText += lastSentence;
            lastSentence = "";
          }
          onFinished?.({ text: fullText.trim() });
        }
      }
    });

    ws.on("error", (err) => {
      safeError(new Error(`WebSocket error: ${err.message}`));
    });

    ws.on("close", () => {
      if (!isEnded) {
        const combined = (fullText + lastSentence).trim();
        if (combined) {
          isEnded = true;
          onFinished?.({ text: combined });
        } else {
          safeError(new Error("Connection closed before transcription completed"));
        }
      }
    });

    return {
      sendAudio(chunk) {
        if (isEnded || finishRequested || !chunk || chunk.length === 0) return;
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        if (!taskStarted) {
          // 缓存握手期间的前几帧音频，避免开头吞字（上限约 5 秒）
          if (pendingChunks.length < 50) {
            pendingChunks.push(buf);
          }
          return;
        }
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(buf);
        }
      },
      finish() {
        if (isEnded || finishRequested) return;
        finishRequested = true;
        if (taskStarted) {
          sendFinishTask();
        }
      },
      close() {
        if (!isEnded) {
          isEnded = true;
          try { ws.close(); } catch {}
        }
      }
    };
  }
}
