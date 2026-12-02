// İstemci ve sunucunun ortak kullandığı sabitler.

// fal işlerinin tahmini süreleri (ms). İlerleme çubuğu bunlara göre dolar.
// Model süreleri ölçüldükçe güncelle.
export const IMAGE_EXPECTED_MS = 35_000;
export const VIDEO_EXPECTED_MS = 100_000;

export const STEP_DEFS = [
  { id: "read", label: "Ürün sayfası okundu", sponsors: ["Scrape.do", "Wiro"] },
  { id: "sources", label: "Diğer siteler bulundu", sponsors: ["Scrape.do", "Wiro"] },
  { id: "reviews", label: "Yorumlar toplanıyor", sponsors: ["Scrape.do", "Wiro"] },
  { id: "voice", label: "Müşteri sesi analizi", sponsors: ["Wiro"] },
  { id: "copy", label: "Ürün sayfası metni", sponsors: ["Wiro"] },
] as const;
