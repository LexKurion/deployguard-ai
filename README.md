# DeployGuard AI

Explainable, deterministic deployment risk checks for migration scripts, feature flag rollouts, CI, infrastructure diffs, and recent unresolved incidents. It does not make an opaque model call: every score is a sum of printed evidence signals.

## Install

```sh
npm install
npm run build
```

Run directly after building with `node bin/deployguard-ai.ts`.

## Usage

```sh
deployguard-ai analyze fixtures/deployment.example.json --policy fixtures/policy.example.yaml --json
```

The JSON input accepts `migrations` (SQL strings), `featureFlags` (name, enabled, rolloutPercent), `ci` (passed and failedChecks), `infrastructureChanges` (change descriptions), and `incidents` (severity, resolved, ageDays, summary). The result includes `score` (0–100), `decision`, individual signals, warnings, and blockers. A blocked deployment exits `1`; malformed input exits `2`.

## Configuration

YAML policy currently supports these validated scalar options:

```yaml
blockOnFailedCi: true
blockRiskScore: 70
highRolloutPercent: 75
recentIncidentDays: 7
```

## Roadmap

- Native Terraform plan and migration-file adapters
- Named reusable policies and per-rule weights
- GitHub deployment protection rule integration
