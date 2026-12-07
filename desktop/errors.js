// Error reports from the desktop shell itself (README, Error reports): the page reports its own errors
// (src/reports.js, @sentry/browser in the page), and this process reports what the page cannot: its own uncaught
// exceptions and rejections, and native crashes (a renderer, the GPU process or another child gone, with the
// minidump Electron's crashReporter wrote; a crash of this process is found and sent at the next launch). It is
// @sentry/electron's main-process SDK with only those integrations: nothing is injected into the page (its
// errors go once, through its own client), no sessions, tracing, screenshots or local variables, no IP.
//
// The same project, release and environment as the page: scripts/stage.mjs writes the page build's (build.mjs
// sentryConfig) beside it as page/sentry.json, null or absent when the build has none (and then nothing here runs).
// The viewer's choice is the page's, told over the bridge (preload.cjs reports.set) and kept in userData
// (reporting.js), so it holds from a launch's first moment: off, the SDK never starts and the crash handler never
// runs, so no minidump is even written. Turned off while running, every event is dropped from then on (and
// minidumps found are deleted unsent); turned on while running, the SDK starts then (crashes of processes that
// started before it are only caught from the next launch). Without @sentry/electron (a build that left it out,
// a broken install), the shell runs as before, unreporting.
import { app } from 'electron';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHOICE_FILE, readChoice, writeChoice, storeOf, drivenBy, scrubber, mainEvent, mainBreadcrumb } from './reporting.js';

const HERE = fileURLToPath(new URL('.', import.meta.url));
// (loaded synchronously, by its CommonJS build, so it starts before the app is ready and its absence is a caught error)
const require = createRequire(import.meta.url);
const MAX_EVENTS = 25; // reports one launch sends at most, as the page's

let cfg = null, on = false, sdk = null, sent = 0, store = 'direct';
const choicePath = () => join(app.getPath('userData'), CHOICE_FILE);
// an unpackaged shell (npm start) is a developer's, as the page on localhost is
const environment = () => (app.isPackaged ? cfg?.environment : 'development') || 'production'; // i18n-ignore (an environment's name)

/** Reads the build's config and the kept choice, and starts reporting where both allow (main.js, first thing). */
export function startErrors() {
  try { cfg = JSON.parse(readFileSync(join(HERE, 'page', 'sentry.json'), 'utf8')); } catch { cfg = null; }
  try { store = storeOf({ env: process.env, exe: app.getPath('exe') }); } catch { /* direct */ }
  on = readChoice(choicePath());
  if (on) begin();
}

// An app driven by a script (Playwright's launch: scripts/launch-check.mjs on CI, smoke.mjs; a debugger) never
// reports, as an automated browser's page never does: its crashes are the script's or the runner's software GPU's.
const driven = () => {
  try { if (app.commandLine.hasSwitch('remote-debugging-port') || app.commandLine.hasSwitch('remote-debugging-pipe')) return true; } catch { /* not yet */ }
  return drivenBy(process.argv, process.execArgv);
};

function begin() {
  if (sdk || !cfg?.dsn || driven()) return;
  let S;
  try { S = require('@sentry/electron/main'); } catch (e) { console.warn('[tidemote] error reports: @sentry/electron did not load:', e.message); return; } // i18n-ignore (main process)
  const scrub = scrubber(homedir());
  try {
    S.init({
      dsn: cfg.dsn, release: cfg.release || undefined, environment: environment(), dist: store,
      // the page's own IPC from the SDK's renderer half is never used (the page runs @sentry/browser): plain ipcMain
      // channels then, no custom protocol registered beside app://
      ipcMode: S.IPCMode.Classic,
      defaultIntegrations: false,
      integrations: [
        // the crash handler first (Electron's crashReporter, its minidumps sent through this client and so through
        // beforeSend), at most 5 a launch
        S.sentryMinidumpIntegration({ maxMinidumpsPerSession: 5 }),
        S.onUncaughtExceptionIntegration(), S.onUnhandledRejectionIntegration(),
        // child processes that exited abnormally or failed to launch (breadcrumbs for the rest)
        S.childProcessIntegration(),
        S.electronBreadcrumbsIntegration(), S.electronContextIntegration(), S.additionalContextIntegration(), S.gpuContextIntegration(),
        S.eventFiltersIntegration(), S.functionToStringIntegration(), S.linkedErrorsIntegration(), S.dedupeIntegration(),
        S.contextLinesIntegration(), S.nodeContextIntegration({ cloudResource: false }),
        // the app's own paths as app:///, last
        S.normalizePathsIntegration(),
      ],
      dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, stackFrameVariables: false },
      sendClientReports: false,
      maxBreadcrumbs: 60,
      initialScope: { tags: { app: 'desktop', store } }, // i18n-ignore (tags)
      beforeSend(event) {
        if (!on || ++sent > MAX_EVENTS) return null;
        return mainEvent(event, { store, scrub });
      },
      beforeBreadcrumb: (b) => mainBreadcrumb(b, { scrub }),
    });
    sdk = S;
  } catch (e) { console.warn('[tidemote] error reports did not start:', e.message); } // i18n-ignore (main process)
}

/** The page's choice (preload.cjs reports.set, as the page starts and whenever it changes): kept for the next launch
 *  and applied now. */
export function setReportsChoice(value) {
  on = !!value;
  writeChoice(choicePath(), on);
  const client = sdk?.getClient?.();
  // (an SDK started cannot be stopped; disabled, it sends nothing and deletes the minidumps it finds)
  if (client) client.getOptions().enabled = on;
  if (on) begin();
  return on;
}

/** What the page's reports share with these (preload.cjs reports.info): the storefront, the environment, and
 *  whether this process reports too. */
export const reportsInfo = () => ({ store, environment: cfg ? environment() : null, main: !!sdk });
