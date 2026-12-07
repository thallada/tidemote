// Error reports (README, Error reports): when something breaks (an uncaught error, a rejected promise, the error
// screen, the GPU device lost or a GPU error nothing caught), a report goes to Sentry with the stack (read through the
// bundle's source map, uploaded at release), the browser, the GPU and the world's settings, so it can be fixed. Only
// errors: no usage, no sessions, nothing about the viewer. On by default, off with Settings → Performance → Error
// reports or the opening screen's checkbox; off, the client never starts (or closes) and nothing is sent. A build
// without SENTRY_DSN (build.mjs) has no client at all and none of this shows.
import { createClient } from './sentry-client.js';
import { reportsOn, keepReports, scrubEvent, scrubBreadcrumb, bareUrl, failFingerprint, createLimiter, gpuContext } from './telemetry.js';
import { LOCALE } from './i18n.js';

/* global __TIDEMOTE_SENTRY__ */
// { dsn, release, environment, line, debugId } from build.mjs, or null
const CFG = typeof __TIDEMOTE_SENTRY__ === 'object' ? __TIDEMOTE_SENTRY__ : null;
/** Whether this build can report at all (and so shows the choice). */
export const canReport = !!(CFG && createClient);
const MAX_EVENTS = 25; // reports one page sends at most
const store = () => { try { return localStorage; } catch { return null; } };

let api = null, sent = 0, worldOf = null, gpu = null;
// a GPU error nothing caught repeats every frame: each message is sent once, a dozen kinds at most
const gpuOnce = createLimiter(12);

/** The viewer's choice (on unless turned off; false where the build cannot report). */
export const reporting = () => canReport && reportsOn(store());
/** Turns reports on or off, kept for later visits, and starts or closes the client now. */
export function setReporting(on) {
  keepReports(store(), on);
  if (on) startReports(); else stopReports();
}

/** Starts the client where reports are on (the page's start, and turning them on). Never in an automated browser
 *  (the headless tools, the checks): their errors are the tools'. */
export function startReports() {
  if (api || !reporting() || navigator.webdriver) return;
  const page = () => bareUrl(location.href);
  // (a page opened on localhost or from a file is a developer's: its reports go apart from the public site's)
  const local = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  try {
    api = createClient({
      dsn: CFG.dsn, release: CFG.release || undefined, environment: local ? 'development' : CFG.environment,
      beforeSend(event) {
        if (!reporting() || ++sent > MAX_EVENTS) return null;
        scrubEvent(event, { page: page(), line: CFG.line, debugId: CFG.debugId });
        event.request = { url: page(), headers: { 'User-Agent': navigator.userAgent } };
        try { if (worldOf) event.contexts = { ...event.contexts, world: worldOf() }; } catch { /* the page's own state broken: sent without it */ }
        return event;
      },
      beforeBreadcrumb: (b) => scrubBreadcrumb(b),
    });
  } catch (e) { console.warn('[tidemote] error reports did not start:', e); api = null; return; }
  api.scope.setTags({ app: globalThis.tidemoteDesktop ? 'desktop' : 'web', locale: LOCALE });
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
/** An error the page caught (it goes on, or says so itself). */
export function report(error, { tags, extra, level, fingerprint } = {}) {
  if (!api) return;
  try { api.capture(error, { tags, extra, level, fingerprint }); } catch { /* never let a report break the page */ }
}
/** The error screen (main.js fail): what failed (id: its message's id), the words shown (detail, maybe the
 *  browser's own), and the error behind it where there was one. */
export function reportFailure(id, detail, error, extra = {}) {
  if (!api) return;
  const tags = { failure: id }, more = { detail, ...extra };
  try {
    if (error instanceof Error) api.capture(error, { tags, extra: more, fingerprint: failFingerprint(id, error.message || detail) });
    else api.message(`${id}: ${String(detail).split('\n')[0]}`, { level: 'error', tags, extra: more, fingerprint: failFingerprint(id, detail) });
  } catch { /* never let a report break the page */ }
}
/** A GPU error nothing caught (the device's uncapturederror: validation, out of memory, internal), once a message. */
export function reportGpuError(error) {
  if (!api) return;
  const kind = error?.constructor?.name || 'GPUError', msg = String(error?.message ?? error);
  crumb('gpu', `${kind}: ${msg.slice(0, 200)}`);
  if (!gpuOnce(`${kind}:${msg}`)) return;
  try { api.message(`${kind}: ${msg.split('\n')[0]}`, { level: 'error', tags: { failure: 'gpu-uncaptured', 'gpu.error': kind }, extra: { message: msg }, fingerprint: failFingerprint(kind, msg) }); } catch { /* as above */ }
}
