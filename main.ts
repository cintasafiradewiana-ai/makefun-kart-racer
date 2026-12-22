// Lantern Bay Grand Prix — entry program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file to /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes dossier.json there:
// the screenshots plus the game's source, capped and byte-identical
// across runs (sorted file lists, no timestamps).
import { createHash } from 'node:crypto';
import {
  copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot: string = dirname(fileURLToPath(import.meta.url));
const outputRoot: string = process.env.MAKEFUN_OUTPUT_DIR || process.env.OUTPUT_DIR || '/output';

function listFiles(root: string): string[] {
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) found.push(relative(root, full));
    }
  };
  walk(root);
  return found.sort();
}

function sha256(data: Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

function copyTree(name: string): { path: string; size: number; sha256: string }[] {
  const source = join(repoRoot, name);
  const target = join(outputRoot, name);
  const manifest: { path: string; size: number; sha256: string }[] = [];
  for (const rel of listFiles(source)) {
    const from = join(source, rel);
    const to = join(target, rel);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
    const data = readFileSync(from);
    manifest.push({ path: `${name}/${rel}`, size: data.length, sha256: sha256(data) });
  }
  return manifest;
}

// Declarations a judge outline would show, extracted per source file.
function declarationsOf(text: string): string[] {
  const names: string[] = [];
  for (const line of text.split('\n')) {
    const match = line.match(/^(?:export\s+)?(?:async\s+)?(?:function|class|const|let)\s+([A-Za-z_$][\w$]*)/)
      || line.match(/^\s{0,4}(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/);
    if (match && !names.includes(match[1])) names.push(match[1]);
    if (names.length >= 24) break;
  }
  return names;
}

function buildDossier(
  gameFiles: { path: string; size: number; sha256: string }[],
  screenshots: { path: string; size: number; sha256: string }[],
): string {
  const sourceCap = 163840;
  let sourceBytes = 0;
  const sources: { path: string; bytes: number; declarations: string[]; text: string }[] = [];
  const ordered = [...gameFiles].sort((a, b) =>
    (a.path === 'game/index.html' ? -1 : b.path === 'game/index.html' ? 1 : a.path.localeCompare(b.path)));
  for (const file of ordered) {
    if (!/\.(html|css|js|mjs|json)$/.test(file.path)) continue;
    const text = readFileSync(join(repoRoot, file.path), 'utf8');
    const bytes = Buffer.byteLength(text, 'utf8');
    if (sourceBytes + bytes > sourceCap) continue;
    sourceBytes += bytes;
    sources.push({ path: file.path, bytes, declarations: declarationsOf(text), text });
  }
  const shots = screenshots.map((shot) => ({
    path: shot.path, size: shot.size, sha256: shot.sha256,
    data: `data:image/${shot.path.endsWith('.png') ? 'png' : 'jpeg'};base64,`
      + readFileSync(join(repoRoot, shot.path)).toString('base64'),
  }));
  const dossier = {
    format: 'lantern-bay-dossier/1',
    title: 'Lantern Bay Grand Prix',
    summary: 'An original 8-kart harbour racer in static files: 3 laps, item boxes '
      + '(firefly boost, bubble shield, confetti mine, lantern magnet, triple '
      + 'fireflies), drift mini-turbos, boost pads, a narrow pier shortcut, rival '
      + 'AI with comeback items, lap counter, standings, minimap and podium. '
      + 'Keyboard and mouse, no network requests.',
    game: {
      source_files: sources.length,
      source_bytes: sourceBytes,
      totals: {
        game_files: gameFiles.length,
        game_bytes: gameFiles.reduce((sum, f) => sum + f.size, 0),
        screenshots: screenshots.length,
      },
    },
    game_files: gameFiles,
    screenshots: shots,
    sources,
  };
  return JSON.stringify(dossier, null, 2) + '\n';
}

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
  const gameFiles = copyTree('game');
  const screenshots = copyTree('screenshots')
    .filter((file) => /\.(png|jpe?g)$/i.test(file.path));
  const dossier = buildDossier(gameFiles, screenshots);
  if (Buffer.byteLength(dossier, 'utf8') > 1536 * 1024) {
    throw new Error('dossier.json exceeds the 1.5 MiB cap');
  }
  writeFileSync(join(outputRoot, 'dossier.json'), dossier);
  console.log(`handed in Lantern Bay Grand Prix to ${outputRoot}: `
    + `${gameFiles.length} game files, ${screenshots.length} screenshots, `
    + `dossier ${Buffer.byteLength(dossier, 'utf8')} bytes`);
}

handIn();
