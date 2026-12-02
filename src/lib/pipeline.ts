// Ajan hattı: link → canlı tarama → çıkarım → ek kaynaklar → analiz → metin.
// Wiro (LLM) yönetir, Scrape.do veriyi getirir, fal içeriği üretir.
//
//   1. read     Ürün sayfası Scrape.do ile çekilir, Wiro JSON'a çevirir.
//               Fotoğraf elde edilir edilmez fal sahne görseli işi başlar (analizi beklemez).
//   2. sources  Akakçe/Cimri'de aynı ürün bulunur, satıcı fiyatları/stokları çıkarılır.
//   3. reviews  Ürünün yorum sayfası + yorumu az olan sitelerde Trendyol/Hepsiburada'dan yorumlar.
//   4. voice    Övülen 3 özellik, 3 vazgeçme sebebi, sık sorulan sorular (kaynaklı).
//   5. copy     Müşteri sesine göre başlık, açıklama, itiraz cevapları, SSS + fiyat yorumu.
//   6. ads      Reklam önerileri (ads.ts): ürüne göre 3–6 öneri, copy ile paralel; hata verirse gizlenir.
import { cleanHtml, pageForLlm, type CleanPage } from "./html";
import { llmJson } from "./llm";
import { scrapeWithFallback } from "./scrape";
import { HEPSIBURADA, PRICE_SITES, TRENDYOL, siteFor, type SiteInfo } from "./sites";
import { kvGet, kvSet } from "./store";
import { emptyMedia, failMedia, saveMedia, startImageJob } from "./media";
import { uploadSourceImage } from "./fal";
import { STEP_DEFS } from "./constants";
import { generateAdRecommendations } from "./ads";
import { domainForOffer, getSiteTraffic, trafficEnabled } from "./traffic";
import type { Kit, MarketSummary, Offer, PageCopy, Product, QAItem, Review, Source, StepId, StepStatus, VoiceOfCustomer } from "./types";

const kitKey = (id: string) => `kit:${id}`;

export async function getKit(id: string) {
  return kvGet<Kit>(kitKey(id));
}

export async function createKit(inputUrl: string): Promise<Kit> {
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
  const now = Date.now();
  const kit: Kit = {
    id,
    inputUrl,
    createdAt: now,
    updatedAt: now,
    status: "running",
    steps: STEP_DEFS.map((s) => ({ id: s.id, label: s.label, sponsors: [...s.sponsors], status: "pending" as StepStatus })),
    offers: [],
    reviews: [],
    qa: [],
    sources: [],
  };
  await kvSet(kitKey(id), kit);
  await saveMedia(id, emptyMedia());
  return kit;
}

// ---------------------------------------------------------------------------
// Yardımcılar

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`${label} zaman aşımı (${ms / 1000}s)`)), ms))]);
}

const num = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    // "1.299,90 TL" → 1299.90
    const s = v.replace(/[^\d.,]/g, "");
    const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
};

const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);

// ---------------------------------------------------------------------------
// Wiro: sayfadan yapılandırılmış veri

interface ExtractedPage {
  product: {
    name?: string;
    brand?: string;
    model?: string;
    category?: string;
    price?: number | string | null;
    currency?: string;
    inStock?: boolean | null;
    imageUrl?: string | null;
    rating?: number | null;
    reviewCount?: number | null;
    features?: string[];
    searchQuery?: string;
  };
  reviews?: { text: string; rating?: number | null }[];
  qa?: { question: string; answer?: string }[];
  /** Sadece "product" modunda: sayfadaki yorumlarda en çok övülen 1-3 özellik (sahne seçimi için). */
  praised?: string[];
}

/**
 * Mod:
 *  - "product": sadece ürün bilgisi (+ övülen 1-3 özellik). Çıktı kısa, ~2-4 sn. "Ürün sayfası okundu" adımı bunu bekler;
 *    yorumları yazmak (HB'de 9-15 sn) fal'ın ve fiyat aramasının başlamasını geciktiriyordu.
 *  - "reviews": aynı sayfanın yorumları ve soruları; diğer yorum kaynaklarıyla paralel çalışır.
 *  - "all": ikisi birden (diğer pazaryeri sayfaları için).
 */
async function extractPage(page: CleanPage, url: string, site: SiteInfo, mode: "all" | "product" | "reviews" = "all"): Promise<ExtractedPage> {
  const reviewsRule =
    page.reviews.length >= 10
      ? 'Yorumlar ayrıca toplandı: "reviews" boş dizi olsun. Soru-cevapları al (en fazla 20), yoksa boş dizi.'
      : "Sayfadaki tüm yorumları ve soru-cevapları al (en fazla 60 yorum, 20 soru). Yoksa boş dizi.";
  const productJson = `"product": {
    "name": "tam ürün adı",
    "brand": "marka",
    "model": "model kodu/adı",
    "category": "kısa kategori (ör. Bluetooth hoparlör)",
    "price": satış fiyatı sayı olarak (TL, indirimli fiyat varsa o; yoksa null),
    "currency": "TRY",
    "inStock": true/false/null,
    "imageUrl": "ana ürün fotoğrafının tam URL'si (GÖRSELLER listesinden, en büyük/ana olanı; logo/ikon değil)",
    "rating": ortalama puan (5 üzerinden) ya da null,
    "reviewCount": toplam değerlendirme sayısı ya da null,
    "features": ["sayfada açıkça yazan teknik/fiziksel özellikler, en fazla 12"],
    "searchQuery": "diğer sitelerde aramak için kısa sorgu: marka + model (ör. 'JBL Flip 6')"
  }`;
  const reviewsJson = `"reviews": [{"text": "yorum metni (isim/kullanıcı adı OLMADAN)", "rating": 1-5 ya da null}],
  "qa": [{"question": "müşteri sorusu", "answer": "satıcı cevabı ya da null"}]`;
  const body =
    mode === "product"
      ? `{
  ${productJson},
  "praised": ["sayfadaki yorumlarda müşterilerin en çok övdüğü 1-3 özellik, 2-4 kelime (ör. 'ses kalitesi'); yorum yoksa boş dizi"]
}
Yorum ve soru metinlerini YAZMA, sadece bu alanlar.`
      : mode === "reviews"
        ? `{
  ${reviewsJson}
}
${reviewsRule}`
        : `{
  ${productJson},
  ${reviewsJson}
}
${reviewsRule}`;
  return llmJson<ExtractedPage>({
    task: `extract ${site.name}${mode === "all" ? "" : ` (${mode})`}`,
    model: "fast",
    maxTokens: mode === "product" ? 2_000 : 6_000,
    prompt: `Aşağıda ${site.name} sitesindeki bir ürün sayfasının sadeleştirilmiş içeriği var (${url}).
Şu JSON'u çıkar:
${body}

${pageForLlm(page)}`,
  });
}


function toProduct(x: ExtractedPage["product"], page: CleanPage, url: string, site: SiteInfo): Product {
  const name = x.name || page.meta["og:title"] || page.title || "Ürün";
  return {
    name,
    brand: x.brand || undefined,
    model: x.model || undefined,
    category: x.category || undefined,
    price: num(x.price) ?? num(page.meta["product:price:amount"]) ?? num(page.meta["og:price:amount"]),
    currency: "TRY",
    inStock: bool(x.inStock),
    // Önce sayfanın kendi beyan ettiği ürün fotoğrafı (JSON-LD Product.image / og:image). Wiro'nun seçimi
    // sadece bu yoksa ve aday listesinde gerçekten varsa kabul edilir (bazen alakasız görsel seçiyordu).
    imageUrl: page.productImage || (x.imageUrl && page.images.includes(x.imageUrl) ? x.imageUrl : undefined) || page.images[0],
    rating: num(x.rating),
    reviewCount: num(x.reviewCount),
    features: (x.features ?? []).filter((f) => typeof f === "string").slice(0, 12),
    searchQuery: x.searchQuery || [x.brand, x.model].filter(Boolean).join(" ") || name.split(" ").slice(0, 5).join(" "),
    site: site.name,
    url,
  };
}

/** Arama sonuç sayfasından aynı ürünün linkini Wiro'ya seçtirir. */
async function pickSameProduct(product: Product, links: { text: string; href: string }[], siteName: string): Promise<string | null> {
  if (!links.length) return null;
  const list = links.slice(0, 40).map((l, i) => `${i}. ${l.text} — ${l.href}`).join("\n");
  const r = await llmJson<{ index: number | null }>({
    task: `pick ${siteName}`,
    model: "fast",
    maxTokens: 200,
    prompt: `Aradığımız ürün: "${product.name}" (marka: ${product.brand ?? "?"}, model: ${product.model ?? "?"}${product.price ? `, fiyatı yaklaşık ${product.price} TL` : ""}).
${siteName} arama sonuçlarından AYNI ürünü (aynı model, aynı kapasite/boyut; aksesuar, kılıf ya da farklı varyant değil) seç.
Emin değilsen null döndür. Yanıt: {"index": numara ya da null}

${list}`,
  });
  const i = r.index;
  return typeof i === "number" && links[i] ? links[i].href : null;
}

/**
 * Girilen sayfa boş kabuk döndüğünde (JS ile yüklenen siteler): ürün adını URL'den çıkarır,
 * aynı ürünü Trendyol, olmazsa Hepsiburada'da bulup ürün bilgisini (ad, görsel, özellikler) oradan alır.
 */
async function productFromOtherSite(inputUrl: string, site: SiteInfo, guess: Product) {
  const slug = decodeURIComponent(new URL(inputUrl).pathname.split("/").filter(Boolean).pop() ?? "")
    .replace(/\.html?$/i, "")
    .replace(/[-_]+/g, " ")
    .trim();
  if (!slug) return null;
  const query = slug.split(" ").slice(0, 8).join(" ");
  const target = { ...guess, name: slug, brand: undefined, model: undefined, price: null } as Product;
  for (const alt of [TRENDYOL, HEPSIBURADA]) {
    if (alt.key === site.key) continue;
    const searchUrl = alt.searchUrl!(query);
    const sr = await scrapeWithFallback(searchUrl);
    if (!sr.ok) continue;
    const picked = await pickSameProduct(target, productLinks(cleanHtml(sr.html, searchUrl, 2_000), alt.productLink!), alt.name);
    if (!picked) continue;
    const pr = await scrapeWithFallback(picked);
    if (!pr.ok) continue;
    const p2page = cleanHtml(pr.html, picked);
    const ex2 = await extractPage(p2page, picked, alt, "product");
    const p2 = toProduct(ex2.product ?? {}, p2page, picked, alt);
    if (!p2.imageUrl) continue;
    console.log(`[read] ${site.name} boş döndü, ürün bilgisi ${alt.name}: ${p2.name}`);
    return { product: p2, praised: ex2.praised ?? [], reviews: p2page.reviews, url: picked, siteName: alt.name };
  }
  return null;
}

/**
 * Diğer sitelerde arama sorguları, sırayla denenir:
 * 1. marka + model (ör. "JBL Flip 6"). 2. ürünün açıklayıcı adı, model kodu çıkarılmış.
 * Model kodunu tanımayan aramalarda ("TEFAL C38506": Akakçe/Cimri sadece popüler Tefal ürünlerini döndürdü,
 * hiç teklif gelmedi; Hepsiburada eşleşme bulamadı) 2. sorgu ürünü buluyor.
 */
function searchQueries(product: Product): string[] {
  const nameQuery = product.name
    .replace(/\(.*?\)|[|/,]+/g, " ")
    .split(/\s+/)
    .filter((w) => w && !/^[A-Z]{0,3}\d{4,}[\w/-]*$/i.test(w))
    .slice(0, 9)
    .join(" ");
  return [...new Set([product.searchQuery, nameQuery].filter((q) => q && q.length > 2))];
}

/** Sorguları sırayla dener; Wiro aynı ürünü seçerse linki döner. */
async function searchAndPick(product: Product, siteName: string, searchUrl: (q: string) => string, linkRe: RegExp): Promise<string | null> {
  for (const q of searchQueries(product)) {
    const url = searchUrl(q);
    const sr = await scrapeWithFallback(url);
    if (!sr.ok) continue;
    const picked = await pickSameProduct(product, productLinks(cleanHtml(sr.html, url, 2_000), linkRe), siteName);
    if (picked) return picked;
  }
  return null;
}

function productLinks(page: CleanPage, re: RegExp) {
  const seen = new Set<string>();
  return page.links.filter((l) => {
    const href = l.href.split("?")[0];
    if (!re.test(href) || seen.has(href)) return false;
    seen.add(href);
    return true;
  }).map((l) => ({ text: l.text, href: l.href.split("#")[0] }));
}

// ---------------------------------------------------------------------------
// Pipeline

export async function runPipeline(id: string) {
  const kit = await getKit(id);
  if (!kit) return;

  let sourceN = 0;
  const addSource = (s: Omit<Source, "id" | "fetchedAt">): string => {
    const existing = kit.sources.find((x) => x.url === s.url);
    if (existing) return existing.id;
    const id = `S${++sourceN}`;
    kit.sources.push({ ...s, id, fetchedAt: Date.now() });
    return id;
  };

  let saving = Promise.resolve();
  const save = () => {
    kit.updatedAt = Date.now();
    saving = saving.then(() => kvSet(kitKey(id), kit)).catch((e) => console.error("[kit] save", e));
    return saving;
  };
  const step = async (sid: StepId, status: StepStatus, note?: string) => {
    const s = kit.steps.find((x) => x.id === sid)!;
    s.status = status;
    if (status === "running") s.startedAt = Date.now();
    if (status === "done" || status === "error" || status === "skipped") s.endedAt = Date.now();
    if (note !== undefined) s.note = note;
    await save();
  };
  const addReviews = (reviews: ExtractedPage["reviews"], qa: ExtractedPage["qa"], sourceId: string) => {
    const seen = new Set(kit.reviews.map((r) => r.text.slice(0, 80)));
    for (const r of reviews ?? []) {
      const text = (r.text || "").trim();
      if (text.length < 8 || seen.has(text.slice(0, 80))) continue;
      seen.add(text.slice(0, 80));
      kit.reviews.push({ text: text.slice(0, 600), rating: num(r.rating), sourceId });
    }
    for (const q of qa ?? []) if (q.question) kit.qa.push({ question: q.question.slice(0, 300), answer: q.answer?.slice(0, 400), sourceId });
  };

  try {
    // ---- 1. Ürün sayfası ------------------------------------------------
    await step("read", "running");
    const site = siteFor(kit.inputUrl);
    const res = await scrapeWithFallback(kit.inputUrl);
    if (!res.ok || res.html.length < 1_000) throw new Error(`${site.name} sayfası açılamadı (HTTP ${res.status}) ${res.error ?? ""}`);
    const page = cleanHtml(res.html, kit.inputUrl);
    // Sadece ürün bilgisi: kısa çıktı, hızlı. Yorumları yazmak burada beklenmez (aşağıda paralel).
    const ex = await extractPage(page, kit.inputUrl, site, "product");
    let product = toProduct(ex.product ?? {}, page, kit.inputUrl, site);
    const s1 = addSource({ url: kit.inputUrl, label: `${site.name} ürün sayfası`, kind: "product" });
    let readNote = `${product.name.slice(0, 60)} · ${(res.ms / 1000).toFixed(1)} sn`;

    // ---- Yedek: sayfa boş kabuk döndüyse (JS uygulaması, ör. Toyzz Shop) ----
    // Ne güvenilir ürün görseli ne fiyat var: ürünü URL'deki addan Trendyol/Hepsiburada'da bulup bilgiyi oradan al.
    // Kit yine girilen link için hazırlanır; bilginin geldiği sayfa kaynak izine ve adım notuna yazılır.
    if (!page.productImage && product.price == null) {
      const alt = await productFromOtherSite(kit.inputUrl, site, product).catch((e) => {
        console.warn("[read] yedek", (e as Error).message);
        return null;
      });
      if (alt) {
        product = { ...alt.product, site: site.name, url: kit.inputUrl, price: null, inStock: null };
        ex.praised = alt.praised;
        const sAlt = addSource({ url: alt.url, label: `${alt.siteName} ürün sayfası (ürün bilgisi)`, kind: "product" });
        if (alt.product.price) kit.offers.push({ site: alt.siteName, price: alt.product.price, currency: "TRY", inStock: alt.product.inStock, url: alt.url });
        addReviews(alt.reviews, [], sAlt);
        readNote = `${product.name.slice(0, 60)} · ${site.name} sayfası boş döndü, ürün bilgisi ${alt.siteName}'dan`;
      }
    }

    kit.product = product;
    kit.offers.push({ site: site.name, price: product.price, currency: "TRY", inStock: product.inStock, url: kit.inputUrl, isInput: true });
    addReviews(page.reviews, [], s1); // sayfaya gömülü yorumlar: LLM gerekmez, hemen
    await step("read", "done", readNote);

    // ---- fal: sahne görselini hemen başlat (analizi beklemez) -------------
    // Sahne övülen özelliğe göre seçilir: ürün çıkarımı "praised" alanını da döndürüyor.
    const mediaTask = startMedia(id, kit, ex.praised ?? []).catch((e) => failMedia(id, (e as Error).message));

    // ---- 2 + 3. Fiyat siteleri ve yorumlar paralel ------------------------
    // Girdi sayfasının yorum/soruları da yorum toplama ile paralel çıkarılır (sayfa zaten elimizde).
    const inputReviews = extractPage(page, kit.inputUrl, site, "reviews")
      .then((r) => addReviews(r.reviews, r.qa, s1))
      .catch((e) => console.warn("[reviews] input", (e as Error).message));

    const marketP = withTimeout(findMarket(kit, product, addSource, step, save), 150_000, "Fiyat araması")
      .catch((e) => step("sources", "error", (e as Error).message))
      .then(async () => {
        // Yanlış eşleşme koruması: girdi fiyatının 0,4–2,5 katı dışındaki teklifler büyük ihtimalle
        // farklı ürün/varyant (ilk testte Airfryer 8.890 TL iken Hepsiburada'da 27.998 TL eşleşti).
        if (product.price) {
          const ref = product.price;
          const before = kit.offers.length;
          kit.offers = kit.offers.filter((o) => o.isInput || (o.price != null && o.price >= ref * 0.4 && o.price <= ref * 2.5));
          if (kit.offers.length < before) console.log(`[market] ${before - kit.offers.length} uyumsuz fiyat elendi`);
        }
        // Aynı teklif iki kez gelebiliyor (Stanley: Akakçe'den A101 2.249 TL iki satır). Satıcı + fiyat aynıysa tekini tut.
        const seen = new Set<string>();
        kit.offers = kit.offers.filter((o) => {
          const k = `${o.site.toLowerCase()}|${(o.seller ?? "").toLowerCase()}|${o.price}`;
          if (!o.isInput && seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        kit.market = summarizeMarket(kit.offers, product.price);
        await save();
      });

    // ---- SimilarWeb trafik (Firecrawl): teklifler gelince, analizle paralel ----
    const trafficTask = marketP
      .then(() => withTimeout(collectTraffic(kit, addSource, save), 70_000, "Trafik"))
      .catch((e) => console.warn("[traffic]", (e as Error).message));

    const reviewsP = withTimeout(collectReviews(kit, product, site, addSource, addReviews, step, save, inputReviews), 150_000, "Yorum toplama").catch(
      (e) => step("reviews", "error", (e as Error).message),
    );

    // ---- 4. Müşteri sesi: yorumlar biter bitmez (fiyat aramasını beklemez) ----
    const voiceP = reviewsP.then(async () => {
      await step("voice", "running");
      if (kit.reviews.length === 0 && kit.qa.length === 0) {
        await step("voice", "skipped", "Yorum bulunamadı");
      } else {
        kit.voice = await analyzeVoice(kit);
        await step("voice", "done", `${kit.reviews.length} yorum, ${kit.qa.length} soru analiz edildi`);
      }
    });

    // ---- 5 + 6. Ürün sayfası metni ve reklam önerileri paralel -------------
    // İkisi de müşteri sesine ve fiyatlara bağlı (metin fiyat yorumu yazar, reklam fiyat konumunu kullanır).
    // Reklam adımı hata verirse kendi içinde yakalanır: kit.ads boş kalır, kart gizlenir.
    await Promise.all([voiceP, marketP]);
    await Promise.all([
      (async () => {
        await step("copy", "running");
        const { copy, priceComment } = await writeCopy(kit);
        kit.copy = copy;
        if (kit.market) kit.market.comment = priceComment;
        await step("copy", "done");
      })(),
      (async () => {
        if (!kit.voice) return step("ads", "skipped", "Yorum analizi olmadan öneri üretilmez");
        await step("ads", "running");
        try {
          kit.ads = await generateAdRecommendations(kit);
          await step("ads", "done", `${kit.ads.items.length} öneri`);
        } catch (e) {
          console.warn("[ads]", (e as Error).message);
          await step("ads", "error", "Öneriler üretilemedi, bölüm gizlendi");
        }
      })(),
    ]);

    await Promise.all([mediaTask, trafficTask]);
    kit.status = "done";
    await save();
  } catch (e) {
    console.error("[pipeline]", id, e);
    kit.status = "error";
    kit.error = (e as Error).message.slice(0, 400);
    for (const s of kit.steps) if (s.status === "running") s.status = "error";
    await save();
    await failMedia(id, "Ürün sayfası okunamadığı için görsel üretilemedi");
  }
}

// ---------------------------------------------------------------------------
// fal başlangıcı: Wiro, müşteri sesine göre sahne seçer ve prompt yazar

async function startMedia(id: string, kit: Kit, praised: string[] = []) {
  const product = kit.product!;
  if (!product.imageUrl) throw new Error("Ürün fotoğrafı bulunamadı");
  // Bu noktada sadece sayfaya gömülü yorumlar var; övülen özellikler ürün çıkarımından geliyor.
  const reviewSample = [
    ...praised.slice(0, 3).map((p) => `- (most praised) ${p}`),
    ...kit.reviews.slice(0, 40).map((r) => `- ${r.text.slice(0, 200)}`),
  ].join("\n");

  // Önce fal'a yükle: Wiro ürün fotoğrafını bu kopyadan görür (mağaza CDN'leri dış istekleri engelleyebiliyor).
  const uploaded = await uploadSourceImage(product.imageUrl);

  // Talimat İngilizce: çıktının çoğu fal'a giden İngilizce prompt'lar. Sadece scene/sceneReason Türkçe (ekranda görünür).
  // Wiro fotoğrafı da görüyor: video prompt'una ürünün üzerinde GERÇEKTEN yazan metni koysun (marka adından tahmin değil).
  const scene = await llmJson<{ scene: string; sceneReason: string; imagePrompt: string; videoPrompt: string }>({
    task: "scene",
    model: "fast",
    maxTokens: 900,
    imageUrl: uploaded,
    priority: true, // video en uzun yol: sahne prompt'u Wiro sırasında beklemesin
    prompt: `Product: ${product.name}
Brand: ${product.brand ?? "?"}
Category: ${product.category ?? "?"}
Real features (from the product page): ${product.features.join("; ") || "(not listed)"}
Sample customer reviews (Turkish):
${reviewSample || "(no reviews, choose a scene by category)"}

We will place the REAL photo of this product into a USAGE SCENE (image edit), then turn that scene into a 6-second video with music.
Choose the scene based on the feature customers praise most (e.g. if "water resistant" is praised: by a pool; if "easy to carry": next to a backpack).
Rules: the product must stay exactly identical (shape, color, logo, buttons, proportions). Never show a feature the product does not have
(e.g. if it is not waterproof, do not show it in water). Do not add text or logos. No faces; hands only if needed.
All prompts for fal (imagePrompt, videoPrompt) must be 100% English: translate the product name and every Turkish word.
The attached image is the REAL product photo. Read the brand/logo text that is visibly printed on the product itself in this photo.
Only quote text you can actually read in the photo, exactly as printed (e.g. "STANLEY"). Do not guess it from the brand name.
If no text or logo is readable on the product, do not mention any text or logo in the prompts.

Return JSON:
{
  "scene": "short scene name in TURKISH (e.g. 'Havuz kenarında yaz partisi')",
  "sceneReason": "one sentence in TURKISH: which customer praise led to this scene",
  "imagePrompt": "English image-edit prompt. Start with: 'Keep the product from the reference image exactly identical — same shape, colors, logo, buttons and proportions. Only change the background and environment.' Then describe the scene, lighting and camera angle; photorealistic commercial product photography.",
  "videoPrompt": "English image-to-video prompt. Start with: 'Very slow, subtle camera push-in.' Then name the product, quote the printed brand/logo text you read in the photo exactly (skip this if there is none) and say it stays sharp and identical in every frame — without the quoted text the model distorts lettering during camera motion (in testing 'STANLEY' became 'STANLEX'; with the quote it stayed correct). Example: 'The black thermos with the printed logo text \\"STANLEY\\" is a rigid object: its logo, lettering, shape, lid and handle stay sharp and exactly identical in every frame.' Then gentle motion in the environment (light, leaves, water, steam). No new parts are added."
}`,
  });

  await startImageJob(id, {
    sourceImageUrl: uploaded,
    originalImageUrl: product.imageUrl,
    scene: scene.scene,
    sceneReason: scene.sceneReason,
    imagePrompt: scene.imagePrompt,
    videoPrompt: scene.videoPrompt,
  });
}

// ---------------------------------------------------------------------------
// 2. Pazar: Akakçe/Cimri satıcı listesi

type AddSource = (s: Omit<Source, "id" | "fetchedAt">) => string;
type StepFn = (sid: StepId, status: StepStatus, note?: string) => Promise<void>;

async function findMarket(kit: Kit, product: Product, addSource: AddSource, step: StepFn, save: () => Promise<void>) {
  await step("sources", "running");
  for (const ps of PRICE_SITES) {
    const picked = await searchAndPick(product, ps.name, ps.searchUrl, ps.productLink);
    if (!picked) continue;

    const pr = await scrapeWithFallback(picked);
    if (!pr.ok) continue;
    const page = cleanHtml(pr.html, picked, 30_000);
    const r = await llmJson<{ offers: { seller: string; price: number | string; inStock?: boolean | null }[] }>({
      task: `offers ${ps.name}`,
      model: "fast",
      maxTokens: 6_000,
      prompt: `${ps.name} fiyat karşılaştırma sayfası: "${product.name}". Sayfadaki satıcı/mağaza tekliflerini çıkar.
JSON: {"offers": [{"seller": "mağaza/site adı (ör. Hepsiburada, Trendyol, Amazon, Vatan)", "price": TL sayı, "inStock": true/false/null}]}
Sadece bu ürünün teklifleri; aksesuar ya da benzer ürünleri alma. En fazla 15 teklif, ucuzdan pahalıya.

${pageForLlm(page, 4_000)}`,
    });
    addSource({ url: picked, label: `${ps.name} fiyat karşılaştırma`, kind: "market" });
    let added = 0;
    for (const o of r.offers ?? []) {
      const price = num(o.price);
      if (!price || !o.seller) continue;
      kit.offers.push({ site: o.seller, seller: `${ps.name} üzerinden`, price, currency: "TRY", inStock: o.inStock ?? true, url: picked });
      added++;
    }
    await save();
    if (added > 0) {
      await step("sources", "done", `${ps.name}: ${added} satıcı fiyatı`);
      return;
    }
  }
  await step("sources", "error", "Fiyat karşılaştırma sitesinde eşleşme bulunamadı");
}

// ---------------------------------------------------------------------------
// 3. Yorumlar: ürünün kendi yorum sayfası + yorumu zengin bir pazaryeri

async function collectReviews(
  kit: Kit,
  product: Product,
  site: SiteInfo,
  addSource: AddSource,
  addReviews: (r: ExtractedPage["reviews"], q: ExtractedPage["qa"], sourceId: string) => void,
  step: StepFn,
  save: () => Promise<void>,
  /** Girdi sayfasının yorum/soru çıkarımı (runPipeline'da başlatıldı); adım bitmeden beklenir. */
  inputReviews?: Promise<void>,
) {
  await step("reviews", "running");
  const notes: string[] = [];
  const tasks: Promise<void>[] = inputReviews ? [inputReviews] : [];

  // a) Aynı sitenin ayrı yorum sayfası (Trendyol /yorumlar, Hepsiburada -yorumlari)
  const rUrl = site.reviewsUrl?.(kit.inputUrl);
  if (rUrl) {
    tasks.push(
      (async () => {
        const r = await scrapeWithFallback(rUrl, { waitMs: 2_000 });
        if (!r.ok) return;
        const rPage = cleanHtml(r.html, rUrl);
        const ex = await extractPage(rPage, rUrl, site, "reviews"); // yorum sayfası: ürün bilgisi gerekmez
        const sid = addSource({ url: rUrl, label: `${site.name} yorum sayfası`, kind: "reviews" });
        const before = kit.reviews.length;
        addReviews([...rPage.reviews, ...(ex.reviews ?? [])], ex.qa, sid);
        notes.push(`${site.name}: ${kit.reviews.length - before} yorum`);
        await save();
      })().catch((e) => console.warn("[reviews] own", e.message)),
    );
  }

  // b) Başka bir pazaryeri: hem ikinci fiyat/stok kaynağı hem ek yorum.
  //    Girdi Trendyol ise Hepsiburada'ya, değilse Trendyol'a bakılır.
  const other = site.key === TRENDYOL.key ? HEPSIBURADA : TRENDYOL;
  tasks.push(
    (async () => {
      const picked = await searchAndPick(product, other.name, other.searchUrl!, other.productLink!);
      if (!picked) {
        notes.push(`${other.name}: eşleşme yok`);
        return;
      }
      const reviewsUrl = other.reviewsUrl!(picked)!;
      const [pp, rp] = await Promise.all([scrapeWithFallback(picked), scrapeWithFallback(reviewsUrl, { waitMs: 2_000 })]);
      if (pp.ok) {
        const pPage = cleanHtml(pp.html, picked);
        const ex = await extractPage(pPage, picked, other);
        const sid = addSource({ url: picked, label: `${other.name} ürün sayfası`, kind: "product" });
        const price = num(ex.product?.price);
        if (price) kit.offers.push({ site: other.name, price, currency: "TRY", inStock: bool(ex.product?.inStock), url: picked });
        addReviews([...pPage.reviews, ...(ex.reviews ?? [])], ex.qa, sid);
      }
      if (rp.ok) {
        const rvPage = cleanHtml(rp.html, reviewsUrl);
        const ex = await extractPage(rvPage, reviewsUrl, other, "reviews"); // yorum sayfası: ürün bilgisi gerekmez
        const sid = addSource({ url: reviewsUrl, label: `${other.name} yorum sayfası`, kind: "reviews" });
        const before = kit.reviews.length;
        addReviews([...rvPage.reviews, ...(ex.reviews ?? [])], ex.qa, sid);
        notes.push(`${other.name}: ${kit.reviews.length - before} yorum`);
      }
      await save();
    })().catch((e) => console.warn("[reviews] other", e.message)),
  );

  await Promise.all(tasks);
  const total = kit.reviews.length;
  await step("reviews", total > 0 ? "done" : "error", total > 0 ? `${total} yorum · ${notes.join(" · ")}` : "Yorum bulunamadı");
}

// ---------------------------------------------------------------------------
// SimilarWeb aylık trafik: her teklifin sitesi için bir kez (aynı domain tekrar çekilmez)

async function collectTraffic(kit: Kit, addSource: AddSource, save: () => Promise<void>) {
  if (!trafficEnabled()) return;
  const domains = [...new Set(kit.offers.map(domainForOffer).filter((d): d is string => !!d))].slice(0, 12);
  if (!domains.length) return;
  kit.traffic = {};
  await Promise.all(
    domains.map(async (d) => {
      const t = await getSiteTraffic(d);
      kit.traffic![d] = t;
      if (t) addSource({ url: t.url, label: `SimilarWeb · ${d}`, kind: "traffic" });
      await save();
    }),
  );
  console.log(`[traffic] ${Object.values(kit.traffic).filter(Boolean).length}/${domains.length} domain`);
}

// ---------------------------------------------------------------------------
// Fiyat konumu (hesap kodda, yorum Wiro'da)

export function summarizeMarket(offers: Offer[], inputPrice: number | null): MarketSummary {
  const prices = offers.map((o) => o.price).filter((p): p is number => typeof p === "number" && p > 0).sort((a, b) => a - b);
  if (!prices.length) return { min: null, max: null, median: null, inputPrice, position: "bilinmiyor", positionPct: null, comment: "" };
  const min = prices[0];
  const max = prices[prices.length - 1];
  const median = prices[Math.floor(prices.length / 2)];
  if (inputPrice == null) return { min, max, median, inputPrice, position: "bilinmiyor", positionPct: null, comment: "" };
  if (max === min) return { min, max, median, inputPrice, position: "tek", positionPct: 50, comment: "" };
  const pct = Math.max(0, Math.min(100, ((inputPrice - min) / (max - min)) * 100));
  return { min, max, median, inputPrice, position: pct < 34 ? "alt" : pct < 67 ? "orta" : "üst", positionPct: Math.round(pct), comment: "" };
}

// ---------------------------------------------------------------------------
// 4. Müşteri sesi

async function analyzeVoice(kit: Kit): Promise<VoiceOfCustomer> {
  // Siteler sayfaya çoğunlukla "öne çıkan" 5★ yorumları gömüyor (Tefal: genel puan 4,4, gömülü 20 yorumun hepsi 5★).
  // Düşük puanlılar az olduğu için kaybolmasın: önce hepsi (en fazla 40), kalan yer diğer yorumlarla dolar.
  const isLow = (r: Review) => r.rating != null && r.rating <= 3;
  const low = kit.reviews.filter(isLow).slice(0, 40);
  const sample = [...low, ...kit.reviews.filter((r) => !isLow(r)).slice(0, 80 - low.length)];
  const dist = [1, 2, 3, 4, 5].map((s) => `${s}★: ${kit.reviews.filter((r) => r.rating === s).length}`).join(", ");
  const reviews = sample.map((r) => `[${r.sourceId}]${r.rating ? ` (${r.rating}★)` : ""} ${r.text.slice(0, 250)}`).join("\n");
  const qa = kit.qa.slice(0, 40).map((q) => `[${q.sourceId}] S: ${q.question}${q.answer ? ` C: ${q.answer}` : ""}`).join("\n");
  const v = await llmJson<VoiceOfCustomer>({
    task: "voice",
    // Hızlı model: akıllı modelle bu adım ~24 sn sürüyordu (orta akıl yürütme + 150 yorum).
    model: "fast",
    maxTokens: 3_000,
    prompt: `Ürün: ${kit.product!.name}
Aşağıda farklı sitelerden toplanmış ${kit.reviews.length} müşteri yorumundan ${sample.length} tanesi ve ${kit.qa.length} soru var. Köşeli parantezdeki kod kaynağı gösterir.
Puan dağılımı (tüm yorumlar): ${dist}. Düşük puanlı yorumlar listenin başında.

YORUMLAR:
${reviews || "(yok)"}

SORULAR:
${qa || "(yok)"}

Bir pazaryeri satıcısı için müşteri sesini çıkar. JSON:
{
  "praised": [3 adet {"title": "övülen özellik (2-4 kelime)", "detail": "müşteriler tam olarak ne diyor, 1 cümle", "mentions": kaç yorumda geçiyor (tahmini sayı), "quote": "yorumdan kısa anonim alıntı", "sourceIds": ["S1"]}],
  "complaints": [3 adet, aynı yapı; bunlar müşterinin VAZGEÇME SEBEPLERİ: "title" şikâyet konusu, "detail" neden satın almaktan vazgeçtirir],
  "questions": [en çok sorulan 3-5 soru: {"question": "...", "answer": "yorumlar/satıcı cevapları/ürün bilgisine dayalı kısa cevap, bilinmiyorsa 'Satıcı netleştirmeli'", "mentions": sayı, "sourceIds": [...]}],
  "summary": "tek cümle genel müşteri algısı"
}
Şikâyetler için: düşük puanlı yorumlara ek olarak 4-5★ yorumlardaki çekinceleri de tara ("ama", "fakat", "keşke", "tek eksisi", "biraz pahalı" gibi).
Olumlu yorumlar çoğunlukta olsa bile müşterinin vazgeçme sebeplerini bu çekincelerden ve sorulardan çıkar.
Soru verisi yoksa yorumlarda tekrar eden kafa karışıklıklarından soru çıkar. Uydurma; az veri varsa daha az madde ver.`,
  });
  const ids = new Set(kit.sources.map((s) => s.id));
  const fixIds = (a?: string[]) => (a ?? []).filter((x) => ids.has(x));
  return {
    praised: (v.praised ?? []).slice(0, 3).map((i) => ({ ...i, sourceIds: fixIds(i.sourceIds) })),
    complaints: (v.complaints ?? []).slice(0, 3).map((i) => ({ ...i, sourceIds: fixIds(i.sourceIds) })),
    questions: (v.questions ?? []).slice(0, 5).map((q) => ({ ...q, sourceIds: fixIds(q.sourceIds) })),
    summary: v.summary ?? "",
  };
}

// ---------------------------------------------------------------------------
// 5. Ürün sayfası metni

async function writeCopy(kit: Kit): Promise<{ copy: PageCopy; priceComment: string }> {
  const p = kit.product!;
  const m = kit.market;
  const r = await llmJson<PageCopy & { priceComment: string }>({
    task: "copy",
    // Hızlı model: Stanley verisiyle gpt-5-4 (orta) 40,8 sn, gpt-5-4-mini (düşük) 5,4 sn, kalite yakın.
    // Gemini 3.7 Flash ve Claude Sonnet 5 elendi: satıcının vermediği sözler uydurdular ("ekstra paketleme yapıyoruz").
    model: "fast",
    maxTokens: 2_500,
    prompt: `Bir pazaryeri satıcısı (KOBİ) için ürün sayfası metni yaz. Aynı ürünü onlarca satıcı aynı üretici metniyle satıyor; bu metin müşteri sesine göre farklılaşmalı.

ÜRÜN: ${p.name} (${p.brand ?? ""} ${p.model ?? ""})
GERÇEK ÖZELLİKLER (sadece bunları kullan, olmayan özellik ekleme): ${p.features.join("; ") || "(listelenmemiş)"}
MÜŞTERİ SESİ: ${JSON.stringify(kit.voice ?? {})}
FİYAT: satıcının fiyatı ${p.price ?? "?"} TL; piyasa min ${m?.min ?? "?"}, medyan ${m?.median ?? "?"}, max ${m?.max ?? "?"} TL; konum: ${m?.position ?? "?"} (${kit.offers.length} teklif)

JSON:
{
  "title": "pazaryeri ürün başlığı, en fazla 100 karakter, en çok övülen özellik başlıkta",
  "shortDescription": "2-3 cümle, samimi ve net. ÖNCE ürünü sat: ilk cümle ürünün ne olduğu ve müşterilerin en çok övdüğü fayda. Sonra EN FAZLA bir cümlede en büyük vazgeçme sebebine dürüst bir cevap. Açıklamanın çoğu teslimat/kargo/paketleme uyarısı olmasın",
  "bullets": ["4-5 madde, her biri müşterinin önemsediği bir şeye cevap"],
  "objections": [her şikâyet/vazgeçme sebebi için {"complaint": "...", "answer": "dürüst, yanıltmayan cevap ya da kullanım ipucu"}],
  "faq": [en sık sorulan 2-3 soru için {"question": "...", "answer": "..."}],
  "priceComment": "satıcıya fiyat konumu hakkında 1-2 cümle yorum (karar satıcının; ör. 'aralığın üst ucundasın, ama stokta olan az satıcıdan birisin')"
}
Türkçe yaz. Abartılı/yanıltıcı vaat yok, garanti/sertifika uydurma.
Satıcı adına söz verme: "özenle paketliyoruz", "hızlı gönderiyoruz", "ekstra koruma yapıyoruz" gibi satıcının yapıp yapmadığını bilmediğimiz vaatler yazma.
Kargo/paketleme şikâyetlerine cevap müşteriye dürüst bir bilgi ya da ipucu olsun (ör. "kutu içeriği: ..."), satıcı taahhüdü olmasın.`,
  });
  return {
    copy: {
      title: r.title ?? p.name,
      shortDescription: r.shortDescription ?? "",
      bullets: r.bullets ?? [],
      objections: r.objections ?? [],
      faq: r.faq ?? [],
    },
    priceComment: r.priceComment ?? "",
  };
}

export type { Review, QAItem };
