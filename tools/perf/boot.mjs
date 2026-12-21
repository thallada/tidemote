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
// --begin 1     also begins and records frame times for --play seconds (8) after it, at real time
// --particles N the world's size (skips the page's measure of the GPU; 0, the default, measures as a visitor's page does)
// --args "..."  more flags for the browser; --timeout S (240) gives a run up
//
// --stay S      warm, update: the visits before those measured stay open S seconds (Chrome trims its shader cache on disk
//               only once it has run for some minutes, so a player's next visit finds less than a quick reload does)
// --sizes 1     one visit in a fresh profile, its pipelines compiled one at a time, and what each left in Chrome's cache
//
// Each page posts its own numbers: every pipeline's creation (asked, done), every module's, and the page's milestones
// (ms since navigation). A summary is printed: medians, and the pipelines longest to compile.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { arg, cliArgs } from '../lib/args.mjs';
import { CHROME } from '../lib/browser.mjs';

const o = { ...cliArgs(), args: arg('args', '') };
const browser = o.browser || 'chrome', mode = o.mode || 'cold', runs = +(o.runs || 3), timeout = +(o.timeout || 240) * 1000;
const htmls = (o.html || 'dist/tidemote.html').split(',').map((f) => path.resolve(f));
const stay = +(o.stay || 0) * 1000, sizes = !!o.sizes;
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
    fetch(last ? '/report' : '/sofar', { method: 'POST', body: JSON.stringify({ why, origin: performance.timeOrigin, now: now(), readyAt, begun, boot: T?.boot, late: T?.eng?.late && { ...T.eng.late }, count: T?.eng?.count, calib: T?.perf?.calib, pipes: P, mods: M, frames, long, errors, ua: navigator.userAgent, size: [innerWidth, innerHeight, devicePixelRatio], hidden: document.hidden }) }); };
  const idle = () => P.every((p) => p.end != null) && (() => { const L = globalThis.__tidemote?.eng?.late; return !L || L.done >= L.total || L.held; })();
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

let current = null, salt = 0;
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/report') { let s = ''; req.on('data', (c) => { s += c; }); req.on('end', () => { res.end(); current?.done(JSON.parse(s)); }); return; }
  if (url === '/sofar') { let s = ''; req.on('data', (c) => { s += c; }); req.on('end', () => { res.end(); if (current) current.sofar = JSON.parse(s); }); return; }
  if (url === '/fresh-shaders.txt') { console.log('  (the page asked for its old shaders to be cleared)'); res.writeHead(200, { 'content-type': 'text/plain', 'clear-site-data': '"cache"', 'cache-control': 'no-store' }); res.end('ok'); return; }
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
async function visit(html, dir, open = 0) {
  const flags = browser === 'firefox' ? ['-no-remote', ...(process.platform === 'win32' ? ['-wait-for-browser'] : []), '-profile', dir, ...(o.args ? o.args.split(' ') : []), base]
    : [`--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--window-size=1600,900', '--window-position=0,0', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', ...(o.args ? o.args.split(' ') : []), base];
  const report = new Promise((done) => { current = { html, done }; });
  const p = spawn(exe, flags, { stdio: o.verbose ? 'inherit' : 'ignore', detached: process.platform !== 'win32' });
  const r = await Promise.race([report, sleep(timeout).then(() => current.sofar || { why: 'timed out, the page never answered' }), new Promise((done) => p.on('error', (e) => done({ why: `cannot start ${exe}: ${e.message}` })))]);
  if (open) await sleep(open);
  // (a moment for the browser to write its cache to disk)
  await sleep(mode === 'warm' || mode === 'update' ? 3000 : 300);
  kill(p);
  await sleep(700);
  return r;
}
// the browser's cache of compiled shaders as the profile holds it (Chrome: at most 6 MiB, and what is past that is lost)
const cacheOf = (dir) => {
  const at = [path.join(dir, 'Default', 'DawnWebGPUCache'), path.join(dir, 'Default', 'GPUCache')].find((f) => fs.existsSync(f));
  if (!at) return;
  const fsz = fs.readdirSync(at).map((f) => [f, fs.statSync(path.join(at, f)).size]).sort((a, b) => b[1] - a[1]);
  const f_ = fsz.filter(([f]) => f.startsWith('f_'));
  console.log(`  shader cache: ${(fsz.reduce((a, x) => a + x[1], 0) / 1048576).toFixed(1)} MiB on disk, ${f_.length} entries of their own file ${(f_.reduce((a, x) => a + x[1], 0) / 1048576).toFixed(1)} MiB (KB: ${f_.slice(0, 40).map((x) => Math.round(x[1] / 1024)).join(' ')})`);
};
const drop = async (dir) => { cacheOf(dir); for (let i = 0; i < 5; i++) { try { fs.rmSync(dir, { recursive: true, force: true }); return; } catch { await sleep(500); } } };

const med = (a) => { const s = a.filter((x) => x != null && Number.isFinite(x)).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const out = [], name = (h) => path.relative(process.cwd(), h);
const keep = (html, i, r) => {
  const x = { html: name(html), run: i, mode, salt, ...r };
  out.push(x);
  if (o.out) { fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true }); fs.writeFileSync(o.out, JSON.stringify(out)); }
  const b = r.boot || {};
  console.log(`${x.html} #${i}: ${r.why} · device ${b.device} engine ${b.engine} running ${b.running} ready ${b.ready} · every shader ${Math.round(Math.max(0, ...(r.pipes || []).map((q) => q.end || 0)))} · ${r.pipes?.length} pipelines · ${r.count} particles${r.errors?.length ? ` · ${r.errors.length} errors: ${r.errors[0]}` : ''}`);
};
// what each pipeline left in the cache: the files written between its end and the next one's
if (sizes) {
  for (const html of htmls) {
    const dir = profile(), r = await visit(html, dir), at = path.join(dir, 'Default', 'DawnWebGPUCache');
    const files = fs.readdirSync(at).filter((f) => f.startsWith('f_')).map((f) => { const x = fs.statSync(path.join(at, f)); return [x.mtimeMs - r.origin, x.size / 1024]; });
    const ps = r.pipes.filter((q) => q.end != null).sort((a, b) => a.end - b.end).map((q) => ({ label: q.label, end: q.end, kb: 0, n: 0 }));
    let first = 0;
    for (const [t, kb] of files) { const i = ps.findIndex((q, j) => t < (ps[j + 1]?.end ?? Infinity) - 60 && t >= q.end - 60); if (i < 0) { first += kb; continue; } ps[i].kb += kb; ps[i].n++; }
    console.log(`${name(html)}: ${r.why}, ${ps.length} pipelines, ${files.length} files of ${Math.round(files.reduce((a, x) => a + x[1], 0))} KB (${Math.round(first)} KB before any)`);
    let sum = 0;
    for (const q of ps) console.log(`  ${(q.end / 1000).toFixed(1).padStart(6)} s ${String(Math.round(q.kb)).padStart(5)} KB in ${q.n}  sum ${String(Math.round(sum += q.kb)).padStart(6)}  ${q.label}`);
    if (o.out) { fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true }); fs.writeFileSync(o.out, JSON.stringify({ html: name(html), ps, files })); }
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
  console.log(`\n${name(html)} (${browser}, ${mode}, ${rs.length} runs), medians in ms: device ${m((r) => r.boot.device)}, first shaders ${m((r) => r.boot.engine)}, measured ${m((r) => r.boot.running)}, Begin ${m((r) => r.boot.ready)}, every shader ${m((r) => Math.max(...r.pipes.map((q) => q.end)))}`);
  // each pipeline's time; where they compile in turn, the time since the one before it was done
  const by = new Map();
  for (const r of rs) {
    const ps = [...r.pipes].filter((q) => q.end != null).sort((a, b) => a.end - b.end);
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
