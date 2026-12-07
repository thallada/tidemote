// Error reports' pure half for the desktop shell (README, Error reports; errors.js runs them): the viewer's choice as
// the main process keeps it, which storefront this copy came from, which process a report is about, and what a
// report may carry (no home folder, no page addresses' hash or query). Nothing here loads Electron, so the root's
// tests (test/desktop-reporting.test.js) run it under plain Node.
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

// The choice is the page's (localStorage `tidemote.reports`, src/telemetry.js), told to this process over the
// bridge (preload.cjs reports.set) and kept here as userData/reports.json, so a launch knows it before any page has
// loaded, the native crash handler included: { "on": false } off, anything else (no file, unreadable) on, as the
// page's own default is.
export const CHOICE_FILE = 'reports.json';
export function readChoice(path, read = readFileSync) {
  try { return JSON.parse(read(path, 'utf8'))?.on !== false; } catch { return true; }
}
/** Keeps the choice (written beside, then moved over, so a crash mid-write never leaves half a file); false where it
 *  could not be written (it holds for this launch only then). */
export function writeChoice(path, on, write = writeFileSync, rename = renameSync) {
  try {
    write(`${path}.tmp`, JSON.stringify({ on: !!on }));
    rename(`${path}.tmp`, path);
    return true;
  } catch { return false; }
}

// Where this copy came from, a report's `dist` (and `store` tag). One build serves every storefront
// (.github/workflows/desktop.yml), so it is told at run time: Steam sets SteamAppId/SteamGameId in a game it starts
// and installs under steamapps/; the itch.io app installs under its own itch/apps/; anything else is `direct` (a
// GitHub release or itch.io's page downloaded by hand, which look alike). The page's reports say `web`.
export function storeOf({ env = {}, exe = '' } = {}) {
  if (env.SteamAppId || env.SteamGameId || /[\\/]steamapps[\\/]/i.test(exe)) return 'steam';
  if (/[\\/]itch[\\/]apps[\\/]/i.test(exe)) return 'itch';
  return 'direct';
}

/** Whether a script or debugger drives this app (its command line or Node's flags: Playwright launches Electron
 *  with --remote-debugging-port and --inspect), where the shell never reports. */
export const drivenBy = (argv = [], execArgv = []) => [...argv, ...execArgv].some((a) => /^--(remote-debugging-(port|pipe)|inspect(-brk)?)(=|$)/.test(String(a)));

// The `process` tag: a native crash names the process that died (@sentry/electron's `event.process`: renderer,
// gpu, utility..., from the minidump's process_type or Electron's child-process-gone), and anything else this
// process sends is its own (Electron calls it the browser process; here `main`). The page's own reports say
// `renderer` (src/reports.js).
export function processOf(tags) {
  const p = String(tags?.['event.process'] ?? '').toLowerCase().replace(/[\s-]+process$/, '').trim();
  return !p || p === 'browser' || p === 'unknown' ? 'main' : p;
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A text scrubber: the home folder (either slash, any case) becomes ~, and the page's addresses lose their query
 *  and hash (a #k= or #c= payload; app://tidemote/#k=... -> app://tidemote/). */
export function scrubber(home = '') {
  const parts = String(home).split(/[\\/]+/).filter(Boolean);
  // (C:\Users\me from its drive; /home/me from its first slash)
  const drive = /^[A-Za-z]:$/.test(parts[0] ?? '');
  const homeRe = parts.length > (drive ? 1 : 0) ? new RegExp(`${drive ? '' : '[\\\\/]+'}${parts.map(escape).join('[\\\\/]+')}(?=[\\\\/]|\\b|$)`, 'gi') : null;
  return (s) => {
    let t = String(s);
    if (homeRe) t = t.replace(homeRe, '~');
    // (a payload runs to the next space: JSON tunables hold quotes)
    return t.replace(/(app:\/\/tidemote\/[^\s?#'"]*)[?#]\S*/g, '$1');
  };
}

// every string in an event (or breadcrumb), in place, to a depth (events are plain JSON)
function walk(v, fn, depth = 0) {
  if (depth > 12 || !v || typeof v !== 'object') return;
  for (const k of Object.keys(v)) {
    const x = v[k];
    if (typeof x === 'string') v[k] = fn(x);
    else if (x && typeof x === 'object') walk(x, fn, depth + 1);
  }
}

/** A main-process event made ready to send, in place: no user or server name, every string scrubbed (scrubber),
 *  tagged as the page's are (app, process, store) with the storefront as its dist. */
export function mainEvent(event, { home = '', store = 'direct', scrub = scrubber(home) } = {}) {
  delete event.user;
  delete event.server_name;
  walk(event, scrub);
  event.dist = store;
  event.tags = { ...event.tags, app: 'desktop', process: processOf(event.tags), store };
  return event;
}
/** A breadcrumb scrubbed likewise. */
export function mainBreadcrumb(b, { home = '', scrub = scrubber(home) } = {}) {
  if (b) walk(b, scrub);
  return b;
}
