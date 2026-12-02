# Reklam Önerileri Özelliği — Claude Code Talimatı

## Ne yapıyoruz
Mevcut platforma küçük bir **"Reklam Önerileri"** bölümü ekliyoruz. Platform zaten ürün bilgisini, rakip fiyatlarını ve yorum analizini üretiyor. Bu bölüm o verilerden **tek bir LLM çağrısıyla** kısa reklam tavsiyeleri üretecek.

**Önemli:** Bölümler sabit değil, **ürüne göre değişir.** LLM sadece o ürün için anlamlı olan önerileri döndürür. Örneğin güneş kremi için ayrı bir "segment" bölümü anlamsızsa o bölüm hiç gelmez. Sabit bir şablonu doldurmaya zorlanmaz.

## Claude Code için adımlar
1. **Önce repoyu incele.** Analiz sonucunun nerede üretildiğini ve sonuç sayfasının hangi bileşen olduğunu bul. Mevcut LLM çağrısı yapan kod varsa aynı client'ı ve yapıyı kullan. Yeni kütüphane ekleme.
2. Analiz bittikten sonra çalışan bir `generateAdRecommendations(analysis)` fonksiyonu ekle:
   - Girdi: ürün (ad, kategori, fiyat), rakip fiyat özeti, yorum analizindeki şikayet, beğeni ve istek temaları (her tema için en fazla 2 örnek yorum).
   - Aşağıdaki prompt ile tek bir LLM çağrısı yap, JSON döndürmesini iste.
   - Sonucu şemaya göre doğrula; hatalıysa 1 kez yeniden dene, yine olmazsa bölümü gizle.
   - Sonucu mevcut analiz kaydına kaydet (yeni tablo gerekmiyorsa ekleme).
3. Sonuç sayfasına **"Reklam Önerileri"** kartlarını ekle. Kartlar gelen listeye göre dinamik çizilir: başlık, öneri, kısa gerekçe ve opsiyonel kanıt (yorum alıntısı).
4. Mevcut kodu bozma; bu bölüm hata verirse sayfanın geri kalanı çalışmaya devam etmeli.

## Prompt

**System:**
```
Sen Türkiye'de KOBİ'lere çalışan deneyimli bir dijital reklam danışmanısın.
Verilen ürün, rakip fiyatları ve müşteri yorumu analizine bakarak bu ürün için KISA ve
UYGULANABİLİR reklam tavsiyeleri ver.

Kurallar:
- Sadece BU ÜRÜN için anlamlı olan önerileri ver. Sabit bir şablonu doldurma.
  Örneğin ürünün kitlesi zaten çok genişse ayrı segmentlere bölme; anlamsız bir bölümü hiç yazma.
- Önerebileceğin öneri tipleri: kitle, segment, reklam_turu (platform + format),
  mesaj, konum, zamanlama. Hangilerinin gerekli olduğuna sen karar ver (en az 3, en fazla 6 öneri).
- Her öneri somut olsun ("Instagram Reels'te 15 sn kullanım videosu" gibi), genel laf olmasın.
- Gerekçeyi yorum analizine veya rakip fiyatlarına dayandır; mümkünse ilgili yorum ID'sini ver.
- Sayı uydurma (bütçe, dönüşüm oranı vb. yazma).
- Reklam önerilerinde rakip marka adı kullanma.
- Sade Türkçe kullan. Sadece JSON döndür.

Şema:
{
  "ozet": "tek cümle: bu ürünün reklamında ana fikir",
  "oneriler": [
    {
      "tip": "kitle|segment|reklam_turu|mesaj|konum|zamanlama",
      "baslik": "kısa başlık",
      "oneri": "1-2 cümle, somut",
      "neden": "1 cümle gerekçe",
      "kanit_yorum_idleri": []
    }
  ]
}
```

**User (kod doldurur):**
```
<urun>{ad, kategori, fiyat}</urun>
<rakip_fiyatlari>{min, max, ortalama, kobi_fiyat_konumu: "ucuz|orta|pahalı"}</rakip_fiyatlari>
<yorum_analizi>{sikayet_temalari, begeni_temalari, istek_temalari — ID'li örnek yorumlarla}</yorum_analizi>
```

## Kabul kriterleri
- [ ] Farklı kategorilerde (ör. güneş kremi, mont, kahve makinesi) farklı öneri tipleri ve sayıları geliyor
- [ ] Çıktı şemaya uyuyor; hatalı çıktıda sayfa bozulmuyor
- [ ] Kartlar mevcut tasarım diline uygun
