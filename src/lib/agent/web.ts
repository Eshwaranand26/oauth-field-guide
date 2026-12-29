// Web access for the live agent: Tavily for search, plain fetch for reading.
// Both are free at the volumes this app needs (Tavily: 1,000 searches/month).

export type SearchHit = {
  url: string;
  title: string;
  snippet: string;
  content?: string; // cleaned page text when Tavily returns it
};

export class QuotaError extends Error {}

export async function search(
  query: string,
  opts: { includeDomains?: string[]; maxResults?: number; withContent?: boolean } = {},
): Promise<SearchHit[]> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new Error("TAVILY_API_KEY is not set");
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      query,
      search_depth: "basic",
      max_results: opts.maxResults ?? 5,
      include_domains: opts.includeDomains,
      include_raw_content: opts.withContent ? "text" : false,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (res.status === 429 || res.status === 432 || res.status === 433) {
    throw new QuotaError(`Search quota reached (HTTP ${res.status})`);
  }
  if (!res.ok) throw new Error(`Search failed: HTTP ${res.status} ${await res.text().catch(() => "")}`);
  const data = (await res.json()) as {
    results?: { url: string; title: string; content: string; raw_content?: string | null }[];
  };
  return (data.results ?? []).map((r) => ({
    url: r.url,
    title: r.title,
    snippet: r.content,
    content: r.raw_content ?? undefined,
  }));
}

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 oauth-field-guide/0.1";

export type FetchedPage = { url: string; status: number; title: string; text: string };

/** Fetch a page and reduce it to readable text. Never throws; failures come back with status 0. */
export async function readPage(url: string, maxChars = 14_000): Promise<FetchedPage> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5" },
      redirect: "follow",
      signal: AbortSignal.timeout(12_000),
    });
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("html") && !type.includes("text")) {
      return { url: res.url || url, status: res.status, title: "", text: "" };
    }
    const html = await res.text();
    return { url: res.url || url, status: res.status, title: titleOf(html), text: htmlToText(html).slice(0, maxChars) };
  } catch {
    return { url, status: 0, title: "", text: "" };
  }
}

function titleOf(html: string): string {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? decode(m[1]).trim().slice(0, 200) : "";
}

export function htmlToText(html: string): string {
  let s = html;
  s = s.replace(/<!--[\s\S]*?-->/g, " ");
  s = s.replace(/<(script|style|noscript|svg|iframe|template)[\s\S]*?<\/\1>/gi, " ");
  // Navigation chrome adds noise and burns tokens.
  s = s.replace(/<(nav|footer|header|aside)[\s\S]*?<\/\1>/gi, " ");
  s = s.replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article)[^>]*>/gi, "\n");
  s = s.replace(/<li[^>]*>/gi, "\n- ");
  s = s.replace(/<[^>]+>/g, " ");
  s = decode(s);
  s = s.replace(/[ \t\f\v]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  return s;
}

function decode(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Registrable-ish domain: last two labels, or three for co.uk style. Good enough for grouping. */
export function rootDomain(host: string): string {
  const parts = host.split(".");
  if (parts.length <= 2) return host;
  const last2 = parts.slice(-2).join(".");
  if (/^(co|com|net|org|gov|ac)\.[a-z]{2}$/.test(last2)) return parts.slice(-3).join(".");
  return last2;
}
