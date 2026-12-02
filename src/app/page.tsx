// Başlangıç ekranı: link input'u + üç soruyu anlatan kartlar.
import { TopBar } from "@/components/Brand";
import { KitForm } from "@/components/KitForm";
import { RecentKits } from "@/components/RecentKits";

const CARDS = [
  {
    tag: "Pazar",
    q: "Ürünün piyasada nerede duruyor?",
    a: "Farklı sitelerdeki fiyat ve stok, fiyat aralığı ve senin bu aralıktaki yerin.",
  },
  {
    tag: "Müşteri",
    q: "Müşteri neyi önemsiyor, neden vazgeçiyor?",
    a: "En çok övülen 3 özellik, 3 vazgeçme sebebi ve en çok sorulan sorular. Hepsi kaynak linkiyle.",
  },
  {
    tag: "İçerik",
    q: "Sayfan nasıl daha çok satar?",
    a: "Müşteri sesine göre yazılmış başlık ve açıklama, ürünün gerçek fotoğrafından sahne görseli ve video.",
  },
];

export default function Home() {
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-6xl w-full px-5 pt-16 pb-24">
        <p className="text-sm text-muted mb-4">Pazaryerinde satış yapan KOBİ&apos;ler için</p>
        <h1 className="font-display text-4xl sm:text-6xl font-bold max-w-3xl leading-[1.05]">
          Ürün linkini yapıştır, <span className="text-accent">satışa hazır kiti</span> al.
        </h1>
        <p className="mt-5 text-lg text-muted max-w-2xl">
          Aynı ürünü onlarca satıcı aynı stüdyo fotoğrafı ve aynı üretici metniyle satıyor. Ajanımız webdeki fiyat, stok ve müşteri
          yorumlarını canlı toplar, sayfanı rakiplerinden farklılaştıracak içeriği üretir.
        </p>

        <div className="mt-10 max-w-3xl">
          <KitForm />
        </div>

        <RecentKits />

        <div className="mt-16 grid sm:grid-cols-3 gap-4">
          {CARDS.map((c, i) => (
            <div key={c.tag} className="rounded-2xl bg-card border border-line p-5">
              <div className="flex items-center gap-2 text-xs font-medium text-muted">
                <span className="grid place-items-center size-5 rounded-full bg-ink text-paper">{i + 1}</span>
                {c.tag}
              </div>
              <h3 className="font-display text-lg font-semibold mt-3">{c.q}</h3>
              <p className="text-sm text-muted mt-2">{c.a}</p>
            </div>
          ))}
        </div>

        <p className="mt-10 text-xs text-muted">
          Veri istek anında Scrape.do ile toplanır, Wiro ile analiz edilir, görsel ve video fal ile üretilir. Yorumcu adı ya da profil
          bilgisi toplanmaz.
        </p>
      </main>
    </>
  );
}
