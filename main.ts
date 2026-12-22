// Hand-in entrypoint for LOCKED AT MIDNIGHT (Node 22, standard library only).
// Copies game/ and (when present) screenshots/ into MAKEFUN_OUTPUT_DIR and
// writes dossier.json there with the kit's buildDossier library.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });

cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });

const screenshotsDir = join(repoRoot, 'screenshots');
if (existsSync(screenshotsDir)) {
  cpSync(screenshotsDir, join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`LOCKED AT MIDNIGHT: dossier written to ${join(outputDir, 'dossier.json')}`);
} catch (err) {
  if (err instanceof DossierError) {
    const which = err.limit === null ? 'input' : `cap ${err.limit}`;
    console.error(`Hand-in failed: buildDossier refused the entry (${which}): ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
