// The error-report client (src/reports.js decides whether and when it runs; docs/error-reports.md): Sentry's browser
// SDK with only what errors need, no tracing, sessions or replay. build.mjs bundles it minified on its own, and a
// build without SENTRY_DSN leaves it out altogether (createClient null).
import {
  BrowserClient, defaultStackParser, makeFetchTransport, getCurrentScope, captureException, captureMessage, addBreadcrumb,
  breadcrumbsIntegration, consoleIntegration, dedupeIntegration, globalHandlersIntegration, linkedErrorsIntegration,
  captureFeedback, Scope,
} from '@sentry/browser';

// nothing about the viewer: no IP inferred (userInfo), no cookies, headers, bodies or queries
const DATA = { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, frameContextLines: 0 };

/** Starts a client with `options` (dsn, release, environment, beforeSend, beforeBreadcrumb) as the page's one;
 *  returns what reports.js uses of it. */
export function createClient(options) {
  const client = new BrowserClient({
    ...options,
    transport: makeFetchTransport,
    stackParser: defaultStackParser,
    dataCollection: DATA,
    sendClientReports: false,
    maxBreadcrumbs: 60,
    // uncaught errors and unhandled rejections (globalHandlers), an error's causes (linkedErrors), one error once
    // (dedupe); breadcrumbs of clicks, fetches and console lines
    integrations: [
      globalHandlersIntegration(), linkedErrorsIntegration(), dedupeIntegration(), consoleIntegration(),
      breadcrumbsIntegration({ dom: true, fetch: true, xhr: true, history: true, sentry: false }),
    ],
  });
  const scope = getCurrentScope();
  scope.setClient(client);
  client.init();
  return {
    scope, capture: captureException, message: captureMessage, crumb: addBreadcrumb,
    // sends what is queued (up to 2 s), then nothing more: the scope is left without a client
    close: () => { scope.setClient(undefined); return client.close(2000).catch(() => false); },
  };
}

/** Feedback the viewer wrote (the menu's Send feedback; docs/error-reports.md, Feedback), sent by a client of its own
 *  that captures nothing else and closes once it is sent, so it goes whether error reports are on or off. `from`: the
 *  error reports' scope where they run (its breadcrumbs, tags and contexts copied), else none. `params` as Sentry's
 *  captureFeedback takes them, `scope` what to set on the report ({ tags, contexts }), `attachments` files with it
 *  ({ filename, data, contentType }). Resolves to { ok, id, status } once Sentry has answered (or 15 s passed). */
export function sendFeedback(options, { params, tags = {}, contexts = {}, attachments = [], from = null }) {
  const client = new BrowserClient({ ...options, transport: makeFetchTransport, stackParser: defaultStackParser, dataCollection: DATA, sendClientReports: false, integrations: [] });
  const scope = from ? from.clone() : new Scope();
  scope.setClient(client);
  client.init();
  scope.setTags(tags);
  for (const [k, v] of Object.entries(contexts)) scope.setContext(k, v);
  return new Promise((resolve) => {
    let id = '';
    const done = (r) => { clearTimeout(t); resolve({ id, ...r }); client.close(2000).catch(() => {}); };
    const t = setTimeout(() => done({ ok: false, status: 'timeout' }), 15000);
    client.on('afterSendEvent', (event, res) => {
      if (event.type !== 'feedback') return;
      // (no status: the request itself failed, offline or blocked)
      const code = res?.statusCode;
      done({ ok: code >= 200 && code < 300, status: code ?? 'network' });
    });
    try { id = captureFeedback(params, { attachments }, scope); } catch (e) { done({ ok: false, status: String(e?.message || e) }); }
  });
}
