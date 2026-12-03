// Token Radar's entry point (Node 22, the standard library only).
//
// One sealed snapshot in, one scored board out: this program parses the snapshot, scores every
// pre-token protocol with the model in lib/model.ts, refuses to write a board the gate would not
// take, and then writes everything the judge reads into the output directory:
//
//   board.json     the ranked rows, each with the multipliers that produced its implied value
//   data.js        window.RADAR, the dashboard's whole dataset: no fetch, no network
//   dashboard/     the static page beside it, copied from this repository
//   screenshots/   the three views the page was checked in
//   dossier.json   the summary the scorer rebuilds byte for byte (vendor/makefun-board.ts)
//
// Outside the grader's container MAKEFUN_OUTPUT_DIR stands in for /output:
//   MAKEFUN_OUTPUT_DIR=out node main.ts --input input/snapshot.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot, SnapshotError } from './lib/model.ts';
import type { Snapshot } from './lib/model.ts';
import { buildDossier, DossierError } from './vendor/makefun-board.ts';

/** This file's directory: the repository, where dashboard/ and screenshots/ live. */
const here = fileURLToPath(new URL('.', import.meta.url));

/** The scorer's caps (reference/gate.json). text_max_bytes shapes the dossier's bytes; the rest refuse. */
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const DASHBOARD_CAPS = { max_files: 400, max_bytes: 4_194_304 };
const MIN_SCREENSHOTS = 3;
/** A screenshot's name as the dossier takes it: a letter, digit or _ first, then letters, digits, . _ -. */
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** Write a message to stderr and leave with `code`. */
function fail(message: string, code: number): never {
  process.stderr.write(`token radar: ${message}\n`);
  process.exit(code);
}

/** `--name value` or `--name=value` out of the arguments, else `fallback`. */
function flag(name: string, fallback: string): string {
  const argv = process.argv;
  const at = argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < argv.length) return argv[at + 1]!;
  const joined = argv.find((a) => a.startsWith(`--${name}=`));
  return joined === undefined ? fallback : joined.slice(name.length + 3);
}

/** The snapshot's path: a .json argument as given, a directory argument as its snapshot.json. */
function snapshotPath(arg: string): string {
  return arg.endsWith('.json') ? arg : join(arg, 'snapshot.json');
}

/**
 * Copy the regular files of `from` into `to`, skipping dotfiles, and return the names copied.
 * A missing source directory copies nothing: screenshots/ is checked by count, not by presence.
 */
function copyTree(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const names = readdirSync(from, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  for (const name of names) copyFileSync(join(from, name), join(to, name));
  return names;
}

// ---------------------------------------------------------------- input

const inputArg = flag('input', '/input');
const inputFile = snapshotPath(inputArg);
if (!existsSync(inputFile)) {
  fail(`no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input`, 2);
}

let snapshot: Snapshot;
try {
  snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
} catch (err) {
  if (err instanceof SnapshotError) fail(err.message, 1);
  throw err;
}

// ---------------------------------------------------------------- the board

const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) fail(`the model wrote a board the gate refuses: ${issue}`, 1);

// ---------------------------------------------------------------- output

const out = flag('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
mkdirSync(out, { recursive: true });

const boardFile = join(out, 'board.json');
const dataFile = join(out, 'data.js');
writeFileSync(boardFile, `${JSON.stringify({ rows: board })}\n`);
writeFileSync(dataFile, dataScript(radar));

const dashboardFiles = copyTree(join(here, 'dashboard'), join(out, 'dashboard'));

const shotsFrom = join(here, 'screenshots');
if (!existsSync(shotsFrom)) fail('no screenshots/: hand in 3, the board, a detail view and a filtered view', 1);
const shotNames = readdirSync(shotsFrom, { withFileTypes: true })
  .filter((e) => e.isFile() && !e.name.startsWith('.'))
  .map((e) => e.name)
  .sort();
if (shotNames.length < MIN_SCREENSHOTS) {
  fail(`screenshots/ holds ${shotNames.length} image${shotNames.length === 1 ? '' : 's'}: hand in ${MIN_SCREENSHOTS}, the board, a detail view and a filtered view`, 1);
}
for (const name of shotNames) {
  if (!IMAGE_NAME.test(name)) fail(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters`, 1);
}
copyTree(shotsFrom, join(out, 'screenshots'));

// ---------------------------------------------------------------- the dossier, written last

const dossierFile = join(out, 'dossier.json');
let dossier;
try {
  dossier = buildDossier(out, {
    text_max_bytes: TEXT_MAX_BYTES,
    screenshots: SCREENSHOT_CAPS,
    dashboard: DASHBOARD_CAPS,
  });
} catch (err) {
  if (err instanceof DossierError) fail(err.message, 1);
  throw err;
}
writeFileSync(dossierFile, dossier);

// ---------------------------------------------------------------- the one line a run leaves behind

process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ` +
    `${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside); ` +
    `wrote ${boardFile}, ${dataFile}, ${join(out, 'dashboard')} (${dashboardFiles.length} files), ` +
    `${join(out, 'screenshots')} (${shotNames.length} images) and ${dossierFile}\n`,
);
