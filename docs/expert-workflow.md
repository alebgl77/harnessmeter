# Expert and team workflow

Use **Harnessmeter 0.4.0** with Node ≥ 20 for the compiled npm package or Node ≥ 22.18
for direct TypeScript execution. The static audits below read local files and make no
model calls. Fetching the package with npm can require network access.

## Start from the project you want to audit

Run these commands from the repository you want to measure. Each report gets its own
file so you can compare the profiles side by side.

```sh
npx harnessmeter@0.4.0 --version
npx harnessmeter@0.4.0 --provider claude --static --project-only --out .harnessmeter/claude.html
npx harnessmeter@0.4.0 --provider codex --static --project-only --out .harnessmeter/codex.html
```

To run a reviewed source checkout, keep it outside the repository being audited.
Replace `npx harnessmeter@0.4.0` with `node /absolute/path/to/harnessmeter/src/cli.ts`.
In PowerShell, quote the path if it contains spaces.

```powershell
$harnessmeterCli = 'C:\path\to\harnessmeter\src\cli.ts'
node $harnessmeterCli --help
node $harnessmeterCli --provider claude --static --project-only --out .harnessmeter/claude.html
node $harnessmeterCli --provider codex --static --project-only --out .harnessmeter/codex.html
```

Each audit starts in the current working directory. `--provider` defaults to `claude`.
Set it explicitly in shared scripts. Run from the same repository-relative directory
on every machine. In a monorepo, audit relevant working directories separately and
give each its own baseline. A root audit can miss instructions in subdirectories.

Open the two HTML files in `.harnessmeter/`. Without `--out`, each run replaces the
default `.harnessmeter/report.html`. Search and filter the claim ledger, inspect source
file and line locations, and check the [coverage limits](#coverage-and-limits) before
choosing a budget.

`--static` never discovers or reads transcripts. `--project-only` excludes user harness
files and installed user plugins; it also excludes project-local MCP entries held in
personal `~/.claude.json`. Claude imports that escape the repository are excluded in this
mode. This gives a shared footprint for the supported repository-owned surfaces, provided
the checkout contents, working directory and tool revision match.

## Upgrade to 0.4.0

**From npm 0.3.0.** Claude Code remains the default. Pin the version in scripts before
adding new options. Older versions could silently ignore unknown flags, including
`--static`. Version 0.4.0 rejects unknown and duplicate options. Remove obsolete flags
and check that wrappers pass each option only once.

An audit with no compatible sessions used to exit `1`. It now returns a static inventory.
If a job requires session evidence, check `mode === "measured"` and `sessionCount > 0`
in the JSON, then verify the coverage of the specific metric the job consumes.
A successful exit alone cannot establish that telemetry exists.

**From a development checkout.** Keep the audited revision, directory, provider and
scope fixed. Compare the existing baseline against the new CLI before changing any
instructions. Short sections, multiline descriptions and previously missed imports
can increase the estimate. [Review a separate candidate snapshot](#review-a-baseline-update)
and approve the tool update and its baseline changes separately from instruction edits.

The [before-and-after benchmark](benchmark-0.4.0.md) uses synthetic inputs to check
inventory preparation independently of model calls and local session history.

## Establish one baseline per provider

For a **new baseline**, review the initial inventory and choose unused filenames.
`--save-baseline` replaces its destination if the file already exists.

```sh
npx harnessmeter@0.4.0 --provider claude --static --project-only --no-html --save-baseline harnessmeter.claude.json
npx harnessmeter@0.4.0 --provider codex --static --project-only --no-html --save-baseline harnessmeter.codex.json
git diff --no-index /dev/null harnessmeter.claude.json
```

The final `git diff` is a POSIX example. It normally exits `1` when it displays differences.
You can also review the JSON in an editor on any platform.
Commit both baselines with the team's chosen limits. Store shared baselines outside
`.harnessmeter/`, whose generated `.gitignore` excludes private artifacts.

Snapshots use schema version `1`, a provider, a scope (`project` or `project+user`), the
metric `estimated-resident-tokens`, a total and per-claim entries. Entries contain relative
paths, section/content hashes, estimated resident sizes, loading mode and protection
status. They contain no transcripts or raw instruction text. Relative paths and sizes still
reveal structure; hashes are not encryption or a guarantee of anonymity.

## Review a baseline update

Run the comparison on the current checkout.

```sh
npx harnessmeter@0.4.0 --provider claude --static --project-only --no-html --baseline harnessmeter.claude.json --max-tokens 8000 --max-growth 5
npx harnessmeter@0.4.0 --provider codex --static --project-only --no-html --baseline harnessmeter.codex.json --max-tokens 8000 --max-growth 5
```

`8000` and `5` are illustrative limits. They constrain estimated resident tokens, not the
whole prompt, a model's context-window limit, dollars or task success. Equality passes.
`--max-tokens` requires an integer ≥ 0; `--max-growth` requires a finite percentage ≥ 0 and
`--baseline`. A positive footprint growing from a zero baseline has unbounded growth and
fails any finite growth limit; zero to zero is 0%.

Provider or scope mismatches are errors. Comparison does not modify the input baseline.
To review a replacement, write the candidate to a different path.

```sh
npx harnessmeter@0.4.0 --provider claude --static --project-only --no-html --baseline harnessmeter.claude.json --save-baseline harnessmeter.claude.next.json
git diff --no-index harnessmeter.claude.json harnessmeter.claude.next.json
```

After review, replace the committed baseline deliberately. Reading and saving the same
path, including filesystem aliases, is rejected. An explicit `--save-baseline` writes its
snapshot even when a requested budget fails; use a separate candidate path and check the
exit code. A changed heading can appear as removal plus addition because section identity
is hashed. Body changes retain identity when the section identity stays the same.

A baseline does not capture all configuration. MCP declarations have unknown schema sizes
represented by zero resident tokens; changing an existing server's command, permissions or
arguments is not a content comparison. Review configuration and security changes separately.

## Gate changes in CI

For an npm project, add the exact version as a development dependency once and commit
the updated manifest and lockfile alongside the reviewed baselines.

```sh
npm install --save-dev --save-exact harnessmeter@0.4.0
```

In an existing GitHub Actions job, run this step after checkout, Node ≥ 20 setup
and `npm ci` with development dependencies. The example uses Bash on Linux from
the npm project root. Keep the line for each provider your team uses.

```yaml
- name: Check agent context budgets
  shell: bash
  run: |
    set -euo pipefail
    ./node_modules/.bin/harnessmeter --provider claude --static --project-only --no-html --baseline harnessmeter.claude.json --max-tokens 8000 --max-growth 5
    ./node_modules/.bin/harnessmeter --provider codex --static --project-only --no-html --baseline harnessmeter.codex.json --max-tokens 8000 --max-growth 5
```

The checks use the installed CLI without sessions, API keys or model calls. The step
stops on the first failure. Use a matrix to report each provider independently.

| Exit | Meaning | CI action |
|---|---|---|
| `0` | Audit complete, all requested limits met | Continue. An audit without limits can also succeed. |
| `1` | Invalid arguments, incompatible baseline or another error | Read stderr and fix the input or environment. |
| `2` | One or more budgets exceeded | Review the output and the changed files. JSON remains available with `--json`. |

Never regenerate accepted baselines inside the gate. That would approve the change
being checked. Protect baseline updates with the same review rules as instruction changes.

## Use JSON without confusing unknown and zero

```sh
npx harnessmeter@0.4.0 --provider codex --static --project-only --baseline harnessmeter.codex.json --max-growth 5 --json > harnessmeter-audit.json
```

`--json` emits one JSON document to stdout and skips HTML. Diagnostics go to stderr.
Shell redirection creates a file outside the tool's private directory, so review and manage
that file yourself. A budget failure still emits JSON; capture the command's exit status.

The existing analysis fields are retained with these additive CLI fields:

| Field | Contract |
|---|---|
| `schemaVersion` | `1` for this CLI envelope |
| `provider` | `claude` or `codex` |
| `mode` | `static` or `measured`; measured means sessions were read, not that every field is known |
| `baseline.comparison` | `null` or totals, growth, and `added`, `removed`, `changed` entries |
| `baseline.saved` | Whether this run explicitly saved a snapshot |
| `budget` | `passed`, `checks`, and `violations`; no requested limits means empty checks |
| `telemetryCoverage` | `status` (`full`, `partial`, `none`), known/total turns, and prefix/cache session counts |
| `spendKnown`, `cacheEconomicsKnown` | Availability indicators; `false` prohibits interpreting placeholder values as measurements |
| `absenceEvidenceKnown` | Whether the observation channel supports absence inference; this does not establish that any sessions were observed |
| `deadShareTokens` | Estimated tokens in the denominator of `deadSharePct`, excluding prose under 40 characters and commands with unobservable invocations |
| `prefixBreakdownKnown` | `false` when no compatible prompt is measured or the current inventory exceeds it; `residualTokens` must then be treated as unavailable |
| `medianCacheTurnsPerSession` | Median turns in the complete cache-compatible sessions used for savings and cache ratios |

`baseline.comparison.growthPercent` and the growth check's `actual` are `null` for unbounded
growth from zero. `harnessEstTokens` is estimated. Legacy numeric fields can contain zero
placeholders and `cacheTtl` can contain a placeholder string when unavailable: consult the
availability and coverage fields before using them. `evidence` is an object keyed by claim
ID. The analysis JSON includes local source paths and labels; it is more revealing than
the portable baseline format.

For absence claims, use `mode`, each evidence entry's `observedIn`, `evidenceFloorSessions`
and `absenceEvidenceKnown` together. A static Claude inventory can have a compatible
absence channel (`true`) but zero observed sessions; that is not evidence of non-use.

## Add observations locally

Remove `--static` to read compatible sessions for the chosen provider. With no matching
sessions, the CLI discloses its fallback and produces a static audit successfully. It does
not infer behavioral success, measured spend or absence-based demotions. `--all` widens
the session corpus, while project claims remain scoped to their own project. `--limit`
caps sessions read, newest first, and requires an integer ≥ 1 (default `400`).

Use representative sessions before deciding what a rule earns. Even a supported zero-hit
bound describes the sessions scanned, not every opportunity where a rule might apply.
Its confidence assumes independent, representative observable opportunities; correlated or
selected sessions do not establish task-quality or causal guarantees.
Prevention claims remain protected from observational demotion. A footprint reduction
should also be assessed against representative task outcomes; this tool does not yet run
controlled quality experiments.

`--t2` and `--patch` are available only for the Claude profile. Explicit `--static` rejects
both; a no-session fallback cannot create absence-based proposals or invoke T2. T2 is an
opt-in model call through a local agent and can spend quota; see [the disclosure](../SECURITY.md).
The judge CLI is separate from the transcript profile. Claude defaults to `sonnet`; a
Codex judge uses its configured default, reported as unreported, unless `--t2-model`
explicitly selects a model. The override is passed to either CLI.
Patches are proposals only, with separate project and user roots. Review the receipt and
generated skill trigger before applying the printed command; the tool never applies it.

## Coverage and limits

Both profiles use the nearest Git root through the current directory as the conservative
project instruction chain. A worktree `.git` file is recognized. Without a Git marker,
only the current directory is treated as project-owned. Ancestors outside that boundary
are not inferred, and runtime loading is not fully reconstructed.

The inventory counts every nonempty prose section. A short rule such as `Never commit secrets.`
contributes to the baseline and token budget. Sections under 40 characters after trimming
are excluded from the dead-share calculation, demotion proposals and T2 review. Positive
tool observations and prevention labels remain visible. Skill and command estimates include
indented description lines, including folded and literal blocks. This is a character estimate
for common frontmatter forms, without full YAML parsing.

Claude imports are followed up to two levels from each memory root. A file reached by
several paths counts once. A shorter path can expose more imports within the same limit.
When updating from an earlier checkout, review baseline changes on the same project revision.
Newly counted sections and descriptions can increase the estimate without a file edit.

| Surface | Claude profile | Codex profile |
|---|---|---|
| Project instructions | `CLAUDE.md`, `.claude/CLAUDE.md`, `CLAUDE.local.md` along the chain; supported prose `@` imports | First nonempty `AGENTS.override.md`, otherwise `AGENTS.md`, at each directory along the chain |
| User instructions | `CLAUDE_HOME/CLAUDE.md` (`~/.claude` by default) | `CODEX_HOME/AGENTS.override.md` or `AGENTS.md` (`~/.codex` by default) |
| Skills and agents | Current directory's `.claude/skills`, `.claude/agents`, `.claude/commands`; user equivalents and enabled installed plugin surfaces | `.agents/skills` along the project chain and `~/.agents/skills` |
| MCP inventory | Current `.mcp.json`, supported user settings and `~/.claude.json` declarations; unknown schema sizes | Not yet supported |
| Sessions | `CLAUDE_HOME/projects/**/*.jsonl`; matching current project or `--all` | `CODEX_HOME/sessions` and `archived_sessions`; exact canonical current working directory or `--all` |
| Economics | Compatible Claude usage/cache buckets; list-price estimates | Compatible token counters; no dollar prices or cache-write/TTL economics |

Claude's discovery is a conservative model, not a complete copy of its runtime loader.
Conditional rules, managed/admin settings and all runtime context injection are outside
coverage. MCP servers are declarations with unknown token sizes, not inspected live schemas.

Codex telemetry supports `event_msg` / `token_count` records with cumulative
`info.total_token_usage`. Duplicate cumulative updates are ignored. Missing usage stays
unknown; a counter reset makes subsequent usage unknown rather than counting possibly
replayed history. Forked histories (`forked_from_id` or `history_base`) and sessions spanning
multiple working directories are excluded. Records larger than 16 MiB are skipped.
Last-only usage and newer `token_usage_record` formats are unsupported. A session can still
contribute observed tool activity while its usage is unknown.

Codex skill use and tools nested inside code-mode calls are not fully attributable. Their
absence is not reliable evidence: Codex scans do not issue absence confidence or demotion
proposals. Custom TOML instruction filenames, disabled-skill settings, Codex MCP/plugins
and runtime instruction truncation are not modeled. The selected profile is a disclosed
subset of agent behavior, not a certification of the effective prompt.
