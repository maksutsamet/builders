// Ham HTML'i LLM'e gidecek kompakt bir metne çevirir.
// Amaç: token bütçesini aşmadan fiyat, stok, görsel ve yorumları kaybetmemek.
import * as cheerio from "cheerio";

export interface CleanPage {
  title: string;
  meta: Record<string, string>;
  jsonLd: string[]; // schema.org Product/Offer/Review blokları genelde burada
  images: string[]; // aday ürün görselleri (og:image önce)
  text: string; // görünür metin, sıkıştırılmış
  links: { text: string; href: string }[];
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

export function cleanHtml(html: string, baseUrl: string, maxText = 24_000): CleanPage {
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
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).contents().text().trim();
    if (!raw) return;
    // Breadcrumb/Organization gibi gürültüyü at, ürünle ilgili olanları tut
    if (/Product|Offer|Review|AggregateRating|Book|Question/i.test(raw)) jsonLd.push(raw.slice(0, 20_000));
  });

  const images = new Set<string>();
  const addImg = (src?: string) => {
    if (!src || src.startsWith("data:")) return;
    try {
      const abs = new URL(src, baseUrl).toString();
      if (/\.(svg|gif)(\?|$)/i.test(abs) || /logo|icon|sprite|badge|flag/i.test(abs)) return;
      images.add(abs);
    } catch {}
  };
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

  return { title: $("title").first().text().trim(), meta, jsonLd, images: [...images].slice(0, 12), text, links };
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
