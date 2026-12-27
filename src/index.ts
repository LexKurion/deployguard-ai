export interface DeploymentInput {
  migrations?: string[];
  featureFlags?: Array<{ name: string; enabled?: boolean; rolloutPercent?: number }>;
  ci?: { passed?: boolean; failedChecks?: string[] };
  infrastructureChanges?: string[];
  incidents?: Array<{ severity: string; resolved?: boolean; ageDays?: number; summary?: string }>;
}
export interface DeployPolicy {
  blockOnFailedCi: boolean;
  blockRiskScore: number;
  highRolloutPercent: number;
  recentIncidentDays: number;
}
export interface RiskSignal { source: string; detail: string; points: number; severity: "warning" | "blocking" }
export interface RiskReport {
  score: number;
  decision: "allow" | "warn" | "block";
  signals: RiskSignal[];
  warnings: string[];
  blockers: string[];
}

export const defaultPolicy: DeployPolicy = {
  blockOnFailedCi: true, blockRiskScore: 70, highRolloutPercent: 75, recentIncidentDays: 7
};

export function parseYamlPolicy(text: string): Partial<DeployPolicy> {
  const policy: Partial<DeployPolicy> = {};
  for (const [lineIndex, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.replace(/(^|\s+)#.*$/, "").trim();
    if (!line || line.endsWith(":")) continue;
    const match = /^([A-Za-z][A-Za-z0-9]*):\s*(.+)$/.exec(line);
    if (!match) throw new Error(`Invalid YAML policy at line ${lineIndex + 1}`);
    const [, key, value] = match;
    if (key === "blockOnFailedCi") {
      if (!["true", "false"].includes(value!)) throw new Error("blockOnFailedCi must be true or false");
      policy.blockOnFailedCi = value === "true";
    } else if (key === "blockRiskScore" || key === "highRolloutPercent" || key === "recentIncidentDays") {
      const number = Number(value);
      if (!Number.isInteger(number) || number < 0) throw new Error(`${key} must be a non-negative integer`);
      policy[key] = number;
    } else {
      throw new Error(`Unsupported policy key "${key}"`);
    }
  }
  return policy;
}

// A wrong type must not read as "no risk", so reject it instead of scoring it.
function validateInput(input: unknown): void {
  const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
  const check = (ok: boolean, field: string) => {
    if (!ok) throw new Error(`Invalid deployment input: ${field}`);
  };
  const optional = (v: unknown, type: "boolean" | "number" | "string") => v === undefined || typeof v === type;
  const strings = (v: unknown) => v === undefined || (Array.isArray(v) && v.every(item => typeof item === "string"));
  const objects = (v: unknown, valid: (item: Record<string, unknown>) => boolean) =>
    v === undefined || (Array.isArray(v) && v.every(item => isObject(item) && valid(item)));

  check(isObject(input), "expected a JSON object");
  const { migrations, featureFlags, ci, infrastructureChanges, incidents } = input as Record<string, unknown>;
  check(strings(migrations), "migrations must be an array of strings");
  check(strings(infrastructureChanges), "infrastructureChanges must be an array of strings");
  check(ci === undefined || (isObject(ci) && optional(ci.passed, "boolean") && strings(ci.failedChecks)),
    "ci needs a boolean passed and a string array failedChecks");
  check(objects(featureFlags, f => typeof f.name === "string" && optional(f.enabled, "boolean") && optional(f.rolloutPercent, "number")),
    "featureFlags entries need a string name, boolean enabled and numeric rolloutPercent");
  check(objects(incidents, i => typeof i.severity === "string" && optional(i.resolved, "boolean") && optional(i.ageDays, "number")),
    "incidents entries need a string severity, boolean resolved and numeric ageDays");
}

export function analyzeDeployment(input: DeploymentInput, overrides: Partial<DeployPolicy> = {}): RiskReport {
  validateInput(input);
  const policy = { ...defaultPolicy, ...overrides };
  const signals: RiskSignal[] = [];
  const add = (source: string, detail: string, points: number, severity: RiskSignal["severity"] = "warning") => {
    signals.push({ source, detail, points, severity });
  };
  for (const migration of input.migrations ?? []) {
    if (/\b(?:DROP\s+(?:TABLE|COLUMN|SCHEMA|DATABASE)|TRUNCATE|DELETE\s+FROM)\b/i.test(migration)
      // PostgreSQL lets ALTER TABLE drop a column without the COLUMN keyword.
      || /\bALTER\s+TABLE\b[^;]*?\bDROP\b(?!\s+(?:CONSTRAINT|NOT\s+NULL|DEFAULT|EXPRESSION|IDENTITY)\b)/i.test(migration)) {
      add("migration", `Destructive database operation: ${migration.slice(0, 140)}`, 35);
    } else if (/\bALTER\s+TABLE\b/i.test(migration) && /\bNOT\s+NULL\b/i.test(migration.replace(/\bDROP\s+NOT\s+NULL\b/gi, "")) && !/\bDEFAULT\b/i.test(migration)) {
      add("migration", `Required column without a default may lock or fail: ${migration.slice(0, 140)}`, 20);
    }
  }
  for (const flag of input.featureFlags ?? []) {
    const rollout = flag.enabled === false ? 0 : flag.rolloutPercent ?? (flag.enabled ? 100 : 0);
    if (rollout >= policy.highRolloutPercent) {
      add("feature-flag", `${flag.name} rollout is ${rollout}%`, 15);
    }
  }
  if (input.ci?.passed === false || (input.ci?.failedChecks?.length ?? 0) > 0) {
    const failed = input.ci?.failedChecks?.join(", ") || "CI reported failure";
    add("ci", `Failed checks: ${failed}`, 40, policy.blockOnFailedCi ? "blocking" : "warning");
  } else if (input.ci?.passed === undefined) {
    add("ci", "No CI result supplied", 10);
  }
  for (const change of input.infrastructureChanges ?? []) {
    if (/\b(?:destroy|delete|replace|force[- ]new|remove)\b/i.test(change)) {
      add("infrastructure", `Potentially destructive infrastructure change: ${change.slice(0, 140)}`, 25);
    }
  }
  for (const incident of input.incidents ?? []) {
    if (!incident.resolved && (incident.ageDays ?? 0) <= policy.recentIncidentDays
      && /critical|high|sev[- ]?1|sev[- ]?2/i.test(incident.severity)) {
      add("incident", `Recent unresolved ${incident.severity} incident${incident.summary ? `: ${incident.summary}` : ""}`, 20);
    }
  }
  const score = Math.min(100, signals.reduce((total, signal) => total + signal.points, 0));
  const blockers = signals.filter(signal => signal.severity === "blocking").map(signal => signal.detail);
  if (score >= policy.blockRiskScore) blockers.push(`Risk score ${score} meets blocking threshold ${policy.blockRiskScore}`);
  const warnings = signals.filter(signal => signal.severity === "warning").map(signal => signal.detail);
  return { score, decision: blockers.length ? "block" : warnings.length ? "warn" : "allow", signals, warnings, blockers };
}
