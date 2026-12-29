// Quick check that the configured Gemini model answers with schema-valid JSON.
import { readFileSync } from "node:fs";
for (const line of readFileSync(".env.local", "utf8").split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
}
import { z } from "zod";

const Out = z.object({ provider: z.string(), steps: z.array(z.object({ title: z.string(), owner: z.enum(["agent", "you"]) })) });

async function main() {
  const { generateJson, modelNames } = await import("../src/lib/agent/llm");
  console.log("models:", modelNames);
  const t = Date.now();
  const { data, info } = await generateJson(Out, "You answer in JSON.", "List 3 steps to create a GitHub OAuth App, tagging who does each.", {
    onRetry: (w) => console.log("retry:", w),
  });
  console.log(JSON.stringify(data), info, Date.now() - t, "ms");
}
main().catch((e) => {
  console.error("FAILED:", e?.status ?? "", e?.message ?? e);
  process.exit(1);
});
