/** Reproduce the three CLI runs in the animated example without touching a real project. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../src/cli.ts', import.meta.url));
const instructions = `# Retrieval API
Start with the failing query and the document IDs returned by the retriever.
Trace the request through the index, reranker and citation formatter.
Use the local fixture index for tests. Keep query IDs stable across runs so
reviewers can compare the same inputs before and after the change.

# Access control
Never return a document that the caller cannot open. Check the tenant and
document permissions before ranking candidates. Redact personal data from
diagnostic traces and keep raw queries out of pull requests.

# Tests
Run npm test before pushing. For a retrieval change, include a case with no
matches, a case with a restricted document and a case with duplicate sources.
Keep the expected citations in the fixture beside the query. If the results
change, explain the difference and link the failing case in the review.
`;
const checklist = `# Reranker evaluation
Freeze the corpus and query set. Record the model revision and retrieval depth.
Run both rankers over the same candidates and capture recall at ten,
reciprocal rank, p95 latency and the number of uncited claims.
Group regressions by query type. For each new miss, compare the top ten
results and identify the first relevant source that fell below the cutoff.
Attach the summary and three representative failures to the pull request.
`;
const skill = '---\nname: rerank\ndescription: Evaluate changes to the retrieval reranker.\n---\n' + checklist;
const limit = 10;
const cwd = realpathSync(mkdtempSync(join(tmpdir(), 'hm-demo-')));
const memory = join(cwd, 'CLAUDE.md');
const baseline = join(cwd, 'base.json');

function audit(stage, expectedExit, ...options) {
  const args = ['--static', '--project-only', '--json', ...options];
  const run = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8', timeout: 30000 });
  if (run.error) throw run.error;
  assert.equal(run.status, expectedExit, run.stderr);
  const result = JSON.parse(run.stdout);
  assert.equal(result.mode, 'static');
  assert.equal(result.sessionCount, 0);
  assert.equal(result.cost.modelCalls, 0);
  assert.equal(result.cost.networkCalls, 0);
  assert.equal(result.budget.passed, expectedExit === 0);
  assert.ok(result.claims.some((claim) => claim.protected && claim.label.endsWith('Access control')));
  const comparison = result.baseline.comparison;
  return {
    stage, args, exit: run.status, estimatedTokens: result.harnessEstTokens,
    delta: comparison?.deltaTokens ?? 0, growthPercent: comparison?.growthPercent ?? 0,
    added: comparison?.added.map(({ path, tokens }) => ({ path, tokens })) ?? [],
    sections: result.claims.map(({ label, alwaysOnTokens }) => ({ label, tokens: alwaysOnTokens })),
  };
}

try {
  // Keep the example isolated even when the OS temp directory is in a repository.
  mkdirSync(join(cwd, '.git'));
  writeFileSync(memory, instructions);
  const start = audit('baseline', 0, '--save-baseline', 'base.json');
  const saved = readFileSync(baseline, 'utf8');
  const gate = ['--baseline', 'base.json', '--max-growth', String(limit)];
  writeFileSync(memory, instructions + '\n' + checklist);
  const inline = audit('inline', 2, ...gate);
  writeFileSync(memory, instructions);
  const folder = join(cwd, '.claude', 'skills', 'rerank');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'SKILL.md'), skill);
  const onDemand = audit('on-demand', 0, ...gate);
  assert.equal(readFileSync(baseline, 'utf8'), saved);
  assert.ok(inline.growthPercent > limit && onDemand.growthPercent > 0 && onDemand.growthPercent <= limit);
  assert.deepEqual(inline.added, [{ path: 'CLAUDE.md', tokens: inline.delta }]);
  assert.deepEqual(onDemand.added, [{ path: '.claude/skills/rerank/SKILL.md', tokens: onDemand.delta }]);
  console.log(JSON.stringify({ provider: 'claude', maxGrowth: limit, runs: [start, inline, onDemand] }, null, 2));
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
