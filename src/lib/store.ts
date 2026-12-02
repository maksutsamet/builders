// Basit anahtar-değer deposu.
// Vercel'de fonksiyonlar arası ortak durum için Upstash Redis kullanılır
// (UPSTASH_* ya da Vercel KV'nin KV_REST_API_* değişkenleri).
// Lokal geliştirmede env yoksa süreç belleğine düşer.
import { Redis } from "@upstash/redis";

// Panele yapıştırırken gelen tırnak/boşlukları temizle ("https://..." → https://...)
const clean = (v?: string) => v?.trim().replace(/^["']|["']$/g, "").trim() || undefined;
const url = clean(process.env.UPSTASH_REDIS_REST_URL) || clean(process.env.KV_REST_API_URL);
const token = clean(process.env.UPSTASH_REDIS_REST_TOKEN) || clean(process.env.KV_REST_API_TOKEN);

// Yanlış URL (ör. rediss://... ya da token'ın URL alanına yazılması) build'i düşürmesin;
// sadece Redis'e erişilmeye çalışıldığında açık bir hata versin. Belleğe sessizce düşmek
// Vercel'de kitleri rastgele kaybettirir, o yüzden düşmüyoruz.
const urlError =
  url && token && !/^https:\/\//.test(url)
    ? "UPSTASH_REDIS_REST_URL (ya da KV_REST_API_URL) https:// ile başlamalı. Upstash konsolunda REST API bölümündeki URL'yi kullanın; rediss:// ile başlayan bağlantı adresi değil."
    : null;
if (urlError) console.error("[store]", urlError);
const redis = url && token && !urlError ? new Redis({ url, token }) : null;
const ensure = () => {
  if (urlError) throw new Error(urlError);
};

type MemEntry = { v: unknown; exp?: number };
const g = globalThis as unknown as { __builders_mem?: Map<string, MemEntry> };
const mem = (g.__builders_mem ??= new Map<string, MemEntry>());

const WEEK = 60 * 60 * 24 * 7;

function memGet(key: string): unknown {
  const e = mem.get(key);
  if (!e) return null;
  if (e.exp && e.exp < Date.now()) {
    mem.delete(key);
    return null;
  }
  return e.v;
}

export async function kvGet<T>(key: string): Promise<T | null> {
  ensure();
  if (redis) return (await redis.get<T>(key)) ?? null;
  const v = memGet(key);
  return v == null ? null : (structuredClone(v) as T);
}

export async function kvSet(key: string, value: unknown, ttlSec = WEEK): Promise<void> {
  ensure();
  if (redis) {
    await redis.set(key, value, { ex: ttlSec });
    return;
  }
  mem.set(key, { v: structuredClone(value), exp: Date.now() + ttlSec * 1000 });
}

/** Yalnızca anahtar yoksa yazar. Kilit için (aynı videoyu iki kez başlatmamak). */
export async function kvSetNX(key: string, value: unknown, ttlSec: number): Promise<boolean> {
  ensure();
  if (redis) return (await redis.set(key, value, { nx: true, ex: ttlSec })) === "OK";
  if (memGet(key) != null) return false;
  mem.set(key, { v: value, exp: Date.now() + ttlSec * 1000 });
  return true;
}

export async function kvIncr(key: string, ttlSec: number): Promise<number> {
  ensure();
  if (redis) {
    const n = await redis.incr(key);
    if (n === 1) await redis.expire(key, ttlSec);
    return n;
  }
  const n = ((memGet(key) as number) ?? 0) + 1;
  mem.set(key, { v: n, exp: Date.now() + ttlSec * 1000 });
  return n;
}

export const storeKind = redis ? "redis" : "memory";
