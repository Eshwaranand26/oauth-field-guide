import type { Metadata } from "next";
import Link from "next/link";
import { IBM_Plex_Mono, Newsreader, Source_Sans_3 } from "next/font/google";
import "./globals.css";

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  axes: ["opsz"],
  style: ["normal", "italic"],
});
const sourceSans = Source_Sans_3({ variable: "--font-source-sans", subsets: ["latin"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: { default: "OAuth Field Guide", template: "%s · OAuth Field Guide" },
  description:
    "How to create your own OAuth app with a provider and get it approved: steps, review gates, waits, and what an agent can do for you. Every claim links to its source.",
};

const navLink =
  "py-2 text-ink-muted underline-offset-4 transition-colors duration-120 hover:text-ink hover:underline";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${sourceSans.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-canvas text-ink">
        <header className="border-b border-line">
          <nav className="mx-auto flex max-w-page flex-wrap items-baseline justify-between gap-x-8 gap-y-1 px-5 pt-5 pb-3 md:px-8">
            <Link href="/" className="font-display text-xl font-medium text-ink">
              OAuth Field Guide
            </Link>
            <div className="flex flex-wrap items-baseline gap-x-6 text-sm">
              <Link href="/#library" className={navLink}>
                Library
              </Link>
              <Link href="/generate" className={navLink}>
                Generate a guide
              </Link>
              <Link href="/method" className={navLink}>
                How it&apos;s checked
              </Link>
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-page flex-1 px-5 py-12 md:px-8">{children}</main>
        <footer className="border-t border-line">
          <div className="mx-auto max-w-page px-5 py-8 md:px-8">
            <p className="max-w-prose text-sm text-ink-muted">
              Built as a take-home for Composio. Not affiliated with any provider listed. Provider rules change often, so every
              guide shows the date it was last checked.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
