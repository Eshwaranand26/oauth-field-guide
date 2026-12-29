// Run the live agent from the terminal: npm run generate -- "Pipedrive"
// Writes the guide to .data/generated/<slug>.json (the same store the app uses locally).
import { readFileSync } from "node:fs";
for (const line of readFileSync(".env.local", "utf8").split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
}

async function main() {
  const app = process.argv.slice(2).join(" ");
  if (!app) throw new Error('usage: npm run generate -- "App name or website"');
  const { runAgent } = await import("../src/lib/agent/pipeline");
  const { saveGenerated } = await import("../src/lib/store");
  const trace: { t: number; kind: string; text: string; url?: string }[] = [];
  const t0 = Date.now();
  const guide = await runAgent(app, (e) => {
    const t = Math.round((Date.now() - t0) / 100) / 10;
    if (e.type === "stage") console.log(`${t}s [${e.id}] ${e.status}${e.detail ? ": " + e.detail : ""}`);
    if (e.type === "log") console.log(`${t}s    ${e.text}`);
    if (e.type === "error") console.log(`${t}s ERROR ${e.message}`);
    if (e.type === "guide") console.log(`${t}s guide ready: verified=${e.verified} downgraded=${e.downgraded}`);
    if (e.type === "stage" || e.type === "log") trace.push({ t, kind: e.type === "stage" ? `stage:${e.id}:${e.status}` : `log:${e.stage}`, text: e.type === "stage" ? e.detail ?? "" : e.text, url: e.type === "log" ? e.url : undefined });
  });
  if (guide) {
    await saveGenerated(guide.slug, { guide, createdAt: new Date().toISOString(), trace });
    console.log(`saved .data/generated/${guide.slug}.json  paths=${guide.paths.map((p) => `${p.id}:${p.tier}`).join(",")}`);
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
