// Tidemote's service worker (registered by src/pwa.js on tidemote.com): the page installs as an app and opens offline.
// The page is one unversioned file of about a megabyte, and tidemote.com sends it whole each time (no ETag reaches the
// browser; docs/web.md). So a copy is kept here with the version its own meta tag gives, and each visit first asks for
// /version.txt, the 16 characters deployed beside the page (sitePage in build.mjs): the copy's own, and the copy opens
// at once; anything else (a new deploy, no such file, an error, no answer within VERSION_WAIT), and the page is fetched
// from the network. The copy also opens when the network is gone, or slower than NET_WAIT (the new page is then kept
// for next time). The icons and manifest are served from here and refreshed behind, and so is the page's typeface
// (Saira, from Google Fonts: its stylesheet refreshed behind, its font files kept as they came, since their addresses
// change with their contents), so an app opened offline keeps its lettering. Everything else (fresh-shaders.txt and its
// Clear-Site-Data header most of all, error reports) goes to the network untouched.
const CACHE = 'tidemote-2';
const FONTS = 'tidemote-fonts-1';
const PAGE = '/';
const SHELL = ['/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/apple-touch-icon.png',
  '/favicon.ico', '/favicon.svg', '/favicon-48.png', '/favicon-96.png'];
const NET_WAIT = 4000, VERSION_WAIT = 2500;
const VERSION = '/version.txt', VERSION_HEADER = 'x-tidemote-version';
const VERSION_META = /<meta name="tidemote-version" content="([0-9a-f]{16})">/;
const FONT_CSS = 'https://fonts.googleapis.com', FONT_FILES = 'https://fonts.gstatic.com';

self.addEventListener('install', (e) => {
  e.waitUntil(Promise.all([
    fetch(PAGE).then((res) => { if (!res.ok) throw new Error(`the page: ${res.status}`); return keepPage(res); }),
    caches.open(CACHE).then((c) => c.addAll(SHELL)),
  ]).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tidemote-') && k !== CACHE && k !== FONTS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// The page kept, with the version it says it is (read from its own bytes, never from /version.txt: a deploy can land
// between the two), or none for a page that says nothing. A download cut short throws, and nothing is kept of it.
async function keepPage(res) {
  const body = await res.arrayBuffer();
  const version = new TextDecoder().decode(body.slice(0, 4096)).match(VERSION_META)?.[1];
  const headers = new Headers(res.headers);
  if (version) headers.set(VERSION_HEADER, version);
  await (await caches.open(CACHE)).put(PAGE, new Response(body, { headers }));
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

// the page from the network, kept when it came whole
async function fetchPage(req) {
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') await keepPage(res.clone());
  return res;
}

async function page(e) {
  const kept = await caches.match(PAGE);
  if (!kept) return fetchPage(e.request);
  const had = kept.headers.get(VERSION_HEADER);
  const net = (async () => (had && had === await deployed() ? kept : fetchPage(e.request)))();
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
