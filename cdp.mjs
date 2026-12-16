// Minimal Chrome DevTools Protocol driver for the screenshot rig and
// the headless playthrough. Launches the pinned Chrome for Testing
// build, speaks CDP over the built-in WebSocket, collects page
// errors, and can evaluate, click, press keys and capture JPEGs.

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME_BIN
  || join(homedir(), 'workspace/.tmp/chrome-test/chrome-linux64/chrome');

export async function launchChrome({ width = 1280, height = 800 } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'fakeframe-chrome-'));
  const proc = spawn(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--hide-scrollbars',
    '--allow-file-access-from-files',
    `--window-size=${width},${height}`,
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    'about:blank',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  const wsUrl = await new Promise((resolve, reject) => {
    let buf = '';
    const timer = setTimeout(() => reject(new Error('chrome did not start in 20s')), 20000);
    proc.stderr.on('data', (chunk) => {
      buf += chunk;
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    proc.on('exit', (code) => { clearTimeout(timer); reject(new Error(`chrome exited ${code}: ${buf.slice(-400)}`)); });
  });

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let nextId = 1;
  const pending = new Map();
  const listeners = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(`${msg.error.message} (${msg.error.code})`));
      else resolve(msg.result);
    } else if (msg.method && listeners.has(msg.method)) {
      for (const fn of listeners.get(msg.method)) fn(msg.params, msg.sessionId);
    }
  };

  function send(method, params = {}, sessionId = undefined) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }
  function on(method, fn) {
    if (!listeners.has(method)) listeners.set(method, []);
    listeners.get(method).push(fn);
  }

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const page = (method, params) => send(method, params, sessionId);

  const errors = [];
  on('Runtime.exceptionThrown', (p) => {
    errors.push(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'exception');
  });
  on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error') {
      errors.push(p.args?.map((a) => a.value ?? a.description ?? '').join(' '));
    }
  });
  on('Log.entryAdded', (p) => {
    if (p.entry?.level === 'error') errors.push(p.entry.text);
  });

  await page('Page.enable');
  await page('Runtime.enable');
  await page('Log.enable');
  await page('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 1, mobile: false,
  });

  async function navigate(url) {
    const loaded = new Promise((resolve) => {
      const fn = () => resolve();
      on('Page.loadEventFired', fn);
      setTimeout(resolve, 8000);
    });
    await page('Page.navigate', { url });
    await loaded;
    await new Promise((r) => setTimeout(r, 350));
  }

  async function evaluate(expression) {
    const res = await page('Runtime.evaluate', {
      expression, awaitPromise: true, returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || 'evaluate failed');
    }
    return res.result.value;
  }

  async function click(x, y) {
    await page('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await page('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await new Promise((r) => setTimeout(r, 120));
  }

  async function key(name, code = name, vk = 0) {
    await page('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code, windowsVirtualKeyCode: vk });
    await page('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code, windowsVirtualKeyCode: vk });
    await new Promise((r) => setTimeout(r, 100));
  }

  async function screenshotJpeg(quality = 82) {
    const res = await page('Page.captureScreenshot', {
      format: 'jpeg', quality, captureBeyondViewport: false,
    });
    return Buffer.from(res.data, 'base64');
  }

  async function close() {
    try { ws.close(); } catch { /* already closed */ }
    proc.kill('SIGKILL');
    rmSync(profile, { recursive: true, force: true });
  }

  return { navigate, evaluate, click, key, screenshotJpeg, errors, close };
}
