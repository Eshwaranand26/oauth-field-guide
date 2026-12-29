import Link from "next/link";

export default function NotFound() {
  return (
    <div className="space-y-4 py-16">
      <h1 className="text-2xl font-semibold text-zinc-950">No guide here</h1>
      <p className="max-w-xl text-zinc-700">
        This guide doesn&apos;t exist, or a generated draft has expired. You can generate a fresh one, or browse the library.
      </p>
      <div className="flex gap-3 text-sm">
        <Link href="/generate" className="rounded-lg bg-zinc-900 px-3 py-2 font-medium text-white hover:bg-zinc-700">
          Generate a guide
        </Link>
        <Link href="/#library" className="rounded-lg px-3 py-2 text-zinc-800 ring-1 ring-zinc-300 hover:bg-white">
          Browse the library
        </Link>
      </div>
    </div>
  );
}
