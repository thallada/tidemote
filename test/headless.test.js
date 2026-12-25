// Headless runs on a stand-in GPU that keeps what it is asked for and, as a browser does, refuses a pass a pipeline or
// bind group that is not there: which pipelines a run compiles, and that it steps on those alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../src/engine.js';
import { runHeadless, runForks } from '../src/headless.js';

globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUColorWrite ??= { ALL: 15 };

function standIn() {
  const compiled = [], ran = new Set(), textures = [];
  const pipeline = (d) => { compiled.push(d.label); return { label: d.label, getBindGroupLayout: () => ({}) }; };
  const pass = () => ({
    setPipeline(p) { if (!p?.getBindGroupLayout) throw new TypeError('setPipeline: not a pipeline'); ran.add(p.label); },
    setBindGroup(_, g) { if (!g?.entries) throw new TypeError('setBindGroup: not a bind group'); },
    dispatchWorkgroups() {}, dispatchWorkgroupsIndirect() {}, end() {},
  });
  const buffer = ({ size }) => ({ size, destroy() {}, unmap() {}, mapAsync: async () => {}, getMappedRange: (at = 0, n = size - at) => new ArrayBuffer(n) });
  return { compiled, ran, textures, features: new Set(), limits: {}, adapterInfo: {}, addEventListener() {}, removeEventListener() {}, pushErrorScope() {}, popErrorScope: async () => null,
    createShaderModule: () => ({ getCompilationInfo: async () => ({ messages: [] }) }),
    createComputePipelineAsync: async (d) => pipeline(d), createRenderPipelineAsync: async (d) => pipeline(d),
    createBindGroup: ({ layout, entries }) => { assert.ok(layout); return { entries }; }, createSampler: () => ({}), createBuffer: buffer,
    createTexture: (d) => { textures.push(d); return { width: d.size[0], height: d.size[1], createView: () => ({}), destroy() {} }; },
    createCommandEncoder: () => ({ beginComputePass: pass, clearBuffer() {}, copyBufferToBuffer() {}, finish: () => ({}) }),
    queue: { writeBuffer() {}, writeTexture() {}, submit() {} } };
}
const config = { n: 2048, minutes: 0.02, seed: 23, k: {}, eras: true, sample: 0.2, print: 30, step: 1 };
const EITHER = ['casProbe', 'seedMain', 'resolveCount', 'scanBlocks', 'scanSums', 'scanAdd', 'scatterMain', 'censusMain', 'rangeMain', 'matterMain',
  'bondBackMain', 'contactMain', 'heatMain'];
const FINE = ['senseMain', 'lifeMain', 'lifeMainLean'], COARSE = ['senseMainCoarse', 'lifeMainCoarse', 'lifeMainCoarseLean', 'bodyTick', 'bodyArgs'];
const sorted = (xs) => [...xs].sort();

test('a run that never draws compiles its steps\' kernels alone, and steps on them at every length', async () => {
  for (const [step, own] of [[1, FINE], [6, COARSE]]) {
    const ran = new Set(['casProbe']);
    // (leanSteps false: the full kernels in the lean ones' place, as where the water is low or it rains)
    for (const lean of [true, false]) {
      const gpu = standIn();
      const run = await runHeadless(gpu, { ...config, step, minutes: 0.02 * step }, { tap: { every: 1, fn: async (eng) => { eng.leanSteps = lean; } } });
      assert.ok(run.samples.length > 1);
      assert.deepEqual(sorted(gpu.compiled), sorted([...EITHER, ...own]));
      for (const p of gpu.ran) ran.add(p);
    }
    assert.deepEqual(sorted(ran), sorted([...EITHER, ...own]), 'nothing compiled for nothing');
  }
  // forks step both ways, an engine for each set of tunables
  const forks = standIn(), both = [...EITHER, ...FINE, ...COARSE];
  await runForks(forks, { ...config, warm: 0.5, horizon: 0.5, reps: 1, variants: [{ name: 'm1', step: 1 }, { name: 'm6', step: 6 }, { name: 'k', step: 1, k: { metab: 0 } }] });
  assert.deepEqual(sorted(forks.compiled), sorted([...both, ...both]));
});

test('a run with a snapshot, and an engine made as before, have every pipeline', async () => {
  const shot = standIn(), plain = standIn();
  let eng;
  await runHeadless(shot, config, { snapshot: async (e) => { eng = e; } });
  await createEngine(plain, 'rgba8unorm');
  assert.ok(eng.drawing && eng.pComp && eng.compBG && eng.cp.mindMain.bg);
  assert.ok(shot.compiled.length > 100);
  assert.deepEqual(sorted(shot.compiled), sorted(plain.compiled));
});

test('an engine made to step alone says so when asked to draw, pick or watch', async () => {
  const eng = await createEngine(standIn(), 'rgba8unorm', { drawing: false });
  assert.ok(await eng.allocate(2048));
  eng.resize(640, 360);
  eng.seed(2048);
  eng.frame({ simDt: 1 / 60 });
  const refused = /made without \(createEngine's drawing: false/;
  assert.throws(() => eng.frame({ target: {} }), refused);
  for (const [key, v, off] of [['trackId', 3, 0xffffffff], ['trackId2', 3, 0xffffffff], ['mindId', 3, 0xffffffff], ['watch', [{ id: 3 }], []],
    ['listen', { every: 1 }, null], ['survey', { every: 1 }, null], ['notes', { every: 1 }, null]]) {
    eng[key] = v;
    assert.throws(() => eng.frame({}), refused, key);
    eng[key] = off;
  }
  assert.throws(() => eng.requestPick([1, 1], 1, 0), refused);
  assert.throws(() => eng.setDown({ cells: [], species: [] }), refused);
  assert.throws(() => eng.closeupReady(), refused);
  assert.throws(() => eng.hotComposite(''), refused);
  await assert.rejects(eng.prepareFormat('rgba16float'), refused);
  // none of it was left behind: the world steps on
  const at = eng.frameNo;
  eng.frame({ simDt: 6 / 60 });
  assert.equal(eng.frameNo, at + 1);
  // made for fine steps, it refuses a coarse one rather than take it as fine ones; made for coarse, it takes a fine one too
  for (const ticks of [1, 6]) {
    const e = await createEngine(standIn(), 'rgba8unorm', { drawing: false, ticks });
    await e.allocate(2048);
    e.seed(2048);
    e.frame({ simDt: 1 / 60 });
    if (ticks > 1) { e.frame({ simDt: 6 / 60 }); continue; }
    assert.throws(() => e.frame({ simDt: 6 / 60 }), /a step of 6 ticks needs.*ticks: 1/);
    await assert.rejects(e.profileStep(6 / 60), /a step of 6 ticks/);
    assert.equal(e.frameNo, 1);
  }
});
