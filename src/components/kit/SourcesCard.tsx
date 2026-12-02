"use client";
// Kaynak izi: her içgörünün geldiği sayfa, istek anında çekildiği saatle.
import type { KitView } from "@/lib/types";
import { Section } from "./ui";

const KIND = { product: "Ürün sayfası", reviews: "Yorumlar", market: "Fiyat karşılaştırma", search: "Arama", traffic: "Trafik (SimilarWeb)" };

export function SourcesCard({ kit }: { kit: KitView }) {
  if (!kit.sources.length) return null;
  return (
    <Section title="Kaynak izi" subtitle="Bu kitteki her bilgi aşağıdaki sayfalardan, istek anında Scrape.do ile çekildi.">
      <ul className="divide-y divide-line text-sm">
        {kit.sources.map((s) => (
          <li key={s.id} className="py-2 flex gap-3 items-baseline">
            <span className="font-mono text-xs text-muted w-7">{s.id}</span>
            <span className="w-36 shrink-0 text-muted">{KIND[s.kind]}</span>
            <a href={s.url} target="_blank" rel="noreferrer" className="text-accent hover:underline truncate">
              {s.url}
            </a>
            <span className="ml-auto text-xs text-muted tabular-nums">{new Date(s.fetchedAt).toLocaleTimeString("tr-TR")}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
