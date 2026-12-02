"use client";
// Kit bölümlerinin ortak parçaları.
import { useState } from "react";
import type { KitView } from "@/lib/types";

export const tl = (n: number | null | undefined) =>
  n == null ? "—" : n.toLocaleString("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + " TL";

export const secs = (from?: number, to?: number) => (from ? `${(((to ?? Date.now()) - from) / 1000).toFixed(0)} sn` : "");

export function Section({ title, subtitle, children, right }: { title: string; subtitle?: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-card border border-line p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          {subtitle && <p className="text-sm text-muted mt-0.5">{subtitle}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="skeleton h-5 rounded" style={{ width: `${90 - i * 12}%` }} />
      ))}
    </div>
  );
}

export function CopyButton({ text, label = "Kopyala" }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard.writeText(text);
        setOk(true);
        setTimeout(() => setOk(false), 1_200);
      }}
      className="shrink-0 rounded-md border border-line px-2.5 py-1 text-xs font-medium hover:bg-paper"
    >
      {ok ? "Kopyalandı ✓" : label}
    </button>
  );
}

/** Kaynak izi: içgörünün geldiği sayfaların küçük linkleri. */
export function SourceLinks({ kit, ids }: { kit: KitView; ids: string[] }) {
  const sources = ids.map((id) => kit.sources.find((s) => s.id === id)).filter(Boolean);
  if (!sources.length) return null;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {sources.map((s) => (
        <a key={s!.id} href={s!.url} target="_blank" rel="noreferrer" title={s!.label} className="text-[11px] text-accent hover:underline">
          [{s!.id} · {s!.label.split(" ")[0]}]
        </a>
      ))}
    </span>
  );
}
