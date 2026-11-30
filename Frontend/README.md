# Nova — AI 3D Digital Human Customer Service Frontend

**English** | [简体中文](./README.zh-CN.md)

React 19 + Vite + Tailwind CSS single-page application powering the **Customer Support Portal (`/`)** (in-browser WebGL 3D Gaussian Splatting Digital Human, streaming multimodal chat & structured ERP/RAG cards, full-duplex voice calls) and the **3-column live voice translation Specialist Workspace (`/agent`)**.

For product overview and feature showcase, see the [root README](../README.md). For backend documentation, see [Backend README](../Backend/README.md).

---

## Directory Structure & Code Architecture

```text
Frontend/
├── public/                        # Static assets, batch label guides (/guidance) & 3D avatar thumbnail
├── src/
│   ├── App.jsx                    # Customer Support Portal main view (/)
│   ├── pages/
│   │   └── AgentConsole.jsx       # 3-column Specialist Workspace (/agent)
│   ├── components/
│   │   ├── AvatarPanel.jsx        # 3D WebGL avatar stage & Features/Tips sidebar
│   │   ├── ToolResultCard.jsx     # Expandable DB/ERP trace pills & Order/Stock/Case structured cards
│   │   └── VoiceInputButton.jsx   # Hold-to-speak streaming ASR button & live caption popover
│   ├── hooks/
│   │   ├── useLamAvatar.js        # Connects /ws/lam-client/:sessionId, renders 3DGS & 30fps lip-sync
│   │   ├── useAudioPlayer.js      # Hot-standby /ws/tts + MediaSource (MSE) audio fallback
│   │   ├── useLiveCall.js         # Full-duplex Gemini Live voice call over /ws/live-ai with barge-in
│   │   ├── useRealtimeAsr.js      # 16kHz PCM microphone capture & DashScope /ws/asr dictation
│   │   ├── useAudioRecorder.js    # Audio recording helper hook
│   │   └── useHumanCall.js        # 1-on-1 customer-to-specialist /ws/human translation & text channel
│   └── utils/
│       ├── api.js                 # Pre-signed S3 upload helper, audio transcription & /api/avatar/interrupt
│       ├── image.js               # Client-side image compression for multimodal vision
│       ├── audioWav.js            # WAV encoding/decoding helper
│       └── humanPcmAudio.js       # PCM audio capture & playback helper for human calls
└── vite.config.js                 # Vite dev server & HTTP/WebSocket proxy configuration
```

### Key Modules
- **`src/App.jsx` — Customer Support Portal (`/`)**: Main conversational workspace built with `@ai-sdk/react` (`useChat` + `DefaultChatTransport`), combining streaming Markdown responses, expandable RAG/ERP tool trace pills, direct S3 attachment uploads, hands-free `Voice Call`, and `Speak to Specialist` escalation.
- **`src/pages/AgentConsole.jsx` — Specialist Workspace (`/agent`)**: 3-column live agent console featuring incoming call queue management, quick-reply templates, bidirectional real-time voice translation (`EN ⇄ zh-Hans`) with bilingual captions, **AI Handoff Summary**, and extracted **Case Context** (`SO-…`, `SKU-…`, `CASE…`).
- **`src/components/AvatarPanel.jsx`**: Live 30fps WebGL 3D Gaussian Splatting stage (zoom, connect/disconnect toggle to audio-only fallback, speaking waveform) and persistent **Features & Tips** sidebar; automatically captures a portrait thumbnail on initial WebGL load.

---

## Dependencies & Roles (`Frontend/package.json`)

| Package | Scope | Role |
| :--- | :--- | :--- |
| `react` / `react-dom` | Runtime | React 19 UI framework powering `/` and `/agent` |
| `@ai-sdk/react` / `ai` | Runtime | Vercel AI SDK (`useChat`, `DefaultChatTransport`) for `/chat` SSE text streaming, reasoning, and multi-step tool UI state |
| `gaussian-splat-renderer-for-lam` | Runtime | In-browser WebGL 3D Gaussian Splatting renderer for LAM `.zip` avatars with 30fps ARKit blendshape lip-sync |
| `streamdown` | Runtime | Streaming Markdown renderer for smoothly displaying incremental LLM text, lists, and links |
| `lucide-react` | Runtime | Icon set used across chat actions, voice controls, structured ERP cards, and the specialist console |
| `clsx` / `tailwind-merge` / `class-variance-authority` / `tailwindcss-animate` | Runtime | Conditional class merging, component variant styling, and UI transition animations |
| `vite` / `@vitejs/plugin-react` | Dev/Build | Local dev server (with HTTP/WS proxy to backend) and production SPA bundler |
| `tailwindcss` / `postcss` / `autoprefixer` | Dev/Build | Utility-first CSS framework and vendor-prefix build pipeline |

---

## Prerequisites

- **Node.js** `>= 20.x`
- Running backend server (defaults to `http://127.0.0.1:8080`, see [Backend README](../Backend/README.md))

---

## Local Development

```bash
cd Frontend
npm install
npm run dev
```

Open in your browser:
- **Customer Support Portal**: `http://localhost:5173/`
- **Specialist Workspace**: `http://localhost:5173/agent`

> Keep `VITE_API_BASE` unset during local development so requests route through the Vite dev proxy.

---

## Environment Variables & Dev Proxy

In local development, [vite.config.js](./vite.config.js) automatically proxies the following paths to `http://127.0.0.1:8080` (overridable via `VITE_BACKEND_PROXY_TARGET`):

| Path | Target | WebSocket |
| :--- | :--- | :--- |
| `/chat` | `http://127.0.0.1:8080` | No |
| `/upload-url` | `http://127.0.0.1:8080` | No |
| `/avatar` | `http://127.0.0.1:8080` | No |
| `/api` | `http://127.0.0.1:8080` | Yes |
| `/lam` | `http://127.0.0.1:8080` | No |
| `/readiness` | `http://127.0.0.1:8080` | No |
| `/ws/lam-client` | `http://127.0.0.1:8080` | Yes |
| `/ws` | `http://127.0.0.1:8080` | Yes |

Optional environment variables (e.g., in `Frontend/.env.local`):
- `VITE_BACKEND_PROXY_TARGET` — Override the Vite dev proxy target (default `http://127.0.0.1:8080`).
- `VITE_API_BASE` — Explicit backend origin when frontend and backend are deployed on separate domains (defaults to same-origin `''`). WebSocket hooks derive `wss://` URLs from this value (e.g., `VITE_API_BASE=https://api.example.com` -> `wss://api.example.com/ws/asr`).
- `VITE_AVATAR_BASE` — Explicit LAM avatar service origin if hosted separately from `VITE_API_BASE`.

---

## Build & Deployment

```bash
cd Frontend

# Build production bundle into dist/
npm run build

# Preview production build locally
npm run preview
```

The frontend is a static SPA that can be deployed to any static file host, object storage, or CDN:

1. Run `npm run build` to produce `dist/`.
2. Publish the contents of `dist/`.
3. Configure **SPA fallback routing** so routes like `/agent` serve `index.html`.
4. If the backend runs on a separate domain, set `VITE_API_BASE` before building and ensure the backend's `PUBLIC_FRONTEND_URL` and CORS settings allow the frontend origin.
5. Ensure your reverse proxy, API gateway, or CDN forwards WebSocket Upgrade requests on `/ws/*` and `/api/*`.
6. **Security note**: Never place API keys in frontend environment variables; keep all secrets on the backend.
