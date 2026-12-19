import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepare } from '../src/analyze.ts';

const script = new URL('../bench/compare.mjs', import.meta.url);
const { compareFixture } = await import(script.href);

function fixture(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), 'hm-compare-test-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, '.git'));
  return cwd;
}

test('comparison alternates versions and excludes one warm-up per side', (t) => {
  const cwd = fixture(t);
  const calls: string[] = [];
  const run = (side: string) => (dir: string) => {
    calls.push(side);
    return prepare(dir, { includeUser: false });
  };
  const result = compareFixture(cwd, 3, run('A'), run('B'));
  assert.equal(calls.join(''), 'ABBAABBAABBA');
  assert.equal(result.sections, 3);
  assert.match(result.resultSha256, /^[a-f0-9]{64}$/);
  for (const { samplesMs, medianMs } of [result.before, result.after]) {
    assert.equal(samplesMs.length, 5);
    assert.equal(medianMs, [...samplesMs].sort((a, b) => a - b)[2]);
  }
});

test('comparison refuses missing sections, changed text and token drift', (t) => {
  const cwd = fixture(t);
  const run = () => prepare(cwd, { includeUser: false });
  const altered = (mutate: (p: ReturnType<typeof run>) => void) => () => {
    const result = run();
    mutate(result);
    return result;
  };
  assert.throws(() => compareFixture(cwd, 3, run, altered(p => p.claims.pop())), /section count/);
  assert.throws(() => compareFixture(cwd, 3, run, altered(p => p.bodies.set(p.claims[0].id, 'changed'))), /body/);
  assert.throws(() => compareFixture(cwd, 3, run, altered(p => p.claims[0].alwaysOnTokens++)), /token estimates/);
});

test('comparison rejects a different source tree before running its code', () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const result = spawnSync(process.execPath, [fileURLToPath(script), root], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /does not match the v0\.3\.0 sources/);
  assert.equal(result.stdout, '');
});
