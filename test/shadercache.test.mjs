// When a visit has Chrome's shader cache cleared (src/shadercache.js, freshShaders in src/main.js; docs/desktop.md,
// Shader cache), and that the hash it goes by (tools/shaderhash.mjs) holds every pipeline the built page asks for.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { buildPage, shadersHash } from '../build.mjs';
import { clearDue, cacheCleared, startTook } from '../src/shadercache.js';

const at = (f) => fileURLToPath(new URL(`../${f}`, import.meta.url));
const DAY = 86400e3, SLOW = 19;
const store = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); } }; };
/** Visits in turn, each { hash, compiled, at (days), fails }: why each asked for a clear. */
function visits(s, list) {
  return list.map(({ hash = 'a', compiled = 0, at: day = 1000, fails = false }) => {
    const why = clearDue(s, hash, day * DAY);
    if (!why) startTook(s, compiled); else if (!fails) cacheCleared(s, hash, why, day * DAY);
    return why;
  });
}

test('a change of the shaders clears once, from any build before; the starts slow after it do not', () => {
  for (const before of [{}, { 'tidemote.shaders': 'a hash of the source' }]) {
    assert.deepEqual(visits(store(before), [{ compiled: SLOW }, { compiled: SLOW }, {}, {}, { hash: 'b', compiled: SLOW }, { hash: 'b', compiled: SLOW }, { hash: 'b' }]),
      ['changed', null, null, null, 'changed', null, null]);
  }
});

test('a change the hash missed clears after two slow starts', () => {
  assert.deepEqual(visits(store({ 'tidemote.shaders': 'a' }), [{}, { compiled: 5 }, { compiled: SLOW }, { compiled: SLOW }, { compiled: SLOW }, {}, {}]), [null, null, null, 'slow', null, null, null]);
});

test('one slow start, or a few shaders compiled, clears nothing', () => {
  assert.deepEqual(visits(store({ 'tidemote.shaders': 'a' }), [{ compiled: SLOW }, {}, { compiled: SLOW }, { compiled: 3 }, { compiled: SLOW }, {}]), Array(6).fill(null));
});

test('a cache that never holds the shaders is cleared for it once in 30 days, new shaders or not', () => {
  const days = Array.from({ length: 90 }, (_, i) => ({ at: 1000 + i, compiled: SLOW, hash: `h${Math.floor(i / 9)}` }));
  const why = visits(store({ 'tidemote.shaders': 'h0' }), days);
  assert.equal(why.filter((w) => w === 'slow').length, 3);
  assert.equal(why.filter((w) => w === 'changed').length, 9);
});

test('a clear that failed is asked again; a note that cannot be read is none', () => {
  assert.deepEqual(visits(store({ 'tidemote.shaders': 'a' }), [{ hash: 'b', fails: true }, { hash: 'b', fails: true }, { hash: 'b' }, { hash: 'b' }]), ['changed', 'changed', 'changed', null]);
  for (const note of ['', 'null', '7', '{"visits":"2"}', '{"visits":2.5,"cleared":null}', '[']) assert.equal(clearDue(store({ 'tidemote.shaders': 'a', 'tidemote.shaders.slow': note }), 'a'), null, note);
});

test('the site answers the request with the header that clears, for that file alone', () => {
  const rules = readFileSync(at('site/_headers'), 'utf8').split('\n').filter((l) => !l.startsWith('#')).join('\n');
  assert.match(rules, /^\/fresh-shaders\.txt\n(?: {2}.*\n)*? {2}Clear-Site-Data: "cache"$/m);
  assert.equal(rules.match(/Clear-Site-Data/g).length, 1);
  assert.ok(existsSync(at('site/fresh-shaders.txt')));
});

// The page as built, in Chromium, on a stand-in for the GPU (tools/lib/gpustub.js)
test('the built page', { timeout: 300_000 }, async (t) => {
  if (!existsSync(chromium.executablePath())) { t.skip(`Playwright's Chromium is not installed (${chromium.executablePath()}): npx playwright install chromium`); return; }
  const html = await buildPage(), hash = shadersHash();
  let answer = 200, cleared = 0;
  const server = http.createServer((req, res) => {
    if (req.url !== '/fresh-shaders.txt') { res.writeHead(req.url === '/' ? 200 : 404, { 'content-type': 'text/html' }); res.end(req.url === '/' ? html : ''); return; }
    cleared++;
    if (!answer) { req.socket.destroy(); return; }
    res.writeHead(answer, answer === 200 ? { 'clear-site-data': '"cache"', 'cache-control': 'no-store' } : {});
    res.end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ headless: true });
  t.after(async () => { await browser.close(); server.close(); });
  const url = `http://127.0.0.1:${server.address().port}/`;
  // (each pipeline as tools/shaderhash.mjs writes it down; those a start waits longest for slow to come where asked)
  const KEPT = readFileSync(at('src/engine.js'), 'utf8').match(/^const KEPT = (\[[^\]]*\]);/m)[1].match(/[^' [\],\n][^']*(?=')/g);
  const stub = readFileSync(at('tools/lib/gpustub.js'), 'utf8');
  const spy = (kept) => {
    const asked = (globalThis.__asked = []), of = new WeakMap(), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const text = (v) => (of.has(v) ? text(of.get(v)) : Array.isArray(v) ? `[${v.map(text)}]`
      : v && typeof v === 'object' ? `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${k}:${text(v[k])}`)}}` : JSON.stringify(v) ?? 'null');
    const adapterOf = navigator.gpu.requestAdapter;
    navigator.gpu.requestAdapter = async () => {
      const a = await adapterOf();
      return { ...a, requestDevice: async () => {
        const d = await a.requestDevice();
        for (const k of ['createShaderModule', 'createBindGroupLayout', 'createPipelineLayout']) { const f = d[k]; d[k] = (x) => { const m = f.call(d, x); of.set(m, x); return m; }; }
        for (const kind of ['compute', 'render']) for (const as of ['', 'Async']) {
          const k = `create${kind === 'compute' ? 'Compute' : 'Render'}Pipeline${as}`, f = d[k];
          d[k] = (x) => {
            asked.push(`${kind} ${text(x)}`);
            return as && localStorage.getItem('slow') && kept.includes(x.label) ? sleep(400).then(() => f(x)) : f(x);
          };
        }
        return d;
      } };
    };
  };
  const visitor = async (kept, phone = false) => {
    const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true } : { viewport: { width: 1200, height: 700 } });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${url}none`);
    await page.evaluate((o) => { for (const [k, v] of Object.entries(o)) localStorage.setItem(k, v); }, kept);
    await ctx.addInitScript(stub);
    await ctx.addInitScript(spy, KEPT);
    /** A visit up to Begin: whether it asked for a clear. */
    const visit = async () => {
      const was = cleared;
      await page.goto(url);
      await page.waitForFunction(() => document.getElementById('intro')?.classList.contains('ready'), null, { timeout: 60_000 });
      assert.deepEqual(errors, []);
      return cleared > was;
    };
    return { ctx, page, visit, note: (k) => page.evaluate((x) => localStorage.getItem(x), k), slow: (on) => page.evaluate((x) => { if (x) localStorage.setItem('slow', '1'); else localStorage.removeItem('slow'); }, on) };
  };
  const mine = { 'tidemote.shaders': hash };

  await t.test('asks for no pipeline that the hash does not hold', async () => {
    const known = new Set(JSON.parse(execFileSync(process.execPath, [at('tools/shaderhash.mjs'), at('src'), '--list', '1'], { encoding: 'utf8', maxBuffer: 1e9 })));
    for (const phone of [false, true]) {
      const v = await visitor(mine, phone);
      await v.visit();
      await v.page.waitForFunction(() => { const l = globalThis.__tidemote?.eng?.late; return l && l.done >= l.total; }, null, { timeout: 60_000 });
      const asked = await v.page.evaluate(() => globalThis.__asked);
      assert.ok(asked.length > 60, `${asked.length} pipelines asked for`);
      assert.deepEqual(asked.filter((a) => !known.has(a)).map((a) => a.slice(0, 200)), []);
      await v.ctx.close();
    }
  });

  await t.test('from the build before: clears once; from one with the same shaders, or on a first visit, not at all', async () => {
    const old = await visitor({ 'tidemote.shaders': '0123456789abcdef' });
    assert.deepEqual([await old.visit(), await old.visit(), await old.visit()], [true, false, false]);
    assert.equal(await old.note('tidemote.shaders'), hash);
    await old.ctx.close();
    for (const kept of [mine, {}]) { const v = await visitor(kept); assert.deepEqual([await v.visit(), await v.visit()], [false, false]); await v.ctx.close(); }
  });

  await t.test('starts, and asks again next time, where the request fails', async () => {
    const v = await visitor({ 'tidemote.shaders': '0123456789abcdef' });
    for (answer of [0, 503, 404]) { assert.equal(await v.visit(), true, `answered ${answer}`); assert.equal(await v.note('tidemote.shaders') === hash, answer === 404); }
    answer = 200;
    assert.equal(await v.visit(), false);
    await v.ctx.close();
  });

  await t.test('slow twice though the hash is the same (a change it missed): clears on the third visit, then no more', async () => {
    const v = await visitor({ ...mine, slow: '1' });
    assert.deepEqual([await v.visit(), await v.visit(), await v.visit(), await v.visit(), await v.visit(), await v.visit()], [false, false, true, false, false, false]);
    await v.slow(false);
    assert.equal(await v.visit(), false);
    assert.equal(JSON.parse(await v.note('tidemote.shaders.slow')).visits, 0);
    await v.ctx.close();
  });
});
