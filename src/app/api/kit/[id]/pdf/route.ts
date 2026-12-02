// GET /api/kit/[id]/pdf → tek tıkla Satış Kiti PDF'i.
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { getKit } from "@/lib/pipeline";
import { getMedia } from "@/lib/media";
import { KitPdf, type PdfImage } from "@/lib/pdf";

export const maxDuration = 60;

/** react-pdf sadece PNG/JPEG basabildiği için görseli önceden indirip türünü kontrol eder. */
async function loadImage(url?: string): Promise<PdfImage> {
  if (!url) return null;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0", Accept: "image/png,image/jpeg" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf[0] === 0x89 && buf[1] === 0x50) return { data: buf, format: "png" };
    if (buf[0] === 0xff && buf[1] === 0xd8) return { data: buf, format: "jpg" };
    return null; // webp/avif → PDF'te atla
  } catch {
    return null;
  }
}

/** İlk basılabilen (PNG/JPEG) görseli döner. Hepsiburada URL'deki "/format:webp" eki olmadan JPEG veriyor. */
async function firstImage(urls: (string | undefined)[]): Promise<PdfImage> {
  const candidates = urls.flatMap((u) => (u ? [u.replace(/\/format:webp$/i, ""), u] : []));
  for (const u of [...new Set(candidates)]) {
    const img = await loadImage(u);
    if (img) return img;
  }
  return null;
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const kit = await getKit(id);
  if (!kit?.product) return new Response("Kit hazır değil", { status: 404 });
  const media = await getMedia(id);
  const view = { ...kit, media };
  const [product, scene] = await Promise.all([
    firstImage([kit.product.imageUrl, media.originalImageUrl, media.sourceImageUrl]),
    loadImage(media.image.url),
  ]);
  const kitUrl = new URL(`/kit/${id}`, req.url).toString();

  const buf = await renderToBuffer(createElement(KitPdf, { kit: view, kitUrl, images: { product, scene } }) as Parameters<typeof renderToBuffer>[0]);
  const name = `satis-kiti-${kit.product.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}.pdf`;
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"` },
  });
}
