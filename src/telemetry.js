// Error reports' pure half (docs/error-reports.md): the viewer's choice, kept in storage of its own, and what a report
// may carry, its page addresses bare (a #c= card or #k= tunables in the hash, a query) and its stack frames moved
// from the page's inline script onto the bundle its source map was made for. src/reports.js runs the client.

// The choice outlives the page in a key of its own, never in the view's preferences (main.js PREFS_KEY), which a
// new PREFS_V drops for the defaults: a viewer who turned reports off is never turned back on by an update.
export const REPORTS_KEY = 'tidemote.reports';
// on unless turned off ('0'); storage missing or refusing counts as the default
export function reportsOn(store) {
  try { return store?.getItem(REPORTS_KEY) !== '0'; } catch { return true; }
}
export function keepReports(store, on) {
  try { store?.setItem(REPORTS_KEY, on ? '1' : '0'); } catch { /* storage unavailable: this page only */ }
}

// an address without its query or hash: https://tidemote.com/#c=... -> https://tidemote.com/
export const bareUrl = (u) => String(u ?? '').replace(/[?#].*$/s, '');
// text with any card or tunables payload cut out (an address inside an error's message)
export const scrubText = (s) => String(s).replace(/([#&?](?:c|k)=)\S+/g, '$1…');

// The bundle as Sentry knows it: frames of the page's inline script are renamed to it and their lines counted from
// the script's first (build.mjs: `line`, the page's line the bundle starts on), so its uploaded source map reads them.
export const BUNDLE_FILE = 'app:///tidemote.js';
function mapFrame(f, page, line) {
  if (!f?.filename || bareUrl(f.filename) !== page) return f;
  f.filename = f.abs_path = BUNDLE_FILE;
  if (line > 1 && f.lineno >= line) f.lineno -= line - 1;
  return f;
}

/** A breadcrumb with its addresses bare and payloads cut (fetches, navigations, console lines). */
export function scrubBreadcrumb(b) {
  if (!b) return b;
  if (b.message) b.message = scrubText(b.message);
  const d = b.data;
  if (d) for (const k of ['url', 'from', 'to']) if (typeof d[k] === 'string') d[k] = bareUrl(d[k]);
  if (d?.arguments) d.arguments = d.arguments.map((a) => (typeof a === 'string' ? scrubText(a) : a));
  return b;
}

// An error from code that is not the page's: a browser extension's own scripts, or the page's script run again by one
// in a blank frame of its own (one that lists a page's functions copies its inline scripts into about:blank and runs
// them there, where the page's elements are missing: `overlay.getContext` of null), its stack through about: or the
// extension's address. The visitor's page ran untouched; such a report says nothing of the game.
const FOREIGN = /^(about:|chrome-extension:|moz-extension:|safari-(web-)?extension:|webkit-masked-url:)/;
// The browser's "Script error." with no line: an error thrown by a script of another origin, whose message and stack
// the browser hides (Sentry TIDEMOTE-H: Safari with an extension, an in-app browser's injected script). The page's
// own script is inline, of the page's origin, so its errors always carry their message; such an event is never its.
const MASKED = /^Script error\.?$/;
/** Whether an event's error came from outside the page (an extension, a masked cross-origin script; above): such
 *  events are not sent. */
export function foreignEvent(event) {
  const values = event?.exception?.values ?? [];
  const frames = [...values, ...(event?.threads?.values ?? [])].flatMap((v) => v?.stacktrace?.frames ?? []);
  if (frames.some((f) => FOREIGN.test(String(f?.filename ?? f?.abs_path ?? '')))) return true;
  return values.length > 0 && values.every((v) => MASKED.test(String(v?.value ?? '')))
    && !frames.some((f) => f?.lineno > 0);
}

/** An event made safe to send, in place: no user, cookies or query; addresses bare; the page's frames on the bundle
 *  (page: the page's bare address; line: its script's first line; debugId: the bundle's, build.mjs). */
export function scrubEvent(event, { page, line = 1, debugId = '' } = {}) {
  delete event.user;
  if (event.request) {
    event.request.url = bareUrl(event.request.url);
    delete event.request.query_string; delete event.request.cookies; delete event.request.data;
  }
  if (event.message) event.message = scrubText(event.message);
  if (event.logentry?.message) event.logentry.message = scrubText(event.logentry.message);
  for (const ex of event.exception?.values ?? []) {
    if (ex.value) ex.value = scrubText(ex.value);
    for (const f of ex.stacktrace?.frames ?? []) mapFrame(f, page, line);
  }
  for (const t of event.threads?.values ?? []) for (const f of t.stacktrace?.frames ?? []) mapFrame(f, page, line);
  if (Array.isArray(event.breadcrumbs)) event.breadcrumbs = event.breadcrumbs.map(scrubBreadcrumb);
  if (debugId) event.debug_meta = { images: [{ type: 'sourcemap', code_file: BUNDLE_FILE, debug_id: debugId }] };
  return event;
}

// The error screen's reports group by what failed (fail's id) and the first line of why, its numbers left out
// (addresses, sizes, line numbers), so one driver's message is one issue however its numbers vary.
export const failFingerprint = (id, detail) => ['fail', String(id), String(detail ?? '').split('\n')[0].replace(/\d+/g, '0').slice(0, 120)];

/** A browser run by a program, not a visitor: navigator.webdriver (Playwright, the headless tools), or headless
 *  Chrome, whose user agent says so even where a tool hides webdriver to meet the page as a visitor does
 *  (tools/menu-check.mjs, tools/lib/inputpage.mjs) and where a crawler renders the page; its GPU is SwiftShader,
 *  whose process dies under a world's load and reports the loss and everything after it. */
export const automated = (nav = globalThis.navigator) => !!nav?.webdriver || /HeadlessChrome/.test(nav?.userAgent || '');

/** An error a report can be titled and grouped by: its own where it carries a stack (a DOMException from WebGPU,
 *  like requestDevice's OperationError, carries none, and Sentry then titles the issue by the reporting code's
 *  function), else one made here, named as the original (or `name`), its stack the path that reported it. */
export function reportable(error, name = 'Error') { // i18n-ignore
  if (error instanceof Error && /\n\s+at |@/.test(error.stack || '')) return error;
  const e = new Error(error instanceof Error ? error.message : String(error ?? ''));
  e.name = (error instanceof Error && error.name) || name;
  return e;
}

/** A gate on how much one page sends (a frame's error repeating sends it once): ok(key) is true for a key's first
 *  sighting while fewer than `max` have passed. */
export function createLimiter(max) {
  const seen = new Set();
  return (key) => {
    if (seen.has(key) || seen.size >= max) return false;
    seen.add(key);
    return true;
  };
}

/** Sentry's gpu context from a WebGPU adapter's GPUAdapterInfo (and what the page made of it). */
export function gpuContext(info = {}, extra = {}) {
  const name = info.description || [info.vendor, info.architecture, info.device].filter(Boolean).join(' ') || 'unknown';
  return { name, vendor_name: info.vendor || undefined, api_type: 'WebGPU', architecture: info.architecture || undefined, device: info.device || undefined, ...extra };
}
