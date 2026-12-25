// The service worker's page (site/sw.js) against a stand-in server, cache and clock: which page a visit opens and what it
// downloads, by what /version.txt says, how the network does and whether the copy started last time. Whatever is not
// plainly the deployed page, started here before, must end in the network's page. tools/pwa-check.mjs drives the same in
// browsers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { sitePage } from '../build.mjs';

const SW = readFileSync(new URL('../site/sw.js', import.meta.url), 'utf8');
const built = (words) => sitePage(`<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n<p>${words}</p>\n</html>\n`);
const A = built('first'), B = built('second');
const text = (body, init = {}) => new Response(body, { headers: { 'content-type': 'text/plain' }, ...init });
const DAY = 86400e3;
const html = (body, { ago = 0, ...init } = {}) => new Response(body, { headers: { 'content-type': 'text/html', date: new Date(Date.now() - ago).toUTCString() }, ...init });
const never = () => new Promise(() => {});
const gone = () => Promise.reject(new TypeError('Failed to fetch'));

/** A worker whose server answers `/` and /version.txt as `net` says; timers run at once unless something answers first.
 *  The cache is `kept`; `disk` replaces any of its calls. */
function worker(net, disk = {}) {
  const on = {}, kept = new Map(), asked = [];
  const cache = {
    match: async (r) => (disk.match ? disk.match(r) : kept.get(r.url ?? r)?.clone()),
    put: async (r, res) => { if (disk.put) await disk.put(r); kept.set(r.url ?? r, res); },
    delete: async (r) => (disk.delete ? disk.delete(r) : kept.delete(r)),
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
  runInNewContext(SW, { self, fetch, URL, Headers, Response, TextDecoder, TextEncoder, Uint8Array, Date, crypto, Promise, Error,
    caches: { open: async () => cache, match: cache.match, keys: async () => [] },
    AbortSignal: { timeout: () => AbortSignal.timeout(20) }, setTimeout: (f) => setTimeout(f, 60) });
  const event = async (kind, more) => {
    let answer; const waits = [];
    on[kind]({ ...more, respondWith: (p) => { answer = p; }, waitUntil: (p) => waits.push(p) });
    const res = await answer;
    const body = res && await res.text();
    return { body, status: res?.status, settled: () => Promise.all(waits) };
  };
  // a visit: its page's world runs, noted as src/pwa.js does (unless `starts` is false), and what it left to do is done
  const visit = async ({ starts = true, cache: how = 'default' } = {}) => {
    asked.length = 0;
    const v = await event('fetch', { request: { method: 'GET', mode: 'navigate', url: 'https://x/', cache: how } });
    const version = v.body?.match(/tidemote-version" content="(\w+)/)?.[1];
    if (starts && version) kept.set('/started', new Response(version));
    await Promise.race([v.settled(), new Promise((r) => setTimeout(r, 100))]);
    return { ...v, asked: [...asked] };
  };
  return { kept, asked, disk, visit, install: async (more) => (await event('install', more)).settled() };
}
/** A worker installed on the first deploy, whose page had started, then a server of `after`. */
async function installed(after, first = A) {
  const net = { '/': async () => html(first.html), '/version.txt': async () => text(A.version) };
  const w = worker(net);
  await w.install();
  w.kept.set('/started', new Response(first.version));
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
  const bad = { 'a portal as text': async () => text(B.html), 'a portal around it': async () => text(`${A.version}<html>`), 'no type': async () => new Response(new TextEncoder().encode(A.version)), json: async () => new Response(A.version, { headers: { 'content-type': 'application/json' } }), missing: async () => html('no', { status: 404 }), error: async () => text('no', { status: 503 }), page: async () => html(B.html), wrong: async () => text('nonsense'), empty: async () => text(''), slow: never, gone };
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
  const x = await installed({ '/': deployB['/'] }, old);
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
  w.kept.set('/', html(A.html)); w.kept.delete('/started');
  assert.deepEqual((await w.visit()).asked, ['/']);
  assert.deepEqual((await w.visit()).asked, ['/version.txt']);
});

test('an install fails whole when the page does not come', async () => {
  const w = worker({ '/': async () => html('no', { status: 503 }) });
  await assert.rejects(w.install());
  assert.equal(w.kept.size, 0);
  await assert.rejects(worker({ '/': async () => html('<html>Sign in to the Wi-Fi</html>') }).install());
});

test('visits are routed to the worker alone, where the browser has routes', async () => {
  const routes = [], ok = { '/': async () => html(A.html) };
  await worker(ok).install({ addRoutes: async (r) => { routes.push(r); } });
  assert.deepEqual(JSON.parse(JSON.stringify(routes)), [{ condition: { requestMode: 'navigate' }, source: 'fetch-event' }]);
  for (const addRoutes of [() => { throw new TypeError('no'); }, () => Promise.reject(new TypeError('no'))]) {
    const w = worker(ok);
    await w.install({ addRoutes });
    assert.ok(w.kept.has('/'));
  }
});

const fetched = ['/version.txt', '/'];

test('a copy that did not start is opened by its version once, and the network\'s page follows until one starts', async () => {
  const w = await installed({});
  assert.deepEqual((await w.visit({ starts: false })).asked, ['/version.txt']);
  for (let i = 0; i < 3; i++) assert.deepEqual((await w.visit({ starts: false })).asked, ['/'], `visit ${i}`);
  await w.visit();
  assert.deepEqual((await w.visit()).asked, ['/version.txt']);
});

test('a version that never started here is not opened by its version', async () => {
  const w = await installed(deployB);
  await w.visit({ starts: false }); // (B kept, A the last that started)
  assert.deepEqual((await w.visit({ starts: false })).asked, ['/']);
});

test('a reload fetches the page', async () => {
  for (const cache of ['no-cache', 'reload']) assert.deepEqual((await (await installed({})).visit({ cache })).asked, ['/']);
});

test('a copy older than a week, or with no date, is fetched again', async () => {
  for (const [ago, asked] of [[6 * DAY, ['/version.txt']], [8 * DAY, ['/']], [-8 * DAY, ['/']]]) {
    const w = await installed({});
    const res = w.kept.get('/'), headers = new Headers(res.headers);
    headers.set('date', new Date(Date.now() - ago).toUTCString());
    w.kept.set('/', new Response(await res.text(), { headers }));
    assert.deepEqual((await w.visit()).asked, asked);
    assert.deepEqual((await w.visit()).asked, ['/version.txt']);
  }
  const w = await installed({});
  w.kept.get('/').headers.delete('date');
  assert.deepEqual((await w.visit()).asked, ['/']);
});

test('a page cut short or changed on its way is never known by its version, and the whole one takes its place', async () => {
  for (const body of [A.html.slice(0, -12), A.html.replace('first', 'fist'), A.html.replace('<p>', '<script src="ad.js"></script><p>')]) {
    const w = await installed({ '/': async () => html(body) }, built('older'));
    assert.equal((await w.visit()).body, body);
    w.net['/'] = async () => html(A.html);
    const v = await w.visit();
    assert.equal(v.body, A.html);
    assert.deepEqual(v.asked, ['/']);
    assert.deepEqual((await w.visit()).asked, ['/version.txt']);
  }
});

test('what the edge adds after </html> leaves the page known by its version', async () => {
  const w = await installed({ '/': async () => html(`${A.html}<script src="https://static.cloudflareinsights.com/beacon.min.js"></script>\n`) }, built('older'));
  await w.visit();
  assert.deepEqual((await w.visit()).asked, ['/version.txt']);
});

test('a captive portal is shown, and never takes the copy\'s place', async () => {
  const portal = async () => html('<html>Sign in to the Wi-Fi</html>');
  const w = await installed({ '/': portal, '/version.txt': portal });
  const v = await w.visit();
  assert.match(v.body, /Wi-Fi/);
  assert.deepEqual(v.asked, fetched);
  Object.assign(w.net, { '/': gone, '/version.txt': gone });
  assert.equal((await w.visit()).body, A.html);
});

test('a rollback shows the page rolled back to', async () => {
  const w = await installed(deployB);
  await w.visit();
  Object.assign(w.net, { '/': async () => html(A.html), '/version.txt': async () => text(A.version) });
  assert.equal((await w.visit()).body, A.html);
  assert.deepEqual((await w.visit()).asked, ['/version.txt']);
});

test('storage that fails, is full or was evicted ends in the network\'s page', async () => {
  const no = async () => { throw new DOMException('no', 'QuotaExceededError'); };
  for (const [name, disk] of Object.entries({ match: { match: no }, put: { put: no }, delete: { delete: no }, 'no delete': { delete: async () => false }, all: { match: no, put: no, delete: no } })) {
    const w = await installed(deployB);
    Object.assign(w.disk, disk);
    for (let i = 0; i < 2; i++) assert.equal((await w.visit()).body, B.html, name);
  }
  const same = await installed({ '/': async () => html(A.html) });
  same.disk.delete = async () => false; // (the note that it started cannot be spent: another tab has, or the disk fails)
  assert.deepEqual((await same.visit()).asked, fetched);
  const evicted = await installed({});
  evicted.kept.clear();
  assert.equal((await evicted.visit()).body, A.html);
  assert.deepEqual(evicted.asked, ['/']);
});
