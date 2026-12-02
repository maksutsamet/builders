// Satış Kiti'nin veri modeli. Dashboard, PDF ve API aynı tipleri kullanır.

export type StepId = "read" | "sources" | "reviews" | "voice" | "copy" | "ads";
export type StepStatus = "pending" | "running" | "done" | "error" | "skipped";

export interface Step {
  id: StepId;
  label: string;
  sponsors: string[]; // bu adımda çalışan sponsor(lar): "Scrape.do", "Wiro", "fal"
  status: StepStatus;
  startedAt?: number;
  endedAt?: number;
  note?: string; // "3 site bulundu", hata mesajı vb.
}

/** Bir sitedeki fiyat/stok kaydı (pazar kartı satırı). */
export interface Offer {
  site: string; // "Trendyol", "Akakçe · Hepsiburada" ...
  seller?: string;
  price: number | null;
  currency: string;
  inStock: boolean | null;
  url: string; // kaynak izi: bu bilginin geldiği sayfa
  isInput?: boolean; // kullanıcının verdiği link mi
}

/** SimilarWeb aylık ziyaret TAHMİNİ (domain düzeyinde; ürün/mağaza düzeyinde değil). */
export interface SiteTraffic {
  domain: string;
  monthlyVisits: number | null; // son ay
  months: { month: string; visits: number }[]; // "YYYY-MM", eskiden yeniye
  url: string; // kaynak izi: SimilarWeb sayfası
}

/** Yorum metni. KVKK: yorumcu adı/profili hiçbir zaman tutulmaz. */
export interface Review {
  text: string;
  rating?: number | null;
  sourceId: string; // Source.id
}

export interface QAItem {
  question: string;
  answer?: string;
  sourceId: string;
}

export interface Source {
  id: string; // "S1", "S2" ...
  url: string;
  label: string; // "Trendyol yorum sayfası"
  kind: "product" | "reviews" | "market" | "search" | "traffic";
  fetchedAt: number;
}

export interface Product {
  name: string;
  brand?: string;
  model?: string;
  category?: string;
  price: number | null;
  currency: string;
  inStock: boolean | null;
  imageUrl?: string;
  rating?: number | null;
  reviewCount?: number | null;
  features: string[]; // sayfada yazan gerçek özellikler (görsel/metin bunların dışına çıkamaz)
  searchQuery: string; // diğer sitelerde arama için kısa ad
  site: string;
  url: string;
}

export interface Insight {
  title: string;
  detail: string;
  mentions: number; // kaç yorumda geçiyor (yaklaşık)
  quote?: string; // kısa, anonim alıntı
  sourceIds: string[];
}

export interface VoiceOfCustomer {
  praised: Insight[]; // en çok övülen 3 özellik
  complaints: Insight[]; // en çok şikâyet edilen 3 konu = vazgeçme sebepleri
  questions: { question: string; answer: string; mentions: number; sourceIds: string[] }[];
  summary: string;
}

export interface MarketSummary {
  min: number | null;
  max: number | null;
  median: number | null;
  inputPrice: number | null;
  position: "alt" | "orta" | "üst" | "tek" | "bilinmiyor";
  positionPct: number | null; // 0 = en ucuz, 100 = en pahalı
  comment: string; // AI yorumu: "aralığın üst ucundasın" (karar satıcıda)
}

export interface PageCopy {
  title: string;
  shortDescription: string;
  bullets: string[];
  objections: { complaint: string; answer: string }[]; // her vazgeçme sebebine bir cevap
  faq: { question: string; answer: string }[];
}

/** Reklam önerisi tipi. Ürüne göre sadece anlamlı olanlar gelir (sabit şablon değil). */
export type AdType = "kitle" | "segment" | "reklam_turu" | "mesaj" | "konum" | "zamanlama";

/** Öneriyi destekleyen yorum. Metin modelden değil, toplanan yorumun kendisinden gelir. */
export interface AdEvidence {
  id: string; // "Y12": analizde yoruma verilen ID
  text: string;
  rating?: number | null;
  sourceId: string;
}

export interface AdRecommendation {
  type: AdType;
  title: string;
  recommendation: string;
  reason: string;
  evidence: AdEvidence[];
}

export interface AdPlan {
  summary: string; // reklamın ana fikri, tek cümle
  items: AdRecommendation[]; // 3–6 öneri
}

export type MediaStatus = "pending" | "queued" | "running" | "done" | "error" | "skipped";

export interface MediaJob {
  status: MediaStatus;
  model?: string;
  requestId?: string;
  url?: string;
  queuePosition?: number | null;
  startedAt?: number;
  endedAt?: number;
  lastCheckAt?: number;
  error?: string;
}

/** fal tarafı ayrı bir anahtarda tutulur; pipeline ile status polling aynı objeyi ezmesin. */
export interface MediaState {
  sourceImageUrl?: string; // ürünün gerçek fotoğrafı (fal storage'a yüklenmiş kopyası)
  originalImageUrl?: string;
  scene?: string; // seçilen sahne
  sceneReason?: string; // "Yorumlarda taşınabilirlik övülüyor"
  imagePrompt?: string;
  videoPrompt?: string;
  image: MediaJob;
  video: MediaJob;
  /** Ham müzik parçası (fal text-to-music). Görselle aynı anda başlar, videoyu beklemez. */
  music?: MediaJob;
  /** Müzikli video (video + müzik birleştirmesi). Opsiyonel: eski kitlerde yok; başarısız olursa sessiz video kalır. */
  audio?: MediaJob;
}

export type JobStatus = "running" | "done" | "error";

export interface Kit {
  id: string;
  inputUrl: string;
  createdAt: number;
  updatedAt: number;
  status: JobStatus;
  error?: string;
  steps: Step[];
  product?: Product;
  offers: Offer[];
  market?: MarketSummary;
  reviews: Review[];
  qa: QAItem[];
  voice?: VoiceOfCustomer;
  copy?: PageCopy;
  ads?: AdPlan; // yoksa (hata/eski kit) bölüm gizlenir
  /** domain → SimilarWeb aylık trafik (tahmini). null = denendi, veri yok. */
  traffic?: Record<string, SiteTraffic | null>;
  sources: Source[];
}

/** API'nin döndürdüğü birleşik görünüm. */
export interface KitView extends Kit {
  media: MediaState;
}
