<p align="center">
  <img src="assets/banner.svg" alt="harnessmeter" width="100%">
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/harnessmeter"><img src="https://img.shields.io/npm/v/harnessmeter?style=flat-square&color=E0A93B&label=npm" alt="npm"></a>
  <a href="https://github.com/alebgl77/harnessmeter/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/alebgl77/harnessmeter/ci.yml?branch=main&style=flat-square&label=ci" alt="ci"></a>
  <img src="https://img.shields.io/badge/status-early-B8873B?style=flat-square" alt="status: early">
  <img src="https://img.shields.io/node/v/harnessmeter?style=flat-square&color=4E9A6B&label=node" alt="node">
  <img src="https://img.shields.io/badge/license-MIT-4E9A6B?style=flat-square" alt="license: MIT">
  <img src="https://img.shields.io/badge/dependencies-0-4E9A6B?style=flat-square" alt="zero dependencies">
  <img src="https://img.shields.io/badge/api_keys-zero-4E9A6B?style=flat-square" alt="zero api keys">
  <img src="https://img.shields.io/badge/T0%2FT1-local-4E9A6B?style=flat-square" alt="T0/T1: local">
</p>

---

**Check how a pull request changes the instructions your coding agents carry.**
Harnessmeter inventories Claude Code and Codex instructions, estimates their
resident token footprint and can fail CI when a change exceeds your team's budget.

```sh
npx harnessmeter@0.4.0 --static --project-only
```

Run this in your repository with Node 20 or newer. Open `.harnessmeter/report.html`
to see the inventory. Add `--provider codex` to audit that profile separately.

## A pull request adds a reranker checklist

A retrieval team allows 10% growth over a baseline of 220 estimated tokens.
Adding the checklist to `CLAUDE.md` takes the project over the limit of 242.
Moving it to an on-demand skill keeps the access rules in place. Only the skill
name and description count toward the resident estimate.

![Three CLI runs. The baseline is 220 estimated tokens. The inline checklist fails at 339. An on-demand skill passes at 237.](https://raw.githubusercontent.com/alebgl77/harnessmeter/v0.4.0/assets/ci-budget.gif)

| Change in the sample project | Estimated resident tokens | Growth | CLI exit |
|---|---:|---:|---|
| Save the baseline | 220 | — | `0` |
| Add the checklist inline | 339 | +54.1% | `2` · over budget |
| Move the same checklist to a skill | 237 | +7.7% | `0` · within budget |

Run `npm run --silent demo` in the [0.4.0 source checkout](https://github.com/alebgl77/harnessmeter/tree/v0.4.0)
to reproduce the animation's numbers. The [demo script](https://github.com/alebgl77/harnessmeter/blob/v0.4.0/scripts/demo.mjs) creates a temporary
project and runs the CLI three times. It uses no sessions or model calls.
Test the skill on representative tasks before adopting the change. The budget
measures estimated size and cannot establish retrieval quality or financial savings.

## Before and after

On one Windows machine, the median time to prepare a synthetic 2,000-section
instruction file fell from **1,000.99 ms in 0.3.0 to 21.93 ms in 0.4.0**.
At 20 sections the medians were 3.74 ms and 3.77 ms. The benchmark checks
that both versions extract the same sections. It times only warm `prepare(cwd)` calls.

Run `npm run --silent bench:compare` from the 0.4.0 checkout with the v0.3.0
tag available locally. See the [method and raw samples](docs/benchmark-0.4.0.md).

## Choose a distribution

| Distribution | How to run | Node |
|---|---|---|
| [npm package](https://www.npmjs.com/package/harnessmeter/v/0.4.0) | `npx harnessmeter@0.4.0` | ≥ 20 |
| Source checkout | `node /path/to/harnessmeter/src/cli.ts` | ≥ 22.18 |

Both support static audits, CI budgets and analysis of compatible local sessions.
See the [migration guide](docs/expert-workflow.md#upgrade-to-040) if upgrading from 0.3.0.

**Offline by default.** T0/T1 analysis stays local. Installing with npm can require
network access. Optional `--t2` review sends claim text and a shape-only session digest
through your agent CLI to its model provider. See [the disclosure](#t2-uses-your-quota).

## Run it

```sh
npx harnessmeter@0.4.0 --static --project-only                  # Claude inventory, no sessions
npx harnessmeter@0.4.0 --provider codex --static --project-only # Codex inventory, no sessions
npx harnessmeter@0.4.0 --provider claude                        # compatible local Claude sessions
npx harnessmeter@0.4.0 --provider codex                         # compatible local Codex sessions
npx harnessmeter@0.4.0 --help
```

By default, a run writes `.harnessmeter/report.html`. `--json` prints JSON instead of
writing HTML; `--no-html` keeps terminal output only. T0/T1 read local files and make no
network or model calls. With no matching sessions, a run succeeds as an explicitly
labelled static audit: behavioral evidence and measured economics remain unavailable.

## Make instruction changes reviewable

Run these commands from the same directory before and after the change.

```sh
npx harnessmeter@0.4.0 --static --project-only --save-baseline harnessmeter.claude.json
npx harnessmeter@0.4.0 --static --project-only --baseline harnessmeter.claude.json --max-tokens 8000 --max-growth 5
```

The limits here are examples, not recommended universal budgets. Choose them with your
team. Use a separate baseline with `--provider codex` for Codex; profiles are never added
together as if both agents loaded the same instructions.

The comparison shows added, removed and changed blocks with estimated token deltas. It
uses portable relative paths and hashes instead of instruction text or transcripts.
`--project-only` excludes personal configuration, including project-local MCP entries
stored in `~/.claude.json`, so those entries cannot affect a team baseline.

| Exit | Meaning |
|---|---|
| `0` | Analysis completed; any requested budgets passed |
| `1` | Invalid arguments, incompatible baseline or another error |
| `2` | At least one requested budget was exceeded; the report is still available |

`--max-tokens` accepts an integer ≥ 0. `--max-growth` accepts a percentage ≥ 0 and requires
`--baseline`. Reading and saving the same baseline path in one run is rejected.

See the [expert and team workflow](docs/expert-workflow.md) for onboarding, CI, JSON fields,
baseline review and provider coverage. A baseline is a footprint snapshot, **not a full
configuration or security audit**: MCP schema sizes are unknown and recorded as zero, and
configuration contents are not compared.

## Explore the report

<p align="center">
  <img src="assets/report.svg" alt="Illustrative harnessmeter report" width="100%">
</p>

<p align="center"><sub>Synthetic illustration, not a real measurement or a screenshot of the current interface.</sub></p>

The self-contained HTML report provides search by label or source, kind and verdict
filters, token/name sorting, source file and line locations, and proposal receipts. Baseline
changes and budget results appear alongside the analysis. All claims remain available
without JavaScript; search, filters and sorting run locally in the browser.

Reports show measured subtotals when telemetry is incomplete. An unknown value is not
displayed as a free bill or proof that an instruction was unused. Reports and JSON can
expose local paths and harness structure: review them before sharing.

Short instructions count toward budgets. Sections under 40 characters stay out of
demotion proposals and paid review. The dead-share calculation excludes those sections
and commands whose invocations cannot be observed.
When today's estimated inventory exceeds the historical first-turn prompt, the report
discloses the mismatch instead of drawing a prefix breakdown above 100%. Estimated token
savings are not financial payback or a guarantee of better task performance.

Report colors and SVG artwork share `src/report-theme.ts`. After changing the palette,
run `npm run assets`; CI checks that the SVGs remain in sync. The social PNG is a raster
export of `assets/social-preview.svg` and must be refreshed when that source changes.

## What is measured

Per-claim token sizes are estimates at roughly **3.8 characters per token**. Skills contribute
their estimated frontmatter description to the resident inventory; their full body is
on-demand. The first-turn prompt, when available, is an **upper bound** on the resident
prefix because it also contains the opening user message. The unattributed remainder has
no measured decomposition.

Claude's supported usage records supply token counts and cache-write TTL buckets. The
pricing model uses `1.25×` for 5-minute writes, `2×` for 1-hour writes and `0.1×` for reads,
with per-session prefix-write counts derived from those records. Dollar figures are
**API-equivalent list-price estimates**, not subscription spend; unknown model rates are
disclosed. Multiplying resident tokens by turns, or assuming only one cache write per
session, loses this distinction.

Codex's supported cumulative usage records are differenced, with duplicate counters
ignored. **Codex dollar prices, cache-write TTLs and cache-based savings are unavailable**;
Claude's economics are never applied to them. Unsupported or incomplete records preserve
unknown states. See [coverage and limits](docs/expert-workflow.md#coverage-and-limits).

## Evidence before action

| Tier | Evidence | Availability |
|---|---|---|
| T0 | File inventory and presence attribution where the session format supports it | Local |
| T1 | Mechanically observable tool/command activity | Local; provider coverage matters |
| T2 | Judgement from claim text and a shape-only session digest | Claude profile, explicit opt-in |
| T3 | Natural experiment | Claim dating by git exists; causal inference is not implemented |
| T4 | Field randomisation | Planned |

Silence is not proof of uselessness. Verdicts carry the evidence tier and sample behind
them; applicable zero-observation claims carry a 95% upper bound. Claims are evaluated
against sessions in scope and dated from git history where possible, otherwise from file
modification time. Static audits produce no absence-based demotion proposals. Incomplete
Codex skill and code-mode attribution also prevents absence confidence and demotions.

### T2 uses your quota

For a measured Claude-profile audit, `--t2` asks a detected local agent CLI (`claude` or
`codex`) to judge eligible unproven claims. Choosing the CLI used for judgement is separate
from choosing the transcript provider. The Codex **profile** currently rejects `--t2`.

T2 sends claim text and sampled turn counts/tool-call tallies to that CLI and its model
provider. It does not send transcript message text, full source files or session paths as
separate context. Claim text can itself contain sensitive information or paths. The local
agent may also load its own configuration and context. Read the disclosure before
confirming; `--yes` explicitly skips confirmation. No API key is held by harnessmeter.

Claims requiring wording or tone evidence cannot be judged from that digest and return
`unjudgeable`. T2 cost and usage are reported when supplied by the CLI; missing figures and
the CLI's underlying network-call count remain unknown. See [SECURITY](SECURITY.md).

### Demote only after review

On a measured Claude-profile run, `--patch` writes candidate demotions as unified diffs in
`.harnessmeter/`. It never applies them. Project and user rules produce separate patches,
with the correct apply directory printed next to each. Codex rejects `--patch`, and
explicit `--static` rejects both `--patch` and `--t2`.

A proposed demotion moves an always-on section into a skill. **Review the generated skill
description:** it is the part the agent sees before deciding to load the body. The generated
heading and opening sentence are a draft, not proof that the new trigger preserves intent.
Review the diff, apply the printed `git -C <root> apply <patch>` command, and use
`git apply -R` from the same root to reverse it. Changed source sections, existing target
skills and unsafe paths are refused.

**Prevention rules are protected.** A rule such as “never commit a secret” can appear quiet
because it works. Claims classified as prevention are excluded from observational
demotion; classification is heuristic and should be disputed when wrong.

## Where it fits

Context profilers and instruction linters already exist. Direct comparators include
[ctxlint](https://github.com/tqakdev/ctxlint),
[agnix](https://github.com/agent-sh/agnix) and
[agenteval](https://github.com/lukasmetzler/agenteval). Adjacent tools include
[ccusage](https://ccusage.com/guide/) for local usage reporting,
[Promptfoo](https://www.promptfoo.dev/docs/integrations/ci-cd/) for evaluation gates and
[Langfuse](https://langfuse.com/docs/evaluation/overview) for traces and experiments.

harnessmeter focuses on the combination of local footprint review, conservative session
evidence, prevention protection and reviewable demotions. That is a product focus, not a
claim of universal superiority. The [comparison](docs/comparison.md) distinguishes
documented capabilities from untested hypotheses.

## Project

| | |
|---|---|
| [Expert workflow](docs/expert-workflow.md) | Onboarding, CI, JSON and coverage limits |
| [Comparison](docs/comparison.md) | Direct and adjacent tools, with primary sources |
| [CONTRIBUTING](CONTRIBUTING.md) | Measurement disputes, contribution priorities and checks |
| [Measurement dispute](https://github.com/alebgl77/harnessmeter/issues/new?template=measurement_dispute.yml) | Challenge a verdict without publishing private transcripts |
| [SECURITY](SECURITY.md) | Reads, writes, sharing and T2 disclosure |
| [CHANGELOG](CHANGELOG.md) | Released changes and unreleased work |

Development requires Node ≥ 22.18:

```sh
node src/cli.ts --static --project-only
node --test "test/*.test.ts"
npm ci                          # development tools and compiled build
npm run typecheck
npm run build                   # produces the publishable JavaScript
```

The tests and source CLI have no install requirement. CI covers Linux, macOS and Windows
on Node 22.18 and 24, plus compiled-package installation on Node 20 and 24. A source check
alone does not establish that a new release is ready; the built tarball must also pass.

## License

MIT
