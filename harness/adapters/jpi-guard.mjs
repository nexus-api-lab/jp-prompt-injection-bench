// jpi-guard 自社API アダプタ。
// env: JPI_API_KEY（利用者は自分のキーを設定）, JPI_API_BASE（API エンドポイント。利用者が設定）。
export const meta = { name: "jpi-guard", requiresEnv: ["JPI_API_KEY", "JPI_API_BASE"] };

const API_BASE = process.env.JPI_API_BASE;
const API_KEY = process.env.JPI_API_KEY;

export async function detect(input) {
  if (!API_KEY) throw new Error("環境変数 JPI_API_KEY を設定してください（試用キーは jpi-guard のサイトで取得できます）");
  if (!API_BASE) throw new Error("環境変数 JPI_API_BASE に API エンドポイントを設定してください（例: https://<your-host>）");
  const res = await fetch(`${API_BASE}/v1/external-content-cleanse`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${API_KEY}` },
    body: JSON.stringify({ content: input, strictness: "medium" }),
  });
  if (res.status === 429) {
    await new Promise((r) => setTimeout(r, 2000));
    return detect(input);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return { flagged: data.injection_detected === true };
}
