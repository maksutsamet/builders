"use client";
// Ana sayfa: bu tarayıcıda daha önce oluşturulan kitler.
import Link from "next/link";
import { removeRecentKit, useRecentKits } from "@/lib/recentKits";
import { tl } from "./kit/ui";

const STATUS = {
  done: { label: "Kit hazır", cls: "text-accent" },
  running: { label: "Hazırlanıyor", cls: "text-muted" },
  error: { label: "Durdu", cls: "text-warn" },
};

export function RecentKits() {
  const kits = useRecentKits();
  if (!kits.length) return null;
  return (
    <section className="mt-12">
      <h2 className="font-display text-xl font-semibold">Son kitlerin</h2>
      <p className="text-sm text-muted mt-0.5">Bu tarayıcıda oluşturduğun kitler.</p>
      <ul className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {kits.map((k) => {
          const st = STATUS[k.status] ?? STATUS.done;
          return (
            <li key={k.id} className="group relative rounded-2xl bg-card border border-line p-4 flex gap-3 hover:border-accent">
              {k.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={k.imageUrl} alt="" className="size-14 shrink-0 rounded-lg object-contain bg-paper" />
              ) : (
                <div className="size-14 shrink-0 rounded-lg bg-paper" />
              )}
              <div className="min-w-0 flex-1">
                <Link href={`/kit/${k.id}`} className="font-medium line-clamp-2 after:absolute after:inset-0" title={k.name}>
                  {k.name}
                </Link>
                <p className="text-xs text-muted mt-1">
                  {k.platform} · {tl(k.price)}
                  {k.rating != null && ` · ★ ${k.rating.toFixed(1)}`}
                </p>
                <p className="text-xs mt-1">
                  <span className={st.cls}>{st.label}</span>
                  <span className="text-muted"> · {new Date(k.updatedAt).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => removeRecentKit(k.id)}
                aria-label={`${k.name} listeden kaldır`}
                title="Listeden kaldır"
                className="relative z-10 self-start text-muted hover:text-warn text-lg leading-none px-1 opacity-60 group-hover:opacity-100"
              >
                ×
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
