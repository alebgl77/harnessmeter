import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

test('the animated budget example matches the CLI even inside another repository', (t) => {
  const parent = mkdtempSync(join(tmpdir(), 'hm-demo-test-'));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  mkdirSync(join(parent, '.git'));
  writeFileSync(join(parent, 'CLAUDE.md'), '# Private parent\nDo not include these instructions in a temporary project.\n');
  const script = fileURLToPath(new URL('../scripts/demo.mjs', import.meta.url));
  const output = execFileSync(process.execPath, [script], {
    cwd: parent, encoding: 'utf8', env: { ...process.env, TMPDIR: parent, TEMP: parent, TMP: parent },
  });
  const { maxGrowth, runs } = JSON.parse(output);
  assert.equal(maxGrowth, 10);
  assert.deepEqual(runs.map((r: { estimatedTokens: number, exit: number, growthPercent: number }) =>
    [r.estimatedTokens, r.exit, r.growthPercent.toFixed(1)]), [
    [220, 0, '0.0'], [339, 2, '54.1'], [237, 0, '7.7'],
  ]);
  assert.deepEqual(runs[2].added, [{ path: '.claude/skills/rerank/SKILL.md', tokens: 17 }]);
  assert.doesNotMatch(output, /Private parent/);
  assert.deepEqual(readdirSync(parent).sort(), ['.git', 'CLAUDE.md']);
});
