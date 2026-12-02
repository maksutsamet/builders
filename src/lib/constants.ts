// İstemci ve sunucunun ortak kullandığı sabitler.
import type { AdType } from "./types";

/** Reklam önerisi tiplerinin ekran/PDF etiketi. */
export const AD_TYPE_LABEL: Record<AdType, string> = {
  kitle: "Kitle",
  segment: "Segment",
  reklam_turu: "Reklam türü",
  mesaj: "Mesaj",
  konum: "Konum",
  zamanlama: "Zamanlama",
};

// fal işlerinin tahmini süreleri (ms). İlerleme çubuğu bunlara göre dolar.
// Model süreleri ölçüldükçe güncelle.
// Ölçüm (2 Ara, NB2 + H3 Max): görsel ~13 sn, video ~8-14 sn.
export const IMAGE_EXPECTED_MS = 15_000;
export const VIDEO_EXPECTED_MS = 15_000;
// Müzik görselle paralel üretiliyor; video bitince sadece birleştirme kalıyor (~9 sn).
export const AUDIO_EXPECTED_MS = 10_000;

export const STEP_DEFS = [
  { id: "read", label: "Ürün sayfası okundu", sponsors: ["Scrape.do", "Wiro"] },
  { id: "sources", label: "Diğer siteler bulundu", sponsors: ["Scrape.do", "Wiro"] },
  { id: "reviews", label: "Yorumlar toplanıyor", sponsors: ["Scrape.do", "Wiro"] },
  { id: "voice", label: "Müşteri sesi analizi", sponsors: ["Wiro"] },
  { id: "copy", label: "Ürün sayfası metni", sponsors: ["Wiro"] },
  { id: "ads", label: "Reklam önerileri", sponsors: ["Wiro"] },
] as const;
