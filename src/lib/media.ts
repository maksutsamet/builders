// fal işlerinin durum makinesi.
// Pipeline sadece görsel işini başlatır; ilerletme (görsel bitti → video başlat →
// video bitti) her GET /api/kit/[id] çağrısında burada yapılır. Böylece video
// üretimi hiçbir sunucu fonksiyonunun süre limitine takılmaz.
import { kvGet, kvSet, kvSetNX } from "./store";
import { jobResultUrl, jobStatus, submitAudio, submitImage, submitVideo } from "./fal";
import type { MediaJob, MediaState } from "./types";

const key = (id: string) => `media:${id}`;
const CHECK_EVERY_MS = 2_500;

export const emptyMedia = (): MediaState => ({ image: { status: "pending" }, video: { status: "pending" }, audio: { status: "pending" } });

export async function getMedia(id: string): Promise<MediaState> {
  return (await kvGet<MediaState>(key(id))) ?? emptyMedia();
}

export async function saveMedia(id: string, m: MediaState) {
  await kvSet(key(id), m);
}

export async function startImageJob(
  id: string,
  args: { sourceImageUrl: string; originalImageUrl: string; scene: string; sceneReason: string; imagePrompt: string; videoPrompt: string },
) {
  const m = await getMedia(id);
  Object.assign(m, args);
  try {
    const r = await submitImage(args.sourceImageUrl, args.imagePrompt);
    m.image = { status: "queued", model: r.model, requestId: r.requestId, queuePosition: r.queuePosition, startedAt: Date.now() };
  } catch (e) {
    m.image = { status: "error", error: (e as Error).message };
    m.video = { status: "skipped" };
    m.audio = { status: "skipped" };
  }
  await saveMedia(id, m);
}

export async function failMedia(id: string, error: string) {
  const m = await getMedia(id);
  if (m.image.status === "pending") m.image = { status: "error", error };
  if (m.video.status === "pending") m.video = { status: "skipped" };
  if (!m.audio || m.audio.status === "pending") m.audio = { status: "skipped" };
  await saveMedia(id, m);
}

/** Tek bir fal işini bir adım ilerletir. Değişiklik olduysa true döner. */
async function poll(job: MediaJob): Promise<boolean> {
  if (!job.requestId || !job.model) return false;
  if (job.status !== "queued" && job.status !== "running") return false;
  if (job.lastCheckAt && Date.now() - job.lastCheckAt < CHECK_EVERY_MS) return false;
  job.lastCheckAt = Date.now();
  try {
    const s = await jobStatus(job.model, job.requestId);
    if (s.status === "IN_QUEUE") {
      job.status = "queued";
      job.queuePosition = s.queue_position ?? null;
    } else if (s.status === "IN_PROGRESS") {
      job.status = "running";
      job.queuePosition = null;
    } else if (s.status === "COMPLETED") {
      if (s.error) throw new Error(s.error);
      job.url = await jobResultUrl(job.model, job.requestId);
      job.status = "done";
      job.endedAt = Date.now();
    }
  } catch (e) {
    job.status = "error";
    job.error = (e as Error).message.slice(0, 300);
    job.endedAt = Date.now();
  }
  return true;
}

export async function advanceMedia(id: string): Promise<MediaState> {
  const m = await getMedia(id);
  let changed = await poll(m.image);

  // Görsel bitti → videoyu sahne görselinden başlat (kilitle: paralel GET'ler iki kez başlatmasın)
  if (m.image.status === "done" && m.image.url && m.video.status === "pending") {
    if (await kvSetNX(`lock:video:${id}`, 1, 600)) {
      try {
        const fallback =
          "Very slow, subtle camera push-in. The product is a rigid object: its logo, lettering and shape stay sharp and exactly identical in every frame. Gentle motion in the environment.";
        const r = await submitVideo(m.image.url, m.videoPrompt || fallback);
        m.video = { status: "queued", model: r.model, requestId: r.requestId, queuePosition: r.queuePosition, startedAt: Date.now() };
      } catch (e) {
        m.video = { status: "error", error: (e as Error).message.slice(0, 300) };
      }
      changed = true;
    } else {
      // Başka bir istek videoyu başlatıyor; onun yazdığı durumu oku
      return getMedia(id);
    }
  }
  if (m.image.status === "error" && m.video.status === "pending") {
    m.video = { status: "skipped" };
    changed = true;
  }

  changed = (await poll(m.video)) || changed;

  // Video bitti → videoya göre müzik (fal video-to-music). Başarısız olursa sessiz video kalır.
  m.audio ??= { status: "pending" }; // eski kitlerde alan yok
  if (m.video.status === "done" && m.video.url && m.audio.status === "pending") {
    if (await kvSetNX(`lock:audio:${id}`, 1, 600)) {
      try {
        const r = await submitAudio(m.video.url);
        m.audio = { status: "queued", model: r.model, requestId: r.requestId, queuePosition: r.queuePosition, startedAt: Date.now() };
      } catch (e) {
        m.audio = { status: "error", error: (e as Error).message.slice(0, 300) };
      }
      changed = true;
    }
  }
  if (["error", "skipped"].includes(m.video.status) && m.audio.status === "pending") {
    m.audio = { status: "skipped" };
    changed = true;
  }
  changed = (await poll(m.audio)) || changed;

  if (changed) {
    // Video/müzik başlatma yarışında diğer isteğin yazdığını ezmemek için son hali tekrar oku
    const latest = await getMedia(id);
    if (latest.video.requestId && !m.video.requestId) m.video = latest.video;
    if (latest.audio?.requestId && !m.audio.requestId) m.audio = latest.audio;
    await saveMedia(id, m);
  }
  return m;
}
