"use client";
// Müşteri sesi: övülen 3 özellik, 3 vazgeçme sebebi, sık sorulan sorular.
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
