// Coral Coast Kart Cup — entry hand-in program.
//
// Copies the static game (game/) and its screenshots (screenshots/) into
// the output directory and writes dossier.json there using the vendored
// make.fun library, so the judge receives exactly the files in this repo.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// A small pre-flight check runs first: it fails loudly, before copying
// anything, if the game page is missing, the screenshot set is the wrong
// size, or a game file references the network (the game must play fully
// offline). Catching that here beats a silent gate refusal later.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');

const MAX_SCREENSHOT_BYTES = 256 * 1024;
const SOURCE_EXTENSIONS = new Set(['.html', '.js', '.mjs', '.css', '.json']);

function fail(message: string): never {
  console.error(`main.ts pre-flight: ${message}`);
  process.exit(1);
}

function walkFiles(dir: string, prefix = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) found.push(...walkFiles(join(dir, entry.name), rel));
    else if (entry.isFile()) found.push(rel);
  }
  return found;
}

// --- Pre-flight -------------------------------------------------------------
// 1. The game page must exist at game/index.html.
if (!existsSync(join(gameDir, 'index.html'))) {
  fail('game/index.html is missing — the browser has nothing to open.');
}

// 2. Screenshots: 3 or 4 images, each a PNG/JPEG within the size cap.
if (!existsSync(shotsDir)) fail('screenshots/ is missing.');
const screenshots = readdirSync(shotsDir)
  .filter((name) => !name.startsWith('.'))
  .sort();
if (screenshots.length < 3 || screenshots.length > 4) {
  fail(`screenshots/ holds ${screenshots.length} files; the entry needs 3 or 4.`);
}
for (const name of screenshots) {
  const ext = extname(name).toLowerCase();
  if (ext !== '.png' && ext !== '.jpg' && ext !== '.jpeg') {
    fail(`screenshots/${name} is not a PNG or JPEG.`);
  }
  const bytes = statSync(join(shotsDir, name)).size;
  if (bytes > MAX_SCREENSHOT_BYTES) {
    fail(`screenshots/${name} is ${bytes} bytes, over the ${MAX_SCREENSHOT_BYTES}-byte cap.`);
  }
}

// 3. Offline rule: no game source may reference a network address. The
//    check is deliberately blunt — any scheme string in a reachable file
//    is treated as a leak, because the game needs none of them.
const NETWORK_REFERENCE = /https?:\/\//i;
for (const rel of walkFiles(gameDir)) {
  if (!SOURCE_EXTENSIONS.has(extname(rel).toLowerCase())) continue;
  const text = readFileSync(join(gameDir, rel), 'utf8');
  if (NETWORK_REFERENCE.test(text)) {
    fail(`game/${rel} references the network; the game must play offline.`);
  }
}

// --- Hand-in ----------------------------------------------------------------
mkdirSync(outputDir, { recursive: true });
cpSync(gameDir, join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: MAX_SCREENSHOT_BYTES },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  const gameFiles = walkFiles(gameDir);
  console.log(
    `Coral Coast Kart Cup handed in: ${gameFiles.length} game files + ${screenshots.length} screenshots ` +
    `(${screenshots.join(', ')}) copied to ${outputDir}, dossier.json written (${dossier.length} bytes).`,
  );
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: buildDossier refused this entry: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
