<p align="center">
  <img src="https://raw.githubusercontent.com/LexKurion/.github/main/assets/icons/deployguard-ai.svg" width="76" height="76" alt="DeployGuard AI icon" />
</p>

<h1 align="center">DeployGuard AI</h1>

<p align="center">Explainable, deterministic deployment risk scoring and YAML policy checks.</p>

<p align="center">
  <a href="https://github.com/LexKurion/deployguard-ai/actions/workflows/ci.yml"><img src="https://github.com/LexKurion/deployguard-ai/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://www.npmjs.com/package/@lexkurion/deployguard-ai"><img src="https://img.shields.io/npm/v/@lexkurion/deployguard-ai?style=flat-square&color=0ea5e9" alt="npm" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-10b981?style=flat-square" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/Node-%3E%3D22.18-1d4ed8?style=flat-square&logo=node.js&logoColor=white" alt="Node >=22.18" />
  <img src="https://img.shields.io/badge/Dependencies-0%20runtime-0f172a?style=flat-square" alt="Zero Dependencies" />
  <a href="https://github.com/sponsors/lexkurion"><img src="https://img.shields.io/badge/Sponsor-LexKurion-ea4aaa?style=flat-square&logo=githubsponsors&logoColor=white" alt="Sponsor LexKurion" /></a>
</p>

---


### Run instantly with `npx`

```bash
npx -y @lexkurion/deployguard-ai --help
```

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

The JSON input accepts `migrations` (SQL strings), `featureFlags` (name, enabled, rolloutPercent), `ci` (passed and failedChecks), `infrastructureChanges` (change descriptions), and `incidents` (severity, resolved, ageDays, summary). A flag with `enabled: false` counts as 0%, and an incident without `ageDays` counts as recent. The result includes `score` (0–100), `decision`, individual signals, warnings, and blockers. A blocked deployment exits `1`; malformed input exits `2`.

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

---

## Part of the LexKurion Open-Source Suite

Built by **[LexKurion Technology](https://lexkurion.com)** — zero-dependency, MIT-licensed production infrastructure.

- Browse all 12 tools: **[github.com/LexKurion](https://github.com/LexKurion)** · **[lexkurion.com/open-source.html](https://lexkurion.com/open-source.html)**
- Back ongoing maintenance: **[GitHub Sponsors](https://github.com/sponsors/lexkurion)**
