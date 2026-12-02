"use client";
// Reklam önerileri: ürüne göre değişen 3–6 kart (sabit şablon yok).
// Her kart: tip, başlık, öneri, gerekçe ve varsa kanıt yorum (toplanan yorumun kendisi).
// Adım hata verirse ya da eski bir kitse bölüm hiç çizilmez.
import type { KitView } from "@/lib/types";
import { AD_TYPE_LABEL } from "@/lib/constants";
import { CopyButton, Section, Skeleton, SourceLinks } from "./ui";

export function AdsCard({ kit }: { kit: KitView }) {
  const step = kit.steps.find((s) => s.id === "ads");
  const a = kit.ads;
  const loading = kit.status === "running" && !a && (step?.status === "pending" || step?.status === "running");
  if (!a && !loading) return null;

  return (
    <Section title="Reklam önerileri" subtitle="Bu ürün için anlamlı olanlar; yorumlara ve fiyat konumuna dayanır. Bütçe ve kanal kararı senin.">
      {loading && <Skeleton lines={4} />}
      {a && (
        <>
          <p className="mb-5 text-[15px]">{a.summary}</p>
          <div className="grid md:grid-cols-2 gap-4">
            {a.items.map((it, i) => (
              <article key={i} className="rounded-xl border border-line p-4 flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <span className="inline-block text-xs font-semibold px-2 py-0.5 rounded text-accent bg-accent-soft">{AD_TYPE_LABEL[it.type]}</span>
                  <CopyButton text={`${it.title}\n${it.recommendation}\nNeden: ${it.reason}`} />
                </div>
                <h3 className="font-semibold mt-2">{it.title}</h3>
                <p className="text-[15px] mt-1">{it.recommendation}</p>
                <p className="text-sm text-muted mt-2">
                  <span className="font-medium text-ink">Neden: </span>
                  {it.reason}
                </p>
                {it.evidence.length > 0 && (
                  <ul className="mt-3 pt-3 border-t border-line space-y-1.5">
                    {it.evidence.map((e) => (
                      <li key={e.id} className="text-sm">
                        <span className="italic">“{e.text}”</span>{" "}
                        <span className="text-xs text-muted">{e.rating ? `${e.rating}★ ` : ""}</span>
                        <SourceLinks kit={kit} ids={[e.sourceId]} />
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </Section>
  );
}
