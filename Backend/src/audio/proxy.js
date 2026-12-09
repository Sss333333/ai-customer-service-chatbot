/**
 * 仅供 DashScope WebSocket 使用的代理工具（src/audio/proxy.js）。
 *
 * 导出 getWsProxyAgent()：
 * - 只读 process.env.HTTPS_PROXY（优先）或 process.env.HTTP_PROXY；
 *   不读 ALL_PROXY，不读小写变体，不做 trim；
 * - 有值则每次调用都 new 一个 HttpsProxyAgent 并返回（不缓存，保持原有
 *   每连接独立代理的语义）；无值则返回 undefined；
 * - 代理创建失败时静默返回 undefined，不抛错、不打日志（与 dashscope
 *   现有行为一致）。
 *
 * 定位说明：此文件仅服务 DashScope ASR/TTS WebSocket 连接，放在 src/audio/
 * 是为了天然限制适用范围。不要把它顺手合并到其他代理实现：
 *   - openrouter.js / embeddingAndRecall.js 用 undici ProxyAgent +
 *     setGlobalDispatcher（全局一次性 dispatcher，读 ALL_PROXY，副作用不同）；
 *   - geminiLiveTransport.js 有自己的 getGeminiProxyAgent(logTag)，它还读
 *     ALL_PROXY 并打 warn，语义不同；
 *   - downloadModel.js 有自己的本地 dispatcher。
 * 合并到上面任一处都会改变行为，不属于本轮（零行为变更）。
 */
import { HttpsProxyAgent } from "https-proxy-agent";

export function getWsProxyAgent() {
  const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
  if (!proxyUrl) {
    return undefined;
  }
  try {
    return new HttpsProxyAgent(proxyUrl);
  } catch {}
  return undefined;
}
