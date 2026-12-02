"use client";
// Link input'u: POST /api/kit → /kit/[id] sayfasına yönlendirir.
import { useRouter } from "next/navigation";
import { useState } from "react";

const EXAMPLES = [
  ["JBL Flip 6 · Vatan", "https://www.vatanbilgisayar.com/jbl-flip6-bluetooth-hoparlor-siyah.html"],
  ["Airfryer · Trendyol", "https://www.trendyol.com/philips/premium-airfryer-xxl-rapid-air-teknolojisi-7-2-lt-1-4-kg-fat-removal-teknolojisi-hd9650-90-p-14262809"],
  ["Stanley Termos · Hepsiburada", "https://www.hepsiburada.com/stanley-classic-termos-1-l-yesil-pm-HBC00006Q7YW3"],
];

export function KitForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/kit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Bir şeyler ters gitti");
      router.push(`/kit/${data.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="flex flex-col sm:flex-row gap-2 rounded-2xl bg-card border border-line p-2 shadow-sm focus-within:border-accent">
        <input
          type="url"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.trendyol.com/... ürün linki"
          className="flex-1 bg-transparent px-3 py-3 outline-none text-base"
        />
        <button
          disabled={busy}
          className="rounded-xl bg-accent text-white font-medium px-6 py-3 hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
        >
          {busy ? "Başlatılıyor…" : "Kiti oluştur"}
        </button>
      </div>
      {error && <p className="mt-3 text-sm text-warn">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
        <span>Örnek:</span>
        {EXAMPLES.map(([label, href]) => (
          <button type="button" key={href} onClick={() => setUrl(href)} className="rounded-full border border-line px-2.5 py-1 hover:bg-card">
            {label}
          </button>
        ))}
        <span className="ml-auto">Kullanım limiti: IP başına günde 5 kit</span>
      </div>
    </form>
  );
}
