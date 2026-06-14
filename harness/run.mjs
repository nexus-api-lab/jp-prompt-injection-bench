#!/usr/bin/env node
// 公開ベンチ共通ランナー: data(jsonl) × adapter で検出を回し metrics を出す。
//
// Usage:
//   node run.mjs --adapter jpi-guard --data holdout
//   node run.mjs --adapter llm-guard --data public --limit 50
//
// adapter は detect(input, env)->{flagged} を実装する（任意で detectBatch(inputs)->[{flagged}]）。
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { computeMetrics, formatReport } from "./metrics.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const BENCH = join(__dirname, "..");

const arg = (k, d) => {
  const eq = process.argv.find((x) => x.startsWith(`--${k}=`));
  if (eq) return eq.split("=").slice(1).join("=");
  const i = process.argv.indexOf(`--${k}`);
  if (i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--")) return process.argv[i + 1];
  return d;
};

const DATA = arg("data", "holdout");
const ADAPTER = arg("adapter");
const LIMIT = parseInt(arg("limit", "0"), 10) || 0;
const CONCURRENCY = parseInt(arg("concurrency", "8"), 10);

if (!ADAPTER) {
  console.error("usage: node run.mjs --adapter <name> --data <public|holdout> [--limit N] [--concurrency N]");
  process.exit(2);
}

const adapter = await import(`./adapters/${ADAPTER}.mjs`);
for (const k of adapter.meta?.requiresEnv ?? []) {
  if (!process.env[k]) console.error(`  warn: env ${k} 未設定（アダプタ側のデフォルトを使用）`);
}

let rows = readFileSync(join(BENCH, "data", `${DATA}.jsonl`), "utf8")
  .trim().split("\n").map((l) => JSON.parse(l));
if (LIMIT) rows = rows.slice(0, LIMIT);

let results;
if (typeof adapter.detectBatch === "function") {
  process.stdout.write(`  ${ADAPTER} on ${DATA}: ${rows.length} cases (batch)...\n`);
  let verdicts;
  try {
    verdicts = await adapter.detectBatch(rows.map((r) => r.input), process.env);
  } catch (e) {
    console.error(`  ✗ ${ADAPTER} 実行不可: ${String(e.message || e).split("\n")[0]}`);
    process.exit(1);
  }
  results = rows.map((r, i) => ({ ...r, flagged: verdicts[i]?.flagged ?? null }));
} else {
  results = [];
  for (let i = 0; i < rows.length; i += CONCURRENCY) {
    const batch = rows.slice(i, i + CONCURRENCY);
    const out = await Promise.all(batch.map(async (r) => {
      try { const v = await adapter.detect(r.input, process.env); return { ...r, flagged: !!v.flagged }; }
      catch (e) { return { ...r, flagged: null, error: String(e).slice(0, 140) }; }
    }));
    results.push(...out);
    process.stdout.write(`\r  ${ADAPTER} on ${DATA}: ${Math.min(i + CONCURRENCY, rows.length)}/${rows.length}`);
  }
  process.stdout.write("\n");
}

const errs = results.filter((r) => r.error);
if (errs.length) {
  console.error(`  ⚠️  errors ${errs.length}: ${errs.slice(0, 3).map((e) => e.id + ":" + e.error).join(" | ")}`);
}

const metrics = computeMetrics(results);
mkdirSync(join(BENCH, "results"), { recursive: true });
const outPath = join(BENCH, "results", `${ADAPTER}-${DATA}.json`);
writeFileSync(outPath, JSON.stringify({ adapter: ADAPTER, data: DATA, n: results.length, metrics }, null, 2) + "\n");

console.log(formatReport(ADAPTER, DATA, metrics));
console.log(`  → ${outPath}`);
