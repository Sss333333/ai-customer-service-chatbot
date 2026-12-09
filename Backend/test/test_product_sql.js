import dotenv from "dotenv";
dotenv.config();

import assert from "node:assert/strict";
import { execute } from "../src/erp/tools/getProductInfo.js";

/**
 * 冒烟测试：只验证生产 execute() 能跑通三个 SKU，不做独立数据校验；
 * 需要交叉验证数据正确性请用 SuiteQL 直查或 NetSuite 界面。
 * 底层 runSuiteQL 使用 tokenRole=read，测试为只读。
 */
const SKUS = ["109.795.00.1", "IAWFPRLVA", "INVALID_SKU_99999"];

async function run() {
  const results = {};
  for (const sku of SKUS) {
    console.log(`=== getProductInfo smoke test: ${sku} ===`);
    const res = await execute({ query: sku });
    results[sku] = res;
    console.log(JSON.stringify(res, null, 2));
  }

  assert.notStrictEqual(results["109.795.00.1"].exists, false, "109.795.00.1 should exist");
  assert.notStrictEqual(results["IAWFPRLVA"].exists, false, "IAWFPRLVA should exist");
  assert.strictEqual(results["INVALID_SKU_99999"].exists, false, "INVALID_SKU_99999 should not exist");
  assert.strictEqual(typeof results["INVALID_SKU_99999"].error, "string", "INVALID_SKU_99999 should return an error message");

  console.log("=== getProductInfo smoke tests passed ===");
}

run().catch((err) => {
  console.error("Smoke test failed:", err);
  process.exit(1);
});
