# Nova — AI 3D 数字人智能客服平台

[English](./README.md) | **简体中文**

一套面向品牌售后与跨境电商场景的**全栈多模态 AI 数字人智能客服平台**。系统集成了**浏览器端 WebGL 3D 高斯泼溅数字人（进程内 ONNX `audio2exp` 实时驱动）**、**流式大模型多步推理**、**Supabase `pgvector` 语义知识库检索（RAG）**、**实时 ERP 订单/库存/工单闭环集成**、**免按键全双工实时语音通话（支持随时打断）**，以及**三栏跨语言实时语音同传人工坐席工作台（`/agent`）**。

---

## 界面实拍展示

### 1. 客户端首屏：3D 数字人舞台、功能指引与快捷入口 (`/`)
左侧栏集成了 30fps 实时 WebGL 3D 高斯泼溅数字人舞台（支持滚轮缩放、一键隐藏/展开及实时声波状态反馈）与常驻 **Features & Tips** 功能指引；右侧提供极简对话工作区与高频售后快捷指令卡片。

![Nova Support — 首屏与 3D 数字人舞台](./docs/images/showcase-welcome.png)

### 2. 智能对话流：定制头像框、数据库工具追踪胶囊与思考过程
每当 Nova 检索 **Supabase `pgvector` 知识库** 或查询 **ERP 系统** 时，回复气泡正上方都会展示并永久保留可展开的查询追踪胶囊（点击可查看查询参数与命中详情）；查到有效订单、各州库存或工单时，自动渲染极简结构化业务卡片。

![Nova Support — RAG 数据库追踪与对话流](./docs/images/showcase-chat-rag.png)

### 3. 三栏人工坐席工作台：跨语言实时语音同传 (`/agent`)
客户随时可点击 **Speak to Specialist** 呼叫人工专员。`/agent` 工作台为坐席提供来电队列管理、一键快捷话术、**英文客户 ⇄ 中文坐席** 双向实时语音同传与双语字幕、**AI 交接摘要（AI Handoff Summary）**，以及自动从前序对话提取的 **工单上下文（Case Context：订单号、SKU、工单号）**。

![Nova Specialist Workspace — 三栏人工坐席工作台](./docs/images/showcase-agent-workspace.png)

---

## 核心功能

### 1. 进程内 ONNX 3D 数字人 (`LAM 3D Gaussian Splatting`)
- **零 Python 依赖本地推理**：Node.js 后端在进程内直接运行 `lam_audio2exp.onnx`，实时生成 **30fps、52 维 ARKit 面部表情权重**。
- **硬件时钟口型同步与毫秒级打断**：同步的表情帧与 24kHz PCM 音频实时推送至浏览器端 WebGL 渲染，待机零服务端算力消耗，支持随时打断（Barge-in）。
- **自定义数字人角色资产**：可随时替换任意符合 LAM 规范的 `.zip` 角色包（详见 [LAM_CUSTOM_AVATAR_GUIDE.md](./LAM_CUSTOM_AVATAR_GUIDE.md)）。前端在 WebGL 首帧加载完成后会自动截取角色正脸作为聊天头像缩略图。

### 2. Supabase `pgvector` 语义知识库 (`RAG`)
- 基于 **PostgreSQL + `pgvector`** 索引售后保修政策、瑕疵理赔判定标准、72 小时运输破损规则与常见故障排查 SOP。
- 支持多路并行语义召回并按余弦相似度去重，在需要核验产品批号时自动附带镜子、镜柜、浴室柜抽屉及外箱标签的位置指引图。

### 3. 实时 ERP 业务集成与结构化卡片
由内置的 **ERP MCP 工具层** 驱动（支持读写分离令牌鉴权），工具返回结果在聊天流中自动渲染为结构化业务卡片：

| 工具名称 | 核心能力 | 前端展示形态 |
| :--- | :--- | :--- |
| `getInformation` | 在 Supabase `pgvector` 中语义检索售后保修与故障排查 SOP | 可展开数据库追踪胶囊（显示命中条数与召回片段） |
| `check_order_status` | 实时查询 ERP 销售订单状态、发货批次、承运商与快递追踪号 | 可展开追踪胶囊 + **订单与物流追踪卡片**（支持一键复制运单号） |
| `get_product_info` | 实时查询 ERP 产品 SKU 规格、包装尺寸、建议零售价（RRP）及 `NSW / QLD / VIC` 三州库存 | 可展开追踪胶囊 + **产品与各州仓库实时库存卡片** |
| `start_warranty_claim` | 在 ERP 中正式创建 `Support Case` 售后工单，内置严格的**客户手输邮箱真实性校验**（防止误提发票图片上的门店邮箱） | 可展开追踪胶囊 + **售后工单确认卡片** |
| `check_case_status` | 凭工单编号与登记邮箱核验 ERP 中已有售后工单的最新进度与待补资料 | 可展开追踪胶囊 + **售后工单进度卡片** |

### 4. 全双工语音与多模态凭证流水线
- **免按键实时语音通话（`Voice Call`）**：基于 Gemini Live 的低延迟端到端语音对话，自动继承前序文字上下文，通话中可实时调用 ERP/RAG 工具、支持随时开口打断并联动 3D 数字人口型。
- **按住说话实时转写**：基于阿里云百炼 DashScope Qwen 的 16kHz PCM 流式语音转文字，配合实时悬浮字幕条。
- **流式语音播报与无感降级**：流式切句合成语音；连接 3D 数字人时由数字人播报，暂停 3D 模式时自动降级为浏览器流式音频播放。
- **多模态凭证直传**：支持照片前端压缩预览（直接送入多模态视觉理解）、故障视频与 PDF 购买发票通过预签名 S3 链接直传。

### 5. 跨语言人工客服转接 (`/agent`)
- **1 对 1 双向实时语音翻译**：从 AI 对话无缝升级至真人专员，提供双向实时语音同传与双语对照字幕。
- **上下文无缝继承**：自动将转接前最近 AI 对话汇总至坐席右侧的 **AI Handoff Summary**，并自动提取对话中涉及的 `SO-…` 订单号、`SKU-…` 产品编码与 `CASE…` 工单号展示在 **Case Context** 中。

---

## 系统架构

```mermaid
flowchart LR
  subgraph FE["Frontend (React 19 + Vite + Tailwind CSS)"]
    Portal["Customer Portal (/)\n3D Stage + Rich Chat + Pill Composer"]
    AgentUI["Specialist Workspace (/agent)\n3-Column Live Translation Console"]
  end

  subgraph BE["Backend (Node.js ESM · HTTP + WebSocket)"]
    ChatAPI["POST /chat\nVercel AI SDK + OpenRouter"]
    LAM["In-Process LAM Engine\nonnxruntime-node (audio2exp)"]
    VoiceWS["WebSocket Hub\n/ws/live-ai · /ws/asr · /ws/tts · /ws/human"]
    Tools["ERP & RAG Tool Layer\nERP MCP + Drizzle ORM"]
  end

  subgraph EXT["External Cloud & Data Services"]
    Supabase[("Supabase PostgreSQL\npgvector Knowledge Base")]
    ERP[("Enterprise ERP\nOrders, Stock & Support Cases")]
    AudioAI["DashScope ASR/TTS\n& Gemini Live Audio"]
    S3[("AWS S3\nClaim Evidence Storage")]
  end

  Portal -- "SSE Stream (/chat)" --> ChatAPI
  Portal -- "30fps ARKit + 24kHz PCM" --> LAM
  Portal -- "16kHz/24kHz PCM Audio" --> VoiceWS
  AgentUI -- "Bidirectional /ws/human" --> VoiceWS

  ChatAPI --> Tools
  ChatAPI -- "Sentence TTS Stream" --> LAM
  Tools --> Supabase
  Tools --> ERP
  VoiceWS --> AudioAI
  VoiceWS --> LAM
  Portal -- "Pre-signed PUT" --> S3
```

---

## 开发与部署文档

代码结构说明、依赖清单、环境变量配置、本地启动与部署方式已分别整理在前端和后端文档中：

- **前端文档**：[Frontend/README.zh-CN.md](./Frontend/README.zh-CN.md)（[English](./Frontend/README.md)）— 目录结构、核心依赖、Vite 开发代理、构建与静态部署
- **后端文档**：[Backend/README.zh-CN.md](./Backend/README.zh-CN.md)（[English](./Backend/README.md)）— 模块说明、核心依赖、HTTP/WebSocket 接口、环境变量、RAG 初始化、AWS SAM 部署及代理/同步配置
- **自定义 3D 数字人指南**：[LAM_CUSTOM_AVATAR_GUIDE.md](./LAM_CUSTOM_AVATAR_GUIDE.md) — 生成与替换自定义 LAM 3D 角色资产包
