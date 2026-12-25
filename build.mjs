import { build } from 'esbuild';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { catalogFor, SOURCE } from './tools/i18n/locale.mjs';
import { scanHtml, bakeHtml } from './tools/i18n/html.mjs';
import { mark } from './src/i18n.js';

const root = fileURLToPath(new URL('.', import.meta.url));

// Error reports (src/reports.js; docs/error-reports.md) as the environment sets them: SENTRY_DSN the project they go
// to (unset or empty: Tidemote's own, SENTRY_DSN_DEFAULT; `off`: none, the page has no client at all), SENTRY_RELEASE
// names the release (else tidemote@VERSION+COMMIT, VERSION the desktop app's), SENTRY_ENVIRONMENT its environment
// (else production, or preview on a Cloudflare preview branch). A browser's DSN is public by design: it only lets
// events in, and the viewer's choice still gates every one.
export const SENTRY_DSN_DEFAULT = 'https://b2c0c9e348f9cb5938f859c2a07d4709@o1382253.ingest.us.sentry.io/4512558308130816';
export const SENTRY_ORG_DEFAULT = 'hallada', SENTRY_PROJECT_DEFAULT = 'tidemote';
export function sentryConfig(env = process.env) {
  const dsn = (env.SENTRY_DSN || '').trim() || SENTRY_DSN_DEFAULT;
  if (/^(off|none|0|false)$/i.test(dsn)) return null;
  let commit = '';
  try { commit = execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { commit = (env.WORKERS_CI_COMMIT_SHA || env.GITHUB_SHA || '').slice(0, 12); }
  const version = JSON.parse(readFileSync(new URL('desktop/package.json', import.meta.url), 'utf8')).version;
  const branch = env.WORKERS_CI_BRANCH;
  return {
    dsn,
    release: env.SENTRY_RELEASE || `tidemote@${version}${commit ? `+${commit}` : ''}`,
    environment: env.SENTRY_ENVIRONMENT || (branch && branch !== 'main' ? 'preview' : 'production'),
  };
}
// the bundle's debug id while it is built, then its own (the same length, so the source map still lines up)
const DEBUG_ID_STANDIN = '00000000-0000-0000-0000-000000000000';
const debugIdOf = (text) => {
  const h = createHash('sha256').update(text).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

/** What the page has the browser compile, as a hash (tools/shaderhash.mjs): when it changes, the page clears Chrome's
 *  shader cache once (freshShaders in src/main.js). Where that cannot tell, the hash of the whole source, which changes
 *  with every edit: a clear too many costs one slow start, a clear missed makes every start slow. */
export function shadersHash(src = fileURLToPath(new URL('src/', import.meta.url))) {
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('tools/shaderhash.mjs', import.meta.url)), src], { encoding: 'utf8', timeout: 60000 });
  if (run.status === 0 && /^[0-9a-f]{16}$/.test(run.stdout)) return run.stdout;
  console.warn(`[build] what the shaders compile to is not known, so this build clears Chrome's shader cache whatever changed (tools/shaderhash.mjs): ${run.stderr?.match(/^\w*Error: .*/m)?.[0] || run.error?.message || run.stderr}`);
  const all = createHash('sha256');
  for (const f of readdirSync(src, { recursive: true }).filter((x) => /\.m?js$/.test(x)).sort()) all.update(readFileSync(join(src, f)));
  return all.digest('hex').slice(0, 16);
}

/** The page and, with `sentry` (sentryConfig()), its bundle's source map: { html, js, map, debugId }, js and map
 *  null without. The error-report client (src/sentry-client.js) is bundled minified on its own, its source map
 *  carried into the page's, and left out without `sentry`. */
export async function buildPageWithMap({ locale = SOURCE, marked = false, sentry = null } = {}) {
  const { catalog } = catalogFor(locale);
  // The soundtrack's AudioWorklet runs in its own global scope: bundle it on its own and
  // inline it as a string, loaded at runtime from a Blob URL (works from file:// too).
  const worklet = await build({
    absWorkingDir: root,
    entryPoints: ['src/audio/worklet.js'],
    bundle: true,
    write: false,
    minify: false,
    target: 'es2022',
    format: 'esm',
    charset: 'utf8',
  });
  // The intro's loading reticle runs on an OffscreenCanvas in a dedicated Worker, bundled
  // and inlined as a Blob URL the same way so main-thread startup work never stalls it.
  const loaderWorker = await build({
    absWorkingDir: root,
    entryPoints: ['src/loader-worker.js'],
    bundle: true,
    write: false,
    minify: false,
    target: 'es2022',
    format: 'iife',
    charset: 'utf8',
  });
  // A save is written in a worker too (src/save-worker.js), its code without the page's words (src/i18n.js and the
  // library that formats them), which it never says.
  const saveWorker = await build({
    absWorkingDir: root,
    entryPoints: ['src/save-worker.js'],
    bundle: true,
    write: false,
    minify: false,
    target: 'es2022',
    format: 'iife',
    charset: 'utf8',
    plugins: [{
      name: 'no-words',
      setup(b) { b.onLoad({ filter: /[\\/]src[\\/]i18n\.js$/ }, () => ({ contents: 'export const tr = (id, text) => text;\n', loader: 'js' })); },
    }],
  });
  let template = await readFile(new URL('src/page.html', import.meta.url), 'utf8');
  // the page's own words in the locale (the source's are already there, unless marked)
  if (locale !== SOURCE || marked) {
    const items = scanHtml(template);
    template = bakeHtml(template, items, (id) => catalog[id], marked ? mark : undefined)
      .replace('<html lang="en">', `<html lang="${locale}">`);
  }
  const style = await readFile(new URL('src/page.css', import.meta.url), 'utf8');
  const page = template.replace('/*__STYLE__*/', () => style);
  // the page's line the bundle starts on (its placeholder begins a line): a report's frames are counted from it
  const line = page.slice(0, page.indexOf('/*__SCRIPT__*/')).split('\n').length;
  // (the client minified into a file of its own, whose inline source map the page's bundle carries into its own: esbuild
  // reads one from a file on disk, not from a plugin's contents)
  const reportsPlugin = {
    name: 'reports',
    setup(b) {
      // (keepNames: the SDK drops its own captureException/captureMessage frame from a report's stack by name, and a
      // minified name left it on top, titling the issue `Object.Ye [as message]`)
      b.onResolve({ filter: /\/sentry-client\.js$/ }, async () => {
        if (!sentry) return { path: 'off', namespace: 'sentry-client' };
        const file = fileURLToPath(new URL('node_modules/.cache/tidemote/sentry-client.min.js', import.meta.url));
        await build({ absWorkingDir: root, entryPoints: ['./src/sentry-client.js'], outfile: file, bundle: true, minify: true, keepNames: true, sourcemap: 'inline', target: 'es2022', format: 'esm', charset: 'utf8', legalComments: 'none', define: { __SENTRY_DEBUG__: 'false', __SENTRY_TRACING__: 'false' } });
        return { path: file };
      });
      b.onLoad({ filter: /.*/, namespace: 'sentry-client' }, () => ({ contents: 'export const createClient = null, sendFeedback = null;\n', loader: 'js' }));
    },
  };
  const cfg = sentry && { ...sentry, line, debugId: DEBUG_ID_STANDIN };
  const result = await build({
    absWorkingDir: root,
    entryPoints: ['src/main.js'],
    bundle: true,
    write: false,
    minify: false,
    target: 'es2022',
    format: 'iife',
    charset: 'utf8',
    plugins: [reportsPlugin],
    // (the map only where reports are on; outfile names it, nothing is written)
    ...(sentry ? { sourcemap: 'external', outfile: 'dist/sentry/tidemote.js' } : {}),
    define: { __TIDEMOTE_MESSAGES__: JSON.stringify(catalog), __TIDEMOTE_LOCALE__: JSON.stringify(locale), __TIDEMOTE_I18N_MARK__: String(!!marked), __TIDEMOTE_WORKLET__: JSON.stringify(worklet.outputFiles[0].text), __TIDEMOTE_LOADER_WORKER__: JSON.stringify(loaderWorker.outputFiles[0].text), __TIDEMOTE_SAVE_WORKER__: JSON.stringify(saveWorker.outputFiles[0].text), __TIDEMOTE_SHADERS__: JSON.stringify(shadersHash()), __TIDEMOTE_SENTRY__: JSON.stringify(cfg || null) },
  });
  let js = result.outputFiles.find((f) => !f.path.endsWith('.map')).text, map = null, debugId = '';
  if (sentry) {
    debugId = debugIdOf(js);
    js = js.replaceAll(DEBUG_ID_STANDIN, debugId);
    const m = JSON.parse(result.outputFiles.find((f) => f.path.endsWith('.map')).text);
    // (sources named from the repository's root, not from dist/sentry/)
    m.sources = m.sources.map((s) => s.replace(/^(\.\.\/)+/, ''));
    m.debug_id = m.debugId = debugId;
    map = JSON.stringify(m);
  }
  const html = page.replace('/*__SCRIPT__*/', () => js);
  return { html, js, map, debugId };
}

/** The page as one HTML file (a string): src bundled, its worklet and styles inlined; in `locale`'s words
 *  (locales/L.json; en-XA the pseudo-locale), each message marked with its id when `marked` (the text
 *  editor's page, tools/i18n/textlab.mjs). docs/i18n.md */
export async function buildPage(opts) { return (await buildPageWithMap(opts)).html; }

/** The page as tidemote.com serves it: { html, version }. The version is a hash of the page as built (to its </html>),
 *  and `html` the page with it in a meta tag: site/version.txt says it alone, and the service worker (site/sw.js) asks
 *  for that instead of the whole page. The page carries its own, and the worker hashes what it received the same way, so
 *  a copy kept is never taken for a version it is not. */
export function sitePage(page) {
  if (!page.trimEnd().endsWith('</html>')) throw new Error('the page does not end with </html>, where its version\'s hash does');
  const version = createHash('sha256').update(page.trimEnd()).digest('hex').slice(0, 16);
  const html = page.replace('<meta charset="utf-8">', (m) => `${m}\n<meta name="tidemote-version" content="${version}">`);
  if (html === page) throw new Error('no <meta charset="utf-8"> to put the page\'s version after');
  return { html, version };
}

/** The release as Sentry is told it (sentry CLI 4 commands, each { what, args }): created in the project, its commits
 *  associated (--auto: through the organization's GitHub integration, which gives issues their suspect commits;
 *  without one the CLI falls back to the local history), the bundle and its source map uploaded (matched by debug id,
 *  so the events' `dist` never matters to it), finalized, and, with `deploy`, a deploy of it to its environment. */
export function releaseSteps({ dir, release, environment, org = SENTRY_ORG_DEFAULT, project = SENTRY_PROJECT_DEFAULT, deploy = false }) {
  const ref = `${org}/${release}`;
  return [
    { what: 'create the release', args: ['release', 'create', ref, '--project', project] },
    { what: 'associate its commits', args: ['release', 'set-commits', ref, '--auto'] },
    { what: 'upload the source map', args: ['sourcemap', 'upload', dir, '--release', release, '--no-rewrite'] },
    { what: 'finalize the release', args: ['release', 'finalize', ref] },
    ...(deploy && environment ? [{ what: `record a deploy to ${environment}`, args: ['release', 'deploy', ref, environment] }] : []),
  ];
}

// The release sent to Sentry (releaseSteps) where SENTRY_AUTH_TOKEN is set or `--upload` asks (the sentry CLI's own
// login then; else nothing): Sentry reads a report's frames through the map, and names the commits that may have
// caused an issue. SENTRY_ORG and SENTRY_PROJECT name the project (else Tidemote's). A deploy is recorded on CI only
// (CI, set by GitHub Actions; WORKERS_CI, by Cloudflare's Workers Builds), where the build is the one that ships. Each step that fails is said, and the rest go on, and so does the build: Sentry never stops one.
function sendRelease(dir, sentry, asked = false, env = process.env) {
  if (!env.SENTRY_AUTH_TOKEN && !asked) return;
  const cli = fileURLToPath(new URL('node_modules/@sentry/cli/dist/bin.cjs', import.meta.url));
  const where = { SENTRY_ORG: env.SENTRY_ORG || SENTRY_ORG_DEFAULT, SENTRY_PROJECT: env.SENTRY_PROJECT || SENTRY_PROJECT_DEFAULT };
  const steps = releaseSteps({ dir, release: sentry.release, environment: sentry.environment, org: where.SENTRY_ORG, project: where.SENTRY_PROJECT, deploy: !!(env.CI || env.WORKERS_CI) });
  let failed = 0;
  for (const { what, args } of steps) {
    try { execFileSync(process.execPath, [cli, ...args], { cwd: root, stdio: 'inherit', env: { ...env, ...where }, timeout: 600000 }); }
    catch (e) { failed++; console.warn(`[build] Sentry: could not ${what}: ${e.message.split('\n')[0]}`); }
  }
  console.log(`Sentry: ${sentry.release} sent${failed ? `, ${failed} of ${steps.length} steps failed (above)` : ''}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // --locale L builds the page in locales/L.json's words to dist/tidemote.L.html; --mark marks every message; --upload
  // sends the release and its source map to Sentry with the sentry CLI's own login
  // (sendRelease); --site also writes tidemote.com's page and its version into site/ (sitePage)
  const { values: opt } = parseArgs({ options: { locale: { type: 'string', default: process.env.TIDEMOTE_LOCALE || SOURCE }, mark: { type: 'boolean' }, out: { type: 'string' }, upload: { type: 'boolean' }, site: { type: 'boolean' } } });
  const sentry = sentryConfig();
  const { html, js, map } = await buildPageWithMap({ locale: opt.locale, marked: !!opt.mark, sentry });
  await mkdir(new URL('dist/', import.meta.url), { recursive: true });
  const out = opt.out || (opt.locale === SOURCE && !opt.mark ? 'dist/tidemote.html' : `dist/tidemote.${opt.mark ? 'marked.' : ''}${opt.locale}.html`);
  await writeFile(new URL(out, import.meta.url), html);
  console.log(`wrote ${out} (${Buffer.byteLength(html).toLocaleString('en-US')} bytes)`);
  if (opt.site) {
    const s = sitePage(html);
    await writeFile(new URL('site/index.html', import.meta.url), s.html);
    await writeFile(new URL('site/version.txt', import.meta.url), s.version);
    console.log(`wrote site/index.html and site/version.txt (${s.version})`);
  }
  // The map stays beside the build, never in the page or site/ (it holds the whole source): dist/sentry/, the bundle
  // as the page holds it, its debug id at the end as Sentry reads it, and its map.
  const dir = fileURLToPath(new URL('dist/sentry/', import.meta.url));
  await rm(dir, { recursive: true, force: true });
  if (sentry) {
    await mkdir(dir, { recursive: true });
    await writeFile(`${dir}tidemote.js`, `${js}\n//# debugId=${JSON.parse(map).debug_id}\n`);
    await writeFile(`${dir}tidemote.js.map`, map);
    console.log(`error reports on: ${sentry.release} (${sentry.environment}), source map in dist/sentry/`);
    sendRelease(dir, sentry, !!opt.upload);
  }
}
