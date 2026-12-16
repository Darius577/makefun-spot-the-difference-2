// Headless playthrough: a real browser, real clicks, real keys.
// Atlas -> enter a gallery -> mark tells on both panels -> trip a
// laser -> UV torch -> pause/resume -> clear -> next painting ->
// back to atlas. Fails on any page error.
//   node playthrough.mjs

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome } from './cdp.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const indexUrl = pathToFileURL(join(here, 'game/index.html')).href;

const browser = await launchChrome({ width: 1280, height: 800 });
let steps = 0;
function step(name) { steps++; console.log(`  ok ${name}`); }

try {
  await browser.navigate(indexUrl);
  assert.equal(await browser.evaluate('window.__fakeframe.screen'), 'atlas');
  step('atlas opens');

  // Click the first gallery card.
  await browser.click(150, 220);
  assert.equal(await browser.evaluate('window.__fakeframe.screen'), 'play');
  step('gallery card enters a painting');

  const tells = await browser.evaluate(
    'window.__fakeframe.round.tells.map(t => ({x: t.x, y: t.y}))');
  assert.ok(tells.length >= 6, 'tells hidden');

  // Mark the first tell by clicking the ORIGINAL panel (54,168,544x408).
  await browser.click(54 + tells[0].x * 544, 168 + tells[0].y * 408);
  assert.equal(await browser.evaluate('window.__fakeframe.round.found.size'), 1);
  step('mouse find on the original panel');

  // Mark the second on the FORGERY panel (682,168,544x408).
  await browser.click(682 + tells[1].x * 544, 168 + tells[1].y * 408);
  assert.equal(await browser.evaluate('window.__fakeframe.round.found.size'), 2);
  step('mouse find on the forgery panel');

  // Trip a laser at a clean spot.
  const clean = await browser.evaluate(`(() => {
    const ts = window.__fakeframe.round.tells;
    for (let x = 0.05; x < 1; x += 0.05) for (let y = 0.05; y < 1; y += 0.05) {
      if (ts.every(t => Math.hypot(t.x - x, (t.y - y) * 0.75) > t.r + 0.03)) return {x, y};
    }
    return null;
  })()`);
  assert.ok(clean);
  await browser.click(54 + clean.x * 544, 168 + clean.y * 408);
  assert.equal(await browser.evaluate('window.__fakeframe.round.alarms'), 1);
  step('wrong click trips the laser');

  // UV torch button (54,716,210x46).
  await browser.click(159, 739);
  assert.equal(await browser.evaluate('window.__fakeframe.round.uvLeft'), 2);
  assert.ok(await browser.evaluate('window.__fakeframe.round.uvTellId !== null'));
  step('uv torch reveals a tell');

  // Keyboard: arrows + crosshair, pause and resume.
  await browser.key('ArrowRight', 'ArrowRight', 39);
  await browser.key('p', 'KeyP', 80);
  assert.equal(await browser.evaluate('window.__fakeframe.round.phase'), 'paused');
  await browser.key('p', 'KeyP', 80);
  assert.equal(await browser.evaluate('window.__fakeframe.round.phase'), 'playing');
  step('keyboard crosshair, pause, resume');

  // Clear the painting through the exposed rules handle.
  await browser.evaluate(`(() => {
    const f = window.__fakeframe;
    for (const t of f.round.tells) f.mark(t.x, t.y);
  })()`);
  assert.equal(await browser.evaluate('window.__fakeframe.round.phase'), 'cleared');
  step('painting authenticated');

  // Next painting button (850,716,376x46).
  const before = await browser.evaluate('window.__fakeframe.round.index');
  await browser.click(1038, 739);
  assert.equal(await browser.evaluate('window.__fakeframe.round.index'), before + 1);
  step('next painting');

  // Esc back to the atlas.
  await browser.key('Escape', 'Escape', 27);
  assert.equal(await browser.evaluate('window.__fakeframe.screen'), 'atlas');
  step('escape returns to the atlas');

  // Timeout path on a fresh painting.
  await browser.evaluate('window.__fakeframe.startPainting(20)');
  await browser.evaluate('window.__fakeframe.round.secondsLeft = 0.05');
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(await browser.evaluate('window.__fakeframe.round.phase'), 'swept');
  step('alarm sweep ends the round');

  assert.deepEqual(browser.errors, [], `page errors: ${browser.errors.join('; ')}`);
  console.log(`\n${steps} playthrough steps passed, zero page errors.`);
} finally {
  await browser.close();
}
