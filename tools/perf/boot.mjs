// How long the page takes to start, stage by stage, in a browser started plainly (nothing attached: automation changes
// Chrome's shader cache keys and paces Firefox's frames), with a fresh profile a run for a first visit, or one profile
// opened again and again for a return. docs/performance.md, Starting up.
//
//   tools/gpu-node.sh tools/perf/boot.mjs --browser chrome --html old.html,dist/tidemote.html --runs 3 --out runs/boot/x.json
//
// --html A[,B...]   the built pages, run in turn (A B B A ...), each page a profile of its own
// --browser chrome|firefox   --exe PATH its program (else where it installs)
// --mode cold   (default) a fresh profile and every shader's literals nudged by a few parts in 10 million (--salt),
//               so neither the browser's cache nor the driver's, which outlives a profile, knows them: a new player's start
//        fresh  a fresh profile, the shaders as built (the driver may know them)
//        warm   one profile a page, opened once unmeasured, then --runs times
//        update one profile: the first page opened twice, then the second --runs times (a visit after an update)
//        reload one profile and one browser a page, opened once and reloaded --runs times
// --begin 1     also begins and records frame times for --play seconds (8) after it, at real time
// --particles N the world's size (skips the page's measure of the GPU; 0, the default, measures as a visitor's page does)
// --args "..."  more flags for the browser; --timeout S (240) gives a run up
//
// --stay S      warm, update: the visits before those measured stay open S seconds (Chrome trims its shader cache on disk
//               only once it has run for some minutes, so a player's next visit finds less than a quick reload does)
// --uptime S    the browser has been open S seconds before each visit (a blank page). Chrome holds its cache on disk to
//               5 MiB only once it has run for 5.5 minutes: before that what was written first is what a next start finds,
//               after it what was written last, and most visits come to a browser open for hours: measure both (0 and 345)
// --sizes 1     one visit in a fresh profile, its pipelines compiled one at a time, and what each left in Chrome's cache
//
// On Linux without a display TIDEMOTE_VK=1 runs Chrome headless on the GPU through Vulkan (tools/vk.mjs), without its
// sandbox, as Playwright does (Ubuntu's AppArmor refuses it to a browser outside a package).
//
// Each page posts its own numbers: every pipeline's creation (asked, done), every module's, and the page's milestones
// (ms since navigation). A summary is printed: medians, and the pipelines longest to compile.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { arg, cliArgs } from '../lib/args.mjs';
import { CHROME, launchOptions } from '../lib/browser.mjs';
import { vkOn } from '../vk.mjs';

const o = { ...cliArgs(), args: arg('args', '') };
const browser = o.browser || 'chrome', mode = o.mode || 'cold', runs = +(o.runs || 3), timeout = (+(o.timeout || 240) + +(o.uptime || 0)) * 1000;
const htmls = (o.html || 'dist/tidemote.html').split(',').map((f) => path.resolve(f));
const stay = +(o.stay || 0) * 1000, uptime = +(o.uptime || 0) * 1000, sizes = !!o.sizes;
const play = o.begin ? +(o.play || 8) : 0, particles = +(o.particles || 0);
const FIREFOX = process.platform === 'win32' ? 'C:\\Program Files\\Mozilla Firefox\\firefox.exe' : process.platform === 'darwin' ? '/Applications/Firefox.app/Contents/MacOS/firefox' : 'firefox';
const exe = o.exe || (browser === 'firefox' ? FIREFOX : CHROME);

// what the page runs before its own script: the pipelines and modules timed, the literals nudged, the numbers posted
const probe = (salt) => `<script>(() => {
  const P = [], M = [], salt = ${salt}, play = ${play}, now = () => +performance.now().toFixed(1);
  ${particles ? `try { const k = 'tidemote.view', p = JSON.parse(localStorage.getItem(k) || '{}'); localStorage.setItem(k, JSON.stringify({ ...p, v: 6, particles: ${particles} })); } catch {}` : ''}
  const D = globalThis.GPUDevice?.prototype, long = [];
  // each literal of two decimals or more, moved by salt parts in 8 million: another shader to every cache, the same picture
  const nudge = (c) => c.replace(/(?<![\\w.])(\\d+\\.\\d{2,})(?![\\w.])/g, (m) => String(+(+m * (1 + salt * 1.2e-7)).toPrecision(9)).replace(/^(\\d+)$/, '$1.0'));
  if (D) {
    const mod = D.createShaderModule;
    D.createShaderModule = function (d) { const t = now(), r = mod.call(this, salt ? { ...d, code: nudge(d.code) } : d); M.push({ label: d.label, at: t, ms: +(now() - t).toFixed(1), chars: d.code.length }); return r; };
    for (const k of ['createComputePipelineAsync', 'createRenderPipelineAsync', 'createComputePipeline', 'createRenderPipeline']) {
      const f = D[k];
      if (!f) continue;
      D[k] = function (d) { const e = { label: d.label, kind: k.includes('Compute') ? 'c' : 'r', at: now(), end: null }; P.push(e); const r = f.call(this, d); if (r?.then) r.then(() => { e.end = now(); }, (x) => { e.end = now(); e.error = String(x?.message || x).slice(0, 300); }); else { e.end = now(); e.sync = true; } return r; };
    }
  }
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) long.push([+e.startTime.toFixed(0), +e.duration.toFixed(0)]); }).observe({ entryTypes: ['longtask'] }); } catch {}
  ${sizes ? `let turn = Promise.resolve();
  for (const k of ['createComputePipelineAsync', 'createRenderPipelineAsync']) { const f = D[k]; D[k] = function (d) { const r = turn.then(() => f.call(this, d)); turn = r.catch(() => {}).then(() => new Promise((g) => setTimeout(g, 250))); return r; }; }` : ''}
  const errors = [];
  addEventListener('error', (e) => errors.push(String(e.message).slice(0, 300)));
  const ce = console.error; console.error = (...a) => { errors.push(a.map(String).join(' ').slice(0, 400)); ce.apply(console, a); };
  let begun = 0, sent = false, readyAt = 0;
  const frames = [];
  const send = (why, last = true) => { if (sent) return; sent = last; const T = globalThis.__tidemote;
    fetch(last ? '/report' : '/sofar', { method: 'POST', body: JSON.stringify({ why, origin: performance.timeOrigin, now: now(), readyAt, begun, boot: T?.boot, late: T?.eng?.late && { ...T.eng.late }, count: T?.eng?.count, calib: T?.perf?.calib, pipes: P, mods: M, frames, long, errors, ua: navigator.userAgent, size: [innerWidth, innerHeight, devicePixelRatio], hidden: document.hidden }) }).then(() => { if (last && ${mode === 'reload'}) return fetch('/again').then((r) => r.text()).then((t) => { if (t === 'go') location.reload(); }); }); };
  const idle = () => P.every((p) => p.end != null) && (() => { const L = globalThis.__tidemote?.eng?.late; return !L || (L.done >= L.total && !L.keeping) || L.held; })();
  const tick = (t) => { if (begun && !sent) { frames.push(+t.toFixed(1)); requestAnimationFrame(tick); } };
  // (what there is so far, so a run given up on still says how far it came)
  const so = setInterval(() => (sent ? clearInterval(so) : send('timed out', false)), 5000);
  const iv = setInterval(() => {
    const intro = document.getElementById('intro');
    if (!document.getElementById('nogpu')?.hidden && document.getElementById('nogpu')) { clearInterval(iv); send('failed: ' + document.getElementById('nogpu-title').textContent + ' ' + document.getElementById('nogpu-detail').textContent.slice(0, 500)); return; }
    if (!readyAt && intro?.classList.contains('ready')) { readyAt = now(); if (play) { begun = now(); const b = document.getElementById('begin'); (b || intro).click(); requestAnimationFrame(tick); } }
    if (readyAt && (!play || now() - begun > play * 1000) && idle()) { clearInterval(iv); send('done'); }
  }, 20);
})()</script>`;

let current = null, salt = 0, again = null;
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/report') { let s = ''; req.on('data', (c) => { s += c; }); req.on('end', () => { res.end(); current?.done(JSON.parse(s)); }); return; }
  if (url === '/sofar') { let s = ''; req.on('data', (c) => { s += c; }); req.on('end', () => { res.end(); if (current) current.sofar = JSON.parse(s); }); return; }
  if (url === '/fresh-shaders.txt') { console.log('  (the page asked for its old shaders to be cleared)'); res.writeHead(200, { 'content-type': 'text/plain', 'clear-site-data': '"cache"', 'cache-control': 'no-store' }); res.end('ok'); return; }
  if (url === '/again') { again = (t) => { again = null; res.end(t); }; return; }
  if (url === '/wait') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(`<title>waiting</title><script>setTimeout(() => { location.href = '/'; }, ${uptime})</script>`); return; }
  if (url !== '/') { res.writeHead(404); res.end(); return; }
  // (Sentry off: a tool's run is nobody's report)
  const html = fs.readFileSync(current.html, 'utf8').replace(/<head[^>]*>/, (m) => m + probe(salt));
  res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-cache' });
  res.end(html);
});
await new Promise((r) => server.listen(+(o.port || 0), '127.0.0.1', r));
const base = `http://localhost:${server.address().port}/`;

const kill = (p) => { if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(p.pid), '/t', '/f']); else { try { process.kill(-p.pid); } catch { /* gone */ } } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function profile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tidemote-boot-'));
  if (browser === 'firefox') {
    fs.writeFileSync(path.join(dir, 'user.js'), Object.entries({
      'dom.webgpu.enabled': true, 'browser.shell.checkDefaultBrowser': false, 'browser.aboutwelcome.enabled': false, 'datareporting.policy.dataSubmissionEnabled': false,
      'browser.startup.homepage_override.mstone': 'ignore', 'toolkit.telemetry.reportingpolicy.firstRun': false, 'browser.sessionstore.resume_from_crash': false, 'termsofuse.bypassNotification': true,
      // (a window behind another counts as hidden there: no frames, timers once a second)
      'widget.windows.window_occlusion_tracking.enabled': false,
      'app.update.enabled': false, 'app.normandy.enabled': false, 'browser.tabs.warnOnClose': false,
    }).map(([k, v]) => `user_pref(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('\n'));
  }
  return dir;
}
async function visit(html, dir, open = 0, each = null) {
  const start = uptime ? base + 'wait' : base;
  again = null; // (the last browser's page, closed as it asked)
  const flags = browser === 'firefox' ? ['-no-remote', ...(process.platform === 'win32' ? ['-wait-for-browser'] : []), '-profile', dir, ...(o.args ? o.args.split(' ') : []), start]
    : [`--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--window-size=1600,900', '--window-position=0,0', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', ...(vkOn ? ['--headless=new', '--no-sandbox', ...launchOptions().args] : []), ...(o.args ? o.args.split(' ') : []), start];
  let report = new Promise((done) => { current = { html, done }; });
  const p = spawn(exe, flags, { stdio: o.verbose ? 'inherit' : 'ignore', detached: process.platform !== 'win32' });
  const answer = () => Promise.race([report, sleep(timeout).then(() => current.sofar || { why: 'timed out, the page never answered' }), new Promise((done) => p.on('error', (e) => done({ why: `cannot start ${exe}: ${e.message}` })))]);
  const r = await answer();
  // (the reloads)
  for (let i = 0; each && i < runs; i++) {
    while (!again) await sleep(50);
    report = new Promise((done) => { current = { html, done }; });
    again('go');
    each(i, await answer());
  }
  if (open) await sleep(open);
  // (a moment for the browser to write its cache to disk)
  await sleep(!sizes && (mode === 'cold' || mode === 'fresh') ? 300 : 3000);
  // (closed as a person closes it: killed, Chrome loses up to a minute of localStorage, a page's note of what it kept there)
  if (mode !== 'cold' && mode !== 'fresh' && browser !== 'firefox') {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(p.pid)]); else p.kill('SIGTERM');
    for (let i = 0; i < 100 && p.exitCode == null && p.signalCode == null; i++) await sleep(100);
  }
  kill(p);
  await sleep(700);
  return r;
}
// Chrome's cache of compiled shaders as the profile holds it, entry by entry in the order written: { at (ms, Unix), bytes }
// (Windows: net/disk_cache/blockfile/disk_format.h, the index's table of chains of entries, each in a block file;
// elsewhere a file an entry, HASH_0)
function cacheEntries(dir) {
  const at = path.join(dir, 'Default', 'DawnWebGPUCache'), files = new Map();
  const file = (f) => { if (!files.has(f)) files.set(f, fs.readFileSync(path.join(at, f))); return files.get(f); };
  if (!fs.existsSync(path.join(at, 'index'))) return null;
  const index = file('index');
  if (index.length < 368) {
    const entries = fs.readdirSync(at).filter((f) => f.endsWith('_0')).map((f) => { const x = fs.statSync(path.join(at, f)); return { at: x.mtimeMs, bytes: x.size }; });
    return { bytes: entries.reduce((a, e) => a + e.bytes, 0), entries: entries.sort((x, y) => x.at - y.at) };
  }
  const n = index.readInt32LE(28) || 65536, es = [], seen = new Set();
  const BLOCK = [0, 36, 256, 1024, 4096];
  for (let i = 0; i < n && 368 + i * 4 + 4 <= index.length; i++) {
    let a = index.readUInt32LE(368 + i * 4);
    while (a >>> 31 && !seen.has(a)) {
      seen.add(a);
      const o = 8192 + (a & 0xffff) * BLOCK[(a >>> 28) & 7], b = file(`data_${(a >>> 16) & 0xff}`);
      if (!BLOCK[(a >>> 28) & 7] || o + 96 > b.length) break;
      let bytes = b.readInt32LE(o + 32);
      for (let k = 0; k < 4; k++) bytes += b.readInt32LE(o + 40 + k * 4);
      if (b.readInt32LE(o + 20) === 0) es.push({ at: Number(b.readBigUInt64LE(o + 24) / 1000n) - 11644473600000, bytes });
      a = b.readUInt32LE(o + 4);
    }
  }
  return { bytes: Number(index.readBigInt64LE(48)), entries: es.sort((x, y) => x.at - y.at) };
}
const cacheOf = (dir) => {
  const c = cacheEntries(dir);
  if (c) console.log(`  shader cache: ${c.entries.length} entries, ${(c.bytes / 1048576).toFixed(2)} MiB`);
};
const drop = async (dir) => { cacheOf(dir); for (let i = 0; i < 5; i++) { try { fs.rmSync(dir, { recursive: true, force: true }); return; } catch { await sleep(500); } } };

const med = (a) => { const s = a.filter((x) => x != null && Number.isFinite(x)).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
// (without those a page compiles again behind its world so that Chrome keeps them: Engine._keepShaders)
const own = (r) => (r.pipes || []).filter((q) => !/^kept /.test(q.label));
const out = [], name = (h) => path.relative(process.cwd(), h);
const keep = (html, i, r) => {
  const x = { html: name(html), run: i, mode, salt, ...r };
  out.push(x);
  if (o.out) { fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true }); fs.writeFileSync(o.out, JSON.stringify(out)); }
  const b = r.boot || {};
  console.log(`${x.html} #${i}: ${r.why} · device ${b.device} engine ${b.engine} running ${b.running} ready ${b.ready} · every shader ${Math.round(Math.max(0, ...own(r).map((q) => q.end || 0)))} · ${own(r).length} pipelines · ${r.count} particles${r.late?.keeping != null && r.late.gen != null ? ` · writing ${r.late.gen}` : ''}${r.errors?.length ? ` · ${r.errors.length} errors: ${r.errors[0]}` : ''}`);
};
// what each pipeline left in the cache: the entries written between the end of the one before it and its own
if (sizes) {
  for (const html of htmls) {
    const dir = profile(), r = await visit(html, dir), c = cacheEntries(dir) || { bytes: 0, entries: [] };
    const ps = r.pipes.filter((q) => q.end != null).sort((a, b) => a.end - b.end).map((q) => ({ label: q.label, end: q.end, bytes: 0, n: 0 }));
    for (const e of c.entries) { const t = e.at - r.origin, q = ps.find((x) => t < x.end + 120) || ps.at(-1); q.bytes += e.bytes; q.n++; }
    console.log(`${name(html)}: ${r.why}, ${ps.length} pipelines, ${c.entries.length} entries, ${Math.round(c.bytes / 1024)} KB`);
    let sum = 0;
    for (const q of ps) console.log(`  ${(q.end / 1000).toFixed(1).padStart(6)} s ${String(Math.round(q.bytes / 1024)).padStart(5)} KB in ${q.n}  sum ${String(Math.round((sum += q.bytes) / 1024)).padStart(6)}  ${q.label}`);
    if (o.out) { fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true }); fs.writeFileSync(o.out, JSON.stringify({ html: name(html), ps, ...c })); }
    await drop(dir);
  }
  process.exit(0);
}
let s0 = +(o.salt || 1 + (Date.now() % 1500));
if (mode === 'cold' || mode === 'fresh') {
  for (let i = 0; i < runs; i++) for (const html of i % 2 ? [...htmls].reverse() : htmls) {
    salt = mode === 'cold' ? ++s0 : 0;
    const dir = profile();
    keep(html, i, await visit(html, dir));
    await drop(dir);
  }
} else if (mode === 'warm') {
  for (const html of htmls) {
    const dir = profile();
    // (twice: the first clears the browser's cache as it goes where the page's shaders are new to it)
    await visit(html, dir, stay); await visit(html, dir, stay);
    for (let i = 0; i < runs; i++) keep(html, i, await visit(html, dir));
    await drop(dir);
  }
} else if (mode === 'reload') {
  for (const html of htmls) {
    const dir = profile();
    await visit(html, dir, 0, (i, r) => keep(html, i, r));
    await drop(dir);
  }
} else {
  const dir = profile();
  await visit(htmls[0], dir, stay); await visit(htmls[0], dir, stay);
  for (let i = 0; i < runs; i++) { keep(htmls[1], i, await visit(htmls[1], dir)); cacheOf(dir); }
  await drop(dir);
}
server.close();

for (const html of htmls) {
  const rs = out.filter((r) => r.html === name(html) && r.boot?.ready);
  if (!rs.length) continue;
  const m = (f) => Math.round(med(rs.map(f)) ?? NaN);
  console.log(`\n${name(html)} (${browser}, ${mode}, ${rs.length} runs), medians in ms: device ${m((r) => r.boot.device)}, first shaders ${m((r) => r.boot.engine)}, measured ${m((r) => r.boot.running)}, Begin ${m((r) => r.boot.ready)}, every shader ${m((r) => Math.max(...own(r).map((q) => q.end)))}`);
  // each pipeline's time; where they compile in turn, the time since the one before it was done
  const by = new Map();
  for (const r of rs) {
    const ps = own(r).filter((q) => q.end != null).sort((a, b) => a.end - b.end);
    let prev = 0;
    for (const q of ps) { const k = q.label; if (!by.has(k)) by.set(k, { wall: [], turn: [] }); by.get(k).wall.push(q.end - q.at); by.get(k).turn.push(q.end - Math.max(prev, q.at)); prev = q.end; }
  }
  const col = browser === 'firefox' ? 'turn' : 'wall';
  console.log([...by].map(([k, v]) => [k, med(v[col])]).sort((a, b) => b[1] - a[1]).slice(0, +(o.top || 24)).map(([k, v]) => `  ${String(Math.round(v)).padStart(6)} ${k}`).join('\n'));
  if (play) {
    const gaps = rs.map((r) => r.frames.slice(1).map((t, i) => t - r.frames[i]));
    console.log(`  playing, the first ${play} s: median frame ${med(gaps.map((g) => med(g)))?.toFixed(1)} ms, longest ${m((r) => Math.max(...r.frames.slice(1).map((t, i) => t - r.frames[i])))} ms, time in frames over 100 ms ${med(gaps.map((g) => g.filter((x) => x > 100).reduce((a, x) => a + x, 0)))?.toFixed(0)} ms`);
  }
}
process.exit(0);
