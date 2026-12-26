import test from "node:test";
import assert from "node:assert/strict";
import { analyzeDeployment, parseYamlPolicy } from "../src/index.ts";

test("scores migration, CI, infrastructure, flags, and recent incidents with explanations", () => {
  const result = analyzeDeployment({
    migrations: ["DROP TABLE customers"],
    featureFlags: [{ name: "checkout-v2", rolloutPercent: 90 }],
    ci: { passed: false, failedChecks: ["integration"] },
    infrastructureChanges: ["destroy database cluster"],
    incidents: [{ severity: "SEV-1", ageDays: 2, resolved: false }]
  });
  assert.equal(result.decision, "block");
  assert.equal(result.score, 100);
  assert.ok(result.signals.some(signal => signal.source === "migration"));
  assert.ok(result.blockers.some(detail => detail.includes("integration")));
});

test("parses YAML policy scalars and applies warning-only failed CI", () => {
  const policy = parseYamlPolicy("blockOnFailedCi: false\nblockRiskScore: 90\nhighRolloutPercent: 80\nrecentIncidentDays: 2\n");
  const report = analyzeDeployment({ ci: { passed: false } }, policy);
  assert.equal(report.decision, "warn");
  assert.throws(() => parseYamlPolicy("unknownPolicy: yes"), /Unsupported policy key/);
});
