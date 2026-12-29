// Storage for generated guides and rate-limit counters.
// Uses Upstash Redis (free tier, or Vercel's Upstash integration) when its env
// vars are set; otherwise keeps data in memory and, in local dev, on disk.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Guide } from "./schema";

const KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const hasKv = Boolean(KV_URL && KV_TOKEN);
const DISK_DIR = join(process.cwd(), ".data", "generated");
// Drafts committed with the code, so sample links work on any deploy, with or without KV.
const SAMPLE_DIR = join(process.cwd(), "data", "generated");
const memory = new Map<string, { value: string; expires?: number }>();

async function kv(command: (string | number)[]): Promise<unknown> {
  const res = await fetch(KV_URL!, {
    method: "POST",
    headers: { Authorization: `Bearer ${KV_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`KV error ${res.status}`);
  return ((await res.json()) as { result: unknown }).result;
}

export type StoredGuide = { guide: Guide; createdAt: string; trace: TraceEntry[] };
export type TraceEntry = { t: number; kind: string; text: string; url?: string };

export async function saveGenerated(id: string, value: StoredGuide): Promise<void> {
  const json = JSON.stringify(value);
  if (hasKv) {
    await kv(["SET", `guide:${id}`, json, "EX", 60 * 60 * 24 * 60]);
    return;
  }
  memory.set(`guide:${id}`, { value: json });
  if (process.env.NODE_ENV !== "production") {
    await mkdir(DISK_DIR, { recursive: true }).catch(() => {});
    await writeFile(join(DISK_DIR, `${id}.json`), json).catch(() => {});
  }
}

export async function loadGenerated(id: string): Promise<StoredGuide | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(id)) return null;
  if (hasKv) {
    const raw = (await kv(["GET", `guide:${id}`]).catch(() => null)) as string | null;
    if (raw) return JSON.parse(raw) as StoredGuide;
  } else {
    const hit = memory.get(`guide:${id}`);
    if (hit) return JSON.parse(hit.value) as StoredGuide;
  }
  for (const dir of hasKv ? [SAMPLE_DIR] : [DISK_DIR, SAMPLE_DIR]) {
    try {
      return JSON.parse(await readFile(join(dir, `${id}.json`), "utf8")) as StoredGuide;
    } catch {}
  }
  return null;
}

/** Fixed-window counter. Returns the count after incrementing. */
export async function bump(key: string, windowSeconds: number): Promise<number> {
  if (hasKv) {
    const n = Number(await kv(["INCR", `rl:${key}`]));
    if (n === 1) await kv(["EXPIRE", `rl:${key}`, windowSeconds]);
    return n;
  }
  const now = Date.now();
  const cur = memory.get(`rl:${key}`);
  if (!cur || (cur.expires && cur.expires < now)) {
    memory.set(`rl:${key}`, { value: "1", expires: now + windowSeconds * 1000 });
    return 1;
  }
  const n = Number(cur.value) + 1;
  cur.value = String(n);
  return n;
}

export const storageMode = hasKv ? "kv" : process.env.NODE_ENV === "production" ? "memory" : "disk";
