// The hash that has a page clear Chrome's shader cache (tools/shaderhash.mjs; docs/desktop.md, Shader cache): it moves
// with whatever the browser compiles and with nothing else, and refuses what it cannot follow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shadersHash } from '../build.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const run = (src) => new Promise((done) => execFile(process.execPath, [join(root, 'tools/shaderhash.mjs'), src], (e, out, err) => done(e ? { refused: err } : { hash: out })));
const dir = mkdtempSync(join(tmpdir(), 'tidemote-shaderhash-'));
test.after(() => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'), 'junction');
let n = 0;
/** A copy of src/ with `from` made `to` in one of its files. */
function edited(file, from, to) {
  const src = join(dir, `src${n++}`);
  cpSync(join(root, 'src'), src, { recursive: true });
  const was = readFileSync(join(src, file), 'utf8'), is = was.replace(from, to);
  assert.notEqual(is, was, `${file}: ${from} is still there to edit`);
  writeFileSync(join(src, file), is);
  return src;
}
const all = (t, edits, check) => Promise.all(Object.entries(edits).map(([name, e]) => t.test(name, async () => check(await run(edited(...e))))));
const now = run(join(root, 'src'));

test('the tree as it is has a hash, the same each time and wherever it lies', { concurrency: 4 }, async () => {
  const { hash, refused } = await now;
  assert.match(hash ?? refused, /^[0-9a-f]{16}$/);
  assert.equal((await run(edited('main.js', /$/, '\n'))).hash, hash);
  assert.equal(shadersHash(), hash);
});

test('it moves with what is compiled', { concurrency: 4 }, async (t) => {
  const { hash } = await now;
  await all(t, {
    'a shader': ['shaders.js', '@fragment fn fsDown(i: VO) -> @location(0) vec4f {', '$& let moved = i.uv.x;'],
    'a tunable': ['shaders.js', /(export const DEFAULT_K = \{[\s\S]*?\n\s*bite: )([\d.]+)/, '$13.21'],
    'a number of JavaScript\'s in a shader': ['sea.js', /(export const SEA_N = )\d+/, '$1128'],
    'an override': ['engine.js', 'constants: { STONE_EDGE: 1 }', 'constants: { STONE_EDGE: 2 }'],
    'an entry point': ['engine.js', "'vsFull', 'fsUp'", "'vsFull', 'fsDown'"],
    'a pipeline\'s state': ['engine.js', "depthWriteEnabled: false, depthCompare: 'greater'", "depthWriteEnabled: false, depthCompare: 'greater-equal'"],
    'a pipeline only some visits compile': ['engine.js', "'fsTubeLive', 'triangle-strip', trail, true, { SHAPE_ATLAS: 0 }", "'fsTubeLive', 'triangle-strip', trail, true, { SHAPE_ATLAS: 1 }"],
    'a pipeline of an HDR canvas': ['engine.js', '[glassDesc(glassFade, fmt)', "[glassDesc(fmt === 'rgba16float' ? undefined : glassFade, fmt)"],
    'the kernels of an Apple GPU': ['engine.js', 'apple ? 256 : 128', 'apple ? 64 : 128'],
    'a kernel for one more GPU': ['engine.js', 'apple ? 256 : 128', "d.adapterInfo?.vendor === 'qualcomm' ? 64 : apple ? 256 : 128"],
    'a kernel for few cores': ['engine.js', 'apple ? 256 : 128', 'apple ? 256 : (navigator.hardwareConcurrency || 4) < 8 ? 64 : 128'],
    'a kernel where there are no timestamps': ['engine.js', 'apple ? 256 : 128', 'apple ? 256 : !hasTimestamps && !this._serial ? 64 : 128'],
    'a kernel for one canvas': ['engine.js', 'apple ? 256 : 128', "apple ? 256 : format === 'rgba8unorm' ? 64 : 128"],
    'an Apple GPU\'s kernels for one more': ['engine.js', 'apple ? 256 : 128', "apple || d.adapterInfo?.vendor === 'arm' ? 256 : 128"],
    'the notes on an Apple GPU': ['gpunotes.js', "label: 'noteDraw' }", "label: d.adapterInfo?.vendor === 'apple' ? 'noteDrawApple' : 'noteDraw' }"],
    'how a shader is written again': ['wgslparts.js', '4 * gen + 2}u', '4 * gen + 3}u'],
    'which shaders are written again': ['engine.js', "const KEPT = ['resolveCount', ", 'const KEPT = ['],
    'the notes\' shader': ['gpunotes.js', '@fragment fn fsTri(in: TO) -> @location(0) vec4f {', '$& let moved = in.p.x;'],
    'the notes\' pipelines': ['gpunotes.js', "['triPlain', desc('noteTri', 'vsTri', 'fsTri', tri)]", "['triPlain', desc('noteTri', 'vsTri', 'fsTri', tri, { depth: true })]"],
    'the HDR guide': ['hdr.js', 'u.h * 0.24', 'u.h * 0.25'],
    'the card page\'s studio': ['studiorender.js', "targets: [{ format: 'rgba8unorm' }]", "targets: [{ format: 'bgra8unorm' }]"],
    'the limits asked of the GPU': ['main.js', 'const STORAGE_BUFFERS = 10', 'const STORAGE_BUFFERS = 12'],
    'the engine\'s options': ['main.js', 'lean: !serialCompile', 'lean: false'],
  }, (r) => { assert.match(r.hash ?? r.refused, /^[0-9a-f]{16}$/); assert.notEqual(r.hash, hash); });
});

test('and with nothing else', { concurrency: 4 }, async (t) => {
  const { hash } = await now;
  await all(t, {
    'a comment in the engine': ['engine.js', 'export async function createEngine(', '// said otherwise\n$&'],
    'a comment and spacing in a shader': ['shaders.js', '@fragment fn fsDown(i: VO) -> @location(0) vec4f {', '// said otherwise\n$&\n\n'],
    'a constant no shader reads': ['engine.js', 'const COMPILED_MS = 300', 'const COMPILED_MS = 310'],
    'a comment that names a maker of modules': ['flow.js', /$/, '\n// createShaderModule( is not called here\n'],
    'a new export of the engine\'s': ['engine.js', 'export async function createEngine(', 'export const elsewhere = (n) => n * 40;\n$&'],
    'a comment where the page starts the engine': ['main.js', 'eng = await Promise.race([createEngine(', '$& /* said otherwise */ '],
    'the order pipelines compile in': ['engine.js', 'lifeMain: 26,', 'lifeMain: 1,'],
    'a buffer\'s size': ['engine.js', 'b.simRing = d.createBuffer({ size: SIM_STRIDE * MAX_STEPS,', 'b.simRing = d.createBuffer({ size: 2 * SIM_STRIDE * MAX_STEPS,'],
  }, (r) => assert.equal(r.hash ?? r.refused, hash));
});

test('it refuses what it does not try every value of', { concurrency: 4 }, async (t) => {
  const at = 'const lifeWG = apple ? 256 : 128;';
  await all(t, {
    'the GPU\'s architecture': ['engine.js', at, "const lifeWG = d.adapterInfo?.architecture === 'xe' ? 64 : 128;"],
    'a limit of the GPU': ['engine.js', at, 'const lifeWG = d.limits?.maxComputeWorkgroupSizeX > 256 ? 256 : 128;'],
    'the browser': ['engine.js', at, "const lifeWG = navigator.userAgent?.includes('Android') ? 64 : 128;"],
    'a language feature': ['engine.js', at, "const lifeWG = navigator.gpu.wgslLanguageFeatures.has('subgroup_id') ? 64 : 128;"],
    'the window, read where a throw is caught': ['engine.js', at, 'let lifeWG = 128; try { if (innerWidth.valueOf() < 800) lifeWG = 64; } catch { /* none */ }'],
    'a new option of createEngine': ['engine.js', 'serial = false, keep = null }', 'serial = false, keep = null, wide = false }'],
    'a pipeline made somewhere new': ['engine.js', 'compileErrors() {', "$& this.device.createComputePipeline({ layout: 'auto' });"],
    'a maker handed on under another name': ['engine.js', 'compileErrors() {', '$& const make = this.device.createComputePipelineAsync.bind(this.device); make({});'],
    'a maker called by its name\'s text': ['flow.js', /$/, "\nexport const mod = (d) => d['createShaderModule']({ code: '' });\n"],
    'a module made in another file': ['flow.js', /$/, '\nexport const mod = (d) => d.createShaderModule({ code: "" });\n'],
  }, (r) => assert.match(r.refused ?? `${r.hash}, not refused`, /Error: (the shaders may depend on|src\/\S+ makes modules)/));
});

test('a build that cannot tell clears with every edit', (t) => {
  t.mock.method(console, 'warn', () => {});
  const odd = ['engine.js', 'const lifeWG = apple ? 256 : 128;', 'const lifeWG = d.limits?.maxComputeWorkgroupSizeX > 256 ? 256 : 128;'];
  const src = edited(...odd), hash = shadersHash(src);
  assert.match(hash, /^[0-9a-f]{16}$/);
  assert.equal(console.warn.mock.callCount(), 1);
  assert.equal(shadersHash(edited(...odd)), hash);
  writeFileSync(join(src, 'names.js'), `${readFileSync(join(src, 'names.js'), 'utf8')}// said otherwise\n`);
  assert.notEqual(shadersHash(src), hash);
});
