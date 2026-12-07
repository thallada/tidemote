// The desktop shell's error reports' pure half (desktop/reporting.js; desktop/errors.js runs them): the choice the main
// process keeps, the storefront, the process a report is about, scrubbing; and build.mjs's release steps for Sentry.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CHOICE_FILE, readChoice, writeChoice, storeOf, processOf, drivenBy, scrubber, mainEvent, mainBreadcrumb } from '../desktop/reporting.js';
import { releaseSteps } from '../build.mjs';

const dir = mkdtempSync(join(tmpdir(), 'tidemote-reporting-'));
test.after(() => rmSync(dir, { recursive: true, force: true }));

test('the main process keeps the choice in a file, on unless it says off', () => {
  const path = join(dir, CHOICE_FILE);
  assert.equal(readChoice(path), true, 'no file: on, as the page defaults');
  assert.equal(writeChoice(path, false), true);
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), { on: false });
  assert.equal(existsSync(`${path}.tmp`), false);
  assert.equal(readChoice(path), false);
  writeChoice(path, true);
  assert.equal(readChoice(path), true);
  writeFileSync(path, '{ broken');
  assert.equal(readChoice(path), true, 'unreadable: on');
  writeFileSync(path, 'null');
  assert.equal(readChoice(path), true);
  assert.equal(writeChoice(join(dir, 'missing', CHOICE_FILE), false), false, 'unwritable: said, never thrown');
});

test('the storefront comes from Steam\'s environment or where the app is installed', () => {
  assert.equal(storeOf({ env: { SteamAppId: '480' }, exe: '/opt/Tidemote/Tidemote' }), 'steam');
  assert.equal(storeOf({ env: { SteamGameId: '123' } }), 'steam');
  assert.equal(storeOf({ env: {}, exe: 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Tidemote\\Tidemote.exe' }), 'steam');
  assert.equal(storeOf({ env: {}, exe: '/home/deck/.local/share/Steam/steamapps/common/Tidemote/Tidemote' }), 'steam');
  assert.equal(storeOf({ env: {}, exe: 'C:\\Users\\me\\AppData\\Roaming\\itch\\apps\\tidemote\\Tidemote\\Tidemote.exe' }), 'itch');
  assert.equal(storeOf({ env: {}, exe: '/Users/me/Library/Application Support/itch/apps/tidemote/Tidemote.app/Contents/MacOS/Tidemote' }), 'itch');
  assert.equal(storeOf({ env: {}, exe: '/home/me/Downloads/Tidemote-linux-x64/Tidemote' }), 'direct');
  assert.equal(storeOf(), 'direct');
});

test('a report names its process: main unless a native crash says otherwise', () => {
  assert.equal(processOf(undefined), 'main');
  assert.equal(processOf({}), 'main');
  assert.equal(processOf({ 'event.process': 'browser' }), 'main');
  assert.equal(processOf({ 'event.process': 'unknown' }), 'main');
  assert.equal(processOf({ 'event.process': 'renderer' }), 'renderer');
  assert.equal(processOf({ 'event.process': 'GPU' }), 'gpu');
  assert.equal(processOf({ 'event.process': 'gpu-process' }), 'gpu');
  assert.equal(processOf({ 'event.process': 'Utility' }), 'utility');
});

test('a scripted launch never reports', () => {
  assert.equal(drivenBy(['/app/Tidemote', '--windowed']), false);
  assert.equal(drivenBy(['/app/Tidemote', '--remote-debugging-port=0', '--windowed']), true);
  assert.equal(drivenBy(['/app/Tidemote'], ['--inspect=0']), true);
  assert.equal(drivenBy(['/app/Tidemote', '--inspector-thing']), false);
});

test('the home folder and page payloads are scrubbed from every string', () => {
  const nix = scrubber('/home/tyler');
  assert.equal(nix('ENOENT: open \'/home/tyler/.config/Tidemote/worlds/a.json\''), 'ENOENT: open \'~/.config/Tidemote/worlds/a.json\'');
  assert.equal(nix('/home/tylerx/file'), '/home/tylerx/file', 'only that folder');
  assert.equal(nix('loaded app://tidemote/#k={"bite":0.4} then'), 'loaded app://tidemote/ then');
  const win = scrubber('C:\\Users\\Tyler');
  assert.equal(win('at C:\\Users\\Tyler\\AppData\\Roaming\\Tidemote\\x.js'), 'at ~\\AppData\\Roaming\\Tidemote\\x.js');
  assert.equal(win('file:///c:/users/tyler/Videos/Tidemote/a.webm'), 'file:///~/Videos/Tidemote/a.webm');
  assert.equal(scrubber('/')('/etc/x'), '/etc/x', 'a root home is left alone');
});

test('a main-process event is tagged and scrubbed', () => {
  const ev = mainEvent({
    user: { ip_address: '1.2.3.4' }, server_name: 'my-pc',
    tags: { 'event.process': 'gpu-process' },
    exception: { values: [{ value: 'failed at /home/tyler/x', stacktrace: { frames: [{ filename: 'app:///main.js', abs_path: '/home/tyler/app/main.js' }] } }] },
    contexts: { electron: { crashed_url: 'app://tidemote/#c=abc' } },
  }, { home: '/home/tyler', store: 'steam' });
  assert.equal(ev.user, undefined);
  assert.equal(ev.server_name, undefined);
  assert.equal(ev.dist, 'steam');
  assert.deepEqual({ app: ev.tags.app, process: ev.tags.process, store: ev.tags.store }, { app: 'desktop', process: 'gpu', store: 'steam' });
  assert.equal(ev.exception.values[0].value, 'failed at ~/x');
  assert.equal(ev.exception.values[0].stacktrace.frames[0].abs_path, '~/app/main.js');
  assert.equal(ev.contexts.electron.crashed_url, 'app://tidemote/');
  assert.equal(mainEvent({}, {}).tags.process, 'main');
  const b = mainBreadcrumb({ message: 'opened /home/tyler/a', data: { url: 'app://tidemote/?x=1' } }, { home: '/home/tyler' });
  assert.deepEqual(b, { message: 'opened ~/a', data: { url: 'app://tidemote/' } });
  assert.equal(mainBreadcrumb(null), null);
});

test('a release is created, given its commits and map, finalized, and deployed on CI', () => {
  const steps = releaseSteps({ dir: 'dist/sentry/', release: 'tidemote@1.2.3+abc', environment: 'production', org: 'hallada', project: 'tidemote', deploy: true });
  assert.deepEqual(steps.map((s) => s.args), [
    ['release', 'create', 'hallada/tidemote@1.2.3+abc', '--project', 'tidemote'],
    ['release', 'set-commits', 'hallada/tidemote@1.2.3+abc', '--auto'],
    ['sourcemap', 'upload', 'dist/sentry/', '--release', 'tidemote@1.2.3+abc', '--no-rewrite'],
    ['release', 'finalize', 'hallada/tidemote@1.2.3+abc'],
    ['release', 'deploy', 'hallada/tidemote@1.2.3+abc', 'production'],
  ]);
  assert.equal(releaseSteps({ dir: 'd', release: 'r', environment: 'production' }).length, 4, 'no deploy unless asked');
  assert.equal(releaseSteps({ dir: 'd', release: 'r', environment: 'production' })[0].args[2], 'hallada/r', 'Tidemote\'s project by default');
});
