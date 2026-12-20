/** Run from a source checkout with Node 22.18+. See docs/benchmark-0.4.0.md. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, devNull, tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const priorCommit = '083352bb67f70216ecb93d1b20a0e6e2024ab47b';
const priorSha256 = '7b60837cfb727a686286996ac21f3810e82803eddf79775d82ed87f68d4f7f6c';
const digest = value => createHash('sha256').update(value).digest('hex');
const read = file => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const repeats = 5;

// Copy just the original runtime imports of prepare(). A version string alone cannot
// distinguish the tag from later development checkouts that still reported 0.3.0.
function stageBefore(destination, checkout) {
  const modules = ['analyze', 'evidence', 'harness', 'history', 'pricing', 'transcript'];
  const files = ['package.json', ...modules.map(name => 'src/' + name + '.ts')];
  const sources = files.map(file => {
    if (checkout) return [file, read(join(checkout, file))];
    try {
      return [file, execFileSync('git', ['cat-file', 'blob', priorCommit + ':' + file], {
        cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
        env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_NO_REPLACE_OBJECTS: '1' },
      }).replace(/\r\n/g, '\n')];
    } catch {
      throw new Error('Missing local v0.3.0 history. Fetch that tag or pass the path to its extracted source tree.');
    }
  });
  if (digest(JSON.stringify(sources)) !== priorSha256) throw new Error('Input does not match the v0.3.0 sources.');
  mkdirSync(join(destination, 'src'), { recursive: true });
  for (const [file, text] of sources) writeFileSync(join(destination, file), text);
}

function verify(result, sections) {
  const { claims, bodies } = result;
  if (claims.length !== sections.length || bodies.size !== sections.length) {
    throw new Error('Unexpected section count. Comparison aborted.');
  }
  const rows = claims.map((claim, index) => {
    const body = bodies.get(claim.id);
    if (body !== sections[index]) throw new Error('Unexpected body at section ' + index);
    return [claim.id, body, claim.source.startLine, claim.source.endLine, claim.alwaysOnTokens];
  });
  return digest(JSON.stringify(rows));
}

export function compareFixture(cwd, count, before, after) {
  const sections = Array.from({ length: count }, (_, i) =>
    '# Section ' + i + '\nCheck the project conventions and run the test suite ' + i + '.\n');
  const file = sections.join('\n').replace(/\n/g, '\r\n');
  writeFileSync(join(cwd, 'CLAUDE.md'), file);
  const times = { before: [], after: [] };
  const versions = { before, after };
  let expected;
  // One warm-up pair, then five measured pairs. Only prepare(cwd) is timed.
  for (let round = 0; round <= repeats; round++) {
    for (const side of round % 2 ? ['after', 'before'] : ['before', 'after']) {
      const start = performance.now();
      const prepared = versions[side](cwd);
      const elapsed = performance.now() - start;
      const actual = verify(prepared, sections);
      expected ??= actual;
      if (actual !== expected) throw new Error('Section IDs, bodies, line ranges or token estimates differ.');
      if (round > 0) times[side].push(elapsed);
    }
  }
  const summarize = samplesMs => ({
    samplesMs, medianMs: [...samplesMs].sort((a, b) => a - b)[Math.floor(samplesMs.length / 2)],
  });
  return {
    sections: count, bytes: Buffer.byteLength(file), inputSha256: digest(file), resultSha256: expected,
    before: summarize(times.before), after: summarize(times.after),
  };
}

async function main() {
  if (process.argv.length > 3) throw new Error('Usage: node bench/compare.mjs [path-to-v0.3.0]');
  const temp = mkdtempSync(join(tmpdir(), 'hm-compare-'));
  try {
    const prior = join(temp, 'before');
    stageBefore(prior, process.argv[2]);
    const home = join(temp, 'home');
    mkdirSync(home);
    Object.assign(process.env, {
      HOME: home, USERPROFILE: home, CLAUDE_HOME: join(home, '.claude'),
      GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_NOSYSTEM: '1', GIT_DIR: join(temp, 'no-git-history'),
    });
    const before = await import(pathToFileURL(join(prior, 'src/analyze.ts')).href);
    const after = await import('../src/analyze.ts');
    const files = readdirSync(join(root, 'src')).filter(f => f.endsWith('.ts')).sort();
    const srcSha256 = digest(JSON.stringify(files.map(file => [file, read(join(root, 'src', file))])));
    const scenarios = [20, 2000].map(count => {
      const cwd = join(temp, String(count));
      // Bound ancestor discovery even when TMPDIR is inside someone's checkout.
      mkdirSync(join(cwd, '.git'), { recursive: true });
      return compareFixture(cwd, count, before.prepare, after.prepare);
    });
    const report = {
      schemaVersion: 1, method: 'prepare(cwd)', warmups: 1, repeats,
      environment: { node: process.version, os: process.platform, arch: process.arch, cpu: cpus()[0]?.model },
      before: { version: '0.3.0', commit: priorCommit, runtimeSha256: priorSha256 },
      after: { version: JSON.parse(read(join(root, 'package.json'))).version, srcSha256 },
      scenarios,
    };
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
