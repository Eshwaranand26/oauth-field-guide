import type { TraceEntry } from "@/lib/store";

export function TraceList({ trace }: { trace: TraceEntry[] }) {
  return (
    <ol className="space-y-1 font-mono text-[12.5px] leading-relaxed text-zinc-600">
      {trace.map((e, i) => {
        const stage = e.kind.startsWith("stage:");
        return (
          <li key={i} className={stage ? "pt-1 text-zinc-900" : "pl-4"}>
            <span className="inline-block w-12 text-right text-zinc-400">{e.t.toFixed(1)}s</span>{" "}
            {e.url ? (
              <a href={e.url} target="_blank" rel="noreferrer" className="hover:underline">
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
