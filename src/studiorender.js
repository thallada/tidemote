// A species' portrait drawn on the GPU without a world (docs/hand.md, The cabinet): the card page's (a card's link
// opened) studio. Only what drawing a still species alone takes: its cells (vsStudio, fsPoint: the engine's studio),
// its bonds (vsBridge, fsBridge) and the close-up's finish (fsPlain), three pipelines of the page's many, on a device
// of its own that is gone once the portrait is read back. The cells are drawn as the engine draws a mini-card's portrait (setStudio), on no stone, so
// fsPlain reads their light alone; their bonds by the world's bonds' pass (vsBridge, fsBridge) over buffers of the
// portrait's own (studioBonds), as the engine draws a mini-card's.
import { DRAW_WGSL, POST_WGSL, DEFAULT_K, FIRST_LIFE, G_BYTES, P_BYTES, STUDIO_N, BOND_SP_AT, MAXK, SWAY_BYTES } from './shaders.js';
import { viewWords, makeNoiseTex, VIEW_BYTES, POST_WORDS, POST_LOOK, HDR, shaderOf, cutDesc } from './engine.js';
import { DARKFIELD, packLook } from './look.js';
import { stage } from './studio.js';
import { tr } from './i18n.js';

// the studio's world: big enough that its cells never wrap; its portrait's side (pixels; a row a multiple of 256 bytes, as
// a texture copy needs: the page's PORTRAIT)
const GRID = [64, 64];
export const STUDIO_SIZE = 1280;

/**
 * The portrait of genome g (its words: G_WORDS) as cells [{ e, a, col, info, partners }] show it, at STUDIO_SIZE
 * square: { data (RGBA bytes), w, h }. step(name) names each stage as it begins: 'gpu' (a device asked for),
 * 'compile' (the studio's shaders), 'draw'. Throws (its message saying why) where it fails, with noGpu set where
 * there is no GPU to draw on.
 */
export async function studioPortrait(words, g, cells, step = () => {}) {
  step('gpu');
  // (noGpu: there is no GPU to draw on, rather than a failure drawing on it)
  const noGpu = (message) => Object.assign(new Error(message), { noGpu: true });
  if (!navigator.gpu) throw noGpu(tr('linked.portrait.err.no-webgpu', 'This browser does not support WebGPU.')); // i18n: shown in the hint of a card's portrait not drawn
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw noGpu(tr('linked.portrait.err.no-adapter', 'No WebGPU graphics adapter found (hardware acceleration may be turned off).'));
  const d = await adapter.requestDevice();
  try {
    step('compile');
    const mod = (code, label) => shaderOf(d, { code, label });
    const draw = mod(DRAW_WGSL, 'draw'), post = mod(POST_WGSL, 'post');
    const additive = { color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' } };
    const make = (desc) => d.createRenderPipelineAsync(cutDesc(desc));
    const [cellsP, plain, bondsP] = await Promise.all([
      make({ layout: 'auto', primitive: { topology: 'triangle-strip' },
        vertex: { module: draw, entryPoint: 'vsStudio' },
        // (its own genomes, so its own outlines: bodySD, not the main view's shape atlas, which it binds empty)
        fragment: { module: draw, entryPoint: 'fsPoint', constants: { SHAPE_ATLAS: 0 }, targets: [{ format: HDR, blend: { color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' } } }] } }),
      make({ layout: 'auto', primitive: { topology: 'triangle-list' },
        vertex: { module: post, entryPoint: 'vsFull' }, fragment: { module: post, entryPoint: 'fsPlain', targets: [{ format: 'rgba8unorm' }] } }),
      make({ layout: 'auto', primitive: { topology: 'triangle-strip' },
        vertex: { module: draw, entryPoint: 'vsBridge' }, fragment: { module: draw, entryPoint: 'fsBridge', targets: [{ format: HDR, blend: additive }] } }),
    ]);

    step('draw');
    const S = STUDIO_SIZE, U = GPUBufferUsage, T = GPUTextureUsage;
    const buf = (size, usage, data) => { const b = d.createBuffer({ size, usage: usage | U.COPY_DST }); if (data) d.queue.writeBuffer(b, 0, data); return b; };
    const { parts, ppu, bonds } = stage(g, cells, S, [GRID[0] / 2, GRID[1] / 2]);
    // (all of the parts buffer: vsStudio looks through every record for the cells each touches, the rest none)
    const all = new Float32Array(STUDIO_N * P_BYTES / 4);
    all.set(parts.subarray(0, all.length));
    const genome = new Uint32Array((FIRST_LIFE + 1) * G_BYTES / 4);
    genome.set(words, FIRST_LIFE * G_BYTES / 4);
    const view = new ArrayBuffer(VIEW_BYTES);
    viewWords(view, DEFAULT_K, { cam: { x: GRID[0] / 2, y: GRID[1] / 2, ppu }, W: S, H: S, dpr: 1, time: 0, selId: 0xffffffff }, {
      grid: GRID, exposure: 1, focus: { on: 0, roleMask: 7, stateMode: 0, mute: 0.16, memberKind: 0xffffffff, memberN: 0 },
      level: 1, interiors: true, tide: new Float32Array(16), tidePh: new Float32Array(4), season: 1, ambient: 0.17, sky: 1, t: 0, hand: new Float32Array(4) });
    // fsPlain's: the frame's size, the exposure, the world's size, and the look as the page opens with it
    const pd = new Float32Array(POST_WORDS);
    pd[0] = S; pd[1] = S; pd[3] = 1; pd[10] = GRID[0]; pd[11] = GRID[1];
    pd.set(packLook({ ...DARKFIELD, grain: 0.25 }, 1), POST_LOOK);
    const b = {
      view: buf(VIEW_BYTES, U.UNIFORM, view), post: buf(POST_WORDS * 4, U.UNIFORM, pd),
      parts: buf(all.byteLength, U.STORAGE, all), genomes: buf(genome.byteLength, U.STORAGE, genome),
    };
    // the bonds' pass's own: the bonds each cell keeps, its cells in order, its bonds' kind (every kind shown), no records,
    // and an empty field of heat and of culled rows (neither read here)
    const focus = new Uint32Array(BOND_SP_AT + MAXK);
    focus.fill(0xffffffff, 0, MAXK / 32);
    focus.fill(0xff, BOND_SP_AT, BOND_SP_AT + MAXK);
    focus[BOND_SP_AT + FIRST_LIFE] = bonds.sp;
    const bb = {
      intent: buf(bonds.intent.byteLength, U.STORAGE, bonds.intent), living: buf(STUDIO_N * 4, U.STORAGE, Uint32Array.from({ length: STUDIO_N }, (_, i) => i)),
      focus: buf(focus.byteLength, U.STORAGE, focus), sway: buf(64 * SWAY_BYTES, U.STORAGE, new Uint32Array(64 * SWAY_BYTES / 4).fill(0xffffffff)),
      thermal: buf(4096 * 16, U.STORAGE), segs: buf(256, U.STORAGE),
    };
    const noise = makeNoiseTex(d);
    const lit = d.createTexture({ size: [S, S], format: HDR, usage: T.RENDER_ATTACHMENT | T.TEXTURE_BINDING });
    const out = d.createTexture({ size: [S, S], format: 'rgba8unorm', usage: T.RENDER_ATTACHMENT | T.COPY_SRC });
    const read = d.createBuffer({ size: S * S * 4, usage: U.COPY_DST | U.MAP_READ });
    const group = (p, entries) => d.createBindGroup({ layout: p.getBindGroupLayout(0), entries: entries.map(([binding, resource]) => ({ binding, resource: resource.size ? { buffer: resource } : resource })) });

    const enc = d.createCommandEncoder();
    let pass = enc.beginRenderPass({ colorAttachments: [{ view: lit.createView(), loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' }] });
    const none = (format) => d.createTexture({ size: [1, 1], format, usage: T.TEXTURE_BINDING }).createView();
    // (its bonds under its cells, up close enough to be strips at the portrait's scale, as the engine's)
    if (Math.max(1.1, 0.085 * ppu) > 6) {
      pass.setPipeline(bondsP);
      pass.setBindGroup(0, group(bondsP, [[0, b.view], [1, b.parts], [2, b.genomes], [3, bb.intent], [4, bb.living], [5, bb.focus], [9, bb.sway], [11, bb.thermal], [12, bb.segs]]));
      pass.draw(30, cells.length);
    }
    pass.setPipeline(cellsP); pass.setBindGroup(0, group(cellsP, [[0, b.view], [1, b.parts], [2, b.genomes],
      [21, none('rgba8snorm')], [22, d.createSampler()], [23, none('r32uint')], [29, noise.view], [30, noise.sampler]]));
    pass.draw(4, cells.length); pass.end();
    pass = enc.beginRenderPass({ colorAttachments: [{ view: out.createView(), loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' }] });
    pass.setPipeline(plain);
    // (a portrait, unlit: its living (12) are all of it, and it reads no bloom (3))
    const litV = lit.createView();
    pass.setBindGroup(0, group(plain, [[0, d.createSampler({ magFilter: 'linear', minFilter: 'linear' })], [1, litV], [2, b.post], [3, litV], [6, b.view], [12, litV]]));
    pass.draw(3); pass.end();
    enc.copyTextureToBuffer({ texture: out }, { buffer: read, bytesPerRow: S * 4 }, [S, S]);
    d.queue.submit([enc.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    return { data: new Uint8ClampedArray(read.getMappedRange().slice(0)), w: S, h: S };
  } finally {
    d.destroy();
  }
}
