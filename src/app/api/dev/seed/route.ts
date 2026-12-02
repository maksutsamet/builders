// SADECE LOKAL GELİŞTİRME: anahtar olmadan dashboard ve PDF tasarımını test etmek için
// sahte bir kit oluşturur. Production'da 404 döner (canlı demoda önceden üretilmiş çıktı yasak).
import { kvSet } from "@/lib/store";
import { saveMedia } from "@/lib/media";
import { summarizeMarket } from "@/lib/pipeline";
import type { Kit } from "@/lib/types";

export async function GET(req: Request) {
  if (process.env.NODE_ENV !== "development") return new Response("Not found", { status: 404 });
  const id = "dev" + Date.now().toString(36);
  const now = Date.now();
  const url = "https://www.vatanbilgisayar.com/jbl-flip6-bluetooth-hoparlor-siyah.html";
  const offers: Kit["offers"] = [
    { site: "Vatan Bilgisayar", price: 4299, currency: "TRY", inStock: true, url, isInput: true },
    { site: "Hepsiburada", seller: "Akakçe üzerinden", price: 3999, currency: "TRY", inStock: true, url: "https://www.akakce.com/" },
    { site: "Trendyol", price: 4149, currency: "TRY", inStock: true, url: "https://www.trendyol.com/" },
    { site: "MediaMarkt", seller: "Akakçe üzerinden", price: 4499, currency: "TRY", inStock: false, url: "https://www.akakce.com/" },
  ];
  const market = summarizeMarket(offers, 4299);
  market.comment = "Medyanın biraz üstündesin; stokta olman ve hızlı kargo bunu dengeleyebilir.";
  const kit: Kit = {
    id,
    inputUrl: url,
    createdAt: now - 95_000,
    updatedAt: now,
    status: "done",
    steps: [
      { id: "read", label: "Ürün sayfası okundu", sponsors: ["Scrape.do", "Wiro"], status: "done", startedAt: now - 95_000, endedAt: now - 80_000, note: "JBL Flip 6 · 11.2 sn" },
      { id: "sources", label: "Diğer siteler bulundu", sponsors: ["Scrape.do", "Wiro"], status: "done", startedAt: now - 80_000, endedAt: now - 50_000, note: "Akakçe: 2 satıcı fiyatı" },
      { id: "reviews", label: "Yorumlar toplanıyor", sponsors: ["Scrape.do", "Wiro"], status: "done", startedAt: now - 80_000, endedAt: now - 45_000, note: "42 yorum" },
      { id: "voice", label: "Müşteri sesi analizi", sponsors: ["Wiro"], status: "done", startedAt: now - 45_000, endedAt: now - 30_000 },
      { id: "copy", label: "Ürün sayfası metni", sponsors: ["Wiro"], status: "done", startedAt: now - 30_000, endedAt: now - 15_000 },
      { id: "ads", label: "Reklam önerileri", sponsors: ["Wiro"], status: "done", startedAt: now - 30_000, endedAt: now - 18_000, note: "4 öneri" },
    ],
    product: {
      name: "JBL Flip 6 Taşınabilir Bluetooth Hoparlör Siyah",
      brand: "JBL",
      model: "Flip 6",
      category: "Bluetooth hoparlör",
      price: 4299,
      currency: "TRY",
      inStock: true,
      imageUrl: "https://placehold.co/600x600/png?text=JBL+Flip+6",
      rating: 4.7,
      reviewCount: 312,
      features: ["IP67 su ve toz geçirmez", "12 saat pil", "PartyBoost"],
      searchQuery: "JBL Flip 6",
      site: "Vatan Bilgisayar",
      url,
    },
    offers,
    // Örnek değerler (gerçek SimilarWeb verisi değil): sadece trafik sütununun görünümü için.
    traffic: {
      "hepsiburada.com": { domain: "hepsiburada.com", monthlyVisits: 182_000_000, months: [{ month: "2026-09", visits: 175_000_000 }, { month: "2026-10", visits: 179_000_000 }, { month: "2026-11", visits: 182_000_000 }], url: "https://www.similarweb.com/website/hepsiburada.com/" },
      "trendyol.com": { domain: "trendyol.com", monthlyVisits: 265_000_000, months: [{ month: "2026-09", visits: 251_000_000 }, { month: "2026-10", visits: 258_000_000 }, { month: "2026-11", visits: 265_000_000 }], url: "https://www.similarweb.com/website/trendyol.com/" },
      "mediamarkt.com.tr": null,
    },
    market,
    reviews: [],
    qa: [],
    sources: [
      { id: "S1", url, label: "Vatan Bilgisayar ürün sayfası", kind: "product", fetchedAt: now - 85_000 },
      { id: "S2", url: "https://www.akakce.com/", label: "Akakçe fiyat karşılaştırma", kind: "market", fetchedAt: now - 60_000 },
      { id: "S3", url: "https://www.trendyol.com/", label: "Trendyol yorum sayfası", kind: "reviews", fetchedAt: now - 55_000 },
    ],
    voice: {
      summary: "Müşteriler sesin gücünü ve suya dayanıklılığı çok seviyor; bas seviyesi ve şarj süresi kararsız bırakıyor.",
      praised: [
        { title: "Güçlü, net ses", detail: "Boyutuna göre sesin yüksek ve net olduğu tekrar tekrar söyleniyor.", mentions: 18, quote: "Küçük ama odayı dolduruyor", sourceIds: ["S3"] },
        { title: "Suya dayanıklılık", detail: "Havuz ve duş kenarında rahatça kullanılıyor.", mentions: 11, quote: "Havuza düştü, hiçbir şey olmadı", sourceIds: ["S1", "S3"] },
        { title: "Taşınabilirlik", detail: "Çantaya sığıyor, askısı pratik.", mentions: 7, sourceIds: ["S3"] },
      ],
      complaints: [
        { title: "Bas yetersiz", detail: "Dış mekânda basın kaybolduğunu düşünenler var.", mentions: 6, sourceIds: ["S3"] },
        { title: "Şarj süresi uzun", detail: "Tam şarjın 2,5 saati bulması sabırsızlandırıyor.", mentions: 4, sourceIds: ["S3"] },
        { title: "Uygulama bağlantısı", detail: "Bazı telefonlarda JBL Portable uygulaması geç bağlanıyor.", mentions: 3, sourceIds: ["S1"] },
      ],
      questions: [
        { question: "İki tane eşleştirilebilir mi?", answer: "Evet, PartyBoost ile iki Flip 6 stereo bağlanabiliyor.", mentions: 5, sourceIds: ["S1"] },
        { question: "Mikrofonu var mı?", answer: "Hayır, Flip 6'da mikrofon yok.", mentions: 4, sourceIds: ["S3"] },
      ],
    },
    copy: {
      title: "JBL Flip 6 Bluetooth Hoparlör – IP67 Suya Dayanıklı, Güçlü ve Net Ses, 12 Saat Pil",
      shortDescription: "Küçük gövdesine rağmen odayı dolduran net bir ses. IP67 sayesinde havuz kenarında da gönül rahatlığıyla kullanılır. Bas seviyesini JBL Portable uygulamasındaki ekolayzırdan artırabilirsiniz.",
      bullets: ["IP67 su ve toz geçirmez", "12 saate kadar çalma süresi", "PartyBoost ile ikinci hoparlöre stereo bağlantı"],
      objections: [{ complaint: "Bas yetersiz", answer: "Uygulamadaki ekolayzırla bas artırılabilir; kapalı alanda daha dolgun duyulur." }],
      faq: [{ question: "Mikrofonu var mı?", answer: "Hayır. Flip 6 müzik odaklıdır, telefon görüşmesi desteklemez." }],
    },
    // Örnek: bu ürün mevsimsel sayılmadığı için "zamanlama" yerine yaz kullanım bağlamı "konum"da; segment yok.
    ads: {
      summary: "Küçük gövdeden gelen güçlü ses ve suya dayanıklılığı, gerçek kullanım anında göster.",
      items: [
        {
          type: "reklam_turu",
          title: "Havuz kenarında 15 sn video",
          recommendation: "Instagram Reels ve TikTok'ta hoparlörün havuz kenarında çaldığı, suya düşüp çalmaya devam ettiği 15 sn'lik bir video yayınla.",
          reason: "Yorumlarda suya dayanıklılık 11 kez övülüyor ve bu fayda ancak gösterilince inandırıcı.",
          evidence: [{ id: "Y4", text: "Havuza düştü, hiçbir şey olmadı", rating: 5, sourceId: "S3" }],
        },
        {
          type: "mesaj",
          title: "Odayı dolduran küçük hoparlör",
          recommendation: "Ana vaat: \"Küçük ama odayı dolduruyor.\" Bas konusunu abartma; uygulamadaki ekolayzırdan artırılabildiğini ekle.",
          reason: "En çok övülen tema ses gücü, en büyük çekince bas seviyesi.",
          evidence: [{ id: "Y1", text: "Küçük ama odayı dolduruyor", rating: 5, sourceId: "S3" }],
        },
        {
          type: "reklam_turu",
          title: "Modeliyle arayanlara alışveriş reklamı",
          recommendation: "\"JBL Flip 6\" diye arayanlara Google Alışveriş ve pazaryeri içi sponsorlu ürün reklamı ver; stokta olduğunu öne çıkar.",
          reason: "Ürün modeliyle aranıyor ve fiyatın medyanın biraz üstünde; stok bilgisi farkı kapatabilir.",
          evidence: [],
        },
        {
          type: "kitle",
          title: "Havuz, kamp ve plaj sevenler",
          recommendation: "Kamp, plaj ve açık hava etkinliklerine ilgi duyanları hedefle; reklamda çanta askısıyla taşıma anını göster.",
          reason: "Yorumlarda dış mekân kullanımı ve taşınabilirlik öne çıkıyor.",
          evidence: [],
        },
      ],
    },
  };
  await kvSet(`kit:${id}`, kit);
  await saveMedia(id, {
    scene: "Havuz kenarında yaz akşamı",
    sceneReason: "Yorumlarda suya dayanıklılık 11 kez övülüyor.",
    originalImageUrl: kit.product!.imageUrl,
    image: { status: "done", url: "https://placehold.co/1024x1024/png?text=Sahne", startedAt: now - 80_000, endedAt: now - 50_000 },
    video: { status: "skipped" },
  });
  return Response.redirect(new URL(`/kit/${id}`, req.url));
}
