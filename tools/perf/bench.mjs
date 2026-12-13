// Profile the page in a real browser on the real GPU: Windows Chrome driven by playwright-core,
// serving dist/ from here. Under WSL run it with tools/gpu-node.sh (Windows Node).
//
//   tools/gpu-node.sh tools/perf/bench.mjs --plan tools/perf/plans/baseline.json --out runs/perf/baseline.json
//
// A plan is { worlds: [{ name, n, mature }], scenarios: [{ name, world, zoom, ... }] }. A world of
// n particles is grown once at Max for `mature` real seconds, saved to runs/perf/worlds/NAME.bin and
// loaded again for every scenario on it (and on later runs: delete the file to grow a new one), so
// every scenario starts from the same moment of the same world. A world's `file` may instead name a
// .tidemote file (saved from Settings → Worlds) in runs/perf/worlds/. A world with no `mature` is only loaded: grow it
// first with a plan that has one (audio, loop, max and step load the w1m and w4m that baseline.json grows), and the
// .tidemote that heaps, follow and lab open (slow.tidemote) is a world saved from the page, not in the repo; a plan
// missing either stops before the browser opens, naming the world and what makes it. A scenario sets:
//   zoom   css px per world unit (cells resolve from about 35, interiors 150, fine detail 400), 'fit',
//          or 'saved' (the camera a world opened from a .tidemote file was saved with)
//   at     [x, y] world units the view centers on (default: the commonest species' densest patch)
//   speed  1 (default), 4, 'max' ...   fps: the target frame rate (0: the display's)
//   scale  'auto' (default) or a fixed render scale   select: pick a cell of the commonest species
//   sound  false (default)   seconds: how long to measure (default 8)   settle: seconds before (3)
//   mouse  'sweep': the pointer moves over the view while measuring (the loupe, if on, follows it)
//   adapt  'keep': the frame rate and scale left to the page's adaptive quality, unreset (fps, scale unused);
//          'off': none at all, the frame rate aimed for held however long frames take
//   prefs  more settings (eng.settings keys: bloom, optics, specks, lod, links, nodes, trails)
//   look   the microscope's look (src/look.js) 'on' or 'off' (left as it was when unset), or tunables over Darkfield's
//          ({ "dof": 0 }: without the shallow focus)
//   species  follow a cell of the named species (follow: false keeps it selected, the camera still)
//   effects  the tuner's dressing (src/tuner.js): 'low' or 'high' fixes every knob cheapest or best, 'auto' leaves them
//   tune   single knobs fixed after effects, { id: level index } (src/tuner.js KNOBS)
//   frames every frame's passes kept, up to that many   thermalEvery  (--android) the phone's thermal state every N s
//   lab    a Field Lab tab to hold open ('species', 'census', ...; closed by default); its updates are timed
//   auto   true: the auto camera films while measuring (as the p key starts it; zoom is then the director's)
//   pinNotes  a regex of note keys: the annotations' notes pinned once one matching shows (pinWait s at most), so
//          every build is measured on the same notes (still views: zoom and adapt 'off' with them)
//   eval   an expression of the page's (T: globalThis.__tidemote) run before settling
//   shots  [{ name, eval, run, wait }]: screenshots after measuring (OUT-WORLD-SCENARIO-NAME.png), each after its
//          expression of the page's (T: globalThis.__tidemote), the world run `run` s more, then paused `wait` ms
//   probe  an expression of the page's (T: globalThis.__tidemote) evaluated every second, kept as probes: [[ms, value]]
//   gaps   true: every submitted frame's time and perf.waits kept (gaps) with the display interval measured (rafMs)
//   trace  seconds of a Chrome trace and a JS CPU profile taken while measuring (from its start): OUT-WORLD-SCENARIO.trace.json
//          and .cpuprofile beside the report, summarized by tools/perf/trace.mjs (main thread per frame, tasks, GC);
//          jsOnly: true, the JS profile alone (a minute's trace runs past a gigabyte); traceCats: the trace's categories
// --android runs Chrome on the phone adb is connected to (tools/android.mjs: on USB under WSL through gpu-node.sh), each
// scenario with the phone's thermal state and battery beside it (`phone`).
// --electron EXE runs the packaged desktop app (desktop/) instead, launched afresh for each world, its
// page as it ships (app://tidemote/) and the window's content --width x --height: compare it with Chrome
// at the same content size (Chrome's --width/--height are its window's, the report has its canvas). Under WSL copy
// desktop/out/Tidemote-win32-x64 to a Windows folder first: run from \\wsl.localhost its page crashes at once.
// It runs in a profile of its own. --quantized leaves Chrome's timestamps rounded, as a visitor's are.
// Every frame's passes are timed on the GPU (eng.passProfile); the report has frame intervals,
// GPU time per frame and per pass, the page's own CPU time per frame and the render scale.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { retryAdapter } from '../vk.mjs';
import { launchOptions, UNTHROTTLED } from '../lib/browser.mjs';
import { viewPrefs } from '../lib/prefs.mjs';
import { loadBinWorld, saveBinWorld } from '../lib/world.mjs';
import { androidChrome, serve, phoneState } from '../android.mjs';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { chromium, _electron } from 'playwright-core';

const { values: v } = parseArgs({ options: {
  plan: { type: 'string' }, out: { type: 'string' }, only: { type: 'string' },
  width: { type: 'string', default: '2560' }, height: { type: 'string', default: '1440' },
  chrome: { type: 'string' }, // (else Windows Chrome, or macOS's: tools/lib/browser.mjs)
  dist: { type: 'string', default: 'dist' }, electron: { type: 'string' }, quantized: { type: 'boolean' }, keep: { type: 'boolean' }, linux: { type: 'boolean' }, android: { type: 'boolean' }, dpr: { type: 'string', default: '1' },
  uncapped: { type: 'boolean' }, labels: { type: 'boolean' },
} });
const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const plan = JSON.parse(fs.readFileSync(v.plan, 'utf8'));
const worldDir = path.join(root, 'runs/perf/worlds');
fs.mkdirSync(worldDir, { recursive: true });
// every world the plan's scenarios need is here or grown by it: else stop now, naming it and what makes it
{
  const only = v.only ? new RegExp(v.only) : null, plans = path.join(root, 'tools/perf/plans');
  const growers = (name) => fs.readdirSync(plans).filter((f) => f.endsWith('.json')).filter((f) => {
    try { return JSON.parse(fs.readFileSync(path.join(plans, f), 'utf8')).worlds?.some((x) => (x.file || x.name) === name && x.mature > 0); } catch { return false; }
  });
  const missing = [];
  for (const w of plan.worlds) {
    if (w.fresh || !plan.scenarios.some((s) => s.world === w.name && (!only || only.test(s.name)))) continue;
    if (w.file?.endsWith('.tidemote')) {
      if (!fs.existsSync(path.join(worldDir, w.file))) missing.push(`world ${w.name}: runs/perf/worlds/${w.file} is missing. It is a world saved from the page, not in the repo: save one of about ${w.n} particles (Settings → Worlds) and put its .tidemote file there under that name.`);
    } else if (!(w.mature > 0) && !fs.existsSync(path.join(worldDir, `${w.file || w.name}.bin`))) {
      const g = growers(w.file || w.name);
      missing.push(`world ${w.name}: runs/perf/worlds/${w.file || w.name}.bin is missing and this plan only loads it (no mature). ${g.length ? `Grow it first with ${g.map((f) => `--plan tools/perf/plans/${f}`).join(' or ')}.` : 'Give it a mature (seconds grown at Max) to grow it.'}`);
    }
  }
  if (missing.length) { for (const m of missing) console.error(m); process.exit(2); }
}
const dist = path.resolve(root, v.dist);

// ---- a static server for the page and the saved worlds (PUT saves one)
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (req.method === 'PUT' && url.startsWith('/worlds/')) {
    const file = path.join(worldDir, path.basename(url));
    const out = fs.createWriteStream(file);
    req.pipe(out);
    out.on('finish', () => { res.writeHead(200); res.end('ok'); });
    return;
  }
  const file = url.startsWith('/worlds/') ? path.join(worldDir, path.basename(url))
    : url.startsWith('/pages/') ? path.join(root, 'runs/perf/pages', path.basename(url)) : path.join(dist, url === '/' ? 'tidemote.html' : url);
  if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  // the desktop app's page (app://tidemote) fetches worlds from here too
  res.writeHead(200, { 'content-type': file.endsWith('.html') ? 'text/html' : 'application/octet-stream', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://${v.android ? 'localhost' : '127.0.0.1'}:${server.address().port}`;
if (v.android) serve(server.address().port);

const W = +v.width, H = +v.height;
const userDir = fs.mkdtempSync(path.join(process.env.TEMP || process.env.TMPDIR || '/tmp', 'tidemote-perf-'));
const args = [`--window-size=${W},${H}`, '--window-position=0,0', ...(v.quantized ? [] : ['--enable-webgpu-developer-features']), '--autoplay-policy=no-user-gesture-required',
  // (silent: a run's soundtrack still plays through the audio thread, unheard)
  '--mute-audio', ...UNTHROTTLED,
  // --uncapped: no vsync and no frame-rate limit, so the GPU never idles and an Apple GPU's clock holds steady (compare
  // builds this way, with fps 0 and adapt 'off')
  ...(v.uncapped ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
  // --labels: WebGPU's labels on Metal's encoders, for Instruments (xctrace's Metal System Trace)
  ...(v.labels ? ['--enable-dawn-features=use_user_defined_labels_in_backend'] : []), '--no-first-run', '--no-default-browser-check',
  // --dpr 2 on a shown Chrome: device pixels per CSS pixel as a Retina screen's (the window's size is then in CSS pixels)
  ...(+v.dpr !== 1 && !v.linux && !v.android && !v.electron ? [`--force-device-scale-factor=${v.dpr}`] : [])];
let ctx = null, desk = null;
async function launch() {
  if (v.android) { ctx ??= await androidChrome(); return; }
  if (v.electron) {
    desk = await _electron.launch({ executablePath: v.electron, args: [...UNTHROTTLED, `--user-data-dir=${userDir}`], env: { ...process.env, TIDEMOTE_STEAM_APPID: '' } });
    await desk.firstWindow();
    await desk.evaluate(({ BrowserWindow }, [w, h]) => { const win = BrowserWindow.getAllWindows()[0]; win.setPosition(0, 0); win.setContentSize(w, h); }, [W, H]);
    ctx = desk.context();
    return;
  }
  // On Linux without a display (--linux): Playwright's Chromium, headless, on the GPU through Vulkan (tools/vk.mjs)
  ctx ??= await chromium.launchPersistentContext(userDir, { ...launchOptions({ args, vk: !!v.linux, executablePath: v.chrome }),
    ...(v.linux ? { viewport: { width: W, height: H }, deviceScaleFactor: +v.dpr } : { viewport: null }) });
}
const report = { when: new Date().toISOString(), window: [W, H], worlds: {}, scenarios: [] };

async function openPage(n, extra = {}, k = null, init = null, html = null) {
  await launch();
  const page = ctx.pages()[0] || await ctx.newPage();
  page.setDefaultTimeout(0);
  if (init) await page.addInitScript(init);
  // the first adapter asked for in a headless page can come back null: ask once more
  if (v.linux) await page.addInitScript(retryAdapter);
  await page.addInitScript((view) => {
    if (sessionStorage.getItem('tm-init')) return;
    sessionStorage.setItem('tm-init', '1');
    localStorage.setItem('tidemote.view', JSON.stringify(view));
    localStorage.setItem('tidemote.sound', JSON.stringify({ on: false, volume: 0.5 }));
  }, viewPrefs({ particles: n ?? null, auto: false, labOpen: false, ...extra }));
  page.on('console', (m) => { if (m.type() === 'error' || /tidemote|perf/.test(m.text())) console.log(`  [page] ${m.text()}`); });
  page.on('pageerror', (e) => console.log(`  [page error] ${e.message}`));
  const hash = k ? `#k=${encodeURIComponent(JSON.stringify(k))}` : '';
  if (desk) { if (html) throw new Error('--electron runs the packaged page only'); await page.goto(`app://tidemote/${hash}`); await page.reload(); }
  else await page.goto(`${base}/${html ? `pages/${html}.html` : 'tidemote.html'}${hash}`);
  await page.waitForFunction(() => globalThis.__tidemote && globalThis.__tidemote.state.phase === 'running', null, { polling: 250 });
  // without a user gesture the page holds the world on its intro: a key lets it begin
  if (v.linux || v.android) await page.keyboard.press('Shift');
  // the intro gone (the page as it plays: the auto camera waits for it), before a world is loaded
  await page.waitForFunction(() => document.body.classList.contains('live'), null, { polling: 250 });
  report.browser ??= await page.evaluate(async () => {
    const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    return { ua: navigator.userAgent, adapter: a.info && [a.info.vendor, a.info.architecture, a.info.description].join(' / '), wgsl: [...navigator.gpu.wgslLanguageFeatures], dpr: devicePixelRatio };
  });
  return page;
}

// grow a world at Max, or load the saved one
async function world(page, w) {
  if (w.file?.endsWith('.tidemote')) {
    // a world saved from the page (Settings → Worlds), with its camera and record
    const t0 = Date.now();
    const ok = await page.evaluate(async (url) => globalThis.__tidemote.openWorld(await (await fetch(url)).arrayBuffer()), `${base}/worlds/${w.file}`);
    if (!ok) throw new Error(`world ${w.name}: could not open ${w.file}`);
    console.log(`world ${w.name}: opened ${w.file} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    return;
  }
  const file = path.join(worldDir, `${w.file || w.name}.bin`);
  if (fs.existsSync(file)) {
    const t0 = Date.now();
    await loadBinWorld(page, `${base}/worlds/${w.file || w.name}.bin`);
    // a .bin is raw buffers, unchecked: one saved before a layout change loads as noise, lifeless
    // (counted by the census a moment later: on a phone still compiling, some seconds)
    let living = 0;
    for (let i = 0; i < 10 && !living; i++) { await page.waitForTimeout(2000); living = await page.evaluate(() => globalThis.__tidemote.life().counts[3]); }
    if (!living) throw new Error(`world ${w.name}: nothing lives in ${file} (saved before a buffer layout changed?): delete it to grow a new one`);
    console.log(`world ${w.name}: loaded in ${((Date.now() - t0) / 1000).toFixed(1)} s, ${living} living`);
    return;
  }
  console.log(`world ${w.name}: growing ${w.n} particles at Max for ${w.mature} s`);
  await page.evaluate(() => { const T = globalThis.__tidemote; T.state.paused = false; T.setSpeed(Infinity); });
  await page.waitForTimeout(w.mature * 1000);
  const info = await saveBinWorld(page, `${base}/worlds/${w.file || w.name}.bin`, { speed: 1 });
  console.log(`world ${w.name}: saved at ${info.simTime.toFixed(0)} sim s, ${info.living} living, ${info.species} species`);
  report.worlds[w.name] = info;
}

// a step-only scenario: the simulation step dispatch by dispatch, every repetition from the same moment
async function stepBench(page, sc) {
  return page.evaluate(async (sc) => {
    const T = globalThis.__tidemote, { state, eng } = T;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    state.paused = true;
    await sleep(200);
    const med = (a) => { const s = [...a].sort((x, y) => x - y); return +s[s.length >> 1].toFixed(4); };
    // (a coarse step's pipelines compile after the first frames)
    while ((sc.ticks || 1) > 1 && eng.coarseReady === false) await sleep(250);
    const keep = eng.snapshot(), per = {}, dt = (sc.ticks || 1) / 60;
    for (let i = 0; i < 3; i++) await eng.profileStep(dt);
    for (let r = 0; r < (sc.reps || 30); r++) {
      eng.restore(keep);
      for (const [k, ms] of await eng.profileStep(dt)) (per[k] ||= []).push(ms);
    }
    eng.restore(keep);
    for (const b of Object.values(keep.gpu)) b.destroy();
    state.paused = false;
    const dispatch = Object.fromEntries(Object.entries(per).map(([k, a]) => [k, med(a)]));
    return { name: sc.name, count: eng.count, scan: eng.maxScan, living: T.life().counts[3], level: eng.level, frost: eng.frost, total: +Object.values(dispatch).reduce((a, b) => a + b, 0).toFixed(3), dispatch };
  }, sc);
}

// growth: a fresh world run at a speed, its step timed every `every` real seconds against its life
async function growth(page, sc) {
  return page.evaluate(async (sc) => {
    const T = globalThis.__tidemote, { state, eng, perf } = T;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    T.setSpeed(sc.speed === 'max' ? Infinity : sc.speed ?? 1);
    const out = [], t0 = performance.now();
    while (performance.now() - t0 < sc.seconds * 1000) {
      await sleep((sc.every || 10) * 1000);
      state.paused = true; await sleep(100);
      const d = {};
      for (let i = 0; i < 3; i++) for (const [k, ms] of await eng.profileStep(1 / 60)) d[k] = (d[k] || 0) + ms / 3;
      state.paused = false;
      const L = T.life();
      out.push({ wall: Math.round((performance.now() - t0) / 1000), sim: Math.round(eng.simTime), living: L.counts[3], species: L.alive, fps: +perf.fps.toFixed(1), aim: perf.slow, why: perf.why, gpu: +perf.gpu.toFixed(2),
        step: +Object.values(d).reduce((a, b) => a + b, 0).toFixed(3), life: +d.lifeMain.toFixed(3), scale: +T.renderScale().toFixed(2) });
      console.log(`perf growth ${JSON.stringify(out.at(-1))}`);
    }
    return { name: sc.name, count: eng.count, calib: perf.calib ?? null, growth: out };
  }, sc);
}

// warm: a fresh world run at Max from its first moment until `until` seconds of simulated time, timed in
// real seconds, with the share of GPU time spent stepping (the rest is drawing, which hiding would save)
async function warm(page, sc) {
  return page.evaluate(async (sc) => {
    const T = globalThis.__tidemote, { state, eng } = T;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    while (state.phase !== 'running') await sleep(20);
    const g = { all: 0, sim: 0 }, out = [], sim0 = eng.simTime;
    eng.passProfile = true;
    eng.onPassTimes = (times, f) => { if (f.ms > 0 && f.ms < 1000) { g.all += f.ms; g.sim += f.simMs; } };
    T.setSpeed(Infinity);
    const t0 = performance.now();
    while (eng.simTime - sim0 < (sc.until ?? 120)) {
      await sleep(500);
      out.push([+((performance.now() - t0) / 1000).toFixed(1), Math.round(eng.simTime - sim0), T.life().counts[3]]);
    }
    const wall = (performance.now() - t0) / 1000;
    eng.passProfile = false; eng.onPassTimes = null;
    T.setSpeed(1);
    return { name: sc.name, count: eng.count, wall: +wall.toFixed(1), simShare: +(g.sim / g.all).toFixed(3), series: out };
  }, sc);
}

// one scenario: set it up, settle, measure
async function measure(page, sc) {
  if (sc.kind === 'step') return stepBench(page, sc);
  if (sc.kind === 'growth') return growth(page, sc);
  if (sc.kind === 'warm') return warm(page, sc);
  return page.evaluate(async (sc) => {
    const T = globalThis.__tidemote, { state, cam, perf, eng } = T;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    Object.assign(eng.settings, sc.prefs || {});
    // the look (src/look.js), on or off (a build without it ignores this)
    if (sc.look && T.look) { if (sc.look === 'off') T.look.off(); else T.look.set(typeof sc.look === 'object' ? sc.look : {}); }
    // the tuner's dressing ('auto', 'low', 'high'; a build without it ignores this)
    if (sc.effects && T.setEffects) T.setEffects(sc.effects);
    // single knobs fixed ({ id: level index }), after effects
    if (sc.tune && T.setTune) T.setTune(sc.tune);
    // a 2-tick step spread over two frames where needed ('auto') or never ('off'; Settings → Perf → Split steps)
    if ('split' in state.perf) state.perf.split = sc.split ?? 'auto';
    if (sc.adapt !== 'keep') { state.perf.fps = sc.fps ?? 0; T.setScale(sc.scale ?? 'auto'); }
    // aim at the commonest species' densest patch (findMember follows it; unfollow unless selecting)
    // ('saved' keeps the camera a .tidemote world was saved with; at: a spot of its own)
    if (sc.zoom !== 'saved') {
      const L = T.life();
      let top = null;
      for (const sp of L.reg.values()) if (sp.alive && (!top || sp.pop > top.pop)) top = sp;
      // species: follow a cell of the species of that name (as picking one and pressing c does)
      if (sc.species) { top = [...L.reg.values()].find((sp) => sp.alive && sp.name === sc.species); if (!top) throw new Error(`no living ${sc.species}`); }
      if (sc.at) { cam.x = sc.at[0]; cam.y = sc.at[1]; } else if (top) await T.findMember(top.serial);
      await sleep(300);
      if (!sc.select && !sc.species) { const c = { x: cam.x, y: cam.y }; T.deselect(); Object.assign(cam, c); }
      state.follow = !!(sc.select || sc.species) && sc.follow !== false;
      // zoom 1 fits the world to the window; sc.zoom is css px per world unit
      const ppuFit = Math.max(innerWidth / eng.grid[0], innerHeight / eng.grid[1]);
      const z = sc.zoom === 'fit' || sc.zoom == null ? 1 : Math.min(T.maxZoom(), Math.max(1, sc.zoom / ppuFit));
      cam.zoom = cam.zoomTarget = z; cam.anchor = null;
    }
    if (sc.lab) T.lab.open(sc.lab); else T.lab?.close();
    if (sc.sound) { if (!T.sound.on) await T.sound.setOn(true); } else if (T.sound.on) await T.sound.setOn(false);
    T.setSpeed(sc.speed === 'max' ? Infinity : sc.speed ?? 1);
    // 'off': no adaptation at all (the frame rate aimed for held, whatever the frames cost)
    if (sc.adapt === 'off') { perf.slow = 1; perf.lastAdjust = Infinity; }
    // eval: an expression of the page's (T) run before settling (a setting to compare on the same page and scene)
    if (sc.eval) new Function('T', sc.eval)(T);
    await sleep((sc.settle ?? 3) * 1000);
    // pinNotes: wait (at most pinWait s) until a note whose key matches shows, settled 3 s, and pin the notes showing
    // (src/notes.js pinned): every build measured on the same notes
    let pinned = null;
    if (sc.pinNotes && T.notes) {
      const re = new RegExp(sc.pinNotes), until = performance.now() + (sc.pinWait ?? 180) * 1000;
      while (performance.now() < until) {
        const n = T.notes.notes.find((x) => re.test(x.key) && x.exitAt == null);
        if (n && performance.now() / 1000 - n.born > 3) { T.notes.pinned = true; pinned = T.notes.notes.map((x) => x.key); break; }
        await sleep(250);
      }
      if (!pinned) throw new Error(`no note matching ${sc.pinNotes} in ${sc.pinWait ?? 180} s`);
    }
    // ---- record
    const rec = { slow: [], raf: [], submits: [], encode: [], gpu: [], sim: [], steps: 0, passes: {}, passFrames: 0, scale: [], long: 0, longMs: 0 };
    const origFrame = eng.frame.bind(eng);
    rec.dts = [];
    // gaps: every submit's [ms since recording began, frames that waited on the GPU so far in the page's window (perf.waits)]
    rec.gaps = sc.gaps ? [] : null;
    eng.frame = (o) => { const t = performance.now(); if (rec.dts.length < 40) rec.dts.push([+o.simDt.toFixed(4), o.steps, o.paused ? 1 : 0]); origFrame(o); rec.encode.push(performance.now() - t); rec.submits.push(t); if (rec.gaps) rec.gaps.push([+(t - t0).toFixed(1), perf.waits]); };
    eng.passProfile = true;
    // the Lab's updates (main-thread time each)
    rec.lab = [];
    const origLab = T.lab?.render;
    if (T.lab) T.lab.render = (f) => { const t = performance.now(); origLab(f); const ms = performance.now() - t; if (ms > 0.05) rec.lab.push(ms); };
    rec.series = []; rec.spikes = [];
    // frames: every frame's passes as they were, up to that many ({ names, rows: [ms since, frame ms, step ms, ...each name's ms] })
    rec.frames = sc.frames ? { names: [], rows: [] } : null;
    let t0 = performance.now();
    eng.onPassTimes = (times, f) => {
      if (rec.series.length < (sc.series ? 2000 : 90)) rec.series.push([+(performance.now() - t0).toFixed(1), f.nSteps, +f.ms.toFixed(2)]);
      // the passes of a frame far over budget, as they were
      if (f.ms > 40 && rec.spikes.length < 40) rec.spikes.push({ t: Math.round(performance.now() - t0), ms: +f.ms.toFixed(1), ppu: +(eng.lastCam ? eng.lastCam.ppu : 0).toFixed(1), passes: Object.fromEntries(times.filter(([, ms]) => ms > 0.5).map(([k, ms]) => [k, +ms.toFixed(2)])) });
      if (!(f.ms > 0 && f.ms < 1000)) return;
      rec.gpu.push(f.ms); rec.sim.push(f.simMs); rec.steps += f.nSteps; rec.passFrames++;
      for (const [name, ms] of times) rec.passes[name] = (rec.passes[name] || 0) + ms;
      if (rec.frames && rec.frames.rows.length < sc.frames) {
        const row = [+(performance.now() - t0).toFixed(1), +f.ms.toFixed(3), +f.simMs.toFixed(3)];
        for (const [name, ms] of times) {
          let k = rec.frames.names.indexOf(name);
          if (k < 0) { k = rec.frames.names.length; rec.frames.names.push(name); }
          row[3 + k] = +ms.toFixed(3);
        }
        rec.frames.rows.push(row);
      }
    };
    const po = new PerformanceObserver((l) => { for (const e of l.getEntries()) { rec.long++; rec.longMs += e.duration; } });
    try { po.observe({ type: 'longtask', buffered: false }); } catch { /* unsupported */ }
    // the adaptation every second: [s, frames aimed slower, render scale, why, GPU ms (ema), fps, the tuner's knobs,
    // neighbors weighed, step ms] (and adaptLog, the page's own record of its last moves: main.js tuneLog)
    rec.adapt = [];
    const watch = setInterval(() => rec.adapt.push([Math.round((performance.now() - t0) / 1000), perf.slow, T.renderScale(), perf.why, +perf.gpu.toFixed(1), +perf.fps.toFixed(1), T.effects?.(), T.eng.maxScan, +(perf.simS ?? 0).toFixed(1)]), 1000);
    // probe: an expression of the page's (T: __tidemote) evaluated every second, kept with its time (probes)
    rec.probes = [];
    const probe = sc.probe && setInterval(() => { try { rec.probes.push([Math.round(performance.now() - t0), new Function('T', `return (${sc.probe})`)(T)]); } catch (e) { rec.probes.push([Math.round(performance.now() - t0), String(e)]); } }, 1000);
    let on = true;
    const tick = (t) => { if (!on) return; rec.raf.push(t); rec.scale.push(T.renderScale()); rec.slow.push(perf.slow || 1); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    const sim0 = eng.simTime;
    t0 = performance.now();
    // a change made as recording starts (series: each frame's [ms since, steps, GPU ms])
    if (sc.then && sc.then.speed) T.setSpeed(sc.then.speed === 'max' ? Infinity : sc.then.speed);
    await sleep((sc.seconds ?? 8) * 1000);
    on = false; clearInterval(watch); if (probe) clearInterval(probe);
    const wall = (performance.now() - t0) / 1000, simRate = (eng.simTime - sim0) / wall;
    eng.frame = origFrame; eng.passProfile = false; eng.onPassTimes = null; po.disconnect(); if (T.lab) T.lab.render = origLab;
    // the simulation step dispatch by dispatch (paused around it, so frames don't interleave)
    const dispatch = {};
    if (sc.dispatch !== false) {
      const was = state.paused; state.paused = true; await sleep(100);
      for (let i = 0; i < 5; i++) for (const [k, ms] of await eng.profileStep(1 / 60)) dispatch[k] = (dispatch[k] || 0) + ms / 5;
      state.paused = was;
      for (const k in dispatch) dispatch[k] = +dispatch[k].toFixed(3);
    }
    // ---- summarize
    const q = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(3); };
    const mean = (a) => (a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(3) : null);
    const gaps = (a) => a.slice(1).map((x, i) => x - a[i]);
    const sub = gaps(rec.submits), raf = gaps(rec.raf);
    const passes = Object.fromEntries(Object.entries(rec.passes).sort((a, b) => b[1] - a[1]).map(([k, x]) => [k, +(x / Math.max(1, rec.passFrames)).toFixed(3)]));
    return {
      name: sc.name, zoom: sc.zoom ?? 'fit', ppu: +(eng.lastCam ? eng.lastCam.ppu : 0).toFixed(1), canvas: [eng.size[0], eng.size[1]],
      count: eng.count, living: T.life().counts[3], effects: T.effects?.(), wall: +wall.toFixed(2), simRate: +simRate.toFixed(2),
      fps: +(sub.length / wall).toFixed(1), rafFps: +(raf.length / wall).toFixed(1),
      interval: { p50: q(sub, 0.5), p95: q(sub, 0.95), p99: q(sub, 0.99), max: q(sub, 1) },
      // requestAnimationFrame's intervals, and the longest submit gaps with when they ended (ms since recording began)
      rafInterval: { p50: q(raf, 0.5), p95: q(raf, 0.95), p99: q(raf, 0.99), max: q(raf, 1) },
      worstGaps: sub.map((g, i) => [+g.toFixed(1), Math.round(rec.submits[i + 1] - t0)]).sort((a, b) => b[0] - a[0]).slice(0, 12),
      encodeAll: { p50: q(rec.encode, 0.5), p99: q(rec.encode, 0.99), max: q(rec.encode, 1) },
      gpuAll: { p99: q(rec.gpu, 0.99) },
      gpu: { mean: mean(rec.gpu), p50: q(rec.gpu, 0.5), p95: q(rec.gpu, 0.95), max: q(rec.gpu, 1) },
      sim: { mean: mean(rec.sim), stepsPerFrame: +(rec.steps / Math.max(1, rec.passFrames)).toFixed(2) },
      encodeMs: { mean: mean(rec.encode), p95: q(rec.encode, 0.95) },
      scale: { min: Math.min(...rec.scale), mean: mean(rec.scale), end: rec.scale.at(-1) }, slow: { mean: mean(rec.slow), end: rec.slow.at(-1), why: perf.why },
      audio: T.sound.loadInfo, longTasks: rec.long, longMs: Math.round(rec.longMs), lab: rec.lab.length ? { n: rec.lab.length, mean: mean(rec.lab), max: q(rec.lab, 1) } : undefined, passes, dispatch, series: sc.then || sc.series ? rec.series : undefined, adapt: rec.adapt, adaptLog: perf.log, spikes: rec.spikes, dts: rec.dts, frames: rec.frames || undefined,
      // (gaps: true) every submit, and the display's interval the page measured (frames are aimed at whole numbers of it)
      pinned: pinned || undefined, probes: sc.probe ? rec.probes : undefined, gaps: rec.gaps || undefined, rafMs: +(perf.rafMs || 0).toFixed(3),
    };
  }, sc);
}

try {
  const only = v.only ? new RegExp(v.only) : null;
  for (const w of plan.worlds) {
    const scs = plan.scenarios.filter((s) => s.world === w.name && (!only || only.test(s.name)));
    if (!scs.length) continue;
    const page = await openPage(w.n, w.prefs, w.k, w.init, w.page);
    if (!report.shown) { report.shown = true; console.log(JSON.stringify(report.browser)); }
    if (!w.fresh) await world(page, w);
    for (const sc of scs) {
      // mouse: 'sweep' moves the pointer over the view while measuring (the loupe follows it), in a slow zigzag
      let moving = !!sc.mouse;
      const mover = sc.mouse && (async () => {
        await page.waitForTimeout((sc.settle ?? 3) * 1000);
        for (let t = 0; moving; t += 1) {
          await page.mouse.move(W * (0.15 + 0.7 * (0.5 + 0.5 * Math.sin(t * 0.031))), H * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(t * 0.0113))));
          await page.waitForTimeout(16);
        }
      })();
      // on a phone, its thermal state and battery every thermalEvery seconds while measuring
      const thermal = [];
      const sampler = v.android && sc.thermalEvery && setInterval(() => { try { thermal.push({ t: thermal.length * sc.thermalEvery, ...phoneState() }); } catch { /* adb busy */ } }, sc.thermalEvery * 1000);
      if (sc.auto) await page.keyboard.press('p');
      // trace: a Chrome trace and a JS profile over the first seconds of the measurement (after the settle)
      const tracer = sc.trace && v.out && (async () => {
        await page.waitForTimeout((sc.settle ?? 3) * 1000 + 300);
        const cdp = await page.context().newCDPSession(page);
        const stem = v.out.replace(/\.json$/, '') + `-${w.name}-${sc.name}`;
        const events = [];
        cdp.on('Tracing.dataCollected', (e) => { for (const x of e.value) events.push(x); });
        const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
        await cdp.send('Profiler.enable');
        await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
        if (!sc.jsOnly) await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: sc.traceCats || ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'v8', 'v8.execute', 'blink', 'blink.user_timing', 'toplevel', 'gpu', 'viz', 'cc', 'benchmark', 'disabled-by-default-gpu.service'] } });
        await cdp.send('Profiler.start');
        await page.waitForTimeout(Math.min(sc.trace, sc.seconds ?? 8) * 1000);
        const { profile } = await cdp.send('Profiler.stop');
        if (!sc.jsOnly) { await cdp.send('Tracing.end'); await done; }
        fs.writeFileSync(`${stem}.cpuprofile`, JSON.stringify(profile));
        if (!sc.jsOnly) {
        // (written an event at a time: a minute's trace is past the longest string JSON.stringify can make)
        const fd = fs.openSync(`${stem}.trace.json`, 'w');
        fs.writeSync(fd, '{"traceEvents":[');
        for (let i = 0; i < events.length; i += 10000) fs.writeSync(fd, (i ? ',' : '') + events.slice(i, i + 10000).map((e) => JSON.stringify(e)).join(','));
        fs.writeSync(fd, ']}');
        fs.closeSync(fd);
        }
        await cdp.detach();
        console.log(`  trace: ${stem}.trace.json (${events.length} events), ${stem}.cpuprofile`);
      })();
      const r = await measure(page, sc);
      if (tracer) await tracer;
      // shots: screenshots after measuring, the world paused, each after its own expression of the page's (T)
      for (const shot of sc.shots || []) {
        if (!v.out) break;
        // (run: seconds the world runs after the expression before it is paused, so what it changed has settled)
        await page.evaluate((x) => { const T = globalThis.__tidemote; T.state.paused = false; new Function('T', x)(T); }, shot.eval || '');
        await page.waitForTimeout((shot.run ?? 0) * 1000);
        await page.evaluate(() => { globalThis.__tidemote.state.paused = true; });
        await page.waitForTimeout(shot.wait ?? 800);
        await page.screenshot({ path: `${v.out.replace(/\.json$/, '')}-${w.name}-${sc.name}-${shot.name}.png` });
      }
      if (sc.auto) await page.keyboard.press('p');
      if (sampler) { clearInterval(sampler); r.thermal = thermal; }
      moving = false; await mover;
      if (v.android) r.phone = phoneState();
      report.scenarios.push({ world: w.name, ...r });
      if (sc.kind === 'growth') continue;
      if (sc.kind === 'warm') { console.log(`${w.name}/${r.name}: ${r.count} particles, ${r.wall} s to reach the time, ${Math.round(r.simShare * 100)}% of GPU time stepping`); continue; }
      if (sc.kind === 'step') { console.log(`${w.name}/${r.name}: step ${r.total} ms (level ${+r.level.toFixed(5)}) | ${JSON.stringify(r.dispatch)}`); continue; }
      const top = Object.entries(r.passes).slice(0, 4).map(([k, x]) => `${k} ${x}`).join(', ');
      console.log(`${w.name}/${r.name}: ${r.audio ? `audio ${JSON.stringify(r.audio)} ` : ''}${r.fps} fps (raf ${r.rafFps}; interval p50 ${r.interval.p50} p99 ${r.interval.p99} max ${r.interval.max}), gpu ${r.gpu.mean} ms (p95 ${r.gpu.p95}), sim ${r.sim.mean} ms x${r.sim.stepsPerFrame}, enc ${r.encodeMs.mean} ms, long ${r.longTasks}/${r.longMs} ms${r.lab ? `, lab ${r.lab.n}× ${r.lab.mean} ms (max ${r.lab.max})` : ''}, scale ${r.scale.mean}, slow ${r.slow.end} ${r.slow.why || ''}, ppu ${r.ppu} | ${top}`);
      if (v.out) fs.writeFileSync(v.out, JSON.stringify(report, null, 2));
    }
    if (desk) { await desk.close(); desk = null; } else if (!v.keep) await page.close();
  }
} finally {
  if (v.out) fs.writeFileSync(v.out, JSON.stringify(report, null, 2));
  await (desk || ctx)?.close();
  server.close();
  fs.rmSync(userDir, { recursive: true, force: true });
}
