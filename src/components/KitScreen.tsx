"use client";
// Kit sayfasının istemci tarafı: GET /api/kit/[id]'yi 2 sn'de bir sorgular.
// Sorgu aynı zamanda fal işlerini ilerletir (görsel → video).
import { useEffect, useState } from "react";
import { TopBar } from "./Brand";
import type { KitView } from "@/lib/types";
import { StepsPanel, MediaPanel } from "./kit/Progress";
import { ProductHeader } from "./kit/ProductHeader";
import { MarketCard } from "./kit/MarketCard";
import { VoiceCard } from "./kit/VoiceCard";
import { CopyCard } from "./kit/CopyCard";
import { AdsCard } from "./kit/AdsCard";
import { SourcesCard } from "./kit/SourcesCard";

const busy = (s?: string) => ["pending", "queued", "running"].includes(s ?? "done");
// Müzik de GET /api/kit/[id] ile ilerlediği için o bitene kadar sorgu sürer (eski kitlerde audio yok → bitmiş sayılır).
const finished = (k: KitView) => k.status !== "running" && !busy(k.media.image.status) && !busy(k.media.video.status) && !busy(k.media.audio?.status);

export function KitScreen({ id }: { id: string }) {
  const [kit, setKit] = useState<KitView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const res = await fetch(`/api/kit/${id}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Kit yüklenemedi");
        if (stop) return;
        setKit(data);
        setError(null);
        if (finished(data)) return;
      } catch (e) {
        if (!stop) setError((e as Error).message);
      }
      if (!stop) timer = setTimeout(tick, 2_000);
    };
    tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [id]);

  // Süre sayaçları için saniyede bir yeniden çiz
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(t);
  }, []);

  const done = kit ? finished(kit) : false;

  return (
    <>
      <TopBar
        right={
          kit && (
            <>
              <ShareButton />
              <a
                href={`/api/kit/${id}/pdf`}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${kit.status === "done" ? "bg-ink text-paper" : "bg-line text-muted pointer-events-none"}`}
              >
                PDF indir
              </a>
            </>
          )
        }
      />
      <main className="mx-auto max-w-6xl w-full px-5 py-8 space-y-6">
        {error && !kit && <p className="text-warn">{error}</p>}
        {!kit && !error && <div className="skeleton h-40 rounded-2xl" />}
        {kit && (
          <>
            <ProductHeader kit={kit} now={now} />
            {kit.status === "error" && (
              <div className="rounded-xl border border-warn/40 bg-warn-soft text-warn px-4 py-3 text-sm">
                Ajan durdu: {kit.error}. Farklı bir link deneyebilirsin.
              </div>
            )}
            {!done && (
              <div className="grid lg:grid-cols-[1fr_420px] gap-6">
                <StepsPanel kit={kit} now={now} />
                <MediaPanel kit={kit} now={now} />
              </div>
            )}
            {done && <MediaPanel kit={kit} now={now} final />}
            <MarketCard kit={kit} />
            <VoiceCard kit={kit} />
            <CopyCard kit={kit} />
            <AdsCard kit={kit} />
            <SourcesCard kit={kit} />
          </>
        )}
      </main>
    </>
  );
}

function ShareButton() {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="rounded-lg px-3 py-1.5 text-sm border border-line bg-card"
    >
      {copied ? "Kopyalandı" : "Linki paylaş"}
    </button>
  );
}
