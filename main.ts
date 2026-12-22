// Lantern Bay Grand Prix — entry program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file to /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with buildDossier from the vendored make.fun library, unchanged.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: only text_max_bytes shapes the dossier bytes; the rest
// refuse an entry the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Fail loudly before copying anything if a deliverable is missing, so a
// broken hand-in never reaches the grader half-written.
function checkDeliverables(): void {
  if (!existsSync(join(repoRoot, 'game', 'index.html'))) {
    throw new Error('game/index.html missing: the playable game must ship in game/');
  }
  const shots = existsSync(join(repoRoot, 'screenshots'))
    ? readdirSync(join(repoRoot, 'screenshots')).filter((n) => /\.(png|jpe?g)$/i.test(n))
    : [];
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`screenshots/ holds ${shots.length} images: an entry hands in 3 or 4`);
  }
}

function handIn(): void {
  checkDeliverables();
  mkdirSync(outputRoot, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputRoot, 'game'), { recursive: true });
  mkdirSync(join(outputRoot, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outputRoot, 'screenshots'), { recursive: true });
  }
  writeFileSync(join(outputRoot, 'dossier.json'), buildDossier(outputRoot, caps));
  console.log(`handed in Lantern Bay Grand Prix to ${outputRoot}`);
}

handIn();
