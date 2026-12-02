# Buildathon '26 · Takım BUilders · Proje Bağlamı

> Bu dosya, önceki bir sohbette konuşulanları yeni bir oturuma aktarmak için hazırlandı. Yeni oturumdaki asistan önce bunu okusun.

## Etkinlik

- **Ne:** SaaS Bridge Buildathon '26, 2 Aralık 2026 (Çarşamba), BTM İstanbul (Şişli).
- **Takım:** BUilders (takım 05/23). Üyeler: Semih Alp Yalçın, Maksut Çopuroğlu, Arda Çatak.
- **Sponsor kodları:** Takım kiti PDF'inde. Herkes kendi Wiro ve fal kodunu, Buildathon başvurusundaki e-postayla açtığı kendi hesabına tanımlamalı. Scrape.do için ortak kod var.

### Saatler
| Saat | Olay |
|---|---|
| 09:15 | Geliştirme başladı |
| 15:30 | Yeni özellik eklemeyi bırak, farklı linklerle test et |
| 16:30 | **Kod donuyor, Drive teslimi tamamlanmış olmalı** |
| 17:00 | Canlı demolar, takım başına 3 dakika |
| 19:00 | Ödül töreni |

## Case: "Sinyalden Satışa"

**Görev:** Ürün linkini alan, o ürünün webdeki fiyat, stok ve müşteri sinyallerini **canlı** toplayan ve bu içgörüyle **satışa hazır içerik üreten** bir AI ajanı.

**Ajanın cevaplaması gereken üç soru:**
1. Bu ürün piyasada nerede duruyor, fiyatı ve stoku başka sitelerde nasıl?
2. Müşteri bu üründe neyi önemsiyor, neden vazgeçiyor?
3. Bu içgörüyle ürün sayfası nasıl daha çok satar?

**Girdi:** Herkese açık bir ürün sayfası linki (pazaryeri, marka sitesi ya da e-ticaret sitesi). Ürün adıyla arama isteğe bağlı.
**Çıktı:** Linki açan herkesin görebileceği bir **Satış Kiti dashboard'u** ve **tek tıkla indirilen PDF**.

### Satış Kiti bölümleri (dashboard'da da PDF'te de)
- **Pazar kartı:** Farklı sitelerdeki fiyat ve stok, fiyat aralığı, ürünün bu aralıktaki yeri.
- **Müşteri sesi:** En çok övülen 3 özellik, en çok şikâyet edilen 3 konu, satın almadan önce en çok sorulan sorular.
- **Kaynak izi:** Her içgörünün geldiği sayfanın linki.
- **Ürün sayfası metni:** Müşteri sesine göre yazılmış başlık, kısa açıklama, en sık sorulan soruya cevap.
- **Ürün görseli:** Ürünün **gerçek fotoğrafından** üretilmiş en az 1 kullanım sahnesi.
- **Ürün videosu:** 5–8 saniye. PDF'te kapak görseli ve linkiyle gösterilir.
- **Seslendirme:** İsteğe bağlı.

### Zorunlu teknoloji akışı (üçü de ana akışta, göstermelik çağrı sayılmaz)
- **Wiro yönetir:** Kaynak seçimi, veri çıkarma, analiz ve metin Wiro üzerinden çalışır (LLM, Agents ya da Workflows).
- **Scrape.do veriyi getirir:** **En az 2 kaynaktan** fiyat, stok ve yorum. Tarama istek anında yapılır, önceden kaydedilmiş veri kabul edilmez.
- **fal içeriği üretir:** Ürün görseli ve video fal üzerinden.

### Kurallar
- Ürün herkese açık bir URL'de çalışmalı. Basit bir kullanım limiti konmalı.
- API anahtarları sunucu tarafında kalır, frontend'e anahtar konmaz.
- Kişisel veri toplanmaz. Yorumcunun adı ve profili alınmaz (KVKK).
- Üretilen görsel ve video ürünün gerçek özelliklerini değiştiremez, üründe olmayan bir özelliği gösteremez.
- Ürün bugün geliştirilmiş olmalı, repo geçmişi kontrol edilebilir → sık commit at.
- Çalışmayan, kişisel veri toplayan ya da yanıltıcı içerik üreten ürün değerlendirmeye alınmaz.

### Canlı demo
- Sunum başlarken aşağıdaki 15 üründen biri **rastgele** seçiliyor, demo bu ürün üzerinden yapılıyor.
- Kayıtlı demo videosu ya da önceden üretilmiş çıktı kabul edilmiyor.
- 3 dakika, aşılırsa puan kaybı. Video üretimi uzun sürdüğü için işi sunumun başında başlatıp ilerlemeyi ekranda göstermek gerekiyor.

### Jüri kriterleri (her biri 10 üzerinden)
- **Fikir:** Kullanıcı iyi seçilmiş mi, üç soruya özgün bir cevap var mı?
- **Teknik uygulama:** Sahnede canlı ve uçtan uca çalışıyor mu, Wiro, Scrape.do ve fal kendi rolünde mi, veri doğru ve kaynaklı mı?
- **Sunum:** Demo 3 dakikada anlaşılıyor mu?
- **Ticari potansiyel:** Kullanıcı neden para öder, çıktılar satışa hazır mı?

### Teslim (16:30'a kadar Drive klasörü)
Drive: https://drive.google.com/drive/folders/15JvrQpw_CNiPnAoioetNb4uo8e4w0WCU
`BUilders` adında bir alt klasör, içinde:
- `BILGI.txt`: Takım adı, canlı URL, repo linki ve tek cümle (ürün kimin için, hangi problemi çözüyor).
- Repo: GitHub linki ve zip'i. Repo özelse info@saasbridge.co'ya erişim verilmeli.
- Veriler: Scrape.do örnek çıktıları ve üretilen Satış Kiti PDF'leri.
- Medya: fal ile üretilen görseller ve videolar.
- Sunum: Varsa sunum dosyası.

### Test ürünleri (hepsiyle test edilmeli)
1. Apple AirPods Pro (2. nesil), USB-C · Hepsiburada · https://www.hepsiburada.com/apple-airpods-pro-2-nesil-magsafe-sarj-kutusu-usb-c-mtjv3tu-a-pm-HBC00004XM0O7
2. Philips Premium Airfryer XXL HD9650/90 · Trendyol · https://www.trendyol.com/philips/premium-airfryer-xxl-rapid-air-teknolojisi-7-2-lt-1-4-kg-fat-removal-teknolojisi-hd9650-90-p-14262809
3. La Roche-Posay Anthelios UVMune 400 SPF50+ 50 ml · Trendyol · https://www.trendyol.com/la-roche-posay/anthelios-uvmune-400-invisible-fluid-tum-cilt-tipleri-icin-yuksek-koruma-spf50-yuz-gunes-kremi-50ml-p-5770567
4. LEGO Classic Büyük Boy Yaratıcı Yapım Kutusu 10698 · Toyzz Shop · https://www.toyzzshop.com/lego-classic-yaratici-yapim-kutusu-10698
5. Logitech MX Master 3S · Amazon.com.tr · https://www.amazon.com.tr/Logitech-Performans-Kablosuz-Ergonomik-Bluetooth/dp/B07W5JKHFZ
6. Arzum Okka Minio Türk Kahvesi Makinesi · Arzum · https://www.arzum.com.tr/minio-turk-kahmaksorgul-2peu
7. Royal Canin Sterilised 37 Kedi Maması 2 kg · Petlebi · https://www.petlebi.com/kedi-urunleri/royal-canin-sterilised-37-kisirlastirilmis-kedi-mamasi-2kg.html
8. Sony DualSense PS5 Oyun Kolu · MediaMarkt · https://www.mediamarkt.com.tr/tr/product/_sony-playstation-5-dualsense-controller-ios-kablolu-ve-kablosuz-oyun-kolu-beyaz-153347180.html
9. Stanley Classic Termos 1 L · Hepsiburada · https://www.hepsiburada.com/stanley-classic-termos-1-l-yesil-pm-HBC00006Q7YW3
10. Atomik Alışkanlıklar, James Clear · Kitapyurdu · https://www.kitapyurdu.com/kitap/atomik-aliskanliklar/540793.html
11. Xiaomi Mi Robot Vacuum S10T · Hepsiburada · https://www.hepsiburada.com/xiaomi-mi-robot-vacuum-s10t-8000pa-akilli-robot-supurge-pm-HBC000034F8D5
12. Domyos Yoga Matı 5 mm · Decathlon · https://www.decathlon.com.tr/p/yoga-mati-5-mm-kahverengi/_/R-p-360462
13. Oral-B Pro 3 3500 Şarjlı Diş Fırçası · Amazon.com.tr · https://www.amazon.com.tr/Oral-B-Pro3-3500-Edilebilir-F%C4%B1r%C3%A7as%C4%B1-Hediyeli/dp/B09DGPF71X
14. Tefal Titanyum 2X XL Force Tava 28 cm · Trendyol · https://www.trendyol.com/tefal/c38506-titanyum-2x-xl-force-tava-28-cm-p-102321755
15. JBL Flip 6 Bluetooth Hoparlör · Vatan Bilgisayar · https://www.vatanbilgisayar.com/jbl-flip6-bluetooth-hoparlor-siyah.html

Sahnede 10 farklı site çıkabilir: Hepsiburada, Trendyol, Amazon, MediaMarkt, Vatan, Decathlon, Kitapyurdu, Petlebi, Arzum, Toyzz. **En büyük risk scrape.do'nun bunların hepsinde düzgün içerik döndürmesi**, ilk iş bu test edilmeli.

---

## Sponsor API'leri: ne işe yarıyorlar

### Scrape.do: sayfayı çeken proxy
Tek bir GET isteği: `https://api.scrape.do/?token=...&url=<encode edilmiş link>&render=true&super=true&geoCode=tr`
- `render=true`: Headless tarayıcıda JavaScript'i çalıştırır (pazaryeri sayfaları için gerekli).
- `super=true`: Residential/mobil proxy, anti-bot engelini aşar.
- `geoCode=tr`: Türkiye IP'si, TR fiyatları.
- Amazon için hazır bir endpoint var: `https://api.scrape.do/plugin/amazon/?token=...&url=...&geocode=tr`.

### Wiro: beyin (LLM)
- Birçok modeli (GPT, Claude, Gemini, DeepSeek…) tek API'den sunuyor. Ayrıca Agents ve Workflows ürünleri var ama gerekli değil.
- **OpenAI uyumlu gateway:** base URL `https://llm.wiro.ai/v1`. `openai` npm paketini kurup `baseURL`'i buna ayarlamak yeterli.
- Görevleri: HTML'den JSON çıkarmak (ad, fiyat, stok, görsel URL'si, yorumlar, soru-cevaplar), yorum analizi, ürün sayfası metni ve fal için prompt yazmak.

### fal: görsel ve video
- **Image edit:** Gerçek ürün fotoğrafını bir kullanım sahnesine yerleştirmek için, örneğin `fal-ai/nano-banana-pro/edit`. Prompt'ta "ürünü birebir koru, sadece arka planı ve ortamı değiştir" talimatı olmalı.
- **Image-to-video:** Sahne görselinden 5–8 saniyelik video, örneğin `fal-ai/veo3.1/fast/image-to-video`. Daha hızlı modeller de var, süreler ölçülüp en hızlısı seçilmeli.
- Kuyruk API'si: `fal.queue.submit` → `fal.queue.status` → `fal.queue.result`. İlerleme ekranda bu şekilde gösterilir.

---

## Alınan kararlar ve ürün mantığı

### Kullanıcı: pazaryerinde satış yapan KOBİ
Case üç müşteri tipi veriyor (kategori ekibi / pazaryeri KOBİ'si / kendi sitesinden satan marka), biri seçilmeli. **KOBİ önerildi**:
- Fotoğrafçısı, metin yazarı ya da fiyat takip aracı yok.
- Tek linkten fiyat konumunu, müşteri itirazlarını, hazır metni, görseli ve videoyu alıyor.
- İş modeli: kit başına ücret ya da aylık abonelik.
- Sahne hikâyesi: "Trendyol'da JBL hoparlör satan bir mağazasınız. Aynı ürünü 30 satıcı daha satıyor ve hepsi aynı stüdyo fotoğrafını, aynı üretici metnini kullanıyor. Linkinizi verin, size rakiplerinizden farklılaşan bir sayfa hazırlayalım."

### Araştırılan ürün = KOBİ'nin sattığı ürün
KOBİ kendi sattığı ya da satmayı düşündüğü ürünün linkini veriyor (kendi sayfası ya da rakibin sayfası). Kit KOBİ'nin kendi ürün sayfası için hazırlanıyor.

### Ürünün iki yarısı
1. **Bilgi:** Pazar kartı ve müşteri sesi ("durumum ne, müşteri ne diyor").
2. **İçerik:** O bilgiye göre üretilmiş hazır malzeme (metin, görsel, video).

Görsel ve video ürünün özü değil diye çıkarılamaz: Satış Kiti'nde zorunlu bölüm ve fal zorunlu sponsor. Değeri şu: bilgi tek başına KOBİ'yi "şimdi ne yapacağım" sorusuyla bırakır, kit bu bilgiyi doğrudan kullanılabilir işe çeviriyor. Ticari potansiyel kriteri de "çıktılar satışa hazır mı" diye soruyor.

### Satıcının akışı: gör → karar ver → kopyala-yapıştır → daha çok sat
1. **Fiyat kararı:** Pazar kartında aralığın neresinde olduğunu görüyor, fiyatı değiştirip değiştirmemeye kendisi karar veriyor.
2. **Sayfa metni:** AI'nın yazdığı başlığı ve açıklamayı pazaryeri listelemesine yapıştırıyor. Metin müşteri sesine göre yazılıyor: övülen özellik başlıkta, şikâyete dürüst bir cevap açıklamada, en sık sorulan sorunun cevabı sayfada.
3. **Görsel ve video:** "İndir" ile kaydedip satıcı panelinden listelemesine ekliyor. Diğer satıcılar aynı stüdyo fotoğrafını kullanırken onun sayfası farklı görünüyor. Video listelemeye ya da Instagram'a gidiyor.
4. **PDF:** Tüm kitin tek dosyası. Saklamak (bir ay sonra karşılaştırmak), ortağa göndermek, şikâyetleri tedarikçiye iletmek için. Sahnede kısa geçilsin: sadece indir butonuna basılsın.

UI'da her içerik bloğunun yanında "Kopyala", görsel ve video için "İndir" butonu olmalı.

### AI mı karar veriyor, satıcı mı? Hibrit
- **AI otomatik yazıyor:** Link girildiği anda tam taslak hazır, satıcıya bir şey sorulmuyor. Demo için de bu şart.
- **Satıcı karar veriyor:** Taslağı olduğu gibi ya da metin kutusunda düzeltip kopyalıyor. AI hiçbir şeyi mağazaya kendisi yüklemiyor. Fiyat için AI sadece yorum yapıyor ("aralığın üst ucundasın").
- Yeniden yazma butonu ("daha samimi", "daha kısa") ancak 15:00'te vakit kalırsa.

### Özgünlük için fikirler
- Şikâyetleri **vazgeçme sebepleri** olarak çıkar, ürün metni her birine bir cevap versin. Bu, 2. ve 3. soruyu birbirine bağlar.
- **Görsel sahnesini müşteri sesine göre seç:** "Suya dayanıklı" övülüyorsa havuz kenarı, "taşıması kolay" övülüyorsa sırt çantası. fal prompt'unu Wiro yazsın. Sahnede: "Görseli bile müşteri yorumlarına göre kurduk."

---

## Teknik plan

### Akış
1. Link geliyor → scrape.do (render + super + geoCode=tr) → sadeleştirilmiş HTML → Wiro LLM → JSON (ad, marka, model, fiyat, stok, ana görsel URL'si, yorumlar, soru-cevaplar). Yorumcu isimleri burada atılıyor.
2. Ürün fotoğrafı elde edilir edilmez **fal işleri asenkron başlıyor** (image edit → image-to-video). Analizi beklemiyor, demoda zamanı kurtaran adım bu. (Not: görsel sahnesi müşteri sesine göre seçilecekse ya analizden önce hızlı bir övülen özellik çıkarımı yapılır ya da sahne ürün kategorisine göre seçilir. Takım karar versin.)
3. Diğer kaynaklar: ürün adıyla Akakçe/Cimri araması, bu siteler tek sayfada birçok satıcının fiyatını listeliyor. Yorumu az olan sitelerde (Arzum, Toyzz, Petlebi) ürün Trendyol/Hepsiburada'da aranıp yorumlar oradan çekilir. Böylece "en az 2 kaynak" karşılanır.
4. Wiro analizi: övülen 3 / şikâyet edilen 3 / sık sorular / fiyat konumu / sayfa metni. Her içgörü kaynak linkiyle birlikte.
5. Çıktı: `/kit/[id]` paylaşılabilir dashboard ve tek tıkla PDF.

### Stack
- Next.js (TypeScript), Vercel'de. Anahtarlar API route'larında (sunucu tarafında).
- Uzun işler tek fonksiyonda çalışmasın: her adım ayrı bir endpoint, durum bir job objesinde, frontend polling ya da SSE ile ilerlemeyi gösteriyor.
- Kullanım limiti: IP başına basit bir sayaç.
- PDF: `@react-pdf/renderer` ya da dashboard'u html2pdf ile basmak.

### İş bölümü (öneri, yeteneklere göre değişebilir)
- **Semih:** Scrape.do ve Wiro hattı (çekme, JSON çıkarma, ek kaynak, analiz). Kritik yol.
- **Maksut:** fal tarafı (image edit, video modeli, asenkron job'lar, ilerleme). Model sürelerini hemen ölçmeli.
- **Arda:** Dashboard, PDF, deploy, rate limit. 15:30'dan sonra BILGI.txt, repo zip'i ve teslim.

### Zaman planı
- 10:45–11:15: Hesaplar ve kodlar, GitHub reposu, scrape.do'yu 15 linkte test.
- 11:15–13:30: Tek ürünle uçtan uca çalışan çirkin MVP, deploy edilmiş.
- 13:30–15:00: 15 ürünün hepsinde sağlamlaştırma, hata durumları, dashboard ve PDF'in görünümü.
- 15:00–15:30: Ek özellik için tek boşluk (seslendirme gibi).
- 15:30–16:15: Rastgele linklerle test ve teslim.
- 16:15–16:30: 3 dakikalık demo provası (en az iki kez).

### 3 dakikalık demo akışı
- İlk 10 saniye: Link yapıştırılıyor, video üretimi başlıyor.
- Video üretilirken: Problem ve kullanıcı (KOBİ hikâyesi).
- Sırayla pazar kartı → müşteri sesi → ürün metni → görsel.
- Yaklaşık 2. dakika: Video geliyor, PDF indiriliyor.
- Son 15 saniye: İş modeli. Kapanış cümlesi önerisi: "Ürününüzün piyasadaki durumunu gösteriyoruz, sonra o duruma göre sayfanızı yeniden yazıyoruz."

---

## UI

Tasarım canvas'ı: https://claude.ai/artifact/DjhB9UQAan88uNr9Bjm6DP

Görünüm: Açık gri zemin (#F6F6F3), koyu metin (#16181D), mavi vurgu (#2443D6, olumlu/tamamlandı), turuncu (#E8590C, çalışıyor/şikâyet). Fontlar Inter ve Space Grotesk. Metinler Türkçe.

Ekranlar:
1. **Başlangıç (hazır):** Başlık "Ürün linkini yapıştır, satışa hazır kiti al.", link input'u, "Kiti oluştur" butonu, kullanım limiti notu, üç soruyu anlatan 3 kart (Pazar / Müşteri / İçerik).
2. **Ajan çalışıyor (hazır):** Algılanan ürün kartı. Solda adım listesi (sayfa okundu → diğer siteler bulundu → yorumlar toplanıyor → müşteri sesi analizi → ürün sayfası metni), her adımda hangi sponsorun kullanıldığı ve süre. Sağda koyu bir "Görsel ve video" paneli (fal ilerleme çubukları, önizleme) ve dolmaya başlayan pazar kartı.
3. **Satış Kiti dashboard'u (yapılmadı):** Planlanan içerik: ürün başlığı, PDF indir ve link paylaş butonları; pazar kartı (site/fiyat/stok tablosu ve "sen buradasın" fiyat aralığı çubuğu); müşteri sesi (övülen 3, şikâyet 3, sık sorular, her maddede kaynak linki ve yorum sayısı); ürün sayfası metni (düzenlenebilir kutular ve Kopyala butonları); görsel ve video (İndir butonları); kaynak izi listesi.

## Açık işler
- Scrape.do'yu 15 linkte test eden script (Node), sonuçları site bazında raporlasın.
- Üç sponsoru birbirine bağlayan minimal test scripti (link → scrape → Wiro JSON → fal görsel işi).
- Next.js iskeleti.
- Satış Kiti dashboard ekranının tasarımı.
