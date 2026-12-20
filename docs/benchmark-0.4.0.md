# Preparing one instruction file in 0.3.0 and 0.4.0

On the machine below, preparing 2,000 sections took a median of **1,000.99 ms
in 0.3.0 and 21.93 ms in 0.4.0**. At 20 sections, 0.4.0 took about 0.04 ms longer.
The samples overlap at that size.

| Synthetic CLAUDE.md | File size | 0.3.0 median | 0.4.0 median |
|---|---:|---:|---:|
| 20 sections | 1,458 bytes | 3.74 ms | 3.77 ms |
| 2,000 sections | 153,778 bytes | 1,000.99 ms | 21.93 ms |

These are warm, in-process measurements of `prepare(cwd)`. The command-line tool
also starts Node, may read sessions and can render a report. Those costs fall outside
the measurement. The ratio for the large file does not predict end-to-end speed,
model costs or task quality.

## Reproduce the comparison

Use the [0.4.0 source checkout](https://github.com/alebgl77/harnessmeter/tree/v0.4.0)
with Node 22.18 or newer. From its root, with the 0.3.0 commit available locally, run

```sh
npm run --silent bench:compare > comparison.json
```

The script reads the earlier code from Git without switching branches. If your clone
is shallow, fetch the tag with `git fetch origin tag v0.3.0` first. Alternatively, supply
an extracted copy of the [0.3.0 source](https://github.com/alebgl77/harnessmeter/archive/refs/tags/v0.3.0.zip).
The directory must contain `package.json` and `src/`.

```sh
node bench/compare.mjs ../harnessmeter-0.3.0 > comparison.json
```

Neither run needs an npm install, transcripts, API keys or a model. The JSON includes
the versions, runtime, CPU model, source and fixture fingerprints, raw samples and
medians. Compare the section counts and hashes first. Expect elapsed times to vary
with filesystem, background activity, CPU and runtime.

## What stays fixed

1. The earlier implementation comes from [v0.3.0 at 083352b](https://github.com/alebgl77/harnessmeter/commit/083352bb67f70216ecb93d1b20a0e6e2024ab47b).
   The runner verifies a pinned SHA-256 digest of its package manifest and six runtime
   modules before importing them. Later development checkouts also reported version
   0.3.0, so checking the version alone would give an ambiguous baseline.
2. Both implementations read the same generated CRLF file in a temporary project.
   The test uses an empty home, no personal configuration and no Git history.
   Each section has a unique heading and a full instruction above the old length cutoff.
3. Each implementation prepares the file once to warm the caches, then five times
   for timing. The order alternates within pairs. Only `prepare(cwd)` runs inside the
   timed interval. Both implementations return the extracted claims and their bodies.
4. Outside each timed interval the runner checks the count and every body against
   the generated sections. It compares a digest of IDs, bodies, line ranges and
   estimated resident tokens across all runs. Any disagreement stops the command
   before it prints a result.

The old preparation loop read and split the entire file for each claim. The new
implementation reuses the scan snapshot and the line array across consecutive
sections. This matters much more with 2,000 sections than with 20.

## Recorded samples

Windows x64, Intel Core Ultra 7 258V, Node 22.23.5. This run used an extracted
0.3.0 tree. The [raw JSON](benchmark-0.4.0.json) records the source fingerprint and
all five observations per version. Times below are in milliseconds.

| Sections | Version | 1 | 2 | 3 | 4 | 5 |
|---:|---|---:|---:|---:|---:|---:|
| 20 | 0.3.0 | 3.7350 | 5.3781 | 2.6942 | 4.6899 | 2.8960 |
| 20 | 0.4.0 | 5.7037 | 4.2174 | 3.4652 | 3.7719 | 3.1196 |
| 2,000 | 0.3.0 | 1,000.8030 | 954.9664 | 1,000.9866 | 1,098.1928 | 1,232.6377 |
| 2,000 | 0.4.0 | 22.2008 | 26.4138 | 19.0133 | 15.1212 | 21.9260 |

Both versions produced these fingerprints across all measured runs.

| Sections | Result SHA-256 |
|---:|---|
| 20 | `93de439ebe7e706448798e101662084baebf80951806c68354d17fe71bc57052` |
| 2,000 | `a22e80a5fb9b97039abe8bb4bedaa32bd30f1e7885392e6195997e07f9c2b85b` |
