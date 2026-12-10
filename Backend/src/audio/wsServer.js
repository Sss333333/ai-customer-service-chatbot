import { WebSocketServer } from "ws";

/**
 * 挂载一个 WebSocket 子服务器（noServer 模式）到共享的 HTTP server。
 * 仅负责连接升级与路径匹配的公共样板；业务逻辑（会话、认证、消息处理）
 * 由调用点在 onConnection 里自行实现，本层不碰。
 *
 * @param {import("http").Server} server 共享的 HTTP server
 * @param {string[]} paths 允许的路径，严格相等匹配（含 /api/ 别名）
 * @param {(ws: WebSocket, req: import("http").IncomingMessage, url: URL) => void} onConnection
 * @returns {WebSocketServer}
 */
export function attachWebSocketServer(server, paths, onConnection) {
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    let url;
    try {
      url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    } catch {
      // 畸形 URL：及时销毁连接，避免悬挂。
      // 原 asr 用 socket.destroy()，live-ai/human 用 return（连接会悬挂直到客户端超时）。
      // 统一为 socket.destroy()，后者对畸形 URL 更干净；这是唯一的、文档化的微小行为改进。
      socket.destroy();
      return;
    }

    if (!paths.includes(url.pathname)) {
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req, url);
    });
  });

  return wss;
}
