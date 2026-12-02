// fal istemcisi: ürünün gerçek fotoğrafından kullanım sahnesi (image edit)
// ve o sahneden 5–8 sn video (image-to-video). Kuyruk API'si kullanılır:
// submit → status → result. Böylece uzun video işi sunucu fonksiyonunu bloklamaz,
// ilerleme her status sorgusunda ekrana yansır.
import { fal } from "@fal-ai/client";

let configured = false;
function client() {
  if (!process.env.FAL_KEY) throw new Error("FAL_KEY tanımlı değil");
  if (!configured) {
    fal.config({ credentials: process.env.FAL_KEY });
    configured = true;
  }
  return fal;
}

// Ölçüm (Stanley termos, 2 Ara): NB2 görsel ~13 sn, H3 Max video ~8-18 sn, kit başına ~0,58 $ (müzik dahil).
// Eski kurulum NB Pro + Kling 2.5: görsel 18 sn, video 235 sn. Demoya yetişmiyordu.
export const IMAGE_MODEL = () => process.env.FAL_IMAGE_MODEL || "fal-ai/nano-banana-2/edit";
export const VIDEO_MODEL = () => process.env.FAL_VIDEO_MODEL || "minimax/h3-max/image-to-video";

// Videoya göre müzik: videonun temposuna/ruh haline uygun, ticari kullanım lisanslı müzik üretip videoya ekler.
// Çıktı müzikli video (data.video.url). ~0,0025 $/sn.
export const AUDIO_MODEL = () => process.env.FAL_AUDIO_MODEL || "sonilo/v1.1/video-to-video-music";

type AnyInput = Record<string, unknown>;
// Endpoint ID'leri env'den geldiği için SDK'nın tipli endpoint haritası yerine gevşek imza
type LooseQueue = {
  submit(id: string, o: { input: AnyInput }): Promise<{ request_id: string; queue_position?: number }>;
  status(id: string, o: { requestId: string; logs?: boolean }): Promise<{ status: "IN_QUEUE" | "IN_PROGRESS" | "COMPLETED"; queue_position?: number; error?: string }>;
  result(id: string, o: { requestId: string }): Promise<{ data: AnyInput }>;
};
const queue = () => client().queue as unknown as LooseQueue;

/** Modele göre image-edit girdisi. Ürün birebir korunur, sadece ortam değişir. */
function imageInput(model: string, imageUrl: string, prompt: string): AnyInput {
  if (/kontext|seededit|qwen-image-edit(?!-plus)/.test(model)) return { prompt, image_url: imageUrl };
  return { prompt, image_urls: [imageUrl], num_images: 1, aspect_ratio: "1:1", output_format: "png" };
}

/** Modele göre image-to-video girdisi. */
function videoInput(model: string, imageUrl: string, prompt: string): AnyInput {
  if (model.includes("veo")) return { prompt, image_url: imageUrl, duration: "8s", generate_audio: false, resolution: "720p" };
  if (model.includes("kling"))
    return {
      prompt,
      image_url: imageUrl,
      duration: "5",
      negative_prompt: "deformed product, changed logo, extra buttons, extra parts, text, watermark, blur",
    };
  // H3 Max: süre sayı, prompt_expansion_mode zorunlu. Genişletme kapalı: hem hızlı hem de
  // model prompt'a üründe olmayan detay eklemiyor (case kuralı: ürün özelliği değişmemeli).
  // Video sadece tek sahne görselinden başlar (son kare verilmez: başa dönüş hareketi yapay duruyordu).
  // Logo: kamera hareketinde yazı bozuluyordu (STANLEY → STANLEX). Prompt'ta logo yazısı tırnak içinde
  // verilince hafif yaklaşmada da doğru kaldı (test 2 Ara). Prompt: pipeline.ts startMedia.
  if (model.includes("minimax/h3"))
    return { prompt, image_url: imageUrl, duration: 6, resolution: "768P", prompt_expansion_mode: "disabled" };
  if (model.includes("hailuo") || model.includes("minimax")) return { prompt, image_url: imageUrl, duration: "6" };
  return { prompt, image_url: imageUrl, duration: "5" };
}

// Üretilen görsel/videoya yazı eklenmesin (Airfryer videosuna yazı eklenmişti). Wiro'nun prompt'una bırakılmaz:
// her prompt'un sonuna kod ekler. Ürünün üzerinde zaten basılı olan logo/yazı bunun dışında.
const NO_TEXT_IMAGE =
  " Clean image: do not add any text, captions, titles, labels, signs, numbers, watermarks or graphic overlays anywhere; the only lettering allowed is the logo already printed on the product.";
const NO_TEXT_VIDEO =
  " Clean frames: no captions, titles, subtitles, on-screen text, labels, numbers, watermarks or graphic overlays at any moment; no new lettering appears anywhere. The only lettering is the logo already printed on the product.";

export async function submitImage(imageUrl: string, prompt: string) {
  const model = IMAGE_MODEL();
  const r = await queue().submit(model, { input: imageInput(model, imageUrl, prompt + NO_TEXT_IMAGE) });
  return { model, requestId: r.request_id, queuePosition: r.queue_position ?? null };
}

export async function submitVideo(imageUrl: string, prompt: string) {
  const model = VIDEO_MODEL();
  const r = await queue().submit(model, { input: videoInput(model, imageUrl, prompt + NO_TEXT_VIDEO) });
  return { model, requestId: r.request_id, queuePosition: r.queue_position ?? null };
}

// Her videoya aynı tarz: klasik ürün reklamı müziği. Sahneye özel prompt'ta model ortam/ürün sesi
// uyduruyordu (robot süpürgeye gerçekte çıkarmadığı sesler). prompt_influence yüksek: prompt'a sadık kalsın.
const MUSIC_PROMPT =
  "Classic upbeat product commercial background music: bright modern pop with light piano, soft synths, " +
  "gentle claps and a positive, premium feel. Instrumental only, no vocals, no sound effects, no ambient or product sounds.";

// Hızlı yol: müzik videoyu beklemeden metinden üretilir (görselle aynı anda), video bitince birleştirilir.
// Ölçüm (DualSense, 2 Ara): cassetteai 5,6 sn + birleştirme 8,9 sn; sonilo video-to-music 26 sn (video bitince başlıyordu).
// Birleştirme müziği videonun uzunluğuna keser (6,6 sn kaldı, case 5-8 sn).
export const MUSIC_MODEL = () => process.env.FAL_MUSIC_MODEL || "cassetteai/music-generator";
const MERGE_MODEL = "fal-ai/ffmpeg-api/merge-audio-video";

export async function submitMusic() {
  const model = MUSIC_MODEL();
  const input: AnyInput = { prompt: MUSIC_PROMPT, duration: 10 }; // cassetteai en az 10 sn
  const r = await queue().submit(model, { input });
  return { model, requestId: r.request_id, queuePosition: r.queue_position ?? null };
}

export async function submitMerge(videoUrl: string, audioUrl: string) {
  const r = await queue().submit(MERGE_MODEL, { input: { video_url: videoUrl, audio_url: audioUrl } });
  return { model: MERGE_MODEL, requestId: r.request_id, queuePosition: r.queue_position ?? null };
}

/** Yedek yol: videoyu analiz edip müzik ekler (yavaş, ~26 sn). Hızlı yol başarısız olursa kullanılır. */
export async function submitAudio(videoUrl: string) {
  const model = AUDIO_MODEL();
  const input: AnyInput = { video_url: videoUrl, num_samples: 1, prompt: MUSIC_PROMPT, prompt_influence: 0.85 };
  const r = await queue().submit(model, { input });
  return { model, requestId: r.request_id, queuePosition: r.queue_position ?? null };
}

export async function jobStatus(model: string, requestId: string) {
  return queue().status(model, { requestId, logs: false });
}

/** Tamamlanmış işin çıktısındaki ilk görsel/video URL'si. */
export async function jobResultUrl(model: string, requestId: string): Promise<string> {
  const { data } = await queue().result(model, { requestId });
  const d = data as {
    images?: { url: string }[];
    image?: { url: string };
    video?: { url: string };
    audio_file?: { url: string };
    audio?: { url: string };
  };
  const url = d.video?.url || d.images?.[0]?.url || d.image?.url || d.audio_file?.url || d.audio?.url;
  if (!url) throw new Error("fal çıktısında URL yok: " + JSON.stringify(data).slice(0, 200));
  return url;
}

/**
 * Ürün fotoğrafını sunucuda indirip fal storage'a yükler.
 * Pazaryeri CDN'leri fal'ın sunucularından gelen isteği engelleyebildiği için doğrudan URL vermek yerine.
 */
export async function uploadSourceImage(imageUrl: string): Promise<string> {
  const headers = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36",
    Accept: "image/avif,image/webp,image/png,image/jpeg,*/*",
    Referer: new URL(imageUrl).origin + "/",
  };
  let res = await fetch(imageUrl, { headers, signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if ((!res || !res.ok) && process.env.SCRAPEDO_TOKEN) {
    // CDN engellerse scrape.do üzerinden çek
    const p = new URLSearchParams({ token: process.env.SCRAPEDO_TOKEN, url: imageUrl, super: "true", geoCode: "tr" });
    res = await fetch(`https://api.scrape.do/?${p}`, { signal: AbortSignal.timeout(40_000) }).catch(() => null);
  }
  if (!res || !res.ok) throw new Error(`Ürün görseli indirilemedi (${res?.status ?? "ağ hatası"})`);
  const type = res.headers.get("content-type") || "image/jpeg";
  if (!type.startsWith("image/")) throw new Error("Ürün görseli bir resim değil: " + type);
  const blob = new Blob([await res.arrayBuffer()], { type });
  return client().storage.upload(blob);
}
