# Nova — AI 3D Digital Human Customer Service Backend

**English** | [简体中文](./README.zh-CN.md)

Node.js (ESM) server powering **streaming multi-step LLM orchestration**, **in-process ONNX 3D digital human expression inference**, **Supabase `pgvector` RAG retrieval**, **in-process ERP MCP tools**, **real-time voice WebSocket pipelines**, and an **AWS SAM serverless deployment stack**.

For product overview and feature showcase, see the [root README](../README.md). For frontend documentation, see [Frontend README](../Frontend/README.md).

---

## Directory Structure & Code Architecture

```text
Backend/
├── assets/lam/                    # ONNX model (lam_audio2exp.onnx) & 3D character asset (.zip)
├── setup/                         # Model downloader (downloadModel.js), pgvector seeder (seed.js) & proxy script
├── src/
│   ├── index.js                   # Unified HTTP + multi-WebSocket server entrypoint
│   ├── lambda.js                  # Stateless AWS Lambda HTTP handler
│   ├── ai/                        # OpenRouter streaming orchestration, warranty SOP prompt & sentence splitter
│   ├── avatar/                    # In-process ONNX inference, ffmpeg audio decoder & /ws/lam-client service
│   ├── audio/                     # DashScope ASR/TTS, Gemini Live voice call & human translation WS
│   ├── erp/                       # In-process ERP MCP client & order/product/warranty tools
│   └── rag/                       # Supabase PostgreSQL + pgvector schema, embeddings & cosine-similarity recall
├── test/                          # Backend tool integration tests (test_tools.js, test_product_sql.js)
├── template.yaml                  # AWS SAM stack template (HttpApi + Lambda + S3)
└── samconfig.toml                 # AWS SAM deployment configuration
```

> Note: The former `test/test_avatar_bridge.js` was removed (2026-12-09). It depended on the deleted `src/audio/avatarBridge.js` and the obsolete `/ws/avatar-feed` protocol, while the current `src/avatar/lamService.js` serves `/ws/lam-client/:sessionId` with a different message format (`ready` / `speech_chunk` / `speech_end` / `interrupt`). Changing the import path alone could not make it pass, so it needed a rewrite rather than a fix.

### Key Modules
- **`src/ai/` — LLM & Multi-Step Tool Orchestration**: Built with Vercel AI SDK (`streamText` + `toUIMessageStream`) and OpenRouter, supporting reasoning streams and up to 5 sequential tool steps per turn. Streams text deltas through a sentence splitter side-channel (`sentenceSplitter.js`) for low-latency TTS and 3D avatar lip-sync.
- **`src/avatar/` — In-Process LAM ONNX 3D Avatar Engine**: Runs `assets/lam/lam_audio2exp.onnx` locally via `onnxruntime-node` with bundled `ffmpeg` audio decoding, streaming 30fps 52-channel ARKit blendshape weights and 24kHz PCM audio over `/ws/lam-client/:sessionId`.
- **`src/rag/` — Supabase PostgreSQL + `pgvector` Knowledge Base**: Manages `resources` and `embeddings` tables via Drizzle ORM and performs multi-query semantic cosine-similarity recall across warranty SOPs.
- **`src/erp/` — ERP Integration Layer (`ERP MCP`)**: Token-authenticated in-process ERP client supporting read/write role separation across `check_order_status`, `get_product_info`, `start_warranty_claim`, and `check_case_status`.
- **`src/audio/` — Real-Time Audio & Voice Translation Channels**: Houses DashScope streaming ASR (`/ws/asr`), DashScope streaming TTS fallback (`/ws/tts`), Gemini Live full-duplex voice calls (`/ws/live-ai`), and 1-on-1 bidirectional live voice translation (`/ws/human`).

---

## Dependencies & Roles (`Backend/package.json`)

| Package | Scope | Role |
| :--- | :--- | :--- |
| `ai` / `@openrouter/ai-sdk-provider` | Runtime | Vercel AI SDK (`streamText`, `toUIMessageStream`) + OpenRouter provider for streaming chat and multi-step tool orchestration |
| `onnxruntime-node` | Runtime | In-process ONNX Runtime executing `lam_audio2exp.onnx` locally in Node.js (zero Python) to output 52-channel ARKit blendshapes |
| `ws` | Runtime | WebSocket server for `/ws/lam-client`, `/ws/live-ai`, `/ws/asr`, `/ws/tts`, `/ws/human`, and upstream DashScope / Gemini Live clients |
| `drizzle-orm` / `postgres` | Runtime | PostgreSQL driver and ORM for Supabase `pgvector` RAG tables (`resources`, `embeddings`) and cosine-similarity recall |
| `zod` | Runtime | Runtime schema definitions and argument validation for RAG & ERP tools |
| `@aws-sdk/client-s3` / `@aws-sdk/s3-request-presigner` | Runtime | Generates pre-signed S3 PUT URLs for direct client uploads of photos, fault videos, and PDF invoices |
| `undici` / `https-proxy-agent` | Runtime | Optional HTTP proxy dispatchers for `fetch` (OpenRouter) and `ws` (Gemini Live / DashScope) when proxy env vars are configured |
| `nanoid` | Runtime | Generates compact unique IDs for RAG resources and embedding chunks |
| `dotenv` | Runtime | Loads environment variables from `Backend/.env` |
| `drizzle-kit` | Dev/Build | Schema migration and database sync CLI for Drizzle ORM |

---

## HTTP & WebSocket Endpoints

| Protocol | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service and model health check |
| `POST` | `/chat` (`/api/chat`) | Vercel AI SDK streaming chat, multi-step ERP/RAG tool execution & TTS/avatar side-channel |
| `POST` | `/upload-url` | Generates pre-signed S3 PUT URLs for photo, video, and PDF attachments |
| `POST` | `/api/avatar/interrupt` | Interrupts active TTS synthesis and clears the 3D avatar speech queue |
| `GET` | `/lam/initconfig` · `/lam/asset/:file` | Serves 3D avatar ARKit channel metadata and `.zip` Gaussian Splatting assets |
| `WS` | `/ws/lam-client/:sessionId` | Streams synchronized 30fps ARKit blendshape frames and 24kHz PCM audio |
| `WS` | `/ws/live-ai` | Full-duplex Gemini Live voice conversation channel |
| `WS` | `/ws/asr` | DashScope 16kHz PCM streaming speech-to-text channel |
| `WS` | `/ws/tts` | DashScope streaming TTS fallback channel when 3D avatar is paused |
| `WS` | `/ws/human` | 1-on-1 customer-to-specialist live voice translation and text channel |

---

## Prerequisites

- **Node.js** `>= 20.x`
- **PostgreSQL (Supabase)** with the `vector` (`pgvector`) extension enabled (required for RAG)
- **AWS Credentials & S3 Bucket** (or set `LOCAL_DEV_MOCK_S3=true` for local mock uploads)
- **AWS SAM CLI** (only required for AWS Lambda deployment)

---

## Environment Configuration

Copy `Backend/.env.example` to `Backend/.env` and fill in your credentials (**never commit `.env`, proxy configs, or real API keys**):

- **Server**: `PORT`, `PUBLIC_FRONTEND_URL`, `CHAT_DEADLINE_MS`
- **LLM & Embeddings**: `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_EMBEDDING_MODEL`
- **RAG Database**: `DATABASE_URL` (Supabase PostgreSQL connection string)
- **Storage**: `S3_BUCKET_NAME`, `AWS_REGION`, `LOCAL_DEV_MOCK_S3`
- **Voice & Translation**: `DASHSCOPE_API_KEY`, `DASHSCOPE_ASR_MODEL`, `DEFAULT_TTS_VOICE`, `GEMINI_API_KEY`
- **ERP Integration**: Auth credentials, support case form ID, inventory script ID, and defaults (see `Backend/.env.example`)
- **Proxy (Optional)**: `HTTPS_PROXY` / `HTTP_PROXY` / `ALL_PROXY`

> **Production Notes**:
> - `CHAT_DEADLINE_MS` defaults to `25000`; keep it below the Lambda timeout (`29s` in `template.yaml`) and API Gateway limit (`30s`).
> - Update placeholder ERP custom field identifiers (`custitem_custom_*`, `custevent_case_evidence_link`) in `Backend/src/erp/` to match your ERP account schema before production deployment.

---

## Local Development & Scripts

```bash
cd Backend
cp .env.example .env
npm install
```

(Optional) Download the ONNX avatar model weights if missing, and seed the Supabase `pgvector` knowledge base:

```bash
npm run download:model
npm run db:seed
```

Start the local HTTP + WebSocket server (listens on `http://localhost:8080` by default):

```bash
npm run dev
```

Available scripts:

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start dev server with `node --watch` |
| `npm start` | Start stateful HTTP + WebSocket server |
| `npm run download:model` | Download `assets/lam/lam_audio2exp.onnx` weights |
| `npm run db:seed` | Embed and seed warranty SOP documents into Supabase `pgvector` |
| `npm test` | Run backend tool integration tests (`test/test_tools.js`) |

---

## Deployment

### 1. Stateful Node.js Server (Recommended for Full Features)
Persistent WebSocket voice channels (`/ws/live-ai`, `/ws/asr`, `/ws/tts`, `/ws/human`) and in-process ONNX 3D avatar streaming (`/ws/lam-client`) require a long-running Node.js server (container, VM, or WebSocket-capable PaaS):

```bash
cd Backend
npm ci --omit=dev
npm start
```

### 2. AWS SAM Deployment (Serverless HTTP Mode)
`template.yaml` and `src/lambda.js` package stateless HTTP endpoints (`POST /chat`, `POST /upload-url`) and the attachments S3 bucket as stack `warranty-node` (region `ap-southeast-2` in `samconfig.toml`):

```bash
cd Backend

# First-time deployment
sam build
sam deploy --guided

# Subsequent deployments
sam deploy
```

This stack provisions:
1. `HttpApi` — API Gateway v2 with CORS enabled
2. `WarrantyFunction` — Node.js 20.x / arm64 Lambda with S3 permissions and 29s timeout
3. `AttachmentsBucket` — CORS-enabled S3 bucket for direct client uploads

Set `PUBLIC_FRONTEND_URL` to your deployed frontend origin to allow cross-origin browser requests.

---

## Cloud Workspace Proxy & GitHub Auto-Sync (CNB)

<details>
<summary><strong>1. Optional HTTP Proxy for Region-Restricted Gemini Live Endpoints</strong></summary>

Gemini Live checks the egress IP region during the WebSocket handshake (`code=1007 User location is not supported for the API use.` if unsupported). The backend only routes through a proxy when `HTTPS_PROXY`, `HTTP_PROXY`, or `ALL_PROXY` is explicitly set in `Backend/.env`:

1. Download and start Mihomo (`x86_64` example):

```bash
mkdir -p /workspace/proxy && cd /workspace/proxy
curl -L --fail -o mihomo.gz \
  https://github.com/MetaCubeX/mihomo/releases/download/v1.19.34/mihomo-linux-amd64-compatible-v1.19.34.gz
gunzip -f mihomo.gz && chmod +x mihomo
# Place your proxy config at /workspace/proxy/config.yaml (with mixed-port: 7890; never commit to Git)
./mihomo -d . -t
nohup ./mihomo -d . > mihomo.log 2>&1 &
```

2. Verify the egress region and enable the proxy in `Backend/.env`:

```bash
curl -x http://127.0.0.1:7890 https://ipinfo.io/json
```

```env
HTTPS_PROXY=http://127.0.0.1:7890
```

3. Restart `npm run dev`. In CNB cloud workspaces, you can also store roaming configs at `/root/.cnb/proxy-config.yaml` and `/root/.cnb/backend.env`, then restore with:

```bash
bash /workspace/Backend/setup/setup-proxy.sh
```

</details>

<details>
<summary><strong>2. Automatic GitHub Mirroring via <code>.cnb.yml</code></strong></summary>

The repository root includes `.cnb.yml` using `tencentcom/git-sync` to mirror pushes on `main` to GitHub:

1. Create `github-sync.yml` in your private CNB secret repository:

```yaml
allow_slugs:
  - "YOUR_ORG/YOUR_REPO"
allow_events:
  - "push"
allow_branches:
  - "main"

GITHUB_REPO_URL: "https://github.com/YOUR_USER/YOUR_REPO.git"
GIT_USERNAME: "YOUR_GITHUB_USERNAME"
GIT_ACCESS_TOKEN: "GITHUB_PERSONAL_ACCESS_TOKEN"
```

2. Replace `YOUR_SECRET_REPO_SLUG` under `imports` in `.cnb.yml` with your secret repository slug.
3. Commit and push to `main` on CNB (`force: false`, `push_tags: false` by default).

</details>
