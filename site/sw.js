// Tidemote's service worker (registered by src/pwa.js on tidemote.com): the page installs as an app and opens offline.
// The page is one unversioned file of about a megabyte, and tidemote.com sends it whole each time (no ETag reaches the
// browser; docs/web.md). So a copy is kept here, and a visit first asks for /version.txt, the 16 characters deployed
// beside the page (sitePage in build.mjs): the copy's own, and the copy opens at once (opensKept says when it may).
// Anything else (a new deploy, no such file, an error, no answer within VERSION_WAIT, a copy that did not start last
// time), and the page is fetched from the network. The copy also opens when the network is gone, or slower than
// NET_WAIT (the new page is then kept for next time). The icons and manifest are served from here and refreshed behind,
// and so is the page's typeface (Saira, from Google Fonts: its stylesheet refreshed behind, its font files kept as they
// came, since their addresses change with their contents), so an app opened offline keeps its lettering. Everything else
// (fresh-shaders.txt and its Clear-Site-Data header most of all, error reports) goes to the network untouched.
const CACHE = 'tidemote-2';
const FONTS = 'tidemote-fonts-1';
const PAGE = '/';
const SHELL = ['/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/apple-touch-icon.png',
  '/favicon.ico', '/favicon.svg', '/favicon-48.png', '/favicon-96.png'];
const NET_WAIT = 4000, VERSION_WAIT = 2500;
const VERSION = '/version.txt', VERSION_HEADER = 'x-tidemote-version';
const VERSION_META = /\n<meta name="tidemote-version" content="([0-9a-f]{16})">/;
const STARTED = '/started'; // in CACHE: the version of the page that last started here, written by the page (src/pwa.js)
const KEPT_FOR = 7 * 86400e3; // ms a copy opens by its version alone, so nothing unforeseen holds an old page for longer
const FONT_CSS = 'https://fonts.googleapis.com', FONT_FILES = 'https://fonts.gstatic.com';

self.addEventListener('install', (e) => {
  // Chrome, starting this worker for a visit, asks for the page itself meanwhile (ServiceWorkerAutoPreload) and hands
  // that answer to the worker's own fetch, but only its start until the visit is answered: fetchPage, waiting for the
  // whole page, got no more of it, and every such visit waited NET_WAIT and opened the copy, a deploy's too. A route
  // that sends visits to the worker alone turns it off (and spares the download when the copy opens).
  try { e.addRoutes?.({ condition: { requestMode: 'navigate' }, source: 'fetch-event' })?.catch?.(() => {}); } catch { /* a browser with other routes: as it was */ }
  e.waitUntil(Promise.all([
    fetch(PAGE).then(async (res) => { if (!res.ok || !await keepPage(await res.arrayBuffer(), res.headers)) throw new Error(`the page: ${res.status}`); }),
    caches.open(CACHE).then((c) => c.addAll(SHELL)),
  ]).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tidemote-') && k !== CACHE && k !== FONTS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Keeps the page, and says whether it was one: an answer without the version's tag is not ours (a captive portal's
// sign-in, a proxy's notice) and never takes the copy's place. The version is kept beside it only when the page hashes to
// it (as sitePage does, up to </html>: Cloudflare adds its analytics' script after that), never by /version.txt, which a
// deploy can part from the page: a page cut short or changed on its way is kept without one, to be fetched again.
async function keepPage(body, from) {
  const text = new TextDecoder().decode(body), [tag, version] = text.match(VERSION_META) || [];
  if (!version) return false;
  const page = new TextEncoder().encode(text.slice(0, text.lastIndexOf('</html>') + 7).replace(tag, ''));
  const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', page));
  const whole = [...sum.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('') === version;
  const headers = new Headers(from);
  for (const h of ['content-encoding', 'content-length', VERSION_HEADER]) headers.delete(h); // (the first two say how it came)
  if (whole) headers.set(VERSION_HEADER, version);
  await (await caches.open(CACHE)).put(PAGE, new Response(body, { headers }));
  return true;
}

// the version now deployed, or null when the server does not say (no such file, a page in its place, an error, no answer
// in time)
async function deployed() {
  try {
    const res = await fetch(VERSION, { cache: 'no-store', signal: AbortSignal.timeout(VERSION_WAIT) });
    if (res.ok && /^text\/plain\b/.test(res.headers.get('content-type'))) return (await res.text()).trim();
    res.body?.cancel().catch(() => {});
  } catch { /* offline, or too slow */ }
  return null;
}

// Whether the copy may open with nothing asked but the version: it is the one deployed, it came within KEPT_FOR, the
// visitor is not reloading (what one does with a page that is wrong; Safari does not say), and the page of that version
// started the last time it was opened. The last is spent here and written again by the page once its world runs, so a
// copy that fails to start, whatever the reason, opens this way once.
async function opensKept(req, kept) {
  try {
    const had = kept.headers.get(VERSION_HEADER), age = Date.now() - Date.parse(kept.headers.get('date'));
    if (!had || !(Math.abs(age) < KEPT_FOR) || req.cache === 'no-cache' || req.cache === 'reload') return false;
    const c = await caches.open(CACHE);
    if (await (await c.match(STARTED))?.text() !== had || await deployed() !== had) return false;
    return await c.delete(STARTED);
  } catch { return false; }
}

// the page from the network, kept behind once it has come whole (a download cut short throws; a full disk does not)
async function fetchPage(e) {
  const res = await fetch(e.request);
  if (res.ok && res.type === 'basic') {
    const body = await res.clone().arrayBuffer();
    e.waitUntil(keepPage(body, res.headers).catch(() => {}));
  }
  return res;
}

async function page(e) {
  const kept = await caches.match(PAGE).catch(() => null);
  if (!kept) return fetchPage(e);
  const net = (async () => (await opensKept(e.request, kept) ? kept : fetchPage(e)))();
  e.waitUntil(net.catch(() => {}));
  // the copy when it is the one deployed; else the network's answer, unless it fails or is slow (then the copy kept);
  // an error page from it (a 5xx) gives way to the copy
  const timeout = new Promise((res) => setTimeout(() => res(null), NET_WAIT));
  const res = await Promise.race([net.catch(() => null), timeout]);
  return res && res.status < 500 ? res : kept;
}

async function shell(e) {
  const kept = await caches.match(e.request, { ignoreSearch: true });
  const net = fetch(e.request).then(async (res) => {
    if (res.ok) await (await caches.open(CACHE)).put(e.request, res.clone());
    return res;
  });
  if (kept) { e.waitUntil(net.catch(() => {})); return kept; }
  return net;
}

// the typeface: its files (immutable) from the copy kept, else fetched and kept; its stylesheet from the copy kept and
// refreshed behind. A cross-origin answer is kept only when readable (CORS), never an opaque one of unknown size.
async function font(e, immutable) {
  const c = await caches.open(FONTS);
  const kept = await c.match(e.request);
  if (kept && immutable) return kept;
  const net = fetch(e.request).then(async (res) => {
    if (res.ok && res.type === 'cors') await c.put(e.request, res.clone());
    return res;
  });
  if (kept) { e.waitUntil(net.catch(() => {})); return kept; }
  return net;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === FONT_FILES) { e.respondWith(font(e, true)); return; }
  if (url.origin === FONT_CSS) { e.respondWith(font(e, false)); return; }
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) e.respondWith(page(e));
  else if (SHELL.includes(url.pathname)) e.respondWith(shell(e));
});
