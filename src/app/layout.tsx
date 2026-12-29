import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "OAuth Field Guide", template: "%s · OAuth Field Guide" },
  description:
    "How to create your own OAuth app with a provider and get it approved: steps, review gates, waits, and what an agent can do for you. Every claim links to its source.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-zinc-50 text-zinc-900">
        <header className="border-b border-zinc-200 bg-white">
          <nav className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-3">
            <Link href="/" className="font-semibold tracking-tight text-zinc-950">
              OAuth Field Guide
            </Link>
            <div className="flex items-center gap-5 text-sm text-zinc-600">
              <Link href="/#library" className="hover:text-zinc-950">
                Library
              </Link>
              <Link href="/generate" className="hover:text-zinc-950">
                Generate a guide
              </Link>
              <Link href="/method" className="hover:text-zinc-950">
                How it&apos;s checked
              </Link>
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-10">{children}</main>
        <footer className="border-t border-zinc-200 bg-white">
          <div className="mx-auto max-w-5xl px-5 py-6 text-sm text-zinc-500">
            Built as a take-home for Composio. Not affiliated with any provider listed. Provider rules change often, so every
            guide shows the date it was last checked.
          </div>
        </footer>
      </body>
    </html>
  );
}
