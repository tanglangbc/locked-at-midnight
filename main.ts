// LOCKED AT MIDNIGHT — The Clockmaker's Study: hand-in entrypoint.
// Copies game/ and screenshots/ beside this file into the output
// directory and writes dossier.json there with the vendored library.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   (Node 22+ strips the types; no build step.)
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

// The scorer's own caps: at most 4 screenshots of 256 KiB each, at most
// 993 files and 48 MiB under game/, paths at most 1000 bytes.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function main(): void {
  mkdirSync(OUT, { recursive: true });
  cpSync(join(ROOT, 'game'), join(OUT, 'game'), { recursive: true });
  mkdirSync(join(OUT, 'screenshots'), { recursive: true });
  if (existsSync(join(ROOT, 'screenshots'))) {
    cpSync(join(ROOT, 'screenshots'), join(OUT, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(OUT, 'dossier.json'), buildDossier(OUT, CAPS));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
    return;
  }
  console.log('dossier.json written: LOCKED AT MIDNIGHT is ready to judge.');
}

main();
