// Loads the reviewed guides in data/guides and the coverage list in data/library.json.
// Server only: reads files at request time (they are bundled via outputFileTracingIncludes).
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { Guide } from "./schema";

const DATA = join(process.cwd(), "data");

export type LibraryToolkit = { name: string; composioGuide: string; provider: string };
export type LibraryProvider = { id: string; label: string | null; toolkits: string[] };
export type Library = { source: string; fetched: string; note: string; toolkits: LibraryToolkit[]; providers: LibraryProvider[] };

let cache: Guide[] | null = null;

export function allGuides(): Guide[] {
  if (cache && process.env.NODE_ENV === "production") return cache;
  const dir = join(DATA, "guides");
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")) : [];
  const guides = files.map((f) => Guide.parse(JSON.parse(readFileSync(join(dir, f), "utf8"))));
  const order = ["google", "microsoft", "slack", "github", "zoom"];
  guides.sort((a, b) => (order.indexOf(a.slug) + 1 || 99) - (order.indexOf(b.slug) + 1 || 99));
  cache = guides;
  return guides;
}

export function getGuide(slug: string): Guide | undefined {
  return allGuides().find((g) => g.slug === slug);
}

export function library(): Library {
  return JSON.parse(readFileSync(join(DATA, "library.json"), "utf8")) as Library;
}

/** Which reviewed guide covers a provider group from the library, if any. */
export function guideForProvider(providerId: string): Guide | undefined {
  const alias: Record<string, string> = { google: "google", microsoft: "microsoft", slack: "slack", github: "github", zoom: "zoom" };
  return getGuide(alias[providerId] ?? providerId);
}

/** Optional JSON reports written by scripts (verification, eval). */
export function readReport<T>(name: string): T | null {
  const p = join(DATA, "reports", `${name}.json`);
  return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as T) : null;
}

/** Find a reviewed guide that matches what someone typed ("gmail", "slack.com", "Microsoft Teams"). */
export function matchCurated(input: string): Guide | undefined {
  const q = input.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").trim();
  const lib = library();
  const hit = lib.toolkits.find((t) => t.name.toLowerCase() === q || t.composioGuide.endsWith("/" + q.replace(/\s+/g, "")));
  if (hit) {
    const g = guideForProvider(hit.provider);
    if (g) return g;
  }
  return allGuides().find((g) => {
    const host = g.website.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
    return g.slug === q || g.name.toLowerCase() === q || q === host || q.startsWith(host + "/");
  });
}

/** Agent drafts committed under data/generated (pre-generated samples for the long tail). */
export function sampleDrafts(): { id: string; name: string; createdAt: string }[] {
  const dir = join(DATA, "generated");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      const s = JSON.parse(readFileSync(join(dir, f), "utf8")) as { guide: { name: string }; createdAt: string };
      return { id: f.replace(/\.json$/, ""), name: s.guide.name, createdAt: s.createdAt };
    });
}
