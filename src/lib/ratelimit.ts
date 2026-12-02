// Basit kullanım limiti: IP başına günlük kit sayısı (case kuralı).
import { kvIncr } from "./store";

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] || req.headers.get("x-real-ip") || "local").trim();
}

export async function checkRateLimit(req: Request): Promise<{ ok: boolean; used: number; limit: number }> {
  const limit = Number(process.env.RATE_LIMIT_PER_DAY || 5);
  const day = new Date().toISOString().slice(0, 10);
  const used = await kvIncr(`rl:${clientIp(req)}:${day}`, 60 * 60 * 24);
  return { ok: used <= limit, used, limit };
}
