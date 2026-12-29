import type { TraceEntry } from "@/lib/store";

export function TraceList({ trace }: { trace: TraceEntry[] }) {
  return (
    <ol className="space-y-1 font-mono text-xs leading-relaxed text-ink-muted">
      {trace.map((e, i) => {
        const stage = e.kind.startsWith("stage:");
        return (
          <li key={i} className={stage ? "pt-2 font-semibold text-ink" : "pl-4"}>
            <span className="inline-block w-12 text-right font-normal tabular-nums text-ink-muted">{e.t.toFixed(1)}s</span>{" "}
            {e.url ? (
              <a href={e.url} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-2 hover:text-ink hover:decoration-ink">
                {e.text}
              </a>
            ) : (
              e.text || e.kind.replace(/^stage:/, "").replace(/:/g, " ")
            )}
          </li>
        );
      })}
    </ol>
  );
}
