"use client";
// Algılanan ürün kartı.
import type { KitView } from "@/lib/types";
import { secs, tl } from "./ui";

export function ProductHeader({ kit, now }: { kit: KitView; now: number }) {
  const p = kit.product;
  return (
    <section className="rounded-2xl bg-card border border-line p-5 flex gap-5 items-center">
      <div className="size-24 shrink-0 rounded-xl bg-paper overflow-hidden grid place-items-center">
        {p?.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.imageUrl} alt={p.name} className="w-full h-full object-contain" />
        ) : (
          <div className="skeleton w-full h-full" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted truncate">
          {p?.site ?? new URL(kit.inputUrl).hostname} ·{" "}
          <a href={kit.inputUrl} target="_blank" rel="noreferrer" className="hover:underline">
            {kit.inputUrl}
          </a>
        </p>
        {p ? (
          <h1 className="font-display text-xl sm:text-2xl font-semibold mt-1 line-clamp-2">{p.name}</h1>
        ) : (
          <div className="skeleton h-7 w-2/3 rounded mt-2" />
        )}
        {p && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm">
            <span className="font-semibold">{tl(p.price)}</span>
            <span className={p.inStock === false ? "text-warn" : "text-muted"}>
              {p.inStock == null ? "Stok bilinmiyor" : p.inStock ? "Stokta" : "Stokta yok"}
            </span>
            {p.rating != null && (
              <span className="text-muted">
                ★ {p.rating} {p.reviewCount ? `(${p.reviewCount} değerlendirme)` : ""}
              </span>
            )}
          </div>
        )}
      </div>
      <div className="hidden sm:block text-right text-xs text-muted">
        {kit.status === "running" ? (
          <span className="text-warn font-medium">● Çalışıyor · {secs(kit.createdAt, now)}</span>
        ) : kit.status === "done" ? (
          <span className="text-accent font-medium">✓ Kit hazır · {secs(kit.createdAt, kit.updatedAt)}</span>
        ) : (
          <span className="text-warn">Durdu</span>
        )}
      </div>
    </section>
  );
}
