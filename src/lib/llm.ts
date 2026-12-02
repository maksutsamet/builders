// Wiro LLM gateway istemcisi (OpenAI uyumlu API).
// Ajanın "beyni": sayfadan JSON çıkarma, kaynak seçimi, müşteri sesi analizi,
// ürün sayfası metni ve fal prompt'ları buradan geçer.
import OpenAI from "openai";

let client: OpenAI | null = null;
function wiro(): OpenAI {
  if (!process.env.WIRO_API_KEY) throw new Error("WIRO_API_KEY tanımlı değil");
  client ??= new OpenAI({
    apiKey: process.env.WIRO_API_KEY,
    baseURL: process.env.WIRO_BASE_URL || "https://llm.wiro.ai/v1",
    timeout: 120_000,
    maxRetries: 1,
  });
  return client;
}

// Wiro model adları "sahip/model" biçiminde olmalı (liste: GET /v1/models);
// "gpt-4.1" gibi çıplak adlar 400 "model must use the owner/model format" döndürür.
export const MODELS = {
  fast: () => process.env.WIRO_MODEL_FAST || "openai/gpt-5-4-mini",
  smart: () => process.env.WIRO_MODEL_SMART || process.env.WIRO_MODEL_FAST || "openai/gpt-5-4",
};

const SYSTEM_BASE =
  "Türk e-ticaret pazaryerleri için çalışan bir ürün analisti ajansın. " +
  "Sadece verilen veriye dayan, uydurma. Bilmediğin alanı null bırak. " +
  "KVKK: yorumcu adı, kullanıcı adı, profil ya da kişisel veri asla yazma. " +
  "Yanıtın yalnızca geçerli bir JSON nesnesi olsun.";

/** Model çıktısındaki ilk JSON nesnesini ayıklar (```json bloklarına dayanıklı). */
export function parseJsonLoose<T>(raw: string): T {
  const s = raw.replace(/```(?:json)?/g, "").trim();
  try {
    return JSON.parse(s) as T;
  } catch {}
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start >= 0 && end > start) return JSON.parse(s.slice(start, end + 1)) as T;
  throw new Error("LLM geçerli JSON döndürmedi: " + s.slice(0, 200));
}

// Wiro hesabı aynı anda en fazla 4 isteğe izin veriyor (50 $ bakiyede); fazlası 429 döner.
// Pipeline'da paralel adımlar arttığı için çağrılar burada sıraya alınır (aynı süreç içinde).
const MAX_CONCURRENT = Number(process.env.WIRO_MAX_CONCURRENCY || 4);
let active = 0;
const waiting: (() => void)[] = [];
async function withSlot<T>(fn: () => Promise<T>, priority = false): Promise<T> {
  // priority: sıranın başına geçer (fal sahne prompt'u: video en uzun yol, beklemesin)
  while (active >= MAX_CONCURRENT) await new Promise<void>((r) => (priority ? waiting.unshift(r) : waiting.push(r)));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    waiting.shift()?.();
  }
}

export async function llmJson<T>(opts: {
  task: string; // log için
  prompt: string;
  system?: string;
  model?: "fast" | "smart";
  maxTokens?: number;
  /** Opsiyonel görsel (herkese açık URL). Model fotoğrafı da görür (ör. ürün üzerindeki yazıyı okumak için). */
  imageUrl?: string;
  /** Wiro sırasında öne geç (en uzun yoldaki çağrılar için). */
  priority?: boolean;
}): Promise<T> {
  const model = MODELS[opts.model ?? "fast"]();
  // GPT-5 ailesi token bütçesinin bir kısmını görünmez akıl yürütmeye harcıyor;
  // bütçe küçükse cevap boş dönüyor (ilk testte 200 token ile oldu). Taban 2000.
  const maxTokens = Math.max(opts.maxTokens ?? 4_000, 2_000);
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: SYSTEM_BASE + (opts.system ? "\n" + opts.system : "") },
    {
      role: "user",
      content: opts.imageUrl
        ? [
            { type: "text", text: opts.prompt },
            { type: "image_url", image_url: { url: opts.imageUrl } },
          ]
        : opts.prompt,
    },
  ];
  // Çıkarım/eşleştirme gibi mekanik işlerde düşük akıl yürütme: ~2 kat hızlı, boş yanıt riski az
  const reasoning = opts.model === "smart" ? "medium" : "low";
  const call = (json: boolean, budget: number) =>
    withSlot(() =>
      wiro().chat.completions.create({
        model,
        messages,
        ...(json ? { response_format: { type: "json_object" as const } } : {}),
        max_tokens: budget,
        reasoning_effort: reasoning,
        temperature: 0.3,
      }),
      opts.priority,
    );

  const t0 = Date.now();
  let content: string | null | undefined;
  let json = true;
  try {
    content = (await call(true, maxTokens)).choices[0]?.message?.content;
  } catch (e) {
    // Bazı modeller response_format desteklemiyor: düz metinle bir kez daha dene
    const status = (e as { status?: number }).status;
    if (status !== 400 && status !== 422) throw e;
    json = false;
    content = (await call(false, maxTokens)).choices[0]?.message?.content;
  }
  // Bütçe akıl yürütmeye gittiyse bir kez, iki kat bütçeyle tekrar dene
  if (!content) content = (await call(json, maxTokens * 2)).choices[0]?.message?.content;
  console.log(`[wiro] ${opts.task} model=${model} ${Date.now() - t0}ms`);
  if (!content) throw new Error(`Wiro boş yanıt döndü (${opts.task})`);
  return parseJsonLoose<T>(content);
}
