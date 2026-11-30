# Nova — AI 3D 数字人智能客服前端

[English](./README.md) | **简体中文**

React 19 + Vite + Tailwind CSS 单页应用，提供**客户端客服主页（`/`）**（含浏览器端 WebGL 3D 高斯泼溅数字人、流式多模态对话与结构化 ERP/RAG 卡片、全双工实时语音通话）以及**三栏跨语言实时语音同传人工坐席工作台（`/agent`）**。

产品功能介绍与界面展示请查看[根目录 README](../README.zh-CN.md)，后端文档见[后端 README](../Backend/README.zh-CN.md)。

---

## 目录结构与代码说明

```text
Frontend/
├── public/                        # 静态资源、批号位置指引图 (/guidance) 与 3D 头像默认缩略图
├── src/
│   ├── App.jsx                    # 客户端客服主页 (/)
│   ├── pages/
│   │   └── AgentConsole.jsx       # 三栏人工坐席工作台 (/agent)
│   ├── components/
│   │   ├── AvatarPanel.jsx        # 左侧 3D WebGL 舞台与 Features & Tips 功能指引栏
│   │   ├── ToolResultCard.jsx     # 可展开数据库/ERP 追踪胶囊与订单/库存/工单结构化卡片
│   │   └── VoiceInputButton.jsx   # 按住说话流式语音识别按钮与实时字幕浮层
│   ├── hooks/
│   │   ├── useLamAvatar.js        # 连接 /ws/lam-client/:sessionId，驱动 3DGS 渲染与 30fps 口型同步
│   │   ├── useAudioPlayer.js      # 维护 /ws/tts 热备连接，3D 模式暂停时通过 MediaSource 降级播放
│   │   ├── useLiveCall.js         # 基于 /ws/live-ai 的 Gemini Live 全双工实时语音通话（支持打断）
│   │   ├── useRealtimeAsr.js      # 16kHz PCM 麦克风采集与 /ws/asr 流式语音转写
│   │   ├── useAudioRecorder.js    # 音频录制辅助 Hook
│   │   └── useHumanCall.js        # 客户端与 /agent 坐席端的 1 对 1 /ws/human 实时同传与文字通道
│   └── utils/
│       ├── api.js                 # 预签名 S3 直传、音频转写与 /api/avatar/interrupt 调用封装
│       ├── image.js               # 前端图片压缩（用于多模态视觉理解）
│       ├── audioWav.js            # WAV 音频编解码工具
│       └── humanPcmAudio.js       # 人工通话 PCM 音频采集与播放工具
└── vite.config.js                 # Vite 开发服务器与 API/WebSocket 反向代理配置
```

### 核心模块说明
- **`src/App.jsx`（客户端客服主页 `/`）**：基于 `@ai-sdk/react`（`useChat` + `DefaultChatTransport`）构建流式对话界面，集成推理过程、可展开 RAG/ERP 查询追踪胶囊、S3 附件直传、免按键 `Voice Call` 及 `Speak to Specialist` 人工转接。
- **`src/pages/AgentConsole.jsx`（人工坐席工作台 `/agent`）**：三栏式坐席界面，包含来电队列管理、一键快捷话术、**英文客户 ⇄ 中文坐席**双向实时语音同传与双语字幕、**AI Handoff Summary** 及自动提取的 **Case Context**（`SO-…`、`SKU-…`、`CASE…`）。
- **`src/components/AvatarPanel.jsx`**：30fps WebGL 3D 高斯泼溅数字人舞台（支持滚轮缩放、连接/暂停切换至纯语音降级、实时声波反馈）与常驻 **Features & Tips** 指引栏；首帧加载完成后自动截取正脸缩略图作为聊天头像。

---

## 核心依赖与作用 (`Frontend/package.json`)

| 模块 | 类别 | 使用作用 |
| :--- | :--- | :--- |
| `react` / `react-dom` | 运行时 | React 19 UI 框架，构建客户端客服页（`/`）与人工坐席三栏工作台（`/agent`） |
| `@ai-sdk/react` / `ai` | 运行时 | Vercel AI SDK（`useChat`、`DefaultChatTransport`），处理 `/chat` SSE 流式文本、推理状态与多步工具调用渲染 |
| `gaussian-splat-renderer-for-lam` | 运行时 | 浏览器端 WebGL 3D 高斯泼溅渲染引擎，加载 LAM `.zip` 角色包并驱动 30fps ARKit 面部表情与口型同步 |
| `streamdown` | 运行时 | 流式 Markdown 渲染器，平滑渲染大模型实时吐出的富文本、列表与链接 |
| `lucide-react` | 运行时 | 线性图标库，用于对话操作、语音状态、工单卡片与坐席工作台图标 |
| `clsx` / `tailwind-merge` / `class-variance-authority` / `tailwindcss-animate` | 运行时 | Tailwind 样式类名合并、组件变体管理与微交互动效 |
| `vite` / `@vitejs/plugin-react` | 开发构建 | 前端开发服务器（含 API/WS 代理）与生产打包构建 |
| `tailwindcss` / `postcss` / `autoprefixer` | 开发构建 | 原子化 CSS 样式框架与浏览器前缀编译 |

---

## 环境要求

- **Node.js** `>= 20.x`
- 已启动的后端服务（默认监听 `http://127.0.0.1:8080`，详见[后端 README](../Backend/README.zh-CN.md)）

---

## 本地运行

```bash
cd Frontend
npm install
npm run dev
```

浏览器打开：
- **客户端客服主页**：`http://localhost:5173/`
- **人工坐席三栏工作台**：`http://localhost:5173/agent`

> 本地开发时请保持 `VITE_API_BASE` 为空，使请求通过 Vite 开发代理转发至本地后端。

---

## 环境变量与开发代理

本地开发时，[vite.config.js](./vite.config.js) 会自动将以下路径代理至 `http://127.0.0.1:8080`（可通过 `VITE_BACKEND_PROXY_TARGET` 覆盖）：

| 路径 | 目标 | WebSocket |
| :--- | :--- | :--- |
| `/chat` | `http://127.0.0.1:8080` | 否 |
| `/upload-url` | `http://127.0.0.1:8080` | 否 |
| `/avatar` | `http://127.0.0.1:8080` | 否 |
| `/api` | `http://127.0.0.1:8080` | 是 |
| `/lam` | `http://127.0.0.1:8080` | 否 |
| `/readiness` | `http://127.0.0.1:8080` | 否 |
| `/ws/lam-client` | `http://127.0.0.1:8080` | 是 |
| `/ws` | `http://127.0.0.1:8080` | 是 |

可选环境变量（如配置在 `Frontend/.env.local` 中）：
- `VITE_BACKEND_PROXY_TARGET` — 覆盖 Vite 开发代理的目标后端地址（默认 `http://127.0.0.1:8080`）。
- `VITE_API_BASE` — 前后端跨域独立部署时指定后端域名（默认为空字符串，走同源请求）。WebSocket Hook 会基于该值自动推导 `wss://` 地址，例如 `VITE_API_BASE=https://api.example.com` 会生成 `wss://api.example.com/ws/asr`。
- `VITE_AVATAR_BASE` — 若 LAM 3D 数字人服务与主后端分开部署，用于单独指定其服务地址。

---

## 构建与部署

```bash
cd Frontend

# 打包生产静态资源至 dist/
npm run build

# 本地预览生产构建结果
npm run preview
```

前端为纯静态 SPA，可部署至任意静态文件服务、对象存储或 CDN：

1. 执行 `npm run build` 生成 `dist/` 目录。
2. 发布 `dist/` 中的静态文件。
3. 配置 **SPA 回退规则（Fallback）**，将 `/agent` 等前端路由重写返回 `index.html`。
4. 若前后端部署在不同域名，请在构建前设置 `VITE_API_BASE`，并确认后端的 `PUBLIC_FRONTEND_URL` 与 CORS 配置允许前端域名访问。
5. 确保网关、反向代理或 CDN 正确转发 `/ws/*` 和 `/api/*` 的 WebSocket Upgrade 请求。
6. **安全提示**：切勿在前端环境变量中存放任何 API 密钥，所有敏感凭证必须留在后端环境中。
