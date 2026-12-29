// POST /api/generate  { app: string, fresh?: boolean, force?: boolean }
// Streams newline-delimited JSON events while the agent works, then the finished guide.
import { runAgent, type AgentEvent } from "@/lib/agent/pipeline";
import { bump, loadGenerated, saveGenerated, type TraceEntry } from "@/lib/store";
import { matchCurated } from "@/lib/guides";
import { slugify } from "@/lib/format";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

// Free-tier budgets: Tavily gives 1,000 searches a month and one guide uses 7.
const PER_IP_PER_DAY = Number(process.env.RATE_PER_IP_DAY ?? 15);
const GLOBAL_PER_DAY = Number(process.env.RATE_GLOBAL_DAY ?? 50);
const CACHE_DAYS = 14;

type Out = AgentEvent | { type: "curated"; slug: string; name: string } | { type: "cached"; id: string; createdAt: string };

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { app?: unknown; fresh?: unknown; force?: unknown };
  const app = String(body.app ?? "").trim().slice(0, 120);
  if (app.length < 2) return Response.json({ error: "Type an app name or website." }, { status: 400 });
  const fresh = body.fresh === true;
  const force = body.force === true;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: Out) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      try {
        // 1. A library guide beats a fresh draft, unless the person asks for a draft anyway.
        const curated = force ? undefined : matchCurated(app);
        if (curated) {
          send({ type: "curated", slug: curated.slug, name: curated.name });
          return;
        }

        // 2. Reuse a recent draft for the same app.
        const id = slugify(app);
        if (!fresh) {
          const hit = await loadGenerated(id);
          if (hit && Date.now() - Date.parse(hit.createdAt) < CACHE_DAYS * 864e5) {
            send({ type: "cached", id, createdAt: hit.createdAt });
            send({ type: "guide", id, guide: hit.guide, verified: -1, downgraded: -1 });
            return;
          }
        }

        // 3. Rate limits, so one visitor can't spend the month's free quota.
        const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
        const day = new Date().toISOString().slice(0, 10);
        const [mine, all] = await Promise.all([bump(`ip:${ip}:${day}`, 86400), bump(`all:${day}`, 86400)]);
        if (mine > PER_IP_PER_DAY || all > GLOBAL_PER_DAY) {
          send({
            type: "error",
            message:
              mine > PER_IP_PER_DAY
                ? `You've generated ${PER_IP_PER_DAY} guides today, which is the per-visitor limit on this free demo. The library guides still work.`
                : "This demo has used today's share of its free search and model quota. The library guides still work, and generation resets at midnight UTC.",
          });
          return;
        }

        // 4. Run the agent and keep a trace of what it did.
        const trace: TraceEntry[] = [];
        const t0 = Date.now();
        const guide = await runAgent(app, (e) => {
          send(e);
          const t = Math.round((Date.now() - t0) / 100) / 10;
          if (e.type === "stage") trace.push({ t, kind: `stage:${e.id}:${e.status}`, text: e.detail ?? "" });
          if (e.type === "log") trace.push({ t, kind: `log:${e.stage}`, text: e.text, url: e.url });
        });
        if (guide) await saveGenerated(guide.slug, { guide, createdAt: new Date().toISOString(), trace });
      } catch (e) {
        send({ type: "error", message: (e as Error).message || "Something went wrong." });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}
