// SimilarWeb trafik testi (Scrape.do). src/lib/traffic.ts ile aynı yöntem.
//   node --env-file=.env.local scripts/test-traffic.mjs [domain ...]
const tok = process.env.SCRAPEDO_TOKEN;
if (!tok) {
  console.error("SCRAPEDO_TOKEN boş: .env.local'e yazın.");
  process.exit(1);
}
const domains = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ["trendyol.com", "hepsiburada.com", "amazon.com.tr", "mediamarkt.com.tr", "vatanbilgisayar.com", "teknosa.com", "arzum.com.tr"];

function appData(html) {
  const i = html.indexOf("window.__APP_DATA__");
  const s = i < 0 ? -1 : html.indexOf("{", i);
  if (s < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let e = s; e < html.length; e++) {
    const c = html[e];
    if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) { try { return JSON.parse(html.slice(s, e + 1)); } catch { return null; } }
  }
  return null;
}

const fmt = new Intl.NumberFormat("tr-TR", { notation: "compact", maximumFractionDigits: 1 });

await Promise.all(
  domains.map(async (d) => {
    const p = new URLSearchParams({ token: tok, url: `https://www.similarweb.com/website/${d}/`, geoCode: "tr", super: "true", timeout: "40000" });
    const t0 = Date.now();
    const r = await fetch(`https://api.scrape.do/?${p}`, { signal: AbortSignal.timeout(45_000) }).catch((e) => ({ ok: false, status: 0, text: async () => e.message }));
    const html = await r.text();
    const sec = ((Date.now() - t0) / 1000).toFixed(1);
    const t = appData(html)?.layout?.data?.traffic;
    const total = Number(t?.visitsTotalCount);
    if (!r.ok || !(total > 0)) return console.log(`${d.padEnd(22)} HTTP ${r.status} · ${sec} sn · veri yok ${r.ok ? "" : html.slice(0, 120)}`);
    const hist = (t.history ?? []).filter((h) => h.percentageValue > 0);
    const last = hist.at(-1)?.percentageValue;
    const months = hist.map((h) => `${h.date.slice(0, 7)} ${fmt.format(Math.round((total * h.percentageValue) / last))}`).join(" · ");
    console.log(`${d.padEnd(22)} HTTP ${r.status} · ${sec} sn · son ay ${fmt.format(total)} · ${months}`);
  }),
);
