// Checks the page as an installable web app (src/pwa.js, site/manifest.webmanifest, site/sw.js) in Chrome, served as
// tidemote.com serves it (site/ with dist/tidemote.html at / and its version at /version.txt, the page without an ETag):
// Chrome finds the manifest and calls the page installable; the service worker takes the page; a visit to an unchanged
// page that started downloads its version alone, and one that did not start, or a reload, the page; offline the page kept
// opens; a new deploy reaches the next load online, even with no version file, a portal's page in its place or the deploy
// landing between the two; fresh-shaders.txt still reaches the server; the menu's Install row opens the browser's dialog;
// and on an iPhone (its user agent) the row explains Share → Add to Home Screen.
//   npm run build && tools/gpu-node.sh tools/pwa-check.mjs
//   (on Linux without a display: TIDEMOTE_VK=1 tools/capped.sh node tools/pwa-check.mjs;
//   without a GPU: node tools/pwa-check.mjs --chromium, Playwright's Chromium with a WebGPU that does nothing
//   (tools/lib/gpustub.js): all of it but a world that lives. --firefox and --webkit the same in Playwright's, without
//   what only Chrome answers)
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { createHash } from 'node:crypto';
import * as playwright from 'playwright-core';
import { vkOn as vk, retryAdapter } from './vk.mjs';
import { launchOptions } from './lib/browser.mjs';
import { sitePage } from '../build.mjs';

const TYPES = { '.webmanifest': 'application/manifest+json', '.js': 'text/javascript', '.png': 'image/png', '.txt': 'text/plain', '.jpg': 'image/jpeg', '.html': 'text/html' };
// the page served and the version said, each of a deploy (a later one differs by a comment at its end); no version: a 404
let deploy = 1, said = 1, portal = false, gone = false;
const page = fs.readFileSync(path.resolve('dist/tidemote.html'), 'utf8');
const built = [1, 2, 3].map((n) => sitePage(n > 1 ? page.replace(/<\/html>\s*$/, `<!--deploy ${n}-->\n</html>\n`) : page));
const hits = {};
const server = http.createServer((req, res) => {
  const p = new URL(req.url, 'http://x').pathname;
  hits[p] = (hits[p] || 0) + 1;
  if (gone) { req.socket.destroy(); return; }
  let body, type;
  if (portal && (p === '/' || p === '/version.txt')) { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<title>portal</title>Sign in'); return; }
  if (p === '/' || p === '/index.html') {
    body = Buffer.from(built[deploy - 1].html);
    type = 'text/html';
  } else if (p === '/version.txt') {
    if (!said) { res.writeHead(404); res.end(); return; }
    body = Buffer.from(built[said - 1].version); type = 'text/plain';
  } else {
    const f = path.resolve('site', '.' + p);
    if (!f.startsWith(path.resolve('site')) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
    body = fs.readFileSync(f); type = TYPES[path.extname(f)] || 'application/octet-stream';
  }
  const etag = `"${createHash('sha1').update(body).digest('hex')}"`;
  const head = { 'content-type': type, 'cache-control': 'public, max-age=0, must-revalidate', ...(type === 'text/html' ? {} : { etag }) };
  if (p === '/fresh-shaders.txt') Object.assign(head, { 'clear-site-data': '"cache"', 'cache-control': 'no-store' });
  if (head.etag && req.headers['if-none-match'] === etag) { res.writeHead(304, head); res.end(); return; }
  res.writeHead(200, head); res.end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const noGpu = ['chromium', 'firefox', 'webkit'].find((b) => process.argv.includes(`--${b}`));
const chrome = !noGpu || noGpu === 'chromium';
// (WebGPU's constants, for a browser built without it: Playwright's Firefox)
const constants = () => {
  globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
  globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
  globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
  globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
  globalThis.GPUColorWrite ??= { RED: 1, GREEN: 2, BLUE: 4, ALPHA: 8, ALL: 15 };
};
const stub = async (ctx) => { await ctx.addInitScript(constants); await ctx.addInitScript({ path: new URL('./lib/gpustub.js', import.meta.url).pathname }); };
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = chrome ? await playwright.chromium.launch(launchOptions({ args: ['--enable-unsafe-webgpu'], browser: noGpu ? 'chromium' : 'chrome' })) : await playwright[noGpu].launch();
let bad = 0;
const check = (name, ok, extra = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${extra}`); };
const running = (page) => page.waitForFunction(() => globalThis.__tidemote?.boot.ready, null, { polling: 200, timeout: 180000 });
const quiet = () => { localStorage.setItem('tidemote.sound', JSON.stringify({ on: false })); };

try {
  // ---- a laptop's Chrome: the manifest, the worker, offline, a new deploy, the Install row
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    if (vk) await ctx.addInitScript(retryAdapter);
    if (noGpu) await stub(ctx);
    await ctx.addInitScript(quiet);
    // a stand-in for Chrome's offer (it makes one only for a site it judges worth it, after some engagement)
    await ctx.addInitScript(() => {
      addEventListener('load', () => setTimeout(() => {
        const e = new Event('beforeinstallprompt', { cancelable: true });
        e.prompt = async () => { globalThis.__prompted = (globalThis.__prompted || 0) + 1; };
        e.userChoice = Promise.resolve({ outcome: 'accepted' });
        dispatchEvent(e);
      }, 500));
    });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(url);
    const cdp = chrome && await ctx.newCDPSession(page);
    const man = cdp && await cdp.send('Page.getAppManifest');
    if (cdp) check('Chrome reads the manifest without errors', man.url.endsWith('/manifest.webmanifest') && !man.errors.length, JSON.stringify(man.errors));
    const sw = await page.evaluate((ms) => Promise.race([navigator.serviceWorker.ready.then((r) => r.active?.scriptURL || ''), new Promise((r) => setTimeout(() => r('timeout'), ms))]), noGpu ? 180000 : 30000);
    check('the service worker activates', sw.endsWith('/sw.js'), sw);
    if (cdp) {
      const inst = await cdp.send('Page.getInstallabilityErrors');
      // (a fresh Playwright context is Chrome's incognito, where nothing installs: the one error expected)
      const why = inst.installabilityErrors.filter((e) => e.errorId !== 'in-incognito');
      check('Chrome calls it installable (but for incognito)', !why.length, JSON.stringify(why));
    }
    await running(page);

    // the Install row: shown, and the browser's dialog opened from it
    {
      await page.evaluate(() => document.getElementById('gm-open').click());
      await page.waitForSelector('#gmenu:not([hidden])', { timeout: 5000 }).catch(() => {});
      const row = await page.$('#gmenu [data-g="install"]');
      check('the menu shows Install Tidemote', !!row, row ? await row.textContent() : '');
      if (row) {
        await row.click();
        await page.waitForTimeout(500);
        check('Install opens the browser\'s dialog', await page.evaluate(() => globalThis.__prompted === 1));
        check('the row goes once the offer is used', !(await page.$('#gmenu [data-g="install"]')));
      }
    }

    // a visit: what the server was asked of the page and its version, and which deploy came
    const visit = async (go = () => page.goto(url), started = true) => {
      const was = [hits['/'], hits['/version.txt'] || 0];
      const res = await go(), body = await res.text();
      if (started) await running(page);
      await page.waitForTimeout(300);
      return { res, asked: `${hits['/'] - was[0]} page, ${(hits['/version.txt'] || 0) - was[1]} version`, deploy: body.match(/<!--deploy (\d)-->/)?.[1] ?? (/<title>portal/.test(body) ? 'portal' : '1') };
    };
    const is = (name, v, asked, n) => check(name, v.asked === asked && v.deploy === n, JSON.stringify({ asked: v.asked, deploy: v.deploy }));
    const COPY = '0 page, 1 version', BOTH = '1 page, 1 version', PAGE = '1 page, 0 version';

    // an unchanged page: its version asked for, and the copy kept opened, from the worker
    let v = await visit();
    check('the unchanged page comes from the worker', v.res.ok() && (!chrome || v.res.fromServiceWorker()));
    is('unchanged, only the version is asked for', v, COPY, '1');
    // changed shaders have the browser's cache cleared (Clear-Site-Data), the worker's copy not
    await page.evaluate(() => localStorage.setItem('tidemote.shaders', 'older'));
    is('with changed shaders, too', await visit(), COPY, '1');
    check('fresh-shaders.txt reaches the server', hits['/fresh-shaders.txt'] >= 1, JSON.stringify(hits));
    is('and the copy is still there after it', await visit(), COPY, '1');
    // (Safari does not tell the worker of a reload)
    is('a reload fetches the page', await visit(() => page.reload()), noGpu === 'webkit' ? COPY : PAGE, '1');

    // a page that does not start (here its GPU never answers): opened from the copy once, then the network's
    const stuck = await ctx.newPage();
    await stuck.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: { requestAdapter: () => new Promise(() => {}) }, configurable: true }));
    is('a copy that will not start opens once', await visit(() => stuck.goto(url), false), COPY, '1');
    for (const n of ['next', 'one after']) is(`and the ${n} is the network's page`, await visit(() => stuck.goto(url), false), PAGE, '1');
    await stuck.close();
    is('one that starts comes from the network', await visit(), PAGE, '1');
    is('and from the copy again after', await visit(), COPY, '1');

    // offline: the page kept, from the worker
    const before = hits['/'];
    // (Playwright's WebKit cannot go offline with a worker: there the server is gone instead)
    const offline = async (is) => { if (chrome) await ctx.setOffline(is); else gone = is; };
    await offline(true);
    const r = await page.reload();
    check('offline, the page opens from the worker', r && r.ok() && (!chrome || r.fromServiceWorker()), r ? `${r.status()} sw=${r.fromServiceWorker()}` : 'no response');
    await running(page);
    check('offline, the world runs', true, noGpu ? '(on a GPU that does nothing)' : '');
    await offline(false);
    if (chrome) check('offline, the server was not asked', hits['/'] === before);

    // a new deploy: the next load online has it
    deploy = said = 2;
    is('a new deploy loads at once', await visit(), BOTH, '2');
    // the version out before its page: the old page again, never taken for the new one
    said = 3;
    is('a version ahead of its page: the page there is', await visit(), BOTH, '2');
    deploy = 3;
    is('then the new page, once it is there', await visit(), BOTH, '3');
    is('and only its version after that', await visit(), COPY, '3');
    // the worker stopped, as it is by the time a visitor returns: Chrome then asks for the page itself unless told not to
    if (cdp) {
      const cold = async () => { await cdp.send('ServiceWorker.enable'); await cdp.send('ServiceWorker.stopAllWorkers'); await page.waitForTimeout(300); return visit(); };
      is('the worker stopped, only the version is asked for', await cold(), COPY, '3');
      deploy = said = 2;
      is('the worker stopped, a new deploy loads at once', await cold(), BOTH, '2');
      deploy = said = 3;
      await visit();
    }
    // a rollback
    deploy = said = 2;
    is('a rollback loads at once', await visit(), BOTH, '2');
    // no version file: the page itself, as ever
    deploy = 1; said = 0;
    is('without a version file, a new deploy still loads at once', await visit(), BOTH, '1');
    said = 1;
    // a captive portal answering everything: shown, and forgotten
    portal = true;
    is('a captive portal is shown', await visit(undefined, false), BOTH, 'portal');
    portal = false;
    // (the note that the page started was not spent on the portal)
    is('and the copy kept is still the page', await visit(), COPY, '1');
    check('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // ---- an iPhone (its user agent and touch): the row explains Share → Add to Home Screen
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: noGpu !== 'firefox', hasTouch: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1' });
    if (vk) await ctx.addInitScript(retryAdapter);
    if (noGpu) await stub(ctx);
    await ctx.addInitScript(quiet);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(url);
    await running(page);
    await page.evaluate(() => document.getElementById('gm-open').click());
    await page.waitForSelector('#gmenu:not([hidden])', { timeout: 5000 }).catch(() => {});
    const row = await page.$('#gmenu [data-g="install"]');
    check('iPhone: the menu shows Install Tidemote', !!row);
    if (row) {
      await row.tap();
      await page.waitForTimeout(300);
      const text = await page.textContent('#gm-body');
      check('iPhone: its page says Share, then Add to Home Screen', /Share/.test(text) && /Add to Home Screen/.test(text), text.slice(0, 120));
      const fit = await page.evaluate(() => { const b = document.getElementById('gm-body').getBoundingClientRect(); return b.right <= innerWidth && b.left >= 0; });
      check('iPhone: the page fits the screen', fit);
      await page.screenshot({ path: 'runs/ui/pwa-iphone-install.png' }).catch(() => {});
    }
    check('iPhone: no page errors', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(bad ? `${bad} failed` : 'all ok');
process.exit(bad ? 1 : 0);
