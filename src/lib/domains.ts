// Teklif satırı → site domain eşlemesi (istemci ve sunucu ortak; sunucu kodu import etmez).
import type { Offer } from "./types";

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
