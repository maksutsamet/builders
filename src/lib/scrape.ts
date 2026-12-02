// Scrape.do istemcisi: her çağrı istek anında canlı tarama yapar (önbellek yok).
// render=true  → headless tarayıcı, JS ile yüklenen fiyat/yorumlar için
// super=true   → residential/mobil proxy, pazaryeri anti-bot korumaları için
// geoCode=tr   → Türkiye IP'si, TL fiyatlar

export interface ScrapeResult {
  ok: boolean;
  status: number;
  html: string;
  ms: number;
  url: string;
  error?: string;
}

export interface ScrapeOptions {
  render?: boolean;
  super?: boolean;
  timeoutMs?: number;
  /** render modunda sayfa yüklendikten sonra beklenecek süre (lazy yorumlar için) */
  waitMs?: number;
}

export async function scrape(url: string, opts: ScrapeOptions = {}): Promise<ScrapeResult> {
  const token = process.env.SCRAPEDO_TOKEN;
  if (!token) throw new Error("SCRAPEDO_TOKEN tanımlı değil");
  const { render = true, super: sup = true, timeoutMs = 90_000, waitMs } = opts;

  const params = new URLSearchParams({ token, url, geoCode: "tr" });
  if (render) params.set("render", "true");
  if (sup) params.set("super", "true");
  if (render && waitMs) params.set("customWait", String(waitMs));
  // scrape.do kendi tarafındaki zaman aşımı (ms)
  params.set("timeout", String(Math.min(timeoutMs - 5_000, 60_000)));

  const t0 = Date.now();
  try {
    const res = await fetch(`https://api.scrape.do/?${params}`, {
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    const html = await res.text();
    return { ok: res.ok, status: res.status, html, ms: Date.now() - t0, url, error: res.ok ? undefined : html.slice(0, 300) };
  } catch (e) {
    return { ok: false, status: 0, html: "", ms: Date.now() - t0, url, error: (e as Error).message };
  }
}

/**
 * Önce render'lı dener; başarısız olursa (ya da sayfa boşsa) render'sız tekrar dener.
 * Sahnede tek bir sitenin takılması tüm kiti düşürmesin diye.
 */
export async function scrapeWithFallback(url: string, opts: ScrapeOptions = {}): Promise<ScrapeResult> {
  const first = await scrape(url, { render: true, ...opts });
  if (first.ok && first.html.length > 5_000) return first;
  const second = await scrape(url, { ...opts, render: false });
  if (second.ok && second.html.length > (first.html.length || 0)) return second;
  return first.ok ? first : second;
}
