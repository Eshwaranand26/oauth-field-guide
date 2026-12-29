// Thin wrapper around the Gemini API that always returns schema-checked JSON.
// Free tier by default. The model can be changed with GEMINI_MODEL.
import { GoogleGenAI, ApiError, ThinkingLevel } from "@google/genai";
import { z } from "zod";

// Tried in order. On the free tier the newest Flash models often answer 503
// ("high demand"), so we fail over quickly to Flash-Lite, which has been reliable.
const MODELS = (process.env.GEMINI_MODELS || "gemini-3.8-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

export class LlmQuotaError extends Error {}

// Skip a model for a few minutes after it says it's overloaded or out of quota.
const benchedUntil = new Map<string, number>();
const bench = (model: string, ms: number) => benchedUntil.set(model, Date.now() + ms);
const isBenched = (model: string) => (benchedUntil.get(model) ?? 0) > Date.now();

let client: GoogleGenAI | null = null;
function ai(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set");
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

/** JSON Schema for Gemini: drop keys its schema subset doesn't accept. */
function toGeminiSchema(schema: z.ZodType): unknown {
  const js = z.toJSONSchema(schema, { target: "draft-2020-12", unrepresentable: "any" }) as Record<string, unknown>;
  const strip = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(strip);
    if (node && typeof node === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        if (k === "$schema" || k === "additionalProperties" || k === "$id") continue;
        out[k] = strip(v);
      }
      return out;
    }
    return node;
  };
  return strip(js);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// A free model that hangs is worse than one that fails, so cap each call.
// The first (strongest) model gets less time because it is the one most often overloaded.
const CALL_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS ?? 60_000);
const FIRST_TIMEOUT_MS = Number(process.env.GEMINI_FIRST_TIMEOUT_MS ?? 40_000);

export type LlmCallInfo = { model: string; ms: number; attempts: number };

/**
 * Ask for JSON matching `schema`. Retries once on bad JSON (with the error fed
 * back), backs off on rate limits, then tries the fallback model.
 */
export async function generateJson<T extends z.ZodType>(
  schema: T,
  system: string,
  prompt: string,
  opts: { onRetry?: (why: string) => void } = {},
): Promise<{ data: z.infer<T>; info: LlmCallInfo }> {
  const started = Date.now();
  let attempts = 0;
  let lastError: unknown;
  let feedback = "";
  let sawQuota = false;

  const available = MODELS.filter((m) => !isBenched(m));
  const order = available.length ? available : MODELS;
  for (const [mi, model] of order.entries()) {
    let busyRetries = 0;
    for (let i = 0; i < 3; i++) {
      attempts++;
      try {
        const res = await ai().models.generateContent({
          model,
          contents: feedback ? `${prompt}\n\nYour previous answer was rejected: ${feedback}\nReturn corrected JSON only.` : prompt,
          config: {
            systemInstruction: system,
            responseMimeType: "application/json",
            responseJsonSchema: toGeminiSchema(schema),
            temperature: 0.2,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            abortSignal: AbortSignal.timeout(mi === 0 && order.length > 1 ? FIRST_TIMEOUT_MS : CALL_TIMEOUT_MS),
          },
        });
        const text = res.text ?? "";
        let json: unknown;
        try {
          json = JSON.parse(text);
        } catch {
          feedback = "it was not valid JSON";
          opts.onRetry?.("model returned invalid JSON, retrying");
          continue;
        }
        const parsed = schema.safeParse(json);
        if (!parsed.success) {
          feedback = parsed.error.issues
            .slice(0, 8)
            .map((x) => `${x.path.join(".")}: ${x.message}`)
            .join("; ");
          opts.onRetry?.("model output did not match the schema, retrying");
          continue;
        }
        return { data: parsed.data, info: { model, ms: Date.now() - started, attempts } };
      } catch (e) {
        lastError = e;
        const name = (e as Error)?.name;
        if (name === "TimeoutError" || name === "AbortError") {
          bench(model, 5 * 60_000);
          break;
        }
        const status = e instanceof ApiError ? e.status : 0;
        if (status === 429) {
          sawQuota = true;
          bench(model, 10 * 60_000);
          break; // each model has its own free quota: move on
        }
        if (status === 404 || status === 400 || status === 403) break; // not available on this key
        if (status >= 500) {
          if (busyRetries++ >= 1) {
            bench(model, 5 * 60_000);
            break;
          }
          await sleep(1500);
          i--;
          continue;
        }
        throw e;
      }
    }
    if (mi < order.length - 1) opts.onRetry?.(`${model} is busy or slow, switching to ${order[mi + 1]}`);
  }
  if (sawQuota) {
    throw new LlmQuotaError("Gemini free-tier quota reached. Try again later.");
  }
  throw lastError instanceof Error ? lastError : new Error(`Model output never matched the schema (${feedback})`);
}

export const modelNames = MODELS;
