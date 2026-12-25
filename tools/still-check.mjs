// A still world is left on the screen undrawn (src/still.js; docs/performance.md, What keeps the frame rate): checks on
// the built page that a paused world and the one behind the opening menu stop asking anything of the GPU, that each
// thing that changes the picture draws again on the first frame after it, and (with a GPU) that the picture left there
// is the one a frame drawn whole would show. Run it after adding anything that draws, or a field to the engine.
//   npm run build && node tools/still-check.mjs --stub                  no GPU: counts and wakes (tools/lib/gpustub.js)
//   npm run build && TIDEMOTE_VK=1 node tools/still-check.mjs --pictures runs/still          (tools/gpu-node.sh on Windows)
//   TIDEMOTE_VK=1 node tools/still-check.mjs --power --n 262144 --grow 60 --size 1920x1080
// --power: the card's draw, clock and GPU ms a frame, paused and at the menu, resting and drawn every frame in turn, three
// rounds (nvidia-smi); --grow S: a new world run S seconds at Max first; --n: its particles; --file: another built page.
// --no-wakes: the counts and the pictures alone. --selected: only a paused world with a cell selected. --swiftshader: really drawn, without a GPU (Chromium
// composited by SwiftShader's Vulkan; a frame takes about 0.3 s, a rest some 25 s to come).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { execFile } from 'node:child_process';
import { chromium } from 'playwright-core'; import { PNG } from 'pngjs';
import { launchOptions } from './lib/browser.mjs'; import { vkOn, retryAdapter } from './vk.mjs';
const opt = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; }, has = (k) => process.argv.includes(`--${k}`);
const stub = has('stub'), soft = has('swiftshader'), [width, height] = opt('size', '1366x768').split('x').map(Number), n = +opt('n', 65536);
const SOFT = ['--use-webgpu-adapter=swiftshader', '--ignore-gpu-blocklist', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-gl=angle', '--use-angle=swiftshader'];

const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); fs.createReadStream(path.resolve(opt('file', 'dist/tidemote.html'))).pipe(r); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch(stub || soft ? launchOptions({ browser: 'chromium', vk: false, args: ['--enable-unsafe-webgpu', ...(soft ? SOFT : [])] }) : launchOptions({ args: ['--enable-unsafe-webgpu'] }));
const ctx = await browser.newContext({ viewport: { width, height } });
if (stub) await ctx.addInitScript({ path: new URL('./lib/gpustub.js', import.meta.url).pathname });
else if (vkOn) await ctx.addInitScript(retryAdapter);
// (webdriver hidden: the opening menu waits for a visitor)
await ctx.addInitScript((n) => { Object.defineProperty(navigator, 'webdriver', { get: () => false }); window.__MC_MAX = n; localStorage.setItem('tidemote.sound', '{"on":false}'); }, n);
const page = await ctx.newPage(), errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.setDefaultTimeout(300000);
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => globalThis.__tidemote?.state.phase === 'running' && document.getElementById('intro').classList.contains('ask'), null, { polling: 250 });
let bad = 0;
const check = (name, ok, extra = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${extra}`); };

// counted on the page: what is submitted, the passes in it, and each turn of the frame loop (still.rests), drawn or not
await page.evaluate((patience) => {
  const T = __tidemote, d = T.eng.device, C = globalThis.__c = { patience, submits: 0, passes: 0, turns: 0, drawn: 0, whole: T.still?.on };
  globalThis.__errs = [];
  d.addEventListener('uncapturederror', (e) => __errs.push(e.error.message)); d.lost.then((i) => __errs.push(`device lost: ${i.message}`));
  const submit = d.queue.submit; d.queue.submit = function (l) { if (l.length) C.submits++; return submit.call(d.queue, l); };
  const make = d.createCommandEncoder; d.createCommandEncoder = function (...a) { const e = make.apply(d, a); for (const k of ['beginRenderPass', 'beginComputePass']) { const f = e[k]; e[k] = function (...b) { C.passes++; return f.apply(e, b); }; } return e; };
  const rests = T.still.rests; T.still.rests = function (...a) { const r = rests.apply(T.still, a); C.turns++; if (!r) C.drawn++; if (!r && C.last?.[1]) C.woke = `${T.still.why}: ${T.still.diff(T.eng, T.FRAME_OWN).join(', ')}`; else if (r && !C.last?.[1]) T.still.diff(T.eng, T.FRAME_OWN); C.last = [C.turns, r, T.still.why]; if (!r && C.at != null) { C.took ??= C.turns - C.at; } return r; };
  for (const e of ['pointermove', 'keydown', 'resize']) addEventListener(e, () => { if (C.at === null) C.at = C.turns; }, true);
  C.resting = () => new Promise((ok, no) => { const t0 = performance.now(); let k = 0; const f = () => { k = T.still.resting ? k + 1 : 0; if (k > 5) ok(performance.now() - t0); else if (performance.now() - t0 > (patience)) { T.still.diff(T.eng, T.FRAME_OWN); requestAnimationFrame(() => requestAnimationFrame(() => no(new Error(`never rests: ${T.still.why}; engine fields that change: ${T.still.diff(T.eng, T.FRAME_OWN).join(', ') || 'none'}`)))); } else requestAnimationFrame(f); }; f(); });
}, soft ? 600000 : 120000);
const rest = () => page.evaluate(() => __c.resting());
const rate = (ms = 4000) => page.evaluate(async (ms) => { const C = __c, a = { ...C }, t = performance.now(); await new Promise((r) => setTimeout(r, ms)); const s = (performance.now() - t) / 1000, per = (k) => +((C[k] - a[k]) / s).toFixed(1); return { turns: per('turns'), drawn: per('drawn'), submits: per('submits'), passes: per('passes') }; }, ms);
const begin = async () => { await page.keyboard.press('b'); await page.waitForFunction(() => document.body.classList.contains('live')); };
const pause = (on = true) => page.evaluate((on) => { __tidemote.state.paused = on; }, on);
const whole = (on) => page.evaluate((on) => { __tidemote.still.on = !on; __tidemote.still.wake(); }, on);

async function rates(where) {
  await whole(true); await page.waitForTimeout(1000);
  const a = await rate();
  await whole(false); const took = await rest(), b = await rate();
  check(`${where}: nothing asked of the GPU at rest`, b.submits === 0 && b.passes === 0 && b.turns > 0, `a second: drawn every frame ${JSON.stringify(a)}, at rest ${JSON.stringify(b)}; at rest ${(took / 1000).toFixed(1)} s after the last change${b.drawn ? `; woken by ${await page.evaluate(() => __c.woke)}` : ""}`);
}

// each wake: from rest, a change made in the page (or by the mouse and keys), and the first turn of the loop after it
// must draw. Its turns until it drew: 1 is the first.
async function wake(name, change, { byHand = null, back = null } = {}) {
  try {
    await rest();
    if (byHand) {
      // (from the page hearing the event: at null, listening)
      await page.evaluate(() => { __c.at = null; __c.took = null; });
      await byHand(); await page.waitForTimeout(soft ? 2000 : 250);
      const took = await page.evaluate(() => { const t = __c.took; __c.at = undefined; return t; });
      check(`wakes: ${name}`, took === 1, `drawn on turn ${took} after the page heard of it`);
    } else {
      const r = await page.evaluate(async (src) => {
        const T = __tidemote, C = __c, r = new Function('T', `return (${src})(T)`)(T), at = C.turns;
        const done = r?.then ? r.then(() => true, (e) => String(e)) : null;
        while (C.turns === at) await new Promise(requestAnimationFrame);
        const first = C.last;
        return { turns: first[0] - at, rested: first[1], why: first[2], done: done && await Promise.race([done, new Promise((ok) => setTimeout(() => ok('still waiting'), 8000))]) };
      }, change.toString());
      check(`wakes: ${name}`, !r.rested && r.turns === 1 && (r.done === null || r.done === true), `drawn on turn ${r.turns} after it (${r.why})${r.done === null ? '' : `, done: ${r.done}`}`);
    }
    if (back) await page.evaluate((src) => new Function('T', `return (${src})(T)`)(__tidemote), back.toString());
  } catch (e) { check(`wakes: ${name}`, false, e.message.split('\n')[0]); }
}
async function wakes() {
  const at = [Math.round(width / 2), Math.round(height * 0.45)];
  await wake('the camera', (T) => { T.cam.x += 1; });
  await wake('a zoom', (T) => { T.cam.zoomTarget *= 1.2; });
  await wake('a setting of the picture', (T) => { T.eng.settings.exposure *= 1.05; });
  await wake('long exposure', (T) => { T.eng.settings.trails = T.eng.settings.trails ? 0 : 0.45; });
  await wake('the look', (T) => T.look.off(), { back: (T) => T.look.set() });
  await wake('an effect eased by the tuner', (T) => { T.eng.fx.bloom = false; }, { back: (T) => { T.eng.fx.bloom = true; } });
  await wake('the render scale', (T) => T.queueScale(0.85), { back: (T) => T.queueScale(1) });
  await wake('the display (HDR asked for)', (T) => { T.display.set({ caps: { hdrScreen: true, toneMapping: true }, prefs: { hdr: true } }); }, { back: (T) => { T.display.set({ caps: { hdrScreen: false } }); } });
  await wake('a highlight', (T) => T.eng.setFocus({ kinds: new Uint32Array(32) }), { back: (T) => T.eng.setFocus() });
  await wake('a pipeline landing', (T) => { T.eng.pLoupe = null; T.eng.want?.('point', 'loupe'); });
  await wake('a pick', (T) => T.eng.requestPick([1, 1], 1, 0xffffffff));
  await wake('a portrait asked for', (T) => T.display.preview());
  await wake("a tool's look at the canvas", (T) => new Promise((ok) => { T.display.onFrame(ok); }));
  await wake('the light', (T) => { T.eng.ambient += 0.01; });
  await wake('a tunable', (T) => { T.eng.K.tightFrom += 0.01; }, { back: (T) => { T.eng.K.tightFrom -= 0.01; } });
  await wake('a write to the GPU from anywhere', (T) => { T.eng.device.queue.writeBuffer(T.eng.b.focus, 0, new Uint32Array(4)); });
  await wake('a field the engine has never had', (T) => { T.eng.someNewFeature = { strength: 1 }; });
  await wake('...and a change deep inside it', (T) => { T.eng.someNewFeature.strength = 2; }, { back: (T) => { delete T.eng.someNewFeature; } });
  await wake('annotations', (T) => { T.state.notes = 2; }, { back: (T) => { T.state.notes = 0; } });
  await wake('a new world', (T) => T.eng.seed(T.eng.count));
  await wake('a film', (T) => { T.filmAct(); }, { back: (T) => { T.filmAct(); } });
  await page.waitForTimeout(1500);
  await wake('the auto camera', (T) => T.input.act('auto'), { back: (T) => T.input.act('auto') });
  await wake('the tab shown again', () => { document.dispatchEvent(new Event('visibilitychange', { bubbles: true })); });
  await wake('printing', () => { dispatchEvent(new Event('beforeprint')); });
  await wake('the world saved', (T) => T.eng.readState());
  await wake('the loupe under the mouse', null, { byHand: () => page.mouse.move(...at) });
  await wake('the loupe moved', null, { byHand: () => page.mouse.move(at[0] + 40, at[1]) });
  await wake('its magnification', null, { byHand: () => page.keyboard.press(']') });
  await wake('a tool taken in hand', null, { byHand: () => page.keyboard.press('3') });
  await page.keyboard.press('0');
  await wake('the Field Lab folded, its glass over the view', null, { byHand: () => page.keyboard.press('l') });
  await wake('the menu', null, { byHand: () => page.keyboard.press('Escape') });
  await page.keyboard.press('Escape');
  await wake('the window resized', null, { byHand: () => page.setViewportSize({ width: width - 60, height: height - 40 }) });
  const cdp = await ctx.newCDPSession(page);
  await wake('the device pixel ratio', null, { byHand: () => cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false }) });
  await cdp.send('Emulation.clearDeviceMetricsOverride'); await page.setViewportSize({ width, height });
  await wake('the world run on', (T) => { T.state.paused = false; }, { back: (T) => { T.state.paused = true; } });
  await wake('one frame let run', (T) => { T.state.paused = false; requestAnimationFrame(() => requestAnimationFrame(() => { T.state.paused = true; })); });
  await rest();
}

// The picture left on the screen, against itself 10 s later, and against a frame drawn whole with the picture's clock held
// where it stood (the grain and the haze the same). The second without long exposure: its picture is the mean of many
// moments of the silt's twinkle, which no one moment held still can match (up to 35 of 255 on dense silt).
async function pictures(dir) {
  fs.mkdirSync(dir, { recursive: true });
  await page.mouse.move(2, 2); await page.evaluate(() => { document.body.classList.add('cursor-off'); });
  await page.addStyleTag({ content: '.mv-live { visibility: hidden }' }); // (the replay's light, the page's own, blinks as frames are drawn)
  const shot = async (name) => { const b = await page.screenshot({ path: path.join(dir, `${name}.png`) }); return PNG.sync.read(b); };
  const diff = (a, b) => { let c = 0, m = 0; for (let i = 0; i < a.data.length; i++) { const d = Math.abs(a.data[i] - b.data[i]); if (d) c++; if (d > m) m = d; } return { differ: c, most: m }; };
  // (a change of the page's own between two pictures, as a pipeline landing late, is drawn with new grain: said, and
  // the pair taken again)
  const drawn = () => page.evaluate(() => ({ drawn: __c.drawn, why: __c.woke }));
  let a, b, at, r;
  for (let i = 0; i < 4; i++) {
    await rest(); await page.waitForTimeout(2500); at = await drawn();
    a = await shot('at-rest'); await page.waitForTimeout(10000); b = await shot('10s-later');
    const then = await drawn(); r = diff(a, b);
    if (then.drawn === at.drawn) break;
    console.log(`     drawn again between the pictures, ${then.drawn - at.drawn} frames so far (${then.why}): ${JSON.stringify(r)}; taken again`); at = null;
  }
  check('pictures: at rest, the same 10 s later', !!at && !r.differ, JSON.stringify(r));
  const trails = await page.evaluate(() => { const s = __tidemote.eng.settings, was = s.trails; s.trails = 0; __tidemote.still.wake(); return was; });
  await rest(); await page.waitForTimeout(500); a = await shot('at-rest-short');
  const drew = await page.evaluate(async () => {
    const T = __tidemote, time = T.still.time, held = T.eng._animAt, before = __c.drawn;
    T.still.time = () => held; T.still.wake();
    while (__c.drawn === before) await new Promise(requestAnimationFrame);
    await __c.resting(); T.still.time = time;
    return __c.drawn - before;
  });
  r = diff(a, await shot('drawn-whole')); check('pictures: the same as frames drawn whole, the clock held, no long exposure (to 1 of 255)', r.most <= 1, `${JSON.stringify(r)}, ${drew} frames drawn`);
  await page.evaluate((t) => { __tidemote.eng.settings.trails = t; __tidemote.still.wake(); }, trails);
}

// A cell selected in a paused world (its specimen open, its close-up drawn) rests too, and what changes it draws.
async function selected() {
  // (the species with the most cells, one of a body if any of the five largest has one)
  let sel = null;
  const largest = await page.evaluate(() => [...__tidemote.life().reg.values()].filter((sp) => sp.alive > 0).sort((a, b) => b.alive - a.alive).slice(0, 5).map((sp) => sp.serial));
  for (const serial of largest) {
    await page.evaluate((serial) => { __tidemote.findMember(serial); }, serial);
    await page.waitForTimeout(soft ? 15000 : 2500);
    sel = await page.evaluate(() => { const T = __tidemote, s = T.ride.sel(); if (T.ride.state.on) T.input.act('ride'); return s && !s.lost ? { id: s.id, cells: T.ride.members()?.length || 1 } : null; });
    if (sel?.cells > 1) break;
  }
  check('a living cell selected', !!sel, JSON.stringify(sel));
  await page.mouse.move(2, 2);
  if (!sel) return;
  check('its close-up shown', await page.evaluate(() => document.getElementById('specimen').clientWidth > 0 && __tidemote.state.closeup), 'a wide enough --size');
  await rates('paused, a cell selected');
  if (has('power')) { await power('paused, a cell selected'); return; }
  await wake('the close-up put away', (T) => { T.state.closeup = !T.state.closeup; });
  await wake('the close-up shown', (T) => { T.state.closeup = !T.state.closeup; });
  await wake('the close-up zoomed', (T) => { T.state.specCells *= 1.2; });
  await wake('the view turned to another place', (T) => { T.cam.x += 1; });
  if (has('pictures')) await pictures(path.join(opt('pictures', 'runs/still'), 'selected'));
  await wake('deselected', (T) => T.deselect());
}

const smi = () => new Promise((ok) => execFile('nvidia-smi', ['--query-gpu=power.draw,clocks.gr,utilization.gpu', '--format=csv,noheader,nounits'], (e, out) => ok(e ? null : out.trim().split('\n')[0].split(',').map(Number))));
const med = (a) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? +s[s.length >> 1].toFixed(2) : null; };
async function power(where) {
  // (once, before the first rest: a hook set again is an engine field changed, which draws)
  await page.evaluate(() => { const e = __tidemote.eng, was = e.onGpuTime; if (!globalThis.__ms) { globalThis.__ms = []; e.onGpuTime = (...a) => { __ms.push(a[0]); was(...a); }; } });
  for (let i = 0; i < 3; i++) for (const on of [true, false]) {
    await whole(on); if (!on) await rest();
    await page.waitForTimeout(6000); // (the card's clock and its power reading settle)
    await page.evaluate(() => { __ms.length = 0; });
    const got = [], a = rate(6000);
    for (let k = 0; k < 11; k++) { const s = await smi(); if (s) got.push(s); await new Promise((r) => setTimeout(r, 500)); }
    const r = await a, ms = await page.evaluate(() => __ms);
    console.log(`power ${where}, ${on ? 'drawn every frame' : 'at rest          '}: ${med(got.map((s) => s[0]))} W, ${med(got.map((s) => s[1]))} MHz, ${med(got.map((s) => s[2]))}% busy, ${ms.length ? `${med(ms)} ms GPU a frame` : 'no GPU time'}, ${r.drawn} frames, ${r.submits} submits a second`);
  }
  await whole(false);
}

console.log(`${stub ? 'a stub for a GPU' : await page.evaluate(() => { const i = __tidemote.eng.device.adapterInfo; return [i?.vendor, i?.architecture, i?.description].join(' '); })}, ${await page.evaluate(() => __tidemote.eng.count)} particles, ${width}x${height}`);
await page.waitForFunction(() => !__tidemote.eng.late || __tidemote.eng.late.done >= __tidemote.eng.late.total, null, { polling: 500 });
if (!has('selected')) await rates('the opening menu');
if (has('power') && !has('selected')) await power('at the menu');
await begin();
if (+opt('grow', 0)) { await page.evaluate(() => __tidemote.setSpeed(Infinity)); await page.waitForTimeout(+opt('grow', 0) * 1000); await page.evaluate(() => __tidemote.setSpeed(1)); await page.waitForTimeout(2000); }
else await page.waitForTimeout(1500);
await page.mouse.move(2, 2);
// (the auto camera, which begins by itself after a minute, glides on over a paused world)
await page.evaluate(() => { __tidemote.state.auto = false; __tidemote.director.stop(); });
await pause();
if (!has('selected')) {
  await rates('paused');
  if (has('power')) await power('paused');
  if (has('pictures')) await pictures(opt('pictures', 'runs/still'));
}
if (!stub) await selected(); // (a stub's world has nothing living to select)
if (!has('power') && !has('no-wakes') && !has('selected')) await wakes();
errs.push(...await page.evaluate(() => __errs));
check('no page or WebGPU errors', !errs.length, errs.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(bad ? `${bad} failed` : 'all ok');
process.exit(bad ? 1 : 0);
