"use client";
// Kâr hesaplayıcı: maliyet, komisyon ve kargoya göre net kâr ve marj. Hesap tamamen tarayıcıda.
// Mevcut fiyatın yanında, stoklu rakiplerden hesaplanan rekabetçi aralığın iki ucu da gösterilir.
import { useState } from "react";
import type { KitView, Offer } from "@/lib/types";
import { Section, tl } from "./ui";

// Ortalama pazaryeri komisyonu ve kargo için başlangıç değerleri; satıcı değiştirebilir.
const DEFAULT_FEE = 16;
const DEFAULT_SHIP = 90;

const round50 = (n: number) => Math.round(n / 50) * 50;
function quantile(sorted: number[], q: number) {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/** Rekabetçi aralık: stoklu rakip fiyatlarının alt çeyreği ile medyanı (50 TL'ye yuvarlı). 4'ten az teklifte yok. */
function competitiveRange(offers: Offer[]) {
  const prices = offers
    .filter((o) => !o.isInput && o.inStock !== false && typeof o.price === "number" && o.price > 0)
    .map((o) => o.price as number)
    .sort((a, b) => a - b);
  if (prices.length < 4) return null;
  const low = round50(quantile(prices, 0.25));
  return { low, high: Math.max(low, round50(quantile(prices, 0.5))) };
}

const num = (s: string) => Number(s.replace(",", ".")) || 0;
const pct = (n: number) => "%" + Math.abs(n).toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function ProfitCard({ kit }: { kit: KitView }) {
  const [cost, setCost] = useState("");
  const [fee, setFee] = useState(String(DEFAULT_FEE));
  const [ship, setShip] = useState(String(DEFAULT_SHIP));

  const price = kit.product?.price ?? null;
  const range = competitiveRange(kit.offers);
  const c = num(cost);
  const f = num(fee);
  const s = num(ship);
  const scen = (label: string, p: number, rec: boolean) => {
    const profit = p - (p * f) / 100 - s - c;
    return { label, p, rec, profit, margin: p ? (profit / p) * 100 : 0 };
  };
  const rows = [
    ...(price != null ? [scen("Mevcut fiyatın", price, false)] : []),
    ...(range ? [scen("Rekabetçi aralık üst ucu", range.high, true), scen("Rekabetçi aralık alt ucu", range.low, true)] : []),
  ];

  const input = "w-full rounded-lg border border-line bg-card px-3 py-2 text-sm tabular-nums outline-none focus:border-accent";

  return (
    <Section title="Kâr hesaplayıcı" subtitle="Maliyetini gir, bu fiyatta ne kadar kazandığını gör. Rakamlar sadece bu tarayıcıda kalır.">
      <div className="grid sm:grid-cols-3 gap-3">
        <label className="text-sm font-medium">
          Ürün maliyeti (TL)
          <input type="number" inputMode="decimal" min={0} placeholder="ör. 6000" value={cost} onChange={(e) => setCost(e.target.value)} className={`${input} mt-1`} />
        </label>
        <label className="text-sm font-medium">
          Komisyon (%)
          <input type="number" inputMode="decimal" min={0} value={fee} onChange={(e) => setFee(e.target.value)} className={`${input} mt-1`} />
        </label>
        <label className="text-sm font-medium">
          Kargo (TL)
          <input type="number" inputMode="decimal" min={0} value={ship} onChange={(e) => setShip(e.target.value)} className={`${input} mt-1`} />
        </label>
      </div>

      <div className="mt-4" aria-live="polite">
        {!cost ? (
          <p className="text-sm text-muted">Net kârı ve marjı görmek için ürün maliyetini gir.</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted">Fiyat bilgisi olmadığı için hesaplanamadı.</p>
        ) : (
          <div className="grid sm:grid-cols-3 gap-3">
            {rows.map((r) => (
              <div key={r.label} className={`rounded-xl p-4 ${r.rec ? "bg-accent-soft" : "bg-paper"}`}>
                <p className={`text-xs ${r.rec ? "text-accent font-medium" : "text-muted"}`}>{r.label}</p>
                <p className="font-medium tabular-nums">{tl(r.p)}</p>
                <p className={`mt-2 font-display text-xl font-semibold tabular-nums ${r.profit < 0 ? "text-warn" : ""}`}>
                  {r.profit >= 0 ? "+" : "−"}
                  {tl(Math.round(Math.abs(r.profit)))}
                </p>
                <p className={`text-xs tabular-nums ${r.profit < 0 ? "text-warn" : "text-muted"}`}>
                  Marj {r.margin < 0 ? "−" : ""}
                  {pct(r.margin)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
      <p className="mt-3 text-xs text-muted">
        Net kâr = fiyat − komisyon − kargo − maliyet. KDV ve hizmet bedeli dahil değil.
        {!range && " Rekabetçi aralık için en az 4 stoklu rakip teklifi gerekiyor."}
      </p>
    </Section>
  );
}
