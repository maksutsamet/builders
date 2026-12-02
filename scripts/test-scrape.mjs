// 15 test ürününü Scrape.do'dan geçirip site bazında rapor verir.
// Ham HTML'ler data/scrape-samples/ altına kaydedilir (teslimde "Scrape.do örnek çıktıları").
//
// Kullanım:  node --env-file=.env.local scripts/test-scrape.mjs [render=true|false] [filtre]
// Örnek:     node --env-file=.env.local scripts/test-scrape.mjs true trendyol
import { mkdir, writeFile } from "node:fs/promises";

const LINKS = [
  ["AirPods Pro 2", "https://www.hepsiburada.com/apple-airpods-pro-2-nesil-magsafe-sarj-kutusu-usb-c-mtjv3tu-a-pm-HBC00004XM0O7"],
  ["Philips Airfryer", "https://www.trendyol.com/philips/premium-airfryer-xxl-rapid-air-teknolojisi-7-2-lt-1-4-kg-fat-removal-teknolojisi-hd9650-90-p-14262809"],
  ["La Roche-Posay", "https://www.trendyol.com/la-roche-posay/anthelios-uvmune-400-invisible-fluid-tum-cilt-tipleri-icin-yuksek-koruma-spf50-yuz-gunes-kremi-50ml-p-5770567"],
  ["LEGO 10698", "https://www.toyzzshop.com/lego-classic-yaratici-yapim-kutusu-10698"],
  ["MX Master 3S", "https://www.amazon.com.tr/Logitech-Performans-Kablosuz-Ergonomik-Bluetooth/dp/B07W5JKHFZ"],
  ["Arzum Minio", "https://www.arzum.com.tr/minio-turk-kahmaksorgul-2peu"],
  ["Royal Canin", "https://www.petlebi.com/kedi-urunleri/royal-canin-sterilised-37-kisirlastirilmis-kedi-mamasi-2kg.html"],
  ["DualSense", "https://www.mediamarkt.com.tr/tr/product/_sony-playstation-5-dualsense-controller-ios-kablolu-ve-kablosuz-oyun-kolu-beyaz-153347180.html"],
  ["Stanley Termos", "https://www.hepsiburada.com/stanley-classic-termos-1-l-yesil-pm-HBC00006Q7YW3"],
  ["Atomik Alışkanlıklar", "https://www.kitapyurdu.com/kitap/atomik-aliskanliklar/540793.html"],
  ["Xiaomi S10T", "https://www.hepsiburada.com/xiaomi-mi-robot-vacuum-s10t-8000pa-akilli-robot-supurge-pm-HBC000034F8D5"],
  ["Domyos Yoga Matı", "https://www.decathlon.com.tr/p/yoga-mati-5-mm-kahverengi/_/R-p-360462"],
  ["Oral-B Pro 3", "https://www.amazon.com.tr/Oral-B-Pro3-3500-Edilebilir-F%C4%B1r%C3%A7as%C4%B1-Hediyeli/dp/B09DGPF71X"],
  ["Tefal Tava", "https://www.trendyol.com/tefal/c38506-titanyum-2x-xl-force-tava-28-cm-p-102321755"],
  ["JBL Flip 6", "https://www.vatanbilgisayar.com/jbl-flip6-bluetooth-hoparlor-siyah.html"],
];

const token = process.env.SCRAPEDO_TOKEN;
if (!token) {
  console.error("SCRAPEDO_TOKEN yok. .env.local'e ekleyip --env-file=.env.local ile çalıştır.");
  process.exit(1);
}
const render = (process.argv[2] ?? "true") === "true";
const filter = process.argv[3]?.toLowerCase();
const outDir = new URL(`../data/scrape-samples/${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}/`, import.meta.url);
await mkdir(outDir, { recursive: true });

async function run([name, url]) {
  const p = new URLSearchParams({ token, url, geoCode: "tr", super: "true", timeout: "60000" });
  if (render) p.set("render", "true");
  const t0 = Date.now();
  try {
    const res = await fetch(`https://api.scrape.do/?${p}`, { signal: AbortSignal.timeout(90_000) });
    const html = await res.text();
    const ms = Date.now() - t0;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    await writeFile(new URL(`${slug}.html`, outDir), html);
    return {
      ürün: name,
      site: new URL(url).hostname.replace("www.", ""),
      http: res.status,
      sn: (ms / 1000).toFixed(1),
      kb: Math.round(html.length / 1024),
      jsonLd: /application\/ld\+json[^>]*>[^<]*"(Product|Book)"/.test(html) ? "✓" : "-",
      fiyat: /(price|fiyat)/i.test(html) && /\d[\d.]*,\d{2}\s*(TL|₺)|"price"\s*:\s*"?\d/.test(html) ? "✓" : "-",
      ogImage: /og:image/.test(html) ? "✓" : "-",
      yorum: /(yorum|değerlendirme|review)/i.test(html) ? "✓" : "-",
    };
  } catch (e) {
    return { ürün: name, site: new URL(url).hostname, http: "ERR", sn: ((Date.now() - t0) / 1000).toFixed(1), kb: 0, hata: e.message };
  }
}

// 5'erli paralel
const targets = LINKS.filter(([n, u]) => !filter || n.toLowerCase().includes(filter) || u.includes(filter));
const results = [];
for (let i = 0; i < targets.length; i += 5) results.push(...(await Promise.all(targets.slice(i, i + 5).map(run))));
console.log(`render=${render}`);
console.table(results);
await writeFile(new URL("report.json", outDir), JSON.stringify(results, null, 2));
console.log("Kaydedildi:", outDir.pathname);
