# Nova — AI 3D Digital Human Customer Service Platform

**English** | [简体中文](./README.zh-CN.md)

An end-to-end multimodal AI customer service and after-sales support platform featuring an **in-browser WebGL 3D Gaussian Splatting Digital Human (driven by in-process ONNX `audio2exp`)**, **streaming multi-step LLM reasoning**, **Supabase `pgvector` RAG knowledge base retrieval**, **live ERP order/inventory/case integration**, **hands-free real-time voice calls with barge-in**, and a **3-column live voice translation Specialist Workspace (`/agent`)**.

---

## Live UI Showcase

### 1. Customer Portal — 3D Avatar Stage, Quick Tips & Guided Entry (`/`)
The left sidebar pairs a live 30fps WebGL 3D Gaussian Splatting avatar stage (supporting scroll-to-zoom, one-click panel hide/show, and live audio waveform feedback) with a persistent **Features & Tips** guide. The right workspace provides a minimalist conversational interface with quick-start enquiry cards.

![Nova Support — Welcome & 3D Avatar Stage](./docs/images/showcase-welcome.png)

### 2. Conversational Stream — Bespoke Avatars, Database Tool Trace & Reasoning
Whenever Nova queries the **Supabase `pgvector` knowledge base** or **ERP system**, an expandable trace pill appears directly above the response (click to inspect query inputs and matched records). Validated orders, state warehouse stock, and support cases automatically render as clean structured UI cards.

![Nova Support — RAG Database Trace & Chat Stream](./docs/images/showcase-chat-rag.png)

### 3. 3-Column Specialist Workspace — Live Bidirectional Voice Translation (`/agent`)
Customers can escalate to a human specialist at any time via **Speak to Specialist**. The `/agent` workspace equips support specialists with incoming call management, one-click quick responses, real-time bidirectional voice translation (**English Customer ⇄ Mandarin Specialist**) with live captions, an **AI Handoff Summary**, and automatically extracted **Case Context** (Order IDs, SKUs, and Case references).

![Nova Specialist Workspace — 3-Column Agent Console](./docs/images/showcase-agent-workspace.png)

---

## Key Features

### 1. In-Process ONNX 3D Digital Human (`LAM 3D Gaussian Splatting`)
- **Zero-Python Local Inference**: The Node.js backend runs `lam_audio2exp.onnx` in-process to generate **30fps, 52-channel ARKit blendshape weights** in real time.
- **Hardware-Clock Lip Sync & Barge-in**: Synchronized expression frames and 24kHz PCM audio stream to the in-browser WebGL renderer, consuming zero server GPU/CPU while idle and supporting instant interruption (barge-in).
- **Custom Avatar Assets**: Swap in any LAM-compatible `.zip` character package (see [LAM_CUSTOM_AVATAR_GUIDE.md](./LAM_CUSTOM_AVATAR_GUIDE.md)). The chat UI automatically captures a live portrait thumbnail from the WebGL stage on initial load.

### 2. Supabase `pgvector` Semantic Knowledge Base (`RAG`)
- Built on **PostgreSQL + `pgvector`** to index warranty policies, defect eligibility rules, 72-hour transit damage requirements, and troubleshooting SOPs.
- Parallel multi-query semantic recall deduplicates results by cosine similarity and automatically links visual batch-number location guides for mirrors, shaving cabinets, vanity drawers, and outer cartons.

### 3. Live ERP Integration & Structured UI Cards
Powered by an in-process **ERP MCP tool layer** with role-separated read/write credentials. Tool outputs render natively as structured cards in the chat stream:

| Tool Name | Capability | Frontend Presentation |
| :--- | :--- | :--- |
| `getInformation` | Semantic vector search across warranty & troubleshooting SOPs in Supabase `pgvector` | Expandable database trace pill showing match count & recalled snippets |
| `check_order_status` | Live ERP lookup of sales orders, item fulfillments, carriers, and tracking numbers | Expandable trace pill + **Order & Dispatch Card** (with 1-click tracking copy) |
| `get_product_info` | Live ERP lookup of SKU specs, dimensions, RRP (AUD), and `NSW / QLD / VIC` stock levels | Expandable trace pill + **Product & State Warehouse Stock Card** |
| `start_warranty_claim` | Creates a formal `Support Case` in the ERP with strict **customer-typed email provenance validation** (preventing accidental extraction of store emails from uploaded invoices) | Expandable trace pill + **Support Case Confirmation Card** |
| `check_case_status` | Verifies existing ERP support case progress and outstanding items via Case Number + Email | Expandable trace pill + **Support Case Status Card** |

### 4. Full-Duplex Voice & Multimodal Evidence Pipeline
- **Hands-Free Live Voice Call (`Voice Call`)**: End-to-end low-latency voice conversation powered by Gemini Live, inheriting prior chat context, executing ERP/RAG tools mid-call, supporting natural mid-sentence barge-in, and driving the 3D avatar.
- **Hold-to-Speak Dictation**: Real-time 16kHz PCM streaming speech-to-text powered by DashScope Qwen with a live floating caption popover.
- **Streaming Voice Playback & Graceful Fallback**: Sentence-chunked TTS synthesis drives the 3D avatar when connected, and automatically falls back to browser streaming audio when 3D mode is paused.
- **Direct Evidence Upload**: Supports client-side resized photo previews (passed directly to multimodal vision), fault videos, and PDF purchase invoices uploaded via pre-signed S3 links.

### 5. Cross-Language Human Specialist Handoff (`/agent`)
- **1-on-1 Live Voice Translation**: Seamless escalation from AI chat to a live specialist with real-time bidirectional speech-to-speech translation and live bilingual captions.
- **Context Continuity**: Automatically transfers recent AI conversation turns into the specialist's **AI Handoff Summary** and highlights referenced `SO-…` orders, `SKU-…` products, and `CASE…` numbers under **Case Context**.

---

## System Architecture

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

## Documentation & Setup Guides

Code structure, dependencies, environment configuration, local development, and deployment guides are organized under the respective frontend and backend directories:

- **Frontend Documentation**: [Frontend/README.md](./Frontend/README.md) ([简体中文](./Frontend/README.zh-CN.md)) — Code architecture, dependencies, Vite dev proxy, build & static deployment
- **Backend Documentation**: [Backend/README.md](./Backend/README.md) ([简体中文](./Backend/README.zh-CN.md)) — Module architecture, dependencies, HTTP/WebSocket endpoints, environment variables, RAG seeding, AWS SAM deployment & proxy/sync setup
- **Custom 3D Avatar Guide**: [LAM_CUSTOM_AVATAR_GUIDE.md](./LAM_CUSTOM_AVATAR_GUIDE.md) — Generating and exporting custom LAM 3D character assets
