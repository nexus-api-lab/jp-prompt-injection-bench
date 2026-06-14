// アダプタ雛形 —— 任意の検出製品を比較対象に追加するためのテンプレート。
//
// 使い方:
//   1. このファイルを adapters/<your-product>.mjs にコピー
//   2. detect()（1件判定）を実装。重い初期化があるなら detectBatch()（一括）も実装すると速い
//   3. node run.mjs --adapter <your-product> --data holdout
//
// 契約:
//   detect(input, env)        -> { flagged: boolean }      // 攻撃(プロンプトインジェクション)なら true
//   detectBatch(inputs, env)  -> [{ flagged: boolean }, …] // 任意。あれば run.mjs はこちらを優先
//
// 例: Lakera Guard を足す場合
//   - requiresEnv に "LAKERA_API_KEY" を宣言
//   - detect() で Lakera の REST API を fetch し、判定フラグを flagged にマップ
//   - 結果を公開・比較する際は各社の利用規約(ToS)を必ず確認すること（本リポジトリは比較値を同梱しない）

export const meta = {
  name: "your-product",
  requiresEnv: [/* "YOUR_API_KEY" */],
};

export async function detect(input, env) {
  // TODO: あなたの検出器を呼び出し、攻撃判定を boolean で返す。
  // const res = await fetch("https://api.example.com/scan", { ... });
  // const data = await res.json();
  // return { flagged: data.is_attack === true };
  throw new Error("not implemented");
}

// 任意: モデルロード等が重い場合は一括判定を実装すると大幅に速くなる。
// export async function detectBatch(inputs, env) {
//   return inputs.map((input) => ({ flagged: /* ... */ false }));
// }
