import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { launchOptions } from '../tools/lib/browser.mjs';

// The cabinet's store in a browser (docs/hand.md, The cabinet): the cards an older build kept are listed without their
// PNGs and never rewritten, however the index beside them is stopped, raced, refused or lost, and an older build finds
// its cabinet as its own.
const N = 20;

test("the cabinet's cards stay as they were kept", { timeout: 120_000 }, async (t) => {
  const options = launchOptions({ browser: 'chromium' });
  if (!existsSync(options.executablePath || chromium.executablePath())) { t.skip("Playwright's Chromium is not installed: npx playwright install chromium"); return; }
  const out = await build({ stdin: { contents: "export { createCabinetStore } from './src/cabinet.js';", resolveDir: new URL('..', import.meta.url).pathname }, bundle: true, format: 'iife', globalName: 'W', write: false });
  const server = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>cabinet</title>'); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(options);
  t.after(async () => { await browser.close(); server.close(); });

  const helpers = () => {
    // the store as the builds before the index opened, listed and wrote it
    globalThis.older = {
      db: (name = 'tidemote-cabinet') => new Promise((res, rej) => {
        const r = indexedDB.open(name, 1);
        r.onupgradeneeded = () => r.result.createObjectStore('cards', { keyPath: 'id' });
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      }),
      async tx(mode, fn, name) {
        const db = await older.db(name), t = db.transaction(['cards'], mode), q = fn(t.objectStore('cards'));
        return new Promise((res, rej) => { t.oncomplete = () => { db.close(); res(q.result); }; t.onerror = t.onabort = () => { db.close(); rej(t.error); }; });
      },
      list: () => older.tx('readonly', (s) => s.getAll()),
      put: (c) => older.tx('readwrite', (s) => s.put(c)),
      remove: (id) => older.tx('readwrite', (s) => s.delete(id)),
    };
    // a card, every part of it told by its number
    globalThis.cardOf = (i) => ({ id: `c${String(i).padStart(3, '0')}`, serial: i, name: `Species ${i}`, words: Array.from({ length: 56 }, (_, k) => (k * 2654435761 + i) >>> 0), home: 'Warm shallows', body: [{ role: 0, bonds: [] }],
      world: i % 2 ? null : 7, savedAt: i, touched: false, thumb: new Uint8Array(500).fill(i), portrait: i % 3 ? new Uint8Array(900).fill(i + 1) : null, png: Uint8Array.from({ length: 200_000 + i }, (_, k) => (k * 31 + i * 7) & 255) });
    globalThis.fill = async (n) => { for (let i = 0; i < n; i++) await older.put(cardOf(i)); };
    const text = (c) => JSON.stringify(c, (k, v) => (v instanceof Uint8Array ? { bytes: [...v] } : v));
    // the cards as an older build reads them: their numbers, and those not whole to the byte
    globalThis.kept = async () => { const all = await older.list(); return { ids: all.map((c) => c.serial), bad: all.filter((c) => text(c) !== text(cardOf(c.serial))).map((c) => c.id) }; };
    // the cabinet as a start lists it: the same, each without its PNG; and how many cards it read whole for it
    globalThis.listed = async (cab = W.createCabinetStore()) => {
      const get = IDBObjectStore.prototype.get;
      let read = 0;
      IDBObjectStore.prototype.get = function (k) { read++; return get.call(this, k); };
      const all = await cab.list();
      IDBObjectStore.prototype.get = get;
      return { ids: all.map((c) => c.serial), bad: all.filter((c) => { const { png, ...rest } = cardOf(c.serial); return 'png' in c || text(c) !== text(rest); }).map((c) => c.id), read };
    };
    globalThis.indexed = () => older.tx('readonly', (s) => s.count(), 'tidemote-cabinet-index');
  };
  // a page on a profile of its own (or ctx's), the store's module in it
  const page = async (ctx = null) => {
    ctx ??= await browser.newContext();
    const p = await ctx.newPage();
    p.errors = [];
    p.on('pageerror', (e) => p.errors.push(e.message));
    p.ready = async () => { await p.goto(`http://127.0.0.1:${server.address().port}/`); await p.addScriptTag({ content: `${out.outputFiles[0].text};globalThis.W = W;(${helpers})();` }); };
    await p.ready();
    return p;
  };
  const upTo = (n) => Array.from({ length: n }, (_, i) => i);
  const whole = { ids: upTo(N), bad: [] };
  const settled = (p, n) => p.waitForFunction(async (n) => await indexed() === n, n);

  await t.test('an older cabinet, an older build open on it; read whole once, then not at all', async () => {
    const p = await page(), old = await page(p.context());
    await old.evaluate(async (n) => { await fill(n); globalThis.held = await older.db(); }, N);
    assert.deepEqual(await p.evaluate(() => listed()), { ...whole, read: N });
    await settled(p, N);
    assert.deepEqual(await p.evaluate(() => listed()), { ...whole, read: 0 });
    assert.deepEqual(await old.evaluate(() => kept()), whole);
    // (gone back to: it puts a card in and takes one out, and the newer build comes back)
    await old.evaluate(async (n) => { await older.put(cardOf(n)); await older.remove('c000'); }, N);
    assert.deepEqual(await p.evaluate(() => listed()), { ids: upTo(N + 1).slice(1), bad: [], read: 1 });
    await settled(p, N);
    assert.equal(await p.evaluate(async () => (await indexedDB.databases()).find((d) => d.name === 'tidemote-cabinet').version), 1);
  });

  await t.test('stopped at any point, then gone on with', async () => {
    const p = await page();
    await p.evaluate((n) => fill(n), N);
    let part = 0;
    for (let i = 0; i < 16; i++) {
      await p.evaluate((ms) => { W.createCabinetStore().list(); return new Promise((r) => setTimeout(r, ms)); }, i * 2);
      await p.ready(); // (the page gone, its transactions with it)
      const n = await p.evaluate(() => indexed());
      if (n > 0 && n < N) part++;
      assert.deepEqual(await p.evaluate(() => kept()), whole);
      if (n === N) await p.evaluate(() => older.tx('readwrite', (s) => s.clear(), 'tidemote-cabinet-index'));
    }
    assert.ok(part > 0, 'never stopped part way');
    const { ids, bad } = await p.evaluate(() => listed());
    assert.deepEqual({ ids, bad }, whole);
  });

  await t.test('two tabs at once', async () => {
    const a = await page(), b = await page(a.context());
    await a.evaluate((n) => fill(n), N);
    for (const { ids, bad } of await Promise.all([a, b].map((p) => p.evaluate(() => listed())))) assert.deepEqual({ ids, bad }, whole);
    await settled(a, N);
    assert.deepEqual(await b.evaluate(() => listed()), { ...whole, read: 0 });
    assert.deepEqual(await a.evaluate(() => kept()), whole);
  });

  // (what a browser may do to the index, none of it to the cards)
  const INDEX = 'tidemote-cabinet-index';
  const refusals = {
    'cannot be opened': (INDEX) => { const open = IDBFactory.prototype.open; IDBFactory.prototype.open = function (n, v) { if (n === INDEX) throw new DOMException('no', 'UnknownError'); return open.call(this, n, v); }; },
    'never opens': (INDEX) => { const open = IDBFactory.prototype.open; IDBFactory.prototype.open = function (n, v) { return n === INDEX ? {} : open.call(this, n, v); }; },
    'cannot be read': (INDEX) => { const all = IDBObjectStore.prototype.getAll; IDBObjectStore.prototype.getAll = function () { if (this.transaction.db.name === INDEX) throw new DOMException('no', 'DataError'); return all.call(this); }; },
    'has no room': (INDEX) => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v) { const r = put.call(this, v); if (this.transaction.db.name === INDEX) this.transaction.abort(); return r; }; },
  };
  for (const [name, refuse] of Object.entries(refusals)) await t.test(`an index that ${name} loses no card`, async () => {
    const p = await page();
    await p.evaluate((n) => fill(n), N);
    await p.evaluate(refuse, INDEX);
    const got = await p.evaluate(async (n) => {
      const cab = W.createCabinetStore(), first = await listed(cab);
      const light = await cab.put(cardOf(n));
      await cab.remove('c000');
      return { first, light: 'png' in light, again: await listed(), kept: await kept() };
    }, N);
    const after = { ids: upTo(N + 1).slice(1), bad: [] };
    assert.deepEqual(got, { first: { ...whole, read: N }, light: false, again: { ...after, read: N }, kept: after });
    assert.deepEqual(p.errors, []);
  });

  await t.test('a card kept, read, taken out and put back is whole', async () => {
    const p = await page();
    const got = await p.evaluate(async () => {
      const cab = W.createCabinetStore();
      await cab.put(cardOf(0)); await cab.put(cardOf(1));
      const card = await cab.get('c001');
      await cab.remove('c001');
      const out = [await listed(cab), await cab.get('c001')];
      await cab.put(card);
      return { out, back: await listed(cab), kept: await kept() };
    });
    assert.deepEqual(got, { out: [{ ids: [0], bad: [], read: 0 }, undefined], back: { ids: [0, 1], bad: [], read: 0 }, kept: { ids: [0, 1], bad: [] } });
  });

  await t.test('a connection the browser dropped is opened again', async () => {
    const p = await page();
    await p.evaluate(() => { globalThis.dbs = []; const open = IDBFactory.prototype.open; IDBFactory.prototype.open = function (n, v) { const r = open.call(this, n, v); r.addEventListener('success', () => dbs.push(r.result)); return r; }; });
    assert.deepEqual(await p.evaluate(async () => {
      const cab = W.createCabinetStore();
      await cab.put(cardOf(0)); await cab.list();
      for (const db of dbs) db.close();
      await cab.put(cardOf(1));
      return [(await cab.get('c000')).png.length, (await cab.list()).length];
    }), [200_000, 2]);
  });
});
