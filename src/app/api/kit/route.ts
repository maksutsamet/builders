// POST /api/kit  { url }  → yeni Satış Kiti işi başlatır, { id } döner.
// Ajan hattı yanıt gönderildikten sonra after() içinde çalışır; ilerleme
// GET /api/kit/[id] ile izlenir.
import { after } from "next/server";
import { createKit, runPipeline } from "@/lib/pipeline";
import { checkRateLimit } from "@/lib/ratelimit";

export const maxDuration = 300;

export async function POST(req: Request) {
  let url: string;
  try {
    ({ url } = await req.json());
    const u = new URL(String(url).trim());
    if (!/^https?:$/.test(u.protocol)) throw new Error();
    url = u.toString();
  } catch {
    return Response.json({ error: "Geçerli bir ürün linki girin." }, { status: 400 });
  }

  const rl = await checkRateLimit(req);
  if (!rl.ok) {
    return Response.json({ error: `Günlük kullanım limiti doldu (${rl.limit} kit). Yarın tekrar deneyin.` }, { status: 429 });
  }

  const kit = await createKit(url);
  after(() => runPipeline(kit.id));
  return Response.json({ id: kit.id, remaining: Math.max(0, rl.limit - rl.used) });
}
