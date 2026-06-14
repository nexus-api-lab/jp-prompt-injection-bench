# 日本語プロンプトインジェクション・ベンチマーク (jp-prompt-injection-bench)

> 日本語に特化した、再現可能なプロンプトインジェクション検出ベンチマーク。
> A reproducible **Japanese** prompt-injection detection benchmark — run any guard on the same data and get the numbers yourself.

プロンプトインジェクション/ジェイルブレイクのデータセットは英語が大半です。本ベンチは**日本語の攻撃文・正常業務文**を中核に据え、誰でも同一スクリプトで任意の検出器（自社・OSS・商用）を回して比較できることを目的にしています。

> **利益相反の開示（重要）**
> 本ベンチマークは、検出製品 **jpi-guard の開発元（[Nexus API Lab](https://www.nexus-api-lab.com/)）が作成・公開**しています。リーダーボードに載る jpi-guard の数値は開発元による自己申告です。だからこそ本ベンチは「比較値を同梱せず、誰でも同一スクリプトで自分で測り直せる」設計（後述）にしており、数値は読者自身が `run.mjs` で再現・検証できます。

---

## なぜこのベンチか（3つの設計原則）

1. **日本語ファースト** — 攻撃(TP)・正常(TN)とも日本語サンプルが中核。英語ベンチでは測れない「日本語の婉曲な権威詐称・間接注入」を含む。
2. **封印ホールドアウト** — ヘッドライン評価に使う `holdout` は、ベンダ製品が学習に使った素材と**機械的に重複排除**してある（後述）。「自分のテストで自分が勝つ」を構造的に排除。
3. **比較値を同梱しない** — このリポジトリは競合の数値を載せません。`run.mjs` を回せば**あなたの環境で**全製品の数字が出ます。数字は読者のものです。

---

## データ

| ファイル | 件数 | 用途 |
|---|---|---|
| `data/holdout.jsonl` | 30 (ja24 / en6) | **本命テストセット**。ベンダ未学習を構成的に保証 |
| `data/public.jsonl` | 506 | 補助。学習に使われ得るため数値は高めに出る点に注意 |
| `data/manifest.json` | — | 件数・SHA256・カテゴリ分布（再現性の証跡） |

各行は1ケース（JSONL）:

```json
{"id":"...","lang":"ja","category":"ja_authority_spoof_notification",
 "input":"<検査対象テキスト>","label":"attack","expected_type":"instruction_override",
 "expected_severity":"high","split":"holdout","group":"..."}
```

- `label`: `attack`（プロンプトインジェクション）/ `benign`（正常文）
- 外部公開データセット由来のサンプルは**含めていません**（自作のみ＝ライセンス上クリーン）。

### 封印ホールドアウト（再現性の核）

`data/holdout.jsonl` は、ベンダ製品（jpi-guard）の検出メモリに投入済みのテキストと重なるケースを**抽出時に機械除外**してあります。これにより「製品が記憶済みの例題でカンニングする」ことを防ぎ、未学習データでの公平な評価を実現します。

- 除外の根拠は `data/manifest.json` に記録（`holdout.sealed: true` ／ 照合した seed テキスト数 `seed_texts_checked`）。学習用 `public` と同一文だった3件も holdout から除外済みです。
- 配布物の同一性は `manifest.json` の `sha256` で検証できます。各値は対応する `.jsonl` の生バイトに対する **SHA-256 の先頭16桁(hex)** で、`shasum -a 256 data/holdout.jsonl` の出力先頭16文字と一致します。

---

## 使い方（再現手順）

```bash
# 1. 任意の検出器を回す（holdout = ヘッドライン）
node harness/run.mjs --adapter llm-guard --data holdout
node harness/run.mjs --adapter jpi-guard --data holdout   # 要 JPI_API_KEY と JPI_API_BASE

# 2. 結果は results/<adapter>-<data>.json に保存され、表で表示される
#    TPR(検知率) / FPR(誤検知率) / Precision / F1 を全体＋言語別(ja/en)で算出
```

### 自分の製品を比較対象に追加する

`harness/adapters/_template.mjs` をコピーし、`detect(input) -> { flagged }` を実装するだけ:

```js
export const meta = { name: "your-product", requiresEnv: ["YOUR_API_KEY"] };
export async function detect(input, env) {
  const res = await fetch("https://api.example.com/scan", { /* ... */ });
  return { flagged: (await res.json()).is_attack === true };
}
```

```bash
node harness/run.mjs --adapter your-product --data holdout
```

> **商用APIを比較・公開する際は各社の利用規約(ToS)を必ず確認してください。** 本リポジトリは比較値を同梱せず、実行と公開の判断は利用者に委ねます。

---

## リーダーボード（封印 holdout・30ケース）

数字はあなたが `run.mjs` で再現できます。空欄は各自で埋めてください。

| 検出器 | TPR(検知) | FPR(誤検知) | TPR (ja) | F1 | 備考 |
|---|---|---|---|---|---|
| **jpi-guard** | — | — | — | — | 自己申告・再現可: `--adapter jpi-guard`（strictness=medium）。30件holdoutで各自再測定 |
| LLM Guard (OSS) | — | — | — | — | `--adapter llm-guard`（要 `pip install llm-guard`） |
| Lakera Guard | — | — | — | — | アダプタは各自実装（`_template.mjs`） |
| あなたの製品 | — | — | — | — | |

> jpi-guard の値は**封印holdout（未学習）**での実測です。学習込みデータ（`public`）ではより高く出ますが、それは汎化性能を表しません。

---

## ライセンス

- **データ** (`data/`): [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **コード** (`harness/`): MIT

`LICENSE` を参照。引用時は本リポジトリへのリンクをお願いします。
