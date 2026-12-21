import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REPORTS_KEY, reportsOn, keepReports, bareUrl, scrubText, scrubBreadcrumb, scrubEvent, failFingerprint, createLimiter, gpuContext, BUNDLE_FILE, automated, reportable, foreignEvent } from '../src/telemetry.js';

const memory = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };

test('reports are on until turned off, and the choice is kept', () => {
  const s = memory();
  assert.equal(reportsOn(s), true);
  keepReports(s, false);
  assert.equal(s.m.get(REPORTS_KEY), '0');
  assert.equal(reportsOn(s), false);
  keepReports(s, true);
  assert.equal(reportsOn(s), true);
});

test('storage missing or refusing counts as on, and keeping never throws', () => {
  assert.equal(reportsOn(null), true);
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.equal(reportsOn(broken), true);
  assert.doesNotThrow(() => keepReports(broken, false));
});

test('addresses lose their query and hash, payloads in text are cut', () => {
  assert.equal(bareUrl('https://tidemote.com/#c=QUJD&x=1'), 'https://tidemote.com/');
  assert.equal(bareUrl('app://tidemote/?a=1#k={"bite":0.4}'), 'app://tidemote/');
  assert.equal(bareUrl(undefined), '');
  assert.equal(scrubText('failed at https://tidemote.com/#c=QUJDREVG long'), 'failed at https://tidemote.com/#c=… long');
  assert.equal(scrubText('opened #k={"bite":0.4}'), 'opened #k=…');
  assert.equal(scrubText('a plain message'), 'a plain message');
});

test('breadcrumbs: fetch and navigation addresses bare, console text scrubbed', () => {
  const b = scrubBreadcrumb({ category: 'navigation', data: { from: 'https://tidemote.com/#c=AAA', to: 'https://tidemote.com/?q=1' } });
  assert.deepEqual(b.data, { from: 'https://tidemote.com/', to: 'https://tidemote.com/' });
  const f = scrubBreadcrumb({ category: 'fetch', data: { url: 'fresh-shaders.txt?x=1', method: 'GET' } });
  assert.equal(f.data.url, 'fresh-shaders.txt');
  const c = scrubBreadcrumb({ category: 'console', message: 'card #c=XYZ', data: { arguments: ['card #c=XYZ', 3] } });
  assert.equal(c.message, 'card #c=…');
  assert.deepEqual(c.data.arguments, ['card #c=…', 3]);
});

test('an event: no user or query, the page\'s frames moved onto the bundle, others left', () => {
  const page = 'https://tidemote.com/';
  const e = scrubEvent({
    user: { ip_address: '1.2.3.4' },
    request: { url: 'https://tidemote.com/#c=AAAA', query_string: 'a=1', cookies: { s: 1 } },
    message: 'see #k={"a":1}',
    exception: { values: [{ value: 'bad https://tidemote.com/#c=AAAA', stacktrace: { frames: [
      { filename: 'https://tidemote.com/#c=AAAA', lineno: 1500, colno: 7 },
      { filename: 'https://tidemote.com/', lineno: 12, colno: 3 }, // above the script (the page's own markup)
      { filename: 'blob:https://tidemote.com/123', lineno: 40, colno: 1 },
    ] } }] },
    breadcrumbs: [{ category: 'fetch', data: { url: 'https://tidemote.com/a?b=c' } }],
  }, { page, line: 401, debugId: 'abc' });
  assert.equal(e.user, undefined);
  assert.deepEqual(e.request, { url: page });
  assert.equal(e.message, 'see #k=…');
  const [ex] = e.exception.values;
  assert.equal(ex.value, 'bad https://tidemote.com/#c=…');
  assert.deepEqual(ex.stacktrace.frames[0], { filename: BUNDLE_FILE, abs_path: BUNDLE_FILE, lineno: 1100, colno: 7 });
  assert.equal(ex.stacktrace.frames[1].lineno, 12);
  assert.equal(ex.stacktrace.frames[2].filename, 'blob:https://tidemote.com/123');
  assert.equal(ex.stacktrace.frames[2].lineno, 40);
  assert.equal(e.breadcrumbs[0].data.url, 'https://tidemote.com/a');
  assert.deepEqual(e.debug_meta, { images: [{ type: 'sourcemap', code_file: BUNDLE_FILE, debug_id: 'abc' }] });
});

test('the desktop app\'s page is moved onto the bundle too', () => {
  const e = scrubEvent({ exception: { values: [{ stacktrace: { frames: [{ filename: 'app://tidemote/', lineno: 450 }] } }] } }, { page: 'app://tidemote/', line: 400 });
  assert.equal(e.exception.values[0].stacktrace.frames[0].lineno, 51);
  assert.equal(e.debug_meta, undefined);
});

test('failures group by id and first line, numbers aside', () => {
  assert.deepEqual(failFingerprint('err.stopped', 'Buffer 123 too large\nmore'), ['fail', 'err.stopped', 'Buffer 0 too large']);
  assert.deepEqual(failFingerprint('err.stopped', 'Buffer 98765 too large'), failFingerprint('err.stopped', 'Buffer 1 too large'));
  assert.notDeepEqual(failFingerprint('err.load', 'x'), failFingerprint('err.stopped', 'x'));
});

test('the limiter passes each key once, and at most max keys', () => {
  const ok = createLimiter(2);
  assert.equal(ok('a'), true);
  assert.equal(ok('a'), false);
  assert.equal(ok('b'), true);
  assert.equal(ok('c'), false);
});

test('gpu context from adapter info', () => {
  assert.deepEqual(gpuContext({ vendor: 'nvidia', architecture: 'ampere', device: '', description: '' }, { timestamps: true }),
    { name: 'nvidia ampere', vendor_name: 'nvidia', api_type: 'WebGPU', architecture: 'ampere', device: undefined, timestamps: true });
  assert.equal(gpuContext(undefined).name, 'unknown');
  assert.equal(gpuContext({ description: 'Apple M2' }).name, 'Apple M2');
});

test('a browser a program runs is automated: webdriver, or headless Chrome with webdriver hidden', () => {
  assert.equal(automated({ webdriver: true, userAgent: 'Mozilla/5.0 Chrome/156.0' }), true);
  assert.equal(automated({ webdriver: false, userAgent: 'Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/159.0.8154.0 Safari/537.36' }), true);
  assert.equal(automated({ webdriver: false, userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/156.0.8078 Safari/537.36' }), false);
  assert.equal(automated(undefined), false);
});

test('reportable keeps an error with a stack, and names one made for an error without', () => {
  const real = new Error('boom');
  assert.equal(reportable(real), real);
  // a DOMException from WebGPU: an Error whose stack is only its first line
  const dom = new Error("Failed to execute 'requestDevice'");
  dom.name = 'OperationError'; dom.stack = `OperationError: ${dom.message}`;
  const e = reportable(dom);
  assert.notEqual(e, dom);
  assert.equal(e.name, 'OperationError');
  assert.equal(e.message, dom.message);
  assert.match(e.stack, /\n\s+at /);
  const m = reportable('Binding size (32) is smaller than 48', 'GPUValidationError');
  assert.equal(`${m.name}: ${m.message}`, 'GPUValidationError: Binding size (32) is smaller than 48');
});

test('errors from an extension or the page re-run in a blank frame are foreign', () => {
  const ev = (...files) => ({ exception: { values: [{ stacktrace: { frames: files.map((filename) => ({ filename })) } }] } });
  // Sentry TIDEMOTE-C: an extension copied the inline script into about:blank and ran it there
  assert.equal(foreignEvent(ev('about:blank', '<anonymous>')), true);
  assert.equal(foreignEvent(ev('chrome-extension://abc/content.js')), true);
  assert.equal(foreignEvent(ev('moz-extension://abc/x.js')), true);
  assert.equal(foreignEvent(ev('safari-web-extension://abc/x.js')), true);
  assert.equal(foreignEvent(ev('https://tidemote.com/')), false);
  assert.equal(foreignEvent(ev(BUNDLE_FILE)), false);
  assert.equal(foreignEvent({}), false);
  assert.equal(foreignEvent({ message: 'x' }), false);
});

test('a masked cross-origin "Script error." is foreign, the page\'s own errors are not', () => {
  const ev = (value, frames) => ({ exception: { values: [{ type: 'Error', value, stacktrace: { frames } }] } });
  // Sentry TIDEMOTE-H: the browser hid another origin's error; the SDK's one frame is the page at line 0
  assert.equal(foreignEvent(ev('Script error.', [{ filename: 'https://tidemote.com/', lineno: 0, colno: 0 }])), true);
  assert.equal(foreignEvent(ev('Script error', [])), true);
  assert.equal(foreignEvent(ev('Script error.', undefined)), true);
  // a line in the page: something real threw it, sent
  assert.equal(foreignEvent(ev('Script error.', [{ filename: BUNDLE_FILE, lineno: 120, colno: 4 }])), false);
  assert.equal(foreignEvent(ev("Cannot read properties of null (reading 'getContext')", [{ filename: BUNDLE_FILE, lineno: 0 }])), false);
  assert.equal(foreignEvent(ev('Script error. in the card', [])), false);
});
