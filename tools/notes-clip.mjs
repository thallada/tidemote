// Film the live annotations frame by frame on a clock of the tool's own (docs/annotations.md): the page's
// performance.now and requestAnimationFrame are taken over once the world is warm, so each frame is exactly 1/fps s
// on from the last however slowly the browser draws it, and every frame is kept. For how marks move
// from frame to frame (an area's shape easing, a label gliding) where a real-time recording would drop frames.
//   node tools/notes-clip.mjs --out runs/notes/clip [--html dist/tidemote.html] [--n 4096] [--warm 40] [--secs 12]
//     [--warmSpeed S] [--fps 30] [--debug 1] [--zoom Z] [--types heat,light,...] [--size 960x600] [--settle 120]
// --types: only those notes told (the others' candidates dropped before each schedule); --zoom: the view held at that
// zoom (no auto camera); --settle: real ms waited after each frame so the readbacks it started can land.
// Writes frames/ (JPEG), clip.mp4 (ffmpeg) and notes.json (the notes on each frame).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { launchOptions, windowFlags } from './lib/browser.mjs';
import { retryAdapter } from './vk.mjs';
import { viewPrefs } from './lib/prefs.mjs';
import { cliArgs } from './lib/args.mjs';
const v = { out: 'runs/notes/clip', html: 'dist/tidemote.html', n: 4096, warm: 40, secs: 12, fps: 30, size: '960x600', settle: 120, ...cliArgs() };
const [w, h] = String(v.size).split('x').map(Number);
const frames = path.join(v.out, 'frames');
fs.rmSync(frames, { recursive: true, force: true });
fs.mkdirSync(frames, { recursive: true });
const html = path.resolve(v.html);
const server = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); fs.createReadStream(html).pipe(res); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
// (installed Chrome on the GPU, as the other tools: under WSL through tools/gpu-node.sh; --browser chromium for Playwright's)
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'clip-')), {
  ...launchOptions({ args: [...windowFlags(w, h), '--enable-unsafe-webgpu'], browser: v.browser || 'chrome' }), viewport: { width: w, height: h } });
const page = ctx.pages()[0];
page.setDefaultTimeout(0);
page.on('pageerror', (e) => console.log(`[page error] ${e.message}`));
await page.addInitScript(retryAdapter);
page.on('console', (m) => { if (v.debug && !/Instance reference/.test(m.text())) console.log(`[console] ${m.text().slice(0, 300)}`); });
await page.addInitScript((view) => {
  if (!sessionStorage.getItem('tm-init')) {
    sessionStorage.setItem('tm-init', '1');
    localStorage.setItem('tidemote.view', JSON.stringify(view));
    localStorage.setItem('tidemote.sound', JSON.stringify({ on: false, volume: 0 }));
  }
  // the clock: real until on(), then moved only by frame(dt)
  const realNow = performance.now.bind(performance), realRAF = requestAnimationFrame.bind(window), realCancel = cancelAnimationFrame.bind(window);
  let virt = null, q = new Map(), nextId = 1e9;
  performance.now = () => (virt == null ? realNow() : virt);
  window.requestAnimationFrame = (cb) => { if (virt == null) return realRAF(cb); q.set(++nextId, cb); return nextId; };
  window.cancelAnimationFrame = (id) => { if (!q.delete(id)) realCancel(id); };
  window.__vclock = {
    on() { virt = realNow(); },
    frame(dt) { virt += dt * 1000; const cbs = [...q.values()]; q = new Map(); for (const cb of cbs) cb(virt); return cbs.length; },
  };
}, viewPrefs({ particles: +v.n, auto: false, labOpen: false }));
await page.goto(`http://127.0.0.1:${server.address().port}`);
await page.waitForFunction(() => globalThis.__tidemote?.state.phase === 'running', null, { polling: 250 });
console.log('running');
if (v.debug) await page.screenshot({ path: path.join(v.out, 'd-running.png') });
await page.keyboard.press('Shift');
await page.waitForFunction(() => document.body.classList.contains('live'), null, { polling: 250 });
await page.mouse.move(w - 2, h / 2);
if (v.types) await page.evaluate((types) => {
  const T = globalThis.__tidemote, only = new Set(types.split(',')), s = T.notes.schedule.bind(T.notes);
  T.notes.schedule = (c) => { T.notes.cands = T.notes.cands.filter((x) => only.has(x.type)); return s(c); };
}, v.types);
// (--warmSpeed: SwiftShader loses its device at Max, so a lower speed there)
const ws = v.warmSpeed ? +v.warmSpeed : Infinity;
console.log(`warming at ×${ws} for ${v.warm} s`);
await page.evaluate((s) => globalThis.__tidemote.setSpeed(s), ws);
await page.waitForTimeout(+v.warm * 1000);
if (v.debug) await page.screenshot({ path: path.join(v.out, 'd-warm.png') });
await page.evaluate(() => globalThis.__tidemote.setSpeed(1));
if (v.zoom) await page.evaluate((z) => { const T = globalThis.__tidemote; T.state.notes = 2; T.cam.zoom = T.cam.zoomTarget = z; }, +v.zoom);
else await page.evaluate(() => { if (!globalThis.__tidemote.director.active) document.getElementById('auto-play').click(); });
if (v.eval) await page.evaluate(v.eval);
await page.waitForTimeout(1500);
await page.evaluate(() => window.__vclock.on());
const log = [], total = Math.round(v.secs * v.fps);
for (let f = 0; f < total; f++) {
  await page.evaluate((dt) => window.__vclock.frame(dt), 1 / v.fps);
  await page.waitForTimeout(+v.settle);
  await page.screenshot({ path: path.join(frames, `f${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88 });
  log.push(await page.evaluate(() => globalThis.__tidemote.notes.notes.filter((n) => n.exitAt == null).map((n) => n.type)));
  if (f % 30 === 0) console.log(`frame ${f}/${total}: ${log[f].join(' ') || '-'}`);
}
fs.writeFileSync(path.join(v.out, 'notes.json'), JSON.stringify(log));
await ctx.close();
server.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(v.fps), '-i', path.join(frames, 'f%05d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '22', path.join(v.out, 'clip.mp4')]);
console.log(`wrote ${path.join(v.out, 'clip.mp4')}`);
