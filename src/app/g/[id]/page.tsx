import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadGenerated } from "@/lib/store";
import { GuideView } from "@/components/GuideView";
import { TraceList } from "@/components/TraceList";
import { linkClass } from "@/components/tones";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/g/[id]">): Promise<Metadata> {
  const { id } = await params;
  const s = await loadGenerated(id);
  return s ? { title: `${s.guide.name} OAuth app setup (agent draft)`, description: s.guide.summary } : {};
}

export default async function GeneratedPage({ params }: PageProps<"/g/[id]">) {
  const { id } = await params;
  const stored = await loadGenerated(id);
  if (!stored && !/^[a-z0-9-]{1,80}$/.test(id)) notFound();
  if (!stored) {
    // Without shared storage (Upstash KV), a draft lives only on the server instance that made it.
    const name = id.replace(/-/g, " ");
    return (
      <div className="max-w-xl space-y-5 py-12">
        <h1 className="rule-top pt-4 font-display text-4xl font-medium text-ink">This draft isn&apos;t saved on this server</h1>
        <p className="text-ink">
          Agent drafts are kept for 14 days, but this deployment has no shared storage, so a link can reach a server that
          never saw the draft. Generating it again takes about a minute.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href={`/generate?app=${encodeURIComponent(name)}`}
            className="inline-flex min-h-11 items-center rounded-sm bg-ink px-4 text-sm font-semibold text-on-accent transition-colors duration-120 hover:bg-accent-hover"
          >
            Generate &ldquo;{name}&rdquo; again
          </Link>
          <Link href="/#library" className="inline-flex min-h-11 items-center rounded-sm border border-line-strong bg-surface px-4 text-sm font-semibold text-ink transition-colors duration-120 hover:bg-well">
            Browse the library
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-12">
      <GuideView guide={stored.guide} />
      <details className="rounded-sm border border-line bg-surface p-5">
        <summary className="cursor-pointer font-display text-xl font-medium text-ink">What the agent did ({stored.trace.length} events)</summary>
        <div className="mt-4">
          <TraceList trace={stored.trace} />
        </div>
      </details>
      <p className="font-mono text-sm text-ink-muted">
        Generated {stored.createdAt.slice(0, 16).replace("T", " ")} UTC.{" "}
        <Link className={`font-sans font-semibold ${linkClass}`} href={`/generate?app=${encodeURIComponent(stored.guide.name)}&fresh=1`}>
          Run it again
        </Link>
      </p>
    </div>
  );
}
