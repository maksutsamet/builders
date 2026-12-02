"use client";
// Müşteri sesi: puan dağılımı, övülen 3 özellik, 3 vazgeçme sebebi, sık sorulan sorular.
import type { Insight, KitView } from "@/lib/types";
import { Section, Skeleton, SourceLinks } from "./ui";

export function VoiceCard({ kit }: { kit: KitView }) {
  const v = kit.voice;
  const loading = kit.status === "running" && !v;
  return (
    <Section
      title="Müşteri sesi"
      subtitle={`Müşteri neyi önemsiyor, neden vazgeçiyor? ${kit.reviews.length} yorum ve ${kit.qa.length} sorudan.`}
    >
      <RatingBars kit={kit} />
      {loading && <Skeleton lines={4} />}
      {!loading && !v && <p className="text-sm text-muted">Analiz için yeterli yorum bulunamadı.</p>}
      {v && (
        <>
          {v.summary && <p className="mb-5 text-[15px]">{v.summary}</p>}
          <div className="grid md:grid-cols-2 gap-4">
            <InsightList title="En çok övülen" items={v.praised} kit={kit} tone="good" />
            <InsightList title="Vazgeçme sebepleri" items={v.complaints} kit={kit} tone="bad" />
          </div>
          {v.questions.length > 0 && (
            <div className="mt-6">
              <h3 className="font-semibold mb-2">Satın almadan önce en çok sorulanlar</h3>
              <ul className="divide-y divide-line">
                {v.questions.map((q, i) => (
                  <li key={i} className="py-2.5">
                    <p className="font-medium">
                      {q.question} <span className="text-xs text-muted font-normal">· {q.mentions} kez</span>
                    </p>
                    <p className="text-sm text-muted mt-0.5">
                      {q.answer} <SourceLinks kit={kit} ids={q.sourceIds} />
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </Section>
  );
}

function InsightList({ title, items, kit, tone }: { title: string; items: Insight[]; kit: KitView; tone: "good" | "bad" }) {
  const accent = tone === "good" ? "text-accent bg-accent-soft" : "text-warn bg-warn-soft";
  return (
    <div className="rounded-xl border border-line p-4">
      <h3 className={`inline-block text-xs font-semibold px-2 py-0.5 rounded ${accent}`}>{title}</h3>
      <ol className="mt-3 space-y-3">
        {items.map((it, i) => (
          <li key={i}>
            <p className="font-medium">
              {i + 1}. {it.title} <span className="text-xs text-muted font-normal">· ~{it.mentions} yorum</span>
            </p>
            <p className="text-sm text-muted">{it.detail}</p>
            {it.quote && <p className="text-sm italic mt-0.5">“{it.quote}”</p>}
            <SourceLinks kit={kit} ids={it.sourceIds} />
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * Toplanan yorumların yıldız dağılımı (5★ → 1★). Sadece puanı okunabilen yorumlar sayılır;
 * 3'ten az puanlı yorum varsa gösterilmez. Sayfadaki genel ortalama tüm değerlendirmelerden gelir,
 * bu dağılım ise sadece toplanan örnekten: ikisi farklı olabilir, bu yüzden altta ayrıca yazılır.
 */
function RatingBars({ kit }: { kit: KitView }) {
  const rated = kit.reviews.map((r) => r.rating).filter((r): r is number => typeof r === "number" && r >= 1 && r <= 5);
  if (rated.length < 3) return null;
  const rows = [5, 4, 3, 2, 1].map((star) => {
    const n = rated.filter((r) => Math.round(r) === star).length;
    return { star, n, pct: (n / rated.length) * 100 };
  });
  const avg = rated.reduce((a, b) => a + b, 0) / rated.length;
  const p = kit.product;
  return (
    <div className="mb-6 grid sm:grid-cols-[160px_1fr] gap-4 sm:gap-6 items-center">
      <div>
        <p className="font-display text-4xl font-semibold tabular-nums">{avg.toLocaleString("tr-TR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}</p>
        <p className="text-xs text-muted mt-1">Toplanan {rated.length} puanlı yorumun ortalaması</p>
        {p?.rating != null && (
          <p className="text-xs text-muted mt-0.5">
            Sayfadaki genel puan: {p.rating.toLocaleString("tr-TR")}
            {p.reviewCount != null && ` (${p.reviewCount.toLocaleString("tr-TR")} değerlendirme)`}
          </p>
        )}
      </div>
      <ul className="space-y-1.5" aria-label="Puan dağılımı">
        {rows.map((r) => (
          <li key={r.star} className="flex items-center gap-3 text-sm">
            <span className="w-8 tabular-nums">{r.star} ★</span>
            <div className="flex-1 h-2.5 rounded-full bg-line overflow-hidden" role="img" aria-label={`${r.star} yıldız: ${r.n} yorum`}>
              <div className={`h-full rounded-full ${r.star >= 4 ? "bg-accent" : "bg-warn"}`} style={{ width: `${r.pct}%` }} />
            </div>
            <span className="w-16 text-right text-xs text-muted tabular-nums">
              %{Math.round(r.pct)} · {r.n}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
