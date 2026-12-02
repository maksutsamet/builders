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

/** Dönen HTML gerçekten içerik mi, yoksa boş bir SPA kabuğu / ana sayfa mı? */
export function looksLikeContent(html: string): boolean {
  if (html.length < 20_000) return false;
  // Trendyol render modunda ürün yerine bu başlıklı ana sayfa kabuğunu döndürüyor
  if (/<title>[^<]*(Online Alışveriş Sitesi, Türkiye'nin Trend Yolu)/i.test(html)) return false;
  return /ld\+json|og:price|product:price|"price"|\d[\d.]*,\d{2}\s*(TL|₺)|yorum|değerlendirme/i.test(html);
}

/**
 * Önce render'sız dener (hızlı, 3-5 sn; Trendyol'da render'lı istek boş kabuk dönüyor).
 * İçerik yoksa render'lı (headless tarayıcı) tekrar dener.
 * Sahnede tek bir sitenin takılması tüm kiti düşürmesin diye.
 */
// Render'lı isteği hiç yüklenemeyen siteler: Toyzz Shop JS uygulaması, scrape.do tarayıcısı ~57 sn sonra 502 veriyor
// (4 farklı ayar denendi, 2 Ara). Render denemesi atlanır; pipeline boş sayfada ürünü Trendyol/Hepsiburada'dan alır.
const NO_RENDER_HOSTS = /(^|\.)toyzzshop\.com$/i;

export async function scrapeWithFallback(url: string, opts: ScrapeOptions = {}): Promise<ScrapeResult> {
  const first = await scrape(url, { ...opts, render: false });
  if (first.ok && looksLikeContent(first.html)) return first;
  if (NO_RENDER_HOSTS.test(new URL(url).hostname)) return first;
  const second = await scrape(url, { ...opts, render: true });
  if (second.ok && looksLikeContent(second.html)) return second;
  // İkisi de şüpheliyse daha uzun olanı ver, LLM elinden geleni çıkarsın
  if (first.ok && second.ok) return first.html.length >= second.html.length ? first : second;
  return first.ok ? first : second;
}
