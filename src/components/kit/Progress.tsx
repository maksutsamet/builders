"use client";
// "Ajan çalışıyor" ekranı: solda adım listesi (sponsor + süre),
// sağda koyu "Görsel ve video" paneli (fal ilerleme çubukları, önizleme).
import type { KitView, MediaJob } from "@/lib/types";
import { AUDIO_EXPECTED_MS, IMAGE_EXPECTED_MS, VIDEO_EXPECTED_MS } from "@/lib/constants";
import { SponsorChip } from "../Brand";
import { secs } from "./ui";

export function StepsPanel({ kit, now }: { kit: KitView; now: number }) {
  return (
    <section className="rounded-2xl bg-card border border-line p-5">
      <h2 className="font-display text-lg font-semibold mb-4">Ajan çalışıyor</h2>
      <ol className="space-y-3">
        {kit.steps.map((s, i) => (
          <li key={s.id} className="flex items-start gap-3">
            <StatusDot status={s.status} n={i + 1} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`font-medium ${s.status === "pending" ? "text-muted" : ""}`}>{s.label}</span>
                {s.sponsors.map((sp) => (
                  <SponsorChip key={sp} name={sp} />
                ))}
              </div>
              {s.note && <p className={`text-sm mt-0.5 truncate ${s.status === "error" ? "text-warn" : "text-muted"}`}>{s.note}</p>}
            </div>
            <span className="text-xs text-muted tabular-nums">{s.startedAt ? secs(s.startedAt, s.endedAt ?? now) : ""}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function StatusDot({ status, n }: { status: string; n: number }) {
  const cls =
    status === "done"
      ? "bg-accent text-white"
      : status === "running"
        ? "bg-warn text-white pulse-dot"
        : status === "error"
          ? "bg-warn-soft text-warn"
          : status === "skipped"
            ? "bg-line text-muted"
            : "border border-line text-muted";
  return (
    <span className={`grid place-items-center size-6 shrink-0 rounded-full text-xs font-semibold ${cls}`}>
      {status === "done" ? "✓" : status === "error" ? "!" : n}
    </span>
  );
}

function pct(job: MediaJob, expected: number, now: number) {
  if (job.status === "done") return 100;
  if (!job.startedAt || job.status === "pending") return 0;
  if (job.status === "queued") return 4;
  return Math.min(95, Math.round(((now - job.startedAt) / expected) * 100));
}

function label(job: MediaJob) {
  switch (job.status) {
    case "pending":
      return "Bekliyor";
    case "queued":
      return job.queuePosition ? `Sırada (${job.queuePosition})` : "Sırada";
    case "running":
      return "Üretiliyor";
    case "done":
      return "Hazır";
    case "skipped":
      return "Atlandı";
    default:
      return "Hata";
  }
}

function Bar({ title, job, expected, now }: { title: string; job: MediaJob; expected: number; now: number }) {
  const p = pct(job, expected, now);
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span>{title}</span>
        <span className={job.status === "error" ? "text-warn" : "text-white/60"}>
          {label(job)} {job.startedAt && job.status !== "pending" ? `· ${secs(job.startedAt, job.endedAt ?? now)}` : ""}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-white/10 mt-1.5 overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-700 ${job.status === "done" ? "bg-accent" : "bg-warn"}`} style={{ width: `${p}%` }} />
      </div>
      {job.error && <p className="text-xs text-warn mt-1 line-clamp-2">{job.error}</p>}
    </div>
  );
}

const dl = (url: string, name: string) => `/api/download?url=${encodeURIComponent(url)}&name=${encodeURIComponent(name)}`;

export function MediaPanel({ kit, now, final }: { kit: KitView; now: number; final?: boolean }) {
  const m = kit.media;
  const slug = (kit.product?.name ?? "urun").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
  // Müzikli video hazırsa onu göster/indir; değilse sessiz video.
  const videoUrl = m.audio?.url ?? m.video.url;
  const withMusic = !!m.audio?.url;
  return (
    <section className="rounded-2xl bg-night text-white p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-lg font-semibold">Görsel ve video</h2>
        <SponsorChip name="fal" />
      </div>

      {m.scene && (
        <p className="text-sm text-white/70 mb-4">
          <span className="text-white font-medium">Sahne: {m.scene}.</span> {m.sceneReason}
        </p>
      )}

      {!final && (
        <div className="space-y-3 mb-4">
          <Bar title="Kullanım sahnesi (gerçek fotoğraftan)" job={m.image} expected={IMAGE_EXPECTED_MS} now={now} />
          <Bar title="Ürün videosu" job={m.video} expected={VIDEO_EXPECTED_MS} now={now} />
          {m.audio && <Bar title="Müzik (videoya göre)" job={m.audio} expected={AUDIO_EXPECTED_MS} now={now} />}
        </div>
      )}

      <div className={`grid gap-3 ${final ? "sm:grid-cols-3" : "grid-cols-2"}`}>
        <Figure label="Gerçek fotoğraf" src={m.originalImageUrl ?? kit.product?.imageUrl} />
        <Figure label="Sahne görseli" src={m.image.url} download={m.image.url && dl(m.image.url, `${slug}-sahne`)} />
        {(final || videoUrl) && (
          <figure className={final ? "" : "col-span-2"}>
            <div className="aspect-square rounded-xl bg-white/5 overflow-hidden grid place-items-center">
              {videoUrl ? (
                // key: müzikli sürüm gelince oynatıcı yeni kaynağı baştan yüklesin.
                // muted: tarayıcılar sesli otomatik oynatmayı engelliyor; ses kontrollerden açılır.
                <video key={videoUrl} src={videoUrl} autoPlay loop muted playsInline controls className="w-full h-full object-cover" />
              ) : (
                <span className="text-xs text-white/40">{label(m.video)}</span>
              )}
            </div>
            <figcaption className="flex justify-between items-center mt-1.5 text-xs text-white/60">
              {withMusic ? "Ürün videosu · müzikli" : "Ürün videosu"}
              {videoUrl && (
                <a href={dl(videoUrl, `${slug}-video`)} className="rounded bg-white/10 px-2 py-0.5 text-white">
                  İndir
                </a>
              )}
            </figcaption>
          </figure>
        )}
      </div>
    </section>
  );
}

function Figure({ label, src, download }: { label: string; src?: string; download?: string | false }) {
  return (
    <figure>
      <div className="aspect-square rounded-xl bg-white overflow-hidden grid place-items-center">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={label} className="w-full h-full object-contain" />
        ) : (
          <div className="skeleton w-full h-full opacity-20" />
        )}
      </div>
      <figcaption className="flex justify-between items-center mt-1.5 text-xs text-white/60">
        {label}
        {download && (
          <a href={download} className="rounded bg-white/10 px-2 py-0.5 text-white">
            İndir
          </a>
        )}
      </figcaption>
    </figure>
  );
}
