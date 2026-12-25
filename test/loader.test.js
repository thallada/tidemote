// The intro's loading animation (src/loader-core.js) and async NoteCanvas pipeline init (src/gpunotes.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { reticle, createRunner } from '../src/loader-core.js';

const SENTINEL = '\uE000';
const STRINGS = {
  kinds: [['#cfe86a', 'PRODUCER', 'PHOTO'], ['#7fd6df', 'GRAZER', 'GRAZER'], ['#ff8a6a', 'PREDATOR', 'PRED'], ['#c3a2f0', 'SCAVENGER', 'SCAV']],
  words: {
    acquiring: 'ACQUIRING', specimen: 'SPECIMEN', specimenNo: `SPECIMEN ${SENTINEL}`, no: `NO ${SENTINEL}`,
    cells: `CELLS ${SENTINEL}`, size: `${SENTINEL} µm`, field: 'FIELD 01', count: `N ${SENTINEL}`, temp: `${SENTINEL}°`, lux: `LUX ${SENTINEL}%`,
  },
};

function mockCtx() {
  const arcs = [], texts = [];
  const grad = { addColorStop() {} };
  return {
    arcs, texts,
    font: '', letterSpacing: '', textAlign: '', textBaseline: '', fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1,
    measureText: (s) => ({ width: s.length * 6 }),
    createRadialGradient: () => grad,
    createConicGradient: () => grad,
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    fill() {},
    setLineDash() {},
    arc(x, y, r) { arcs.push({ x, y, r, fill: this.fillStyle, stroke: this.strokeStyle, alpha: this.globalAlpha }); },
    fillText(text, x, y) { texts.push({ text, x, y }); },
  };
}

test('reticle animates wide and narrow layouts, keeps floaters wandering, and resizes cleanly', () => {
  const ctx = mockCtx();
  const draw = reticle(560, 180, ctx, STRINGS);
  // advance 4 seconds so colonies organize and floaters wander and bump into them
  for (let i = 0; i < 120; i++) {
    ctx.arcs.length = 0;
    ctx.texts.length = 0;
    draw(i / 30, 1 / 30);
  }
  const floatersA = ctx.arcs.filter((a) => a.fill === '#e6f7f8' && a.r >= 1.9 && a.r <= 2.5);
  assert.equal(floatersA.length, 7, 'draws 7 floater cell cores');
  assert.ok(ctx.texts.some((t) => t.text === 'N 125'), 'field readout counts all 125 cells');

  // advance another second and verify floaters keep moving significantly even after colonies have formed
  for (let i = 120; i < 150; i++) {
    ctx.arcs.length = 0;
    draw(i / 30, 1 / 30);
  }
  const floatersB = ctx.arcs.filter((a) => a.fill === '#e6f7f8' && a.r >= 1.9 && a.r <= 2.5);
  const moved = floatersA.reduce((sum, p, i) => sum + Math.hypot(floatersB[i].x - p.x, floatersB[i].y - p.y), 0) / floatersA.length;
  assert.ok(moved > 5, `floaters keep wandering after colonies form (mean travel ${moved.toFixed(1)} px)`);

  // resize to narrow phone layout without throwing or resetting cells
  draw.resize(320, 160);
  ctx.arcs.length = 0;
  ctx.texts.length = 0;
  draw(5.1, 1 / 30);
  assert.equal(ctx.arcs.filter((a) => a.fill === '#e6f7f8' && a.r >= 1.9 && a.r <= 2.5).length, 7);
  assert.ok(ctx.texts.some((t) => t.text === 'FIELD 01'));
});

test('createRunner drives reticle at reduced pace, resizes cleanly, and stops', async () => {
  const ctx = mockCtx();
  let clears = 0, transforms = 0;
  ctx.clearRect = () => { clears++; };
  ctx.setTransform = () => { transforms++; };
  const canvas = { width: 0, height: 0, getContext: (_t, opts) => (opts?.willReadFrequently ? ctx : null) };
  const runner = createRunner(canvas, STRINGS, 0.35);
  assert.ok(runner);
  runner.resize(560, 180, 2);
  assert.equal(canvas.width, 1120);
  assert.equal(canvas.height, 360);
  assert.equal(transforms, 1);
  // remeasure keeps backing store untouched (avoids mid-compile SharedImage recreation)
  runner.remeasure();
  assert.equal(transforms, 1);
  await new Promise((r) => setTimeout(r, 90));
  runner.stop();
  assert.ok(clears >= 1, `drew frames at reduced pace (${clears})`);
});

test('nothing from another host stands before the first paint: the typeface is written into the page and swaps in', () => {
  const read = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  const html = read('page.html'), css = read('page.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(html, /<link[^>]*rel="?stylesheet/i, 'a linked stylesheet holds the first paint and the script');
  assert.doesNotMatch(html, /<script[^>]*\ssrc=/i, 'a linked script holds the page');
  assert.doesNotMatch(css, /@import/);
  const faces = css.match(/@font-face\s*{[^}]*}/g) || [];
  assert.equal(faces.length, 3, 'Vietnamese, extended Latin, Latin');
  for (const f of faces) {
    assert.match(f, /font-family: 'Saira'/);
    assert.match(f, /font-display: swap/);
    // (the host whose files site/sw.js keeps for offline)
    assert.match(f, /src: url\(https:\/\/fonts\.gstatic\.com\/[^)]+\.woff2\) format\('woff2'\)/);
    assert.match(f, /unicode-range: U\+/);
  }
  // the file asked for ahead is the Latin face's own (another address would fetch the font twice)
  const ahead = html.match(/<link rel="preload" as="font"[^>]* href="([^"]+)" crossorigin>/)?.[1];
  assert.ok(ahead && faces.find((f) => f.includes('U+0000-00FF')).includes(`url(${ahead})`), `preloads ${ahead}`);
});

test('NoteCanvas compiles pipelines asynchronously when supported and guards encode until ready', async () => {
  Object.assign(globalThis, {
    GPUShaderStage: { VERTEX: 1, FRAGMENT: 2 },
    GPUBufferUsage: { UNIFORM: 1, COPY_DST: 2, VERTEX: 4, STORAGE: 8 },
    GPUTextureUsage: { TEXTURE_BINDING: 1, COPY_DST: 2, RENDER_ATTACHMENT: 4 },
    GPUColorWrite: { ALL: 15 },
  });
  const stub = () => ({ createView: () => ({}) });
  const resolvers = [];
  let asyncCalls = 0, syncCalls = 0;
  const device = {
    createShaderModule: stub, createBindGroupLayout: stub, createPipelineLayout: stub,
    createRenderPipeline: () => { syncCalls++; return {}; },
    createRenderPipelineAsync: (desc) => {
      asyncCalls++;
      return new Promise((res) => resolvers.push(() => res({ label: desc.label, format: desc.fragment.targets[0].format })));
    },
    createBuffer: stub, createTexture: stub,
    queue: { writeTexture() {}, writeBuffer() {} },
  };
  const { NoteCanvas } = await import('../src/gpunotes.js');
  const g = new NoteCanvas(device, 'bgra8unorm');
  assert.equal(syncCalls, 0, 'does not call synchronous createRenderPipeline');
  assert.equal(asyncCalls, 5, 'starts all 5 note pipelines asynchronously');
  assert.equal(g.pipes, null, 'pipes stay null until async compilation completes');

  // encode() before ready is a clean no-op
  let passStarted = false;
  g.begin(1); g.fillStyle = '#fff'; g.fillRect(0, 0, 10, 10);
  g.encode({ beginRenderPass() { passStarted = true; } }, {}, 100, 100);
  assert.equal(passStarted, false);

  // switch format before first batch resolves: stale batch must not overwrite new format
  const firstBatch = resolvers.splice(0);
  g.setFormat('rgba16float');
  for (const r of firstBatch) r();
  await Promise.resolve();
  assert.equal(g.pipes, null, 'stale format batch is ignored');

  for (const r of resolvers.splice(0)) r();
  await g.ready;
  assert.equal(g.pipes.instPlain.format, 'rgba16float', 'new format pipelines land cleanly');
});
