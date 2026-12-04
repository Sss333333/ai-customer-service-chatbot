import { HttpsProxyAgent } from "https-proxy-agent";

const BASE_URL =
  process.env.GEMINI_LIVE_WEBSOCKET_BASE_URL ||
  "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent";

/** Build the Gemini Live BidiGenerateContent websocket URL for an API key. */
export function getGeminiWsUrl(apiKey) {
  const base = BASE_URL.replace(/\/+$/, "");
  return `${base}?key=${encodeURIComponent(apiKey)}`;
}

/**
 * Create a proxy agent for a Gemini Live connection.
 * Called per connection — never cache it as a module-level singleton.
 * `logTag` keeps the two callers distinguishable in production logs.
 */
export function getGeminiProxyAgent(logTag) {
  const proxyUrl =
    process.env.HTTPS_PROXY ||
    process.env.HTTP_PROXY ||
    process.env.ALL_PROXY ||
    "";
  if (!proxyUrl) return undefined;
  try {
    return new HttpsProxyAgent(proxyUrl);
  } catch (err) {
    console.warn(`${logTag} ProxyAgent init skipped:`, err?.message || err);
    return undefined;
  }
}

/** Build the realtime audio frame sent to Gemini Live (16kHz PCM16 -> base64). */
export function buildRealtimeAudioFrame(pcm16) {
  return JSON.stringify({
    realtimeInput: {
      audio: {
        data: Buffer.from(pcm16).toString("base64"),
        mimeType: "audio/pcm;rate=16000",
      },
    },
  });
}
