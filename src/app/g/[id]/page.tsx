import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadGenerated } from "@/lib/store";
import { GuideView } from "@/components/GuideView";
import { TraceList } from "@/components/TraceList";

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
      <div className="mx-auto max-w-xl space-y-4 py-16 text-center">
        <h1 className="text-2xl font-semibold text-zinc-950">This draft isn&apos;t saved on this server</h1>
        <p className="text-zinc-700">
          Agent drafts are kept for 14 days, but this deployment has no shared storage, so a link can reach a server that
          never saw the draft. Generating it again takes about a minute.
        </p>
        <div className="flex justify-center gap-3">
          <Link
            href={`/generate?app=${encodeURIComponent(name)}`}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
          >
            Generate &ldquo;{name}&rdquo; again
          </Link>
          <Link href="/#library" className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800">
            Browse the library
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-10">
      <GuideView guide={stored.guide} />
      <details className="rounded-xl border border-zinc-200 bg-white p-5">
        <summary className="cursor-pointer font-semibold text-zinc-900">What the agent did ({stored.trace.length} events)</summary>
        <div className="mt-4">
          <TraceList trace={stored.trace} />
        </div>
      </details>
      <p className="text-sm text-zinc-500">
        Generated {stored.createdAt.slice(0, 16).replace("T", " ")} UTC.{" "}
        <Link className="underline" href={`/generate?app=${encodeURIComponent(stored.guide.name)}&fresh=1`}>
          Run it again
        </Link>
      </p>
    </div>
  );
}
