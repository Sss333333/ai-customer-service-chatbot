# Nova AI Customer Service — Frontend

React 19 + Vite + Tailwind CSS single-page application powering the **Customer Support Portal (`/`)** with an in-browser **WebGL 3D Gaussian Splatting Digital Human**, **streaming multimodal chat & structured ERP/RAG cards**, **full-duplex voice calls**, and the **3-column live voice translation Specialist Workspace (`/agent`)**.

---

## Architecture Modules

- **`src/App.jsx` — Customer Support Portal (`/`)**
  - Main conversational workspace built with `@ai-sdk/react` (`useChat` + `DefaultChatTransport`), combining streaming Markdown responses, expandable RAG/ERP tool trace pills, direct S3 attachment uploads, hands-free `Voice Call`, and `Speak to Specialist` escalation.
- **`src/pages/AgentConsole.jsx` — Specialist Workspace (`/agent`)**
  - 3-column live agent console featuring incoming call queue management, quick-reply templates, bidirectional real-time voice translation (`EN ⇄ zh-Hans`) with bilingual captions, **AI Handoff Summary**, and extracted **Case Context** (`SO-…`, `SKU-…`, `CASE…`).
- **`src/components/` — UI Components**
  - `AvatarPanel.jsx` — Live 30fps WebGL 3D Gaussian Splatting stage (zoom, connect/disconnect toggle to audio-only fallback, speaking waveform) and persistent **Features & Tips** sidebar.
  - `ToolResultCard.jsx` — Expandable database/ERP trace pills and structured cards for Order & Dispatch, Product & State Warehouse Stock (`NSW / QLD / VIC`), and Support Cases.
  - `VoiceInputButton.jsx` — Hold-to-speak streaming ASR button with live floating caption popover.
- **`src/hooks/` — Real-Time Media & Avatar Hooks**
  - `useLamAvatar.js` — Connects `/ws/lam-client/:sessionId`, renders LAM `.zip` 3DGS assets via `gaussian-splat-renderer-for-lam`, syncs 30fps ARKit blendshapes with 24kHz PCM playback, and captures initial portrait thumbnails.
  - `useAudioPlayer.js` — Maintains `/ws/tts` hot-standby connection and `MediaSource` (MSE) streaming MP3 playback when 3D avatar mode is paused or unavailable.
  - `useLiveCall.js` — Full-duplex Gemini Live voice call over `/ws/live-ai` with barge-in and avatar lip-sync.
  - `useRealtimeAsr.js` / `useAudioRecorder.js` — 16kHz PCM microphone capture and DashScope streaming dictation over `/ws/asr`.
  - `useHumanCall.js` — 1-on-1 customer-to-specialist live voice translation and text channel over `/ws/human`.
- **`src/utils/` — API & Media Utilities**
  - `api.js` — Pre-signed S3 upload helper, audio transcription, and `/api/avatar/interrupt` call.
  - `image.js`, `audioWav.js`, `humanPcmAudio.js` — Client-side image compression for multimodal vision and PCM/WAV audio encoding/playback helpers.

---

## Key Dependencies

| Package | Scope | Role |
| :--- | :--- | :--- |
| `react` / `react-dom` | Runtime | React 19 UI framework powering `/` and `/agent` |
| `@ai-sdk/react` / `ai` | Runtime | Vercel AI SDK (`useChat`, `DefaultChatTransport`) for `/chat` SSE streaming and multi-step tool UI state |
| `gaussian-splat-renderer-for-lam` | Runtime | In-browser WebGL 3D Gaussian Splatting renderer for LAM `.zip` avatars with 30fps ARKit blendshape lip-sync |
| `streamdown` | Runtime | Streaming Markdown renderer for incremental LLM output |
| `lucide-react` | Runtime | UI icon library |
| `clsx` / `tailwind-merge` / `class-variance-authority` / `tailwindcss-animate` | Runtime | Tailwind class merging, component variant styling, and UI animations |
| `vite` / `@vitejs/plugin-react` | Dev/Build | Dev server (with HTTP/WS proxy to backend) and production SPA bundler |
| `tailwindcss` / `postcss` / `autoprefixer` | Dev/Build | Utility-first CSS framework and build pipeline |

---

## Environment Variables & Dev Proxy

In local development, [vite.config.js](./vite.config.js) automatically proxies `/chat`, `/upload-url`, `/avatar`, `/api`, `/lam`, `/readiness`, and `/ws*` (including WebSockets) to `http://127.0.0.1:8080`.

Optional environment variables (e.g., in `Frontend/.env.local`):
- `VITE_BACKEND_PROXY_TARGET` — Override the Vite dev proxy target (default `http://127.0.0.1:8080`).
- `VITE_API_BASE` — Explicit backend origin when frontend and backend are deployed on separate domains (defaults to same-origin `''`).
- `VITE_AVATAR_BASE` — Explicit LAM avatar service origin if hosted separately from `VITE_API_BASE`.

---

## Local Development

```bash
cd Frontend
npm install

# Start Vite dev server on http://localhost:5173
npm run dev

# Build production bundle into dist/
npm run build

# Preview production build locally
npm run preview
```

Pages:
- **Customer Support Portal**: `http://localhost:5173/`
- **Specialist Workspace**: `http://localhost:5173/agent`
