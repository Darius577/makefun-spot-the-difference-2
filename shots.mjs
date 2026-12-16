// The four dossier screenshots, rendered by the game's own code in
// headless Chrome at 1280x800 JPEG, each <= 256 KiB (quality steps
// down until it fits). Every shot is a real round state reached
// through ?shot= — see game/src/shots.js.
//   node shots.mjs

import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome } from './cdp.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const indexUrl = pathToFileURL(join(here, 'game/index.html')).href;

const SHOTS = [
  { file: '1-one-painting-is-fake.jpg', shot: 'cover' },
  { file: '2-last-night-eleven-tells.jpg', shot: 'deep' },
  { file: '3-uv-torch.jpg', shot: 'uv' },
  { file: '4-authenticated.jpg', shot: 'clear' },
];

const browser = await launchChrome({ width: 1280, height: 800 });
mkdirSync(join(here, 'screenshots'), { recursive: true });
try {
  for (const { file, shot } of SHOTS) {
    await browser.navigate(`${indexUrl}?shot=${shot}`);
    // Let a few frames paint (markers pulse, banner settles).
    await browser.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
    let quality = 86;
    let buf = await browser.screenshotJpeg(quality);
    while (buf.length > 262144 && quality > 40) {
      quality -= 8;
      buf = await browser.screenshotJpeg(quality);
    }
    if (buf.length > 262144) throw new Error(`${file} still ${buf.length} bytes at q${quality}`);
    writeFileSync(join(here, 'screenshots', file), buf);
    console.log(`${file}: ${buf.length} bytes (jpeg q${quality})`);
  }
  if (browser.errors.length) {
    console.error('page errors:', browser.errors);
    process.exitCode = 1;
  } else {
    console.log('zero page errors');
  }
} finally {
  await browser.close();
}
