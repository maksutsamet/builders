// SimilarWeb aylık trafik (Scrape.do ile). Veri domain düzeyinde ve SimilarWeb TAHMİNİDİR:
// panel verisi + modelleme, sitenin kendi ölçümü değil. Ekranda "tahmini" diye gösterilir.
// Hata ya da veri yoksa hücre "—" olur; kitin geri kalanı etkilenmez.
import { scrape } from "./scrape";
import type { SiteTraffic } from "./types";

export { domainForOffer } from "./domains";

/** `window.__APP_DATA__ = {...}` nesnesini HTML'den keser (dengeli parantez, string içi kaçışlara dikkat). */
function appData(html: string): Record<string, unknown> | null {
  const i = html.indexOf("window.__APP_DATA__");
  const s = i < 0 ? -1 : html.indexOf("{", i);
  if (s < 0) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let e = s; e < html.length; e++) {
    const c = html[e];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) {
      try {
        return JSON.parse(html.slice(s, e + 1));
      } catch {
        return null;
      }
    }
  }
  return null;
}

interface SwTraffic {
  visitsTotalCount?: number;
  history?: { date: string; percentageValue: number }[];
}

/**
 * similarweb.com/website/{domain}/ sayfası Scrape.do ile (render'sız, ~4 sn) çekilir.
 * Firecrawl'ın tüm motorları ve data.similarweb.com JSON uç noktası SimilarWeb tarafından engelleniyor (2 Ara 2026 testi).
 *
 * Sayfadaki veri: traffic.visitsTotalCount = son ayın ziyaret sayısı; traffic.history = son 3 ay, ama
 * grafik ölçeğine göre YÜZDE (percentageValue). Aylık sayı son aya oranlanarak bulunur:
 *   ay_i = visitsTotalCount × pv_i / pv_son   (Trendyol'da Eki/Eyl oranı sayfadaki visitsTotalCountChange ile birebir tuttu)
 */
async function fromPage(domain: string): Promise<SiteTraffic | null> {
  const url = `https://www.similarweb.com/website/${domain}/`;
  const r = await scrape(url, { render: false, timeoutMs: 45_000 });
  if (!r.ok) {
    console.warn("[traffic]", domain, r.status, r.error?.slice(0, 120));
    return null;
  }
  const data = (appData(r.html)?.layout as { data?: { traffic?: SwTraffic } } | undefined)?.data;
  const t = data?.traffic;
  const total = Number(t?.visitsTotalCount);
  if (!t || !Number.isFinite(total) || total <= 0) return null; // küçük sitelerde SimilarWeb veri göstermiyor
  const hist = (t.history ?? []).filter((h) => h?.date && Number(h.percentageValue) > 0);
  const lastPv = Number(hist.at(-1)?.percentageValue);
  const months =
    hist.length && lastPv > 0
      ? hist.map((h) => ({ month: h.date.slice(0, 7), visits: Math.round((total * Number(h.percentageValue)) / lastPv) }))
      : [];
  return { domain, monthlyVisits: total, months, url };
}

export async function getSiteTraffic(domain: string): Promise<SiteTraffic | null> {
  try {
    return await fromPage(domain);
  } catch (e) {
    console.warn("[traffic]", domain, (e as Error).message);
    return null;
  }
}

export const trafficEnabled = () => Boolean(process.env.SCRAPEDO_TOKEN);
