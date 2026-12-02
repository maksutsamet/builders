// Ajan hattı: link → canlı tarama → çıkarım → ek kaynaklar → analiz → metin.
// Wiro (LLM) yönetir, Scrape.do veriyi getirir, fal içeriği üretir.
//
//   1. read     Ürün sayfası Scrape.do ile çekilir, Wiro JSON'a çevirir.
//               Fotoğraf elde edilir edilmez fal sahne görseli işi başlar (analizi beklemez).
//   2. sources  Akakçe/Cimri'de aynı ürün bulunur, satıcı fiyatları/stokları çıkarılır.
//   3. reviews  Ürünün yorum sayfası + yorumu az olan sitelerde Trendyol/Hepsiburada'dan yorumlar.
//   4. voice    Övülen 3 özellik, 3 vazgeçme sebebi, sık sorulan sorular (kaynaklı).
//   5. copy     Müşteri sesine göre başlık, açıklama, itiraz cevapları, SSS + fiyat yorumu.
import { cleanHtml, pageForLlm, type CleanPage } from "./html";
import { llmJson } from "./llm";
import { scrapeWithFallback } from "./scrape";
import { HEPSIBURADA, PRICE_SITES, TRENDYOL, siteFor, type SiteInfo } from "./sites";
import { kvGet, kvSet } from "./store";
import { emptyMedia, failMedia, saveMedia, startImageJob } from "./media";
import { uploadSourceImage } from "./fal";
import { STEP_DEFS } from "./constants";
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
}

async function extractPage(page: CleanPage, url: string, site: SiteInfo): Promise<ExtractedPage> {
  return llmJson<ExtractedPage>({
    task: `extract ${site.name}`,
    model: "fast",
    maxTokens: 6_000,
    prompt: `Aşağıda ${site.name} sitesindeki bir ürün sayfasının sadeleştirilmiş içeriği var (${url}).
Şu JSON'u çıkar:
{
  "product": {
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
  },
  "reviews": [{"text": "yorum metni (isim/kullanıcı adı OLMADAN)", "rating": 1-5 ya da null}],
  "qa": [{"question": "müşteri sorusu", "answer": "satıcı cevabı ya da null"}]
}
${
      page.reviews.length >= 10
        ? 'Yorumlar ayrıca toplandı: "reviews" boş dizi olsun. Soru-cevapları al (en fazla 20), yoksa boş dizi.'
        : "Sayfadaki tüm yorumları ve soru-cevapları al (en fazla 60 yorum, 20 soru). Yoksa boş dizi."
    }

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
    imageUrl: x.imageUrl || page.images[0],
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
    const ex = await extractPage(page, kit.inputUrl, site);
    const product = toProduct(ex.product ?? {}, page, kit.inputUrl, site);
    kit.product = product;
    const s1 = addSource({ url: kit.inputUrl, label: `${site.name} ürün sayfası`, kind: "product" });
    kit.offers.push({ site: site.name, price: product.price, currency: "TRY", inStock: product.inStock, url: kit.inputUrl, isInput: true });
    addReviews([...page.reviews, ...(ex.reviews ?? [])], ex.qa, s1);
    await step("read", "done", `${product.name.slice(0, 60)} · ${(res.ms / 1000).toFixed(1)} sn`);

    // ---- fal: sahne görselini hemen başlat (analizi beklemez) -------------
    const mediaTask = startMedia(id, kit).catch((e) => failMedia(id, (e as Error).message));

    // ---- 2 + 3. Fiyat siteleri ve yorumlar paralel ------------------------
    await Promise.all([
      withTimeout(findMarket(kit, product, addSource, step, save), 150_000, "Fiyat araması").catch((e) => step("sources", "error", (e as Error).message)),
      withTimeout(collectReviews(kit, product, site, addSource, addReviews, step, save), 150_000, "Yorum toplama").catch((e) =>
        step("reviews", "error", (e as Error).message),
      ),
    ]);
    // Yanlış eşleşme koruması: girdi fiyatının 0,4–2,5 katı dışındaki teklifler büyük ihtimalle
    // farklı ürün/varyant (ilk testte Airfryer 8.890 TL iken Hepsiburada'da 27.998 TL eşleşti).
    if (product.price) {
      const ref = product.price;
      const before = kit.offers.length;
      kit.offers = kit.offers.filter((o) => o.isInput || (o.price != null && o.price >= ref * 0.4 && o.price <= ref * 2.5));
      if (kit.offers.length < before) console.log(`[market] ${before - kit.offers.length} uyumsuz fiyat elendi`);
    }
    kit.market = summarizeMarket(kit.offers, product.price);
    await save();

    // ---- 4. Müşteri sesi -------------------------------------------------
    await step("voice", "running");
    if (kit.reviews.length === 0 && kit.qa.length === 0) {
      await step("voice", "skipped", "Yorum bulunamadı");
    } else {
      kit.voice = await analyzeVoice(kit);
      await step("voice", "done", `${kit.reviews.length} yorum, ${kit.qa.length} soru analiz edildi`);
    }

    // ---- 5. Ürün sayfası metni ------------------------------------------
    await step("copy", "running");
    const { copy, priceComment } = await writeCopy(kit);
    kit.copy = copy;
    if (kit.market) kit.market.comment = priceComment;
    await step("copy", "done");

    await mediaTask;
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

async function startMedia(id: string, kit: Kit) {
  const product = kit.product!;
  if (!product.imageUrl) throw new Error("Ürün fotoğrafı bulunamadı");
  const reviewSample = kit.reviews.slice(0, 40).map((r) => `- ${r.text.slice(0, 200)}`).join("\n");

  const [scene, uploaded] = await Promise.all([
    llmJson<{ scene: string; sceneReason: string; imagePrompt: string; videoPrompt: string }>({
      task: "scene",
      model: "fast",
      maxTokens: 900,
      prompt: `Ürün: ${product.name}
Kategori: ${product.category ?? "?"}
Gerçek özellikler: ${product.features.join("; ") || "(sayfada yazmıyor)"}
Müşteri yorumlarından örnekler:
${reviewSample || "(yorum yok, kategoriye göre seç)"}

Bu ürünün gerçek fotoğrafını bir KULLANIM SAHNESİNE yerleştireceğiz (image edit), sonra 5 sn videoya çevireceğiz.
Sahneyi müşterilerin en çok övdüğü özelliğe göre seç (ör. "suya dayanıklı" övülüyorsa havuz kenarı, "taşıması kolay" övülüyorsa sırt çantası yanında).
Kurallar: Ürün birebir aynı kalmalı (şekil, renk, logo, düğmeler, oranlar). Üründe olmayan bir özellik gösterilmemeli
(ör. su geçirmez değilse suyun içinde gösterme). Yazı, logo eklenmemeli. Yüz gösterme, gerekirse sadece eller.

JSON:
{
  "scene": "sahnenin Türkçe kısa adı (ör. 'Havuz kenarında yaz partisi')",
  "sceneReason": "Türkçe tek cümle: hangi müşteri yorumu/övgüsü bu sahneyi seçtirdi",
  "imagePrompt": "İngilizce image-edit prompt'u. Şununla başla: 'Keep the product from the reference image exactly identical — same shape, colors, logo, buttons and proportions. Only change the background and environment.' Sonra sahneyi, ışığı ve kamera açısını tarif et; fotogerçekçi, ticari ürün fotoğrafı.",
  "videoPrompt": "İngilizce image-to-video prompt'u: yavaş sinematik kamera hareketi, ortamda hafif hareket (ışık, yapraklar, su). Ürün sabit ve değişmeden kalır, yeni parça eklenmez."
}`,
    }),
    uploadSourceImage(product.imageUrl),
  ]);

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
    const searchUrl = ps.searchUrl(product.searchQuery);
    const sr = await scrapeWithFallback(searchUrl);
    if (!sr.ok) continue;
    const links = productLinks(cleanHtml(sr.html, searchUrl, 2_000), ps.productLink);
    const picked = await pickSameProduct(product, links, ps.name);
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
) {
  await step("reviews", "running");
  const notes: string[] = [];
  const tasks: Promise<void>[] = [];

  // a) Aynı sitenin ayrı yorum sayfası (Trendyol /yorumlar, Hepsiburada -yorumlari)
  const rUrl = site.reviewsUrl?.(kit.inputUrl);
  if (rUrl) {
    tasks.push(
      (async () => {
        const r = await scrapeWithFallback(rUrl, { waitMs: 2_000 });
        if (!r.ok) return;
        const rPage = cleanHtml(r.html, rUrl);
        const ex = await extractPage(rPage, rUrl, site);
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
      const searchUrl = other.searchUrl!(product.searchQuery);
      const sr = await scrapeWithFallback(searchUrl);
      if (!sr.ok) return;
      const picked = await pickSameProduct(product, productLinks(cleanHtml(sr.html, searchUrl, 2_000), other.productLink!), other.name);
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
        const ex = await extractPage(rvPage, reviewsUrl, other);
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
  const reviews = kit.reviews.slice(0, 150).map((r) => `[${r.sourceId}]${r.rating ? ` (${r.rating}★)` : ""} ${r.text.slice(0, 350)}`).join("\n");
  const qa = kit.qa.slice(0, 40).map((q) => `[${q.sourceId}] S: ${q.question}${q.answer ? ` C: ${q.answer}` : ""}`).join("\n");
  const v = await llmJson<VoiceOfCustomer>({
    task: "voice",
    model: "smart",
    maxTokens: 3_000,
    prompt: `Ürün: ${kit.product!.name}
Aşağıda farklı sitelerden toplanmış ${kit.reviews.length} müşteri yorumu ve ${kit.qa.length} soru var. Köşeli parantezdeki kod kaynağı gösterir.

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
    model: "smart",
    maxTokens: 2_500,
    prompt: `Bir pazaryeri satıcısı (KOBİ) için ürün sayfası metni yaz. Aynı ürünü onlarca satıcı aynı üretici metniyle satıyor; bu metin müşteri sesine göre farklılaşmalı.

ÜRÜN: ${p.name} (${p.brand ?? ""} ${p.model ?? ""})
GERÇEK ÖZELLİKLER (sadece bunları kullan, olmayan özellik ekleme): ${p.features.join("; ") || "(listelenmemiş)"}
MÜŞTERİ SESİ: ${JSON.stringify(kit.voice ?? {})}
FİYAT: satıcının fiyatı ${p.price ?? "?"} TL; piyasa min ${m?.min ?? "?"}, medyan ${m?.median ?? "?"}, max ${m?.max ?? "?"} TL; konum: ${m?.position ?? "?"} (${kit.offers.length} teklif)

JSON:
{
  "title": "pazaryeri ürün başlığı, en fazla 100 karakter, en çok övülen özellik başlıkta",
  "shortDescription": "2-3 cümle, samimi ve net, en büyük vazgeçme sebebine dürüst bir cevap içersin",
  "bullets": ["4-5 madde, her biri müşterinin önemsediği bir şeye cevap"],
  "objections": [her şikâyet/vazgeçme sebebi için {"complaint": "...", "answer": "dürüst, yanıltmayan cevap ya da kullanım ipucu"}],
  "faq": [en sık sorulan 2-3 soru için {"question": "...", "answer": "..."}],
  "priceComment": "satıcıya fiyat konumu hakkında 1-2 cümle yorum (karar satıcının; ör. 'aralığın üst ucundasın, ama stokta olan az satıcıdan birisin')"
}
Türkçe yaz. Abartılı/yanıltıcı vaat yok, garanti/sertifika uydurma.`,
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
