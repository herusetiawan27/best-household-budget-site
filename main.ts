// HomeLedger — Best Household Budget Site (make.fun entry).
//
// A dossier builder (Node 22, standard library only): it copies this repo's
// app/ (the static site) and screenshots/ (real renders of the site) into the
// output directory and writes /output/dossier.json, the summary the judge
// reads — the screenshots, the first load's files and bytes, and the source —
// using the vendored make.fun library. Leave vendor/makefun-frontend.ts
// untouched: the scorer requires dossier.json to be byte for byte what its
// own copy writes.
//
// makefun anchor da6c569c1ca0191656a85f48982102cb77a43baf round 34300789
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/* The scorer's caps, checked here before the dossier is written so a bad
   entry fails loudly in dev instead of silently at grading time:
   at most 4 screenshots, each at most 256 KiB; app/ at most 993 files and
   directories and 16 MiB in total. */
const MAX_SHOTS = 4;
const MAX_SHOT_BYTES = 262144;
const MAX_APP_FILES = 993;
const MAX_APP_BYTES = 16777216;

function walk(dir) {
  let entries = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) entries = entries.concat(walk(p));
    else entries.push(p);
  }
  return entries;
}

function fail(msg) {
  console.error('main.ts: ' + msg);
  process.exit(1);
}

/* Validate screenshots first: real JPEG renders, small enough to ship. */
const shotsDir = join(here, 'screenshots');
if (!existsSync(shotsDir)) fail('screenshots/ is missing');
const shots = readdirSync(shotsDir)
  .filter((n) => /\.(jpe?g|png)$/i.test(n))
  .sort();
if (shots.length === 0) fail('no screenshots in screenshots/');
if (shots.length > MAX_SHOTS) fail(shots.length + ' screenshots, max is ' + MAX_SHOTS);
for (const name of shots) {
  const size = statSync(join(shotsDir, name)).size;
  if (size > MAX_SHOT_BYTES) fail(name + ' is ' + size + ' bytes, over the 256 KiB cap');
}

/* Validate the site itself: it must exist, stay small, and carry no
   build step or external request (the brief's offline rule). */
const appDir = join(here, 'app');
if (!existsSync(join(appDir, 'index.html'))) fail('app/index.html is missing');
const appFiles = walk(appDir);
if (appFiles.length > MAX_APP_FILES) fail('app/ has ' + appFiles.length + ' files, max is ' + MAX_APP_FILES);
const appBytes = appFiles.reduce((s, p) => s + statSync(p).size, 0);
if (appBytes > MAX_APP_BYTES) fail('app/ is ' + appBytes + ' bytes, over the 16 MiB cap');

mkdirSync(out, { recursive: true });
cpSync(appDir, join(out, 'app'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: MAX_SHOTS, max_bytes: MAX_SHOT_BYTES },
    app_max_files: MAX_APP_FILES,
    app_max_bytes: MAX_APP_BYTES,
  }),
);

console.log(
  'dossier written: ' + appFiles.length + ' app files (' + appBytes + ' bytes), ' +
  shots.length + ' screenshots (' + shots.join(', ') + ')',
);
