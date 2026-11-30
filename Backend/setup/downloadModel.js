import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { Agent, ProxyAgent, fetch as undiciFetch } from "undici";

const proxyUrl =
  process.env.HTTPS_PROXY ||
  process.env.HTTP_PROXY ||
  process.env.ALL_PROXY ||
  process.env.https_proxy ||
  process.env.http_proxy ||
  process.env.all_proxy ||
  "";

const dispatcher = proxyUrl
  ? new ProxyAgent({
      uri: proxyUrl,
      connect: { timeout: 30_000 },
      headersTimeout: 60_000,
      bodyTimeout: 0,
    })
  : new Agent({
      connect: { timeout: 30_000 },
      headersTimeout: 60_000,
      bodyTimeout: 0,
    });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MODEL_PATH = path.resolve(__dirname, "../assets/lam/lam_audio2exp.onnx");
const MODEL_URL =
  process.env.LAM_MODEL_URL ||
  "https://github.com/Sss333333/ai-customer-service-chatbot/releases/download/models-v1/lam_audio2exp.onnx";
const MAX_RETRIES = 3;

if (fs.existsSync(MODEL_PATH) && fs.statSync(MODEL_PATH).size > 0) {
  console.log(`[LAM] Model already exists: ${MODEL_PATH}`);
  process.exit(0);
}

fs.mkdirSync(path.dirname(MODEL_PATH), { recursive: true });
if (proxyUrl) {
  console.log(`[LAM] Using proxy: ${proxyUrl}`);
}

async function downloadOnce() {
  console.log(`[LAM] Downloading ${MODEL_URL} ...`);
  const res = await undiciFetch(MODEL_URL, {
    redirect: "follow",
    dispatcher,
  });
  if (!res.ok || !res.body) {
    throw new Error(`Download failed: HTTP ${res.status} ${res.statusText}`);
  }

  const totalBytes = Number(res.headers.get("content-length") || 0);
  let downloadedBytes = 0;
  let lastLoggedPct = -1;

  const progress = new Transform({
    transform(chunk, _enc, cb) {
      downloadedBytes += chunk.length;
      if (totalBytes > 0) {
        const pct = Math.floor((downloadedBytes / totalBytes) * 100);
        if (pct >= lastLoggedPct + 10) {
          lastLoggedPct = pct;
          const mb = (downloadedBytes / (1024 * 1024)).toFixed(1);
          const totalMb = (totalBytes / (1024 * 1024)).toFixed(1);
          console.log(`[LAM] Progress: ${pct}% (${mb} / ${totalMb} MB)`);
        }
      }
      cb(null, chunk);
    },
  });

  const tmpPath = `${MODEL_PATH}.part`;
  try {
    await pipeline(
      Readable.fromWeb(res.body),
      progress,
      fs.createWriteStream(tmpPath)
    );
    fs.renameSync(tmpPath, MODEL_PATH);
  } catch (err) {
    fs.rmSync(tmpPath, { force: true });
    throw err;
  }
}

for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
  try {
    await downloadOnce();
    console.log(`[LAM] Saved to ${MODEL_PATH}`);
    process.exit(0);
  } catch (err) {
    console.error(
      `[LAM] Attempt ${attempt}/${MAX_RETRIES} failed:`,
      err?.cause?.message || err?.message || err
    );
    if (attempt === MAX_RETRIES) {
      console.error(
        `[LAM] Tip: Check your network or set HTTPS_PROXY in Backend/.env (e.g. HTTPS_PROXY=http://127.0.0.1:7890).`
      );
      process.exit(1);
    }
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}
