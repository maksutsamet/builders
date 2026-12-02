"use client";
// Pazar kartı: site/fiyat/stok tablosu + "sen buradasın" fiyat aralığı çubuğu.
import type { KitView, SiteTraffic } from "@/lib/types";
import { domainForOffer } from "@/lib/domains";
import { Section, Skeleton, tl } from "./ui";

const compact = new Intl.NumberFormat("tr-TR", { notation: "compact", maximumFractionDigits: 1 });
const monthLabel = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString("tr-TR", { month: "short" });

/** Aylık trafik (ÖRNEK VERİ): son 3 ay yan yana, sonda son aya göre artış/azalış oku. */
function TrafficCell({ t }: { t: SiteTraffic | null | undefined }) {
  if (!t || t.months.length < 2) return null;
  const ms = t.months.slice(-3);
  const last = ms[ms.length - 1].visits;
  const prev = ms[ms.length - 2].visits;
  const up = last >= prev;
  const pct = prev ? Math.abs(((last - prev) / prev) * 100) : 0;
  return (
    <div className="flex items-center justify-end gap-3 whitespace-nowrap tabular-nums" title={`${t.domain} · örnek veri`}>
      {ms.map((m) => (
        <span key={m.month} className="flex flex-col items-end leading-tight">
          <span className="text-[10px] text-muted">{monthLabel(m.month)}</span>
          <span>{compact.format(m.visits)}</span>
        </span>
      ))}
      <span className={`font-semibold ${up ? "text-green-600" : "text-red-600"}`} title={`Son ay %${pct.toFixed(1)} ${up ? "artış" : "azalış"}`}>
        {up ? "▲" : "▼"} %{pct.toFixed(1)}
      </span>
    </div>
  );
}

const POS_TEXT = { alt: "Aralığın alt ucundasın", orta: "Aralığın ortasındasın", üst: "Aralığın üst ucundasın", tek: "Tek fiyat bulundu", bilinmiyor: "" };

export function MarketCard({ kit }: { kit: KitView }) {
  const m = kit.market;
  const offers = [...kit.offers].sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
  const loading = kit.status === "running" && offers.length < 2;
  const traffic = kit.traffic;

  return (
    <Section title="Pazar kartı" subtitle="Ürün piyasada nerede duruyor? Farklı sitelerdeki fiyat ve stok.">
      {m && m.min != null && m.max != null && (
        <div className="mb-6">
          <div className="flex justify-between text-xs text-muted mb-2">
            <span>En düşük {tl(m.min)}</span>
            <span>Medyan {tl(m.median)}</span>
            <span>En yüksek {tl(m.max)}</span>
          </div>
          <div className="relative h-2.5 rounded-full bg-gradient-to-r from-accent/25 via-line to-warn/30">
            {m.positionPct != null && (
              <div className="absolute -top-1.5" style={{ left: `calc(${m.positionPct}% - 10px)` }}>
                <div className="size-5 rounded-full bg-ink border-4 border-card shadow" />
                {/* Uçlarda ortalanmış etiket kartın dışına taşıyordu: solda sağa, sağda sola açılır */}
                <div
                  className={`absolute top-6 whitespace-nowrap text-xs font-semibold ${
                    m.positionPct <= 15 ? "left-0" : m.positionPct >= 85 ? "right-0" : "left-1/2 -translate-x-1/2"
                  }`}
                >
                  Sen buradasın · {tl(m.inputPrice)}
                </div>
              </div>
            )}
          </div>
          <div className="mt-9 flex flex-wrap items-baseline gap-2">
            {m.position !== "bilinmiyor" && (
              <span className={`font-display font-semibold ${m.position === "üst" ? "text-warn" : "text-accent"}`}>{POS_TEXT[m.position]}</span>
            )}
            {m.comment && <span className="text-sm text-muted">{m.comment}</span>}
          </div>
        </div>
      )}

      {offers.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted border-b border-line">
                <th className="py-2 font-medium">Site / satıcı</th>
                {traffic && (
                  <th className="py-2 font-medium text-right pr-6" title="Örnek (mock) veri: trafik API anahtarı olmadığı için üretildi. Sitenin tamamı, bu ürün değil.">
                    Aylık trafik <span className="text-xs font-normal">(örnek veri)</span>
                  </th>
                )}
                <th className="py-2 font-medium text-right">Fiyat</th>
                <th className="py-2 font-medium pl-6">Stok</th>
                <th className="py-2 font-medium text-right">Kaynak</th>
              </tr>
            </thead>
            <tbody>
              {offers.map((o, i) => (
                <tr key={i} className={`border-b border-line/60 ${o.isInput ? "bg-accent-soft/60 font-medium" : ""}`}>
                  <td className="py-2">
                    {o.site} {o.isInput && <span className="text-xs text-accent ml-1">(senin linkin)</span>}
                    {o.seller && <span className="text-xs text-muted ml-1">{o.seller}</span>}
                  </td>
                  {traffic && (
                    <td className="py-2 text-right pr-6 text-xs">
                      {(() => {
                        const d = domainForOffer(o);
                        return <TrafficCell t={d ? traffic[d] : null} />;
                      })()}
                    </td>
                  )}
                  <td className="py-2 text-right tabular-nums">{tl(o.price)}</td>
                  <td className={`py-2 pl-6 ${o.inStock === false ? "text-warn" : ""}`}>
                    {o.inStock == null ? "—" : o.inStock ? "Var" : "Yok"}
                  </td>
                  <td className="py-2 text-right">
                    <a href={o.url} target="_blank" rel="noreferrer" className="text-accent text-xs hover:underline">
                      sayfa ↗
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        !loading && <p className="text-sm text-muted">Fiyat verisi bulunamadı.</p>
      )}
      {loading && <div className="mt-3"><Skeleton lines={3} /></div>}
    </Section>
  );
}
