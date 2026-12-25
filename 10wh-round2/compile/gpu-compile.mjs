// How long a browser on a real GPU takes to compile Tidemote's pipelines ONE AT A TIME, a base build's against a rewrite's, turn about.
// Each compile is a shader no cache has seen (its literals moved by parts in 10 million), so it is the whole cost: the browser's
// translation, DXC (Windows) and the driver. Beside it, this folder's DXC-alone figure for the same shader (logs/*.json).
//   node gpu-compile.mjs --repo /path/to/tidemote [--a wgsl/firefox] [--b wgsl/ff-new] [--browser chrome|firefox] [--exe PATH] [--only REGEX] [--reps 3] [--budget 140]
// Linux RTX, no display: TIDEMOTE_VK=1 node gpu-compile.mjs --repo ... ; Windows: --browser firefox --exe "C:\Program Files\Firefox Nightly\firefox.exe"
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
const S = (d) => ({ type: 'string', default: d });
const { values: o } = parseArgs({ options: { repo: S(''), a: S('wgsl/firefox'), b: S('wgsl/ff-new'), browser: S('chrome'), exe: S(''), only: S('^(lifeMainCoarse|listMain|mutateMain)$'), reps: S('3'), budget: S('140'), software: { type: 'boolean' } } });
const here = path.dirname(fileURLToPath(import.meta.url)), ff = o.browser === 'firefox', win = process.platform === 'win32';
const lib = await import(pathToFileURL(path.resolve(o.repo, 'tools/lib/browser.mjs')));
const only = new RegExp(o.only);
const load = (dir) => JSON.parse(fs.readFileSync(path.resolve(here, dir, 'index.json'))).filter((r) => only.test(r.label)).map((r) => ({ ...r, code: Object.fromEntries(Object.entries(r.stages).map(([k, s]) => [k, fs.readFileSync(path.resolve(here, dir, s.file), 'utf8')])) }));
const jobs = { a: load(o.a), b: load(o.b) };
const page = `<!doctype html><title>compile</title><script>(async () => {
  const J = ${JSON.stringify(jobs).replace(/</g, '\\u003c')}, out = [], t0 = performance.now();
  const post = (x) => fetch('/r', { method: 'POST', body: JSON.stringify(x) });
  try {
    const ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    const dev = await ad.requestDevice({ requiredLimits: { maxStorageBuffersPerShaderStage: Math.min(16, ad.limits.maxStorageBuffersPerShaderStage) } });
    let salt = 1 + Date.now() % 900000;
    const nudge = (c, s) => c.replace(/(?<![\\w.])(\\d+\\.\\d{2,})(?![\\w.])/g, (m) => String(+(+m * (1 + (s % 1500) * 1.2e-7)).toPrecision(9)).replace(/^(\\d+)$/, '$1.0'));
    const make = async (side, r) => { salt++; const d = structuredClone(r.desc); for (const k in r.code) d[k].module = dev.createShaderModule({ code: nudge(r.code[k], salt) });
      const t = performance.now(); await (r.kind === 'c' ? dev.createComputePipelineAsync(d) : dev.createRenderPipelineAsync(d)); out.push([side, r.label + '#' + r.i, performance.now() - t]); post({ out, part: 1 }); };
    for (let k = 0; k < ${+o.reps} && performance.now() - t0 < ${+o.budget * 1000}; k++) for (const side of k % 2 ? ['b', 'a'] : ['a', 'b']) for (const r of J[side]) if (performance.now() - t0 < ${+o.budget * 1000}) await make(side, r);
    post({ out, gpu: [ad.info?.vendor, ad.info?.architecture, ad.info?.description].join(' '), ua: navigator.userAgent });
  } catch (e) { post({ out, error: String(e?.message || e).slice(0, 600) }); }
})()</script>`;
let last = { out: [] }, done; const got = new Promise((r) => { done = r; });
const srv = http.createServer((q, s) => { if (q.url === '/r') { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => { s.end(); last = JSON.parse(b); if (!last.part) done(last); }); } else if (q.url === '/') { s.writeHead(200, { 'content-type': 'text/html' }); s.end(page); } else { s.writeHead(404); s.end(); } });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const url = `http://localhost:${srv.address().port}/`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tm-compile-'));
if (ff) fs.writeFileSync(path.join(dir, 'user.js'), 'user_pref("dom.webgpu.enabled", true);user_pref("browser.shell.checkDefaultBrowser", false);user_pref("browser.aboutwelcome.enabled", false);user_pref("datareporting.policy.dataSubmissionEnabled", false);user_pref("termsofuse.bypassNotification", true);');
const vk = process.env.TIDEMOTE_VK === '1', exe = o.exe || (ff ? 'firefox' : lib.CHROME);
const extra = vk ? ['--headless=new', '--no-sandbox', ...(lib.launchOptions().args || [])] : o.software ? ['--headless=new', '--no-sandbox', '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader'] : [];
const p = spawn(exe, ff ? ['-no-remote', ...(win ? ['-wait-for-browser'] : []), '-profile', dir, url] : [`--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', ...extra, url], { stdio: 'ignore', detached: !win });
p.on('error', (e) => done({ out: [], error: e.message }));
const r = await Promise.race([got, new Promise((z) => setTimeout(() => z({ ...last, error: 'timed out (what came before it below)' }), (+o.budget + 25) * 1000))]);
if (win) spawnSync('taskkill', ['/pid', String(p.pid), '/t', '/f']); else { try { process.kill(-p.pid); } catch { /* gone */ } }
srv.close();
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1], tab = new Map();
for (const [s, l, ms] of r.out) { const k = `${s} ${l}`; if (tab.has(k)) tab.get(k).push(ms); else tab.set(k, [ms]); }
const dxc = (f) => { try { return new Map(JSON.parse(fs.readFileSync(path.join(here, 'logs', f))).map((x) => [x.label + '#' + x.i, x.dxc])); } catch { return new Map(); } }, D = { a: dxc('base1.json'), b: dxc('new1.json') };
console.log(r.gpu || '', r.ua || '', r.error ? `ERROR ${r.error}` : '');
for (const [k, a] of [...tab].sort()) console.log(k.padEnd(28), `${Math.round(med(a))} ms (${a.map((x) => Math.round(x)).join(', ')})`, D[k[0]].has(k.slice(2)) ? `DXC alone on the hunt's box ${Math.round(D[k[0]].get(k.slice(2)))}` : '');
for (const s of ['a', 'b']) console.log(s, 'sum of medians', Math.round([...tab].filter(([k]) => k[0] === s).reduce((t, [, a]) => t + med(a), 0)), 'ms');
console.log(`(its throwaway browser profile: ${dir})`);
process.exit(0);
