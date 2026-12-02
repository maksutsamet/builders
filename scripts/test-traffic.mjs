// SimilarWeb trafik testi (Firecrawl). Kullanım:
//   node --env-file=.env.local scripts/test-traffic.mjs [domain ...]
// Varsayılan: trendyol.com hepsiburada.com. Her domain için iki yolu da dener ve ne geldiğini yazar.
const key = process.env.FIRECRAWL_API_KEY;
if (!key) {
  console.error("FIRECRAWL_API_KEY boş: .env.local'e yazın.");
  process.exit(1);
}
const domains = process.argv.slice(2).length ? process.argv.slice(2) : ["trendyol.com", "hepsiburada.com"];

async function fc(body) {
  const t0 = Date.now();
  const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ proxy: "auto", location: { country: "TR" }, timeout: 45_000, ...body }),
    signal: AbortSignal.timeout(60_000),
  });
  const text = await res.text();
  return { status: res.status, ms: Date.now() - t0, text };
}

for (const d of domains) {
  console.log(`\n=== ${d} ===`);
  // 1) JSON uç noktası
  const a = await fc({ url: `https://data.similarweb.com/api/v1/data?domain=${d}`, formats: ["rawHtml"] }).catch((e) => ({ status: 0, ms: 0, text: e.message }));
  let months = null;
  try {
    const raw = JSON.parse(a.text)?.data?.rawHtml ?? "";
    const j = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1).replace(/&quot;/g, '"'));
    months = j.EstimatedMonthlyVisits ?? null;
  } catch {}
  console.log(`[api]  HTTP ${a.status} · ${(a.ms / 1000).toFixed(1)} sn ·`, months ? months : `veri yok → ${a.text.slice(0, 200)}`);
  if (months) continue;

  // 2) Sayfa + JSON çıkarımı
  const b = await fc({
    url: `https://www.similarweb.com/website/${d}/`,
    formats: [{ type: "json", prompt: "Total monthly visits for the latest month and monthly visits per month in the traffic chart, as plain numbers.", schema: { type: "object", properties: { monthlyVisits: { type: ["number", "null"] }, months: { type: "array", items: { type: "object", properties: { month: { type: "string" }, visits: { type: "number" } } } } } } }],
  }).catch((e) => ({ status: 0, ms: 0, text: e.message }));
  let json = null;
  try {
    json = JSON.parse(b.text)?.data?.json ?? null;
  } catch {}
  console.log(`[page] HTTP ${b.status} · ${(b.ms / 1000).toFixed(1)} sn ·`, json ?? `veri yok → ${b.text.slice(0, 200)}`);
}
