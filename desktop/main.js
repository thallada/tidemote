// Tidemote's desktop shell: the built page (dist/tidemote.html, staged as page/index.html) in its own
// window. The page is served from app://tidemote/ rather than file://, so it has an origin of its own
// for localStorage (settings), kept in Electron's userData directory. Saved worlds are files there
// (worlds.js), which Steam Cloud syncs; Steam adds achievements and the Workshop, through a helper process of its own
// (steam.js starts steam-helper/, which alone loads the Steamworks SDK). The page reaches both through preload.cjs.
// Error reports from this process and native crashes (errors.js) start first, where the viewer has not turned them off.
//
// The shell's few words stay in English (each marked i18n-ignore): this main process is packaged from desktop/ alone
// (scripts/package.mjs), without ../src/i18n.js or intl-messageformat, and the page shows its own words.
import { app, BrowserWindow, ipcMain, Menu, net, protocol, shell } from 'electron';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statfsSync, writeFileSync } from 'node:fs';
import { open as openFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { APP_ID, startSteam, stopSteam, status, achieve, onDeck, keyboard } from './steam.js';
import { worlds, workshop } from './worlds.js';
import { gamescope, list as listFiles, read as readFile_ } from './files.js';
import { startErrors, setReportsChoice, reportsInfo } from './errors.js';

// (before anything else can fail, and before child processes start, so their crashes are caught)
startErrors();

const HERE = fileURLToPath(new URL('.', import.meta.url));
const PAGE_DIR = join(HERE, 'page');
const ORIGIN = 'app://tidemote';

// Chromium keeps the page's compiled WebGPU pipelines in userData/DawnWebGPUCache, so a launch after the
// first finds them (the world starts in about 0.5 s rather than 4). But once one version's set is in it,
// the large pipelines of a changed page (lifeMain, each about a third of the compile) are never stored
// beside them, and every launch after an update compiled them again. So when the page changes, its old
// shaders go before Chromium opens the cache: the first launch of each version compiles, the rest don't.
{
  const stamp = join(app.getPath('userData'), 'shader-cache-page');
  const page = createHash('sha256').update(readFileSync(join(PAGE_DIR, 'index.html'))).digest('hex');
  let was = '';
  try { was = readFileSync(stamp, 'utf8'); } catch { /* first launch */ }
  // (a cache another instance holds open cannot go, EPERM on Windows: the stamp stays and the next launch tries again)
  if (was !== page) {
    try {
      rmSync(join(app.getPath('userData'), 'DawnWebGPUCache'), { recursive: true, force: true });
      mkdirSync(app.getPath('userData'), { recursive: true });
      writeFileSync(stamp, page);
    } catch (e) { console.warn('[tidemote] shader cache:', e.message); }
  }
}

// The page is local and never loads remote content, so WebGPU can skip Chrome's GPU blocklist. On
// Linux, Chrome has not turned WebGPU on by default for every GPU; Vulkan is the backend it runs on
// there (as tools/perf/bench.mjs --linux and the headless gate use).
app.commandLine.appendSwitch('enable-unsafe-webgpu');
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-features', 'Vulkan'); // i18n-ignore (a Chromium feature)
  app.commandLine.appendSwitch('ignore-gpu-blocklist');
  // (a Steam Deck in Game Mode: gamescope passes the touchscreen through as touch when the game asks Steam for it,
  // Steamworks → Steam Deck Touchscreen → Touch API Pass-through, docs/controller.md; Chromium on its X11 does not take
  // that virtual device for a touchscreen, so touch events are turned on here)
  if (process.env.XDG_CURRENT_DESKTOP === 'gamescope') app.commandLine.appendSwitch('touch-events', 'enabled');
}

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

const serve = (req) => {
  const { pathname } = new URL(req.url);
  const file = join(PAGE_DIR, pathname === '/' ? 'index.html' : decodeURIComponent(pathname));
  if (!file.startsWith(PAGE_DIR)) return new Response('not found', { status: 404 }); // i18n-ignore (an HTTP body)
  return net.fetch(pathToFileURL(file).toString());
};

// The window opens full screen unless the player last left it windowed (userData/window.json, written as it
// changes). `--windowed` opens a window whatever was kept, for the scripts that drive the app (smoke, launch-check).
const WINDOWED = process.argv.includes('--windowed');
const winState = () => join(app.getPath('userData'), 'window.json');
const keptFull = () => {
  if (WINDOWED) return false;
  try { return JSON.parse(readFileSync(winState(), 'utf8')).full !== false; } catch { return true; }
};
const keepFull = (full) => {
  if (!WINDOWED) try { writeFileSync(winState(), JSON.stringify({ full })); } catch { /* unkept: opens as before */ }
};

const open = () => {
  const full = keptFull();
  const win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 640, minHeight: 400, fullscreen: full,
    show: false, backgroundColor: '#06090a', title: 'Tidemote', // i18n-ignore (the product's name; the page's title follows)
    // the taskbar's and title bar's on Windows and Linux (macOS's dock takes the bundle's .icns)
    icon: join(HERE, 'icon', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, preload: join(HERE, 'preload.cjs') },
  });
  // Some Linux window managers drop a full screen asked for before the window is shown; ask again once it is.
  win.once('ready-to-show', () => { win.show(); if (full && !win.isFullScreen()) win.setFullScreen(true); });
  // Links leave for the system browser; the window itself never navigates away from the page.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith(ORIGIN)) return;
    e.preventDefault();
    if (/^https?:/.test(url)) shell.openExternal(url);
  });
  // Full screen is the window's alone (F11 here, the page's button and F key through tidemoteDesktop.fullscreen,
  // never requestFullscreen, which F11 would bypass); the page hears each change to show it.
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  for (const [ev, on] of [['enter-full-screen', true], ['leave-full-screen', false]]) win.on(ev, () => { win.webContents.send('fullscreen', on); keepFull(on); });
  // Closing the window (its ✕, Alt+F4) lets the page keep the world first (its last session, src/main.js, the game
  // menu), which then asks to quit; a page that never said it listens, or gone, closes at once, and one that takes
  // longer than CLOSE_WAIT_MS, or a second close, is closed anyway.
  let closing = false;
  win.on('close', (e) => {
    if (quitting || closing || !listening.has(win.webContents)) return;
    e.preventDefault();
    closing = true;
    win.webContents.send('closing');
    setTimeout(() => { quitting = true; app.quit(); }, CLOSE_WAIT_MS);
  });
  win.webContents.on('render-process-gone', () => listening.delete(win.webContents));
  // Arguments after `--` pass DEFAULT_K overrides as the page's #k= hash: `electron . -- --k '{...}'`.
  const k = process.argv.indexOf('--k');
  win.loadURL(`${ORIGIN}/${k > 0 ? `#k=${encodeURIComponent(process.argv[k + 1])}` : ''}`);
};

// The pages that keep their world as their window closes (preload.cjs onClosing), and the app quitting (nothing waits then)
const listening = new WeakSet();
let quitting = false;
// (TIDEMOTE_CLOSE_WAIT_MS: longer for the launch check on CI's software GPU, where keeping a world takes about 40 s)
const CLOSE_WAIT_MS = +process.env.TIDEMOTE_CLOSE_WAIT_MS || 30000;
ipcMain.on('closing:listen', (e) => { if (e.senderFrame?.url.startsWith(ORIGIN)) listening.add(e.sender); });

// Only the page itself may call the shell.
const fromPage = (e) => { if (!e.senderFrame?.url.startsWith(ORIGIN)) throw new Error('not the page'); };
const handle = (ch, fn) => ipcMain.handle(ch, (e, ...a) => { fromPage(e); return fn(...a); });
// the page's window's full screen, toggled and read
const handleWin = (ch, fn) => ipcMain.handle(ch, (e) => { fromPage(e); const w = BrowserWindow.fromWebContents(e.sender); return w ? fn(w) : false; });
handleWin('fullscreen:toggle', (w) => { w.setFullScreen(!w.isFullScreen()); }); // the change arrives as 'fullscreen'
handleWin('fullscreen:get', (w) => w.isFullScreen());
// the window as shown, as a JPEG (the page's Send feedback; it hides its menu first)
handleWin('window:capture', async (w) => (await w.webContents.capturePage()).toJPEG(85));
// Whether the screen is the window's whatever it asks: under gamescope (a Steam Deck's Game Mode, Steam's gamescope
// session anywhere, or a game run nested in gamescope), which fills its output with the game's window, full screen or
// not, so the page hides its full-screen button. Only gamescope sets these; an ordinary desktop never does.
handle('fullscreen:forced', gamescope);
// Saved-world files listed by the page itself where the system's file chooser cannot be used (files.js): own() says
// where that is (gamescope), list() what there is, read(path) one of them
handle('files:own', gamescope);
handle('files:list', listFiles);
handle('files:read', readFile_);
handle('app:quit', () => { quitting = true; app.quit(); });
// error reports (errors.js): the page's choice, kept for the next launch and applied now; what its reports share
handle('reports:set', setReportsChoice);
handle('reports:info', reportsInfo);
handle('worlds:list', worlds.list);
handle('worlds:put', worlds.put);
handle('worlds:get', worlds.get);
handle('worlds:remove', worlds.remove);
handle('steam:status', status);
handle('steam:achieve', achieve);
handle('steam:deck', onDeck);
handle('steam:keyboard', keyboard);
handle('workshop:share', workshop.share);
handle('workshop:browse', workshop.browse);
handle('workshop:open', workshop.open);

// Films (src/film.js): written as they are made into Videos/Tidemote, as NAME.part until closed (a film
// cut off by a crash stays there, playable, as .part).
const films = new Map();
let filmN = 0;
handle('film:open', async (name) => {
  const dir = join(app.getPath('videos'), 'Tidemote'); // i18n-ignore (a folder's name)
  mkdirSync(dir, { recursive: true });
  const stem = basename(String(name)).replace(/[^\w.\- ]+/g, '_');
  let path = join(dir, stem);
  for (let k = 2; existsSync(path); k++) path = join(dir, stem.replace(/(\.\w+)?$/, ` (${k})$1`));
  const fh = await openFile(`${path}.part`, 'w');
  const id = ++filmN;
  films.set(id, { fh, path });
  let free = null;
  try { const s = statfsSync(dir); free = s.bavail * s.bsize; } catch { /* unknown */ }
  return { id, free };
});
const film = (id) => { const f = films.get(id); if (!f) throw new Error('no such film'); return f; };
handle('film:write', async (id, bytes) => { await film(id).fh.write(bytes); });
handle('film:patch', async (id, at, bytes) => { await film(id).fh.write(bytes, 0, bytes.length, at); });
handle('film:close', async (id) => {
  const f = film(id);
  await f.fh.close();
  renameSync(`${f.path}.part`, f.path);
  films.delete(id);
  return f.path;
});
handle('film:abort', async (id) => { const f = films.get(id); if (!f) return; films.delete(id); await f.fh.close(); rmSync(`${f.path}.part`, { force: true }); });

// Steam starts in its helper while Electron gets ready; the page's first calls wait for it (steam.js). Only a build
// that may have to relaunch through Steam (an app id of its own, not a TIDEMOTE_STEAM_APPID trial) waits for the
// answer before opening its window.
const steamStarted = startSteam();
app.on('will-quit', stopSteam);

app.whenReady().then(async () => {
  if (APP_ID && !process.env.TIDEMOTE_STEAM_APPID && await steamStarted === 'restart') { app.exit(0); return; }
  protocol.handle('app', serve);
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
  open();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) open(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
