// Tumbleyard hand-in (Node 22, standard library only).
// Copies this repo's game/ and screenshots/ to /output (or $MAKEFUN_OUTPUT_DIR)
// and writes /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Deterministic: the same inputs always write the same bytes.
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, lstatSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: text is capped at 160 KiB; the rest refuse an entry
// the scorer would refuse (over 4 screenshots or one over 256 KiB; game/ over
// 993 files, 48 MiB, or a path over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function checkTree(root: string, label: string): string[] {
  // A short pre-flight listing of what would refuse, so a local run names it.
  const problems: string[] = [];
  const walk = (dir: string, rel: string) => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      problems.push(`${label}/${rel} cannot be read`);
      return 0;
    }
    let count = 0;
    for (const e of entries) {
      const p = rel ? `${rel}/${e.name}` : e.name;
      if (Buffer.byteLength(p) > 1000) problems.push(`${label}/${p} path over 1000 bytes`);
      const st = lstatSync(join(dir, e.name));
      if (!st.isFile() && !st.isDirectory()) problems.push(`${label}/${p} is not a plain file or directory`);
      count++;
      if (e.isDirectory()) count += walk(join(dir, e.name), p);
    }
    return count;
  };
  const n = walk(root, '');
  if (label === 'game' && n > 993) problems.push(`game/ has ${n} files and directories (max 993)`);
  return problems;
}

function checkShots(root: string): string[] {
  // Screenshots refuse at 5 files or any file over 256 KiB; name it here
  // before copying, instead of only learning it from the dossier refusal.
  const problems: string[] = [];
  if (!existsSync(root)) return problems;
  const shots = readdirSync(root).filter((f) => lstatSync(join(root, f)).isFile());
  if (shots.length > 4) problems.push(`screenshots/ has ${shots.length} files (max 4)`);
  for (const f of shots) {
    const bytes = lstatSync(join(root, f)).size;
    if (bytes > 262144) problems.push(`screenshots/${f} is ${bytes} bytes (max 262144)`);
  }
  return problems;
}

mkdirSync(outDir, { recursive: true });
const gameSrc = join(here, 'game');
const shotsSrc = join(here, 'screenshots');
if (!existsSync(gameSrc)) fail('game/ is missing beside main.ts');
if (!existsSync(join(gameSrc, 'index.html'))) fail('game/index.html is missing');
const preflight = [...checkTree(gameSrc, 'game'), ...checkShots(shotsSrc)];
if (preflight.length > 0) fail(`refused before copying:\n  ${preflight.join('\n  ')}`);

cpSync(gameSrc, join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(shotsSrc)) cpSync(shotsSrc, join(outDir, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first refusal; the pre-flight above plus its own
  // message name what broke, so the fix is visible from one local run.
  fail(`no dossier.json written: buildDossier refuses this entry: ${err.message}`);
}

console.log(`main.ts: wrote ${join(outDir, 'dossier.json')}`);
