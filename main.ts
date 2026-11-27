// Pardon Run — Wattle the Turkey's Great Escape (Node 22+, standard library only).
//
// The game lives in game/ next to this file: plain static files a browser can
// open straight from disk, with no build step and no network request at all.
// All art is drawn in code on a canvas, all sounds are synthesized with
// WebAudio. The player is Wattle, a turkey escaping becoming Thanksgiving
// dinner, chased by the farmer and dodging the oven and the carving knife.
//
// This program hands the game in: it copies game/ and screenshots/ into the
// output directory and writes dossier.json there with the vendored make.fun
// library, so the judge can read the screenshots, the first-load files and
// the source outline. vendor/makefun-game.ts stays exactly as the kit
// shipped it: the scorer rebuilds the dossier with its own copy and the two
// must match byte for byte.
//
// Run it outside the grader with MAKEFUN_OUTPUT_DIR standing in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const entryRoot = fileURLToPath(new URL('.', import.meta.url));
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputRoot, { recursive: true });
cpSync(join(entryRoot, 'game'), join(outputRoot, 'game'), { recursive: true });

const shotsDir = join(outputRoot, 'screenshots');
mkdirSync(shotsDir, { recursive: true });
if (existsSync(join(entryRoot, 'screenshots'))) {
  cpSync(join(entryRoot, 'screenshots'), shotsDir, { recursive: true });
}

// The scorer's own caps (starter/main.ts in the kit, from reference/gate.json):
// only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more
// than 993 files in game/ or 48 MiB of game files, or a path under game/
// over 1000 bytes).
writeFileSync(
  join(outputRoot, 'dossier.json'),
  buildDossier(outputRoot, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
