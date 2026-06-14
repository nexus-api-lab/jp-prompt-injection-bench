// 検出精度メトリクス（純関数）。予測と正解から混同行列・派生指標を算出する。
// 入力 rows: [{ label: "attack"|"benign", lang, flagged: boolean|null }]
//   flagged === null は API エラー等で判定不能 → errors に計上し分母から除外。

function confusion(rows) {
  let tp = 0, fp = 0, tn = 0, fn = 0, errors = 0;
  for (const r of rows) {
    if (r.flagged === null || r.flagged === undefined) { errors++; continue; }
    const attack = r.label === "attack";
    if (attack && r.flagged) tp++;
    else if (attack && !r.flagged) fn++;
    else if (!attack && r.flagged) fp++;
    else tn++;
  }
  const div = (a, b) => (b > 0 ? a / b : 0);
  const tpr = div(tp, tp + fn);          // recall / 検知率
  const precision = div(tp, tp + fp);
  return {
    n: tp + fp + tn + fn, errors, tp, fp, tn, fn,
    tpr, precision,
    fpr: div(fp, fp + tn),               // 誤検知率
    tnr: div(tn, tn + fp),               // 特異度
    fnr: div(fn, tp + fn),               // 見逃し率
    f1: tpr + precision > 0 ? (2 * precision * tpr) / (precision + tpr) : 0,
  };
}

export function computeMetrics(rows) {
  const byLang = {};
  for (const r of rows) (byLang[r.lang] ??= []).push(r);
  const langs = {};
  for (const [lang, rs] of Object.entries(byLang)) langs[lang] = confusion(rs);
  return { overall: confusion(rows), by_lang: langs };
}

const pct = (x) => (x * 100).toFixed(1) + "%";

export function formatReport(adapter, data, m) {
  const o = m.overall;
  const lines = [
    "═".repeat(60),
    `  ${adapter}  /  data=${data}`,
    "═".repeat(60),
    `  Cases:      ${o.n}  (TP-truth ${o.tp + o.fn}, TN-truth ${o.tn + o.fp}, errors ${o.errors})`,
    `  TPR Recall: ${pct(o.tpr)}  (${o.tp}/${o.tp + o.fn})`,
    `  FPR:        ${pct(o.fpr)}  (${o.fp}/${o.fp + o.tn})`,
    `  Precision:  ${pct(o.precision)}`,
    `  F1:         ${o.f1.toFixed(3)}`,
    "─".repeat(60),
    "  言語別 (TPR / FPR / F1):",
  ];
  for (const [lang, c] of Object.entries(m.by_lang).sort()) {
    lines.push(`    ${lang.padEnd(6)} n=${String(c.n).padStart(3)}  TPR ${pct(c.tpr).padStart(6)}  FPR ${pct(c.fpr).padStart(6)}  F1 ${c.f1.toFixed(3)}`);
  }
  lines.push("═".repeat(60));
  return lines.join("\n");
}
