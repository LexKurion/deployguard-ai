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

test("audit findings: missed SQL, disabled flags, undated incidents, bad input and YAML comments", () => {
  for (const sql of ["TRUNCATE users;", "DROP DATABASE prod;", "ALTER TABLE u DROP email;"]) {
    assert.equal(analyzeDeployment({ ci: { passed: true }, migrations: [sql] }).score, 35, sql);
  }
  for (const sql of ["ALTER TABLE u ALTER c DROP NOT NULL;", "ALTER TABLE u DROP CONSTRAINT k;", "ALTER TABLE u ALTER c DROP DEFAULT;"]) {
    assert.equal(analyzeDeployment({ ci: { passed: true }, migrations: [sql] }).score, 0, sql);
  }
  assert.equal(analyzeDeployment({ ci: { passed: true }, featureFlags: [{ name: "f", enabled: false, rolloutPercent: 100 }] }).score, 0);
  assert.equal(analyzeDeployment({ ci: { passed: true }, incidents: [{ severity: "critical" }] }).score, 20);
  for (const bad of [[], { migrations: "DROP TABLE users" }, { ci: { passed: "false" } }, { incidents: [{}] }]) {
    assert.throws(() => analyzeDeployment(bad as never), /Invalid deployment input/, JSON.stringify(bad));
  }
  assert.deepEqual(parseYamlPolicy("# team policy\nblockRiskScore: 90 # strict"), { blockRiskScore: 90 });
});
