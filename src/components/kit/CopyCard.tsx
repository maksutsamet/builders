"use client";
// Ürün sayfası metni: düzenlenebilir kutular + Kopyala. AI taslak yazar, satıcı karar verir.
import { useState } from "react";
import type { KitView } from "@/lib/types";
import { CopyButton, Section, Skeleton } from "./ui";

function Field({ label, initial, rows = 2, hint }: { label: string; initial: string; rows?: number; hint?: string }) {
  // Metin bir kez gelir; satıcının düzenlemesi yerel state'te kalır
  const [v, setV] = useState(initial);
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-sm font-semibold">
          {label} {hint && <span className="text-xs text-muted font-normal">· {hint}</span>}
        </label>
        <CopyButton text={v} />
      </div>
      <textarea
        value={v}
        onChange={(e) => setV(e.target.value)}
        rows={rows}
        className="w-full rounded-lg border border-line bg-paper/60 px-3 py-2 text-[15px] outline-none focus:border-accent resize-y"
      />
    </div>
  );
}

export function CopyCard({ kit }: { kit: KitView }) {
  const c = kit.copy;
  const loading = kit.status === "running" && !c;
  return (
    <Section title="Ürün sayfası metni" subtitle="Müşteri sesine göre yazıldı. Düzenle, kopyala, pazaryeri listelemene yapıştır.">
      {loading && <Skeleton lines={5} />}
      {c && (
        <div className="space-y-5">
          <Field label="Başlık" initial={c.title} rows={2} hint={`${c.title.length} karakter`} />
          <Field label="Kısa açıklama" initial={c.shortDescription} rows={4} />
          <Field label="Öne çıkan maddeler" initial={c.bullets.map((b) => `• ${b}`).join("\n")} rows={Math.max(4, c.bullets.length + 1)} />
          {c.objections.length > 0 && (
            <Field
              label="Vazgeçme sebeplerine cevaplar"
              hint="açıklamaya ya da soru-cevaba ekle"
              initial={c.objections.map((o) => `${o.complaint}\n→ ${o.answer}`).join("\n\n")}
              rows={Math.max(5, c.objections.length * 3)}
            />
          )}
          {c.faq.length > 0 && (
            <Field label="Sık sorulan sorular" initial={c.faq.map((f) => `S: ${f.question}\nC: ${f.answer}`).join("\n\n")} rows={Math.max(5, c.faq.length * 3)} />
          )}
        </div>
      )}
    </Section>
  );
}
