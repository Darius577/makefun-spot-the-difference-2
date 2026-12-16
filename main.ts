// FAKEFRAME's hand-in program (Node 22+, standard library only).
//
// It copies this repository's game/ and screenshots/ into the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere)
// and writes dossier.json with the kit's vendored buildDossier —
// the summary the judge reads. Before writing, it audits the
// hand-in against the scorer's caps and refuses loudly rather than
// handing in an entry the gate would reject: 3-4 screenshots of at
// most 256 KiB (long side <= 1280, short side >= 480), at most 993
// files / 48 MiB under game/, dossier text <= 160 KiB, dossier
// itself <= 1.5 MiB. It prints a manifest with the dossier's sha256
// so two runs can be compared byte for byte (the program must write
// the same bytes twice).
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from 'node:crypto';
import {
  cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';
// @ts-ignore -- plain JS module shared with the browser game
import { titleLine, totalTells, PAINTING_COUNT } from './game/src/config.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function treeStats(dir: string): { entries: number; bytes: number } {
  let entries = 0, bytes = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      entries += 1;
      const path = join(current, entry.name);
      if (entry.isDirectory()) stack.push(path);
      else if (entry.isFile()) bytes += statSync(path).size;
    }
  }
  return { entries, bytes };
}

// JPEG dimensions from the SOF marker; PNG from IHDR. Enough to
// audit screenshot geometry without an image library.
function imageSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  let i = 2;
  while (i < buf.length - 9) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function main(): void {
  if (!existsSync(join(gameDir, 'index.html'))) fail('game/index.html is missing');
  mkdirSync(join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  cpSync(gameDir, join(outDir, 'game'), { recursive: true });
  if (existsSync(shotsDir)) {
    cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });
  }

  const game = treeStats(join(outDir, 'game'));
  console.log(`game/: ${game.entries} entries, ${game.bytes} bytes`);
  if (game.entries > caps.game_max_files) fail(`game/ has ${game.entries} entries (max ${caps.game_max_files})`);
  if (game.bytes > caps.game_max_bytes) fail(`game/ is ${game.bytes} bytes (max ${caps.game_max_bytes})`);

  const shotNames = readdirSync(join(outDir, 'screenshots'))
    .filter(name => !name.startsWith('.'))
    .sort();
  console.log(`screenshots/: ${shotNames.length} files: ${shotNames.join(', ')}`);
  if (shotNames.length < 3 || shotNames.length > caps.screenshots.max) {
    fail(`need 3-${caps.screenshots.max} screenshots, found ${shotNames.length}`);
  }
  for (const name of shotNames) {
    const buf = readFileSync(join(outDir, 'screenshots', name));
    const dim = imageSize(buf);
    console.log(`  ${name}: ${buf.length} bytes, ${dim ? `${dim.width}x${dim.height}` : 'unknown size'}`);
    if (buf.length > caps.screenshots.max_bytes) fail(`${name} exceeds ${caps.screenshots.max_bytes} bytes`);
    if (!dim) fail(`${name} is not a readable PNG/JPEG`);
    const long = Math.max(dim.width, dim.height);
    const short = Math.min(dim.width, dim.height);
    if (long > 1280 || short < 480) fail(`${name} is ${dim.width}x${dim.height} (long side <= 1280, short side >= 480)`);
  }

  let dossier: string;
  try {
    dossier = buildDossier(outDir, caps);
  } catch (err) {
    if (err instanceof DossierError) fail(`buildDossier refused this entry: ${err.message}`);
    throw err;
  }
  const dossierPath = join(outDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  const dossierBytes = statSync(dossierPath).size;
  if (dossierBytes > 1572864) fail(`dossier.json is ${dossierBytes} bytes (max 1,572,864)`);
  const hash = createHash('sha256').update(readFileSync(dossierPath)).digest('hex');
  console.log(`dossier.json: ${dossierBytes} bytes, sha256 ${hash}`);

  // Same-source audit: the numbers the judge reads in the dossier's
  // source outline must be the numbers the generator produces. The
  // title line is computed from config.js, never typed by hand, and
  // the dossier must carry the game's name and scale claim.
  const claim = titleLine();
  if (PAINTING_COUNT !== 108 || totalTells() !== 918) {
    fail(`scale claim drifted: ${claim}`);
  }
  const dossierText = new TextDecoder().decode(dossier as unknown as Uint8Array);
  if (!dossierText.includes('FAKEFRAME')) fail('dossier does not mention FAKEFRAME');
  console.log(`scale claim (from config.js): ${claim}`);
  console.log('FAKEFRAME hand-in ready — the forger has been audited.');
}

main();
