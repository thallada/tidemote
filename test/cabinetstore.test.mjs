import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { launchOptions } from '../tools/lib/browser.mjs';

// The cabinet's store in a browser (docs/hand.md, The cabinet): cards kept by an older build, their PNGs bytes, come
// across to Blobs with nothing lost, however it is stopped, raced or refused, and an older build still reads them.
const N = 12;

test("the cabinet's cards come across whole", { timeout: 120_000 }, async (t) => {
  const options = launchOptions({ browser: 'chromium' });
  if (!existsSync(options.executablePath || chromium.executablePath())) { t.skip("Playwright's Chromium is not installed: npx playwright install chromium"); return; }
  const out = await build({ stdin: { contents: "export { createCabinetStore, pngBytes } from './src/cabinet.js';", resolveDir: new URL('..', import.meta.url).pathname }, bundle: true, format: 'iife', globalName: 'W', write: false });
  const server = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>cabinet</title>'); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(options);
  t.after(async () => { await browser.close(); server.close(); });

  const helpers = () => {
    // the store as the builds before Blobs opened, listed and wrote it
    globalThis.older = {
      db: () => new Promise((res, rej) => {
        const r = indexedDB.open('tidemote-cabinet', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('cards', { keyPath: 'id' });
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      }),
      async tx(mode, fn) {
        const t = (await older.db()).transaction(['cards'], mode), q = fn(t.objectStore('cards'));
        return new Promise((res, rej) => { t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error); });
      },
      list: () => older.tx('readonly', (s) => s.getAll()),
      put: (c) => older.tx('readwrite', (s) => s.put(c)),
    };
    // a card, every part of it told by its number
    globalThis.cardOf = (i) => ({ id: `c${i}`, serial: i, name: `Species ${i}`, words: Array.from({ length: 56 }, (_, k) => (k * 2654435761 + i) >>> 0), home: 'Warm shallows', body: [{ role: 0, bonds: [] }],
      world: i % 2 ? null : 7, savedAt: i, touched: false, thumb: new Uint8Array(500).fill(i), portrait: i % 3 ? new Uint8Array(900).fill(i + 1) : null, png: Uint8Array.from({ length: 200_000 + i }, (_, k) => (k * 31 + i * 7) & 255) });
    globalThis.fill = async (n) => { for (let i = 0; i < n; i++) await older.put(cardOf(i)); };
    // the cards read as an older build reads them: which are not whole, and how many are Blobs
    globalThis.look = async () => {
      const cards = await older.list(), bad = [];
      for (const c of cards) {
        const png = new Uint8Array(await new Blob([c.png]).arrayBuffer()), want = cardOf(c.serial);
        if (JSON.stringify([{ ...c, png: [...png] }]) !== JSON.stringify([{ ...want, png: [...want.png] }])) bad.push(c.id);
      }
      return { n: cards.length, bad, blobs: cards.filter((c) => c.png instanceof Blob).length };
    };
    globalThis.lightenAll = async (cab, cards) => { const said = []; for (const c of cards) said.push(await cab.lighten(c).catch((e) => e.name)); return said; };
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
  const whole = { n: N, bad: [], blobs: N };

  await t.test('from bytes to Blobs, with an older build open on them; twice is once', async () => {
    const p = await page(), old = await page(p.context());
    await old.evaluate(async (n) => { await fill(n); globalThis.held = await older.db(); }, N);
    const got = await p.evaluate(async () => {
      const cab = W.createCabinetStore(), cards = await cab.list(), said = await lightenAll(cab, cards);
      return { said, again: await lightenAll(cab, await cab.list()), here: cards.every((c) => c.png instanceof Blob), version: (await indexedDB.databases())[0].version };
    });
    assert.deepEqual(got, { said: Array(N).fill(true), again: Array(N).fill(true), here: true, version: 1 });
    assert.deepEqual(await old.evaluate(() => look()), whole);
    // (the older build adds a card of its own, which comes across at the next start)
    await old.evaluate((n) => older.put(cardOf(n)), N);
    assert.deepEqual(await p.evaluate(async () => { const cab = W.createCabinetStore(); await lightenAll(cab, await cab.list()); return look(); }), { n: N + 1, bad: [], blobs: N + 1 });
  });

  await t.test('stopped at any point, then gone on with', async () => {
    const p = await page();
    await p.evaluate((n) => fill(n), N);
    let part = 0;
    for (let i = 0; i < 12; i++) {
      await p.evaluate((ms) => { const cab = W.createCabinetStore(); cab.list().then((c) => lightenAll(cab, c)); return new Promise((r) => setTimeout(r, ms)); }, i * 4);
      await p.ready(); // (the page gone, its transaction with it)
      const l = await p.evaluate(() => look());
      assert.deepEqual([l.n, l.bad], [N, []]);
      if (l.blobs > 0 && l.blobs < N) part++;
    }
    assert.ok(part > 0, 'never stopped part way');
    assert.deepEqual(await p.evaluate(async () => { const cab = W.createCabinetStore(); await lightenAll(cab, await cab.list()); return look(); }), whole);
  });

  await t.test('two tabs at once', async () => {
    const a = await page(), b = await page(a.context());
    await a.evaluate((n) => fill(n), N);
    const go = (p) => p.evaluate(async () => { const cab = W.createCabinetStore(); return lightenAll(cab, await cab.list()); });
    for (const said of await Promise.all([go(a), go(b)])) assert.deepEqual(said, Array(N).fill(true));
    assert.deepEqual(await a.evaluate(() => look()), whole);
  });

  // (what a browser may do with a Blob: throw as it is put, fail its transaction, bring back other bytes, or none)
  const refusals = {
    'throws from put': () => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v) { if (v.png instanceof Blob) throw new DOMException('BlobURLs are not yet supported', 'DataCloneError'); return put.call(this, v); }; },
    'fails the transaction': () => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v) { const r = put.call(this, v); if (v.png instanceof Blob) this.transaction.abort(); return r; }; },
    'brings back other bytes': () => { const read = Blob.prototype.arrayBuffer; Blob.prototype.arrayBuffer = async function () { return (await read.call(this)).slice(0, 1000); }; },
    'cannot read it back': () => { Blob.prototype.arrayBuffer = () => Promise.reject(new DOMException('gone', 'NotReadableError')); },
  };
  for (const [name, refuse] of Object.entries(refusals)) await t.test(`a browser that ${name} keeps its cards as they were`, async () => {
    const p = await page(), clean = await page(p.context());
    await p.evaluate((n) => fill(n), N);
    await p.evaluate(refuse);
    const got = await p.evaluate(async (n) => {
      const cab = W.createCabinetStore();
      await cab.put(cardOf(n)); // (a new card is kept all the same)
      const cards = await cab.list();
      return { said: await lightenAll(cab, cards), bytes: cards.every((c) => c.png instanceof Uint8Array) };
    }, N);
    assert.ok(got.bytes && got.said.every((s) => s !== true), JSON.stringify(got));
    assert.deepEqual(await clean.evaluate(() => look()), { n: N + 1, bad: [], blobs: 0 });
    assert.deepEqual(p.errors, []);
  });

  await t.test('a card taken out stays out, and put back is whole', async () => {
    const p = await page();
    const got = await p.evaluate(async () => {
      const cab = W.createCabinetStore();
      await fill(2);
      const [a, b] = await cab.list();
      await Promise.all([cab.lighten(a), cab.remove('c0')]);
      await cab.remove('c0');
      const out = await cab.lighten(a), left = (await cab.list()).map((c) => c.id);
      // (as the page's Remove and Undo do: its bytes in hand first)
      await cab.lighten(b);
      const png = await W.pngBytes(b.png);
      await cab.remove('c1');
      const none = (await cab.list()).length;
      await cab.put({ ...b, png });
      return { out, left, none };
    });
    assert.deepEqual(got, { out: true, left: ['c1'], none: 0 });
    assert.deepEqual(await p.evaluate(() => look()), { n: 1, bad: [], blobs: 0 });
  });
});
