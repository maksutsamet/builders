import Link from "next/link";

export function TopBar({ right }: { right?: React.ReactNode }) {
  return (
    <header className="border-b border-line bg-paper/80 backdrop-blur sticky top-0 z-20">
      <div className="mx-auto max-w-6xl px-5 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid place-items-center size-7 rounded-md bg-ink text-paper font-display text-sm font-bold">B</span>
          <span className="font-display font-semibold">BUilders</span>
          <span className="text-muted text-sm hidden sm:inline">· Sinyalden Satışa</span>
        </Link>
        <div className="flex items-center gap-2">{right}</div>
      </div>
    </header>
  );
}

const SPONSOR_STYLE: Record<string, string> = {
  "Scrape.do": "bg-[#eef6ee] text-[#2b6b34]",
  Wiro: "bg-accent-soft text-accent",
  fal: "bg-warn-soft text-warn",
};

export function SponsorChip({ name }: { name: string }) {
  return <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${SPONSOR_STYLE[name] ?? "bg-line"}`}>{name}</span>;
}
