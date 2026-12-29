// Stage list shared by the agent (server) and the progress UI (browser).
export type StageId = "docs" | "official" | "community" | "probe" | "write" | "check";

export const STAGES: { id: StageId; label: string }[] = [
  { id: "docs", label: "Find the developer docs" },
  { id: "official", label: "Read the official pages" },
  { id: "community", label: "Read vendor and community reports" },
  { id: "probe", label: "Probe the live OAuth endpoints" },
  { id: "write", label: "Write the guide" },
  { id: "check", label: "Check every claim against the pages read" },
];
