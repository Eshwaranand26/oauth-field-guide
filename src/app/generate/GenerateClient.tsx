"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Guide } from "@/lib/schema";
import { STAGES, type StageId } from "@/lib/agent/stages";
import { GuideView } from "@/components/GuideView";

type StageState = { status: "waiting" | "running" | "done" | "failed"; detail?: string; logs: { text: string; url?: string }[] };
type Result = { id: string; guide: Guide; verified: number; downgraded: number; cachedAt?: string };

const emptyStages = () => Object.fromEntries(STAGES.map((s) => [s.id, { status: "waiting", logs: [] }])) as unknown as Record<StageId, StageState>;

export function GenerateClient() {
  const params = useSearchParams();
  const [app, setApp] = useState(params.get("app") ?? "");
  const [running, setRunning] = useState(false);
  const [stages, setStages] = useState(emptyStages);
  const [error, setError] = useState<string | null>(null);
  const [curated, setCurated] = useState<{ slug: string; name: string } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const started = useRef(false);

  const run = useCallback(async (input: string, opts: { fresh?: boolean; force?: boolean } = {}) => {
    if (!input.trim()) return;
    // The replaceState below changes useSearchParams; without this the auto-start effect would run a second request.
    started.current = true;
    setRunning(true);
    setError(null);
    setCurated(null);
    setResult(null);
    setStages(emptyStages());
    setElapsed(0);
    const t0 = Date.now();
    const timer = setInterval(() => setElapsed((Date.now() - t0) / 1000), 200);
    const url = new URL(window.location.href);
    url.searchParams.set("app", input.trim());
    url.searchParams.delete("fresh");
    history.replaceState(null, "", url);
    let cachedAt: string | undefined;
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ app: input.trim(), ...opts }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? `Request failed (${res.status})`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          const e = JSON.parse(line);
          if (e.type === "stage")
            setStages((s) => ({ ...s, [e.id]: { ...s[e.id as StageId], status: e.status, detail: e.detail } }));
          else if (e.type === "log")
            setStages((s) => ({ ...s, [e.stage]: { ...s[e.stage as StageId], logs: [...s[e.stage as StageId].logs, { text: e.text, url: e.url }] } }));
          else if (e.type === "curated") setCurated({ slug: e.slug, name: e.name });
          else if (e.type === "cached") cachedAt = e.createdAt;
          else if (e.type === "guide") setResult({ id: e.id, guide: e.guide, verified: e.verified, downgraded: e.downgraded, cachedAt });
          else if (e.type === "error") setError(e.message);
        }
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      clearInterval(timer);
      setRunning(false);
    }
  }, []);

  // Start straight away when arriving from a link like /generate?app=Calendly
  useEffect(() => {
    const initial = params.get("app");
    if (initial && !started.current) {
      started.current = true;
      run(initial, { fresh: params.get("fresh") === "1" });
    }
  }, [params, run]);

  const anyStarted = Object.values(stages).some((s) => s.status !== "waiting");
  const shareUrl = result ? `${typeof window !== "undefined" ? window.location.origin : ""}/g/${result.id}` : undefined;

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-950">Generate a guide for any app</h1>
        <p className="max-w-2xl leading-relaxed text-zinc-700">
          The agent finds the provider&apos;s developer docs, reads them along with outside reports, probes the live OAuth
          endpoints, and writes a draft. Every claim must quote the page it came from; claims whose quote can&apos;t be found on
          that page are marked Unverified before you see them.
        </p>
        <form
          className="flex max-w-xl gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(app);
          }}
        >
          <input
            value={app}
            onChange={(e) => setApp(e.target.value)}
            placeholder="App name or website, e.g. Calendly or docs.monday.com"
            className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-[15px] outline-none focus:border-zinc-500"
          />
          <button
            disabled={running || !app.trim()}
            className="rounded-lg bg-zinc-900 px-4 py-2.5 text-[15px] font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
          >
            {running ? "Working…" : "Generate"}
          </button>
        </form>
      </section>

      {curated && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-5 text-emerald-950">
          <p>
            There is a library guide for this: <strong>{curated.name}</strong>. It was researched in more depth than a live draft and its quotes are re-checked against the live pages, so start
            there.
          </p>
          <div className="mt-3 flex gap-3 text-sm">
            <Link href={`/guides/${curated.slug}`} className="rounded-lg bg-emerald-800 px-3 py-1.5 font-medium text-white hover:bg-emerald-700">
              Open the library guide
            </Link>
            <button onClick={() => run(app, { force: true })} className="rounded-lg px-3 py-1.5 text-emerald-900 ring-1 ring-emerald-400 hover:bg-emerald-100">
              Generate an agent draft anyway
            </button>
          </div>
        </div>
      )}

      {anyStarted && (
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-semibold text-zinc-900">Agent progress</h2>
            <span className="font-mono text-sm text-zinc-500">{elapsed.toFixed(1)}s</span>
          </div>
          <ol className="space-y-3">
            {STAGES.map((s) => {
              const st = stages[s.id];
              return (
                <li key={s.id}>
                  <div className="flex items-center gap-2.5">
                    <StatusDot status={st.status} />
                    <span className={st.status === "waiting" ? "text-zinc-400" : "text-zinc-900"}>{s.label}</span>
                    {st.detail && <span className="text-sm text-zinc-500">· {st.detail}</span>}
                  </div>
                  {st.logs.length > 0 && (
                    <ul className="ml-6 mt-1 space-y-0.5 text-[13px] text-zinc-500">
                      {st.logs.slice(-8).map((l, i) => (
                        <li key={i} className="truncate">
                          {l.url ? (
                            <a href={l.url} target="_blank" rel="noreferrer" className="hover:underline">
                              {l.text}
                            </a>
                          ) : (
                            l.text
                          )}
                        </li>
                      ))}
                      {st.logs.length > 8 && <li>…and {st.logs.length - 8} more</li>}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-900">
          {error}
        </div>
      )}

      {result && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-zinc-200 bg-white px-5 py-3 text-sm text-zinc-700">
            {result.cachedAt ? (
              <span>
                Showing a draft generated {result.cachedAt.slice(0, 10)}.{" "}
                <button className="underline" onClick={() => run(app, { fresh: true })}>
                  Run the agent again
                </button>
              </span>
            ) : (
              <span>
                {result.verified} claims matched their source; {result.downgraded} marked unverified.
              </span>
            )}
            <span className="text-zinc-300">|</span>
            <span>
              Shareable link:{" "}
              <Link href={`/g/${result.id}`} className="font-mono text-zinc-900 underline">
                /g/{result.id}
              </Link>
            </span>
          </div>
          <GuideView guide={result.guide} shareUrl={shareUrl} />
        </section>
      )}
    </div>
  );
}

function StatusDot({ status }: { status: StageState["status"] }) {
  if (status === "running") return <span className="h-3 w-3 animate-pulse rounded-full bg-sky-500" />;
  if (status === "done") return <span className="h-3 w-3 rounded-full bg-emerald-500" />;
  if (status === "failed") return <span className="h-3 w-3 rounded-full bg-red-500" />;
  return <span className="h-3 w-3 rounded-full border border-zinc-300" />;
}
