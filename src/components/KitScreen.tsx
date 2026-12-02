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
import { ProfitCard } from "./kit/ProfitCard";
import { saveRecentKit } from "@/lib/recentKits";

const busy = (s?: string) => ["pending", "queued", "running"].includes(s ?? "done");
// Müzik de GET /api/kit/[id] ile ilerlediği için o bitene kadar sorgu sürer (eski kitlerde audio yok → bitmiş sayılır).
// Sonuç kartları sekmelerde: sayfa uzamasın, satıcı aradığına tek tıkla gitsin.
const TABS = [
  { id: "price", label: "Fiyat" },
  { id: "voice", label: "Müşteri sesi" },
  { id: "copy", label: "Ürün metni" },
  { id: "ads", label: "Reklam" },
  { id: "sources", label: "Kaynaklar" },
] as const;
type TabId = (typeof TABS)[number]["id"];
const isTab = (t?: string): t is TabId => TABS.some((x) => x.id === t);

const finished = (k: KitView) => k.status !== "running" && !busy(k.media.image.status) && !busy(k.media.video.status) && !busy(k.media.audio?.status);

export function KitScreen({ id, initialTab }: { id: string; initialTab?: string }) {
  const [kit, setKit] = useState<KitView | null>(null);
  const [tab, setTabState] = useState<TabId>(isTab(initialTab) ? initialTab : "price");
  const setTab = (t: TabId) => {
    setTabState(t);
    // Sayfayı yeniden yüklemeden URL'i güncelle (paylaşılan link aynı sekmeyi açsın)
    const u = new URL(window.location.href);
    u.searchParams.set("tab", t);
    window.history.replaceState(null, "", u);
  };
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

  // Ana sayfadaki "Son kitlerin" listesi için kitin kısa özetini bu tarayıcıda sakla
  useEffect(() => {
    if (!kit?.product) return;
    saveRecentKit({
      id: kit.id,
      name: kit.product.name,
      platform: kit.product.site,
      price: kit.product.price,
      rating: kit.product.rating ?? null,
      imageUrl: kit.media.originalImageUrl ?? kit.product.imageUrl,
      status: kit.status,
      updatedAt: Date.now(),
    });
  }, [kit?.id, kit?.product, kit?.status, kit?.media.originalImageUrl]);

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
            <Tabs tab={tab === "ads" && !hasAds(kit) ? "price" : tab} onChange={setTab} kit={kit} />
            <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
              {(tab === "price" || (tab === "ads" && !hasAds(kit))) && (
                <div className="space-y-6">
                  <MarketCard kit={kit} />
                  <ProfitCard kit={kit} />
                </div>
              )}
              {tab === "voice" && <VoiceCard kit={kit} />}
              {tab === "copy" && <CopyCard kit={kit} />}
              {tab === "ads" && <AdsCard kit={kit} />}
              {tab === "sources" && <SourcesCard kit={kit} />}
            </div>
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

/** Reklam önerisi yoksa (eski kit ya da adım hata verdi) Reklam sekmesi gösterilmez. */
const hasAds = (k: KitView) => !!k.ads || ["pending", "running"].includes(k.steps.find((s) => s.id === "ads")?.status ?? "");

function Tabs({ tab, onChange, kit }: { tab: TabId; onChange: (t: TabId) => void; kit: KitView }) {
  const tabs = TABS.filter((t) => t.id !== "ads" || hasAds(kit));
  // Sekme yanındaki küçük sayılar: hazır olan veriyi gösterir
  const count: Record<TabId, number | null> = {
    price: kit.offers.length || null,
    voice: kit.reviews.length || null,
    copy: null,
    ads: kit.ads?.items.length || null,
    sources: kit.sources.length || null,
  };
  // Ok tuşlarıyla sekmeler arasında gezinme
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const i = tabs.findIndex((t) => t.id === tab);
    const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length].id;
    onChange(next);
    document.getElementById(`tab-${next}`)?.focus();
  };
  return (
    <div role="tablist" aria-label="Kit bölümleri" onKeyDown={onKey} className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => {
        const active = t.id === tab;
        return (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            role="tab"
            aria-selected={active}
            aria-controls={`panel-${t.id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.id)}
            className={`-mb-px whitespace-nowrap px-4 py-2.5 text-sm font-medium border-b-2 ${active ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {t.label}
            {count[t.id] != null && <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-xs ${active ? "bg-accent-soft text-accent" : "bg-line text-muted"}`}>{count[t.id]}</span>}
          </button>
        );
      })}
    </div>
  );
}
