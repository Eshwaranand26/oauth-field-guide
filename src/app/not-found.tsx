import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-xl space-y-5 py-12">
      <h1 className="rule-top pt-4 font-display text-4xl font-medium text-ink">No guide here</h1>
      <p className="text-ink">
        This guide doesn&apos;t exist, or a generated draft has expired. You can generate a fresh one, or browse the library.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/generate" className="inline-flex min-h-11 items-center rounded-sm bg-ink px-4 text-sm font-semibold text-on-accent transition-colors duration-120 hover:bg-accent-hover">
          Generate a guide
        </Link>
        <Link href="/#library" className="inline-flex min-h-11 items-center rounded-sm border border-line-strong bg-surface px-4 text-sm font-semibold text-ink transition-colors duration-120 hover:bg-well">
          Browse the library
        </Link>
      </div>
    </div>
  );
}
