// The error-report client (src/reports.js decides whether and when it runs; README, Error reports): Sentry's browser
// SDK with only what errors need, no tracing, sessions or replay. build.mjs bundles it minified on its own, and a
// build without SENTRY_DSN leaves it out altogether (createClient null).
import {
  BrowserClient, defaultStackParser, makeFetchTransport, getCurrentScope, captureException, captureMessage, addBreadcrumb,
  breadcrumbsIntegration, consoleIntegration, dedupeIntegration, globalHandlersIntegration, linkedErrorsIntegration,
} from '@sentry/browser';

/** Starts a client with `options` (dsn, release, environment, beforeSend, beforeBreadcrumb) as the page's one;
 *  returns what reports.js uses of it. */
export function createClient(options) {
  const client = new BrowserClient({
    ...options,
    transport: makeFetchTransport,
    stackParser: defaultStackParser,
    // nothing about the viewer: no IP inferred (userInfo), no cookies, headers, bodies or queries
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, frameContextLines: 0 },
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
