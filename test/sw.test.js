// The service worker's page (site/sw.js) against a stand-in server, cache and clock: which page a visit opens and what it
// downloads, by what /version.txt says and how the network does. tools/pwa-check.mjs drives the same in Chrome.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { sitePage } from '../build.mjs';

const SW = readFileSync(new URL('../site/sw.js', import.meta.url), 'utf8');
const built = (words) => sitePage(`<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n<p>${words}</p>\n`);
const A = built('first'), B = built('second');
const text = (body, init = {}) => new Response(body, { headers: { 'content-type': 'text/plain' }, ...init });
const html = (body, init = {}) => new Response(body, { headers: { 'content-type': 'text/html' }, ...init });
const never = () => new Promise(() => {});
const gone = () => Promise.reject(new TypeError('Failed to fetch'));

/** A worker whose server answers `/` and /version.txt as `net` says; timers run at once unless something answers first. */
function worker(net) {
  const on = {}, kept = new Map(), asked = [];
  const cache = {
    match: async (r) => kept.get(r.url ?? r)?.clone(),
    put: async (r, res) => { kept.set(r.url ?? r, res); },
    addAll: async () => {},
  };
  const fetch = async (r, { signal } = {}) => {
    const path = r.url ? new URL(r.url).pathname : r;
    asked.push(path);
    const cut = new Promise((_, no) => signal?.addEventListener('abort', () => no(signal.reason)));
    const res = await Promise.race([net[path](), cut]);
    Object.defineProperty(res, 'type', { value: 'basic' });
    return res;
  };
  const self = { location: { origin: 'https://x' }, addEventListener: (k, f) => { on[k] = f; }, skipWaiting() {}, clients: { claim() {} } };
  runInNewContext(SW, { self, fetch, URL, Headers, Response, TextDecoder, Promise, Error,
    caches: { open: async () => cache, match: cache.match, keys: async () => [] },
    AbortSignal: { timeout: () => AbortSignal.timeout(20) }, setTimeout: (f) => setTimeout(f, 60) });
  const event = async (kind, more) => {
    let answer; const waits = [];
    on[kind]({ ...more, respondWith: (p) => { answer = p; }, waitUntil: (p) => waits.push(p) });
    const res = await answer;
    const body = res && await res.text();
    return { body, status: res?.status, settled: () => Promise.all(waits) };
  };
  return { kept, asked, install: async () => (await event('install')).settled(),
    visit: async () => { asked.length = 0; const v = await event('fetch', { request: { method: 'GET', mode: 'navigate', url: 'https://x/' } }); return { ...v, asked: [...asked] }; } };
}
/** A worker installed on the first deploy, then a server of `after`. */
async function installed(after, first = A.html) {
  const net = { '/': async () => html(first), '/version.txt': async () => text(A.version) };
  const w = worker(net);
  await w.install();
  Object.assign(net, after);
  return Object.assign(w, { net });
}
const deployB = { '/': async () => html(B.html), '/version.txt': async () => text(B.version) };

test('the built page carries the version its file says', () => {
  assert.match(A.version, /^[0-9a-f]{16}$/);
  assert.notEqual(A.version, B.version);
  assert.ok(A.html.includes(`<meta name="tidemote-version" content="${A.version}">`));
  assert.throws(() => sitePage('<p>no charset</p>'));
  // (the worker looks for it in the page's first 4 KB)
  const page = sitePage(readFileSync(new URL('../src/page.html', import.meta.url), 'utf8'));
  assert.ok(Buffer.from(page.html).indexOf(page.version) < 4000);
});

test('an unchanged page opens from the copy, never downloaded', async () => {
  const w = await installed({});
  const v = await w.visit();
  assert.equal(v.body, A.html);
  assert.deepEqual(v.asked, ['/version.txt']);
});

test('a new deploy shows at once, and is the copy from then on', async () => {
  const w = await installed(deployB);
  assert.equal((await w.visit()).body, B.html);
  const again = await w.visit();
  assert.equal(again.body, B.html);
  assert.deepEqual(again.asked, ['/version.txt']);
});

test('a version file missing, wrong, a page or slow: the page is fetched as before', async () => {
  const bad = { missing: async () => html('no', { status: 404 }), error: async () => text('no', { status: 503 }), page: async () => html(B.html), wrong: async () => text('nonsense'), empty: async () => text(''), slow: never, gone };
  for (const [name, version] of Object.entries(bad)) {
    const w = await installed({ '/': deployB['/'], '/version.txt': version });
    const v = await w.visit();
    assert.equal(v.body, B.html, name);
    assert.deepEqual(v.asked, ['/version.txt', '/'], name);
  }
});

test('a deploy landing between the version and the page never marks a page as what it is not', async () => {
  // the version is new, the page still old: the copy stays the old one, and the next visit asks again
  const w = await installed({ '/version.txt': deployB['/version.txt'] });
  assert.equal((await w.visit()).body, A.html);
  w.net['/'] = deployB['/'];
  assert.equal((await w.visit()).body, B.html);
  // the version is old, the page (fetched since the copy is older still) already new
  const old = built('older');
  const x = await installed({ '/': deployB['/'] }, old.html);
  assert.equal((await x.visit()).body, B.html);
  x.net['/version.txt'] = deployB['/version.txt'];
  assert.deepEqual((await x.visit()).asked, ['/version.txt']);
});

test('offline, an error, a download cut short or a slow one: the copy opens', async () => {
  const cut = async () => html(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(B.html.slice(0, 120))); }, pull(c) { c.error(new TypeError('network error')); } }));
  for (const [name, after] of Object.entries({
    offline: { '/': gone, '/version.txt': gone },
    error: { '/': async () => html('no', { status: 503 }), '/version.txt': async () => html('no', { status: 503 }) },
    cut: { '/': cut, '/version.txt': deployB['/version.txt'] },
    slow: { '/': never, '/version.txt': deployB['/version.txt'] },
    'both slow': { '/': never, '/version.txt': never },
  })) {
    const w = await installed(after);
    const v = await w.visit();
    assert.equal(v.body, A.html, name);
    assert.equal(await w.kept.get('/').clone().text(), A.html, name);
  }
});

test('a copy with no version (the worker before this one kept it) is refreshed, then known', async () => {
  const w = await installed({});
  w.kept.set('/', html(A.html));
  assert.deepEqual((await w.visit()).asked, ['/']);
  assert.deepEqual((await w.visit()).asked, ['/version.txt']);
});

test('an install fails whole when the page does not come', async () => {
  const w = worker({ '/': async () => html('no', { status: 503 }) });
  await assert.rejects(w.install());
  assert.equal(w.kept.size, 0);
});
