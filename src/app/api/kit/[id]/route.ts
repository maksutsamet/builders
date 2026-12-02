// GET /api/kit/[id] → kitin güncel hali (adımlar, veriler, fal durumu).
// Her çağrıda fal işleri bir adım ilerletilir (görsel bitti → video başlar).
import { getKit } from "@/lib/pipeline";
import { advanceMedia } from "@/lib/media";
import type { KitView } from "@/lib/types";

export const maxDuration = 60;

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const kit = await getKit(id);
  if (!kit) return Response.json({ error: "Kit bulunamadı" }, { status: 404 });
  const media = await advanceMedia(id);
  const view: KitView = { ...kit, media };
  return Response.json(view, { headers: { "Cache-Control": "no-store" } });
}
