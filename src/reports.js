// Error reports (docs/error-reports.md): when something breaks (an uncaught error, a rejected promise, the error
// screen, the GPU device lost or a GPU error nothing caught), a report goes to Sentry with the stack (read through the
// bundle's source map, uploaded at release), the browser, the GPU and the world's settings, so it can be fixed. Only
// errors: no usage, no sessions, nothing about the viewer. On by default, off with Settings → Performance → Error
// reports or the opening screen's checkbox; off, the client never starts (or closes) and nothing is sent. A build
// without SENTRY_DSN (build.mjs) has no client at all and none of this shows. In the desktop app the choice is also
// told to its main process (desktop/errors.js), which reports its own errors and native crashes (a renderer or GPU
// process gone) by it from its next launch's first moment, and which says what both share (the storefront).
import { createClient, sendFeedback as sendFeedbackNow } from './sentry-client.js';
import { reportsOn, keepReports, scrubEvent, scrubBreadcrumb, bareUrl, failFingerprint, createLimiter, gpuContext, automated, reportable, foreignEvent } from './telemetry.js';
import { LOCALE } from './i18n.js';

/* global __TIDEMOTE_SENTRY__ */
// { dsn, release, environment, line, debugId } from build.mjs, or null
const CFG = typeof __TIDEMOTE_SENTRY__ === 'object' ? __TIDEMOTE_SENTRY__ : null;
/** Whether this build can report at all (and so shows the choice). */
export const canReport = !!(CFG && createClient);
const MAX_EVENTS = 25; // reports one page sends at most
const store = () => { try { return localStorage; } catch { return null; } };
// the desktop shell's side (desktop/preload.cjs reports; absent on the web and in older shells)
const desk = globalThis.tidemoteDesktop || null;
const shellCall = (fn, ...a) => { try { return Promise.resolve(desk?.reports?.[fn]?.(...a)).catch(() => null); } catch { return Promise.resolve(null); } };

let api = null, sent = 0, worldOf = null, gpu = null, told = false;
// the GPU device lost: whatever fails after it (a calibration's allocation, the next request) follows from it, and
// the loss itself was reported
let deviceGone = false;
// what the desktop shell says of this copy ({ store: steam|itch|direct, environment }), once asked
let shell = null;
// a GPU error nothing caught repeats every frame: each message is sent once, a dozen kinds at most
const gpuOnce = createLimiter(12);

/** The viewer's choice (on unless turned off; false where the build cannot report). */
export const reporting = () => canReport && reportsOn(store());
/** Turns reports on or off, kept for later visits, and starts or closes the client now. */
export function setReporting(on) {
  keepReports(store(), on);
  shellCall('set', !!on);
  if (on) startReports(); else stopReports();
}

/** Starts the client where reports are on (the page's start, and turning them on). Never in an automated browser
 *  (the headless tools, the checks): their errors are the tools'. */
export function startReports() {
  // (the shell hears the kept choice as the page starts, so its file follows a choice made before it kept one)
  if (!told) { told = true; shellCall('set', reportsOn(store())); }
  if (api || !reporting() || automated()) return;
  const page = () => bareUrl(location.href);
  // (a page opened on localhost or from a file is a developer's: its reports go apart from the public site's)
  const local = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  try {
    api = createClient({
      dsn: CFG.dsn, release: CFG.release || undefined, environment: local ? 'development' : CFG.environment,
      beforeSend(event) {
        // (an extension's error, or the page's script it ran again in a frame of its own: not the game's)
        if (foreignEvent(event)) return null;
        if (!reporting() || (deviceGone && event.tags?.failure !== 'err.device-lost') || ++sent > MAX_EVENTS) return null;
        scrubEvent(event, { page: page(), line: CFG.line, debugId: CFG.debugId });
        // where this copy came from, as the desktop shell's own reports say it: `web`, or the shell's storefront
        const dist = desk ? shell?.store : 'web';
        if (dist) { event.dist = dist; event.tags = { ...event.tags, store: dist }; }
        if (shell?.environment) event.environment = shell.environment;
        event.request = { url: page(), headers: { 'User-Agent': navigator.userAgent } };
        try { if (worldOf) event.contexts = { ...event.contexts, world: worldOf() }; } catch { /* the page's own state broken: sent without it */ }
        return event;
      },
      beforeBreadcrumb: (b) => scrubBreadcrumb(b),
    });
  } catch (e) { console.warn('[tidemote] error reports did not start:', e); api = null; return; }
  api.scope.setTags({ app: desk ? 'desktop' : 'web', locale: LOCALE, ...(desk ? { process: 'renderer' } : {}) });
  if (desk && !shell) shellCall('info').then((i) => { if (i) shell = i; });
  if (gpu) describeGpuNow();
}
function stopReports() {
  const a = api;
  api = null;
  a?.close();
}

function describeGpuNow() {
  api.scope.setContext('gpu', gpu);
  api.scope.setTags({ 'gpu.vendor': gpu.vendor_name || 'unknown', 'gpu.architecture': gpu.architecture || 'unknown' });
}
/** The GPU the world runs on (boot: the adapter's GPUAdapterInfo, and what was asked of it). */
export function describeGpu(info, extra) {
  gpu = gpuContext(info, extra);
  if (api) describeGpuNow();
}
/** What each report says of the world (main.js run: particles, speed, settings), asked as a report is made. */
export function describeWorld(fn) { worldOf = fn; }

/** A step in the page's life, kept as a breadcrumb for the next report. */
export function crumb(category, message, data) {
  api?.crumb({ category, message, data, level: 'info' });
}
/** The error screen (main.js fail): what failed (id: its message's id), the words shown (detail, maybe the
 *  browser's own), and the error behind it where there was one. Returns the report's event id (null: none sent). */
export function reportFailure(id, detail, error, extra = {}) {
  if (!api || deviceGone) return null;
  if (id === 'err.device-lost') deviceGone = true;
  const tags = { failure: id }, more = { detail, ...extra };
  try {
    // (a failure without an error is captured as one named by its id, so the issue reads `err.device-lost: ...`)
    const e = error instanceof Error ? reportable(error) : reportable(String(detail).split('\n')[0], id);
    // (its event's id: feedback on the failure names it, so Sentry shows them together)
    return api.capture(e, { level: 'error', tags, extra: more, fingerprint: failFingerprint(id, error instanceof Error ? (error.message || detail) : detail) });
  } catch { /* never let a report break the page */ }
  return null;
}
/** A GPU error nothing caught (the device's uncapturederror: validation, out of memory, internal), once a message. */
export function reportGpuError(error) {
  if (!api) return;
  const kind = error?.constructor?.name || 'GPUError', msg = String(error?.message ?? error);
  crumb('gpu', `${kind}: ${msg.slice(0, 200)}`);
  if (deviceGone || !gpuOnce(`${kind}:${msg}`)) return;
  try { api.capture(reportable(msg.split('\n')[0], kind), { level: 'error', tags: { failure: 'gpu-uncaptured', 'gpu.error': kind }, extra: { message: msg }, fingerprint: failFingerprint(kind, msg) }); } catch { /* as above */ }
}

// Feedback (the menu's Send feedback; docs/error-reports.md, Feedback): what the viewer wrote, sent when they press
// Send, whether error reports are on or off, with what the error reports would say of the page (the GPU, the world,
// their breadcrumbs where they run) and any files given (a performance profile). A few a page at most.
const MAX_FEEDBACK = 5;
let fed = 0;
/** Whether this build can send feedback (and so shows the menu's row). */
export const canFeedback = !!(CFG && sendFeedbackNow);
/** Sends feedback: kind (bug, performance, idea, other; crash from the error screen), message, email (optional, for a reply), files
 *  ([{ filename, data, contentType }]), more (contexts to add: { name: {...} }), eventId (an error report's, to link
 *  them). Resolves to { ok, id, status }.
 *  In an automated browser nothing is sent: the report is kept as globalThis.__tidemoteFeedback for a check to read. */
export async function sendFeedback({ kind, message, email = '', files = [], more = {}, eventId = null }) {
  if (!canFeedback) return { ok: false, status: 'unavailable' };
  if (fed >= MAX_FEEDBACK) return { ok: false, status: 'limit' };
  const page = bareUrl(location.href);
  const local = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (desk && !shell) shell = await shellCall('info');
  const dist = desk ? shell?.store : 'web';
  let world = null;
  try { world = worldOf?.() ?? null; } catch { /* the page's own state broken: sent without it */ }
  const contexts = {
    ...(gpu ? { gpu } : {}), ...(world ? { world } : {}), ...more,
    app: { app: desk ? 'desktop' : 'web', store: dist || undefined, release: CFG.release || undefined, locale: LOCALE, page },
  };
  const tags = { 'feedback.kind': kind, app: desk ? 'desktop' : 'web', locale: LOCALE, reports: reporting() ? 'on' : 'off',
    ...(dist ? { store: dist } : {}), ...(gpu ? { 'gpu.vendor': gpu.vendor_name || 'unknown', 'gpu.architecture': gpu.architecture || 'unknown' } : {}) };
  // (Sentry's feedback list shows the message alone: its kind leads it)
  // (feedback on a failure names its error report's event: Sentry links the two)
  const params = { message: `[${kind}] ${message}`, email: email || undefined, url: page, source: kind === 'crash' ? 'error-screen' : 'menu', associatedEventId: eventId || undefined };
  const attachments = files.map((f) => ({ filename: f.filename, data: f.data, contentType: f.contentType || 'application/json' }));
  if (automated()) {
    globalThis.__tidemoteFeedback = { params, tags, contexts, attachments: attachments.map((a) => ({ filename: a.filename, bytes: a.data.length })) };
    fed++;
    return { ok: true, id: 'automated', status: 'automated' };
  }
  const r = await sendFeedbackNow({
    dsn: CFG.dsn, release: CFG.release || undefined, environment: shell?.environment || (local ? 'development' : CFG.environment), dist: dist || undefined,
  }, { params, tags, contexts, attachments, from: api?.scope || null });
  if (r.ok) fed++;
  return r;
}
