import { readFile } from "node:fs/promises";
import { flagValue, parseFlags, writeJson } from "./core.ts";
import { analyzeDeployment, parseYamlPolicy, type DeploymentInput } from "./index.ts";

export async function main(args = process.argv.slice(2)): Promise<void> {
  const { positional, flags } = parseFlags(args);
  if (!positional[0] || positional[0] === "help" || flags.has("help")) {
    process.stdout.write("Usage: deployguard-ai analyze deploy.json [--policy policy.yaml] [--json]\n");
    return;
  }
  if (positional[0] !== "analyze" || !positional[1]) throw new Error("Expected: deployguard-ai analyze deploy.json");
  const input = JSON.parse(await readFile(positional[1], "utf8")) as DeploymentInput;
  const policyPath = flagValue(flags, "policy");
  const policy = policyPath ? parseYamlPolicy(await readFile(policyPath, "utf8")) : {};
  const report = analyzeDeployment(input, policy);
  if (flags.has("json")) writeJson(report);
  else {
    process.stdout.write(`Decision: ${report.decision.toUpperCase()} (risk ${report.score}/100)\n`);
    for (const signal of report.signals) process.stdout.write(`- ${signal.severity}: ${signal.detail} (+${signal.points})\n`);
  }
  if (report.decision === "block") process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 2;
  });
}
