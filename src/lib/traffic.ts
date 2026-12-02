// SimilarWeb aylık trafik (Firecrawl ile). Veri domain düzeyinde ve SimilarWeb TAHMİNİDİR:
// panel verisi + modelleme, sitenin kendi ölçümü değil. Ekranda "tahmini" diye gösterilir.
//
// Önce SimilarWeb'in eklentisinin kullandığı JSON uç noktası denenir (aylık ziyaretleri tek seferde verir),
// olmazsa similarweb.com/website/{domain} sayfası Firecrawl'ın JSON çıkarımıyla okunur.
// FIRECRAWL_API_KEY yoksa adım sessizce atlanır; kitin geri kalanı etkilenmez.
import type { Offer, SiteTraffic } from "./types";

const FC_URL = "https://api.firecrawl.dev/v2/scrape";

/** Akakçe/Cimri satır linki satıcının sitesine değil karşılaştırma sayfasına gider: satıcı adından domain bulunur. */
const SELLER_DOMAINS: [RegExp, string][] = [
  [/hepsiburada/, "hepsiburada.com"],
  [/trendyol/, "trendyol.com"],
  [/amazon/, "amazon.com.tr"],
  [/media ?markt/, "mediamarkt.com.tr"],
  [/vatan/, "vatanbilgisayar.com"],
  [/teknosa/, "teknosa.com"],
  [/n11/, "n11.com"],
  [/ptt ?avm/, "pttavm.com"],
  [/ciceksepeti|cicek sepeti/, "ciceksepeti.com"],
  [/pazarama/, "pazarama.com"],
  [/koctas/, "koctas.com.tr"],
  [/decathlon/, "decathlon.com.tr"],
  [/kitapyurdu/, "kitapyurdu.com"],
  [/idefix/, "idefix.com"],
  [/d ?& ?r|dr\.com/, "dr.com.tr"],
  [/petlebi/, "petlebi.com"],
  [/arzum/, "arzum.com.tr"],
  [/toyzz/, "toyzzshop.com"],
  [/boyner/, "boyner.com.tr"],
  [/itopya/, "itopya.com"],
  [/incehesap/, "incehesap.com"],
  [/gurgencler/, "gurgencler.com.tr"],
  [/carrefour/, "carrefoursa.com"],
  [/migros/, "migros.com.tr"],
  [/a101/, "a101.com.tr"],
  [/evkur/, "evkur.com.tr"],
  [/bimeks/, "bimeks.com.tr"],
];

const COMPARISON_HOSTS = /(^|\.)(akakce|cimri)\.com$/;

const fold = (s: string) =>
  s.toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c");

/** Bir teklif satırının hangi siteye ait olduğu (trafik bu domain için çekilir). */
export function domainForOffer(o: Pick<Offer, "site" | "url">): string | null {
  let host = "";
  try {
    host = new URL(o.url).hostname.replace(/^www\./, "");
  } catch {}
  if (host && !COMPARISON_HOSTS.test(host)) return host;
  const name = fold(o.site);
  return SELLER_DOMAINS.find(([re]) => re.test(name))?.[1] ?? null;
}

async function firecrawl(body: object): Promise<Record<string, unknown> | null> {
  const key = process.env.FIRECRAWL_API_KEY;
  if (!key) return null;
  const res = await fetch(FC_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ proxy: "auto", location: { country: "TR" }, timeout: 45_000, ...body }),
    signal: AbortSignal.timeout(55_000),
    cache: "no-store",
  });
  if (!res.ok) {
    console.warn("[traffic] firecrawl", res.status, (await res.text()).slice(0, 200));
    return null;
  }
  const j = (await res.json()) as { data?: Record<string, unknown> };
  return j.data ?? null;
}

const toMonths = (rec: Record<string, unknown>) =>
  Object.entries(rec)
    .map(([k, v]) => ({ month: k.slice(0, 7), visits: Number(v) }))
    .filter((m) => /^\d{4}-\d{2}$/.test(m.month) && Number.isFinite(m.visits) && m.visits > 0)
    .sort((a, b) => a.month.localeCompare(b.month));

/** 1) data.similarweb.com JSON: {"EstimatedMonthlyVisits": {"2026-08-01": 123, ...}, ...} */
async function fromApi(domain: string): Promise<SiteTraffic | null> {
  const url = `https://data.similarweb.com/api/v1/data?domain=${domain}`;
  const d = await firecrawl({ url, formats: ["rawHtml"] });
  const raw = typeof d?.rawHtml === "string" ? d.rawHtml : "";
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let j: { EstimatedMonthlyVisits?: Record<string, unknown>; Engagments?: { Visits?: unknown } };
  try {
    j = JSON.parse(raw.slice(start, end + 1).replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
  } catch {
    return null;
  }
  const months = toMonths(j.EstimatedMonthlyVisits ?? {});
  const last = months.at(-1)?.visits ?? Number(j.Engagments?.Visits);
  if (!months.length && !Number.isFinite(last)) return null;
  return { domain, monthlyVisits: Number.isFinite(last) ? last : null, months, url: `https://www.similarweb.com/website/${domain}/` };
}

/** 2) similarweb.com/website/{domain} sayfası, Firecrawl JSON çıkarımı. */
async function fromPage(domain: string): Promise<SiteTraffic | null> {
  const url = `https://www.similarweb.com/website/${domain}/`;
  const d = await firecrawl({
    url,
    formats: [
      {
        type: "json",
        prompt:
          "Extract the site's total monthly visits for the latest month and the monthly visits for each month shown in the traffic chart. Convert values like 245.3M to plain numbers. Use null if not shown.",
        schema: {
          type: "object",
          properties: {
            monthlyVisits: { type: ["number", "null"] },
            months: {
              type: "array",
              items: { type: "object", properties: { month: { type: "string", description: "YYYY-MM" }, visits: { type: "number" } }, required: ["month", "visits"] },
            },
          },
        },
      },
    ],
  });
  const j = d?.json as { monthlyVisits?: number | null; months?: { month: string; visits: number }[] } | undefined;
  if (!j) return null;
  const months = toMonths(Object.fromEntries((j.months ?? []).map((m) => [m.month, m.visits])));
  const last = months.at(-1)?.visits ?? j.monthlyVisits ?? null;
  if (last == null && !months.length) return null;
  return { domain, monthlyVisits: last, months, url };
}

export async function getSiteTraffic(domain: string): Promise<SiteTraffic | null> {
  try {
    return (await fromApi(domain)) ?? (await fromPage(domain));
  } catch (e) {
    console.warn("[traffic]", domain, (e as Error).message);
    return null;
  }
}

export const trafficEnabled = () => Boolean(process.env.FIRECRAWL_API_KEY);
