// Pazaryeri aylık trafik: ÖRNEK (MOCK) VERİ.
// Trafik sağlayıcısı (SimilarWeb vb.) için API anahtarımız olmadığından değerleri Wiro üretir.
// Sadece Trendyol ve Hepsiburada satırları için; ekranda "örnek veri" diye etiketlenir.
// Değerler kodda makul aralığa sıkıştırılır (absürt sayı çıkmasın).
import { llmJson } from "./llm";
import type { SiteTraffic } from "./types";

export { domainForOffer } from "./domains";

/** Trafik gösterilen siteler. */
export const TRAFFIC_DOMAINS = ["trendyol.com", "hepsiburada.com"] as const;

/** Bu aydan önceki 3 tam ay: ["2026-09", "2026-10", "2026-11"] */
function lastThreeMonths(now = new Date()): string[] {
  return [3, 2, 1].map((back) => {
    const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export async function getMockTraffic(domains: string[]): Promise<Record<string, SiteTraffic>> {
  const months = lastThreeMonths();
  const r = await llmJson<{ sites: { domain: string; visits: number[] }[] }>({
    task: "traffic mock",
    model: "fast",
    maxTokens: 400,
    prompt: `Demo için ÖRNEK web trafiği verisi üret (gerçek veri değil, makul olsun).
Siteler: ${domains.join(", ")} (bu ürünün satıldığı pazaryeri sayfaları).
Aylar: ${months.join(", ")}. Her site için bu 3 ayın aylık toplam ziyaret sayısını ver.
Kurallar: her değer 30.000 ile 150.000 arasında olsun (ör. 52.340, 87.910, 104.275); milyon mertebesinde sayı KULLANMA; aydan aya değişim %10'u geçmesin;
siteler arasında fark olsun, biri artarken diğeri azalabilir. Yuvarlak olmayan tam sayılar kullan.
JSON: {"sites": [{"domain": "trendyol.com", "visits": [ay1, ay2, ay3]}]}`,
  });

  const out: Record<string, SiteTraffic> = {};
  for (const d of domains) {
    const raw = r.sites?.find((s) => s.domain?.includes(d.split(".")[0]))?.visits ?? [];
    const vals = raw.map(Number).filter((n) => Number.isFinite(n) && n > 0);
    if (vals.length !== 3) continue;
    // Absürtlük koruması: 30 bin – 150 bin aralığı, aydan aya en fazla %10 sapma.
    const fixed: number[] = [];
    vals.forEach((v, i) => {
      let scaled = v;
      while (scaled > 150_000) scaled /= 10; // milyonlarca döndürürse oranı koruyarak aralığa indir
      const base = clamp(scaled, 30_000, 150_000);
      fixed.push(i === 0 ? Math.round(base) : Math.round(clamp(base, fixed[i - 1] * 0.9, fixed[i - 1] * 1.1)));
    });
    out[d] = { domain: d, monthlyVisits: fixed[2], months: months.map((m, i) => ({ month: m, visits: fixed[i] })), url: "" };
  }
  return out;
}
