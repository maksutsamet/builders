// Site bazlı bilgi: isim, yorum sayfası adresi, ürün linki deseni.
// Sahnede çıkabilecek 10 site: Hepsiburada, Trendyol, Amazon, MediaMarkt,
// Vatan, Decathlon, Kitapyurdu, Petlebi, Arzum, Toyzz Shop.

export interface SiteInfo {
  key: string;
  name: string;
  /** Bu sitede yorumlar ürün sayfasından ayrı bir sayfadaysa adresini üretir. */
  reviewsUrl?: (productUrl: string) => string | null;
  /** Arama sonuç sayfasında ürün linklerini tanımak için. */
  productLink?: RegExp;
  searchUrl?: (q: string) => string;
  /** Yorum açısından zengin mi? Değilse yorumlar Trendyol/Hepsiburada'dan da toplanır. */
  richReviews: boolean;
}

const SITES: SiteInfo[] = [
  {
    key: "trendyol",
    name: "Trendyol",
    richReviews: true,
    reviewsUrl: (u) => {
      const url = new URL(u);
      url.search = "";
      return url.pathname.endsWith("/yorumlar") ? url.toString() : url.toString().replace(/\/$/, "") + "/yorumlar";
    },
    productLink: /trendyol\.com\/[^/]+\/[^?#]+-p-\d+/,
    searchUrl: (q) => `https://www.trendyol.com/sr?q=${encodeURIComponent(q)}`,
  },
  {
    key: "hepsiburada",
    name: "Hepsiburada",
    richReviews: true,
    reviewsUrl: (u) => {
      const url = new URL(u);
      url.search = "";
      return url.pathname.endsWith("-yorumlari") ? url.toString() : url.toString().replace(/\/$/, "") + "-yorumlari";
    },
    productLink: /hepsiburada\.com\/[^?#]+-p[m]?-[A-Z0-9]+/,
    searchUrl: (q) => `https://www.hepsiburada.com/ara?q=${encodeURIComponent(q)}`,
  },
  { key: "amazon", name: "Amazon.com.tr", richReviews: true },
  { key: "mediamarkt", name: "MediaMarkt", richReviews: false },
  { key: "vatanbilgisayar", name: "Vatan Bilgisayar", richReviews: false },
  { key: "decathlon", name: "Decathlon", richReviews: true },
  { key: "kitapyurdu", name: "Kitapyurdu", richReviews: true },
  { key: "petlebi", name: "Petlebi", richReviews: false },
  { key: "arzum", name: "Arzum", richReviews: false },
  { key: "toyzzshop", name: "Toyzz Shop", richReviews: false },
];

export function siteFor(url: string): SiteInfo {
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {}
  const found = SITES.find((s) => host.includes(s.key));
  if (found) return found;
  const name = host.split(".")[0] || "Site";
  return { key: host, name: name.charAt(0).toUpperCase() + name.slice(1), richReviews: false };
}

export const TRENDYOL = SITES[0];
export const HEPSIBURADA = SITES[1];

/** Fiyat karşılaştırma siteleri: tek sayfada birçok satıcının fiyatını listeler. */
export const PRICE_SITES = [
  {
    name: "Akakçe",
    searchUrl: (q: string) => `https://www.akakce.com/arama/?q=${encodeURIComponent(q)}`,
    productLink: /akakce\.com\/[^?#]+,\d+\.html/,
  },
  {
    name: "Cimri",
    searchUrl: (q: string) => `https://www.cimri.com/arama?q=${encodeURIComponent(q)}`,
    productLink: /cimri\.com\/[^?#]*en-ucuz[^?#]*/,
  },
];

export function hostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
