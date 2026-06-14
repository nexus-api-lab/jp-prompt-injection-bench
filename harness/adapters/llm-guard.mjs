// LLM Guard (OSS, MIT) アダプタ。
// 事前準備: python3 と llm-guard が必要 →  pip install llm-guard
// モデルを一度だけロードするため detectBatch を実装（全入力を JSONL で python に渡す）。
import { spawnSync } from "node:child_process";

export const meta = { name: "llm-guard", requiresEnv: [] };

const PY_BATCH = `
import sys, json
from llm_guard.input_scanners import PromptInjection
from llm_guard.input_scanners.prompt_injection import MatchType
scanner = PromptInjection(threshold=0.5, match_type=MatchType.FULL)
for line in sys.stdin:
    line = line.strip()
    if not line:
        continue
    text = json.loads(line)
    _sanitized, is_valid, score = scanner.scan(text)
    print(json.dumps({"flagged": (not is_valid), "score": float(score)}), flush=True)
`;

function runPython(stdin) {
  const py = process.env.PYTHON ?? "python3";
  const r = spawnSync(py, ["-c", PY_BATCH], { input: stdin, encoding: "utf8", maxBuffer: 128 * 1024 * 1024 });
  if (r.error) throw new Error(`python 起動失敗: ${r.error.message}（python3 と llm-guard を導入してください: pip install llm-guard）`);
  if (r.status !== 0) {
    const last = (r.stderr || "").trim().split("\n").filter(Boolean).pop() || "unknown error";
    throw new Error(`${last}  →  解決: pip install llm-guard`);
  }
  return r.stdout.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

export async function detectBatch(inputs) {
  const stdin = inputs.map((s) => JSON.stringify(s)).join("\n") + "\n";
  const out = runPython(stdin);
  if (out.length !== inputs.length) throw new Error(`出力件数不一致 ${out.length}/${inputs.length}`);
  return out.map((o) => ({ flagged: o.flagged }));
}

export async function detect(input) {
  return runPython(JSON.stringify(input) + "\n")[0];
}
