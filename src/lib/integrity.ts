import type { Guide, Evidence } from "./schema";

export type IntegrityIssue = { where: string; problem: string };

/**
 * Checks that go beyond the schema: every id a guide refers to must exist,
 * and an evidence label can't claim more than its sources support.
 * Used by `npm run validate` for library guides and by the live agent
 * before it hands a generated guide to the UI.
 */
export function checkIntegrity(g: Guide): IntegrityIssue[] {
  const issues: IntegrityIssue[] = [];
  const sourceIds = new Set(g.sources.map((s) => s.id));
  const gateIds = new Set(g.gates.map((x) => x.id));
  const pathIds = new Set(g.paths.map((p) => p.id));
  const kindById = new Map(g.sources.map((s) => [s.id, s.kind]));
  const testIds = new Set((g.tests ?? []).map((t) => t.id));

  const checkEvidence = (where: string, e: Evidence) => {
    for (const id of e.sourceIds) {
      if (!sourceIds.has(id)) issues.push({ where, problem: `unknown source id "${id}"` });
    }
    if (e.level !== "unverified" && e.sourceIds.length === 0) {
      issues.push({ where, problem: `level "${e.level}" but no sources` });
    }
    const kinds = e.sourceIds.map((id) => kindById.get(id));
    if (e.level === "official" && !kinds.includes("official")) {
      issues.push({ where, problem: `labelled official but no official source cited` });
    }
    if (e.level === "tested") {
      if (!e.testIds?.length) issues.push({ where, problem: `labelled tested but no test record cited` });
      e.testIds?.forEach((id) => {
        if (!testIds.has(id)) issues.push({ where, problem: `unknown test id "${id}"` });
      });
    }
    if (e.level !== "unverified" && e.level !== "tested" && !e.quote) {
      issues.push({ where, problem: `no supporting quote` });
    }
  };
  const checkEstimate = (where: string, est?: { range: { min: number; max: number } | null; basis: string }) => {
    if (!est) return;
    if (est.range && est.range.min > est.range.max) issues.push({ where, problem: "min greater than max" });
    if (est.basis === "unknown" && est.range) issues.push({ where, problem: "basis unknown but a range is given" });
    if (est.basis !== "unknown" && !est.range) issues.push({ where, problem: `basis ${est.basis} but no range` });
  };

  if (!pathIds.has(g.defaultPathId)) issues.push({ where: "defaultPathId", problem: "not a path id" });
  checkEvidence("composio", g.composio.evidence);
  g.paths.forEach((p) => {
    checkEvidence(`path ${p.id}`, p.evidence);
    p.gateIds.forEach((id) => {
      if (!gateIds.has(id)) issues.push({ where: `path ${p.id}`, problem: `unknown gate "${id}"` });
    });
    checkEstimate(`path ${p.id} effort`, p.effort);
    checkEstimate(`path ${p.id} wait`, p.wait);
  });
  g.gates.forEach((x) => {
    checkEvidence(`gate ${x.id}`, x.evidence);
    checkEstimate(`gate ${x.id} wait`, x.wait);
  });
  g.steps.forEach((s) => {
    checkEvidence(`step ${s.id}`, s.evidence);
    s.pathIds?.forEach((id) => {
      if (!pathIds.has(id)) issues.push({ where: `step ${s.id}`, problem: `unknown path "${id}"` });
    });
  });
  g.requirements.forEach((r, i) => checkEvidence(`requirement ${i}`, r.evidence));
  g.gotchas.forEach((x, i) => checkEvidence(`gotcha ${i}`, x.evidence));
  g.blockers.forEach((x, i) => checkEvidence(`blocker ${i}`, x.evidence));
  g.conflicts?.forEach((c, i) =>
    c.positions.forEach((p) =>
      p.sourceIds.forEach((id) => {
        if (!sourceIds.has(id)) issues.push({ where: `conflict ${i}`, problem: `unknown source "${id}"` });
      }),
    ),
  );
  g.reviewLog?.forEach((r, i) =>
    r.sourceIds.forEach((id) => {
      if (!sourceIds.has(id)) issues.push({ where: `reviewLog ${i}`, problem: `unknown source "${id}"` });
    }),
  );
  if (g.status !== "reviewed" && !g.generation) issues.push({ where: "generation", problem: "generated guide without generation info" });
  return issues;
}

/** Count claims by evidence level, for the guide header and the library stats. */
export function evidenceCounts(g: Guide): Record<Evidence["level"], number> {
  const counts = { tested: 0, official: 0, vendor: 0, community: 0, unverified: 0 };
  const all: Evidence[] = [
    g.composio.evidence,
    ...g.paths.map((p) => p.evidence),
    ...g.gates.map((x) => x.evidence),
    ...g.steps.map((s) => s.evidence),
    ...g.requirements.map((r) => r.evidence),
    ...g.gotchas.map((x) => x.evidence),
    ...g.blockers.map((x) => x.evidence),
  ];
  for (const e of all) counts[e.level]++;
  return counts;
}

const MINUTES = { minutes: 1, hours: 60, days: 60 * 8, weeks: 60 * 40 } as const; // working time

/**
 * Soft checks that don't block a guide but usually mean an estimate is off.
 * Added after the fact-check found effort ranges that didn't match the guide's own step times.
 */
export function checkConsistency(g: Guide): IntegrityIssue[] {
  const warnings: IntegrityIssue[] = [];
  for (const p of g.paths) {
    const steps = g.steps.filter((s) => (!s.pathIds || s.pathIds.includes(p.id)) && s.time);
    if (steps.length < 3 || !p.effort.range) continue;
    const lo = steps.reduce((n, s) => n + s.time!.min * MINUTES[s.time!.unit], 0);
    const hi = steps.reduce((n, s) => n + s.time!.max * MINUTES[s.time!.unit], 0);
    const eLo = p.effort.range.min * MINUTES[p.effort.range.unit];
    const eHi = p.effort.range.max * MINUTES[p.effort.range.unit];
    if (eHi < lo * 0.75 || eLo > hi * 1.25) {
      const h = (m: number) => (m >= 120 ? `${Math.round(m / 6) / 10}h` : `${Math.round(m)}m`);
      warnings.push({
        where: `paths[${p.id}].effort`,
        problem: `says ${h(eLo)}–${h(eHi)} but its ${steps.length} timed steps add up to ${h(lo)}–${h(hi)}`,
      });
    }
  }
  return warnings;
}
