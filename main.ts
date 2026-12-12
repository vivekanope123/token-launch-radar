// Token Radar — entrypoint. Node 22, standard library only.
//
// Reads the sealed snapshot (by default /input/snapshot.json, or whatever
// --input points at), scores every pre-token protocol with the radar-6
// model in lib/model.ts, and writes the ranked board to board.json, the
// dashboard's data to data.js, copies of dashboard/ and screenshots/, and
// dossier.json rebuilt by buildDossier from vendor/makefun-board.ts.
//
// When run outside the grader's container, MAKEFUN_OUTPUT_DIR takes /output's place:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../kit-token-radar-01/token-radar-01-kit/input/snapshot.json

import { buildDossier } from './vendor/makefun-board.ts';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { copyFileSync as copy, existsSync as exists, mkdirSync as mkdir, readFileSync as read, readdirSync as listDir, statSync as stat, writeFileSync as write } from 'node:fs';
import { join as joinPath } from 'node:path';
import { fileURLToPath as toPath } from 'node:url';

const here = toPath(new URL('.', import.meta.url));

/** The scorer's own caps: the text cap shapes the bytes, the rest refuse. */
const TEXT_CAP = 65_536;
const SHOT_CAPS = { max: 4, max_bytes: 524_288 };
const SHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function fail(message: string, code: number): never {
  process.stderr.write(message);
  process.exit(code);
}

/** --name <value> out of the arguments, or the fallback. */
function flag(name: string, fallback: string): string {
  const args = process.argv;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === `--${name}` && i + 1 < args.length) return args[i + 1]!;
  }
  for (const a of args) {
    if (a.startsWith(`--${name}=`)) return a.slice(name.length + 3);
  }
  return fallback;
}

const inputRaw = flag('input', '/input');
const inputPath = inputRaw.endsWith('.json') ? inputRaw : joinPath(inputRaw, 'snapshot.json');
if (!exists(inputPath)) {
  fail(`token radar: no snapshot at ${inputPath}: pass --input <snapshot.json|directory> or mount the sealed /input\n`, 2);
}
const outDir = flag('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(read(inputPath, 'utf8'));
const built = buildRadar(snapshot);
const board = built.board;
const radar = built.radar;
const problem = boardIssue(board, snapshot);
if (problem !== null) {
  fail(`token radar: the model wrote a board the gate refuses: ${problem}\n`, 1);
}

mkdir(outDir, { recursive: true });
write(joinPath(outDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
write(joinPath(outDir, 'data.js'), dataScript(radar));

/** Copy one directory's regular files into `to`, skipping names that start with a dot. */
function copyDir(from: string, to: string): string[] {
  if (!exists(from)) return [];
  mkdir(to, { recursive: true });
  const names: string[] = [];
  for (const name of listDir(from)) {
    if (name.startsWith('.')) continue;
    const path = joinPath(from, name);
    if (!stat(path).isFile()) continue;
    copy(path, joinPath(to, name));
    names.push(name);
  }
  const done = names;
  return done;
}

copyDir(joinPath(here, 'dashboard'), joinPath(outDir, 'dashboard'));
const shotNames = copyDir(joinPath(here, 'screenshots'), joinPath(outDir, 'screenshots'));
if (shotNames.length < 3) {
  fail(
    `token radar: screenshots/ holds ${shotNames.length} image${shotNames.length === 1 ? '' : 's'}: hand in 3 or 4, the board, a detail view, a filtered view and the evidence panel\n`,
    1,
  );
}
for (const name of shotNames) {
  if (!SHOT_NAME.test(name)) {
    fail(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`, 1);
  }
}
// Write the dossier last: the scorer rebuilds it from this /output and compares bytes.
write(
  joinPath(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: TEXT_CAP,
    screenshots: SHOT_CAPS,
    dashboard: { max_files: 400, max_bytes: 4_194_304 },
  }),
);

const summary = [
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)`,
  `token radar: wrote ${joinPath(outDir, 'board.json')}, ${joinPath(outDir, 'data.js')}, ${joinPath(outDir, 'dashboard')} (3 files), ${joinPath(outDir, 'screenshots')} (${shotNames.length} images) and ${joinPath(outDir, 'dossier.json')}`,
];
process.stdout.write(summary.map((line) => `${line}\n`).join(''));
