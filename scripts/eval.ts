// Run the live agent on apps that have a reviewed guide and compare the two.
// Usage: npm run eval            (all reviewed guides except agent-drafted ones)
//        npm run eval -- slack   (one)
// Writes data/reports/eval.json and keeps each draft in .data/generated/eval-<slug>.json.
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
for (const line of readFileSync(".env.local", "utf8").split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
}

// What a developer would most likely type for each provider.
const INPUT: Record<string, string> = { github: "GitHub", google: "Gmail", slack: "Slack", microsoft: "Microsoft Outlook" };

async function main() {
  const { Guide } = await import("../src/lib/schema");
  const { runAgent } = await import("../src/lib/agent/pipeline");
  const { saveGenerated } = await import("../src/lib/store");
  const { tierOrder } = await import("../src/lib/format");
  type G = import("../src/lib/schema").Guide;
  type Tier = import("../src/lib/schema").Tier;

  const dir = join(process.cwd(), "data", "guides");
  const only = process.argv[2];
  const curated = readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => Guide.parse(JSON.parse(readFileSync(join(dir, f), "utf8"))))
    .filter((g) => g.status === "reviewed" && INPUT[g.slug] && (!only || g.slug === only));

  const hardest = (g: G): Tier => g.paths.map((p) => p.tier).sort((a, b) => tierOrder.indexOf(b) - tierOrder.indexOf(a))[0];
  const kinds = (g: G) => [...new Set(g.gates.map((x) => x.kind).filter((k) => k !== "none"))];
  const rows = [];

  for (const c of curated) {
    const t0 = Date.now();
    let verified = 0;
    let downgraded = 0;
    let error = "";
    console.log(`\n▶ ${c.slug}: running agent on "${INPUT[c.slug]}"`);
    const gen = await runAgent(INPUT[c.slug], (e) => {
      if (e.type === "guide") {
        verified = e.verified;
        downgraded = e.downgraded;
      }
      if (e.type === "error") error = e.message;
      if (e.type === "stage" && e.status !== "running") console.log(`  [${e.id}] ${e.status}${e.detail ? ": " + e.detail : ""}`);
    });
    const seconds = (Date.now() - t0) / 1000;
    if (gen) await saveGenerated(`eval-${c.slug}`, { guide: gen, createdAt: new Date().toISOString(), trace: [] });

    const expected = kinds(c);
    const found = gen ? expected.filter((k) => kinds(gen).includes(k)) : [];
    const missed = expected.filter((k) => !found.includes(k));
    const extra = gen ? kinds(gen).filter((k) => !expected.includes(k)) : [];
    const managedMatch = gen ? gen.composio.managedApp === c.composio.managedApp : false;
    const notes = gen
      ? [
          missed.length ? `missed ${missed.join(", ")}` : "found every gate type",
          extra.length ? `added ${extra.join(", ")}` : "",
          managedMatch ? "" : `managed app: said ${gen.composio.managedApp}, reviewed says ${c.composio.managedApp}`,
          `${gen.paths.length} paths, ${gen.steps.length} steps (reviewed: ${c.paths.length}, ${c.steps.length})`,
        ]
          .filter(Boolean)
          .join("; ")
      : `failed: ${error}`;
    rows.push({
      app: c.name.replace(/\s*\(.*\)$/, ""),
      input: INPUT[c.slug],
      curatedTier: hardest(c),
      generatedTier: gen ? hardest(gen) : null,
      gatesExpected: expected,
      gatesFound: found,
      managedMatch,
      verified,
      downgraded,
      seconds,
      model: gen?.generation?.model ?? null,
      notes,
    });
    console.log(`  tier ${hardest(c)} / ${gen ? hardest(gen) : "failed"} · gates ${found.length}/${expected.length} · quotes ${verified}/${verified + downgraded} · ${seconds.toFixed(0)}s`);
    console.log(`  ${notes}`);
  }

  const out = join(process.cwd(), "data", "reports");
  mkdirSync(out, { recursive: true });
  writeFileSync(
    join(out, "eval.json"),
    JSON.stringify(
      {
        date: new Date().toISOString().slice(0, 10),
        method:
          "The live agent was run once on each app that has a reviewed guide, typing what a developer would type. The table compares its hardest difficulty tier and the types of approval gate it found with the reviewed guide, and counts how many of its quotes were found on the cited page.",
        rows,
      },
      null,
      2,
    ),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
