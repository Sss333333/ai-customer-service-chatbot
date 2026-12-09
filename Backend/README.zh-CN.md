# Nova — AI 3D 数字人智能客服后端

[English](./README.md) | **简体中文**

Node.js (ESM) 服务端，提供**流式多步大模型编排**、**进程内 ONNX 3D 数字人表情推理**、**Supabase `pgvector` 语义知识库检索（RAG）**、**进程内 ERP MCP 业务工具**、**实时语音 WebSocket 管道**，以及 **AWS SAM 无服务器部署栈**。

产品功能介绍与界面展示请查看[根目录 README](../README.zh-CN.md)，前端文档见[前端 README](../Frontend/README.zh-CN.md)。

---

## 目录结构与代码说明

```text
Backend/
├── assets/lam/                    # ONNX 模型 (lam_audio2exp.onnx) 与 3D 角色资产包 (.zip)
├── setup/                         # 模型下载脚本 (downloadModel.js)、知识库导入 (seed.js) 与代理恢复脚本
├── src/
│   ├── index.js                   # 统一 HTTP + 多路 WebSocket 服务入口
│   ├── lambda.js                  # AWS Lambda 无状态 HTTP 入口封装
│   ├── ai/                        # OpenRouter 流式对话编排、售后 SOP 系统提示词与流式切句旁路
│   ├── avatar/                    # 进程内 ONNX 表情推理、ffmpeg 音频解码与 /ws/lam-client 推送服务
│   ├── audio/                     # DashScope ASR/TTS、Gemini Live 实时语音通话与人工同传通道
│   ├── erp/                       # 进程内 ERP MCP 客户端与订单/产品/保修业务工具
│   └── rag/                       # Supabase PostgreSQL + pgvector 表结构、向量嵌入与余弦相似度召回
├── test/                          # 后端工具集成测试 (test_tools.js, test_product_sql.js)
├── template.yaml                  # AWS SAM 部署模板 (HttpApi + Lambda + S3)
└── samconfig.toml                 # AWS SAM 部署配置
```

> 注：原 `test/test_avatar_bridge.js` 已删除（2026-12-09）。它依赖已移除的 `src/audio/avatarBridge.js` 与废弃的 `/ws/avatar-feed` 协议，而当前 `src/avatar/lamService.js` 使用 `/ws/lam-client/:sessionId`，且消息格式为 `ready` / `speech_chunk` / `speech_end` / `interrupt`；仅修改 import 路径无法使其通过，属于重写而非修复，故删除。

### 核心模块说明
- **`src/ai/`（大模型与多步工具编排）**：基于 Vercel AI SDK（`streamText` + `toUIMessageStream`）和 OpenRouter，支持思考流与单轮最多 5 步连续工具调用，并通过切句旁路（`sentenceSplitter.js`）实现低延迟 TTS 与 3D 数字人口型同步。
- **`src/avatar/`（进程内 LAM ONNX 3D 数字人引擎）**：通过 `onnxruntime-node` 直接在 Node.js 进程内运行 `assets/lam/lam_audio2exp.onnx`，结合内置 `ffmpeg` 音频解码，经 `/ws/lam-client/:sessionId` 实时推送 30fps、52 维 ARKit 表情帧与 24kHz PCM 音频。
- **`src/rag/`（Supabase PostgreSQL + `pgvector` 知识库）**：使用 Drizzle ORM 管理 `resources` 与 `embeddings` 表，执行多路并行余弦相似度向量召回。
- **`src/erp/`（ERP MCP 业务工具层）**：支持读写分离令牌鉴权的进程内 ERP 客户端，提供 `check_order_status`、`get_product_info`、`start_warranty_claim`、`check_case_status` 四个业务工具。
- **`src/audio/`（实时音频与语音同传通道）**：整合 DashScope 流式 ASR（`/ws/asr`）、DashScope 流式 TTS 降级通道（`/ws/tts`）、Gemini Live 免按键全双工通话（`/ws/live-ai`）以及客户与 `/agent` 坐席间的双向实时同传通道（`/ws/human`）。

---

## 核心依赖与作用 (`Backend/package.json`)

| 模块 | 类别 | 使用作用 |
| :--- | :--- | :--- |
| `ai` / `@openrouter/ai-sdk-provider` | 运行时 | Vercel AI SDK（`streamText`、`toUIMessageStream`）与 OpenRouter 适配器，编排流式对话、思考流与多步工具调用 |
| `onnxruntime-node` | 运行时 | Node.js 进程内 ONNX 推理引擎，零 Python 本地运行 `lam_audio2exp.onnx` 生成 52 维 ARKit 表情帧 |
| `ws` | 运行时 | 统一管理 `/ws/lam-client`、`/ws/live-ai`、`/ws/asr`、`/ws/tts`、`/ws/human` 服务端及上游 DashScope / Gemini Live 客户端连接 |
| `drizzle-orm` / `postgres` | 运行时 | 连接 Supabase PostgreSQL + `pgvector`，定义知识库表结构并执行余弦相似度向量召回 |
| `zod` | 运行时 | 定义并校验 RAG 与 ERP 工具（订单、库存、保修工单）的入参 Schema |
| `@aws-sdk/client-s3` / `@aws-sdk/s3-request-presigner` | 运行时 | 生成预签名 S3 PUT URL，供前端直传照片、视频与 PDF 发票凭证 |
| `undici` / `https-proxy-agent` | 运行时 | 在配置代理环境变量时，分别为 `fetch`（OpenRouter）和 `ws`（Gemini Live / DashScope）提供 HTTP 代理通道 |
| `nanoid` | 运行时 | 生成知识库资源与向量分片短 ID |
| `dotenv` | 运行时 | 启动时加载 `Backend/.env` 环境变量 |
| `drizzle-kit` | 开发构建 | Drizzle ORM 数据库 Schema 迁移与结构同步工具 |

---

## HTTP 与 WebSocket 接口一览

| 协议 | 路径 | 说明 |
| :--- | :--- | :--- |
| `GET` | `/health` | 服务与模型健康检查 |
| `POST` | `/chat` (`/api/chat`) | Vercel AI SDK 流式对话、多步 ERP/RAG 工具调用与 TTS/数字人旁路触发 |
| `POST` | `/upload-url` | 生成照片、视频及 PDF 附件直传 S3 的预签名 PUT 地址 |
| `POST` | `/api/avatar/interrupt` | 主动打断当前 TTS 语音合成并清空 3D 数字人播报队列 |
| `GET` | `/lam/initconfig` · `/lam/asset/:file` | 返回 3D 角色 ARKit 表情通道配置与 `.zip` 高斯点云资产包 |
| `WS` | `/ws/lam-client/:sessionId` | 推送 30fps ARKit 表情帧与 24kHz PCM 同步语音流 |
| `WS` | `/ws/live-ai` | Gemini Live 免按键全双工实时语音对话通道 |
| `WS` | `/ws/asr` | DashScope 16kHz PCM 流式语音转文字通道 |
| `WS` | `/ws/tts` | 3D 数字人暂停时的 DashScope 流式语音播报兜底通道 |
| `WS` | `/ws/human` | 客户端与 `/agent` 坐席端 1 对 1 跨语言实时语音同传与文字通道 |

---

## 环境要求

- **Node.js** `>= 20.x`
- **PostgreSQL (Supabase)**：已启用 `vector`（`pgvector`）扩展（RAG 必需）
- **AWS 凭证与 S3 存储桶**：本地开发可设置 `LOCAL_DEV_MOCK_S3=true` 启用 Mock 兜底
- **AWS SAM CLI**（仅在使用 AWS Lambda 无服务器部署时需要）

---

## 环境变量配置

请以 `Backend/.env.example` 为模板复制生成 `Backend/.env`（**严禁提交 `.env`、代理配置或任何真实 API 密钥**）：

- **服务**：`PORT`、`PUBLIC_FRONTEND_URL`、`CHAT_DEADLINE_MS`
- **大模型与向量嵌入**：`OPENROUTER_API_KEY`、`OPENROUTER_MODEL`、`OPENROUTER_EMBEDDING_MODEL`
- **RAG 数据库**：`DATABASE_URL`（Supabase PostgreSQL 连接串）
- **对象存储**：`S3_BUCKET_NAME`、`AWS_REGION`、`LOCAL_DEV_MOCK_S3`
- **语音与同传**：`DASHSCOPE_API_KEY`、`DASHSCOPE_ASR_MODEL`、`DEFAULT_TTS_VOICE`、`GEMINI_API_KEY`
- **ERP 集成**：认证凭证、工单表单 ID、库存脚本 ID 及默认值（参考 `Backend/.env.example`）
- **代理（可选）**：`HTTPS_PROXY` / `HTTP_PROXY` / `ALL_PROXY`

> **生产注意事项**：
> - `CHAT_DEADLINE_MS` 默认 `25000`，在 AWS Lambda 模式下请保持其小于 Lambda 超时（`29s`）与 API Gateway 上限（`30s`）。
> - 生产部署前，请将 `Backend/src/erp/` 中的自定义字段占位符（如 `custitem_custom_*`、`custevent_case_evidence_link`）替换为实际 ERP 账号字段。

---

## 本地启动与常用脚本

```bash
cd Backend
cp .env.example .env
npm install
```

（可选）若尚未下载 ONNX 表情模型权重，或首次初始化 Supabase `pgvector` 知识库：

```bash
npm run download:model
npm run db:seed
```

启动后端服务（默认监听 `http://localhost:8080`）：

```bash
npm run dev
```

常用脚本一览：

| 命令 | 用途 |
| :--- | :--- |
| `npm run dev` | 使用 `node --watch` 启动本地开发服务器 |
| `npm start` | 常驻模式启动完整 HTTP + WebSocket 服务 |
| `npm run download:model` | 下载 `assets/lam/lam_audio2exp.onnx` 权重文件 |
| `npm run db:seed` | 将售后 SOP 文档向量化并导入 Supabase `pgvector` |
| `npm test` | 运行后端工具集成测试（`test/test_tools.js`） |

---

## 部署方式

### 1. 常驻 Node.js 服务（完整功能推荐）
实时语音 WebSocket 通道（`/ws/live-ai`、`/ws/asr`、`/ws/tts`、`/ws/human`）与进程内 ONNX 3D 数字人推流（`/ws/lam-client`）需要长连接进程，推荐在容器、ECS/EC2 或支持 WebSocket 的托管平台上直接运行：

```bash
cd Backend
npm ci --omit=dev
npm start
```

### 2. AWS SAM 无服务器部署（无状态 HTTP 模式）
`template.yaml` 与 `src/lambda.js` 封装了无状态 HTTP 接口（`POST /chat`、`POST /upload-url`）及附件 S3 存储桶，栈名为 `warranty-node`（区域由 `samconfig.toml` 指定为 `ap-southeast-2`）：

```bash
cd Backend

# 首次部署
sam build
sam deploy --guided

# 后续部署
sam deploy
```

该栈会创建：
1. `HttpApi` — 开启 CORS 的 API Gateway v2
2. `WarrantyFunction` — Node.js 20.x / arm64 Lambda，绑定 S3 权限，超时 29 秒
3. `AttachmentsBucket` — 配置 CORS、允许前端直传的 S3 存储桶

部署后请将 `PUBLIC_FRONTEND_URL` 设置为前端实际域名以允许跨域请求。

---

## 云开发环境代理与仓库自动同步 (CNB)

<details>
<summary><strong>1. 受地区限制的 Gemini Live 接口代理配置（可选）</strong></summary>

Gemini Live 在 WebSocket 握手阶段会按出口 IP 校验地区，若地区不受支持会返回 `code=1007 User location is not supported for the API use.`。后端仅在 `Backend/.env` 中显式配置 `HTTPS_PROXY`、`HTTP_PROXY` 或 `ALL_PROXY` 时才启用代理：

1. 下载并启动 Mihomo（以 `x86_64` 为例）：

```bash
mkdir -p /workspace/proxy && cd /workspace/proxy
curl -L --fail -o mihomo.gz \
  https://github.com/MetaCubeX/mihomo/releases/download/v1.19.34/mihomo-linux-amd64-compatible-v1.19.34.gz
gunzip -f mihomo.gz && chmod +x mihomo
# 将代理配置放到 /workspace/proxy/config.yaml（需包含 mixed-port: 7890，切勿提交到 Git）
./mihomo -d . -t
nohup ./mihomo -d . > mihomo.log 2>&1 &
```

2. 验证出口地区并在 `Backend/.env` 中开启代理：

```bash
curl -x http://127.0.0.1:7890 https://ipinfo.io/json
```

```env
HTTPS_PROXY=http://127.0.0.1:7890
```

3. 重启 `npm run dev` 即可生效。在 CNB 云原生开发环境中，也可将敏感配置保存至漫游目录 `/root/.cnb/proxy-config.yaml` 与 `/root/.cnb/backend.env`，重建环境后执行一键恢复脚本：

```bash
bash /workspace/Backend/setup/setup-proxy.sh
```

</details>

<details>
<summary><strong>2. 通过 <code>.cnb.yml</code> 自动同步至 GitHub</strong></summary>

仓库根目录内置 `.cnb.yml`（基于 `tencentcom/git-sync` 插件），在每次向 `main` 分支推送时自动同步至 GitHub：

1. 在个人 CNB 密钥仓库创建 `github-sync.yml`：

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

2. 将 `.cnb.yml` 中 `imports` 下的 `YOUR_SECRET_REPO_SLUG` 替换为你的密钥仓库路径。
3. 提交并推送到 CNB 的 `main` 分支即可触发自动同步（默认 `force: false`、`push_tags: false`）。

</details>
