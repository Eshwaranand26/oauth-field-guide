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
    <div className="space-y-10">
      <section className="space-y-5">
        <h1 className="font-display text-display font-medium text-ink">Generate a guide for any app</h1>
        <p className="max-w-prose text-lg text-ink">
          The agent finds the provider&apos;s developer docs, reads them along with outside reports, probes the live OAuth
          endpoints, and writes a draft. Every claim must quote the page it came from; claims whose quote can&apos;t be found on
          that page are marked Unverified before you see them.
        </p>
        <form
          className="flex max-w-xl flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            run(app);
          }}
        >
          <input
            value={app}
            onChange={(e) => setApp(e.target.value)}
            placeholder="App name or website, e.g. Calendly or docs.monday.com"
            className="min-h-11 flex-1 rounded-sm border border-line-strong bg-surface px-3 py-2 text-base text-ink placeholder:text-ink-muted focus:border-ink"
          />
          <button
            disabled={running || !app.trim()}
            className="min-h-11 rounded-sm bg-ink px-5 py-2 text-base font-semibold text-on-accent transition-colors duration-120 hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-line disabled:text-ink-muted"
          >
            {running ? "Working…" : "Generate"}
          </button>
        </form>
      </section>

      {curated && (
        <div role="status" className="border-l-2 border-success bg-surface p-5 text-ink">
          <p className="max-w-prose">
            There is a library guide for this: <strong>{curated.name}</strong>. It was researched in more depth than a live draft and its quotes are re-checked against the live pages, so start
            there.
          </p>
          <div className="mt-4 flex flex-wrap gap-3 text-sm">
            <Link href={`/guides/${curated.slug}`} className="inline-flex min-h-11 items-center rounded-sm bg-ink px-4 font-semibold text-on-accent transition-colors duration-120 hover:bg-accent-hover">
              Open the library guide
            </Link>
            <button onClick={() => run(app, { force: true })} className="inline-flex min-h-11 items-center rounded-sm border border-line-strong bg-surface px-4 font-semibold text-ink transition-colors duration-120 hover:bg-well">
              Generate an agent draft anyway
            </button>
          </div>
        </div>
      )}

      {anyStarted && (
        <section aria-busy={running} className="rounded-sm border border-line bg-surface p-5 md:p-6">
          <div className="rule-top mb-4 flex items-baseline justify-between pt-3">
            <h2 className="font-display text-2xl font-medium text-ink">Agent progress</h2>
            <span className="font-mono text-sm tabular-nums text-ink-muted">{elapsed.toFixed(1)}s</span>
          </div>
          <ol className="space-y-4">
            {STAGES.map((s) => {
              const st = stages[s.id];
              return (
                <li key={s.id} className="flex gap-3">
                  <StatusDot status={st.status} />
                  <div className="min-w-0 flex-1">
                  <div>
                    <span className={st.status === "waiting" ? "text-ink-muted" : st.status === "failed" ? "font-semibold text-danger" : "font-semibold text-ink"}>{s.label}</span>
                    {st.detail && <span className="ml-2 font-mono text-xs text-ink-muted">· {st.detail}</span>}
                  </div>
                  {st.logs.length > 0 && (
                    <ul className="mt-2 space-y-1 border-l border-line pl-4 text-sm text-ink-muted">
                      {st.logs.slice(-8).map((l, i) => (
                        <li key={i} className="truncate">
                          {l.url ? (
                            <a href={l.url} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-2 hover:text-ink hover:decoration-ink">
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
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {error && (
        <div role="alert" className="max-w-prose border-l-2 border-danger bg-surface p-4 text-ink">
          {error}
        </div>
      )}

      {result && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-line py-3 text-sm text-ink-muted">
            {result.cachedAt ? (
              <span>
                Showing a draft generated {result.cachedAt.slice(0, 10)}.{" "}
                <button className="font-semibold text-accent underline decoration-accent/30 underline-offset-2 hover:text-accent-hover hover:decoration-accent-hover" onClick={() => run(app, { fresh: true })}>
                  Run the agent again
                </button>
              </span>
            ) : (
              <span>
                {result.verified} claims matched their source; {result.downgraded} marked unverified.
              </span>
            )}
            <span aria-hidden className="text-line-strong">|</span>
            <span>
              Shareable link:{" "}
              <Link href={`/g/${result.id}`} className="font-mono text-accent underline decoration-accent/30 underline-offset-2 hover:text-accent-hover hover:decoration-accent-hover">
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
  // Square markers, matching the tier labels. Running pulses; reduced motion keeps it still.
  if (status === "running") return <span aria-hidden className="mt-2 h-2.5 w-2.5 shrink-0 animate-pulse bg-ink" />;
  if (status === "done") return <span aria-hidden className="mt-2 h-2.5 w-2.5 shrink-0 bg-success" />;
  if (status === "failed") return <span aria-hidden className="mt-2 h-2.5 w-2.5 shrink-0 bg-danger" />;
  return <span aria-hidden className="mt-2 h-2.5 w-2.5 shrink-0 border border-line-strong" />;
}
