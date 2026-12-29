// Live checks the agent runs itself instead of trusting docs.
// They are cheap, read-only HTTP requests, and their results are labelled
// "tested" in the guide because we observed them directly.

export const COMPOSIO_CALLBACK = "https://backend.composio.dev/api/v3/toolkits/auth/callback";

export type DiscoveryResult = {
  url: string;
  issuer?: string;
  authorizationEndpoint?: string;
  tokenEndpoint?: string;
  pkceMethods?: string[];
  scopesSample?: string[];
  grantTypes?: string[];
};

export type ProbeRecord = {
  what: string;
  url: string;
  result: string;
  ok: boolean;
};

async function getJson(url: string): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("json")) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Look for OAuth / OIDC discovery documents on likely auth hosts. */
export async function probeDiscovery(hosts: string[]): Promise<{ found?: DiscoveryResult; tried: string[] }> {
  const urls = [...new Set(hosts)]
    .filter(Boolean)
    .flatMap((h) => [`https://${h}/.well-known/openid-configuration`, `https://${h}/.well-known/oauth-authorization-server`]);
  const results = await Promise.all(urls.map(async (u) => ({ u, j: await getJson(u) })));
  const hit = results.find((r) => r.j && (r.j.authorization_endpoint || r.j.issuer));
  if (!hit?.j) return { tried: urls };
  const j = hit.j;
  const arr = (v: unknown) => (Array.isArray(v) ? (v as string[]) : undefined);
  return {
    tried: urls,
    found: {
      url: hit.u,
      issuer: typeof j.issuer === "string" ? j.issuer : undefined,
      authorizationEndpoint: typeof j.authorization_endpoint === "string" ? j.authorization_endpoint : undefined,
      tokenEndpoint: typeof j.token_endpoint === "string" ? j.token_endpoint : undefined,
      pkceMethods: arr(j.code_challenge_methods_supported),
      scopesSample: arr(j.scopes_supported)?.slice(0, 12),
      grantTypes: arr(j.grant_types_supported),
    },
  };
}

/**
 * Hit the authorize endpoint with a client id that can't exist.
 * A live endpoint answers with an error page, a 400, or a redirect to a login
 * or error screen. A 404 or a network failure suggests the URL is wrong.
 */
export async function probeAuthorize(authorizeUrl: string): Promise<ProbeRecord> {
  let target: URL;
  try {
    target = new URL(authorizeUrl);
  } catch {
    return { what: "Authorize endpoint responds", url: authorizeUrl, result: "Not a valid URL", ok: false };
  }
  target.searchParams.set("client_id", "oauth-field-guide-probe");
  target.searchParams.set("response_type", "code");
  target.searchParams.set("redirect_uri", COMPOSIO_CALLBACK);
  target.searchParams.set("state", "probe");
  try {
    const res = await fetch(target, { redirect: "manual", signal: AbortSignal.timeout(8000) });
    const loc = res.headers.get("location");
    let body = "";
    if (!loc) body = (await res.text().catch(() => "")).slice(0, 4000).toLowerCase();
    const mentionsClient = /client|invalid|unauthori[sz]ed|redirect_uri|app/.test(body + (loc ?? "").toLowerCase());
    const live = res.status !== 404 && res.status < 500;
    const where = loc ? ` → redirects to ${safeHost(loc)}` : "";
    return {
      what: "Authorize endpoint responds to a fake client id",
      url: authorizeUrl,
      result: `HTTP ${res.status}${where}${mentionsClient ? ", response mentions the client or redirect" : ""}`,
      ok: live,
    };
  } catch (e) {
    return { what: "Authorize endpoint responds", url: authorizeUrl, result: `Request failed (${(e as Error).name})`, ok: false };
  }
}

function safeHost(u: string): string {
  try {
    return new URL(u, "https://x.invalid").hostname;
  } catch {
    return "another page";
  }
}
