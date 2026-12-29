// Validates every library guide: schema first, then cross-references.
// Usage: npm run validate            (all guides)
//        npm run validate -- google  (one guide by file name)
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Guide } from "../src/lib/schema";
import { checkConsistency, checkIntegrity, evidenceCounts } from "../src/lib/integrity";

const dir = join(process.cwd(), "data", "guides");
const only = process.argv[2];
const files = readdirSync(dir).filter((f) => f.endsWith(".json") && (!only || f.startsWith(only)));
let failed = 0;

for (const file of files) {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(join(dir, file), "utf8"));
  } catch (e) {
    console.log(`✗ ${file}: invalid JSON (${(e as Error).message})`);
    failed++;
    continue;
  }
  const parsed = Guide.safeParse(raw);
  if (!parsed.success) {
    console.log(`✗ ${file}: schema`);
    for (const issue of parsed.error.issues.slice(0, 15)) {
      console.log(`    ${issue.path.join(".")}: ${issue.message}`);
    }
    failed++;
    continue;
  }
  const issues = checkIntegrity(parsed.data);
  const counts = evidenceCounts(parsed.data);
  const warnings = checkConsistency(parsed.data);
  if (issues.length) {
    console.log(`✗ ${file}: ${issues.length} integrity issue(s)`);
    for (const i of issues.slice(0, 20)) console.log(`    ${i.where}: ${i.problem}`);
    failed++;
  } else {
    console.log(
      `✓ ${file}  paths=${parsed.data.paths.length} steps=${parsed.data.steps.length} sources=${parsed.data.sources.length} evidence=${JSON.stringify(counts)}`,
    );
    for (const w of warnings) console.log(`    warning ${w.where}: ${w.problem}`);
  }
}
if (!files.length) console.log("no guides found");
process.exit(failed ? 1 : 0);
