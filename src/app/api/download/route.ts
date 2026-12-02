// GET /api/download?url=...&name=... → fal çıktısını "İndir" ile kaydetmek için proxy.
// Tarayıcı farklı origin'deki dosyada download attribute'unu yok saydığı için gerekli.
// Açık proxy olmasın diye sadece fal CDN'lerine izin verilir.
const ALLOWED = /(^|\.)fal\.(media|run|ai)$|(^|\.)fal-cdn\.|storage\.googleapis\.com$/;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const url = searchParams.get("url");
  const name = (searchParams.get("name") || "builders-kit").replace(/[^\w.-]/g, "_");
  if (!url) return new Response("url gerekli", { status: 400 });
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return new Response("geçersiz url", { status: 400 });
  }
  if (!ALLOWED.test(host)) return new Response("izin verilmeyen kaynak", { status: 403 });

  const upstream = await fetch(url);
  if (!upstream.ok || !upstream.body) return new Response("dosya alınamadı", { status: 502 });
  const type = upstream.headers.get("content-type") || "application/octet-stream";
  const ext = type.includes("video") ? "mp4" : type.includes("png") ? "png" : type.includes("jpeg") ? "jpg" : "bin";
  return new Response(upstream.body, {
    headers: { "Content-Type": type, "Content-Disposition": `attachment; filename="${name}.${ext}"` },
  });
}
