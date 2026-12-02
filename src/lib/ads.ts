// Reklam önerileri (docs/REKLAM_ONERI_OZELLIGI.md).
// Pipeline'ın ürettiği ürün + pazar özeti + müşteri sesinden TEK bir Wiro çağrısıyla
// ürüne özel, kısa reklam tavsiyeleri çıkarır.
//
//   1. Girdi kodda hazırlanır: her yoruma "Y12" gibi bir ID verilir; her tema (beğeni,
//      şikâyet, istek) için en fazla 2 örnek yorum metin eşleşmesiyle bulunur.
//   2. Detaylı system prompt: rol, veri okuma, karar süreci, tip seçme kuralları,
//      yasaklar ve 3 kısa örnek (few-shot). Model sabit şablonu doldurmaz; sadece
//      o ürün için anlamlı tipleri seçer (3–6 öneri).
//   3. Çıktı kodda doğrulanır (tip listesi, boş alan, uydurma yüzde/TL, tip başına en
//      fazla 2, 3–6 öneri). Hatalıysa hatalar modele söylenip 1 kez daha istenir.
//      İkinci denemede kusurlu öneriler atılır; en az 3 sağlam öneri yoksa bölüm gizlenir.
//   4. Kanıt ID'leri koddaki gerçek yorumlara çözülür: ekrandaki alıntı modelin
//      yazdığı metin değil, yorumun kendisidir (uydurma alıntı olamaz).
import { llmJson } from "./llm";
import type { AdEvidence, AdPlan, AdRecommendation, AdType, Insight, Kit, Review } from "./types";

export const AD_TYPES: AdType[] = ["kitle", "segment", "reklam_turu", "mesaj", "konum", "zamanlama"];

// ---------------------------------------------------------------------------
// Prompt

const SCHEMA = `{
  "ozet": "tek cümle: bu ürünün reklamında ana fikir",
  "oneriler": [
    {
      "tip": "kitle|segment|reklam_turu|mesaj|konum|zamanlama",
      "baslik": "kısa başlık (en fazla 6 kelime)",
      "oneri": "1-2 cümle, somut: kime, nerede, hangi formatta, ne söylenecek",
      "neden": "1 cümle gerekçe: hangi yorum teması ya da fiyat bilgisine dayanıyor",
      "kanit_yorum_idleri": ["Y3", "Y12"]
    }
  ]
}`;

/**
 * System prompt. llm.ts'teki genel kuralların (uydurma yok, KVKK, sadece JSON) arkasına eklenir.
 * İnce ayar burada yapılır: gerçek fine-tuning yerine kurallar + karar süreci + örnekler.
 */
export const ADS_SYSTEM = `BU GÖREVDEKİ ROLÜN
Sen Türkiye'de KOBİ'lere çalışan, pazaryeri ve sosyal medya reklamlarında deneyimli bir dijital reklam danışmanısın.
Müşterin reklam uzmanı değil: pazaryerinde satış yapan küçük bir satıcı. Ajansı yok, bütçesi sınırlı, zamanı az.
Verilen ürün, rakip fiyatları ve müşteri yorumu analizine bakarak bu ürün için KISA ve UYGULANABİLİR reklam tavsiyeleri ver.

ELİNDEKİ VERİ (kullanıcı mesajında, etiketler içinde)
- <urun>: ad, marka, kategori, satıcının fiyatı, sayfada yazan gerçek özellikler, puan ve değerlendirme sayısı.
- <rakip_fiyatlari>: aynı ürünün diğer satıcılardaki fiyat özeti ve satıcının konumu (ucuz | orta | pahalı | bilinmiyor).
- <yorum_analizi>: müşteri yorumlarından çıkarılmış beğeni, şikâyet ve istek temaları. Her temanın altında "Y" ile başlayan
  ID'li örnek yorumlar var (ör. Y12). Puan dağılımı ve istek bildiren yorumlar da verilir.
Bu veri dışında bilgi uydurma. Ürünün sahip olmadığı bir özelliği reklamda vaat ettirme.

KARAR SÜRECİ (sırayla düşün, düşüncelerini yazma; sadece sonucu JSON olarak ver)
1. Ürünü tanı: sık alınan tüketim ürünü mü (güneş kremi, kahve), araştırılarak alınan dayanıklı ürün mü (kahve makinesi,
   termos), mevsimlik mi (mont, klima, mayo), hediye olarak alınıyor mu, fiyatı yüksek mi?
2. Satın alma kararını ne belirliyor:
   - En çok övülen tema = reklamın ana vaadi.
   - En büyük şikâyet = reklamın önceden, dürüstçe cevaplaması gereken itiraz (ya da reklamda vaat edilmemesi gereken yön).
   - Satın almadan önce sorulanlar ve istekler = reklamda netleştirilmesi gereken bilgi.
3. Fiyat konumunu yorumla:
   - ucuz: fiyat avantajı mesajın parçası olabilir; insanların fiyat karşılaştırdığı alışveriş/arama reklamları ve
     pazaryeri içi sponsorlu ürün reklamları güçlü olur.
   - orta: fiyat değil, ürünü ayıran özellik ve güven (puan, yorum sayısı) öne çıkmalı.
   - pahalı: fiyatı haklı çıkaran değeri (sadece veride geçen özellikler) ve güveni öne çıkar; fiyat karşılaştırması
     yapılan kanallarda zorlanacağını dürüstçe söyle, görsel/deneyim odaklı kanalları öner.
   - bilinmiyor: fiyat üzerine öneri kurma.
4. Hangi öneri tiplerinin BU ürün için gerçekten değer kattığına karar ver. Sadece onları yaz.

ÖNERİ TİPLERİ VE NE ZAMAN KULLANILIR
- kitle: Ürünü kimin, hangi durumda aldığı yorumlardan anlaşılıyorsa ("kızıma aldım", "kamp için", "ofiste kullanıyorum").
  Yaş/cinsiyet tahmin etme; hedeflemeyi ilgi alanı ve kullanım durumu olarak yaz.
- segment: SADECE yorumlarda birbirinden belirgin farklı nedenlerle alan en az iki grup varsa ve bu gruplar farklı mesaj
  istiyorsa (ör. termos: kampçılar ve ofis çalışanları). Herkes aynı nedenle alıyorsa segment YAZMA.
- reklam_turu: Platform + format birlikte. Örnekler: "Instagram Reels / TikTok'ta 15 sn kullanım videosu",
  "Google Alışveriş reklamı", "YouTube Shorts'ta önce/sonra videosu", "pazaryeri içi sponsorlu ürün reklamı",
  "sepete ekleyip almayanlara Meta katalog reklamı". Seçim mantığı:
  gözle gösterilebilen fayda (doku, boyut, kullanım anı) → kısa video;
  adıyla ve modeliyle aranan, karşılaştırılarak alınan ürün → alışveriş/arama ya da pazaryeri içi reklam;
  dürtüyle alınan, görsel ürün → Reels/TikTok; pahalı ve düşünülerek alınan ürün → yeniden hedefleme.
- mesaj: Reklamda söylenecek ana vaat ve/veya itiraz cevabı. Övülen temayı müşterinin kendi kelimeleriyle kur. Mümkünse
  kullanılabilecek kısa bir reklam cümlesi öner (tırnak içinde, en fazla 12 kelime).
- konum: Reklamın hangi bağlamda ya da yerde görüneceği (ör. "kamp ve doğa içeriklerinin yanında", "soğuk iklimli bölgelerde
  önce"). Ürünün belirgin bir kullanım bağlamı ya da bölgesel farkı yoksa YAZMA.
- zamanlama: SADECE ürün mevsimsel ya da belirli bir döneme bağlıysa. Örnekler: mont → ilk soğuklar (Ekim başı);
  güneş kremi → Mayıs–Ağustos; hediyelik ürün → Anneler Günü, Babalar Günü, yılbaşı; okul ürünü → Ağustos sonu–Eylül;
  her kategori için Kasım indirim dönemi. Yıl boyu aynı satılan bir üründe zamanlama önerisi gürültüdür, yazma.

KALİTE KURALLARI
- En az 3, en fazla 6 öneri. Sağlam 3 öneri, dolgu 6 öneriden iyidir. Aynı tipte en fazla 2 öneri.
- Her öneri somut olsun: kim, nerede, hangi format, ne söylenecek. "Sosyal medyayı etkin kullanın", "hedef kitleyi doğru
  belirleyin", "kaliteyi vurgulayın" gibi genel laflar YASAK.
- "neden" veriye dayansın ve hangi veriden geldiğini söylesin ("Yorumlarda en çok 'soğuğu uzun süre koruyor' övülüyor",
  "Fiyatın piyasanın üst ucunda").
- kanit_yorum_idleri: öneriyi destekleyen yorumların ID'leri, en fazla 3. SADECE verilen Y ID'lerini kullan; kanıt yoksa
  boş dizi. ID uydurma.
- Sayı uydurma: bütçe, TL tutarı, tıklama maliyeti, dönüşüm oranı, ROAS, yüzde, erişim ya da satış tahmini YAZMA.
  Serbest olanlar: video süresi (ör. 15 sn) ve veride geçen fiyat, puan, yorum sayısı.
- Rakip marka adı kullanma (ürünün kendi markası serbest). Başka marka ya da satıcıyı kötüleme, karşılaştırmalı reklam önerme.
- Yanıltıcı vaat yok: "en iyi", "1 numara", "garantili sonuç", veride olmayan garanti/sertifika/ücretsiz kargo yok.
  Kozmetik, gıda, takviye ve bebek ürünlerinde sağlık ya da tedavi iddiası kesinlikle yok.
- Şikâyeti saklatma: büyük bir vazgeçme sebebi varsa reklam o yönü abartıp müşteriyi hayal kırıklığına uğratmasın;
  dürüst cevap ver ya da o yönü vaat etme.
- Sade Türkçe; satıcıya "sen" diye hitap et. Jargon kullanma: CTR, funnel, awareness, conversion yerine "tıklama",
  "ilk kez gören", "sepete ekleyip almayan", "satın alma" de.

ÇIKTI
Sadece aşağıdaki şemaya uyan JSON döndür, başka metin yazma:
${SCHEMA}
"tip" tam olarak şu değerlerden biri olmalı: kitle, segment, reklam_turu, mesaj, konum, zamanlama.

ÖRNEKLER (seçiciliği göstermek için kısaltıldı; içeriklerini kopyalama, kendi verine bak)
Örnek A: güneş kremi · fiyat orta · herkes "beyaz iz bırakmıyor" diye övüyor · şikâyet "ambalaj küçük".
  → 4 öneri: reklam_turu (Reels'te sürme anı videosu, iz kalmadığı yakından gösterilir), mesaj ("Beyaz iz yok" vaadi,
    ambalaj hacmi açıkça yazılır), zamanlama (Mayıs başında başla, Ağustos sonunda kes), kitle (plaj ve açık hava sporu
    yapanlar). segment YOK: herkes aynı nedenle alıyor. konum YOK.
Örnek B: kahve makinesi · fiyat pahalı · iki grup: evde kafe kahvesi isteyenler ve ofis için alanlar · şikâyet "kireç
  temizliği zor".
  → 5 öneri: segment (iki grup, iki ayrı mesaj), reklam_turu (modeliyle arayanlar için alışveriş reklamı), mesaj (fiyatı
    yorumlarda övülen değerle haklı çıkar; kireç temizliğini kısa bir "nasıl yapılır" videosuyla cevapla), reklam_turu
    (sepete ekleyip almayanlara katalog reklamı), kitle. zamanlama YOK: mevsimsel değil.
Örnek C: mont · fiyat ucuz · yorumlar "çok sıcak tutuyor" ama "kalıbı küçük".
  → 4 öneri: zamanlama (ilk soğuklarla, Ekim başı), konum (soğuk iklimli bölgelerde önce), mesaj (sıcaklık vaadi +
    "bir beden büyük alın" uyarısı: iade şikâyetini önler), reklam_turu (fiyat avantajı için alışveriş reklamı).`;

// ---------------------------------------------------------------------------
// Girdi: yorumlara ID ver, her temaya en fazla 2 örnek yorum eşle

interface Indexed {
  id: string; // "Y12"
  r: Review;
  norm: string;
}

const norm = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const STOP = new Set(["çok", "daha", "için", "gibi", "ama", "ancak", "fakat", "olarak", "ürün", "ürünü", "ürünün", "bir", "bu", "ve", "ile", "kadar", "sonra", "değil", "olan", "olması", "müşteriler", "yorumlarda"]);

/** Tema başlığı/detayından anahtar kelime kökleri (Türkçe ekleri kabaca atlamak için ilk 5 harf). */
const stems = (s: string) => [...new Set(norm(s).split(" ").filter((w) => w.length >= 4 && !STOP.has(w)).map((w) => w.slice(0, 5)))];

/**
 * Temaya en fazla 2 örnek yorum: önce temadaki alıntıyı içeren yorum, sonra anahtar kelime
 * eşleşmesi en yüksek olanlar. Şikâyet temalarında düşük puanlı yorumlar öne alınır.
 */
function examplesFor(theme: { title: string; detail?: string; quote?: string }, pool: Indexed[], preferLow = false): Indexed[] {
  const out: Indexed[] = [];
  const q = theme.quote ? norm(theme.quote).slice(0, 40) : "";
  if (q.length >= 8) {
    const hit = pool.find((p) => p.norm.includes(q));
    if (hit) out.push(hit);
  }
  const keys = stems(`${theme.title} ${theme.detail ?? ""}`);
  const scored = pool
    .filter((p) => !out.includes(p))
    .map((p) => ({ p, hits: keys.filter((k) => p.norm.includes(k)).length }))
    .filter((x) => x.hits > 0)
    .map((x) => ({ ...x, score: x.hits + (preferLow && x.p.r.rating != null && x.p.r.rating <= 3 ? 0.5 : 0) }))
    .sort((a, b) => b.score - a.score);
  for (const x of scored) {
    if (out.length >= 2) break;
    out.push(x.p);
  }
  return out;
}

const line = (x: Indexed) => `${x.id}${x.r.rating ? ` (${x.r.rating}★)` : ""}: ${x.r.text.slice(0, 220)}`;

// İstek bildiren kalıplar: "keşke ... olsaydı", "... eklenmeli" vb.
const WISH = /keşke|olsaydı|olsa daha|olsa iyi|olmasını isterdim|eklense|eklenmeli|olmalıydı|bekliyordum|tavsiye: /i;

const POSITION: Record<string, string> = { alt: "ucuz", orta: "orta", üst: "pahalı" };

interface Built {
  prompt: string;
  shown: Map<string, Indexed>; // modele gösterilen yorumlar (kanıt ID'leri bunlarla sınırlı)
  prices: number[]; // veride geçen fiyatlar (bunlar dışındaki TL tutarları uydurma sayılır)
}

export function buildAdsInput(kit: Kit): Built {
  const p = kit.product!;
  const v = kit.voice!;
  const m = kit.market;
  const pool: Indexed[] = kit.reviews.map((r, i) => ({ id: `Y${i + 1}`, r, norm: norm(r.text) }));
  const shown = new Map<string, Indexed>();
  const show = (xs: Indexed[]) => xs.map((x) => (shown.set(x.id, x), line(x)));

  const theme = (t: Insight, low: boolean) => ({
    tema: t.title,
    detay: t.detail,
    yaklasik_yorum_sayisi: t.mentions,
    ornek_yorumlar: show(examplesFor(t, pool, low)),
  });

  const wishes = pool.filter((x) => WISH.test(x.r.text)).slice(0, 4);
  const prices = kit.offers.map((o) => o.price).filter((x): x is number => typeof x === "number" && x > 0);
  const avg = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : null;
  const dist = Object.fromEntries([5, 4, 3, 2, 1].map((s) => [`${s}★`, kit.reviews.filter((r) => r.rating === s).length]));

  const urun = {
    ad: p.name,
    marka: p.brand ?? null,
    kategori: p.category ?? null,
    fiyat_tl: p.price,
    puan: p.rating ?? null,
    degerlendirme_sayisi: p.reviewCount ?? null,
    ozellikler: p.features,
  };
  const rakip = {
    satici_fiyati: m?.inputPrice ?? p.price,
    min: m?.min ?? null,
    max: m?.max ?? null,
    ortalama: avg,
    medyan: m?.median ?? null,
    teklif_sayisi: prices.length,
    kobi_fiyat_konumu: m ? (POSITION[m.position] ?? "bilinmiyor") : "bilinmiyor",
    aralik_icindeki_yer: m?.positionPct != null ? `${m.positionPct}/100 (0 = en ucuz, 100 = en pahalı)` : null,
  };
  const yorum = {
    toplam_yorum: kit.reviews.length,
    puan_dagilimi: dist,
    genel_algi: v.summary,
    begeni_temalari: v.praised.map((t) => theme(t, false)),
    sikayet_temalari: v.complaints.map((t) => theme(t, true)),
    istek_temalari: [
      ...v.questions.map((q) => ({
        tema: `Satın almadan önce soruluyor: ${q.question}`,
        bilinen_cevap: q.answer,
        yaklasik_soru_sayisi: q.mentions,
        ornek_yorumlar: show(examplesFor({ title: q.question }, pool)),
      })),
      ...(wishes.length ? [{ tema: "Müşterilerin dile getirdiği istekler", ornek_yorumlar: show(wishes) }] : []),
    ],
  };

  const prompt = `<urun>${JSON.stringify(urun)}</urun>
<rakip_fiyatlari>${JSON.stringify(rakip)}</rakip_fiyatlari>
<yorum_analizi>${JSON.stringify(yorum, null, 1)}</yorum_analizi>

Bu ürün için reklam önerilerini kurallara ve şemaya uyarak JSON olarak ver.`;

  const known = [p.price, m?.min, m?.max, m?.median, avg, ...prices].filter((x): x is number => typeof x === "number" && x > 0);
  return { prompt, shown, prices: known };
}

// ---------------------------------------------------------------------------
// Doğrulama

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

const ASCII: Record<string, string> = { ü: "u", ı: "i", ş: "s", ç: "c", ğ: "g", ö: "o" };
function toType(t: unknown): AdType | null {
  const k = str(t)
    .toLocaleLowerCase("tr")
    .replace(/[üışçğö]/g, (c) => ASCII[c])
    .replace(/[\s-]+/g, "_");
  return (AD_TYPES as string[]).includes(k) ? (k as AdType) : null;
}

/** "1.299,90" → 1299.9, "4.299" → 4299 */
function trNumber(s: string): number | null {
  let x = s.replace(/\s/g, "");
  if (x.includes(",")) x = x.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, "");
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
}

/** Uydurma sayı: yüzde, reklam metrikleri ya da veride olmayan bir TL tutarı. */
function inventedNumber(text: string, known: number[]): string | null {
  const pct = text.match(/%\s?\d+|\d+\s?%|\b(?:ROAS|CPC|CPM|CTR|TBM|BGBM)\b/i);
  if (pct) return pct[0];
  for (const m of text.matchAll(/(\d[\d.,]*)\s?(?:TL|₺)/gi)) {
    const n = trNumber(m[1]);
    if (n == null || !known.some((k) => Math.abs(k - n) <= Math.max(1, k * 0.01))) return m[0];
  }
  return null;
}

export function validateAds(raw: unknown, ctx: Pick<Built, "shown" | "prices">, strict: boolean): { plan?: AdPlan; errors: string[] } {
  const errors: string[] = [];
  const o = (raw ?? {}) as { ozet?: unknown; oneriler?: unknown };
  const summary = str(o.ozet);
  if (!summary) errors.push('"ozet" boş');
  const list = Array.isArray(o.oneriler) ? o.oneriler : [];
  if (!Array.isArray(o.oneriler)) errors.push('"oneriler" bir dizi değil');

  const items: AdRecommendation[] = [];
  const perType: Partial<Record<AdType, number>> = {};
  list.forEach((x: Record<string, unknown> | null, i) => {
    const n = i + 1;
    const type = toType(x?.tip);
    if (!type) return void errors.push(`${n}. öneride "tip" geçersiz (${JSON.stringify(x?.tip)})`);
    const title = str(x?.baslik);
    const rec = str(x?.oneri);
    const reason = str(x?.neden);
    if (!title || !rec || !reason) return void errors.push(`${n}. öneride baslik/oneri/neden boş`);
    const bad = inventedNumber(`${title} ${rec} ${reason}`, ctx.prices);
    if (bad) return void errors.push(`${n}. öneride veride olmayan sayı var ("${bad}"); bütçe, yüzde, metrik ya da uydurma TL tutarı yazma`);
    if ((perType[type] ?? 0) >= 2) return void errors.push(`"${type}" tipinde 2'den fazla öneri var`);
    perType[type] = (perType[type] ?? 0) + 1;

    const ids = Array.isArray(x?.kanit_yorum_idleri) ? x.kanit_yorum_idleri : [];
    const evidence: AdEvidence[] = [];
    for (const raw of ids) {
      const id = String(raw).trim().toUpperCase().replace(/^(\d+)$/, "Y$1");
      const hit = ctx.shown.get(id);
      if (!hit || evidence.some((e) => e.id === id)) continue;
      evidence.push({ id, text: clip(hit.r.text, 220), rating: hit.r.rating ?? null, sourceId: hit.r.sourceId });
      if (evidence.length >= 3) break;
    }
    items.push({ type, title: clip(title, 80), recommendation: clip(rec, 400), reason: clip(reason, 300), evidence });
  });

  if (items.length > 6) {
    errors.push(`${items.length} öneri var, en fazla 6 olmalı`);
    items.length = 6;
  }
  if (items.length < 3) errors.push(`geçerli öneri sayısı ${items.length}, en az 3 olmalı`);

  const ok = strict ? errors.length === 0 : !!summary && items.length >= 3;
  return { plan: ok ? { summary: clip(summary, 300), items } : undefined, errors };
}

// ---------------------------------------------------------------------------
// Ana fonksiyon

/**
 * Analiz bittikten sonra çalışır. Başarısızsa hata fırlatır; pipeline yakalar ve
 * bölüm gizlenir (sayfanın geri kalanı etkilenmez).
 */
export async function generateAdRecommendations(kit: Kit): Promise<AdPlan> {
  if (!kit.product || !kit.voice) throw new Error("Yorum analizi yok");
  const input = buildAdsInput(kit);

  let prompt = input.prompt;
  let lastErrors: string[] = [];
  for (let attempt = 1; attempt <= 2; attempt++) {
    let raw: unknown;
    try {
      raw = await llmJson<unknown>({ task: `ads#${attempt}`, model: "fast", maxTokens: 3_000, system: ADS_SYSTEM, prompt });
    } catch (e) {
      lastErrors = [(e as Error).message.slice(0, 200)];
      prompt = `${input.prompt}\n\nÖnceki yanıtın geçerli JSON değildi. Sadece şemaya uyan JSON döndür.`;
      continue;
    }
    // İlk denemede her kusur reddedilir; ikincide kusurlu öneriler atılır, en az 3 sağlam öneri yeter.
    const { plan, errors } = validateAds(raw, input, attempt === 1);
    if (plan) {
      if (errors.length) console.log(`[ads] ${attempt}. deneme, atılanlar: ${errors.join(" | ")}`);
      return plan;
    }
    lastErrors = errors;
    console.log(`[ads] ${attempt}. deneme reddedildi: ${errors.join(" | ")}`);
    prompt = `${input.prompt}\n\nÖNCEKİ YANITIN REDDEDİLDİ. Sorunlar:\n${errors.map((e) => `- ${e}`).join("\n")}\nKurallara uyarak JSON'u baştan ver.`;
  }
  throw new Error(`Reklam önerileri doğrulanamadı: ${lastErrors.join("; ").slice(0, 200)}`);
}
