# BUilders · Sinyalden Satışa

SaaS Bridge Buildathon '26 · Takım BUilders (Semih Alp Yalçın, Maksut Çopuroğlu, Arda Çatak)

**Pazaryerinde satış yapan KOBİ'ler için:** ürün linkini verir, ürünün webdeki fiyat, stok ve müşteri sinyallerini canlı toplar; bu içgörüyle satışa hazır bir kit üretir (pazar kartı, müşteri sesi, ürün sayfası metni, kullanım sahnesi görseli, video ve PDF).

Bağlam ve kararlar: [docs/buildathon26-context.md](docs/buildathon26-context.md)

## Kurulum

```bash
npm install
cp .env.example .env.local   # anahtarları doldur
npm run dev                  # http://localhost:3000 (doluysa 3001)
```

- Anahtarsız tasarım testi: `http://localhost:3000/api/dev/seed` sahte bir kit açar (sadece lokal geliştirmede çalışır).
- Scrape.do'yu 15 test linkinde dene: `node --env-file=.env.local scripts/test-scrape.mjs` (ham çıktılar `data/scrape-samples/` altına kaydedilir).

## Akış

```
link ──► Scrape.do (render+super+geoCode=tr) ──► cheerio sadeleştirme ──► Wiro: ürün JSON'u
          │                                                                │
          │                         ┌──────────────────────────────────────┤
          │                         ▼                                      ▼
          │          Wiro: sahne seçimi (yorumlara göre)      Akakçe/Cimri satıcı fiyatları
          │          fal: image edit → image-to-video         Trendyol/Hepsiburada yorumları
          │          (kuyrukta, analizi beklemez)                          │
          │                                                                ▼
          └──────────────────────────────────────────────► Wiro: müşteri sesi
                                                                           │
                                                          ┌────────────────┴────────────────┐
                                                          ▼                                 ▼
                                               Wiro: ürün sayfası metni      Wiro: reklam önerileri
                                                          └────────────────┬────────────────┘
                                                                           │
                                                             /kit/[id] dashboard + PDF
```

| Dosya | Görev |
|---|---|
| `src/lib/pipeline.ts` | Ajan hattı: 6 adım, kaynak izi, fiyat konumu |
| `src/lib/ads.ts` | Reklam önerileri: detaylı prompt, şema doğrulama, 1 tekrar deneme ([docs/REKLAM_ONERI_OZELLIGI.md](docs/REKLAM_ONERI_OZELLIGI.md)) |
| `src/lib/scrape.ts` | Scrape.do istemcisi |
| `src/lib/html.ts` | HTML → LLM için kompakt metin (meta, JSON-LD, görseller) |
| `src/lib/llm.ts` | Wiro (OpenAI uyumlu) JSON çağrıları |
| `src/lib/fal.ts`, `src/lib/media.ts` | fal kuyruk işleri, görsel → video durum makinesi |
| `src/lib/sites.ts` | Site bazlı yorum sayfası / arama adresleri |
| `src/lib/pdf.tsx` | PDF şablonu |
| `src/app/api/kit/*` | `POST /api/kit`, `GET /api/kit/[id]`, `GET /api/kit/[id]/pdf` |
| `src/components/kit/*` | Dashboard bölümleri |

## Kurallar (case)

- Anahtarlar sadece sunucuda (`.env.local` / Vercel env). Frontend'e anahtar girmez.
- Tarama istek anında yapılır, önbellek yok.
- Yorumcu adı/profili hiçbir aşamada tutulmaz (KVKK).
- Görsel/video ürünün gerçek fotoğrafından üretilir; prompt ürünü birebir korur, olmayan özellik eklemez.
- IP başına günlük kullanım limiti (`RATE_LIMIT_PER_DAY`).

## Deploy (Vercel)

1. Repoyu Vercel'e bağla, `.env.example`'daki değişkenleri gir.
2. Storage → Upstash Redis ekle (fonksiyonlar arası kit durumu için zorunlu; `KV_REST_API_*` otomatik gelir).
3. Fluid compute açık olmalı (`maxDuration = 300`).
