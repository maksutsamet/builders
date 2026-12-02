// Ham HTML'i LLM'e gidecek kompakt bir metne çevirir.
// Amaç: token bütçesini aşmadan fiyat, stok, görsel ve yorumları kaybetmemek.
import * as cheerio from "cheerio";

export interface CleanPage {
  title: string;
  meta: Record<string, string>;
  jsonLd: string[]; // schema.org Product/Offer/Review blokları genelde burada
  images: string[]; // aday ürün görselleri (og:image önce)
  /** Güvenilir ürün fotoğrafı: JSON-LD Product.image, yoksa og:image. LLM seçiminden önce kullanılır. */
  productImage?: string;
  text: string; // görünür metin, sıkıştırılmış
  links: { text: string; href: string }[];
  /** Sayfa verisine gömülü yorumlar (JSON-LD reviewBody, Trendyol "comment" gibi). İsim alınmaz (KVKK). */
  reviews: { text: string; rating: number | null }[];
}

/**
 * Yorumlar çoğu pazaryerinde görünür HTML'de değil, sayfaya gömülü JSON'da gelir
 * (Trendyol /yorumlar: {"userFullName":..,"rate":5,"comment":".."}, JSON-LD: "reviewBody").
 * Görünür metinden çıkarılamadıkları için doğrudan HTML'den okunur.
 * Sadece metin ve puan alınır; isim/kullanıcı alanlarına dokunulmaz.
 */
export function embeddedReviews(html: string, max = 80): { text: string; rating: number | null }[] {
  const out: { text: string; rating: number | null }[] = [];
  const seen = new Set<string>();
  const re = /"(comment|reviewBody|commentText|reviewText)"\s*:\s*"((?:[^"\\]|\\.){8,3000})"/g;
  for (const m of html.matchAll(re)) {
    let text: string;
    try {
      text = (JSON.parse(`"${m[2]}"`) as string).replace(/\s+/g, " ").trim();
    } catch {
      continue;
    }
    if (text.length < 8 || seen.has(text.slice(0, 80))) continue;
    seen.add(text.slice(0, 80));
    // Puan genelde aynı nesnede, yorumun hemen önünde ya da arkasında. Yoruma en yakın olanı al
    // (yakındaki ürün ortalaması "ratingValue": 4.6 gibi değerleri yakalamamak için).
    const start = Math.max(0, m.index! - 300);
    const end = m.index! + m[0].length;
    let rating: number | null = null;
    let best = Infinity;
    for (const r of html.slice(start, end + 300).matchAll(/"(?:rate|rating|ratingValue|star)"\s*:\s*"?(\d(?:\.\d)?)/g)) {
      const pos = start + r.index!;
      const dist = pos < m.index! ? m.index! - pos : pos - end;
      const v = Number(r[1]);
      if (dist < best && v >= 1 && v <= 5) {
        best = dist;
        rating = v;
      }
    }
    out.push({ text: text.slice(0, 600), rating });
    if (out.length >= max) break;
  }
  return out;
}

const META_KEYS = [
  "og:title",
  "og:description",
  "og:image",
  "og:price:amount",
  "product:price:amount",
  "product:price:currency",
  "product:availability",
  "description",
  "twitter:image",
];

function absUrl(src: string | undefined, baseUrl: string): string | undefined {
  if (!src || src.startsWith("data:")) return undefined;
  try {
    return new URL(src, baseUrl).toString();
  } catch {
    return undefined;
  }
}

/** JSON-LD bloklarında @type Product olan nesnenin ilk görseli (string | string[] | {url} | [{url}]). */
function jsonLdProductImage(blocks: string[], baseUrl: string): string | undefined {
  const pick = (img: unknown): string | undefined => {
    if (typeof img === "string") return img;
    if (Array.isArray(img)) return pick(img[0]);
    if (img && typeof img === "object") return pick((img as { url?: unknown; contentUrl?: unknown }).url ?? (img as { contentUrl?: unknown }).contentUrl);
    return undefined;
  };
  const isProduct = (t: unknown) => t === "Product" || (Array.isArray(t) && t.includes("Product"));
  const visit = (node: unknown, depth = 0): string | undefined => {
    if (!node || typeof node !== "object" || depth > 4) return undefined;
    if (Array.isArray(node)) {
      for (const n of node) {
        const r = visit(n, depth + 1);
        if (r) return r;
      }
      return undefined;
    }
    const o = node as Record<string, unknown>;
    if (isProduct(o["@type"])) {
      const img = pick(o.image);
      if (img) return img;
    }
    return visit(o["@graph"], depth + 1);
  };
  for (const b of blocks) {
    try {
      const r = visit(JSON.parse(b));
      const abs = absUrl(r, baseUrl);
      if (abs) return abs;
    } catch {}
  }
  return undefined;
}

export function cleanHtml(html: string, baseUrl: string, maxText = 24_000): CleanPage {
  const reviews = embeddedReviews(html);
  const $ = cheerio.load(html);

  const meta: Record<string, string> = {};
  $("meta").each((_, el) => {
    const k = $(el).attr("property") || $(el).attr("name") || $(el).attr("itemprop");
    const v = $(el).attr("content");
    if (k && v && (META_KEYS.includes(k) || k.startsWith("product:") || k === "price" || k === "priceCurrency" || k === "availability")) {
      meta[k] = v.slice(0, 500);
    }
  });

  const jsonLd: string[] = [];
  const jsonLdFull: string[] = []; // kesilmemiş: JSON.parse için (görsel seçimi)
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).contents().text().trim();
    if (!raw) return;
    // Breadcrumb/Organization gibi gürültüyü at, ürünle ilgili olanları tut
    if (/Product|Offer|Review|AggregateRating|Book|Question/i.test(raw)) {
      jsonLd.push(raw.slice(0, 20_000));
      jsonLdFull.push(raw);
    }
  });

  const images = new Set<string>();
  const addImg = (src?: string) => {
    if (!src || src.startsWith("data:")) return;
    try {
      const abs = new URL(src, baseUrl).toString();
      if (/\.(svg|gif)(\?|$)/i.test(abs) || /logo|icon|sprite|badge|flag/i.test(abs)) return;
      // Site grafikleri ürün fotoğrafı değil (testte Toyzz'da altbilgi, Amazon'da LEGO kampanya afişi seçilmişti)
      if (/footer|banner|loading|payment|odeme|kampanya|campaign|marketing|\/images\/G\//i.test(abs)) return;
      images.add(abs);
    } catch {}
  };
  // Güvenilir ürün fotoğrafı: sayfanın yapısal verisindeki Product nesnesinin görseli, yoksa og:image.
  // Eskiden Wiro aday listesinden seçiyordu; liste önerilen ürünler/logo/kampanya görselleri de içerdiği
  // için bazen alakasız bir görsel seçiyordu.
  const productImage =
    jsonLdProductImage(jsonLdFull, baseUrl) ??
    absUrl(meta["og:image"], baseUrl) ??
    // Amazon'da JSON-LD/og:image yok; ana görsel #landingImage (kitapta #imgBlkFront), yüksek çözünürlük data-old-hires'ta
    absUrl($("#landingImage").attr("data-old-hires") || $("#landingImage").attr("src") || $("#imgBlkFront").attr("src"), baseUrl);
  addImg(productImage);
  addImg(meta["og:image"]);
  addImg(meta["twitter:image"]);
  for (const block of jsonLd) {
    for (const m of block.matchAll(/"image"\s*:\s*(?:\[\s*)?"([^"]+)"/g)) addImg(m[1]);
  }
  $("img").each((_, el) => {
    if (images.size >= 12) return;
    addImg($(el).attr("data-src") || $(el).attr("src"));
  });

  const links: { text: string; href: string }[] = [];
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    const text = $(el).text().replace(/\s+/g, " ").trim() || $(el).attr("title") || "";
    if (!href || href.startsWith("#") || href.startsWith("javascript")) return;
    try {
      links.push({ text: text.slice(0, 160), href: new URL(href, baseUrl).toString() });
    } catch {}
  });

  $("script, style, noscript, svg, iframe, header nav, footer, link").remove();
  const text = $("body")
    .text()
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim()
    .slice(0, maxText);

  return { title: $("title").first().text().trim(), meta, jsonLd, images: [...images].slice(0, 12), productImage, text, links, reviews };
}

/** LLM prompt'una girecek tek parça metin. */
export function pageForLlm(p: CleanPage, maxJsonLd = 20_000): string {
  return [
    `BAŞLIK: ${p.title}`,
    `META: ${JSON.stringify(p.meta)}`,
    p.jsonLd.length ? `JSON-LD:\n${p.jsonLd.join("\n").slice(0, maxJsonLd)}` : "",
    p.images.length ? `GÖRSELLER:\n${p.images.join("\n")}` : "",
    `SAYFA METNİ:\n${p.text}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}
