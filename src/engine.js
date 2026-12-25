import {
  simWGSL, senseWords, SIM_CLOCK, EDGE_SWAY_W, CULL_WGSL, CULL_SEGS, PICK_WGSL, LISTEN_WGSL, SURVEY_WGSL, SURVEY_WORDS, SURVEY_MAX_TILES, INBOND_WGSL, LISTEN_CAP, LISTEN_HEAD, LISTEN_REC, WATCH_WGSL, WATCH_MAX, DRAW_WGSL, LERP_WGSL, POST_WGSL, GLASS_WGSL, SEA_WGSL, ICE_SHOW_WGSL, ICE_SHOWN, ICE_SHOWN_ANY, ICE_WORDS, SHIFT_W, SHIFT_H, MICRO_WGSL, MICRO_SPECKS, FLAGELLA_WGSL, FLAG_SLOTS, FLAG_BYTES, FLAG_MAX_DRAW, EVENT_WGSL, EVFX_MAX, EVFX_BYTES, DEFAULT_K,
  MAXK, FIRST_LIFE, MAX_CELLS, THERMAL_WORDS, TILES, HEAT_WG, META_SLOT, META_POP, META_DEATH, META_ENERGY, META_DIAG, META_CLAIM, SPL_WORDS, SPL_RANGE, SPL_RANGE_SAMPLES, HAND_WORDS, NOTE_WORDS, NOTE_WGSL, NOTE_HEAD, NOTE_REC, PIPE_MAX, PIPE_TAKE, PIPE_TAKE_W, PIPE_SP, PIPE_IDS, H_TAKEN, H_CUTS, H_RIDE, RIDE_MAX, H_IN, H_SP, H_CELLS, H_IDS, H_LINKS, H_OUT, P_BYTES, PICK_WORDS, G_BYTES, LITE_BYTES, LOUPE_FIELD, JELLY_FROM, FOCUS_MAX, BOND_SP_AT, MIND_BYTES, SWAY_BYTES, QUAD_HEAD, POINT_REC_MAX, POINT_REC_BYTES, TUBE_N, TUBE_K, STUDIO_N,
} from './shaders.js';
import {
  archetypeGenome, randomGenome, writeGenome, parseParticle,
  packUnorm, ARCHETYPE_TYPES,
} from './genome.js';
import { TIDE_PHASE } from './flow.js';
import { SEA, SEA_N, SEA_CASCADES, SEA_LAYERS, seaLayout, seaScales, seaHeightRms, seaBands, seaDrift } from './sea.js';
import { seaTuneDefaults, seaSpecOf } from './seatune.js';
import { makeRelief, reliefSteps, rankSteps, makeIceOrder } from './geography.js';
import { LOOK_WORDS } from './look.js';
import { compact } from './compact.js';
import { wgslParts, rewritten } from './wgslparts.js';
// where the post uniforms' hand words begin (struct Post: the lamp, the lens), after the sea's
const POST_LAMP = 104 + 4 * SEA_CASCADES;
// the look's words (Post.look, src/look.js) after the hand's
export const POST_LOOK = POST_LAMP + 16;
// the draw's view uniforms (struct View in DRAW_WGSL), the world's light at their end
export const VIEW_BYTES = 336;
// then the murk's cameras (Post.murk, murkB: _murkCam)
const POST_MURK = POST_LOOK + LOOK_WORDS;
// then the water's edge's phases (Post.edgePh)
const POST_EDGE = POST_MURK + 8;
// then where the view is in focus (Post.focus)
const POST_FOCUS = POST_EDGE + 4;
// then the display (Post.display: Engine.display, docs/hdr.md)
export const POST_DISPLAY = POST_FOCUS + 4;
// the post uniforms' floats (struct Post)
export const POST_WORDS = POST_DISPLAY + 4;
// how much slower than the focal plane each of the murk's layers pans (MUD_DEPTH in POST_WGSL)
const MUD_DEPTH = [0.93, 0.85, 0.76];

export const HDR = 'rgba16float';
const BLOOM_LEVELS = 6;
// the bytes of fsReproj's uniforms (shaders.js, struct Reproj), which the trails' carry and the held image both bind
const REPROJ_BYTES = 48;
// the longest step bodyTick has substep slots for (the page takes at most 6 ticks; tools may ask more)
const SUB_TICKS = 16;
// the stone cache (_stoneStale): how much larger than the view on each axis, how far the view may zoom from where it
// was drawn before it is drawn again, and how often at most it is drawn again while the world runs (seconds)
const STONE_MARGIN = 1.2;
const STONE_ZOOM = 1.06;
const STONE_EVERY = 0.5;
// how long the ice as drawn takes to come most of the way to the simulation's (seconds of real time: ICE_SHOW_WGSL)
const ICE_EASE = 0.6;
// absent in a browser without WebGPU, which must still load the page to say so
const U = globalThis.GPUBufferUsage ?? {};
const PICK_MAX = 131072;
// the most cells the annotations' view reads back (NOTE_WGSL): past it, a steady sample
const NOTE_CAP = 16384;
const PICK_BYTES = 56 + PICK_MAX * PICK_WORDS * 4;
const LEDGER_HEAD = META_CLAIM * 4;
const CENSUS_BYTES = LEDGER_HEAD + MAXK * G_BYTES;
// every SPL_EVERY-th census also carries the species ledger (SPL_* in shaders.js), for the chronicler
const SPL_EVERY = 3;
const LISTEN_BYTES = (LISTEN_HEAD + LISTEN_REC * LISTEN_CAP) * 4;
const SURVEY_BYTES = SURVEY_MAX_TILES * SURVEY_WORDS * 4;
export { MAXK, FIRST_LIFE, DEFAULT_K };

const mix = (a, b, t) => a + (b - a) * t;
const SIM_STRIDE = 1024;
// the largest sprite radius, in pixels, splatted rather than drawn as a quad (splatMain)
const SPLAT_PX = 1.6;
// the shape atlas's tiles (texels a side) and tiles a row (SHAPE_TILE, SHAPE_COLS in DRAW_WGSL); the species slots a
// frame bakes (all of them for a new world)
const SHAPE_TILE = 64, SHAPE_COLS = 32, SHAPE_CAP = 16;
// the composite's smooth fields (fsField): a pixel of theirs every FIELD_STEP pixels of the view each way
const FIELD_STEP = 2;
export const MAX_STEPS = 512;
// bytes a particle in each per-particle storage buffer that a pass binds whole (allocate): bondsNow is BW + SW words
// and a mark (shaders.js), sense senseWords. The widest of them, not a particle's own P_BYTES, is what a GPU's
// maxStorageBufferBindingSize must hold (a phone's 128 MiB fits 1.2M particles' sense, not 3.3M particles)
const BONDS_BYTES = (9 + 18 + 1) * 4;
export const particleBindBytes = (K) => Math.max(P_BYTES, LITE_BYTES, BONDS_BYTES, senseWords({ ...DEFAULT_K, ...K }) * 4, 32);
// What n particles take in all their buffers together (allocate's that grow with the count): parts and sortedFull, lite,
// bonds, sense, small, bondsIn, intent, aux and lerpEnd, a word each of subL, stoneList, ledger, livingList and quads,
// then the tables that stop growing (touch and sway at 1M, the point records)
export const worldBytes = (n, K = {}) => n * (2 * P_BYTES + LITE_BYTES + BONDS_BYTES + senseWords({ ...DEFAULT_K, ...K }) * 4 + 32 + 20 + 16 + 8 + 8 + 5 * 4)
  + Math.min(n, 1 << 20) * (24 + SWAY_BYTES) + Math.min(n, POINT_REC_MAX) * (POINT_REC_BYTES + 12 * 4);

// The message for a pipeline that failed to compile: "Shader compile failed", the pipeline's label, then the
// browser's words. Safari's (WebKit) are the whole Metal source it generated with Metal's own error at the very end
// ("Failed to compile the shader source, generated metal:\n<source> - error <error>"), tens of kilobytes, so an
// error report or a screen cut short never reached it: the error is put first and the source after.
export function compileFailure(message, label) {
  const m = String(message ?? '');
  const head = label ? `Shader compile failed (${label}):` : 'Shader compile failed:';
  const at = m.lastIndexOf(' - error ');
  if (at > 0 && /generated metal:/i.test(m.slice(0, 200))) {
    return `${head}\n${m.slice(at + 9).trim()}\n\n${m.slice(0, at).trimEnd()}`;
  }
  return `${head}\n${m}`;
}

// Whether a compute pipeline using atomicCompareExchangeWeak compiles. Safari's WebKit writes a Metal helper for it
// that some versions of Metal reject (iOS 18's: "field may not be qualified with an address space", a whole sim
// failing to compile); there the sim takes its claims without it (simWGSL's cas). One small pipeline, compiled once.
export async function casWorks(device) {
  const code = `@group(0) @binding(0) var<storage, read_write> w: array<atomic<u32>>;
@compute @workgroup_size(1) fn main() { if (atomicCompareExchangeWeak(&w[0], 0u, 1u).exchanged) { atomicAdd(&w[1], 1u); } }`;
  try {
    await device.createComputePipelineAsync({ layout: 'auto', compute: { module: device.createShaderModule({ code, label: 'casProbe' }), entryPoint: 'main' }, label: 'casProbe' });
    return true;
  } catch (e) {
    console.warn('[tidemote] atomicCompareExchangeWeak does not compile here; claims take atomicMax instead:', String(e?.message || e).slice(-300));
    return false;
  }
}

// A shader module as the engine writes it, made for the browser one entry point at a time, cut down to what that uses
// (wgslparts.js): stage(s) is a pipeline's stage with the browser's own module in place of this one. Pipelines of one
// entry point share its module (the overrides they set are kept in it), and `made` hears of each new one.
class Shader {
  constructor(device, { code, label }, made) { Object.assign(this, { device, code, label, made }); this.cuts = new Map(); this.byText = new Map(); }
  stage(s, gen = 0) {
    const keep = Object.keys(s.constants || {}).sort(), key = [s.entryPoint, gen, ...keep].join(' ');
    let m = this.cuts.get(key);
    if (!m) {
      this.parts ??= wgslParts(this.code);
      const code = rewritten(this.parts.only([s.entryPoint], keep), s.entryPoint, gen);
      m = this.byText.get(code);
      if (!m) {
        m = this.device.createShaderModule({ code, label: `${this.label} ${s.entryPoint}` });
        this.byText.set(code, m);
        this.made?.(m);
      }
      this.cuts.set(key, m);
    }
    return { ...s, module: m };
  }
}
/** A shader module cut down for each entry point as pipelines are made of it (Shader, cutDesc). */
export const shaderOf = (device, desc, made) => new Shader(device, desc, made);
/** A pipeline's descriptor as the browser takes it: its stages' Shaders made modules (gen: rewritten, wgslparts.js). */
export function cutDesc(desc, gen = 0) {
  const out = { ...desc };
  for (const k of ['compute', 'vertex', 'fragment']) if (out[k]?.module instanceof Shader) out[k] = out[k].module.stage(out[k], gen);
  return out;
}

// --------------------------------------------------------------------- engine
// onProgress(f): the share of the shaders' compile work done (0..1), as each pipeline is ready
// late: return before the pipelines a new world can do without (_later) are ready; until then coarse
// steps are taken as fine ones and the watched cell's mind waits (the page; headless runs wait for all)
// lean: false leaves lifeMain's lean kernels and the lean composite's ice and bubble forms out of the page's second
// wave (the full ones run in their place): where pipelines compile one at a time (Firefox), each is seconds of the
// GPU's queue held for a small saving a frame
// keep: { gens, save(gens), started(compiled) } where Chrome's cache of compiled shaders is to be kept useful between
// visits (_keepShaders); started is told how many of the KEPT shaders a start had to compile
// serial: pipelines compile one at a time (Firefox), so every one before Begin adds its whole time to the wait: what a
// new world needs comes first and everything else once startLate is called, held while lateHold says (_compile)
// drawing: false for a headless run that only steps its world and reads it back: the steps' own kernels compile and
// nothing else, and whatever asks for another throws (_stepsOnly, _needs)
// ticks: with drawing false, the length of every step the run will take, in 1/60 s: the kernels of the other kind of step
// (coarse or fine) are left out too (0: steps of any length)
export async function createEngine(device, format, { hasTimestamps = false, K = {}, onProgress = null, late = false, lean = true, drawing = true, ticks = 0, serial = false, keep = null } = {}) {
  const unknown = Object.keys(K).filter((k) => !(k in DEFAULT_K));
  if (unknown.length) throw new Error(`unknown tunables: ${unknown.join(', ')} (see DEFAULT_K in shaders.js)`);
  const e = new Engine(device, format, hasTimestamps, { ...DEFAULT_K, ...K }, !!late);
  e.drawing = drawing;
  e._onlyTicks = drawing ? 0 : ticks;
  e._leanKernels = lean;
  e._serial = !!late && serial;
  e._keep = late ? keep : null;
  await e._initShaders(onProgress);
  // (the page asks what a module's compile said only once a pipeline of it fails, pipelinesReady: asked first, every
  // module is waited on before any pipeline starts)
  if (!late) {
    const errs = await e.compileErrors();
    if (errs.length) throw new Error('Shader compile failed:\n' + errs.join('\n'));
  }
  await e.pipelinesReady(onProgress);
  if (late && late !== 'manual') e.startLate();
  return e;
}

// Yields at least one compositor frame so Viz SwapBuffers can present the loading animation between heavy GPU
// compile bursts (falls back after 50 ms so background tabs still finish compiling). None in a hidden page, which has
// no frame to keep and whose timers the browser slows to one a second: left behind another window, Firefox sat idle for
// 24 s of a 58 s start between one pipeline and the next (2026-12).
const yieldFrame = () => (globalThis.document?.hidden ? Promise.resolve() : new Promise((r) => {
  let done = false;
  const fin = () => { if (!done) { done = true; r(); } };
  const id = setTimeout(fin, 50);
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => { clearTimeout(id); setTimeout(fin, 0); });
}));

// Runs a bounded pool of async pipeline compile jobs: probes the first job so warm-cache loads pay no stagger
// delay, while cold compiles yield a compositor frame whenever >= 12 ms have elapsed since the last yield. next(idx):
// the next job for the pool's worker idx, or a promise of one, null when there are no more. width(): how many run at once now (a worker past it
// retires when its job is done).
async function runCompilePool(next, width, runJob, aborted = () => false) {
  let lastYield = performance.now(), firstDone;
  const firstProbe = new Promise((r) => { firstDone = r; });
  const worker = async (idx) => {
    if (idx > 0) await Promise.race([firstProbe, yieldFrame()]);
    while (idx < width() && !aborted()) {
      if (performance.now() - lastYield >= 12) {
        await yieldFrame();
        lastYield = performance.now();
        if (aborted()) break;
      }
      const item = await next(idx);
      if (!item) break;
      try { await runJob(item); } finally { firstDone(); }
    }
  };
  await Promise.all(Array.from({ length: width() }, (_, i) => worker(i)));
}
// What a start waits longest for (each 0.4 s to 10 s to compile on an RTX 4070 Ti, December 2026; 3.6 MB of Chrome's 5
// kept), in the order _keepShaders writes them again: the cheapest first, since the first written are the first lost.
const KEPT = ['resolveCount', 'heatMain', 'seaShiftMap', 'fsField', 'fsStone edge', 'fsStone', 'splatMain', 'fsPointSmall+live',
  'matterMain', 'contactGather', 'fsComposite', 'senseMainCoarse', 'bodyTick', 'fsPointRec+tiny', 'listMain', 'fsPointRec+big',
  'fsBridge+live', 'pointPrep', 'lifeMainCoarse'];
// a pipeline that took longer than this (ms) was compiled, not found in the browser's cache
const COMPILED_MS = 300;
// How many pipelines the page compiles at once while its visitor waits. On a desktop half its threads, up to ten (a
// first visit is a few pipelines of several seconds each and dozens of short ones); a machine of few cores keeps some
// for the browser's compositor and the GPU's driver. Once the world runs: two (lateWidth).
export const compileWidth = (cores = globalThis.navigator?.hardwareConcurrency || 4) => (cores >= 12 ? Math.min(10, cores >> 1) : Math.max(2, Math.floor(cores / 3)));

// Pipelines are created async: the browser compiles them in parallel, where created one by one it
// compiles them in turn (an uncached start, 2026-10-23, RTX 4070 Ti on D3D12: 20.7 s in turn, 4.7 s
// in parallel). Their rough compile costs there, in units of about 100 ms, weigh the progress shown
// and order the page's bounded compile pool longest-first.
// Coarse steps' kernels. On the page a world starts on these alone: they take a 1/60 s step exactly as the fine kernels
// do (COARSE in simWGSL), which compile on after it starts (Engine._kernel).
const COARSE_PIPES = ['senseMainCoarse', 'lifeMainCoarse', 'bodyTick', 'bodyArgs'];
const LATE = ['senseMain', 'lifeMain', 'mindMainCoarse', 'rangeMain'];
// What only some visits use, compiled on the page when first reached for (defer's tag, Engine.want), not before: the
// replay of a watched cell's decision, the pipette's bore, a card's portrait, cells drawn without their insides. Chrome
// keeps 6 MiB of compiled shaders between visits and the page has twice that, so each left out is another kept.
const LAZY = new Set(['mind', 'tube', 'studio', 'lean cells']);
// lifeMain lean, fine and coarse (IDLE_* in simWGSL): what is idle across the whole world compiled out, picked step by
// step where the uniforms show it idle (_stepLean); docs/performance.md, Lean step kernels. (senseMain lean ran no
// faster on a Pixel 3.)
const LEAN_PIPES = ['lifeMainLean', 'lifeMainCoarseLean'];
const LEAN_IDLE = { IDLE_HAND: 1, IDLE_DRY: 1, IDLE_RAIN: 1, IDLE_DUCK: 1 };
const COMPILE_COST = {
  lifeMain: 26, lifeMainCoarse: 27, pointPrep: 20, fsPoint: 15, 'fsPointLive+live': 13, 'fsBridge+live': 10,
  fsComposite: 11, 'fsPointRec+big': 9, senseMain: 10, senseMainCoarse: 10, listMain: 8, 'fsPointRec+tiny': 7,
  fsLoupe: 27, lifeMainCoarseLean: 24, mindMainCoarse: 22, lifeMainLean: 17, mindMain: 15, 'fsTubeLive+live': 13,
  pointPrepBare: 11, fsIce: 8, fsField: 6, bodyTick: 6, matterMain: 5, fsStone: 5, 'fsStone edge': 4,
  'fsFlagellum+live': 4, 'fsEvent+live': 4,
};


// how long the sea's wind takes to turn toward the tide's drift (simulated seconds, its time constant)
const SEA_WIND_EASE = 30;
// the sea's uniforms (SEA_WGSL's SeaU): the cascades, the systems, wave, clock, shape, seed, and the layers turned
const SEA_U_BYTES = 16 * (SEA_CASCADES + SEA.systems.length + 4 + SEA_LAYERS);
// how long a frame works out a new floor for (ms; shiftFloor)
const FLOOR_MS = 2;

// the real-time clock's period on the GPU (= SIM_WRAP in ANIM_WGSL, which the sway pass corrects for)
const REAL_WRAP = 4096;
// the fastest the cells' own motion runs, in times real time (_animTick)
const ANIM_RATE_MAX = 4;
// the world units past a view's edge that are still moved in between steps (lerpApply): every bond, contact, bud and
// partner drawn from what is in view reaches no further
const LERP_MARGIN = 3;
// pixels a world unit times a step's seconds below which frames between steps draw the step's end: there the 99.9th
// percentile of particles' speeds (0.4 units/s) moves 0.05 px a step, the fastest (2.2) under 0.3
const LERP_PX = 1 / 8;

// The draw's view uniforms (struct View in DRAW_WGSL) into data (VIEW_BYTES): the view (cam, its size in pixels W × H,
// dpr, the real time, the selected cell, whether cells show their insides, culled, splat, lit, split) and the world it shows
// (w: its grid, the exposure, the focus, the pool's level, interiors, the tide and its phases, the season, the open
// water's light, the sky, the simulated clock, the hand's lamp; crumble: how long ago in sim time the stone cache the view is
// served from was drawn and lit, its last eight lightings newest first, for grains crumbling, crumbleAt; none where stone is
// drawn every frame; bond: the kind every bond is drawn as, K.bondLook). Engine._writeView, and the card page's studio.
export function viewWords(data, K, { cam, W, H, dpr, time, anim = time, selId, detail = true, culled = false, splat = 0, lit = false, split = false, crumble = null, trails = 0, few = false }, w) {
  const ppu = cam.ppu;
  // a cell keeps one world size at every zoom, so zooming in only resolves it
  const pointSize = Math.max(1.1 * dpr, 0.085 * ppu);
  const perArea = K.density / (ppu * ppu);
  const overlapAll = perArea * pointSize * pointSize * 0.5;
  const lineCov = (K.density * 0.25 * dpr) / ppu;
  const v = new Float32Array(data);
  const vu = new Uint32Array(data);
  v[0] = cam.x; v[1] = cam.y; v[2] = w.grid[0]; v[3] = w.grid[1];
  v[4] = W; v[5] = H; v[6] = ppu; v[7] = pointSize;
  v[8] = 0.95 * w.exposure;
  v[9] = (0.55 / (1 + lineCov * 0.6)) * w.exposure;
  v[10] = K.linkR; v[11] = time; vu[12] = selId >>> 0;
  v[13] = (0.075 / (1 + overlapAll * 0.9)) * w.exposure;
  const f = w.focus;
  vu[14] = f.on; vu[15] = f.roleMask; vu[16] = f.stateMode; v[17] = f.mute; vu[18] = f.memberKind; vu[19] = f.memberN;
  vu[20] = detail ? 1 : 0;
  vu[21] = culled ? 1 : 0;
  v[22] = splat;
  v[23] = K.tightFrom;
  v[24] = w.level;
  // the world's light, as the composite shows it, for silt's sparkle (sunAt), none in views shown unlit (1); trails kept
  // (the fraction of a 60 Hz frame, 0 for none: the high half a frame's share of them, fsPointLive)
  // (few: the main view's cells listed for two pipelines alone, pointPrep)
  vu[25] = ((lit ? 1 : 0) | (few ? 2 : 0) | (trails > 0 ? Math.round((1 - trails) * 65535) * 65536 : 0)) >>> 0;
  // the radius from which listMain gives cells their insides (none when the tuner leaves them out); split: below 0, a
  // view without listMain whose cells are drawn without their insides but a new species' sparkle (_drawScene)
  v[26] = split ? -1 : w.interiors ? 6.5 : 1e9;
  v[27] = K.tightSpan;
  v.set(w.tide, 28); v.set(w.tidePh, 44);
  v[48] = w.season; v[49] = w.ambient; v[50] = w.sky; v[51] = w.t;
  v.set(w.hand.subarray(0, 4), 52);
  v.fill(1e9, 56, 72);
  if (crumble) v.set(crumble, 56); else v[56] = -1;
  // bonds: the kind every bond is drawn as (K.bondLook), below 0 each species' own (bondKind in DRAW_WGSL)
  // (73, 74: a jelly envelope's field's stamp and tiles across, written apart by Engine._jellyField; w: the times the
  // simulation's clock has wrapped, a u32, for a stalk's beat across a wrap: stalkFold in DRAW_WGSL)
  v[72] = K.bondLook ?? -1; vu[73] = 0; vu[74] = 0; vu[75] = (w.wraps ?? 0) >>> 0;
  // the needle pressed into the water: its point, and its shaft's way and length in the water (zero when not pressed:
  // the hand's words, Hand.needle), where a jelly opens about it (vsJellyField's NEEDLE_II)
  v.set(w.hand.subarray(28, 32), 76);
  // the simulation's clock at the last step's end (sim.time), and the moment drawn against it (a jelly's burst drawn
  // smoothly between its clock's counts: tearDrawn)
  v[80] = w.simT ?? 0; v[81] = w.shownLag ?? 0;
  // the cells' own motion's clock (Engine._animTick; real time where none is kept)
  v[82] = anim;
  // the moment drawn on the records' clock (View.simRec, eatenOf)
  v[83] = w.simRec ?? 0;
}

/** Seamless 64x64 RGBA8 tileable noise (R: N1, GB: analytical 2D gradient of N1, A: N2) for DRAW_WGSL cell interiors. */
export function makeNoiseTex(d) {
  const S = 64, P1 = 8, P2 = 16;
  let st = 0x9e3779b9;
  const rnd = () => { st = (st + 0x6d2b79f5) | 0; let t = Math.imul(st ^ (st >>> 15), 1 | st); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const g1 = Float32Array.from({ length: P1 * P1 }, rnd);
  const g2 = Float32Array.from({ length: P2 * P2 }, rnd);
  const samp = (g, P, x, y) => {
    const fx = x * P / S, fy = y * P / S, ix = Math.floor(fx), iy = Math.floor(fy);
    const tx = fx - ix, ty = fy - iy, ux = tx * tx * (3 - 2 * tx), uy = ty * ty * (3 - 2 * ty);
    const x0 = ix % P, x1 = (x0 + 1) % P, y0 = iy % P, y1 = (y0 + 1) % P;
    const a = g[y0 * P + x0], b = g[y0 * P + x1], c = g[y1 * P + x0], e = g[y1 * P + x1];
    return (a + (b - a) * ux) * (1 - uy) + (c + (e - c) * ux) * uy;
  };
  const n1 = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) n1[y * S + x] = samp(g1, P1, x, y);
  const px = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    const gx = Math.max(-1, Math.min(1, (n1[y * S + ((x + 1) & 63)] - n1[y * S + ((x + 63) & 63)]) * 5));
    const gy = Math.max(-1, Math.min(1, (n1[((y + 1) & 63) * S + x] - n1[((y + 63) & 63) * S + x]) * 5));
    px[i * 4] = Math.round(n1[i] * 255);
    px[i * 4 + 1] = Math.round((0.5 + 0.5 * gx) * 255);
    px[i * 4 + 2] = Math.round((0.5 + 0.5 * gy) * 255);
    px[i * 4 + 3] = Math.round(samp(g2, P2, x, y) * 255);
  }
  const tex = d.createTexture({ size: [S, S], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST, label: 'dfNoise' });
  d.queue.writeTexture({ texture: tex }, px, { bytesPerRow: S * 4 }, [S, S]);
  const sampler = d.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat' });
  return { tex, view: tex.createView(), sampler };
}

// The engine's state that a frame moves on by itself with nothing changed (src/still.js: a still world's frames are made
// from all the rest, compared): its clocks and counts, what it fills for the GPU from the rest, and its readbacks. A new
// field is compared unless it is named here, so one forgotten keeps a paused world drawing (tools/still-check.mjs says
// which); one named here that does change the picture would leave it standing.
export const FRAME_OWN = {
  device: 1, noteLayer: 1, // (the notes ask for frames while they show)
  // its clocks and counts
  _animAt: 1, _iceT: 1, _seaReal: 1, _seaSkip: 1, _gatherN: 1, _gatherT: 1, _jellyStamp: 1, accIdx: 1, fxFade: { t: 1 }, _mindFrames: 1, _noteFrames: 1,
  // the camera it drew last, and what it wrote for the GPU, all worked out from the rest and the time
  lastCam: 1, viewData: 1, viewDataL: 1, viewDataS: 1, viewDataC: 1, postData: 1, flagData: 1, eventData: 1, microData: 1, simData: 1, simF: 1, simU: 1, ringData: 1, seaData: 1,
  // readbacks on their way, and the water's bend read back for the page's overlays
  timing: 1, censusStage: 1, pickStage: 1, trackStage: 1, watchStage: 1, mindStage: 1, noteStage: 1, listenStage: 1, surveyStage: 1, takeStage: 1, shiftRead: 1, seaShifts: 1, _shiftPending: 1, trackSeen: 1,
  // a profile's (a frame that is timed is drawn, but is no change: rests' must), and the count of what has compiled
  passProfile: 1, onPassTimes: 1, _prof: 1, lastPassNames: 1, _compiled: 1,
  // the shaders' sources and the pipelines' descriptions, thousands of words that never change (a pipeline that lands is
  // a field of its own)
  modules: 1, simModule: 1, pickModule: 1, listenModule: 1, watchModule: 1, surveyModule: 1, noteModule: 1, flagModule: 1, eventModule: 1, drawModule: 1, postModule: 1, microModule: 1, cpDefs: 1, _cpRes: 1, _later: 1, _lazy: 1,
  compParts: { desc: 1, part: 1 },
};

class Engine {
  constructor(device, format, hasTimestamps, K, late = false) {
    this.device = device;
    this.format = format;
    this.K = K;
    // particles a cell weighs in a crowd per step (the page's Neighbors setting); a uniform, so it changes live
    this.maxScan = K.maxScan;
    this.capacity = 0;
    this.count = 0;
    this.grid = [3, 3];
    this.simTime = 0;
    this.frameNo = 0;
    this.tick = 0; // 1/60 s ticks simulated: one a step, more a coarse step (the meal cadence counts them)
    this.ticks = 1;
    this.worldGeneration = 0;
    this.season = 1;
    this.abio = 0;
    this.ambient = 0.17;
    // the water's background temperature: the climate's (temp, eased), an excursion (heat wave or cold
    // snap) on top, and the tide's season (tbg)
    this.temp = 16;
    this.excursion = 0;
    this.tide = new Float32Array([1, 1, 0.021, 1, 2, -1, -0.017, 1, -1, 3, 0.013, 0.7, 1, -2, 0.011, 0]);
    this.tidePh = Float32Array.from(TIDE_PHASE);
    this.seedValue = 1;
    this.censusEvery = 20;
    this.settings = { trails: 0.45, links: true, nodes: true, bloom: 0.012, exposure: 1.0, tide: 0, heat: 1, bands: 0, optics: 1, specks: true, lod: true };
    // The dressing the page's tuner picks (src/tuner.js; Settings → Performance), on top of the viewer's settings,
    // never saved into them: how often the sea is turned (frames between, 0: no sea), how often a grid cell searches for
    // its cells' contacts (frames between: contactGather), bloom and specks allowed, and how often the stone is lit again while the world runs (seconds).
    // haze: the heat haze over warm water allowed; microscope: the optics and the look (about half the composite)
    // interiors: cells drawn large show their insides, in the main view, the loupe and the live close-up (false: the
    // lean pipeline for every cell, outlines, walls and tissue kept)
    this.fx = { seaEvery: 1, contactsEvery: 2, bloom: true, specks: true, stoneEvery: STONE_EVERY, haze: true, microscope: true, interiors: true, iceScale: 1 };
    // (bloom, the sea and the microscope's optics and look fade in and out over a second or so as fx turns them, never
    // flipping: _fadeFx; the close-up keeps the look whole, so a card's portrait never has it faded)
    this.fxFade = { bloom: 1, sea: 1, look: 1, t: null };
    this.simData = new ArrayBuffer(912);
    // the viewer's hand (docs/hand.md; the page's src/hand.js sets it): Hand in simWGSL, its words as floats and
    // as ids. Zero, its ids NONE, in every headless run.
    this.hand = new Float32Array(116);
    this.handU = new Uint32Array(this.hand.buffer);
    this.handU.fill(0xffffffff, 20, 22);
    // the pool (docs/catastrophes.md), set by the climate: the water level (a quantile of the floor's relief; 1: all
    // wet), rain (0..1), the sky (light ×), how fast it is drying (0..1), the currents' strength, floating duckweed
    // (center, length, darkness; angle, seed, width) and up to four raindrops' ring waves (center, time, strength)
    this.level = 1; this.rain = 0; this.sky = 1; this.evap = 0; this.turb = 1; this.frost = 0; this.freezing = 0; this.frostNight = 0; this.mudRain = 0; this.parch = 0;
    this.duck = new Float32Array(8); this.drops = new Float64Array(16); // their times absolute (the GPU's are on its wrapped clock)
    this.relief = null;
    this.rock = new Float32Array(4);
    this.simF = new Float32Array(this.simData);
    this.simU = new Uint32Array(this.simData);
    // the stretch of world the annotations mark (sim.watch: corner, size; size 0 none)
    this.watchRect = new Float32Array(4);
    this.watchEv = 0xffffffff; // which events (bit NOTE_EV index) the steps write there
    this.watchBites = 0xffffffff; // and the share of bites (of 2^32)
    this.noteGrid = new Float32Array(3); // the corner and side of the squares of water the annotations read (NOTE_TG)
    this.waves = new Float32Array(16);
    this.viewData = new ArrayBuffer(VIEW_BYTES);
    this.viewDataL = new ArrayBuffer(VIEW_BYTES);
    this.viewDataC = new ArrayBuffer(VIEW_BYTES); // the stone cache's view (_stoneStale)
    // (after the sea's: the hand's lamp, the warm stage's lens, the instrument)
    this.postData = new Float32Array(POST_WORDS);
    // the look (src/look.js): its words, set by the page (all 0: the bare view)
    this.look = new Float32Array(LOOK_WORDS);
    // the display the canvas is shown on (docs/hdr.md), set by the page: its headroom (the brightest it shows over SDR
    // white: 1 for SDR), how far saturated colors reach toward the wide gamut's edge, and whether the canvas is in
    // Display P3 (Post.display)
    this.display = { peak: 1, wide: 0, p3: false };
    // the warm stage's or cold probe's lens (center, radius, 1 shown), set by the page: the thermal camera inside the
    // tool's reach
    this.lens = new Float32Array(4);
    // where the view is in focus, as a share of its width and height, set by the page: the point the waves' blur is
    // measured from (lensScene)
    this.focusAt = new Float32Array([0.5, 0.5]);
    // the instrument in hand seen in the water (set by the page): its tip, its shaft's way; its kind (1 the needle,
    // 2 the pipette, 3 the cold probe, 4 Touch's rod; 0 none), how far it is in focus (0 raised over the water, 1 in
    // it), its frost, the rod's radius
    this.tool = new Float32Array(8);
    this.focus = { on: 0, roleMask: 7, stateMode: 0, mute: 0.16, memberKind: 0xffffffff, memberN: 0 };
    this.viewDataS = new ArrayBuffer(VIEW_BYTES);
    this.onGpuTime = null;
    this.onCensus = null;
    this.pickReq = null;
    // Up to two particles followed every frame (the page's selection and the auto camera's subject).
    this.trackId = 0xffffffff;
    this.trackId2 = 0xffffffff;
    // each tracking slot's last sighting, to look for it near there first
    this.trackSeen = [null, null];
    this.onTrack = null;
    // The selected cell's mind (mindMain), replayed every `mindEvery` frames while mindId is set.
    this.mindId = 0xffffffff;
    this.mindEvery = 6;
    this.onMind = null;
    this._mindFrames = 0;
    this.lastCam = null;
    this.focusVer = 0; // (_stoneStale)
    this.accIdx = 0;
    this.size = [0, 0];
    this.b = {};

    const d = device;
    const b = this.b;
    b.sim = d.createBuffer({ size: 912, usage: U.UNIFORM | U.COPY_DST });
    // each substep's index (bodyTick), one 256-byte slot apiece, for steps of up to SUB_TICKS ticks
    b.subU = d.createBuffer({ size: SUB_TICKS * 256, usage: U.UNIFORM | U.COPY_DST });
    for (let k = 0; k < SUB_TICKS; k++) d.queue.writeBuffer(b.subU, k * 256, new Uint32Array([k]));
    b.subArgs = d.createBuffer({ size: 16, usage: U.STORAGE | U.INDIRECT });
    // the heat field: the water's temperature per cell, the pool's floor (each cell's relief quantile,
    // src/geography.js), the order a frost freezes it in, its ice, how many cells hold ice (THERMAL_WORDS,
    // shaders.js); and heatMain's next temperatures and ice
    // (then the ice as drawn, ICE_SHOWN, past what saves keep)
    b.thermal = d.createBuffer({ size: ICE_WORDS * 4, usage: U.STORAGE | U.COPY_DST | U.COPY_SRC });
    b.iceShowU = d.createBuffer({ size: 16, usage: U.UNIFORM | U.COPY_DST });
    b.iceArgs = d.createBuffer({ size: 12, usage: U.STORAGE | U.INDIRECT });
    // the tiles of the water holding ice and hot water after the last step, and ice still drawn (TILES; heatMain,
    // iceShowMain, compPick): never saved, a step makes them again
    b.heatTiles = d.createBuffer({ size: 2 * TILES * 4, usage: U.STORAGE | U.COPY_DST });
    b.heatNext = d.createBuffer({ size: 2 * MAX_CELLS * 4, usage: U.STORAGE | U.COPY_SRC });
    b.simRing = d.createBuffer({ size: SIM_STRIDE * MAX_STEPS, usage: U.COPY_SRC | U.COPY_DST });
    this.ringData = new ArrayBuffer(SIM_STRIDE * MAX_STEPS);
    b.view = d.createBuffer({ size: VIEW_BYTES, usage: U.UNIFORM | U.COPY_DST });
    b.viewL = d.createBuffer({ size: VIEW_BYTES, usage: U.UNIFORM | U.COPY_DST });
    b.viewS = d.createBuffer({ size: VIEW_BYTES, usage: U.UNIFORM | U.COPY_DST });
    b.viewC = d.createBuffer({ size: VIEW_BYTES, usage: U.UNIFORM | U.COPY_DST });
    b.stoneXf = d.createBuffer({ size: 16, usage: U.UNIFORM | U.COPY_DST });
    // the bands of depth the grains are drawn in, from the top of the pile down (cobbleZ runs 0.27 to 0.76; framboids
    // and the selected grain above), and one taking all of them for the edges
    b.stoneBands = [[0.62, 2], [0.52, 0.62], [0.43, 0.52], [-1, 0.43], [-1, 2]].map((band) => {
      const u = d.createBuffer({ size: 16, usage: U.UNIFORM | U.COPY_DST });
      d.queue.writeBuffer(u, 0, new Float32Array([...band, 0, 0]));
      return u;
    });
    // (and each species' bonds' kind from BOND_SP_AT: bondKinds in DRAW_WGSL)
    b.focus = d.createBuffer({ size: (BOND_SP_AT + MAXK) * 4, usage: U.STORAGE | U.COPY_DST });
    b.post = d.createBuffer({ size: POST_WORDS * 4, usage: U.UNIFORM | U.COPY_DST });
    b.postPlain = d.createBuffer({ size: POST_WORDS * 4, usage: U.UNIFORM | U.COPY_DST });
    // the sea (SEA_WGSL, src/sea.js): its uniforms, and every cascade's slope and displacement, then their heights,
    // mipmapped (its amplitudes and working buffer are made with the first frame: _seaBuffers)
    b.seaU = d.createBuffer({ size: SEA_U_BYTES, usage: U.UNIFORM | U.COPY_DST });
    this.seaTex = d.createTexture({ size: [SEA_N, SEA_N, SEA_LAYERS], format: 'rgba16float', mipLevelCount: Math.log2(SEA_N) + 1,
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING, label: 'sea' });
    this.seaView = this.seaTex.createView({ dimension: '2d-array' });
    this.seaSampler = d.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 8 });
    this.seaData = new ArrayBuffer(SEA_U_BYTES);
    this._seaOn = false;
    // the sea's tunables (src/seatune.js; Settings → Display sets its height and pace): its look, its pace, calm
    // water's share of a storm's, its waves (seaRebuild after changing those)
    this.seaTune = seaTuneDefaults(SEA);
    this.seaSpec = seaSpecOf(SEA, this.seaTune);
    this._seaVer = 0;
    b.loupeU = d.createBuffer({ size: 32, usage: U.UNIFORM | U.COPY_DST });
    b.pickU = d.createBuffer({ size: 48, usage: U.UNIFORM | U.COPY_DST });
    // per grid cell: its matter, then its living
    b.counts = d.createBuffer({ size: 2 * MAX_CELLS * 4, usage: U.STORAGE | U.COPY_DST });
    b.stoneGrid = d.createBuffer({ size: MAX_CELLS * 4, usage: U.STORAGE | U.COPY_DST });
    // each grid cell's first particle (and one past the last); then each one's living count
    b.cellStart = d.createBuffer({ size: (2 * MAX_CELLS + 1) * 4, usage: U.STORAGE });
    b.blockSums = d.createBuffer({ size: (MAX_CELLS / 256) * 4, usage: U.STORAGE });
    b.genomes = d.createBuffer({ size: MAXK * G_BYTES, usage: U.STORAGE | U.COPY_DST | U.COPY_SRC });
    b.frameCtr = d.createBuffer({ size: 48, usage: U.STORAGE | U.INDIRECT | U.COPY_SRC | U.COPY_DST });
    b.bridgeDraw = d.createBuffer({ size: 16, usage: U.INDIRECT | U.COPY_DST });
    d.queue.writeBuffer(b.bridgeDraw, 0, new Uint32Array([30, 0, 0, 0]));
    b.pickOut = d.createBuffer({ size: PICK_BYTES, usage: U.STORAGE | U.COPY_SRC | U.COPY_DST });
    // tracking has its own uniforms and output per slot, so both slots and a pick share a frame
    b.trackU = [0, 1].map(() => d.createBuffer({ size: 48, usage: U.UNIFORM | U.COPY_DST }));
    b.trackOut = [0, 1].map(() => d.createBuffer({ size: 56 + PICK_WORDS * 4, usage: U.STORAGE | U.COPY_SRC | U.COPY_DST }));
    // the full scan's workgroups, none once the search near where it was expected found it (trackArgs)
    b.trackArgs = [0, 1].map(() => d.createBuffer({ size: 12, usage: U.STORAGE | U.INDIRECT }));
    // watching: up to WATCH_MAX particles found by id every frame (the page sets this.watch to them, each
    // { id, x, y, vx, vy, t } where last seen, to look near there first)
    b.watchU = d.createBuffer({ size: 16 + WATCH_MAX * 20, usage: U.UNIFORM | U.COPY_DST });
    b.watchArgs = d.createBuffer({ size: 12, usage: U.STORAGE | U.INDIRECT | U.COPY_SRC });
    b.watchOut = d.createBuffer({ size: WATCH_MAX * 20, usage: U.STORAGE | U.COPY_SRC | U.COPY_DST });
    // (and after them, the full scan's workgroups: whether it ran)
    this.watchStage = [0, 1, 2, 3].map(() => ({ buf: d.createBuffer({ size: WATCH_MAX * 20 + 4, usage: U.COPY_DST | U.MAP_READ }), busy: false }));
    this.watch = [];
    // ids a full scan didn't find (died since they sang): ids aren't reused, so they aren't looked for again
    this.watchGone = new Set();
    this.onWatch = null;
    b.mind = d.createBuffer({ size: MIND_BYTES, usage: U.STORAGE | U.COPY_SRC | U.COPY_DST });
    this.mindStage = [0, 1].map(() => ({ buf: d.createBuffer({ size: MIND_BYTES, usage: U.COPY_DST | U.MAP_READ }), busy: false }));
    b.listenU = d.createBuffer({ size: 128, usage: U.UNIFORM | U.COPY_DST });
    b.listen = d.createBuffer({ size: LISTEN_BYTES, usage: U.STORAGE | U.COPY_SRC | U.COPY_DST });
    this.listenStage = [0, 1, 2].map(() => ({ buf: d.createBuffer({ size: LISTEN_BYTES, usage: U.COPY_DST | U.MAP_READ }), busy: false }));
    // The soundtrack's ears (see LISTEN_WGSL). Off until the page sets { every, keep[8], vscale }.
    this.listen = null;
    this.onListen = null;
    this._listenFrames = 0;
    this._listenSim = null;
    // The scans' windows tile the simulated time: each counts an event whose age is under the time since the last
    // scan, give or take half a step (the shortest since the step before the window: _listenDt, _surveyDt), as an
    // event made before its step's aging is already a step old at the scan and one made after it is not (LISTEN_WGSL)
    this._listenDt = this._surveyDt = Infinity;
    b.surveyU = d.createBuffer({ size: 48, usage: U.UNIFORM | U.COPY_DST });
    b.survey = d.createBuffer({ size: SURVEY_BYTES, usage: U.STORAGE | U.COPY_SRC | U.COPY_DST });
    this.surveyStage = [0, 1].map(() => ({ buf: d.createBuffer({ size: SURVEY_BYTES, usage: U.COPY_DST | U.MAP_READ }), busy: false }));
    // The annotations' eyes (docs/annotations.md): the stretch of world they mark (its corner and size, world units; size 0:
    // none), where the steps write each event in it (NOTE_WGSL's ring, in the ledger); and the view's cells, read
    // every `every` frames while the page sets this.notes = { every, cap }. Off (null) until then; onNotes hears each.
    b.noteU = d.createBuffer({ size: 64, usage: U.UNIFORM | U.COPY_DST });
    b.noteOut = d.createBuffer({ size: (NOTE_HEAD + NOTE_CAP * NOTE_REC) * 4, usage: U.STORAGE | U.COPY_SRC | U.COPY_DST });
    this.noteStage = [0, 1].map(() => ({ buf: d.createBuffer({ size: (NOTE_HEAD + NOTE_CAP * NOTE_REC + NOTE_WORDS) * 4, usage: U.COPY_DST | U.MAP_READ }), busy: false }));
    this.notes = null;
    this.onNotes = null;
    this._noteFrames = 0;
    this._noteLast = 0;
    this._noteKeep = 1;
    // The auto camera's survey of the whole world (see SURVEY_WGSL). Off until the page sets { every }.
    this.survey = null;
    this.onSurvey = null;
    this._surveyFrames = 0;
    this._surveySim = null;

    this._hasTimestamps = hasTimestamps;
    this._late = late;
  }

  async _initShaders(onProgress) {
    const d = this.device, b = this.b, K = this.K, format = this.format, late = this._late, hasTimestamps = this._hasTimestamps;
    if (late) onProgress?.(0);
    // every pipeline below is a promise until pipelinesReady() puts the pipeline in its place; on the page (late),
    // descriptors are queued here and launched through a concurrency-capped pool in pipelinesReady() so CrGpuMain
    // and Viz SwapBuffers are never starved by a burst of dozens of simultaneous shader compilations
    this._pipes = [];
    // (never drawing: the kernels of the run's steps and of the seeding, not the watched cell's replay or the pipette's)
    const spare = (name) => /^(mind|inject)/.test(name)
      || (this._onlyTicks === 1 ? /^body|Coarse/.test(name) : this._onlyTicks > 1 && /^(sense|life)Main(Lean)?$/.test(name));
    const enqueue = (desc, compute) => {
      if (!this.drawing && (desc.compute?.module !== this.simModule || spare(desc.label))) return null;
      const w = COMPILE_COST[desc.label] ?? 1.5;
      if (!late) {
        const pr = compute ? d.createComputePipelineAsync(cutDesc(desc)) : d.createRenderPipelineAsync(cutDesc(desc));
        this._pipes.push({ pr, w });
        return pr;
      }
      let resolve, reject;
      const pr = new Promise((res, rej) => { resolve = res; reject = rej; });
      pr.catch(() => {});
      this._pipes.push({ desc, compute, pr, resolve, reject, w });
      return pr;
    };
    const cPipe = (desc) => enqueue(desc, true);
    const rPipe = (desc) => enqueue(desc, false);
    // The page (late): the pipelines a first frame can do without (the loupe, the close-up, the pipette's bore, cells'
    // insides and bridges, the full composite, the specks) compile in a second wave once the first is ready, two at a
    // time (_compileLate), each landing in place (set) with its bind groups (_rebindLate); until one lands what uses
    // it waits or makes do. Started together they took a Pixel 11 Pro 21 s to compile, its loupe's last; a Pixel 3's
    // GPU process grew by 400 MB compiling them. Headless runs compile everything first.
    // (first: ahead of the rest, in the order deferred: what the loupe needs, the first late thing a visitor reaches for;
    // need: what a world's first moments show, which the page's Begin waits for: _compileLate's late.need)
    // (tag: what is asked for by want, so a thing the viewer reaches for is compiled though the rest is held: lateHold)
    // Where pipelines compile one at a time (serial) those needed are the first wave's too, compiled before the GPU is
    // measured, as a compile holds every frame behind it.
    this._later = [];
    const serial = this._serial;
    let firsts = 0;
    // (desc may be a function of the canvas's format, for a pipeline that draws into the canvas: _compileLate makes it
    // for the format the canvas has when it compiles, which prepareFormat may have changed since)
    const defer = (desc, compute, set, first = false, need = first, tag = null) => {
      if (!late || (serial && need)) { const dsc = typeof desc === 'function' ? desc(format) : desc; return compute ? cPipe(dsc) : rPipe(dsc); }
      const job = typeof desc === 'function' ? { descOf: desc } : { desc };
      this._later.splice(first ? firsts++ : this._later.length, 0, { ...job, compute, set, need, tag });
      return null;
    };
    const dp4a = !!globalThis.navigator?.gpu?.wgslLanguageFeatures?.has('packed_4x8_integer_dot_product');
    // Apple's GPUs run lifeMain, register-bound, a quarter faster in workgroups of 256 than of 128 (an M1,
    // 2026-11-04: 3.8 → 2.9 ms in a 78k world; 64 and 32 between; docs/performance.md, Apple; measured before the
    // scan became senseMain)
    const apple = d.adapterInfo?.vendor === 'apple';
    const lifeWG = apple ? 256 : 128;
    // each is cut down to what a pipeline's entry point uses as the pipeline is made (cutDesc); every module so made,
    // for compileErrors
    const shader = (desc) => shaderOf(d, desc, (m) => this.modules.push(m));
    this.modules = [];
    const cas = await casWorks(d);
    this.simModule = shader({ code: simWGSL(K, { dp4a, lifeWG, cas }), label: 'sim' });
    this.pickModule = shader({ code: PICK_WGSL, label: 'pick' });
    this.listenModule = shader({ code: LISTEN_WGSL, label: 'listen' });
    this.watchModule = shader({ code: WATCH_WGSL, label: 'watch' });
    this.surveyModule = shader({ code: SURVEY_WGSL, label: 'survey' });
    this.noteModule = shader({ code: NOTE_WGSL, label: 'note' });
    this.drawModule = shader({ code: DRAW_WGSL, label: 'draw' });
    // coarse steps drawn in between (LERP_WGSL): this.lerp is how far along the last step to draw the world, or null
    const lerpModule = shader({ code: LERP_WGSL, label: 'lerp' });
    this.cpLerp = cPipe({ layout: 'auto', compute: { module: lerpModule, entryPoint: 'lerpApply' }, label: 'lerpApply' });
    this.cpLerpBack = cPipe({ layout: 'auto', compute: { module: lerpModule, entryPoint: 'lerpRestore' }, label: 'lerpRestore' });
    this.lerp = null;
    // a step's second half owed (frame's split): the next frame, or anything that reads the world, runs it first
    this.halfOwed = false;
    // the lean step kernels taken where the uniforms allow (false: always the full ones, as tools/leancheck.mjs compares),
    // and whether the last step took them
    this.leanSteps = true;
    this.leanRan = false;
    this._lerpN = 0;
    this._lerpOk = false;
    // culling for the main view, the loupe and the specimen (CULL_WGSL): uniforms, segments, draw arguments
    const cullModule = shader({ code: CULL_WGSL, label: 'cull' });
    this.cpCull = cPipe({ layout: 'auto', compute: { module: cullModule, entryPoint: 'cullRows' }, label: 'cullRows' });
    this.cull = [0, 1, 2].map(() => {
      const u = d.createBuffer({ size: 32, usage: U.UNIFORM | U.COPY_DST });
      const segs = d.createBuffer({ size: CULL_SEGS * 8, usage: U.STORAGE });
      const args = d.createBuffer({ size: 64, usage: U.STORAGE | U.INDIRECT });
      return { u, segs, args, bg: null };
    });
    // particles are in grid-cell order (cellStart valid) once a step has sorted them
    this.sorted = false;
    b.inbondU = d.createBuffer({ size: 80, usage: U.UNIFORM | U.COPY_DST });
    const inbond = shader({ code: INBOND_WGSL, label: 'inbond' });
    this.cpInbond = ['inbondReset', 'inbondGather', 'contactGather'].map((entryPoint) => cPipe({ layout: 'auto', compute: { module: inbond, entryPoint }, label: entryPoint }));
    this.cpCarry = cPipe({ layout: 'auto', compute: { module: inbond, entryPoint: 'touchCarry' }, label: 'touchCarry' });
    // physics-based low-Reynolds-number flagella (compute solver + tapered Catmull-Rom ribbon pass)
    this.flagModule = shader({ code: FLAGELLA_WGSL, label: 'flagella' });
    this.cpFlagella = cPipe({ layout: 'auto', compute: { module: this.flagModule, entryPoint: 'flagellaStep' }, label: 'flagellaStep' });
    b.flagU = d.createBuffer({ size: 192, usage: U.UNIFORM | U.COPY_DST });
    b.flagella = d.createBuffer({ size: FLAG_SLOTS * FLAG_BYTES, usage: U.STORAGE | U.COPY_DST | U.COPY_SRC });
    b.flagList = d.createBuffer({ size: FLAG_MAX_DRAW * 16, usage: U.STORAGE });
    b.flagArgs = d.createBuffer({ size: 16, usage: U.STORAGE | U.INDIRECT | U.COPY_DST });
    this.flagData = new ArrayBuffer(192);
    this._flagOn = false;
    this._flagGen = -1;
    // procedural biological interaction & death FX (EVENT_WGSL: reads in-view ledger events, injects Sway impulses, draws darkfield FX)
    this.eventModule = shader({ code: EVENT_WGSL, label: 'eventFx' });
    this.cpEventSync = cPipe({ layout: 'auto', compute: { module: this.eventModule, entryPoint: 'eventSync' }, label: 'eventSync' });
    b.eventU = d.createBuffer({ size: 32, usage: U.UNIFORM | U.COPY_DST });
    b.evPool = d.createBuffer({ size: EVFX_MAX * EVFX_BYTES, usage: U.STORAGE | U.COPY_SRC });
    b.evState = d.createBuffer({ size: 16, usage: U.STORAGE });
    this.eventData = new ArrayBuffer(32);
    this._fxWatch = new Float32Array(4);
    this._evOn = false;
    this._evGen = -1;
    // the shape atlas (DRAW_WGSL): each species slot's bodies baked into a tile of SHAPE_TILE² texels, SHAPE_COLS
    // tiles a row (16 MB); the slots to bake each frame and the serial each was baked for
    this.shapeTex = d.createTexture({ size: [SHAPE_TILE * SHAPE_COLS, SHAPE_TILE * Math.ceil(MAXK / SHAPE_COLS)], format: 'rgba8snorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING, label: 'shapes' });
    this.shapePlansTex = d.createTexture({ size: [SHAPE_COLS, Math.ceil(MAXK / SHAPE_COLS)], format: 'r32uint', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING, label: 'shapePlans' });
    this.shapeSampler = d.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    this.noise = makeNoiseTex(d);
    b.shapeList = d.createBuffer({ size: (1 + MAXK) * 4, usage: U.STORAGE | U.COPY_DST });
    b.shapeArgs = d.createBuffer({ size: 12, usage: U.STORAGE | U.INDIRECT | U.COPY_DST });
    b.shapeBaked = d.createBuffer({ size: MAXK * 4, usage: U.STORAGE | U.COPY_DST });
    this._shapeGen = -1;
    // the pipette's bore drawn as cells (setTube): its own parts and genomes
    b.tubeParts = d.createBuffer({ size: TUBE_N * P_BYTES, usage: U.STORAGE | U.COPY_DST });
    b.tubeGenomes = d.createBuffer({ size: (FIRST_LIFE + TUBE_K) * G_BYTES, usage: U.STORAGE | U.COPY_DST });
    this.tubeN = 0;
    // a mini-card's portrait drawn alone (setStudio): its cells and genome
    b.studioParts = d.createBuffer({ size: STUDIO_N * P_BYTES, usage: U.STORAGE | U.COPY_DST });
    b.studioGenomes = d.createBuffer({ size: (FIRST_LIFE + 1) * G_BYTES, usage: U.STORAGE | U.COPY_DST });
    this.studioN = 0;
    // and its bonds, drawn by the world's bonds' pass (vsBridge) over these in place of the world's: the bonds each cell
    // keeps (intent), its cells in order (livingList), the species' bonds' kind and every kind shown (focus: studioBonds),
    // and no records (sway: every id NONE, so each cell is as it lies)
    b.studioIntent = d.createBuffer({ size: STUDIO_N * 16, usage: U.STORAGE | U.COPY_DST });
    b.studioLiving = d.createBuffer({ size: STUDIO_N * 4, usage: U.STORAGE | U.COPY_DST });
    d.queue.writeBuffer(b.studioLiving, 0, Uint32Array.from({ length: STUDIO_N }, (_, i) => i));
    b.studioFocus = d.createBuffer({ size: (BOND_SP_AT + MAXK) * 4, usage: U.STORAGE | U.COPY_DST });
    b.studioSway = d.createBuffer({ size: 64 * SWAY_BYTES, usage: U.STORAGE, mappedAtCreation: true });
    new Uint32Array(b.studioSway.getMappedRange()).fill(0xffffffff);
    b.studioSway.unmap();
    this.studioBridgeBG = null;
    this.postModule = shader({ code: POST_WGSL, label: 'post' });

    const cp = (mod, entryPoint) => cPipe({ layout: 'auto', compute: { module: mod, entryPoint }, label: entryPoint });
    this.cpDefs = {
      seedMain: [0, 1, 9, 10, 11],
      resolveCount: [0, 1, 4, 8, 9, 10, 11, 14],
      scanBlocks: [5, 6, 7],
      scanSums: [6, 7],
      scanAdd: [6, 7],
      scatterMain: [0, 1, 2, 3, 6, 8, 9, 10, 12, 13, 15],
      censusMain: [11, 12, 13],
      rangeMain: [0, 1, 11],
      matterMain: [0, 1, 2, 9, 10, 11, 13, 16, 18, 22],
      senseMain: [0, 2, 3, 6, 10, 11, 12, 15, 18, 24],
      lifeMain: [0, 1, 2, 9, 10, 11, 12, 15, 18, 24],
      heatMain: [0, 11, 18, 19, 22],
      mindMain: [0, 2, 3, 6, 10, 11, 15, 17, 18],
    };
    // bonds pull both ways, through the cells that keep a bond to each (bondsNow holds them)
    this.cpDefs.bondBackMain = [0, 2, 12, 20];
    // contact between living cells, in its own pass before lifeMain (contactMain)
    this.cpDefs.contactMain = [0, 2, 3, 6, 10, 12, 15];
    // a coarse step's beating trees, a tick at a time (bodyTick: one dispatch a tick, the
    // first listing the cells, bodyArgs sizing the rest)
    this.cpDefs.bodyTick = [0, 1, 2, 10, 11, 12, 15, 18, 25, 26];
    this.cpDefs.bodyArgs = [26, 27];
    // what the pipette sets down, between steps (genomeWords: the genomes, as words)
    this.cpDefs.injectSlots = [0, 11, 23];
    this.cpDefs.injectCells = [0, 1, 9, 11];
    this.cpDefs.injectBonds = [9, 11];
    // coarse steps run their own lifeMain and mindMain (COARSE in simWGSL)
    this.cpDefs.senseMainCoarse = this.cpDefs.senseMain;
    this.cpDefs.lifeMainCoarse = this.cpDefs.lifeMain;
    this.cpDefs.mindMainCoarse = this.cpDefs.mindMain;
    // and lifeMain's lean forms (LEAN_PIPES)
    for (const n of LEAN_PIPES) this.cpDefs[n] = this.cpDefs[n.replace(/Coarse|Lean/g, '')];
    this.cp = {};
    const lateLean = [], lateFull = [];
    for (const name of Object.keys(this.cpDefs)) {
      const coarse = /Coarse/.test(name), lean = name.endsWith('Lean');
      const constants = { ...(coarse ? { COARSE: 1 } : name === 'bodyTick' ? { SUBSTEP: 1 } : {}), ...(lean ? LEAN_IDLE : {}) };
      const desc = { layout: 'auto', compute: { module: this.simModule, entryPoint: name.replace(/Coarse|Lean/g, ''), ...(Object.keys(constants).length ? { constants } : {}) }, label: name };
      if (late && (lean || LATE.includes(name) || name === 'mindMain')) {
        // compiles on after the engine is returned: in place (with its bind group, once particles are allocated) when
        // ready, the full ones running in the lean ones' place and the coarse in the fine ones' until they land (the
        // fine replay never compiled: the coarse one replays a 1/60 s step as well)
        const c = (this.cp[name] = { pipe: null, bg: null });
        const job = { desc, compute: true, need: false, tag: name === 'mindMainCoarse' ? 'mind' : null, set: (p) => { c.pipe = p; if (this._cpRes) this._cpBind(name); } };
        if (name !== 'mindMain') (lean ? lateLean : lateFull).push(job);
      } else this.cp[name] = { pipe: cPipe(desc), bg: null };
    }
    lateFull.sort((a, b) => LATE.indexOf(a.desc.label) - LATE.indexOf(b.desc.label));
    this._later.push(...lateFull, ...(this._leanKernels === false ? [] : lateLean));
    this.cpPick = { pipe: cp(this.pickModule, 'pickMain'), bg: null };
    this.cpTrackNear = cp(this.pickModule, 'trackNear');
    this.cpTrackArgs = cp(this.pickModule, 'trackArgs');
    this.cpListen = { pipe: cp(this.listenModule, 'listenMain'), bg: null };
    this.cpWatch = { pipe: cp(this.watchModule, 'watchMain'), bg: null };
    this.cpWatchNear = cp(this.watchModule, 'watchNear');
    this.cpWatchArgs = cp(this.watchModule, 'watchArgs');
    this.cpSurvey = { pipe: cp(this.surveyModule, 'surveyMain'), bg: null };
    this.cpNote = { pipe: cp(this.noteModule, 'noteMain'), bg: null };
    const seaModule = shader({ code: SEA_WGSL, label: 'sea' });
    // the water's bend over the main view, read back for the page's overlays (seaShiftMap; seaShift)
    this.cpShift = cp(this.postModule, 'seaShiftMap');
    this.cpSeaField = cp(this.postModule, 'seaFieldMain');
    this.cpOptics = cp(this.postModule, 'opticsMain');
    const iceShowModule = shader({ code: ICE_SHOW_WGSL, label: 'iceShow' });
    this.cpIceShow = cp(iceShowModule, 'iceShowMain');
    this.cpIceArgs = cp(iceShowModule, 'iceArgsMain');
    this.cpIceAxes = cp(iceShowModule, 'iceAxesMain');
    b.shiftMap = d.createBuffer({ size: SHIFT_W * SHIFT_H * 8, usage: U.STORAGE | U.COPY_SRC });
    this.shiftRead = [0, 1, 2].map(() => ({ buf: d.createBuffer({ size: SHIFT_W * SHIFT_H * 8, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }), busy: false }));
    // the last two grids read back: { data (pixels of the view drawn then), cam: { x, y, ppu, w, h }, at (ms) }
    this.seaShifts = [];
    this.seaPipes = { init: cp(seaModule, 'seaInit'), spectrum: cp(seaModule, 'seaSpectrum'), rows: cp(seaModule, 'fftRows'), cols: cp(seaModule, 'fftCols'), mip: cp(seaModule, 'seaMip') };

    const additive = { color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' } };
    // the main view's draws into the trails: additive, weighted per frame by the blend constant (_render)
    const trail = { color: { srcFactor: 'constant', dstFactor: 'one', operation: 'add' }, alpha: { srcFactor: 'constant', dstFactor: 'one', operation: 'add' } };
    const over = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' } };
    const rpDesc = (mod, vs, fs, topology, blend, fmt = HDR, constants = {}) => ({
      layout: 'auto',
      vertex: { module: mod, entryPoint: vs },
      fragment: { module: mod, entryPoint: fs, targets: [{ format: fmt, blend }], constants },
      primitive: { topology },
      label: fs,
    });
    const rp = (...a) => rPipe(rpDesc(...a));
    // sprites of a pixel or so, splatted into a buffer and added into the scene (splatMain, fsSplat)
    this.cpSplat = cPipe({ layout: 'auto', compute: { module: this.drawModule, entryPoint: 'splatMain' }, label: 'splatMain' });
    this.cpList = cPipe({ layout: 'auto', compute: { module: this.drawModule, entryPoint: 'listMain' }, label: 'listMain' });
    this.cpPointPrepArgs = cPipe({ layout: 'auto', compute: { module: this.drawModule, entryPoint: 'pointPrepArgs' }, label: 'pointPrepArgs' });
    this.cpPointPrep = cPipe({ layout: 'auto', compute: { module: this.drawModule, entryPoint: 'pointPrep', constants: { NECKS: 1 } }, label: 'pointPrep' });
    // (cells that draw no neck, apart for their pipelines' sake: until it lands all are prepared by the full one, View's few)
    this.cpPointPrepBare = defer({ layout: 'auto', compute: { module: this.drawModule, entryPoint: 'pointPrep', constants: { NECKS: 0 } }, label: 'pointPrepBare' }, true, (p) => { this.cpPointPrepBare = p; });
    // stone: the highest cobble at each pixel wins the depth test and writes its color and surface (vsStone)
    // (only where a grain covers the pixel whole; its antialiased edge follows, blended over the grain or water
    // beneath, behind any higher grain: a partly covered pixel written alone would be a dark seam, as if outlined)
    this.pStone = rPipe({ layout: 'auto', label: 'fsStone', primitive: { topology: 'triangle-strip' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' },
      vertex: { module: this.drawModule, entryPoint: 'vsStone' },
      fragment: { module: this.drawModule, entryPoint: 'fsStone', targets: [{ format: HDR }, { format: HDR }] } });
    // the edge: its color over what is beneath, alpha the larger (its coverage over bare water, or the order of the
    // cobble beneath, fsStone); its slope and height likewise (its alpha its coverage), keeping the flags beneath
    const edgeOver = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'max' } };
    const surfOver = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' }, alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' } };
    this.pStoneEdge = rPipe({ layout: 'auto', label: 'fsStone edge', primitive: { topology: 'triangle-strip' },
      // (strictly over: the edge lies outside its own grain, so the grain's own pixels are passed over unshaded)
      depthStencil: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'greater' },
      vertex: { module: this.drawModule, entryPoint: 'vsStone' },
      fragment: { module: this.drawModule, entryPoint: 'fsStone', constants: { STONE_EDGE: 1 }, targets: [{ format: HDR, blend: edgeOver }, { format: HDR, blend: surfOver }] } });
    this.pDown = rp(this.postModule, 'vsFull', 'fsDown', 'triangle-list', undefined);
    // stone lit beneath the cells, into the scene the composite, the bloom, the loupe and the close-up read: the main
    // view's from the stone cache (fsStoneCache, drawn when stale), with each pixel's place in the pile for the
    // composite's focus; the loupe's and the close-up's lit as they are drawn
    this.pStoneCache = rp(this.postModule, 'vsFull', 'fsStoneCache', 'triangle-list', undefined);
    // and the dry floor's look at the cache's view, when it has changed (fsMudCache, _mudKey)
    // (late: a new world's pool is full)
    this.pMudCache = defer(rpDesc(this.postModule, 'vsFull', 'fsMudCache', 'triangle-list', undefined), false, (p) => { this.pMudCache = p; });
    this.pStoneLit = rPipe({ layout: 'auto', label: 'fsStoneLit', primitive: { topology: 'triangle-list' },
      vertex: { module: this.postModule, entryPoint: 'vsFull' },
      fragment: { module: this.postModule, entryPoint: 'fsStoneLit', targets: [{ format: HDR }, { format: HDR }] } });
    this.pStoneLitScene = rp(this.postModule, 'vsFull', 'fsStoneLitScene', 'triangle-list', undefined);
    this.pStoneLitM = rp(this.postModule, 'vsFull', 'fsStoneLitMicro', 'triangle-list', undefined);
    this.pUp = rp(this.postModule, 'vsFull', 'fsUp', 'triangle-list', additive);
    this.pMurk = rp(this.postModule, 'vsFull', 'fsMurk', 'triangle-list', undefined);
    // the full composite and the lean one (LEAN in POST_WGSL), and compPick, which writes the composites' draws each
    // frame (b.compArgs: full, lean, then the lean one with the ice and with the bubbles, compParts). Headless runs
    // compile the full one first and the lean one on after the engine starts (the full one draws until it is ready);
    // the page compiles the lean one first and the full one in its second wave (the lean one draws alone until then: no
    // ice, bubbles or maps for those seconds)
    // (the pipelines that draw into the canvas, by its format: _canvasJobs makes them again for another)
    const compDesc = (constants, fmt = format) => rpDesc(this.postModule, 'vsComp', 'fsComposite', 'triangle-list', undefined, fmt, constants);
    this.pComp = defer((fmt) => compDesc({}, fmt), false, (p) => { this.pComp = p; });
    // (serial: the full one without the specks first and alone, which leaves nothing out)
    this.pCompClear = defer((fmt) => compDesc({ MICRO_SUSPENSION: 0 }, fmt), false, (p) => { this.pCompClear = p; }, serial);
    // (the lean one that also draws the specks waits with them: near the start nothing is seen close enough to have any)
    this.pCompLean = late ? defer((fmt) => compDesc({ LEAN: 1 }, fmt), false, (p) => { if (!this._compHot) this.pCompLean = p; }) : null;
    this.pCompClearLean = !late ? null : serial ? defer((fmt) => compDesc({ LEAN: 1, MICRO_SUSPENSION: 0 }, fmt), false, (p) => { if (!this._compHot) this.pCompClearLean = p; })
      : rPipe(compDesc({ LEAN: 1, MICRO_SUSPENSION: 0 }));
    const leanP = (constants) => d.createRenderPipelineAsync(cutDesc(compDesc({ LEAN: 1, ...constants })));
    this._leanP = () => late ? null : Promise.all([leanP({}), leanP({ MICRO_SUSPENSION: 0 })]).then(([a, c]) => {
      if (this._compHot) return;
      // (its bind groups made with the composite's, here and on every resize)
      if (this.compBGOf) { this.compLeanBG = this.compBGOf(a); this.compClearLeanBG = this.compBGOf(c); }
      this.pCompLean = a; this.pCompClearLean = c;
    }).catch(() => {});
    // the lean composite with the ice back, and with warm water's bubbles (ICE, HOT in POST_WGSL), which compPick draws
    // where only that one is in view: [micro, clear] each, in the page's second wave, headless runs' after the lean one
    // (the full one draws in their place until they land)
    this.compParts = [{ ICE: 1 }, { HOT: 1 }].map((c) => ({ p: [null, null], bg: [null, null], part: c,
      desc: [compDesc({ LEAN: 1, ...c }), compDesc({ LEAN: 1, MICRO_SUSPENSION: 0, ...c })] }));
    const partSet = (q, i) => (p) => { if (!this._compHot) { q.p[i] = p; q.bg[i] = null; } };
    // (left out with the lean kernels, createEngine's lean: the full composite draws in their place)
    if (late && this._leanKernels !== false) for (const q of this.compParts) q.desc.forEach((desc, i) => this._later.push({
      descOf: (fmt) => compDesc({ LEAN: 1, ...(i ? { MICRO_SUSPENSION: 0 } : {}), ...q.part }, fmt), compute: false, set: partSet(q, i) }));
    this._partsP = () => late ? null : Promise.all(this.compParts.flatMap((q) => q.desc.map((desc, i) =>
      d.createRenderPipelineAsync(cutDesc(desc)).then(partSet(q, i))))).then(() => this._rebindLate()).catch(() => {});
    // the composite's smooth fields, drawn before it each frame (fsField: three targets at 1 / FIELD_STEP of the view
    // each way); in the first wave, so whichever composite draws has them
    this.pField = rPipe({ layout: 'auto', label: 'fsField', primitive: { topology: 'triangle-list' },
      vertex: { module: this.postModule, entryPoint: 'vsComp' },
      fragment: { module: this.postModule, entryPoint: 'fsField', targets: [0, 1, 2].map(() => ({ format: 'rgba16float' })) } });
    // the ice's look over the view (fsIce), drawn before the composite where the ice is in view, into a target of
    // fx.iceScale the view's size each way, which the full composite adds: late with it
    this.pIce = defer(rpDesc(this.postModule, 'vsComp', 'fsIce', 'triangle-list'), false, (p) => { this.pIce = p; }, serial);
    this.cpCompPick = cPipe({ layout: 'auto', compute: { module: this.postModule, entryPoint: 'compPick' }, label: 'compPick' });
    // (the four composites' draws, then the ice's: compPick)
    b.compArgs = d.createBuffer({ size: 80, usage: U.STORAGE | U.INDIRECT });
    const loupeDesc = (fmt = format) => rpDesc(this.postModule, 'vsLoupe', 'fsLoupe', 'triangle-list', over, fmt);
    const plainDesc = (fmt = format) => rpDesc(this.postModule, 'vsFull', 'fsPlain', 'triangle-list', undefined, fmt);
    this.pLoupe = defer(loupeDesc, false, (p) => { this.pLoupe = p; }, true, false, 'loupe');
    this.pPlain = defer(plainDesc, false, (p) => { this.pPlain = p; }, false, false, 'plain');
    this.sampler = d.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });

    this.timing = null;
    if (hasTimestamps) {
      this.timing = {
        // 0: start of the frame's first pass, 1: end of its drawing (or of its last pass), 2: end of its last simulation
        // step before the drawing, 3: end of a step's first half begun after it (frame's split)
        qs: d.createQuerySet({ type: 'timestamp', count: 4 }),
        resolve: d.createBuffer({ size: 32, usage: U.QUERY_RESOLVE | U.COPY_SRC }),
        reads: [0, 1, 2].map(() => ({ buf: d.createBuffer({ size: 32, usage: U.COPY_DST | U.MAP_READ }), busy: false })),
      };
    }
    this.censusStage = [0, 1].map(() => ({ buf: d.createBuffer({ size: CENSUS_BYTES + SPL_WORDS * 4, usage: U.COPY_DST | U.MAP_READ }), busy: false }));
    this.censusN = 0;
    this.pickStage = [0, 1].map(() => ({ buf: d.createBuffer({ size: PICK_BYTES, usage: U.COPY_DST | U.MAP_READ }), busy: false }));
    // the pipette (docs/hand.md): the cells taken at its tip, and what came of setting cells down
    this.takeStage = [0, 1].map(() => ({ buf: d.createBuffer({ size: (2 + PIPE_TAKE * PIPE_TAKE_W) * 4, usage: U.COPY_DST | U.MAP_READ }), busy: false }));
    this.setDownStage = d.createBuffer({ size: (1 + PIPE_SP + PIPE_MAX) * 4, usage: U.COPY_DST | U.MAP_READ });
    this.setDownJob = null; // one at a time (set, then sent, until read back)
    this.trackStage = [0, 1, 2, 3, 4, 5, 6, 7].map(() => ({ buf: d.createBuffer({ size: 56, usage: U.COPY_DST | U.MAP_READ }), busy: false }));
    // (the trails' carry and the held image both read fsReproj's Reproj: REPROJ_BYTES each, or a bind group of one is invalid
    // and every frame that draws with it is dropped whole, its steps with it)
    b.reprojU = d.createBuffer({ size: REPROJ_BYTES, usage: U.UNIFORM | U.COPY_DST });
    // Every view's scene pass (the main view's, the loupe's, the close-up's) also gathers the living alone in a
    // second target (fsPointLive), which the scene lays over matter and stone (overCells); its other draws leave
    // that target be. One set of pipelines for the three: the loupe and the close-up draw at a blend constant of 1.
    const rpLiveDesc = (mod, vs, fs, topology, blend, live, constants = {}) => ({
      layout: 'auto',
      vertex: { module: mod, entryPoint: vs, constants },
      fragment: { module: mod, entryPoint: fs, constants, targets: [{ format: HDR, blend }, { format: HDR, blend: additive, writeMask: live ? GPUColorWrite.ALL : 0 }] },
      primitive: { topology },
      label: fs + '+live',
    });
    const rpLive = (...a) => rPipe(rpLiveDesc(...a));
    const rpRecDesc = (listId, fConst, label) => ({
      layout: 'auto',
      vertex: { module: this.drawModule, entryPoint: 'vsPointRec', constants: { REC_LIST: listId } },
      fragment: { module: this.drawModule, entryPoint: 'fsPointRec', constants: fConst, targets: [{ format: HDR, blend: trail }, { format: HDR, blend: additive, writeMask: GPUColorWrite.ALL }] },
      primitive: { topology: 'triangle-strip' },
      label,
    });
    this.main = {
      // the loupe's and the close-up's cells, and those of the main view past what pointPrep holds
      point: defer(rpLiveDesc(this.drawModule, 'vsPoint', 'fsPointLive', 'triangle-strip', trail, true), false, (p) => { this.main.point = p; }, true, false, 'point'),
      // every particle as a sprite, none resolved: the main view's until point lands (vsPointFar)
      pointFar: rpLive(this.drawModule, 'vsPointFar', 'fsPointSmall', 'triangle-strip', trail, true),
      splat: rpLive(this.drawModule, 'vsFade', 'fsSplat', 'triangle-list', trail, true),
      small: rpLive(this.drawModule, 'vsPointSmall', 'fsPointSmall', 'triangle-strip', trail, true),
      // cells without their insides, where those are left out (fx.interiors)
      pointLean: defer(rpLiveDesc(this.drawModule, 'vsPoint', 'fsPointLive', 'triangle-strip', trail, true, { INTERIOR: 0 }), false, (p) => { this.main.pointLean = p; }, false, false, 'lean cells'),
      // Main view's compute-prepped cell pipelines, split losslessly by radius, FX, and interior architecture
      recBig: defer(rpRecDesc(0, { INTERIOR: 1, NECKS: 1, DETAIL_TIER: 3, SPECIAL_FX: 1, BITE_FX: 1, ARCH_MODE: 3 }, 'fsPointRec+big'), false, (p) => { this.main.recBig = p; }, true),
      recTiny: rPipe(rpRecDesc(1, { INTERIOR: 0, NECKS: 0, DETAIL_TIER: 0, SPECIAL_FX: 0, BITE_FX: 0, ARCH_MODE: 3 }, 'fsPointRec+tiny')),
      recGranS: defer(rpRecDesc(2, { INTERIOR: 0, NECKS: 0, DETAIL_TIER: 2, SPECIAL_FX: 0, BITE_FX: 0, ARCH_MODE: 0 }, 'fsPointRec+granS'), false, (p) => { this.main.recGranS = p; }),
      recLobeS: defer(rpRecDesc(3, { INTERIOR: 0, NECKS: 0, DETAIL_TIER: 2, SPECIAL_FX: 0, BITE_FX: 0, ARCH_MODE: 1 }, 'fsPointRec+lobeS'), false, (p) => { this.main.recLobeS = p; }),
      recFlowS: defer(rpRecDesc(4, { INTERIOR: 0, NECKS: 0, DETAIL_TIER: 2, SPECIAL_FX: 0, BITE_FX: 0, ARCH_MODE: 2 }, 'fsPointRec+flowS'), false, (p) => { this.main.recFlowS = p; }),
      recGranL: defer(rpRecDesc(5, { INTERIOR: 1, NECKS: 0, DETAIL_TIER: 3, SPECIAL_FX: 0, BITE_FX: 0, ARCH_MODE: 0 }, 'fsPointRec+granL'), false, (p) => { this.main.recGranL = p; }),
      recLobeL: defer(rpRecDesc(6, { INTERIOR: 1, NECKS: 0, DETAIL_TIER: 3, SPECIAL_FX: 0, BITE_FX: 0, ARCH_MODE: 1 }, 'fsPointRec+lobeL'), false, (p) => { this.main.recLobeL = p; }),
      recFlowL: defer(rpRecDesc(7, { INTERIOR: 1, NECKS: 0, DETAIL_TIER: 3, SPECIAL_FX: 0, BITE_FX: 0, ARCH_MODE: 2 }, 'fsPointRec+flowL'), false, (p) => { this.main.recFlowL = p; }),
      recBiteGran: defer(rpRecDesc(8, { INTERIOR: 1, NECKS: 0, DETAIL_TIER: 3, SPECIAL_FX: 0, BITE_FX: 1, ARCH_MODE: 0 }, 'fsPointRec+biteGran'), false, (p) => { this.main.recBiteGran = p; }),
      recBiteLobe: defer(rpRecDesc(9, { INTERIOR: 1, NECKS: 0, DETAIL_TIER: 3, SPECIAL_FX: 0, BITE_FX: 1, ARCH_MODE: 1 }, 'fsPointRec+biteLobe'), false, (p) => { this.main.recBiteLobe = p; }),
      recBiteFlow: defer(rpRecDesc(10, { INTERIOR: 1, NECKS: 0, DETAIL_TIER: 3, SPECIAL_FX: 0, BITE_FX: 1, ARCH_MODE: 2 }, 'fsPointRec+biteFlow'), false, (p) => { this.main.recBiteFlow = p; }),
      line: rpLive(this.drawModule, 'vsLine', 'fsLine', 'line-list', trail, false),
      bridge: defer(rpLiveDesc(this.drawModule, 'vsBridge', 'fsBridge', 'triangle-strip', trail, false), false, (p) => { this.main.bridge = p; }, true),
      reproj: rpLive(this.postModule, 'vsFull', 'fsReproj', 'triangle-list', undefined, false),
      // (and carried by the change in the water's bend since, so the trails stay burnt in where they showed: fsReprojFilm)
      reprojFilm: rpLive(this.postModule, 'vsFull', 'fsReprojFilm', 'triangle-list', undefined, false),
      tube: defer(rpLiveDesc(this.drawModule, 'vsTube', 'fsTubeLive', 'triangle-strip', trail, true, { SHAPE_ATLAS: 0 }), false, (p) => { this.main.tube = p; }, false, false, 'tube'),
      // a jelly envelope's rim, over the tiles of the view its field reaches (vsJellyTile, fsJellyRim, _jellyField)
      jelly: defer(rpLiveDesc(this.drawModule, 'vsJellyTile', 'fsJellyRim', 'triangle-strip', trail, true), false, (p) => { this.main.jelly = p; }, serial),
      // physics-based darkfield flagella ribbons (FLAGELLA_WGSL)
      flagellum: rpLive(this.flagModule, 'vsFlagellum', 'fsFlagellum', 'triangle-strip', trail, true),
      // procedural biological interaction & death darkfield FX (EVENT_WGSL)
      eventFx: rpLive(this.eventModule, 'vsEvent', 'fsEvent', 'triangle-strip', trail, true),
      // calcifying cells morphing cleanly into their reef stone grains (vsCalcify / fsCalcify in DRAW_WGSL)
      calcify: defer(rpLiveDesc(this.drawModule, 'vsCalcify', 'fsCalcify', 'triangle-strip', trail, true), false, (p) => { this.main.calcify = p; }),
    };
    // a jelly envelope's field: its cells' kernels added at a quarter of a view's size each way (_jellyField), each view's
    // with the frames its tiles were reached (JELLY_TILE in DRAW_WGSL) and the stamp of the last
    // (two targets: the field, and a burst's fluid and flash, JFOut; drawn again with JELLY_FX for the fluid)
    const fieldDesc = (fx) => {
      const d = rpDesc(this.drawModule, 'vsJellyField', 'fsJellyField', 'triangle-strip', additive, 'rgba16float', { JELLY_FX: +fx });
      d.fragment.targets.push(d.fragment.targets[0], d.fragment.targets[0]);
      d.vertex.constants = d.fragment.constants;
      return d;
    };
    this.pJellyField = defer(fieldDesc(false), false, (p) => { this.pJellyField = p; }, serial); // (few founders are jelly)
    this.pJellyFluid = defer(fieldDesc(true), false, (p) => { this.pJellyFluid = p; }, serial);
    this.jelly = [null, null, null];
    this._jellyStamp = 0;
    // the studio's cells alone (a portrait), in the close-up's pass, leaving its living target clear
    this.pStudio = defer({ ...rpLiveDesc(this.drawModule, 'vsStudio', 'fsPoint', 'triangle-strip', additive, false, { SHAPE_ATLAS: 0 }), label: 'fsPoint' }, false, (p) => { this.pStudio = p; }, false, false, 'studio');
    this.cpShapeDirty = cPipe({ layout: 'auto', compute: { module: this.drawModule, entryPoint: 'shapeDirty' }, label: 'shapeDirty' });
    this.cpShapeBake = cPipe({ layout: 'auto', compute: { module: this.drawModule, entryPoint: 'shapeBake' }, label: 'shapeBake' });
    // Max and coarse speeds: the last drawn world, carried with the camera onto the display frames between draws
    b.holdU = d.createBuffer({ size: REPROJ_BYTES, usage: U.UNIFORM | U.COPY_DST });
    const holdDesc = (fmt = format) => rpDesc(this.postModule, 'vsFull', 'fsReproj', 'triangle-list', undefined, fmt);
    this.pHold = rPipe(holdDesc());
    // the panels' frosted glass (setGlass): blurred across into glassTex[1], then down into the view, faded as its panel
    const glassMod = shader({ code: GLASS_WGSL, label: 'glass' });
    const glassFade = { color: { srcFactor: 'constant', dstFactor: 'one-minus-constant', operation: 'add' }, alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' } };
    const glassDesc = (blend, fmt = format) => ({ layout: 'auto', label: 'fsGlass', primitive: { topology: 'triangle-list' },
      vertex: { module: glassMod, entryPoint: 'vsGlass' }, fragment: { module: glassMod, entryPoint: 'fsGlass', targets: [{ format: fmt, blend }] } });
    this.pGlass = [rPipe(glassDesc(undefined)), rPipe(glassDesc(glassFade))];
    // every pipeline that draws into the canvas, as [descriptor, set] for a canvas of format fmt (prepareFormat: an HDR
    // display's canvas is a float one)
    this._canvasJobs = (fmt) => [
      [compDesc({}, fmt), (p) => { this.pComp = p; }],
      [compDesc({ MICRO_SUSPENSION: 0 }, fmt), (p) => { this.pCompClear = p; }],
      [compDesc({ LEAN: 1 }, fmt), (p) => { this.pCompLean = p; }],
      [compDesc({ LEAN: 1, MICRO_SUSPENSION: 0 }, fmt), (p) => { this.pCompClearLean = p; }],
      ...this.compParts.flatMap((q) => [{}, { MICRO_SUSPENSION: 0 }].map((m, i) => [compDesc({ LEAN: 1, ...m, ...q.part }, fmt), (p) => { q.p[i] = p; }])),
      [loupeDesc(fmt), (p) => { this.pLoupe = p; }],
      [plainDesc(fmt), (p) => { this.pPlain = p; }],
      [holdDesc(fmt), (p) => { this.pHold = p; }],
      [glassDesc(undefined, fmt), (p) => { this.pGlass[0] = p; }],
      [glassDesc(glassFade, fmt), (p) => { this.pGlass[1] = p; }],
    ];
    this.glassU = [0, 1].map(() => d.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
    this.glass = [];

    // the main view's micro-suspension: specks found per frame, then drawn as quads (MICRO_WGSL)
    this.microModule = shader({ code: MICRO_WGSL, label: 'micro' });
    this.cpMicro = defer({ layout: 'auto', compute: { module: this.microModule, entryPoint: 'microSpecks' }, label: 'microSpecks' }, true, (p) => { this.cpMicro = p; });
    this.pSpeck = defer(rpDesc(this.microModule, 'vsSpeck', 'fsSpeck', 'triangle-strip', additive), false, (p) => { this.pSpeck = p; });
    b.microU = d.createBuffer({ size: 256, usage: U.UNIFORM | U.COPY_DST });
    b.specks = d.createBuffer({ size: MICRO_SPECKS * 64, usage: U.STORAGE });
    b.microArgs = d.createBuffer({ size: 16, usage: U.STORAGE | U.INDIRECT | U.COPY_DST });
    this.microData = new ArrayBuffer(256);
  }

  // Waits for every pipeline _initShaders queued, puts each in its place (fields, arrays and
  // objects one or two deep that hold a promise), then makes the bind groups that need their layouts.
  async pipelinesReady(onProgress) {
    const d = this.device, b = this.b;
    const total = this._pipes.reduce((a, p) => a + p.w, 0);
    let done = 0;
    onProgress?.(0);
    try {
      if (this._late) {
        let failed = null;
        const first = this._pipes.map((p) => ({ w: p.w, desc: p.desc, compute: p.compute, first: true, set: (pipe) => {
          p.resolve(pipe);
          done += p.w;
          onProgress?.(done / total);
        }, fail: (e) => { failed ??= { e, label: p.desc.label }; p.reject(e); } }));
        this._compile(first, () => !!failed);
        await Promise.all(this._pipes.map((p) => p.pr)).catch(() => { throw failed; });
      } else {
        await Promise.all(this._pipes.map((p) => p.pr.then(() => { done += p.w; onProgress?.(done / total); })));
      }
    } catch (f) {
      const e = f?.e ?? f;
      // a pipeline that fails validation is a shader error; anything else (a lost device) may pass on a retry. The
      // reason goes with it: 'internal' is the browser's own compiler failing (Firefox's on Windows, TIDEMOTE-Y)
      if (e?.reason !== 'validation') {
        const err = new Error(String(e?.message || e));
        if (e?.reason) err.reason = e.reason;
        throw err;
      }
      // (what its module's compile said, where the module is what failed)
      const errs = await this.compileErrors();
      throw new Error(compileFailure([e.message, ...errs].join('\n'), f?.label));
    }
    this._pipes = null;
    const plain = (v) => v && (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype);
    const settle = async (o, depth) => {
      for (const k of Object.keys(o)) {
        if (k === '_lateDone') continue; // (the second wave goes on)
        if (o[k] instanceof Promise) o[k] = await o[k];
        else if (depth > 0 && plain(o[k])) await settle(o[k], depth - 1);
      }
    };
    await settle(this, 2);
    if (!this.drawing) return;
    for (const c of this.cull) c.bg = d.createBindGroup({ layout: this.cpCull.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: c.u } }, { binding: 1, resource: { buffer: b.cellStart } },
      { binding: 2, resource: { buffer: c.segs } }, { binding: 3, resource: { buffer: c.args } }] });
    this.cpShiftBG = d.createBindGroup({ layout: this.cpShift.getBindGroupLayout(0), entries: [
      { binding: 2, resource: { buffer: b.post } }, { binding: 11, resource: { buffer: b.thermal } },
      { binding: 13, resource: this.seaView }, { binding: 14, resource: this.seaSampler }, { binding: 15, resource: { buffer: b.shiftMap } }] });
    this.compPickBG = d.createBindGroup({ layout: this.cpCompPick.getBindGroupLayout(0), entries: [
      { binding: 2, resource: { buffer: b.post } }, { binding: 11, resource: { buffer: b.thermal } }, { binding: 20, resource: { buffer: b.compArgs } },
      { binding: 27, resource: { buffer: b.heatTiles } }] });
    this.iceShowBG = d.createBindGroup({ layout: this.cpIceShow.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.thermal } }, { binding: 1, resource: { buffer: b.iceShowU } }, { binding: 2, resource: { buffer: b.heatTiles } }] });
    this.iceAxesBG = d.createBindGroup({ layout: this.cpIceAxes.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.thermal } }, { binding: 1, resource: { buffer: b.iceShowU } }] });
    this.iceArgsBG = d.createBindGroup({ layout: this.cpIceArgs.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.thermal } }, { binding: 1, resource: { buffer: b.iceShowU } }, { binding: 3, resource: { buffer: b.iceArgs } }] });
    this._wave1 = Promise.all([this._leanP(), this._partsP()]);
    this._rebindLate();
  }

  // Throws where an engine made to step alone (createEngine's drawing: false) is asked for what it has no pipeline for
  _needs(what) {
    if (!this.drawing) throw new Error(`${what} needs pipelines this engine was made without (createEngine's drawing: false${this._onlyTicks ? `, ticks: ${this._onlyTicks}` : ''})`);
  }

  /**
   * Draw into a canvas of format fmt (docs/hdr.md: 'rgba16float' for an HDR display, else the preferred 8-bit one):
   * every pipeline that draws into the canvas is compiled anew in the background while the page draws on in the old
   * format. Resolves to a function that switches them in, to be called in the same task as the canvas is configured
   * anew (before the next frame), or to null when the format stays.
   */
  async prepareFormat(fmt) {
    this._needs('prepareFormat');
    // (pipelines still landing in the old format would land over the new ones)
    // (held, they are made in the new format when they come: _compile)
    await Promise.allSettled([this.lateHold?.() ? null : this._lateDone, this._wave1]);
    if (fmt === this.format) return null;
    const jobs = this._canvasJobs(fmt);
    const pipes = await Promise.all(jobs.map(([desc]) => this.device.createRenderPipelineAsync(cutDesc(desc))));
    return () => {
      this.format = fmt;
      jobs.forEach(([, set], i) => set(pipes[i]));
      // (their bind groups, and the targets in the canvas's format, made anew)
      this.compBG = this.compClearBG = this.compLeanBG = this.compClearLeanBG = null;
      for (const q of this.compParts) q.bg = [null, null];
      this.loupeBG = this.specBG = null;
      this.glassTex?.forEach((t) => t.destroy());
      this.glassTex = null;
      if (this.holdTex) this._holdTarget(this.holdTex.width, this.holdTex.height);
      this._rebindLate();
    };
  }

  /**
   * The second wave of shader compilation: where pipelines compile one at a time it waits for this call (createEngine's
   * serial); elsewhere it has been under way since the first wave ran out. Resolves once every pipeline has landed.
   */
  startLate() {
    if (this._lateGo) { this.lateWidth = 1; this._lateGo(); }
    return this._lateDone;
  }

  /** Something the viewer reaches for needs the pipelines tagged so (defer): compiled next, though the rest is held. */
  want(...tags) {
    for (const t of tags) {
      if (!this._wants || this._wants.has(t)) continue;
      this._wants.add(t);
      for (const j of this._lazy) if (j.tag === t) this._land(j);
    }
  }

  async _make(j, desc) {
    const t = performance.now();
    const p = await (j.compute ? this.device.createComputePipelineAsync(desc) : this.device.createRenderPipelineAsync(desc));
    j.ms = performance.now() - t;
    if (j.ms > COMPILED_MS) this._compiled = (this._compiled || 0) + 1;
    return p;
  }

  // Chrome keeps too little of what the page compiles for the next visit (6 MiB of 12 in its GPU process, for a reload;
  // 5 on disk, for a start after that), and what it keeps is what was written last, which was never what Begin waits for:
  // that compiles first. So once a visit has compiled its shaders, those dearest to a start (KEPT) are compiled again
  // behind the world, as the next of their writings (gen: rewritten in wgslparts.js, the same shader and another one to
  // the cache), and are then the last written. keep.save has the page remember the numbers. docs/desktop.md, Shader cache.
  async _keepShaders(jobs) {
    try {
      if (!this._keep || (this._compiled || 0) < 8) return;
      const next = Math.max(...this._keep.gens) + 1;
      const queue = jobs.map((j) => [KEPT.indexOf(j.desc.label), j]).sort((a, b) => a[0] - b[0]);
      const width = compileWidth() > 5 ? 2 : 1;
      await runCompilePool(() => queue.shift(), () => width, ([, j]) => this._make(j, { ...cutDesc(j.desc, next), label: `kept ${j.desc.label}` }), this._aborted);
      if (!this._aborted()) this._keep.save([this._gen, next]);
    } catch (e) { console.warn('[tidemote] keeping the shaders:', e?.message || e); } finally { this.late.keeping = false; }
  }

  // Which writing of the KEPT shaders to start with: the last, or the one before where only that is still in the
  // browser's cache (a Chrome open less than 5.5 minutes has not trimmed its cache, and then loads what was written
  // first). Whichever has the first shader written ready sooner.
  async _pickGen(jobs) {
    const gens = this._keep?.gens || [0], last = gens.at(-1), j = jobs.find((x) => x.desc.label === KEPT[0]);
    if (gens.length < 2 || !j) return last;
    const has = (gen) => this._make(j, { ...cutDesc(j.desc, gen), label: `kept ${j.desc.label}` }).then(() => gen, () => last);
    return Promise.race([...gens.map(has), new Promise((r) => setTimeout(() => r(last), COMPILED_MS))]);
  }

  // A pipeline of the second wave, compiled and put in its place
  async _land(j) {
    try {
      // (one that draws into the canvas is made again if the canvas changed format while it compiled: landing in the
      // old format over prepareFormat's, every frame's composite would fail validation)
      let fmt, p;
      do {
        fmt = this.format;
        const desc = cutDesc(j.descOf ? j.descOf(fmt) : j.desc, j.gen);
        p = await this._make(j, desc);
      } while (j.descOf && fmt !== this.format);
      if (this._aborted()) return;
      j.set(p);
      this._rebindLate();
    } catch (e) { if (!this._aborted()) console.error('[tidemote] pipeline', (j.desc ?? j.descOf(this.format)).label, e?.message || e); }
  }

  // The page's compiling, in one pool from the first pipeline to the last: the first wave (first, which pipelinesReady
  // waits for), what a world's first moments need, then the rest (_later: late), each in place as it lands, its bind
  // groups made then. One pool, so no core idles while the first wave's longest pipelines finish (on an RTX 4070 Ti's
  // 24 threads the second wave used to begin 14 s in, 2 at a time: docs/performance.md, Starting up).
  _compile(first, aborted) {
    const by = (a, b) => (b.w ?? 0) - (a.w ?? 0);
    this._aborted = aborted;
    this._gen = 0;
    const cost = (j) => COMPILE_COST[(j.desc ?? j.descOf(this.format)).label] ?? 1.5;
    const need = this._later.filter((j) => j.need), rest = this._later.filter((j) => !j.need && !LAZY.has(j.tag));
    this._lazy = this._later.filter((j) => LAZY.has(j.tag));
    this._later = [];
    this._wants = new Set();
    // how many have landed (or failed) of how many, for the page's indicator: onLate after each; and of those a world's
    // first moments need (job.need: cells' insides and bridges, jelly), which the page's Begin waits
    // for; held: the rest waits (lateHold); keeping: until the dearest are written for the next visit (_keepShaders)
    this.late = { done: 0, total: need.length + rest.length, needDone: 0, need: need.length, held: false, keeping: !!this._keep };
    for (const j of [...need, ...rest]) j.w = cost(j);
    // (the rest longest first too, where several compile at once)
    if (!this._serial) rest.sort(by);
    const width = compileWidth();
    // longest first; with few at once the first wave ahead of what else is needed, so its world is measured sooner
    const queue = width > 3 ? [...first, ...need].sort(by) : [...first.sort(by), ...need.sort(by)];
    this.lateWidth = this._serial ? 6 : width; // (serial: one compiling and the next waiting their turn)
    const go = this._serial ? new Promise((r) => { this._lateGo = r; }) : null;
    // The rest waits until all of those have landed: Chrome's cache keeps what was written first, and the longest to
    // compile (lifeMainCoarse) is the last of them written. Begun beside it, the rest got in ahead of it, and it compiled
    // again on every visit (5 s of a 6 s wait).
    const kept = queue.filter((j) => j.desc && KEPT.includes(j.desc.label));
    const picked = this._pickGen(kept).then((gen) => { for (const j of kept) j.gen = gen; this._gen = this.late.gen = gen; });
    let left = queue.length, landed;
    const gate = new Promise((r) => { landed = r; });
    // (how many of the dearest the browser's cache did not have: src/shadercache.js)
    gate.then(() => this._keep?.started?.(kept.filter((j) => j.ms > COMPILED_MS).length));
    const next = async (idx) => {
      await picked;
      if (queue.length) return queue.shift();
      await gate;
      return go || this.lateHold ? held(idx) : idx < this.lateWidth ? rest.shift() : null;
    };
    // (one at a time where held: several asked for at once cannot be taken back when the viewer begins)
    const held = async (idx) => {
      await go;
      if (idx >= this.lateWidth) return null;
      const hold = (on) => { if (on !== this.late.held) { this.late.held = on; this.onLate?.(this.late); } };
      while (rest.length && !aborted()) {
        const i = this.lateHold?.() ? rest.findIndex((j) => this._wants.has(j.tag)) : 0;
        hold(i < 0);
        if (i >= 0) return rest.splice(i, 1)[0];
        await new Promise((r) => setTimeout(r, 150));
      }
      return null;
    };
    this._lateDone = runCompilePool(next, () => this.lateWidth, async (j) => {
      if (j.first) {
        try { j.set(await this._make(j, cutDesc(j.desc, j.gen))); } catch (e) { j.fail(e); }
      } else await this._land(j);
      if ((j.first || j.need) && !--left) landed();
      if (j.first) return;
      this.late.done++;
      if (j.need) this.late.needDone++;
      this.onLate?.(this.late);
    }, aborted);
    this._lateDone.then(() => this._keepShaders(kept));
  }

  /** Whether the close-up (with its studio, or the world) can be drawn yet: its pipelines land in the page's second wave. */
  closeupReady(studio = false) {
    this._needs('the close-up');
    this.want('point', 'plain');
    if (studio) this.want('studio');
    return !!(this.pPlain && this.sceneBG[2].point && this.sceneBG[2].bridge && (!studio || (this.pStudio && this.studioBG)));
  }

  // The bind groups of the pipelines that may land late (_compileLate), for those landed and not yet bound; made again
  // with the rest wherever their buffers or targets are made anew (allocate, resize, _ensure*Tex)
  _rebindLate() {
    const d = this.device, b = this.b, mk = this._mk;
    if (this.cpMicro && !this.cpMicroBG) {
      this.cpMicroBG = d.createBindGroup({ layout: this.cpMicro.getBindGroupLayout(0), entries: [
        { binding: 0, resource: { buffer: b.post } }, { binding: 1, resource: { buffer: b.microU } },
        { binding: 2, resource: { buffer: b.specks } }, { binding: 3, resource: { buffer: b.microArgs } }] });
    }
    if (this.pSpeck && this.murkView && !this.speckBG) this.speckBG = this._speckBGOf();
    if (this.compBGOf) {
      if (this.pComp && !this.compBG) this.compBG = this.compBGOf(this.pComp);
      if (this.pCompClear && !this.compClearBG) this.compClearBG = this.compBGOf(this.pCompClear);
      if (this.pCompLean && !this.compLeanBG) this.compLeanBG = this.compBGOf(this.pCompLean);
      if (this.pCompClearLean && !this.compClearLeanBG) this.compClearLeanBG = this.compBGOf(this.pCompClearLean);
      for (const q of this.compParts) q.p.forEach((p, i) => { if (p && !q.bg[i]) q.bg[i] = this.compBGOf(p); });
    }
    if (this.pIce && this.iceTex && !this.iceBG) this.iceBG = this._iceBGOf();
    if (this.pMudCache && this.mudCacheView && !this.mudBG) this.mudBG = this._mudBGOf();
    if (this.pLoupe && this.loupeTex && !this.loupeBG) this.loupeBG = this._loupeBGOf();
    if (this.pPlain && this.specTex && !this.specBG) this.specBG = this._specBGOf();
    if (mk) {
      const views = [b.view, b.viewL, b.viewS];
      for (const name of ['point', 'pointLean']) if (this.main[name] && !this.sceneBG[0][name]) this.sceneBG.forEach((s, k) => { s[name] = mk.pointBG(views[k], k, this.main[name]); });
      if (this.main.calcify && !this.sceneBG[0].calcify) this.sceneBG.forEach((s, k) => { s.calcify = mk.calcifyBG(views[k], k, this.main.calcify); });
      if (this.cpPointPrepBare && !this.prepBareBG) this.prepBareBG = mk.prepBG(this.cpPointPrepBare);
      if (this.recBG) {
        for (const [k, pl] of [
          ['big', this.main.recBig], ['tiny', this.main.recTiny],
          ['granS', this.main.recGranS], ['lobeS', this.main.recLobeS], ['flowS', this.main.recFlowS],
          ['granL', this.main.recGranL], ['lobeL', this.main.recLobeL], ['flowL', this.main.recFlowL],
          ['biteGran', this.main.recBiteGran], ['biteLobe', this.main.recBiteLobe], ['biteFlow', this.main.recBiteFlow],
        ]) {
          if (pl && !this.recBG[k]) this.recBG[k] = mk.recBG(pl);
        }
      }
      if (this.main.bridge && !this.sceneBG[0].bridge) this.sceneBG.forEach((s, k) => { s.bridge = mk.lineBG(this.main.bridge, views[k], k, true); });
      if (this.main.tube && !this.tubeBG) this.tubeBG = mk.bufs(this.main.tube, [[0, b.view], [1, b.tubeParts], [2, b.tubeGenomes]], this._shapeEntries());
      if (this.pStudio && !this.studioBG) this.studioBG = mk.bufs(this.pStudio, [[0, b.viewS], [1, b.studioParts], [2, b.studioGenomes]], this._shapeEntries());
      if (this.main.bridge && !this.studioBridgeBG) this.studioBridgeBG = mk.studioBridgeBG(this.main.bridge);
    }
  }

  /** Clear the bond table, bodyTick's marks with it (scatterMain fills the bonds afresh each step). */
  _clearSubMarks() {
    const enc = this.device.createCommandEncoder();
    enc.clearBuffer(this.b.bondsNow);
    this.device.queue.submit([enc.finish()]);
  }

  _cpBind(name) {
    const c = this.cp[name], res = this._cpRes;
    c.bg = this.device.createBindGroup({ layout: c.pipe.getBindGroupLayout(0), entries: this.cpDefs[name].map((id) => ({ binding: id, resource: res[id] })) });
    // (bodyTick: a bind group per substep, its index's slot)
    if (name === 'bodyTick') c.bgs = Array.from({ length: SUB_TICKS }, (_, k) => this.device.createBindGroup({ layout: c.pipe.getBindGroupLayout(0),
      entries: this.cpDefs[name].map((id) => ({ binding: id, resource: id === 25 ? { buffer: this.b.subU, offset: k * 256, size: 16 } : res[id] })) }));
  }

  async compileErrors() {
    const out = [];
    for (const m of this.modules) {
      const info = await m.getCompilationInfo();
      for (const msg of info.messages) if (msg.type === 'error') out.push(`${m.label}:${msg.lineNum}:${msg.linePos} ${msg.message}`);
    }
    return out;
  }

  /** Allocate particle storage for exactly n particles. Returns false if the GPU refuses. */
  async allocate(n) {
    this._finishHalf();
    const d = this.device;
    const b = this.b;
    const names = ['parts', 'sortedFull', 'sortedLite', 'aux', 'intent', 'bondsNow', 'sense', 'bondsIn', 'touch', 'sway', 'stoneList', 'ledger', 'livingList', 'quads', 'small', 'smallArgs', 'pointRec', 'prepArgs', 'lerpEnd', 'subL'];
    for (const k of names) { b[k]?.destroy(); b[k] = null; }
    this.capacity = 0;
    this.count = 0;
    d.pushErrorScope('out-of-memory');
    d.pushErrorScope('validation');
    b.parts = d.createBuffer({ size: n * P_BYTES, usage: U.STORAGE | U.COPY_SRC | U.COPY_DST });
    b.sortedFull = d.createBuffer({ size: n * P_BYTES, usage: U.STORAGE });
    b.lerpEnd?.destroy();
    b.lerpEnd = d.createBuffer({ size: n * 8, usage: U.STORAGE });
    b.lerpU ??= d.createBuffer({ size: 64, usage: U.UNIFORM | U.COPY_DST });
    this._lerpN = 0; this._lerpOk = false;
    b.sortedLite = d.createBuffer({ size: n * LITE_BYTES, usage: U.STORAGE });
    b.aux = d.createBuffer({ size: n * 8, usage: U.STORAGE });
    b.intent = d.createBuffer({ size: n * 16, usage: U.STORAGE | U.COPY_SRC | U.COPY_DST });
    // (BW words a cell, then SW and a mark for the substeps: shaders.js)
    b.bondsNow = d.createBuffer({ size: n * BONDS_BYTES, usage: U.STORAGE | U.COPY_SRC | U.COPY_DST });
    b.sense = d.createBuffer({ size: n * senseWords(this.K) * 4, usage: U.STORAGE });
    b.subL?.destroy();
    b.subL = d.createBuffer({ size: (1 + n) * 4, usage: U.STORAGE | U.COPY_DST });
    b.bondsIn = d.createBuffer({ size: n * 20, usage: U.STORAGE });
    // contacts start absent (NONE) until the first gather in view; kept row for row with the sway table (contactGather)
    b.touch = d.createBuffer({ size: Math.min(n, 1 << 20) * 24, usage: U.STORAGE | U.COPY_SRC, mappedAtCreation: true });
    new Uint32Array(b.touch.getMappedRange()).fill(0xffffffff);
    b.touch.unmap();
    // each cell's drawn motion and recent events, by ID (contactGather): only cells in view need a slot
    b.sway = d.createBuffer({ size: Math.min(n, 1 << 20) * SWAY_BYTES, usage: U.STORAGE | U.COPY_SRC });
    b.stoneList = d.createBuffer({ size: n * 4, usage: U.STORAGE });
    // the claims, then the species ledger (observational), the hand's words (the pipette's, PIPE_* in shaders.js),
    // the annotations' ring of events (NOTE_*, observational), then the step's heat deposits and husk piles (heatAccAt in SIM_WGSL); only the head and the claims are saved
    b.ledger = d.createBuffer({ size: (META_CLAIM + n + SPL_WORDS + HAND_WORDS + NOTE_WORDS + 2 * MAX_CELLS + 4 + 2 * TILES) * 4, usage: U.STORAGE | U.COPY_DST | U.COPY_SRC });
    b.livingList = d.createBuffer({ size: (n + 256) * 4, usage: U.STORAGE | U.COPY_DST });
    // the particles too large to splat (splatMain) or listed for pointPrep (listMain): indirect draw args + indices
    const recCap = Math.min(n, POINT_REC_MAX);
    b.quads = d.createBuffer({ size: (QUAD_HEAD + n + 12 * recCap) * 4, usage: U.STORAGE | U.INDIRECT | U.COPY_DST });
    b.pointRec = d.createBuffer({ size: recCap * POINT_REC_BYTES, usage: U.STORAGE });
    b.prepArgs = d.createBuffer({ size: 32, usage: U.STORAGE | U.INDIRECT });
    // the sprites drawn small without splatting (listMain): their draw arguments, and their records (8 words each)
    b.smallArgs = d.createBuffer({ size: 16, usage: U.STORAGE | U.INDIRECT | U.COPY_DST });
    b.small = d.createBuffer({ size: n * 32, usage: U.STORAGE });
    const res = {
      0: { buffer: b.sim }, 1: { buffer: b.parts }, 2: { buffer: b.sortedFull }, 3: { buffer: b.sortedLite },
      4: { buffer: b.counts }, 5: { buffer: b.counts }, 6: { buffer: b.cellStart }, 7: { buffer: b.blockSums },
      8: { buffer: b.aux }, 9: { buffer: b.intent }, 10: { buffer: b.genomes }, 11: { buffer: b.ledger },
      12: { buffer: b.livingList }, 13: { buffer: b.frameCtr }, 14: { buffer: b.stoneGrid },
      15: { buffer: b.bondsNow }, 20: { buffer: b.bondsNow }, 16: { buffer: b.stoneList }, 17: { buffer: b.mind }, 18: { buffer: b.thermal }, 19: { buffer: b.heatNext },
      22: { buffer: b.stoneGrid }, 23: { buffer: b.genomes }, 24: { buffer: b.sense },
      25: { buffer: b.subU, offset: 0, size: 16 }, 26: { buffer: b.subL }, 27: { buffer: b.subArgs },
    };
    this._cpRes = res;
    for (const name of Object.keys(this.cpDefs)) if (this.cp[name].pipe) this._cpBind(name);
    if (this.drawing) this._drawBinds();
    const verr = await d.popErrorScope();
    const oerr = await d.popErrorScope();
    if (verr || oerr) {
      // (the first error is the one that says why: a buffer out of memory shows in the validation scope only as the
      // bind groups made with it, "[Invalid Buffer] is invalid due to a previous error")
      const err = oerr || verr;
      this.allocError = { kind: oerr ? 'out-of-memory' : 'validation', message: err.message, n };
      console.warn(`allocate ${n}: ${this.allocError.kind}: ${err.message}`);
      for (const k of names) { b[k]?.destroy(); b[k] = null; }
      // Nothing may bind them after this: the late pipelines landing (their set: _cpBind) and _rebindLate make bind
      // groups from _cpRes and _mk outside any error scope, and each raised an uncaptured validation error over the
      // failed buffers (TIDEMOTE-19, an Intel ChromeOS laptop whose every count down to MIN_PARTICLES ran out of
      // memory). The next allocate that succeeds makes them anew.
      this._cpRes = null;
      this._mk = null;
      return false;
    }
    this.allocError = null;
    this.capacity = n;
    if (this.drawing) this._splatBGs();
    return true;
  }

  // allocate's bind groups of everything that draws, picks or scans the world
  _drawBinds() {
    const d = this.device, b = this.b;
    this.cpPick.bg = d.createBindGroup({ layout: this.cpPick.pipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.pickU } }, { binding: 1, resource: { buffer: b.parts } },
      { binding: 2, resource: { buffer: b.pickOut } }, { binding: 3, resource: { buffer: b.intent } }] });
    this.trackBG = [0, 1].map((k) => d.createBindGroup({ layout: this.cpPick.pipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.trackU[k] } }, { binding: 1, resource: { buffer: b.parts } },
      { binding: 2, resource: { buffer: b.trackOut[k] } }, { binding: 3, resource: { buffer: b.intent } }] }));
    this.trackNearBG = [0, 1].map((k) => d.createBindGroup({ layout: this.cpTrackNear.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.trackU[k] } }, { binding: 1, resource: { buffer: b.parts } },
      { binding: 2, resource: { buffer: b.trackOut[k] } }, { binding: 4, resource: { buffer: b.cellStart } }] }));
    this.trackArgsBG = [0, 1].map((k) => d.createBindGroup({ layout: this.cpTrackArgs.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.trackU[k] } }, { binding: 2, resource: { buffer: b.trackOut[k] } },
      { binding: 5, resource: { buffer: b.trackArgs[k] } }] }));
    this.cpWatch.bg = d.createBindGroup({ layout: this.cpWatch.pipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.watchU } }, { binding: 1, resource: { buffer: b.parts } }, { binding: 2, resource: { buffer: b.watchOut } }] });
    this.watchNearBG = d.createBindGroup({ layout: this.cpWatchNear.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.watchU } }, { binding: 1, resource: { buffer: b.parts } }, { binding: 2, resource: { buffer: b.watchOut } },
      { binding: 3, resource: { buffer: b.cellStart } }] });
    this.watchArgsBG = d.createBindGroup({ layout: this.cpWatchArgs.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.watchU } }, { binding: 2, resource: { buffer: b.watchOut } }, { binding: 4, resource: { buffer: b.watchArgs } }] });
    this.cpListen.bg = d.createBindGroup({ layout: this.cpListen.pipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.listenU } }, { binding: 1, resource: { buffer: b.parts } },
      { binding: 2, resource: { buffer: b.genomes } }, { binding: 3, resource: { buffer: b.listen } }, { binding: 4, resource: { buffer: b.thermal } },
      { binding: 5, resource: { buffer: b.intent } }] });
    this.cpSurvey.bg = d.createBindGroup({ layout: this.cpSurvey.pipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.surveyU } }, { binding: 1, resource: { buffer: b.parts } },
      { binding: 2, resource: { buffer: b.genomes } }, { binding: 3, resource: { buffer: b.cellStart } },
      { binding: 4, resource: { buffer: b.survey } }] });
    this.cpNote.bg = d.createBindGroup({ layout: this.cpNote.pipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.noteU } }, { binding: 1, resource: { buffer: b.parts } },
      { binding: 2, resource: { buffer: b.genomes } }, { binding: 3, resource: { buffer: b.noteOut } },
      { binding: 4, resource: { buffer: b.thermal } }, { binding: 5, resource: { buffer: b.intent } }] });
    const pointBG = (view, k, pipe) => d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: view } }, { binding: 1, resource: { buffer: b.parts } }, { binding: 2, resource: { buffer: b.genomes } },
      { binding: 3, resource: { buffer: b.intent } },
      { binding: 5, resource: { buffer: b.focus } }, { binding: 6, resource: { buffer: b.bondsIn } },
      { binding: 8, resource: { buffer: b.touch } }, { binding: 9, resource: { buffer: b.sway } },
      { binding: 11, resource: { buffer: b.thermal } }, { binding: 12, resource: { buffer: this.cull[k].segs } },
      { binding: 16, resource: { buffer: b.quads } }, ...this._shapeEntries()] });
    const calcifyBG = (view, k, pipe) => d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: view } }, { binding: 1, resource: { buffer: b.parts } }, { binding: 2, resource: { buffer: b.genomes } },
      { binding: 5, resource: { buffer: b.focus } }, { binding: 9, resource: { buffer: b.sway } },
      { binding: 11, resource: { buffer: b.thermal } }, { binding: 12, resource: { buffer: this.cull[k].segs } },
      { binding: 16, resource: { buffer: b.quads } }, ...this._shapeEntries()] });
    // (shapeDirty reckons each species' bonds' kind too, into the focus buffer: bondSp in DRAW_WGSL)
    this.shapeDirtyBG = d.createBindGroup({ layout: this.cpShapeDirty.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.view } }, { binding: 34, resource: { buffer: b.focus } }, { binding: 2, resource: { buffer: b.genomes } }, { binding: 26, resource: { buffer: b.shapeList } }, { binding: 27, resource: { buffer: b.shapeBaked } }, { binding: 28, resource: { buffer: b.shapeArgs } }] });
    this.shapeBakeBG = d.createBindGroup({ layout: this.cpShapeBake.getBindGroupLayout(0), entries: [
      { binding: 2, resource: { buffer: b.genomes } }, { binding: 26, resource: { buffer: b.shapeList } },
      { binding: 24, resource: this.shapeTex.createView() }, { binding: 25, resource: this.shapePlansTex.createView() }] });
    const stoneEntries = (view, band) => [[0, view], [1, b.parts], [5, b.focus], [7, b.stoneList], [17, band]]
      .map(([binding, buffer]) => ({ binding, resource: { buffer } }));
    const stoneBG = (view) => [
      b.stoneBands.slice(0, 4).map((band) => d.createBindGroup({ layout: this.pStone.getBindGroupLayout(0), entries: stoneEntries(view, band) })),
      d.createBindGroup({ layout: this.pStoneEdge.getBindGroupLayout(0), entries: stoneEntries(view, b.stoneBands[4]) })];
    this.bgStone = stoneBG(b.viewC); this.bgStoneL = stoneBG(b.viewL); this.bgStoneS = stoneBG(b.viewS);
    const inbondRes = [null, b.intent, b.parts, b.bondsIn, b.inbondU, b.cellStart, b.touch, b.genomes, b.sway, null, b.aux];
    const inbondUse = [[2, 3, 4, 5], [1, 2, 3, 4, 5], [1, 2, 4, 5, 6, 7, 8], [2, 4, 5, 6, 8, 10]];
    this.inbondBG = [...this.cpInbond, this.cpCarry].map((pipe, k) => d.createBindGroup({ layout: pipe.getBindGroupLayout(0),
      entries: inbondUse[k].map((binding) => ({ binding, resource: { buffer: inbondRes[binding] } })) }));
    // (vsBridge sizes cells as vsPoint does, so it reads sway; vsLine doesn't)
    const lineBG = (pipe, view, k, sway = false) => d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: view } }, { binding: 1, resource: { buffer: b.parts } }, { binding: 2, resource: { buffer: b.genomes } },
      { binding: 3, resource: { buffer: b.intent } }, { binding: 4, resource: { buffer: b.livingList } }, { binding: 5, resource: { buffer: b.focus } },
      ...(sway ? [{ binding: 9, resource: { buffer: b.sway } }] : []), { binding: 11, resource: { buffer: b.thermal } }, { binding: 12, resource: { buffer: this.cull[k].segs } }] });
    this.flagStepBG = d.createBindGroup({ layout: this.cpFlagella.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.flagU } }, { binding: 1, resource: { buffer: b.parts } },
      { binding: 2, resource: { buffer: b.genomes } }, { binding: 3, resource: { buffer: b.intent } },
      { binding: 4, resource: { buffer: b.cellStart } }, { binding: 5, resource: { buffer: b.sway } },
      { binding: 6, resource: { buffer: b.flagella } }, { binding: 7, resource: { buffer: b.flagList } },
      { binding: 8, resource: { buffer: b.flagArgs } }] });
    const flagBG = (view) => d.createBindGroup({ layout: this.main.flagellum.getBindGroupLayout(0), entries: [
      { binding: 9, resource: { buffer: view } }, { binding: 10, resource: { buffer: b.flagella } },
      { binding: 11, resource: { buffer: b.flagList } }, { binding: 1, resource: { buffer: b.parts } },
      { binding: 2, resource: { buffer: b.genomes } }, { binding: 3, resource: { buffer: b.intent } },
      { binding: 12, resource: { buffer: b.focus } }, { binding: 13, resource: { buffer: b.thermal } }] });
    this.eventSyncBG = d.createBindGroup({ layout: this.cpEventSync.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.eventU } }, { binding: 1, resource: { buffer: b.ledger } },
      { binding: 2, resource: { buffer: b.genomes } }, { binding: 3, resource: { buffer: b.sway } },
      { binding: 4, resource: { buffer: b.evPool } }, { binding: 5, resource: { buffer: b.evState } }] });
    const eventBG = (view) => d.createBindGroup({ layout: this.main.eventFx.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.eventU } }, { binding: 6, resource: { buffer: view } },
      { binding: 7, resource: { buffer: b.evPool } }] });
    const recBG = (pipe) => d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.view } }, { binding: 1, resource: { buffer: b.parts } }, { binding: 2, resource: { buffer: b.genomes } },
      { binding: 16, resource: { buffer: b.quads } }, { binding: 39, resource: { buffer: b.pointRec } }, ...this._shapeEntries()] });
    this.prepArgsBG = d.createBindGroup({ layout: this.cpPointPrepArgs.getBindGroupLayout(0), entries: [
      { binding: 16, resource: { buffer: b.quads } }, { binding: 40, resource: { buffer: b.prepArgs } }] });
    const shapeAtlasOnly = this._shapeEntries().filter((e) => e.binding < 29);
    const prepBG = (pipe) => d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: b.view } }, { binding: 1, resource: { buffer: b.parts } }, { binding: 2, resource: { buffer: b.genomes } },
      { binding: 3, resource: { buffer: b.intent } }, { binding: 5, resource: { buffer: b.focus } }, { binding: 6, resource: { buffer: b.bondsIn } },
      { binding: 8, resource: { buffer: b.touch } }, { binding: 9, resource: { buffer: b.sway } }, { binding: 11, resource: { buffer: b.thermal } },
      { binding: 15, resource: { buffer: b.quads } }, { binding: 38, resource: { buffer: b.pointRec } }, ...shapeAtlasOnly] });
    this.prepFullBG = prepBG(this.cpPointPrep);
    this.prepBareBG = null;
    this.farBG = d.createBindGroup({ layout: this.main.pointFar.getBindGroupLayout(0), entries: [[0, b.view], [1, b.parts], [2, b.genomes], [3, b.intent], [5, b.focus], [9, b.sway], [11, b.thermal], [12, this.cull[0].segs], [16, b.quads]]
      .map(([binding, buffer]) => ({ binding, resource: { buffer } })) });
    this.recBG = { big: null, tiny: recBG(this.main.recTiny), granS: null, lobeS: null, flowS: null, granL: null, lobeL: null, flowL: null, biteGran: null, biteLobe: null, biteFlow: null };
    // each view's scene pass (the main view's, the loupe's, the close-up's: this.main's pipelines, at view k)
    this.sceneBG = [b.view, b.viewL, b.viewS].map((view, k) => ({ point: null, calcify: null, pointLean: null, line: lineBG(this.main.line, view, k), bridge: null, flagellum: flagBG(view), eventFx: eventBG(view) }));
    const bufs = (pipe, list, more = []) => d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [...list.map(([binding, buffer]) => ({ binding, resource: { buffer } })), ...more] });
    // the pipelines that may land late (_rebindLate makes theirs, now for those landed, the rest as they land)
    // (a portrait's bonds: the bonds' pass over the studio's buffers, setStudio)
    const studioBridgeBG = (pipe) => d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [
      [0, b.viewS], [1, b.studioParts], [2, b.studioGenomes], [3, b.studioIntent], [4, b.studioLiving], [5, b.studioFocus],
      [9, b.studioSway], [11, b.thermal], [12, this.cull[2].segs]].map(([binding, buffer]) => ({ binding, resource: { buffer } })) });
    this._mk = { pointBG, prepBG, recBG, calcifyBG, lineBG, bufs, studioBridgeBG };
    this.tubeBG = this.studioBG = this.studioBridgeBG = null;
    this._rebindLate();
  }

  // Max and coarse speeds' last drawn world (the canvas's format), carried onto the frames between draws
  _holdTarget(w, h) {
    const d = this.device;
    this.holdTex?.destroy();
    this.holdTex = d.createTexture({ size: [w, h], format: this.format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    this.holdView = this.holdTex.createView();
    this.holdBG = d.createBindGroup({ layout: this.pHold.getBindGroupLayout(0), entries: [
      { binding: 0, resource: this.sampler }, { binding: 1, resource: this.holdView }, { binding: 5, resource: { buffer: this.b.holdU } }] });
    this.holdCam = null;
  }

  // the ice's target (fsIce) for a view w x h, at fx.iceScale of it each way
  _iceTarget(w, h) {
    const s = this.fx.iceScale, size = [Math.max(1, Math.ceil(w * s)), Math.max(1, Math.ceil(h * s))];
    if (this.iceTex && this.iceTex.width === size[0] && this.iceTex.height === size[1]) return false;
    this.iceTex?.destroy();
    this.iceTex = this.device.createTexture({ size, format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING, label: 'ice' });
    this.iceView = this.iceTex.createView();
    this.iceBG = this.pIce ? this._iceBGOf() : null;
    return true;
  }

  _iceBGOf() {
    return this.device.createBindGroup({ layout: this.pIce.getBindGroupLayout(0), entries: [
      { binding: 2, resource: { buffer: this.b.post } }, { binding: 11, resource: { buffer: this.b.thermal } }] });
  }

  // the look lab (tools/looklab.mjs) swaps in a new composite shader while the page runs
  hotComposite(code) {
    this._needs('hotComposite');
    const d = this.device;
    const mod = d.createShaderModule({ code, label: 'post' });
    const rp = (constants) => d.createRenderPipeline({ layout: 'auto', label: 'fsComposite', primitive: { topology: 'triangle-list' },
      vertex: { module: mod, entryPoint: 'vsComp' }, fragment: { module: mod, entryPoint: 'fsComposite', targets: [{ format: this.format }], constants } });
    this.pComp = rp({}); this.pCompClear = rp({ MICRO_SUSPENSION: 0 });
    this.compBG = this.compBGOf(this.pComp); this.compClearBG = this.compBGOf(this.pCompClear);
    // (the lean composite is the old shader's: the full one draws from now on)
    this._compHot = true; this.pCompLean = this.pCompClearLean = null;
    for (const q of this.compParts) { q.p = [null, null]; q.bg = [null, null]; }
    return mod.getCompilationInfo().then((i) => i.messages.filter((m) => m.type === 'error').map((m) => `${m.lineNum}:${m.linePos} ${m.message}`));
  }

  /**
   * The page's translucent panels, in the view's pixels: [{ x, y, w, h, o }] (o: the panel's opacity), and sigma (view
   * pixels): the view under each is blurred as CSS's backdrop-filter: blur() would, drawn into targetTex after the
   * frame (GLASS_WGSL, _glass); [] for none.
   */
  setGlass(list, sigma = 6) { this.glass = list; this.glassSigma = sigma; }

  // A clear of size bytes at off in buf. A Pixel 3 (Adreno 630, Chrome 156) leaves untouched any clear whose offset is a
  // non-zero multiple of 64 KiB and whose size is under 64 KiB (runs/phone/cleartest.mjs): the living half of the
  // counts (at 2 MiB) was never cleared, each step's sort left gaps that kept the last step's particles, and within a
  // second every particle was a copy of a few, piled in one grid cell. Such clears copy from a buffer of zeros instead,
  // which clears there as anywhere.
  _clear(enc, buf, off, size) {
    if (off > 0 && off % 65536 === 0 && size < 65536) {
      this._zeros ||= this.device.createBuffer({ size: 65536, usage: GPUBufferUsage.COPY_SRC, label: 'zeros' });
      enc.copyBufferToBuffer(this._zeros, 0, buf, off, size);
    } else enc.clearBuffer(buf, off, size);
  }

  // each panel's strip of the view (with the blur's reach about it) copied out, blurred across into glassTex[1] (the
  // rows the blur down will read), then down into the view under the panel
  _glass(enc, tex, view) {
    const d = this.device, W = tex.width, H = tex.height;
    if (!this.glassTex || this.glassTex[0].width !== W || this.glassTex[0].height !== H) {
      this.glassTex?.forEach((t) => t.destroy());
      const U = GPUTextureUsage;
      this.glassTex = [U.COPY_DST, U.RENDER_ATTACHMENT].map((u) => d.createTexture({ size: [W, H], format: this.format, usage: U.TEXTURE_BINDING | u }));
      this.glassBG = [0, 1].map((k) => d.createBindGroup({ layout: this.pGlass[k].getBindGroupLayout(0), entries: [
        { binding: 0, resource: this.glassTex[k].createView() }, { binding: 1, resource: this.sampler }, { binding: 2, resource: { buffer: this.glassU[k] } }] }));
    }
    const sigma = this.glassSigma, m = Math.ceil(3 * sigma) + 2;
    d.queue.writeBuffer(this.glassU[0], 0, new Float32Array([1, 0, sigma, 0]));
    d.queue.writeBuffer(this.glassU[1], 0, new Float32Array([0, 1, sigma, 0]));
    const rects = [];
    for (const g of this.glass) {
      const x = Math.max(0, Math.floor(g.x)), y = Math.max(0, Math.floor(g.y));
      const x1 = Math.min(W, Math.ceil(g.x + g.w)), y1 = Math.min(H, Math.ceil(g.y + g.h));
      if (x1 <= x || y1 <= y || !(g.o > 0)) continue;
      const r = { x, y, x1, y1, o: Math.min(1, g.o), ox: Math.max(0, x - m), oy: Math.max(0, y - m), ox1: Math.min(W, x1 + m), oy1: Math.min(H, y1 + m) };
      enc.copyTextureToTexture({ texture: tex, origin: [r.ox, r.oy] }, { texture: this.glassTex[0], origin: [r.ox, r.oy] }, [r.ox1 - r.ox, r.oy1 - r.oy]);
      rects.push(r);
    }
    if (!rects.length) return;
    let pass = enc.beginRenderPass({ colorAttachments: [{ view: this.glassTex[1].createView(), loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' }] });
    pass.setPipeline(this.pGlass[0]); pass.setBindGroup(0, this.glassBG[0]);
    for (const r of rects) { pass.setScissorRect(r.x, r.oy, r.x1 - r.x, r.oy1 - r.oy); pass.draw(3); }
    pass.end();
    pass = enc.beginRenderPass({ colorAttachments: [{ view, loadOp: 'load', storeOp: 'store' }] });
    pass.setPipeline(this.pGlass[1]); pass.setBindGroup(0, this.glassBG[1]);
    for (const r of rects) { pass.setBlendConstant([r.o, r.o, r.o, r.o]); pass.setScissorRect(r.x, r.y, r.x1 - r.x, r.y1 - r.y); pass.draw(3); }
    pass.end();
  }

  resize(w, h) {
    w = Math.max(1, w | 0); h = Math.max(1, h | 0);
    if (this.size[0] === w && this.size[1] === h) return;
    this.size = [w, h];
    if (!this.drawing) return;
    const d = this.device;
    // The trails carry over: the last frame's image is reprojected into the new size once (the
    // reprojection samples by texture coordinate), then let go.
    this.carry?.tex.destroy();
    this.carry = null;
    if (this.accum) {
      const keep = this.accum[this.accIdx];
      this.accum[1 - this.accIdx].destroy();
      if (!this.clearAccum && this.lastCam) {
        this.carry = { tex: keep, bg: d.createBindGroup({ layout: this.main.reproj.getBindGroupLayout(0), entries: [
          { binding: 0, resource: this.sampler }, { binding: 1, resource: keep.createView() }, { binding: 5, resource: { buffer: this.b.reprojU } }] }) };
      } else keep.destroy();
      this.murkTex.destroy(); this.microTex.destroy();
    }
    const tex = (tw, th) => d.createTexture({ size: [Math.max(1, tw), Math.max(1, th)], format: HDR, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    this.accum = [tex(w, h), tex(w, h)];
    // the stone cache: a little more than the view on every side (STONE_MARGIN), so it serves while the view pans and
    // zooms a little (_stoneStale); the stone targets it is lit from, at its size; and the view's scene (cells over
    // stone) and each pixel's place in the pile, which the composite reads
    const cw = Math.ceil(w * STONE_MARGIN), ch = Math.ceil(h * STONE_MARGIN);
    this.stoneSize = [cw, ch];
    this.stoneCam = null;
    [...(this.stoneTex ?? []), this.stoneCache, this.mudCache, this.sceneTex, this.orderTex].forEach((t) => t?.destroy());
    this.stoneTex = [tex(cw, ch), tex(cw, ch), d.createTexture({ size: [cw, ch], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT })];
    this.stoneView = this.stoneTex.map((t) => t.createView());
    this.stoneCache = tex(cw, ch);
    this.stoneCacheView = this.stoneCache.createView();
    // (and the dry floor's look beside it: fsStoneCache's second target, which the composite reads)
    this.mudCache = tex(cw, ch);
    this.mudCacheView = this.mudCache.createView();
    this.sceneTex = tex(w, h);
    this.sceneView = this.sceneTex.createView();
    this.orderTex = tex(w, h);
    this.orderView = this.orderTex.createView();
    this.cacheBG = d.createBindGroup({ layout: this.pStoneCache.getBindGroupLayout(0), entries: [
      { binding: 0, resource: this.sampler }, { binding: 6, resource: { buffer: this.b.viewC } },
      { binding: 7, resource: this.stoneView[0] }, { binding: 8, resource: this.stoneView[1] }] });
    this._mudBGOf = () => d.createBindGroup({ layout: this.pMudCache.getBindGroupLayout(0), entries: [
      { binding: 2, resource: { buffer: this.b.post } }, { binding: 6, resource: { buffer: this.b.viewC } }, { binding: 11, resource: { buffer: this.b.thermal } }] });
    this.mudBG = this.pMudCache ? this._mudBGOf() : null;
    this._mudKey = null;
    this.bloom = this._bloomChain(this.sceneView, w, h, this.bloom);
    this.murkTex = tex(w >> 2, h >> 2);
    // the eyepiece's field stop and dust for each pixel of the view (opticsMain, worked out again when they change: opticsKey)
    this.opticsTex?.destroy();
    this.opticsTex = d.createTexture({ size: [w, h], format: 'rgba32float', usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING });
    this.opticsBG = d.createBindGroup({ layout: this.cpOptics.getBindGroupLayout(0), entries: [
      { binding: 2, resource: { buffer: this.b.post } }, { binding: 25, resource: this.opticsTex.createView() }] });
    this.opticsKey = null;
    // the sea's surface every 4 pixels of the view, for the composite from close up (seaFieldMain)
    this.seaFieldTex?.forEach((t) => t.destroy());
    this.seaFieldTex = [0, 1].map(() => d.createTexture({ size: [Math.ceil(w / 4) + 1, Math.ceil(h / 4) + 1], format: 'rgba16float', usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING }));
    this.seaFieldBG = d.createBindGroup({ layout: this.cpSeaField.getBindGroupLayout(0), entries: [
      { binding: 2, resource: { buffer: this.b.post } }, { binding: 13, resource: this.seaView }, { binding: 14, resource: this.seaSampler },
      { binding: 21, resource: this.seaFieldTex[0].createView() }, { binding: 22, resource: this.seaFieldTex[1].createView() }] });
    // the composite's smooth fields (fsField)
    this.fieldTex?.forEach((t) => t.destroy());
    this.fieldTex = [0, 1, 2].map(() => d.createTexture({ size: [Math.ceil(w / FIELD_STEP), Math.ceil(h / FIELD_STEP)], format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC }));
    this.fieldViews = this.fieldTex.map((t) => t.createView());
    // (the last frame's field A, for the trails' carry: fsReprojFilm; none yet at this size)
    this.fieldWas?.destroy();
    this.fieldWas = d.createTexture({ size: [Math.ceil(w / FIELD_STEP), Math.ceil(h / FIELD_STEP)], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    this._fieldDrawn = this._fieldWasOK = false;
    this._iceTarget(w, h);
    this.fieldBG = d.createBindGroup({ layout: this.pField.getBindGroupLayout(0), entries: [
      { binding: 0, resource: this.sampler }, { binding: 2, resource: { buffer: this.b.post } }, { binding: 11, resource: { buffer: this.b.thermal } },
      { binding: 13, resource: this.seaView }, { binding: 14, resource: this.seaSampler },
      { binding: 23, resource: this.seaFieldTex[0].createView() }, { binding: 24, resource: this.seaFieldTex[1].createView() }] });
    this.murkView = this.murkTex.createView();
    this.microTex = tex(w, h);
    this.microView = this.microTex.createView();
    this.liveTex?.destroy();
    this.liveTex = tex(w, h);
    this.liveView = this.liveTex.createView();
    this._speckBGOf = () => d.createBindGroup({ layout: this.pSpeck.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: this.b.post } }, { binding: 1, resource: { buffer: this.b.microU } },
      { binding: 4, resource: { buffer: this.b.specks } }, { binding: 5, resource: this.sampler }, { binding: 6, resource: this.murkView }] });
    this.speckBG = this.pSpeck ? this._speckBGOf() : null;
    this.murkBG = d.createBindGroup({ layout: this.pMurk.getBindGroupLayout(0), entries: [{ binding: 2, resource: { buffer: this.b.post } }] });
    this.accumViews = this.accum.map((t) => t.createView());
    const litBG = (pipe) => this.accumViews.map((v) => d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: this.sampler }, { binding: 1, resource: v },
      { binding: 12, resource: this.liveView },
      { binding: 16, resource: this.stoneCacheView }, { binding: 17, resource: { buffer: this.b.stoneXf } }] }));
    this.litBG = litBG(this.pStoneLit);
    this.litSceneBG = litBG(this.pStoneLitScene);
    const compBG = (pipe) => d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: this.sampler }, { binding: 1, resource: this.sceneView },
      { binding: 2, resource: { buffer: this.b.post } }, { binding: 3, resource: this.bloom.views[0] },
      { binding: 7, resource: this.orderView }, { binding: 9, resource: this.murkView },
      { binding: 10, resource: this.microView }, { binding: 11, resource: { buffer: this.b.thermal } }, { binding: 12, resource: this.liveView },
      { binding: 18, resource: this.fieldViews[0] }, { binding: 19, resource: this.fieldViews[1] }, { binding: 28, resource: this.fieldViews[2] },
      { binding: 26, resource: this.opticsTex.createView() }, { binding: 29, resource: this.iceView },
      { binding: 17, resource: { buffer: this.b.stoneXf } }, { binding: 30, resource: this.mudCacheView }] });
    this.compBG = this.pComp ? compBG(this.pComp) : null;
    this.compClearBG = this.pCompClear ? compBG(this.pCompClear) : null;
    this.compLeanBG = this.pCompLean ? compBG(this.pCompLean) : null;
    this.compClearLeanBG = this.pCompClearLean ? compBG(this.pCompClearLean) : null;
    for (const q of this.compParts) q.bg = q.p.map((p) => p && compBG(p));
    this.compBGOf = compBG;
    this.reprojBG = this.accumViews.map((v) => d.createBindGroup({ layout: this.main.reproj.getBindGroupLayout(0), entries: [
      { binding: 0, resource: this.sampler }, { binding: 1, resource: v }, { binding: 5, resource: { buffer: this.b.reprojU } }] }));
    this.reprojFilmBG = this.accumViews.map((v) => d.createBindGroup({ layout: this.main.reprojFilm.getBindGroupLayout(0), entries: [
      { binding: 0, resource: this.sampler }, { binding: 1, resource: v }, { binding: 2, resource: { buffer: this.b.post } },
      { binding: 5, resource: { buffer: this.b.reprojU } }, { binding: 18, resource: this.fieldViews[0] }, { binding: 31, resource: this.fieldWas.createView() }] }));
    this._holdTarget(w, h);
    this.clearAccum = !this.carry;
    this.b.splat?.destroy();
    this.b.splat = d.createBuffer({ size: w * h * 20, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    this._splatBGs();
  }

  // A view's bloom (src: its scene, w × h): BLOOM_LEVELS targets, each half the last's size, the scene blurred down
  // them and back up into the first (_drawBloom), which its composite reads. old: the chain it replaces.
  _bloomChain(src, w, h, old) {
    const d = this.device;
    old?.tex.forEach((t) => t.destroy());
    const tex = Array.from({ length: BLOOM_LEVELS }, (_, i) => d.createTexture({ size: [Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))], format: HDR,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING }));
    const views = tex.map((t) => t.createView());
    const bg = (pipe, view) => d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: this.sampler }, { binding: 1, resource: view }] });
    return { tex, views, down: views.map((_, i) => bg(this.pDown, i ? views[i - 1] : src)),
      up: views.slice(1).map((v, i) => ({ target: views[i], bg: bg(this.pUp, v) })).reverse() };
  }

  // A bloom chain's passes, or with the bloom off its first target cleared (the halation and the veil read it too)
  _drawBloom(enc, c) {
    if (!(this._bloom() > 0)) {
      enc.beginRenderPass({ colorAttachments: [{ view: c.views[0], loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' }] }).end();
      return;
    }
    c.views.forEach((view, i) => {
      const pass = enc.beginRenderPass({ colorAttachments: [{ view, loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' }] });
      pass.setPipeline(this.pDown); pass.setBindGroup(0, c.down[i]); pass.draw(3); pass.end();
    });
    for (const u of c.up) {
      const pass = enc.beginRenderPass({ colorAttachments: [{ view: u.target, loadOp: 'load', storeOp: 'store' }] });
      pass.setPipeline(this.pUp); pass.setBindGroup(0, u.bg); pass.draw(3); pass.end();
    }
  }

  _splatBGs() {
    const d = this.device, b = this.b;
    if (!b.splat || !b.parts) return;
    this.splatBG = d.createBindGroup({ layout: this.cpSplat.getBindGroupLayout(0), entries: [[0, b.view], [1, b.parts], [2, b.genomes], [3, b.intent], [5, b.focus], [9, b.sway], [11, b.thermal], [12, this.cull[0].segs], [13, b.splat], [15, b.quads]]
      .map(([binding, buffer]) => ({ binding, resource: { buffer } })) });
    this.splatDrawBG = d.createBindGroup({ layout: this.main.splat.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: b.view } }, { binding: 14, resource: { buffer: b.splat } }] });
    this.listBG = d.createBindGroup({ layout: this.cpList.getBindGroupLayout(0), entries: [[0, b.view], [1, b.parts], [2, b.genomes], [3, b.intent], [5, b.focus], [9, b.sway], [11, b.thermal], [12, this.cull[0].segs], [15, b.quads], [18, b.smallArgs], [19, b.small]]
      .map(([binding, buffer]) => ({ binding, resource: { buffer } })) });
    this.smallBG = d.createBindGroup({ layout: this.main.small.getBindGroupLayout(0), entries: [[0, b.view], [20, b.small]].map(([binding, buffer]) => ({ binding, resource: { buffer } })) });
  }

  _ensureLoupeTex(L) {
    if (this.loupeTex && this.loupeSize === L) return;
    this.loupeTex?.forEach((t) => t.destroy());
    this.loupeSize = L;
    // its scene pass's targets: the cells' light, and the living alone (_drawScene)
    this.loupeTex = [0, 1].map(() => this.device.createTexture({ size: [L, L], format: HDR, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING }));
    this.loupeView = this.loupeTex.map((t) => t.createView());
    this.loupeStoneTex?.forEach((t) => t.destroy());
    this.loupeStoneTex = [HDR, HDR, 'depth32float'].map((format) => this.device.createTexture({ size: [L, L], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | (format === HDR ? GPUTextureUsage.TEXTURE_BINDING : 0) }));
    this.loupeStoneView = this.loupeStoneTex.map((t) => t.createView());
    this.loupeSceneTex?.destroy();
    this.loupeSceneTex = this.device.createTexture({ size: [L, L], format: HDR, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    this.loupeSceneView = this.loupeSceneTex.createView();
    this.loupeLitBG = this._litMicroBG(this.loupeView, this.b.viewL, this.loupeStoneView);
    this.loupeBloom = this._bloomChain(this.loupeSceneView, L, L, this.loupeBloom);
    this.loupeBG = this.pLoupe ? this._loupeBGOf() : null;
  }

  _loupeBGOf() {
    return this.device.createBindGroup({ layout: this.pLoupe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: this.sampler }, { binding: 1, resource: this.loupeSceneView },
      { binding: 2, resource: { buffer: this.b.post } }, { binding: 3, resource: this.loupeBloom.views[0] }, { binding: 4, resource: { buffer: this.b.loupeU } },
      { binding: 6, resource: { buffer: this.b.viewL } }, { binding: 12, resource: this.loupeView[1] },
      { binding: 11, resource: { buffer: this.b.thermal } }, { binding: 13, resource: this.seaView }, { binding: 14, resource: this.seaSampler }] });
  }

  // Whether the stone cache must be drawn again (and if so, from here): stone lies still, so it is drawn and lit once
  // and served from then on, panned and scaled to the view, until the view leaves what it holds or zooms more than
  // STONE_ZOOM from where it was drawn, or what it shows may have changed (a new world, the selected grain, the focus,
  // the exposure or detail settings; and, while the world runs, at most every STONE_EVERY seconds, as grains wear,
  // settle and grow).
  _stoneStale(cam, W, H, selId, realT) {
    const c = this.stoneCam, [cw, ch] = this.stoneSize;
    const key = [selId >>> 0, this.focusVer, this.settings.exposure, this.settings.lod, this.worldGeneration].join();
    let stale = !c || key !== this.stoneKey;
    if (!stale) {
      // what it holds: no farther from where it was drawn than its edge, nor than half the world (each grain is drawn
      // once, nearest that point, so past the wrap it holds nothing); a pixel's slack
      const r = cam.ppu / c.ppu, [dx, dy] = this._fromStone(cam), [gx, gy] = this.grid, px = 1 / cam.ppu;
      const hx = Math.min(cw / (2 * c.ppu), gx / 2) + px, hy = Math.min(ch / (2 * c.ppu), gy / 2) + px;
      stale = r > STONE_ZOOM || r < 1 / STONE_ZOOM || Math.abs(dx) + W / (2 * cam.ppu) > hx || Math.abs(dy) + H / (2 * cam.ppu) > hy;
    }
    if (stale) { Object.assign(this, { stoneCam: { x: cam.x, y: cam.y, ppu: cam.ppu }, stoneKey: key, stoneTick: this.tick, stoneT: realT }); return 2; }
    // while the world runs (grains wear away and reefs grow), every so often lit again where it is (1: over frames)
    if (this.tick !== this.stoneTick && Math.abs(realT - this.stoneT) > this.fx.stoneEvery) { Object.assign(this, { stoneTick: this.tick, stoneT: realT }); return 1; }
    return 0;
  }

  // how far the view's camera lies from the stone cache's, across the world's wrap
  _fromStone(cam) {
    const c = this.stoneCam, [gx, gy] = this.grid;
    return [cam.x - c.x - gx * Math.round((cam.x - c.x) / gx), cam.y - c.y - gy * Math.round((cam.y - c.y) / gy)];
  }

  // the loupe's or close-up's stone lit under its cells (fsStoneLitMicro), at its own view (cells: its scene pass's
  // targets, the cells' light and the living alone)
  _litMicroBG(cells, view, stone) {
    return this.device.createBindGroup({ layout: this.pStoneLitM.getBindGroupLayout(0), entries: [
      { binding: 0, resource: this.sampler }, { binding: 1, resource: cells[0] }, { binding: 12, resource: cells[1] },
      { binding: 6, resource: { buffer: view } }, { binding: 7, resource: stone[0] }, { binding: 8, resource: stone[1] }] });
  }

  _lightStone(enc, target, pipe, bg) {
    const pass = enc.beginRenderPass({ colorAttachments: [{ view: target, loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' }] });
    pass.setPipeline(pipe); pass.setBindGroup(0, bg); pass.draw(3); pass.end();
  }

  /**
   * Focus: kinds = Uint32Array(MAXK / 32) bitmask over genome slots (null = no filter),
   * members = sorted Uint32Array of particle ids to highlight (null = none).
   */
  setFocus({ kinds = null, roleMask = 7, stateMode = 0, mute = 0.16, members = null, memberKind = 0xffffffff } = {}) {
    const f = this.focus;
    this.focusVer++; // (stone is dimmed outside the focus: the stone cache is drawn again)
    f.on = kinds ? 1 : 0;
    f.roleMask = roleMask; f.stateMode = stateMode; f.mute = mute;
    f.memberKind = memberKind;
    f.memberN = members ? Math.min(members.length, FOCUS_MAX) : 0;
    if (kinds) this.device.queue.writeBuffer(this.b.focus, 0, kinds, 0, MAXK / 32);
    if (f.memberN) this.device.queue.writeBuffer(this.b.focus, MAXK / 32 * 4, members, 0, f.memberN);
  }

  _ensureSpecTex(w, h) {
    if (this.specTex && this.specSize[0] === w && this.specSize[1] === h) return;
    this.specTex?.forEach((t) => t.destroy());
    this.specSize = [w, h];
    this.specTex = [0, 1].map(() => this.device.createTexture({ size: [w, h], format: HDR, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING }));
    this.specView = this.specTex.map((t) => t.createView());
    this.specStoneTex?.forEach((t) => t.destroy());
    this.specStoneTex = [HDR, HDR, 'depth32float'].map((format) => this.device.createTexture({ size: [w, h], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | (format === HDR ? GPUTextureUsage.TEXTURE_BINDING : 0) }));
    this.specStoneView = this.specStoneTex.map((t) => t.createView());
    this.specSceneTex?.destroy();
    this.specSceneTex = this.device.createTexture({ size: [w, h], format: HDR, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    this.specSceneView = this.specSceneTex.createView();
    this.specLitBG = this._litMicroBG(this.specView, this.b.viewS, this.specStoneView);
    this.specBloom = this._bloomChain(this.specSceneView, w, h, this.specBloom);
    this.specBG = this.pPlain ? this._specBGOf() : null;
  }

  _specBGOf() {
    return this.device.createBindGroup({ layout: this.pPlain.getBindGroupLayout(0), entries: [
      { binding: 0, resource: this.sampler }, { binding: 1, resource: this.specSceneView },
      { binding: 2, resource: { buffer: this.b.postPlain } }, { binding: 3, resource: this.specBloom.views[0] },
      { binding: 6, resource: { buffer: this.b.viewS } }, { binding: 12, resource: this.specView[1] }] });
  }

  gridFor(n, aspect) {
    const cells = Math.min(n / this.K.density, MAX_CELLS);
    const gw = Math.max(3, Math.round(Math.sqrt(cells * aspect)));
    let gh = Math.max(3, Math.round(cells / gw));
    if (gw * gh > MAX_CELLS) gh = Math.floor(MAX_CELLS / gw);
    return [gw, gh];
  }

  /**
   * Create a new universe of n particles (n <= capacity). Each world draws its own tide pattern,
   * opening light, husks and founding community. Life starts sparse: K.foundLife of the particles, in
   * K.foundColonies small colonies in empty water, as a world recovering from a collapse begins again.
   */
  seed(n, { aspect = 16 / 9, rng = Math.random } = {}) {
    this._finishHalf();
    this._lerpN = 0; this._lerpOk = false;
    const d = this.device;
    this.worldGeneration++;
    this._dropSetDown();
    this.abio = 0;
    this.season = 1;
    n = Math.min(n, this.capacity);
    this.count = n;
    this.grid = this.gridFor(n, aspect);
    this.simTime = 0;
    this.frameNo = 0;
    this._clearSubMarks();
    this.tick = 0;
    this.seedValue = (rng() * 0xffffffff) >>> 0;
    this.sorted = false;
    this.ambient = mix(0.12, 0.3, rng());
    this.temp = mix(10, 22, rng());
    this.excursion = 0;
    this.randomizeTide(rng);
    this.randomizeCurrents(rng);
    const husk = mix(0.02, 0.06, rng()), silt = 1 - husk - this.K.foundLife;
    // Bedrock outcrops: from none to about 8% of the area, each about a chain of discs a few cells across (rockChance).
    const cells = this.grid[0] * this.grid[1];
    const rockR = mix(1.2, 3.0, rng());
    const cover = rng() ** 1.5 * 0.08 * this.K.rocks;
    // z: the world's own seed for fields that last (reefGround; sim.seed changes every step), 24 bits a float keeps exactly
    this.rock.set([Math.min(256, Math.round((cover * cells) / (10 * rockR * rockR))), rockR, this.seedValue >>> 8, 0]);

    const gbuf = new ArrayBuffer(MAXK * G_BYTES);
    const gu = new Uint32Array(gbuf);
    const gf = new Float32Array(gbuf);
    const matterCols = [[0.3, 0.34, 0.46], [0.7, 0.93, 1.0], [0.5, 0.35, 0.25], [0.62, 0.57, 0.5], [0.8, 0.7, 0.45]];
    for (let m = 0; m < FIRST_LIFE; m++) {
      const g = archetypeGenome('plankton', rng, this.K);
      g.col = packUnorm(...matterCols[m]);
      writeGenome(gu, gf, m, g);
    }
    const head = new Uint32Array(META_CLAIM);
    // Each world draws its own founding mix.
    const weights = ARCHETYPE_TYPES.map(() => rng() ** 2);
    const total = weights.reduce((a, b) => a + b, 0);
    const draw = (w, sum) => {
      let pick = rng() * sum, i = 0;
      while (i < w.length - 1 && pick >= w[i]) pick -= w[i++];
      return ARCHETYPE_TYPES[i];
    };
    const plan = Array.from({ length: Math.min(MAXK - FIRST_LIFE, Math.round(this.K.foundKinds)) }, () => draw(weights, total));
    // a world starts as a food pyramid: at most K.foundHunt of its founders eat flesh (the rest redrawn)
    const eatsFlesh = (t) => t === 'hunter' || t === 'crawler';
    const plants = weights.map((w, i) => (eatsFlesh(ARCHETYPE_TYPES[i]) ? 0 : w));
    const plantSum = plants.reduce((a, b) => a + b, 0);
    let hunters = plan.filter(eatsFlesh).length;
    for (let s = 0; s < plan.length && hunters > Math.floor(this.K.foundHunt * plan.length) && plantSum > 0; s++) {
      if (eatsFlesh(plan[s])) { plan[s] = draw(plants, plantSum); hunters--; }
    }
    // K.foundEach: every core niche founded at least this many times (producers, grazers, hunters,
    // scavengers), taking the places of the commonest founding plans; the rest stay as drawn
    if (this.K.foundEach > 0) {
      const niches = [['reef', 'plankton', 'filament'], ['grazer'], ['hunter'], ['scavenger']];
      const nicheOf = (t) => niches.findIndex((n) => n.includes(t));
      for (const n of niches) {
        let have = plan.filter((t) => n.includes(t)).length;
        while (have < this.K.foundEach) {
          // replace one founder of the niche with the most founders (never one this pass still needs)
          const counts = niches.map((m) => plan.filter((t) => m.includes(t)).length);
          const from = counts.indexOf(Math.max(...counts.map((c, i) => (niches[i] === n ? -1 : c))));
          const at = plan.findIndex((t) => nicheOf(t) === from);
          if (at < 0) break;
          plan[at] = n[Math.floor(rng() * n.length)];
          have++;
        }
      }
    }
    head[0] = n;
    head[1] = plan.length;
    // founders suit the water they will live in: the background, warmed a little by life
    const warm = this.temp + 3;
    // each world draws the share of its founders that are random sparks (as abiogenesis makes) rather
    // than designed body plans, so worlds begin differently
    const randomShare = rng();
    plan.forEach((type, s) => {
      const g = rng() < randomShare ? randomGenome(rng, this.K, warm) : archetypeGenome(type, rng, this.K, warm);
      g.serial = s + 1;
      writeGenome(gu, gf, FIRST_LIFE + s, g);
      head[META_SLOT + FIRST_LIFE + s] = 1;
    });
    d.queue.writeBuffer(this.b.genomes, 0, gbuf);
    d.queue.writeBuffer(this.b.ledger, 0, head);
    this.founders = plan.length;

    this._writeSim({ seedKinds: plan.length, pSilt: silt, pHusk: husk });
    // the water starts at the background everywhere; framboids and crowds warm it within a minute
    const water = new Float32Array(cells).fill(this.tbg);
    d.queue.writeBuffer(this.b.thermal, 0, water);
    // the pool's floor, from the world's seed, and the order in which it freezes
    this.relief = makeRelief(this.grid[0], this.grid[1], this.seedValue);
    this.floor = null;
    d.queue.writeBuffer(this.b.thermal, MAX_CELLS * 4, this.relief);
    d.queue.writeBuffer(this.b.thermal, 2 * MAX_CELLS * 4, (this.iceOrder = makeIceOrder(this.grid[0], this.grid[1], this.seedValue, this.relief)));
    this.level = 1; this.rain = 0; this.sky = 1; this.evap = 0; this.turb = 1; this.frost = 0; this.freezing = 0; this.frostNight = 0; this.mudRain = 0; this.parch = 0; this.duck.fill(0); this.drops.fill(0);
    const enc = d.createCommandEncoder();
    this._clear(enc, this.b.ledger, this._heatAccAt(), cells * 4);
    // no ice
    this._clear(enc, this.b.thermal, 3 * MAX_CELLS * 4, (THERMAL_WORDS - 3 * MAX_CELLS) * 4);
    enc.clearBuffer(this.b.heatTiles);
    enc.clearBuffer(this.b.counts);
    this._clear(enc, this.b.ledger, LEDGER_HEAD, n * 4);
    this._clear(enc, this.b.ledger, this._splAt(), SPL_WORDS * 4);
    enc.clearBuffer(this.b.frameCtr);
    const pass = enc.beginComputePass();
    pass.setPipeline(this.cp.seedMain.pipe);
    pass.setBindGroup(0, this.cp.seedMain.bg);
    pass.dispatchWorkgroups(Math.ceil(n / 256));
    pass.end();
    d.queue.submit([enc.finish()]);
    this.clearAccum = true;
  }

  /**
   * The floor shifts (moving geography, docs/catastrophes.md): toward the floor of epoch `k` (a share `drift` of it
   * redrawn from the seed and k), easing there over `secs` simulated seconds (stepFloor uploads it each frame
   * the time moves, so the shore creeps rather than jumps). The new floor is worked out a little each frame first
   * (FLOOR_MS of stepFloor's): all at once, a large world's was a hitch as an era began.
   */
  shiftFloor(k, drift, secs = 120) {
    if (!this.relief || !(drift > 0)) return;
    const [gw, gh] = this.grid, seed = this.seedValue, eng = this;
    const work = function* () {
      if (!eng._hasSeedRelief()) { eng.reliefBase = yield* reliefSteps(gw, gh, seed); eng.reliefSeed = seed; }
      const a = eng.reliefBase, b = yield* reliefSteps(gw, gh, (seed ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0);
      return yield* rankSteps(a.map((x, i) => x * (1 - drift) + b[i] * drift));
    };
    this.floor = { work: work(), secs, at: -Infinity, k, drift };
  }
  // the floor the seed draws (an era's shift starts from it, the ice order is built on it), kept once worked out
  _hasSeedRelief() { return this.reliefBase?.length === this.grid[0] * this.grid[1] && this.reliefSeed === this.seedValue; }
  _seedRelief() {
    if (!this._hasSeedRelief()) { this.reliefBase = makeRelief(this.grid[0], this.grid[1], this.seedValue); this.reliefSeed = this.seedValue; }
    return this.reliefBase;
  }
  stepFloor() {
    const f = this.floor;
    if (!f) return;
    if (f.work) {
      const end = performance.now() + FLOOR_MS;
      let r;
      do r = f.work.next(); while (!r.done && performance.now() < end);
      if (!r.done) return;
      Object.assign(f, { work: null, from: this.relief.slice(), to: r.value, t0: this.simTime });
    }
    // under a full pool nothing reads or draws the floor: it takes its new shape at once. Easing, it is
    // uploaded (the whole field) four times a simulated second, creep enough for the shore
    const u = this.level < 1 ? Math.min(1, (this.simTime - f.t0) / f.secs) : 1;
    if (u < 1 && this.simTime - f.at < 0.25) return;
    f.at = this.simTime;
    const e = u * u * (3 - 2 * u);
    for (let i = 0; i < f.to.length; i++) this.relief[i] = f.from[i] + (f.to[i] - f.from[i]) * e;
    this.device.queue.writeBuffer(this.b.thermal, MAX_CELLS * 4, this.relief);
    if (u >= 1) this.floor = null;
  }

  /** Three active tide waves (the fourth is left idle for the first climate era to raise) with random phases. */
  randomizeTide(rng = Math.random) {
    for (let k = 0; k < 4; k++) {
      this.newTideWave(k, rng);
      this.tide[k * 4 + 3] = k < 3 ? mix(0.6, 1.1, rng()) : 0;
    }
  }

  /** A torus-periodic tide wave in slot k (amplitude untouched): integer wave numbers, a slow drift, a phase. */
  newTideWave(k, rng = Math.random) {
    let a = 0, b = 0;
    while (a === 0 && b === 0) { a = Math.round(mix(-3, 3, rng())); b = Math.round(mix(-3, 3, rng())); }
    this.tide[k * 4] = a;
    this.tide[k * 4 + 1] = b;
    this.tide[k * 4 + 2] = (rng() < 0.5 ? -1 : 1) * mix(0.008, 0.03, rng()) * (this.K.tideSpeed ?? 1);
    this.tidePh[k] = rng() * Math.PI * 2;
  }

  /** Divergence-free, torus-periodic currents. Returns the new wave table. */
  randomizeCurrents(rng = Math.random, into = this.waves) {
    const [W, H] = this.grid;
    for (let k = 0; k < 4; k++) {
      const L = mix(14, 34, rng());
      const th = rng() * Math.PI * 2;
      let kx = Math.round((W / L) * Math.cos(th));
      const ky = Math.round((H / L) * Math.sin(th));
      if (kx === 0 && ky === 0) kx = 1;
      into[k * 4] = (Math.PI * 2 * kx) / W;
      into[k * 4 + 1] = (Math.PI * 2 * ky) / H;
      into[k * 4 + 2] = (rng() < 0.5 ? -1 : 1) * mix(0.04, 0.12, rng());
      into[k * 4 + 3] = mix(0.08, 0.16, rng());
    }
    return into;
  }

  /** The background water temperature: the climate's, the tide's season (±2.5°) and any excursion. */
  get tbg() { return this.temp + (2.5 * (this.season - 0.55)) / 0.45 + this.excursion; }

  // The GPU's clock: simulated time modulo SIM_CLOCK (shaders.js), and what it wraps off folded into the
  // tide's, the currents' and the water's edge's phases here, in f64, so the light, the flow and the edge are
  // continuous across a wrap (and the wraps counted, Sim.wraps, for the swimmers' beats: beatFold).
  // Raindrops' times go relative to it. The real-time clock (drawing) wraps at REAL_WRAP.
  _clock() {
    const base = Math.floor(this.simTime / SIM_CLOCK) * SIM_CLOCK, c = (this._clk ??= { tidePh: new Float32Array(4), wavePh: new Float32Array(4), drops: new Float32Array(16), edgePh: new Float32Array(4) });
    for (let k = 0; k < 4; k++) {
      c.tidePh[k] = (this.tidePh[k] + this.tide[k * 4 + 2] * base) % (2 * Math.PI);
      c.wavePh[k] = (k * 1.7 + this.waves[k * 4 + 2] * base) % (2 * Math.PI);
      c.drops.set([this.drops[k * 4], this.drops[k * 4 + 1], this.drops[k * 4 + 2] - base, this.drops[k * 4 + 3]], k * 4);
    }
    for (let k = 0; k < 3; k++) c.edgePh[k] = (EDGE_SWAY_W[k] * base) % (2 * Math.PI);
    c.t = this.simTime - base;
    return c;
  }

  // How rough the sea is, 0 calm to 1 a full storm: the rain, more with the storm's currents (turb), unless the tunables
  // hold it.
  get seaRough() {
    if (this.seaTune.rough >= 0) return this.seaTune.rough;
    return Math.min(1, this.rain * (0.6 + 0.65 * Math.min(1, Math.max(0, (this.turb - 1) / 1.6))));
  }

  // The sea made again from the tunables' waves (src/seatune.js); reroll: a new sea and wind too.
  seaRebuild(reroll = false) {
    this.seaSpec = seaSpecOf(SEA, this.seaTune);
    this._seaVer++;
    if (reroll) this._seaRoll = (this._seaRoll ?? 0) + 1;
  }

  /**
   * Where world point (wx, wy) shows in the main view, as an offset from where it lies (device pixels of the view
   * drawn now at ppu): the water bends the view (fsComposite: the pixel at x shows the scene at x + shift(x)), so a
   * point lying at c shows at the x with x + shift(x) = c, found in two steps of x = c - shift(x). From the grids the
   * GPU last drew (seaShiftMap), each sampled where the point lay in its own view and carried on to now from the two,
   * as they come back a frame or two late. [0, 0] without the water.
   */
  /** Whether the water bends the view by a quarter pixel or more anywhere (else seaShift is zero for any purpose). */
  seaBending() { return this.seaShifts.some((m) => m.max >= 0.25); }

  seaShift(wx, wy, cam) {
    const S = this.seaShifts;
    if (!this.seaBending()) return [0, 0];
    const [W, H] = this.grid;
    const at = (m, ox, oy) => {
      const c = m.cam;
      let dx = wx - c.x, dy = wy - c.y;
      dx -= W * Math.round(dx / W); dy -= H * Math.round(dy / H);
      // (in that view's pixels, then the grid's cells)
      const gx = ((dx * c.ppu + c.w / 2 + ox * (c.ppu / cam.ppu)) / c.w) * SHIFT_W - 0.5, gy = ((dy * c.ppu + c.h / 2 + oy * (c.ppu / cam.ppu)) / c.h) * SHIFT_H - 0.5;
      const x0 = Math.max(0, Math.min(SHIFT_W - 1, Math.floor(gx))), y0 = Math.max(0, Math.min(SHIFT_H - 1, Math.floor(gy)));
      const x1 = Math.min(SHIFT_W - 1, x0 + 1), y1 = Math.min(SHIFT_H - 1, y0 + 1), fx = Math.max(0, Math.min(1, gx - x0)), fy = Math.max(0, Math.min(1, gy - y0));
      const v = (x, y, k) => m.data[(y * SHIFT_W + x) * 2 + k];
      const lerp = (k) => (v(x0, y0, k) * (1 - fx) + v(x1, y0, k) * fx) * (1 - fy) + (v(x0, y1, k) * (1 - fx) + v(x1, y1, k) * fx) * fy;
      // (that view's pixels, as world units, to this one's)
      return [lerp(0) * (cam.ppu / c.ppu), lerp(1) * (cam.ppu / c.ppu)];
    };
    const now = performance.now(), b = S[S.length - 1], a = S.length > 1 ? S[0] : null;
    const k = a && b.at > a.at ? Math.min(3, (now - b.at) / (b.at - a.at)) : 0;
    const shift = (ox, oy) => {
      const q = at(b, ox, oy);
      if (!k) return q;
      const p = at(a, ox, oy);
      return [q[0] + (q[0] - p[0]) * k, q[1] + (q[1] - p[1]) * k];
    };
    let s = shift(0, 0);
    s = shift(-s[0], -s[1]);
    return [-s[0], -s[1]];
  }

  // The way the tide's light bands drift, as the sea's prevailing wind (radians): their crests' velocities (each wave's
  // -w k/|k|^2, from its wave numbers across the world and its drift), weighted by its strength; null while they
  // cancel.
  get tideWind() {
    const [wx, wy] = this.grid;
    let vx = 0, vy = 0;
    for (let k = 0; k < 4; k++) {
      const kx = (2 * Math.PI * this.tide[k * 4]) / wx, ky = (2 * Math.PI * this.tide[k * 4 + 1]) / wy, w = this.tide[k * 4 + 2], a = this.tide[k * 4 + 3];
      const k2 = kx * kx + ky * ky;
      if (k2 > 0) { vx -= (a * w * kx) / k2; vy -= (a * w * ky) / k2; }
    }
    return Math.hypot(vx, vy) > 1e-6 ? Math.atan2(vy, vx) : null;
  }

  // The sea's amplitudes and the FFT's working buffer, made with the first frame, and the passes' bind groups.
  _seaBuffers() {
    const d = this.device, b = this.b, P = this.seaPipes, U = GPUBufferUsage;
    const bytes = SEA_N * SEA_N * 16;
    b.seaH0 = d.createBuffer({ size: SEA_CASCADES * bytes, usage: U.STORAGE, label: 'seaH0' });
    b.seaWork = d.createBuffer({ size: SEA_LAYERS * bytes, usage: U.STORAGE | U.COPY_DST, label: 'seaWork' });
    const bg = (pipe, entries) => d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: entries.map(([binding, resource]) => ({ binding, resource })) });
    const level = (l) => this.seaTex.createView({ dimension: '2d-array', baseMipLevel: l, mipLevelCount: 1 });
    this.seaBG = {
      init: bg(P.init, [[0, { buffer: b.seaU }], [1, { buffer: b.seaH0 }]]),
      spectrum: bg(P.spectrum, [[0, { buffer: b.seaU }], [1, { buffer: b.seaH0 }], [2, { buffer: b.seaWork }]]),
      rows: bg(P.rows, [[0, { buffer: b.seaU }], [2, { buffer: b.seaWork }]]),
      cols: bg(P.cols, [[0, { buffer: b.seaU }], [2, { buffer: b.seaWork }], [3, level(0)]]),
      mips: Array.from({ length: Math.log2(SEA_N) }, (_, i) => bg(P.mip, [[0, { buffer: b.seaU }], [3, level(i + 1)], [4, level(i)]])),
    };
  }

  // The sea (src/sea.js, SEA_WGSL), always: its own for each world (its random draws from the world's seed, made
  // again when the world changes size; its wind the tide's drift); then each frame its spectrum turned to now, inverted into the sea texture,
  // and mipmapped. Its clock runs with simulated time at the sea's pace (slow in calm water, full speed in a storm),
  // summed frame by frame so a change of pace never jumps its phase, and kept modulo the period it loops over, in f64.
  _sea(enc) {
    const d = this.device, P = this.seaPipes, N = SEA_N;
    // no sea (Water surface off, or the tuner's): no passes, and its clock held still
    if (!this._seaShown()) { this._seaOn = false; this._seaLast = this.simTime; this._seaReal = performance.now(); return; }
    if (!this.seaBG) this._seaBuffers();
    const f = new Float32Array(this.seaData), u = new Uint32Array(this.seaData);
    const key = `${this.grid.join('x')}:${this.seedValue}:${this._seaRoll ?? 0}`;
    const fresh = !this._seaOn || this._seaKey !== key || this._seaBuilt !== this._seaVer;
    if (fresh) {
      if (this._seaKey !== key) { this._seaT = 0; this._seaLast = this.simTime; this._seaReal = performance.now(); this._seaWind = null; }
      this._seaOn = true;
      this._seaKey = key;
      this._seaBuilt = this._seaVer;
      let h = (this.seedValue ^ Math.imul(this._seaRoll ?? 0, 0x85ebca6b)) >>> 0;
      const rnd = () => ((h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 2 ** 32);
      const P = this.seaSpec, layout = seaLayout(this.grid, P), scale = seaScales(layout, P), S = 4 * SEA_CASCADES, Y = S + 4 * P.systems.length;
      // (a cascade that holds no waves turned nowhere: its band empty, and its layer left out, seaBands)
      const bands = seaBands(layout, P), on = bands.flatMap((c, i) => (c.holds ? [i] : []));
      layout.forEach((c, i) => f.set([c.L[0], c.L[1], c.k0, bands[i].holds ? c.k1 : c.k0], i * 4));
      this._seaHrms = seaHeightRms(layout, P);
      this._seaDrift = seaDrift(layout, P);
      P.systems.forEach((sys, j) => f.set([(2 * Math.PI) / sys.lp, scale[j], sys.spread, 0], S + j * 4));
      f.set([0, P.p, P.gamma, (2 * Math.PI) / P.lmin], Y);
      this._seaWindAt = Y;
      if (this._seaWind == null) this._seaWind = this.tideWind ?? 0;
      f.set([0, (2 * Math.PI) / P.T, (2 * Math.PI) / P.Tp, (2 * Math.PI) / P.systems[0].lp], Y + 4);
      f.set([P.beta, 0, 0, 0], Y + 8);
      u[Y + 12] = (rnd() * 2 ** 32) >>> 0;
      this._seaClock = Y + 4;
      // the layers turned: the cascades that hold waves, then their heights (over the frequencies any of them holds)
      const lay = [...on.map((i) => [i, bands[i].fx, bands[i].fy]), [SEA_CASCADES, Math.max(0, ...on.map((i) => bands[i].fx)), Math.max(0, ...on.map((i) => bands[i].fy))]];
      lay.forEach((l, z) => u.set([...l, 0], Y + 16 + 4 * z));
      this._seaLayers = lay.length;
      this._seaRows = 2 * Math.max(...lay.map((l) => l[2])) + 1;
    }
    // how much time the sea's clock covers this frame: the real time passed, times the sim's speed (simulated time over
    // real time) to the power `follow` (1: simulated time; 0: real time, whatever the speed)
    const t = this.seaTune, now = performance.now();
    const sim = this.simTime - this._seaLast, real = Math.min(0.25, (now - (this._seaReal ?? now)) / 1000);
    this._seaLast = this.simTime;
    this._seaReal = now;
    const dt = t.follow >= 1 ? sim : real > 0 ? real * Math.max(0, sim / real) ** t.follow : 0;
    if (dt > 0) this._seaT = (this._seaT + dt * t.pace * (t.calmPace + (1 - t.calmPace) * this.seaRough)) % SEA.T;
    // the wind turns toward the tide's prevailing drift (tideWind) by the shorter way, easing over about SEA_WIND_EASE
    // simulated seconds: across a change of era (the tide's waves themselves fading in and out over a minute) and
    // whenever the tide's waves nearly cancel and their drift's direction swings
    const to = this.tideWind;
    if (to != null && sim > 0) {
      const turn = Math.atan2(Math.sin(to - this._seaWind), Math.cos(to - this._seaWind));
      this._seaWind = (this._seaWind + turn * Math.min(1, sim / SEA_WIND_EASE)) % (2 * Math.PI);
    }
    // (turned half a circle: a wave of wavenumber k runs toward -k here, h0 e^{iwt} across e^{ik.x}, so the spread
    // favors the wavenumbers against the wind for the waves to run with it)
    // turned only when its clock moved (not paused), and turned less often by the tuner only every seaEvery frames (the
    // clock runs on between, and the composite reads the sea carried along its drift since: _seaPost)
    this._seaSkip = (this._seaSkip ?? 0) + 1;
    if (!fresh && (dt <= 0 || this._seaSkip < (this.fx.seaEvery || 4))) return;
    this._seaSkip = 0;
    // (the clock and the wind it was turned at: read carried along its drift until the next, _seaPost)
    this._seaTurn = [this._seaT, this._seaWind];
    f[this._seaWindAt] = this._seaWind + Math.PI;
    f[this._seaClock] = this._seaT;
    d.queue.writeBuffer(this.b.seaU, 0, this.seaData);
    // (fresh, the working buffer zeroed: only the bands' rows are written after)
    if (fresh) this._clear(enc, this.b.seaWork, 0, this.b.seaWork.size);
    const pass = enc.beginComputePass({ label: 'sea' });
    if (fresh) { pass.setPipeline(P.init); pass.setBindGroup(0, this.seaBG.init); pass.dispatchWorkgroups(N / 16, N / 16, SEA_CASCADES); }
    // (the spectrum and the FFT over the bands' rows of the layers that hold waves, seaBands, then the mipmaps)
    const Z = this._seaLayers, rows = this._seaRows;
    pass.setPipeline(P.spectrum); pass.setBindGroup(0, this.seaBG.spectrum); pass.dispatchWorkgroups(N / 16, Math.ceil(rows / 16), Z);
    pass.setPipeline(P.rows); pass.setBindGroup(0, this.seaBG.rows); pass.dispatchWorkgroups(rows, Z);
    pass.setPipeline(P.cols); pass.setBindGroup(0, this.seaBG.cols); pass.dispatchWorkgroups(N, Z);
    pass.setPipeline(P.mip);
    this.seaBG.mips.forEach((g, i) => { const n = Math.max(1, N >> (i + 1)); pass.setBindGroup(0, g); pass.dispatchWorkgroups(Math.ceil(n / 8), Math.ceil(n / 8), Z); });
    pass.end();
  }

  // The sea for the post pass, into pd from 92: how strongly its slope shades the view, how far below it lie the focal
  // plane its slope bends the view of and the plane it focuses the lamp's light onto (units), all as high as the sea
  // (calm water's a share of the setting's height, seaTune.calm; a full storm's seaTune.storm); and each cascade's
  // patch, how far it carries the water toward its crests (a storm's choppy waves, none in calm water's gentle swell), and whether it holds any waves (a cascade
  // whose band lies past the damping holds next to none).
  _bloom() { return this.settings.bloom * this.fxFade.bloom; }
  _seaShown() { return this.seaTune.view !== 3 && (this.fx.seaEvery > 0 || this.fxFade.sea > 0); }
  // bloom, the sea and the microscope eased toward what fx asks (their passes run until faded out)
  _fadeFx(realT) {
    const f = this.fxFade, dt = f.t == null ? 0 : Math.min(0.1, Math.max(0, realT - f.t));
    f.t = realT;
    const ease = (v, to, rate) => (to > v ? Math.min(to, v + rate * dt) : Math.max(to, v - rate * dt));
    f.bloom = ease(f.bloom, this.fx.bloom ? 1 : 0, 2);
    f.sea = ease(f.sea, this.fx.seaEvery > 0 ? 1 : 0, 1.5);
    f.look = ease(f.look, this.fx.microscope ? 1 : 0, 1.5);
  }

  // the ice as drawn eased toward the simulation's (ICE_SHOW_WGSL), at once in a world just made or loaded; over no
  // grid cells where there is no ice to draw or still drawn (iceArgsMain)
  _iceShow(enc, realT) {
    if (!this.K.heat) return;
    const fresh = this._iceGen !== this.worldGeneration, dt = fresh ? Infinity : Math.max(0, realT - this._iceT);
    this._iceGen = this.worldGeneration; this._iceT = realT;
    const cells = this.grid[0] * this.grid[1], u = new ArrayBuffer(16), w = new Uint32Array(u);
    new Float32Array(u)[0] = fresh ? 1.0 : Math.min(0.999, 1 - Math.exp(-dt / ICE_EASE)); w[1] = cells; w[2] = this.grid[0]; w[3] = this.grid[1];
    this.device.queue.writeBuffer(this.b.iceShowU, 0, u);
    const cp = enc.beginComputePass();
    cp.setPipeline(this.cpIceArgs); cp.setBindGroup(0, this.iceArgsBG); cp.dispatchWorkgroups(1);
    cp.setPipeline(this.cpIceShow); cp.setBindGroup(0, this.iceShowBG); cp.dispatchWorkgroupsIndirect(this.b.iceArgs, 0);
    // (each grain's stem axis after it, iceAxesMain: as many workgroups serve, the grains being fewer than the cells)
    cp.setPipeline(this.cpIceAxes); cp.setBindGroup(0, this.iceAxesBG); cp.dispatchWorkgroupsIndirect(this.b.iceArgs, 0); cp.end();
  }

  _seaPost(pd) {
    pd.fill(0, 92);
    if (!this._seaOn) return;
    const t = this.seaTune, r = this.seaRough, a = (t.calm * t.height * (1 - r) + t.storm * r) * this.fxFade.sea;
    pd[92] = t.tilt * a; pd[93] = t.refract * a; pd[94] = this._seaShown() ? 1 : 0; pd[95] = t.caustic * a;
    const kc = (2 * Math.PI) / this.seaSpec.lmin;
    seaLayout(this.grid, this.seaSpec).forEach((c, i) => pd.set([c.L[0], c.L[1], t.chop * r * t.storm * this.fxFade.sea, c.k0 < 2.5 * kc ? 1 : 0], 96 + i * 4));
    // how the caustics' focus is softened and capped, and what is drawn (seaTune.view); and the composite reads the
    // sea from its field (seaFieldMain, a point every 4 pixels) where the shortest waves left (lmin, damped past it:
    // the light's focus, from the surface's curvature, holds them to about half of it) span 128 pixels or more,
    // which a field that fine follows within half a percent
    this._seaField = this.seaSpec.lmin * pd[7] >= 128;
    pd.set([t.lightSoft, t.lightCap, t.view, this._seaField ? 1 : 0], 96 + 4 * SEA_CASCADES);
    // the sea's height in a storm's rms heights (seaHeightRms: the spectrum's, the same for every roughness), as high
    // as the sea is now, for the shallow focus
    pd[100 + 4 * SEA_CASCADES] = a / (this._seaHrms || 1);
    // how far its waves have drifted since it was last turned (seaDrift: along the wind it was turned at), so a sea
    // turned every few frames (fx.seaEvery) keeps moving between
    const [t0, wind] = this._seaTurn ?? [this._seaT, 0], T = SEA.T, ago = ((((this._seaT - t0) % T) + 1.5 * T) % T) - 0.5 * T;
    pd[101 + 4 * SEA_CASCADES] = this._seaDrift * ago * Math.cos(wind);
    pd[102 + 4 * SEA_CASCADES] = this._seaDrift * ago * Math.sin(wind);
  }

  _writeSim(extra = {}) {
    this._fillSim(extra);
    this.device.queue.writeBuffer(this.b.sim, 0, this.simData);
  }

  _fillSim(extra = {}) {
    const f = this.simF, u = this.simU, clk = this._clock();
    f[0] = this.grid[0]; f[1] = this.grid[1];
    u[2] = this.grid[0]; u[3] = this.grid[1];
    u[4] = this.count; u[5] = this.frameNo;
    f[6] = this.dt || 1 / 60; f[7] = clk.t;
    // a coarse step keeps per-second rates: the per-step abiogenesis chance scales with its length
    f[8] = this.season; f[9] = Math.min(1, this.abio * this.ticks);
    u[10] = (this.seedValue + this.frameNo * 7919) >>> 0; f[11] = this.K.maxSpeed;
    u[12] = extra.seedKinds || 1; f[13] = extra.pSilt || 0; f[14] = clk.wavePh[0]; f[15] = extra.pHusk || 0;
    f[16] = this.ambient; f[17] = clk.wavePh[1]; f[18] = clk.wavePh[2]; f[19] = clk.wavePh[3];
    f.set(this.waves, 20);
    f.set(this.tide, 36);
    f.set(clk.tidePh, 52);
    f.set(this.rock, 56);
    u[60] = this.tick; u[61] = this.ticks; f[62] = this.tbg; u[63] = this.maxScan;
    f[64] = this.level; f[65] = this.rain; f[66] = this.sky; f[67] = this.evap;
    f[68] = this.turb; f[69] = this.frost; f[70] = this.freezing; f[71] = this.frostNight;
    f.set(this.duck, 72);
    f.set(clk.drops, 80);
    u.set(this.handU, 96);
    // When Live Annotations aren't watching the view, populate sim.watch from the close-up view for procedural event FX
    const useFxWatch = !(this.watchRect[2] > 0) && this._fxWatch[2] > 0;
    f.set(useFxWatch ? this._fxWatch : this.watchRect, 212);
    u[216] = useFxWatch ? 0xffffffff : this.watchEv;
    u[217] = useFxWatch ? 0xffffffff : this.watchBites;
    f.set(clk.edgePh, 220);
    u[224] = Math.floor(this.simTime / SIM_CLOCK) >>> 0;
    // the needle pricks once
    this.handU[20] = 0xffffffff;
  }

  requestPick(center, radius, selId, { kind = 0xffffffff, maxOut = 4096, raw = false } = {}) {
    this._needs('requestPick');
    return new Promise((resolve) => {
      if (this.pickReq) this.pickReq.resolve(null);
      this.pickReq = { center, radius, selId: selId >>> 0, kind, maxOut: Math.max(1, Math.min(Math.ceil(maxOut), PICK_MAX)), raw, resolve };
    });
  }

  /**
   * Encode one simulation step whose uniforms are at `ring` (a slot of b.simRing), or written directly.
   * prof: {qs, names}, to time each dispatch in a pass of its own (profileStep).
   * part: 0 the whole step; 1 its first half, up to and including senseMain (which only read the world and fill the
   * sort, the grid, the contacts and sense[]); 2 the rest, from lifeMain on, with the uniforms part 1 left in b.sim.
   * A step split over two frames (frame's split) runs the same passes in the same order as a whole one.
   */
  _step(enc, simDt, timestampWrites, ring = -1, prof = null, part = 0) {
    const b = this.b;
    const N = this.count;
    const cells = this.grid[0] * this.grid[1];
    const wg = Math.ceil(N / 256);
    let pass = null;
    const run = (name, n) => {
      const q = prof ? prof.names.push(name) * 2 - 2 : 0;
      if (prof) pass = enc.beginComputePass({ timestampWrites: { querySet: prof.qs, beginningOfPassWriteIndex: q, endOfPassWriteIndex: q + 1 } });
      // (lifeMain lean where this step allows and its pipeline has landed, timed under the full one's name)
      const l = this.cp[name + 'Lean'], c = this.leanRan && l?.bg ? l : this.cp[name];
      pass.setPipeline(c.pipe);
      pass.setBindGroup(0, c.bg);
      if (n == null) pass.dispatchWorkgroupsIndirect(b.frameCtr, 4);
      else pass.dispatchWorkgroups(n);
      if (prof) pass.end();
    };
    if (part !== 2) {
      this._stepFirst(enc, simDt, ring, cells);
      if (!prof) pass = enc.beginComputePass({ timestampWrites });
      run('resolveCount', wg);
      // Scan only the cells in use (+1 for the one-past-the-end start of the last cell; when the grid
      // fills MAX_CELLS exactly, scanSums writes that final entry itself).
      const scanWG = Math.min(MAX_CELLS / 256, Math.ceil((cells + 1) / 256));
      run('scanBlocks', scanWG);
      run('scanSums', 1);
      run('scanAdd', scanWG);
      run('scatterMain', wg);
      run('censusMain', Math.ceil(MAXK / 256));
      run('matterMain', wg);
      // (the keepers listed before contact, which a jelly wall reads: bondBackMain reads only kinds and bonds)
      run('bondBackMain', null);
      run('contactMain', null);
      run(this._kernel('senseMain'), null);
      if (part === 1) { if (!prof) pass.end(); return; }
    } else if (!prof) pass = enc.beginComputePass({ timestampWrites });
    run(this._kernel('lifeMain'), null);
    if (this.ticks > 1) {
      // the substeps (timed as one pass): the first over every living cell, listing those lifeMain handed over
      if (prof) { const q = prof.names.push('bodyTick') * 2 - 2; pass = enc.beginComputePass({ timestampWrites: { querySet: prof.qs, beginningOfPassWriteIndex: q, endOfPassWriteIndex: q + 1 } }); }
      const c = this.cp.bodyTick;
      pass.setPipeline(c.pipe); pass.setBindGroup(0, c.bgs[0]); pass.dispatchWorkgroupsIndirect(b.frameCtr, 4);
      pass.setPipeline(this.cp.bodyArgs.pipe); pass.setBindGroup(0, this.cp.bodyArgs.bg); pass.dispatchWorkgroups(1);
      for (let k = 1; k < this.ticks; k++) { pass.setPipeline(c.pipe); pass.setBindGroup(0, c.bgs[k]); pass.dispatchWorkgroupsIndirect(b.subArgs, 0); }
      if (prof) pass.end();
    }
    if (this.K.heat) run('heatMain', Math.ceil(cells / HEAT_WG));
    if (!prof) pass.end();
    // the contacts kept for the cells in view carried through this step's sort (touchCarry), for the grid cells that do
    // not search next (contactGather); a step outside the frame's has every one search
    if (prof) this._gatherGen = null;
    else if (this._carry) {
      const p = enc.beginComputePass();
      p.setPipeline(this.cpCarry); p.setBindGroup(0, this.inbondBG[3]); p.dispatchWorkgroups(...this._carry); p.end();
    }
    // the next temperatures and ice become this step's, and how many cells hold ice and hot water the next step's to read
    if (this.K.heat) {
      enc.copyBufferToBuffer(b.heatNext, 0, b.thermal, 0, cells * 4);
      enc.copyBufferToBuffer(b.heatNext, MAX_CELLS * 4, b.thermal, 3 * MAX_CELLS * 4, cells * 4);
      enc.copyBufferToBuffer(b.ledger, this._heatAccAt() + 2 * MAX_CELLS * 4, b.thermal, 4 * MAX_CELLS * 4, 8);
      enc.copyBufferToBuffer(b.ledger, this._heatAccAt() + (2 * MAX_CELLS + 4) * 4, b.heatTiles, 0, 2 * TILES * 4);
    }
  }

  // a step's start: its clock and uniforms, and the counts it gathers afresh cleared
  _stepFirst(enc, simDt, ring, cells) {
    const b = this.b;
    this._lerpOk = true;
    this.dt = simDt;
    this.simTime += simDt;
    if (simDt < this._listenDt) this._listenDt = simDt;
    if (simDt < this._surveyDt) this._surveyDt = simDt;
    this.frameNo++;
    this.ticks = Math.max(1, Math.round(simDt * 60));
    if (this.ticks > SUB_TICKS) throw new Error(`a step of ${this.ticks} ticks: at most ${SUB_TICKS}`);
    this.tick += this.ticks;
    if (ring < 0) this._writeSim();
    else {
      this._fillSim();
      new Uint8Array(this.ringData, ring * SIM_STRIDE, this.simData.byteLength).set(new Uint8Array(this.simData));
      enc.copyBufferToBuffer(b.simRing, ring * SIM_STRIDE, b.sim, 0, this.simData.byteLength);
    }
    this.leanRan = this.leanSteps && this._stepLean();
    this.sorted = true;
    this._clear(enc, b.counts, 0, cells * 4);
    this._clear(enc, b.counts, MAX_CELLS * 4, cells * 4);
    this._clear(enc, b.stoneGrid, 0, cells * 4);
    if (this.K.heat) {
      this._clear(enc, b.ledger, this._heatAccAt() + MAX_CELLS * 4, cells * 4);
      this._clear(enc, b.ledger, this._heatAccAt() + 2 * MAX_CELLS * 4, (4 + 2 * TILES) * 4);
    }
    this._clear(enc, b.ledger, META_POP * 4, MAXK * 4);
    // litter on the ground (META_DEATH + 60) and cysts per guild (57-59, 61, 62), counted afresh each step
    this._clear(enc, b.ledger, (META_DEATH + 57) * 4, 6 * 4);
    this._clear(enc, b.frameCtr, 0, 4);
    this._clear(enc, b.subL, 0, 4);
    this._clear(enc, b.frameCtr, 36, 4);
    this._clear(enc, b.ledger, 48, 12);
  }

  // Whether this step's uniforms (simData, just filled) leave idle everything the lean kernels compile out (LEAN_IDLE,
  // IDLE_* in simWGSL), as the WGSL asks it: then the code they leave out would do nothing, and they make the same world.
  // The hand (Hand: its lamp, the rod, the needle's cut and shaft, the ridden cell, the pipette, the rod's wake); no dry
  // ground (sim.pond.x); no raindrop's ring alive (sim.drops, with a margin around its life for the clock's rounding);
  // no duckweed (sim.duck.w).
  _stepLean() {
    const f = this.simF, u = this.simU, H = 96;
    if (f[H + 3] !== 0 || f[H + 16] > 0 || f[H + 17] > 0 || u[H + 21] !== 0xffffffff || f[H + 26] > 0 || f[H + 30] !== 0 || f[H + 31] !== 0 || f[H + 32] > 0) return false;
    if (f[64] < 1) return false;
    for (let k = 0; k < 4; k++) {
      const age = f[7] - f[82 + 4 * k];
      if (f[83 + 4 * k] > 0 && age > -0.05 && age < this.K.dropLife + 0.05) return false;
    }
    return !(f[75] > 0);
  }

  // the kernel this step runs: the coarse one for a step of several ticks, and for a single one until the fine one, which
  // it matches there (COARSE in simWGSL), has landed (createEngine's serial)
  _kernel(name) { return this.ticks > 1 || !this.cp[name].bg ? name + 'Coarse' : name; }

  /** Whether coarse steps have compiled (they compile late: until then frame takes one as that many 1/60 s steps). */
  get coarseReady() { return COARSE_PIPES.every((n) => this.cp[n].bg); }

  // A step begun as a first half (frame's split) finished alone: anything that reads, steps or replaces the world
  // calls this first, so nothing ever sees or runs between a step's halves (the next frame finishes it anyway).
  _finishHalf() {
    if (!this.halfOwed) return;
    this.halfOwed = false;
    this._gatherGen = null;
    const enc = this.device.createCommandEncoder();
    this._step(enc, this.dt, undefined, -1, null, 2);
    const job = this._censusCopy(enc);
    this.device.queue.submit([enc.finish()]);
    if (job) this._censusRead(job, this.worldGeneration);
  }

  /** One simulation step with each dispatch timed on the GPU: [[name, ms], ...]. Needs timestamps. */
  async profileStep(simDt = 1 / 60) {
    if (!this.drawing) this._stepsOnly(simDt);
    this._finishHalf();
    const d = this.device, U = GPUBufferUsage;
    this.prof ??= { qs: d.createQuerySet({ type: 'timestamp', count: 32 }),
      resolve: d.createBuffer({ size: 256, usage: U.QUERY_RESOLVE | U.COPY_SRC }),
      read: d.createBuffer({ size: 256, usage: U.COPY_DST | U.MAP_READ }) };
    const prof = { qs: this.prof.qs, names: [] };
    const enc = d.createCommandEncoder();
    this._step(enc, simDt, undefined, -1, prof);
    const n = prof.names.length * 2;
    enc.resolveQuerySet(prof.qs, 0, n, this.prof.resolve, 0);
    enc.copyBufferToBuffer(this.prof.resolve, 0, this.prof.read, 0, n * 8);
    d.queue.submit([enc.finish()]);
    await this.prof.read.mapAsync(GPUMapMode.READ);
    const t = new BigUint64Array(this.prof.read.getMappedRange().slice(0, n * 8));
    this.prof.read.unmap();
    return prof.names.map((name, i) => [name, Number(t[i * 2 + 1] - t[i * 2]) / 1e6]);
  }

  /**
   * Headless forks: set the world's state aside on the GPU (particles, genomes, intents and the ledger,
   * with the clock, light and tides), to run the same moment forward again with restore().
   */
  snapshot() {
    this._finishHalf();
    this._lerpBack();
    const d = this.device, b = this.b, U = GPUBufferUsage;
    const enc = d.createCommandEncoder();
    const keep = { gpu: {} };
    for (const k of ['parts', 'genomes', 'intent', 'ledger', 'thermal']) {
      // the ledger without the species ledger at its end (observational: a world's record does not keep it)
      // (and the heat without the ice as drawn past it, ICE_SHOWN: observational too)
      const size = k === 'ledger' ? this._splAt() : k === 'thermal' ? THERMAL_WORDS * 4 : b[k].size;
      keep.gpu[k] = d.createBuffer({ size, usage: U.COPY_SRC | U.COPY_DST });
      enc.copyBufferToBuffer(b[k], 0, keep.gpu[k], 0, size);
    }
    d.queue.submit([enc.finish()]);
    keep.cpu = { simTime: this.simTime, frameNo: this.frameNo, tick: this.tick, season: this.season, abio: this.abio,
      ambient: this.ambient, seedValue: this.seedValue, temp: this.temp, excursion: this.excursion,
      tide: this.tide.slice(), tidePh: this.tidePh.slice(), waves: this.waves.slice(), rock: this.rock.slice(),
      level: this.level, rain: this.rain, sky: this.sky, evap: this.evap, turb: this.turb, frost: this.frost, freezing: this.freezing, frostNight: this.frostNight, duck: this.duck.slice(), drops: this.drops.slice() };
    // a floor shift under way, which restore() takes up again (a save keeps it with the rest of cpu): one not yet
    // worked out as what to work out again, one easing as the floors it eases from and to
    const f = this.floor;
    keep.cpu.floor = f && (f.work ? { k: f.k, drift: f.drift, secs: f.secs } : { ...f, from: f.from.slice(), to: f.to.slice() });
    // and the floor as it lies (eras move it), not in cpu: readState's thermal holds it
    keep.relief = this.relief?.slice();
    return keep;
  }

  restore(keep) {
    this._finishHalf();
    const d = this.device, b = this.b;
    const enc = d.createCommandEncoder();
    for (const [k, buf] of Object.entries(keep.gpu)) enc.copyBufferToBuffer(buf, 0, b[k], 0, buf.size);
    d.queue.submit([enc.finish()]);
    const c = keep.cpu;
    // (bodyTick's marks are the step count: a world put back to an earlier count must not find later ones)
    this._clearSubMarks();
    Object.assign(this, { simTime: c.simTime, frameNo: c.frameNo, tick: c.tick, season: c.season, abio: c.abio,
      ambient: c.ambient, seedValue: c.seedValue, temp: c.temp, excursion: c.excursion,
      level: c.level ?? 1, rain: c.rain ?? 0, sky: c.sky ?? 1, evap: c.evap ?? 0, turb: c.turb ?? 1, frost: c.frost ?? 0, freezing: c.freezing ?? 0, frostNight: c.frostNight ?? 0 });
    this.tide.set(c.tide); this.tidePh.set(c.tidePh); this.waves.set(c.waves); this.rock.set(c.rock);
    // the floor as it lay then (a copy: stepFloor eases it in place), from the seed when nothing kept it
    this.relief = keep.relief ? keep.relief.slice() : this._seedRelief().slice();
    // (a copy, and typed: a tool's world file brings the floors back as plain arrays)
    const f = c.floor;
    this.floor = null;
    if (f?.to) this.floor = { ...f, from: Float32Array.from(f.from), to: Float32Array.from(f.to) };
    else if (f) this.shiftFloor(f.k, f.drift, f.secs);
    if (c.duck) this.duck.set(c.duck);
    if (c.drops) this.drops.set(c.drops);
  }

  /** What snapshot() keeps, as bytes (tools/perf saves worlds to profile them again): { cpu, gpu: {name: ArrayBuffer} }. */
  async readState() {
    const d = this.device, keep = this.snapshot(), gpu = {};
    for (const [k, buf] of Object.entries(keep.gpu)) {
      const st = d.createBuffer({ size: buf.size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = d.createCommandEncoder();
      enc.copyBufferToBuffer(buf, 0, st, 0, buf.size);
      d.queue.submit([enc.finish()]);
      await st.mapAsync(GPUMapMode.READ);
      gpu[k] = st.getMappedRange().slice(0);
      st.destroy(); buf.destroy();
    }
    return { cpu: { ...keep.cpu, count: this.count, grid: [...this.grid], founders: this.founders }, gpu };
  }

  /**
   * Freeze the pool where its frost order lies under share, its edge eased over a little of the order (tools:
   * looklab's staged scenes). The water's heat is left as it is: a world run on from here thaws it.
   */
  stageIce(share) {
    const n = this.grid[0] * this.grid[1], ice = new Float32Array(n);
    let any = 0;
    for (let i = 0; i < n; i++) if ((ice[i] = Math.min(1, Math.max(0, (share - this.iceOrder[i]) * 30 + 0.5))) > 0) any++;
    this.device.queue.writeBuffer(this.b.thermal, 3 * MAX_CELLS * 4, ice);
    this.device.queue.writeBuffer(this.b.thermal, 4 * MAX_CELLS * 4, new Uint32Array([any]));
  }

  /** The bytes of each buffer readState() keeps, for a world of n particles. */
  stateSizes(n) {
    return { parts: n * P_BYTES, genomes: MAXK * G_BYTES, intent: n * 16, ledger: (META_CLAIM + n) * 4, thermal: THERMAL_WORDS * 4 };
  }

  /** Put back a world from readState() (allocated for at least its count, the page's grid aside). */
  writeState({ cpu, gpu }) {
    this._finishHalf();
    this._lerpN = 0; this._lerpOk = false;
    for (const [k, data] of Object.entries(gpu)) this.device.queue.writeBuffer(this.b[k], 0, data);
    // the species ledger starts afresh with the world put in place
    const enc = this.device.createCommandEncoder();
    this._clear(enc, this.b.ledger, this._splAt(), SPL_WORDS * 4);
    this.device.queue.submit([enc.finish()]);
    this.count = cpu.count; this.grid = [...cpu.grid];
    if (cpu.founders != null) this.founders = cpu.founders;
    // the floor as the world left it (eras move it), and a shift under way (cpu.floor) taken up again
    const [gw, gh] = this.grid;
    this.restore({ gpu: {}, cpu, relief: gpu.thermal && new Float32Array(gpu.thermal, MAX_CELLS * 4, gw * gh) });
    if (gpu.thermal) {
      // and the order it freezes in, which a save does not keep (compactState): built again on the seed's
      // floor, as seed() builds it
      this.iceOrder = makeIceOrder(gw, gh, this.seedValue, this._seedRelief());
      this.device.queue.writeBuffer(this.b.thermal, 2 * MAX_CELLS * 4, this.iceOrder);
    }
    this.sorted = false;
    this.worldGeneration++;
    this._dropSetDown();
    this.clearAccum = true;
    // the scans' windows start afresh: the last scan's time belongs to the world before
    this._listenSim = this._surveySim = null;
  }

  /** Read every particle now (headless forks): { u32, f32 } views over count records of P_BYTES. */
  // the true positions back in place of those drawn in between steps, for what reads the world itself
  _lerpBack() {
    if (!this._lerpN) return;
    const d = this.device, lu = new Uint32Array(8);  // (lerpRestore reads only the count: the views are left as they were)
    lu[4] = this._lerpN;
    d.queue.writeBuffer(this.b.lerpU, 0, lu);
    const enc = d.createCommandEncoder(), pass = enc.beginComputePass();
    pass.setPipeline(this.cpLerpBack); pass.setBindGroup(0, this._lerpBG.back); pass.dispatchWorkgroups(Math.ceil(this._lerpN / 256)); pass.end();
    d.queue.submit([enc.finish()]);
    this._lerpN = 0;
  }

  async readParticles() {
    this._finishHalf();
    this._lerpBack();
    const d = this.device, U = GPUBufferUsage, size = this.count * P_BYTES;
    const st = d.createBuffer({ size, usage: U.COPY_DST | U.MAP_READ });
    const enc = d.createCommandEncoder();
    enc.copyBufferToBuffer(this.b.parts, 0, st, 0, size);
    d.queue.submit([enc.finish()]);
    await st.mapAsync(GPUMapMode.READ);
    const copy = st.getMappedRange().slice(0);
    st.unmap(); st.destroy();
    return { u32: new Uint32Array(copy), f32: new Float32Array(copy) };
  }

  /** What bodyCensus (src/bodies.js) reads of readState(), and only that: { cpu: { count }, gpu: { parts, intent, genomes } }. */
  async readBodies() {
    this._finishHalf();
    this._lerpBack();
    const d = this.device, n = this.count, sizes = { parts: n * P_BYTES, intent: n * 16, genomes: MAXK * G_BYTES };
    const st = d.createBuffer({ size: sizes.parts + sizes.intent + sizes.genomes, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = d.createCommandEncoder();
    let at = 0;
    for (const [k, size] of Object.entries(sizes)) { enc.copyBufferToBuffer(this.b[k], 0, st, at, size); at += size; }
    d.queue.submit([enc.finish()]);
    await st.mapAsync(GPUMapMode.READ);
    const all = st.getMappedRange(), gpu = {};
    at = 0;
    for (const [k, size] of Object.entries(sizes)) { gpu[k] = all.slice(at, at + size); at += size; }
    st.unmap(); st.destroy();
    return { cpu: { count: n }, gpu };
  }

  /**
   * The water's temperature at a few world points (the hand's sound: what the stage and probe are doing to it), or
   * null while the last read is still out. Each point reads its grid cell; at most 16.
   */
  tempsAt(points) {
    if (this.tempBusy || !points.length) return Promise.resolve(null);
    const d = this.device, [W, H] = this.grid, n = Math.min(16, points.length);
    this.tempStage ||= d.createBuffer({ size: 16 * 4, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    this.tempBusy = true;
    const enc = d.createCommandEncoder();
    for (let k = 0; k < n; k++) {
      const [x, y] = points[k], cx = ((Math.floor(x) % W) + W) % W, cy = ((Math.floor(y) % H) + H) % H;
      enc.copyBufferToBuffer(this.b.thermal, (cy * W + cx) * 4, this.tempStage, k * 4, 4);
    }
    d.queue.submit([enc.finish()]);
    return this.tempStage.mapAsync(GPUMapMode.READ).then(() => {
      const out = new Float32Array(this.tempStage.getMappedRange(0, n * 4).slice(0));
      this.tempStage.unmap();
      return out;
    }).catch(() => null).finally(() => { this.tempBusy = false; });
  }

  /**
   * Read the water's temperature and ice on each grid cell now (headless diagnostics): { temp, ice }, each a
   * Float32Array of grid[0] * grid[1] (ice the share of the cell frozen).
   */
  async readThermal() {
    const d = this.device, U = GPUBufferUsage, n = this.grid[0] * this.grid[1];
    const st = d.createBuffer({ size: 2 * n * 4, usage: U.COPY_DST | U.MAP_READ });
    const enc = d.createCommandEncoder();
    enc.copyBufferToBuffer(this.b.thermal, 0, st, 0, n * 4);
    enc.copyBufferToBuffer(this.b.thermal, 3 * MAX_CELLS * 4, st, n * 4, n * 4);
    d.queue.submit([enc.finish()]);
    await st.mapAsync(GPUMapMode.READ);
    const all = new Float32Array(st.getMappedRange().slice(0));
    st.unmap(); st.destroy();
    return { temp: all.subarray(0, n), ice: all.subarray(n) };
  }

  /** Read the ledger and genomes now (headless forks), in the shape onCensus receives, with K.diag's counters. */
  async readCensus() {
    this._finishHalf();
    const d = this.device, U = GPUBufferUsage;
    const st = d.createBuffer({ size: CENSUS_BYTES, usage: U.COPY_DST | U.MAP_READ });
    const enc = d.createCommandEncoder();
    enc.copyBufferToBuffer(this.b.ledger, 0, st, 0, LEDGER_HEAD);
    enc.copyBufferToBuffer(this.b.genomes, 0, st, LEDGER_HEAD, MAXK * G_BYTES);
    d.queue.submit([enc.finish()]);
    await st.mapAsync(GPUMapMode.READ);
    const copy = st.getMappedRange().slice(0);
    st.unmap(); st.destroy();
    const u = new Uint32Array(copy);
    return { simTime: this.simTime, globals: u.subarray(0, 16), pop: u.subarray(META_POP, META_POP + MAXK),
      demography: u.subarray(META_DEATH, META_DEATH + 64), energy: u.subarray(META_ENERGY, META_ENERGY + 64),
      diag: u.subarray(META_DIAG, META_CLAIM), genomeU32: new Uint32Array(copy, LEDGER_HEAD), genomeF32: new Float32Array(copy, LEDGER_HEAD) };
  }

  /** Where the species ledger starts in the ledger buffer (bytes): after the claims. */
  _splAt() { return (META_CLAIM + this.capacity) * 4; }
  // the hand's words (bytes): after the species ledger
  _handAt() { return this._splAt() + SPL_WORDS * 4; }
  _noteAt() { return this._handAt() + HAND_WORDS * 4; }
  _heatAccAt() { return this._noteAt() + NOTE_WORDS * 4; }

  /**
   * The pipette's bore drawn as cells in the main view (vsTube, docs/hand.md): n records laid out as struct Particle
   * (where each lies, its heading as vel, kind FIRST_LIFE + k for the k-th of the genomes), and the genomes' words
   * (G_WORDS each, as the GPU keeps them) when they change.
   */
  setTube(parts, n, genomes = null) {
    if (n) this.want('tube');
    const d = this.device;
    this.tubeN = Math.min(n, TUBE_N);
    if (this.tubeN) d.queue.writeBuffer(this.b.tubeParts, 0, parts, 0, this.tubeN * P_BYTES);
    if (!genomes) return;
    d.queue.writeBuffer(this.b.tubeGenomes, FIRST_LIFE * G_BYTES, genomes);
  }
  /**
   * A mini-card's portrait drawn alone, in place of the world, in the close-up (specimen.studio, docs/hand.md): n
   * records laid out as struct Particle (kind FIRST_LIFE, still; in id the cells each is bonded to, vsStudio), and
   * their genome's words (G_WORDS).
   */
  setStudio(parts, n, genome, bonds = null) {
    const d = this.device;
    this.studioN = Math.min(n, STUDIO_N);
    // (its bonds: studioBonds; every kind shown in its focus words, its own bonds' kind at its slot)
    const focus = new Uint32Array(BOND_SP_AT + MAXK);
    focus.fill(0xffffffff, 0, MAXK / 32);
    focus.fill(0xff, BOND_SP_AT, BOND_SP_AT + MAXK);
    if (bonds) { focus[BOND_SP_AT + FIRST_LIFE] = bonds.sp; d.queue.writeBuffer(this.b.studioIntent, 0, bonds.intent); }
    else d.queue.writeBuffer(this.b.studioIntent, 0, new Uint32Array(STUDIO_N * 4).fill(0xffffffff).map((x, i) => (i % 4 < 2 ? 0 : x)));
    d.queue.writeBuffer(this.b.studioFocus, 0, focus);
    // (all of the buffer: vsStudio looks through every record for the cells each touches, the rest none)
    const all = new Float32Array(STUDIO_N * P_BYTES / 4);
    all.set(parts.subarray(0, this.studioN * P_BYTES / 4));
    d.queue.writeBuffer(this.b.studioParts, 0, all);
    d.queue.writeBuffer(this.b.studioGenomes, FIRST_LIFE * G_BYTES, genome);
  }
  /** The ridden body's cells (their IDs, the first RIDE_MAX, or none): each takes on the will (docs/hand.md, Riding). */
  setRideBody(ids) {
    const v = Uint32Array.from(ids || []).subarray(0, RIDE_MAX).sort(), w = new Uint32Array(1 + v.length);
    w[0] = v.length; w.set(v, 1);
    this.device.queue.writeBuffer(this.b.ledger, this._handAt() + H_RIDE * 4, w);
  }
  /** The cells the pipette draws toward its tip (their IDs, the first PIPE_MAX), its tip and pull in hand.suck. */
  setDrawn(ids) {
    const v = Uint32Array.from(ids).subarray(0, PIPE_MAX).sort();
    if (v.length) this.device.queue.writeBuffer(this.b.ledger, this._handAt(), v);
    this.handU[23] = v.length;
  }
  /**
   * Set cells down between this frame's steps (docs/hand.md): { at: [x, y], take, species: [{ words (G_WORDS),
   * slot, stranger }], cells: [{ sp, dx, dy, vx, vy, energy, age, col, info }], earlier: [IDs of cells set down
   * before], bonds: [[keeper, partner, slot]] (each end a cell's index, or PIPE_EARLIER + an index of earlier) },
   * made of grains of silt from anywhere, each taken with the chance take. Resolves to { placed, slots, ids } (how many cells were placed, in order;
   * each species' slot or NONE; each placed cell's new ID), or null (a new world, or one still unresolved).
   */
  setDown(job) {
    this._needs('setDown');
    if (this.setDownJob) return Promise.resolve(null);
    return new Promise((resolve) => { this.setDownJob = { ...job, resolve }; });
  }
  // a set-down not yet sent belongs to the world before
  _dropSetDown() {
    const j = this.setDownJob;
    if (j && !j.sent) { this.setDownJob = null; j.resolve(null); }
  }
  _setDown(enc, job) {
    const n = Math.min(job.cells.length, PIPE_MAX), m = Math.min(job.species.length, PIPE_SP);
    const earlier = (job.earlier || []).slice(0, PIPE_IDS), bonds = (job.bonds || []).slice(0, 2 * PIPE_MAX);
    const head = new Uint32Array(8), hf = new Float32Array(head.buffer);
    head[0] = n; head[1] = m; hf[2] = job.take; hf[3] = job.at[0]; hf[4] = job.at[1]; head[5] = earlier.length; head[6] = bonds.length;
    const sp = new Uint32Array(m * 58);
    job.species.slice(0, m).forEach((x, j) => { sp.set(x.words, j * 58); sp[j * 58 + 56] = x.slot ?? 0xffffffff; sp[j * 58 + 57] = x.stranger ? 1 : 0; });
    const cells = new Uint32Array(n * 9), cf = new Float32Array(cells.buffer);
    job.cells.slice(0, n).forEach((c, k) => {
      const o = k * 9;
      cells[o] = c.sp; cf.set([c.dx, c.dy, c.vx || 0, c.vy || 0, c.energy, c.age], o + 1); cells[o + 7] = c.col; cells[o + 8] = c.info;
    });
    const ids = new Uint32Array(2 * PIPE_IDS).fill(0xffffffff);
    ids.set(earlier);
    const links = Uint32Array.from(bonds, ([a, o, q]) => (a & 0x7fff) | ((o & 0x7fff) << 15) | ((q & 1) << 30));
    const q = this.device.queue, L = this._handAt();
    q.writeBuffer(this.b.ledger, L + H_IN * 4, head);
    if (m) q.writeBuffer(this.b.ledger, L + H_SP * 4, sp);
    if (n) q.writeBuffer(this.b.ledger, L + H_CELLS * 4, cells);
    q.writeBuffer(this.b.ledger, L + H_IDS * 4, ids);
    if (links.length) q.writeBuffer(this.b.ledger, L + H_LINKS * 4, links);
    this._clear(enc, this.b.ledger, L + H_OUT * 4, 4);
    const pass = enc.beginComputePass();
    for (const [name, wg] of [['injectSlots', 1], ['injectCells', Math.ceil(this.count / 256)], ['injectBonds', Math.ceil(links.length / 64)]]) {
      if (!wg) continue;
      pass.setPipeline(this.cp[name].pipe); pass.setBindGroup(0, this.cp[name].bg); pass.dispatchWorkgroups(wg);
    }
    pass.end();
    // what came of it: the count and slots, then the new IDs (past the cells' indices)
    enc.copyBufferToBuffer(this.b.ledger, L + H_OUT * 4, this.setDownStage, 0, (1 + PIPE_SP) * 4);
    if (n) enc.copyBufferToBuffer(this.b.ledger, L + (H_OUT + 1 + PIPE_SP + PIPE_MAX) * 4, this.setDownStage, (1 + PIPE_SP) * 4, n * 4);
    this.sorted = false;
    job.sent = true;
    return { n, m, job };
  }
  _setDownRead(done, generation) {
    const end = (v) => { if (this.setDownJob === done.job) this.setDownJob = null; done.job.resolve(v); };
    this.setDownStage.mapAsync(GPUMapMode.READ).then(() => {
      const u = new Uint32Array(this.setDownStage.getMappedRange().slice(0));
      this.setDownStage.unmap();
      const placed = Math.min(u[0], done.n), at = 1 + PIPE_SP;
      end(generation === this.worldGeneration ? { placed, slots: [...u.subarray(1, 1 + done.m)], ids: [...u.subarray(at, at + placed)] } : null);
    }).catch(() => end(null));
  }
  // the cells taken at the pipette's tip since the last copy (read back: onTaken), and the bonds the needle cut
  // (onCut), the counts cleared
  _takenCopy(enc) {
    const st = this.takeStage.find((x) => !x.busy);
    if (!st) return null;
    st.busy = true;
    const at = this._handAt() + H_TAKEN * 4, cuts = this._handAt() + H_CUTS * 4;
    enc.copyBufferToBuffer(this.b.ledger, at, st.buf, 0, (1 + PIPE_TAKE * PIPE_TAKE_W) * 4);
    enc.copyBufferToBuffer(this.b.ledger, cuts, st.buf, (1 + PIPE_TAKE * PIPE_TAKE_W) * 4, 4);
    this._clear(enc, this.b.ledger, at, 4);
    this._clear(enc, this.b.ledger, cuts, 4);
    return st;
  }
  _takenRead(st, generation) {
    st.buf.mapAsync(GPUMapMode.READ).then(() => {
      const copy = st.buf.getMappedRange().slice(0);
      st.buf.unmap();
      st.busy = false;
      const u = new Uint32Array(copy), f = new Float32Array(copy), n = Math.min(u[0], PIPE_TAKE);
      if (generation !== this.worldGeneration) return;
      const cut = u[1 + PIPE_TAKE * PIPE_TAKE_W];
      if (cut && this.onCut) this.onCut(cut);
      if (!n || !this.onTaken) return;
      const out = [];
      for (let k = 0; k < n; k++) {
        const o = 1 + k * PIPE_TAKE_W;
        out.push({ kind: u[o], energy: f[o + 1], age: f[o + 2], id: u[o + 3], col: u[o + 4], info: u[o + 5], partners: [u[o + 6], u[o + 7]] });
      }
      this.onTaken(out);
    }).catch(() => { st.busy = false; });
  }

  /**
   * The page's watch map for the species ledger: map[slot] = watched index + 1 (0: not watched), at
   * most SPL_WATCH species. version comes back with every census that carries the species ledger.
   */
  setWatch(version, map) {
    const w = new Uint32Array(1 + MAXK);
    w[0] = version >>> 0;
    w.set(map.subarray(0, MAXK), 1);
    this.device.queue.writeBuffer(this.b.ledger, this._splAt(), w);
  }

  /** On a census step, copy the ledger and genomes into a free staging buffer (every SPL_EVERY-th, the species ledger too). */
  _censusCopy(enc) {
    if (this.frameNo % this.censusEvery !== 0) return null;
    const st = this.censusStage.find((s) => !s.busy);
    if (!st) return null;
    st.busy = true;
    enc.copyBufferToBuffer(this.b.ledger, 0, st.buf, 0, LEDGER_HEAD);
    enc.copyBufferToBuffer(this.b.genomes, 0, st.buf, LEDGER_HEAD, MAXK * G_BYTES);
    const range = this.cp.rangeMain;
    const spl = this.censusN++ % SPL_EVERY === 0 && !!range.pipe && !!range.bg && this.count > 0;
    if (spl) {
      const base = this._splAt();
      // where each species is: sampled afresh (rangeMain)
      this._clear(enc, this.b.ledger, base + SPL_RANGE * 4, (SPL_WORDS - SPL_RANGE) * 4);
      const pass = enc.beginComputePass();
      pass.setPipeline(range.pipe);
      pass.setBindGroup(0, range.bg);
      pass.dispatchWorkgroups(Math.ceil(Math.min(this.count, SPL_RANGE_SAMPLES) / 256) + 1);
      pass.end();
      enc.copyBufferToBuffer(this.b.ledger, base, st.buf, CENSUS_BYTES, SPL_WORDS * 4);
    }
    return { st, simTime: this.simTime, frameNo: this.frameNo, spl };
  }

  /** Read a census back after its submit. */
  _censusRead(job, generation) {
    if (!job) return;
    const { st } = job;
    st.buf.mapAsync(GPUMapMode.READ).then(() => {
      const copy = st.buf.getMappedRange().slice(0);
      st.buf.unmap();
      st.busy = false;
      if (generation !== this.worldGeneration) return;
      if (this.onCensus) {
        const u = new Uint32Array(copy);
        this.onCensus({
          simTime: job.simTime, frameNo: job.frameNo,
          globals: u.subarray(0, 16), slots: u.subarray(META_SLOT, META_SLOT + MAXK), pop: u.subarray(META_POP, META_POP + MAXK),
          demography: u.subarray(META_DEATH, META_DEATH + 64), energy: u.subarray(META_ENERGY, META_ENERGY + 64),
          genomeU32: new Uint32Array(copy, LEDGER_HEAD, MAXK * G_BYTES / 4), genomeF32: new Float32Array(copy, LEDGER_HEAD, MAXK * G_BYTES / 4),
          spl: job.spl ? new Uint32Array(copy, CENSUS_BYTES, SPL_WORDS) : null,
        });
      }
    }).catch(() => { st.busy = false; });
  }

  // What a frame is asked for that an engine made to step alone (createEngine's drawing: false) has no pipeline for: a
  // coarse step where it was made for fine ones (a fine one runs on the coarse kernels: _kernel), or more than steps
  _stepsOnly(simDt, target = null) {
    const NONE = 0xffffffff, ticks = Math.round(simDt * 60);
    if (ticks > 1 && !this.coarseReady) this._needs(`a step of ${ticks} ticks`);
    for (const [what, on] of Object.entries({ 'a frame with a target': target, trackId: this.trackId !== NONE, trackId2: this.trackId2 !== NONE,
      mindId: this.mindId !== NONE, watch: this.watch.length, listen: this.listen, survey: this.survey, notes: this.notes })) if (on) this._needs(what);
  }

  /**
   * What the engine has under way that only a frame drawn takes further, in a word, or '' (src/still.js: a still world is
   * not drawn while there is none): a pick, a set-down, half a step, particles the notes watch. (Not the particle
   * followed, nor its mind: in a paused world each look finds the same, and the frames it settles by have looked.)
   */
  asks() {
    return (this.pickReq && 'pick') || (this.setDownJob && 'set-down') || (this.halfOwed && 'half')
      || (this.watch.some((c) => !this.watchGone.has(c.id)) && 'watch') || '';
  }

  /**
   * One rendered frame after `steps` simulation steps. target: GPUTextureView or null (simulate only); targetTex: its
   * texture, where the panels' glass is to be drawn (setGlass; it needs COPY_SRC).
   * cam: {x,y,ppu}; loupe: {x,y,r (canvas px), ppu, cx, cy (world)} or null.
   * hold (Max and coarse speeds): true draws the world into the held image, false only carries the held
   * image with the camera (a fullscreen blit), so most of the GPU stays on the simulation.
   * split: a frame's one step spread over two frames: begun after this frame's drawing (its first half, _step part
   * 1) and finished before the next frame's (or by _finishHalf, before anything else reads or steps the world), so
   * each frame holds about half its GPU time; both frames draw the last finished step (docs/fast-forward.md, Split).
   */
  frame({ target = null, targetTex = null, cam = { x: 0, y: 0, ppu: 1 }, paused = false, simDt = 1 / 60, steps = 1, time = 0, dpr = 1, selId = 0xffffffff, loupe = null, specimen = null, hold = null, split = false, animRate = null }) {
    if (!this.drawing) this._stepsOnly(simDt, target);
    const d = this.device;
    this._animTick(time, animRate ?? (paused ? 0 : 1));
    const generation = this.worldGeneration;
    const b = this.b;
    const N = this.count;
    const t0 = performance.now();
    const stepping = !paused && N > 0;
    // until coarse steps have compiled (late), a coarse step is taken as that many fine ones
    const coarse = Math.round(simDt * 60);
    if (coarse > 1 && !this.coarseReady) { steps *= coarse; simDt /= coarse; }
    const nSteps = stepping ? Math.min(MAX_STEPS, Math.max(1, steps | 0)) : 0;
    // the second half of the step the last frame began, run first; this frame's own step begun after its drawing
    // (half), or its steps whole before it (pre); done: the steps whose end the drawing shows that this frame ends
    const finishing = !!this.halfOwed, half = split && nSteps === 1, pre = half ? 0 : nSteps, done = pre + finishing;
    // the steps' count as reported (onGpuTime, onPassTimes): a half counts half
    const nRep = pre + (finishing + half) / 2;
    const tm = this.timing;
    // profiling times every pass instead (_profileEncoder)
    const slot = tm && !this.passProfile ? tm.reads.find((r) => !r.busy) : null;
    let tsFirst = !!slot;
    const tsBegin = () => {
      if (!tsFirst) return undefined;
      tsFirst = false;
      return { querySet: tm.qs, beginningOfPassWriteIndex: 0 };
    };

    // All steps go into one submit. Each step's uniforms (frame number, time, RNG seed) are staged in
    // b.simRing and copied into b.sim between passes: a queue.writeBuffer would land before the whole
    // submit.
    const enc = d.createCommandEncoder();
    const prof = this.passProfile ? this._profileEncoder(enc) : null;
    // the ends a frame drawn in between steps moved back, put back before anything else runs;
    // this frame's own blend is decided now, so one uniform write serves both
    // (not where a step's motion is a fraction of a pixel: a whole large world in view moved part way along cost a 4M world
    // 1.7 ms a frame for no difference seen, LERP_PX)
    const lerpN = this.lerp != null && this._lerpOk && target && (hold == null || hold) && N > 0 && cam.ppu * (this.dt || 1 / 60) >= LERP_PX ? N : 0;
    if (this._lerpN || lerpN) {
      if (this._lerpBG?.parts !== b.parts) {
        const bg = (pipe) => d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [
          { binding: 0, resource: { buffer: b.lerpU } }, { binding: 1, resource: { buffer: b.parts } },
          ...(pipe === this.cpLerp ? [{ binding: 2, resource: { buffer: b.sortedFull } }] : []), { binding: 3, resource: { buffer: b.lerpEnd } }] });
        this._lerpBG = { parts: b.parts, apply: bg(this.cpLerp), back: bg(this.cpLerpBack) };
      }
      const lu = new ArrayBuffer(64), lv = new Uint32Array(lu), lf = new Float32Array(lu);
      // (lv[4]: the count put back, before anything runs and, on a frame that begins a half, after its drawing; lf[5]: step dt for Hermite tangents)
      lv[0] = lerpN; lf[1] = Math.min(1, Math.max(0, this.lerp ?? 1)); lf[2] = this.grid[0]; lf[3] = this.grid[1]; lv[4] = this._lerpN || lerpN; lf[5] = this.dt || (1 / 60);
      // the views moved in between steps (lerpApply): the main view (its size as last drawn; all of the world until then)
      // and the close-up, LERP_MARGIN units more each way; the rest stays at its step's end
      const lc = this.lastCam, m = LERP_MARGIN;
      lf.set(lc ? [cam.x, cam.y, lc.w / (2 * cam.ppu) + m, lc.h / (2 * cam.ppu) + m] : [0, 0, 1e9, 1e9], 8);
      lf.set(specimen?.target && !specimen.studio ? [specimen.cx, specimen.cy, specimen.w / (2 * specimen.ppu) + m, specimen.h / (2 * specimen.ppu) + m] : [0, 0, -1, -1], 12);
      d.queue.writeBuffer(b.lerpU, 0, lu);
    }
    if (this._lerpN) {
      const pass = enc.beginComputePass();
      pass.setPipeline(this.cpLerpBack); pass.setBindGroup(0, this._lerpBG.back); pass.dispatchWorkgroups(Math.ceil(this._lerpN / 256)); pass.end();
      this._lerpN = 0;
    }
    const censusJobs = [];
    // (the steps' passes before the drawing: the last ends with timestamp 2, or 1 when nothing follows)
    const stepTs = (last) => {
      const begin = tsBegin(), endTs = last && slot ? { querySet: tm.qs, endOfPassWriteIndex: target || half ? 2 : 1 } : undefined;
      return begin || endTs ? { ...(begin || {}), ...(endTs || {}) } : undefined;
    };
    if (finishing) {
      this.halfOwed = false;
      this._step(enc, this.dt, stepTs(!pre), -1, null, 2);
      const job = this._censusCopy(enc);
      if (job) censusJobs.push(job);
    }
    // the pipette's set-down, between the last frame's steps and this one's (one at a time)
    const setDown = N > 0 && this.setDownJob && !this.setDownJob.sent ? this._setDown(enc, this.setDownJob) : null;
    for (let s = 0; s < pre; s++) {
      this._step(enc, simDt, stepTs(s === pre - 1), pre > 1 ? s : -1);
      const job = this._censusCopy(enc);
      if (job) censusJobs.push(job);
    }
    if (pre > 1) d.queue.writeBuffer(b.simRing, 0, this.ringData, 0, pre * SIM_STRIDE);
    // while the pipette draws, what its tip took; while the needle cuts, how many bonds
    const takeJob = done > 0 && (this.hand[26] > 0 || this.hand[17] > 0) ? this._takenCopy(enc) : null;
    const listenJob = done > 0 ? this._listenCopy(enc, cam) : null;
    const mindJob = this._mindCopy(enc);
    const surveyJob = done > 0 ? this._surveyCopy(enc) : null;
    // drawn in between steps: moved now, so what is picked, tracked and watched below is
    // where it is drawn, sampled at the moment drawn (shownTime)
    if (lerpN) {
      const pass = enc.beginComputePass();
      pass.setPipeline(this.cpLerp); pass.setBindGroup(0, this._lerpBG.apply); pass.dispatchWorkgroups(Math.ceil(lerpN / 256)); pass.end();
      this._lerpN = lerpN;
    }
    const shownTime = this.simTime - (lerpN ? (1 - Math.min(1, Math.max(0, this.lerp))) * this.dt : 0);
    this._shownLag = shownTime - this.simTime;

    // ---- picking
    let pickJob = null;
    const trackJobs = [];
    for (let k = 0; k < 2 && N > 0; k++) {
      const id = k ? this.trackId2 : this.trackId;
      if (id === 0xffffffff || (k && id === this.trackId)) continue;
      const st = this.trackStage.find((s) => !s.busy);
      if (!st) break;
      st.busy = true;
      trackJobs.push({ st, id, k, simTime: shownTime });
      const pu = new ArrayBuffer(48);
      const pf = new Float32Array(pu), pv = new Uint32Array(pu);
      // where it is expected: where it was last found, carried on at its velocity
      const seen = this.trackSeen[k]?.id === id && this.sorted ? this.trackSeen[k] : null;
      if (seen) for (let a = 0; a < 2; a++) {
        const g = this.grid[a];
        pf[a] = (((seen.pos[a] + seen.vel[a] * (shownTime - seen.simTime)) % g) + g) % g;
      }
      pf[2] = 0; pv[3] = id; pv[4] = 0; pv[5] = N; pf[6] = this.grid[0]; pf[7] = this.grid[1]; pv[8] = 0xffffffff;
      d.queue.writeBuffer(b.trackU[k], 0, pu);
      this._clear(enc, b.trackOut[k], 0, 56);
      const pass = enc.beginComputePass();
      if (seen) {
        pass.setPipeline(this.cpTrackNear);
        pass.setBindGroup(0, this.trackNearBG[k]);
        pass.dispatchWorkgroups(25);
        pass.setPipeline(this.cpTrackArgs);
        pass.setBindGroup(0, this.trackArgsBG[k]);
        pass.dispatchWorkgroups(1);
      }
      pass.setPipeline(this.cpPick.pipe);
      pass.setBindGroup(0, this.trackBG[k]);
      if (seen) pass.dispatchWorkgroupsIndirect(b.trackArgs[k], 0);
      else pass.dispatchWorkgroups(Math.ceil(N / 256));
      pass.end();
      enc.copyBufferToBuffer(b.trackOut[k], 0, st.buf, 0, 56);
    }
    let watchJob = null;
    const watching = this.watch.filter((c) => !this.watchGone.has(c.id)).slice(0, WATCH_MAX);
    for (const id of this.watchGone) if (!this.watch.some((c) => c.id === id)) this.watchGone.delete(id);
    if (watching.length && N > 0) {
      const st = this.watchStage.find((s) => !s.busy);
      if (st) {
        st.busy = true;
        const cells = watching, ids = cells.map((c) => c.id);
        watchJob = { st, ids, full: !this.sorted, simTime: shownTime };
        const wu = new ArrayBuffer(16 + WATCH_MAX * 20), wv = new Uint32Array(wu), wf = new Float32Array(wu);
        wv[0] = N; wv[1] = ids.length; wv[2] = this.grid[0]; wv[3] = this.grid[1]; wv.set(ids, 4);
        // where each is expected: where it was last seen, carried on at its velocity
        cells.forEach((c, k) => { for (let a = 0; a < 2; a++) {
          const g = this.grid[a];
          wf[4 + WATCH_MAX + k * 4 + a] = ((((a ? c.y : c.x) + (a ? c.vy : c.vx) * (shownTime - c.t)) % g) + g) % g;
        } });
        d.queue.writeBuffer(b.watchU, 0, wu);
        this._clear(enc, b.watchOut, 0, WATCH_MAX * 20);
        const pass = enc.beginComputePass();
        if (this.sorted) {
          pass.setPipeline(this.cpWatchNear);
          pass.setBindGroup(0, this.watchNearBG);
          pass.dispatchWorkgroups(25, ids.length);
          pass.setPipeline(this.cpWatchArgs);
          pass.setBindGroup(0, this.watchArgsBG);
          pass.dispatchWorkgroups(1);
        }
        pass.setPipeline(this.cpWatch.pipe);
        pass.setBindGroup(0, this.cpWatch.bg);
        if (this.sorted) pass.dispatchWorkgroupsIndirect(b.watchArgs, 0);
        else pass.dispatchWorkgroups(Math.ceil(N / 256));
        pass.end();
        enc.copyBufferToBuffer(b.watchOut, 0, st.buf, 0, WATCH_MAX * 20);
        if (this.sorted) enc.copyBufferToBuffer(b.watchArgs, 0, st.buf, WATCH_MAX * 20, 4);
      }
    }
    if (this.pickReq && N > 0) {
      const st = this.pickStage.find((s) => !s.busy);
      if (st) {
        pickJob = { req: this.pickReq, st, simTime: shownTime };
        this.pickReq = null;
        const pu = new ArrayBuffer(48);
        const pf = new Float32Array(pu), pv = new Uint32Array(pu);
        pf[0] = pickJob.req.center[0]; pf[1] = pickJob.req.center[1]; pf[2] = pickJob.req.radius;
        pv[3] = pickJob.req.selId; pv[4] = pickJob.req.maxOut; pv[5] = N; pf[6] = this.grid[0]; pf[7] = this.grid[1]; pv[8] = pickJob.req.kind;
        d.queue.writeBuffer(b.pickU, 0, pu);
        this._clear(enc, b.pickOut, 0, 56);
        const pass = enc.beginComputePass();
        pass.setPipeline(this.cpPick.pipe);
        pass.setBindGroup(0, this.cpPick.bg);
        pass.dispatchWorkgroups(Math.ceil(N / 256));
        pass.end();
        enc.copyBufferToBuffer(b.pickOut, 0, st.buf, 0, 56 + pickJob.req.maxOut * PICK_WORDS * 4);
      }
    }

    const noteJob = N > 0 ? this._notesCopy(enc, shownTime) : null;

    const tsEndAt1 = slot ? { querySet: tm.qs, endOfPassWriteIndex: 1 } : undefined;
    // whether the world itself is drawn this frame (not just the held image)
    const drew = !!target && (hold == null || hold || !this.holdCam);
    if (!drew && (stepping || finishing)) this._gatherGen = null;
    if (target && hold == null) this._render(enc, { target, cam, time, dpr, selId, loupe, specimen, tsBegin, tsEnd: tsEndAt1 });
    else if (target) {
      if (drew) {
        this._render(enc, { target: this.holdView, cam, time, dpr, selId, loupe, specimen, tsBegin, tsEnd: tsEndAt1 });
        this.holdCam = { x: cam.x, y: cam.y, ppu: cam.ppu };
      }
      // the held image, carried to the current camera (the trails' reprojection, unfaded)
      const [W, H] = this.size, lc = this.holdCam;
      const dx = cam.x - lc.x, dy = cam.y - lc.y, gx = this.grid[0], gy = this.grid[1];
      const wx = dx - gx * Math.round(dx / gx), wy = dy - gy * Math.round(dy / gy), ratio = lc.ppu / cam.ppu;
      d.queue.writeBuffer(b.holdU, 0, new Float32Array([ratio, ratio, (wx * lc.ppu) / W, (wy * lc.ppu) / H, 1, 0, 0, 0, 0, 0, 0, 0]));
      const begin = tsBegin();
      const tw = drew ? undefined : begin || tsEndAt1 ? { ...(begin || {}), ...(tsEndAt1 || {}) } : undefined;
      const pass = enc.beginRenderPass({ colorAttachments: [{ view: target, loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' }], timestampWrites: tw });
      pass.setPipeline(this.pHold); pass.setBindGroup(0, this.holdBG); pass.draw(3); pass.end();
    }
    // the live annotations, drawn over the world (src/gpunotes.js: a frame's recording from the page's notes, if any)
    if (target && this.noteLayer?.count) this.noteLayer.encode(enc, target, targetTex ? targetTex.width : this.size[0], targetTex ? targetTex.height : this.size[1]);
    if (target && targetTex && this.glass.length) this._glass(enc, targetTex, target);
    // this frame's step begun, its first half after everything above has read the world as the last step left it (the
    // true positions back first), its uniforms through the ring (the drawing above read the last step's); timestamp 3
    if (half) {
      if (this._lerpN) {
        const pass = enc.beginComputePass();
        pass.setPipeline(this.cpLerpBack); pass.setBindGroup(0, this._lerpBG.back); pass.dispatchWorkgroups(Math.ceil(this._lerpN / 256)); pass.end();
        this._lerpN = 0;
      }
      const begin = tsBegin(), endTs = slot ? { querySet: tm.qs, endOfPassWriteIndex: 3 } : undefined;
      this._step(enc, simDt, endTs ? { ...(begin || {}), ...endTs } : undefined, 0, null, 1);
      d.queue.writeBuffer(b.simRing, 0, this.ringData, 0, SIM_STRIDE);
      this.halfOwed = true;
    }

    const timed = slot && (stepping || finishing || target);
    if (timed) {
      enc.resolveQuerySet(tm.qs, 0, 4, tm.resolve, 0);
      enc.copyBufferToBuffer(tm.resolve, 0, slot.buf, 0, 32);
    }
    if (prof) prof.finish(nRep, drew, generation);
    d.queue.submit([enc.finish()]);
    if (prof) prof.read();
    const sh = this._shiftPending;
    if (sh) {
      this._shiftPending = null;
      sh.slot.busy = true;
      sh.slot.buf.mapAsync(GPUMapMode.READ).then(() => {
        const data = new Float32Array(sh.slot.buf.getMappedRange().slice(0));
        sh.slot.buf.unmap();
        sh.slot.busy = false;
        if (sh.gen !== this.worldGeneration) return;
        // (its largest offset kept, so the page's overlays can tell still water from a bending sea at a glance: seaBending)
        let max = 0;
        for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i]));
        this.seaShifts.push({ data, cam: sh.cam, at: sh.at, max });
        if (this.seaShifts.length > 2) this.seaShifts.shift();
      }).catch(() => { sh.slot.busy = false; });
    }
    if (this.carryDone) { this.carryDone.destroy(); this.carryDone = null; }
    if (setDown) this._setDownRead(setDown, generation);
    if (takeJob) this._takenRead(takeJob, generation);

    if (timed) {
      slot.busy = true;
      slot.buf.mapAsync(GPUMapMode.READ).then(() => {
        const t = new BigUint64Array(slot.buf.getMappedRange()), at = (i) => Number(t[i] - t[0]) / 1e6;
        const ms = at(half ? 3 : 1);
        // the simulation's share: up to the end of the steps before the drawing, and a half begun after it (the whole
        // frame when nothing is drawn)
        const simMs = !nRep ? 0 : !target ? ms : (done ? at(2) : 0) + (half ? at(3) - at(1) : 0);
        slot.buf.unmap();
        slot.busy = false;
        if (generation === this.worldGeneration && ms > 0 && ms < 5000 && this.onGpuTime) this.onGpuTime(ms, N, nRep, simMs > 0 && simMs <= ms ? simMs : null, drew);
      }).catch(() => { slot.busy = false; });
    } else if (!tm && this.onGpuTime && (stepping || finishing || target)) {
      d.queue.onSubmittedWorkDone().then(() => {
        if (generation === this.worldGeneration && this.onGpuTime) this.onGpuTime(performance.now() - t0, N, nRep, null, drew);
      });
    }

    if (pickJob) {
      const { st, req } = pickJob;
      st.busy = true;
      st.buf.mapAsync(GPUMapMode.READ).then(() => {
        if (generation !== this.worldGeneration) {
          st.buf.unmap();
          st.busy = false;
          req.resolve(null);
          return;
        }
        const buf = st.buf.getMappedRange();
        const u32 = new Uint32Array(buf), f32 = new Float32Array(buf);
        const count = Math.min(u32[0], req.maxOut);
        const found = u32[1] === 1;
        const out = { total: u32[0], truncated: u32[0] > req.maxOut, found, tracked: found ? parseParticle(u32, f32, 4) : null, entries: [], center: req.center, radius: req.radius, simTime: pickJob.simTime };
        if (req.raw) {
          const copy = buf.slice(56, 56 + count * PICK_WORDS * 4);
          out.raw = { u32: new Uint32Array(copy), f32: new Float32Array(copy), count };
        } else {
          for (let k = 0; k < count; k++) out.entries.push(parseParticle(u32, f32, 14 + k * PICK_WORDS));
        }
        st.buf.unmap();
        st.busy = false;
        req.resolve(out);
      }).catch(() => { st.busy = false; req.resolve(null); });
    }

    for (const trackJob of trackJobs) {
      const { st } = trackJob;
      st.buf.mapAsync(GPUMapMode.READ).then(() => {
        const buf = st.buf.getMappedRange();
        const u32 = new Uint32Array(buf), f32 = new Float32Array(buf);
        const found = u32[1] === 1;
        const tracked = found ? parseParticle(u32, f32, 4) : null;
        st.buf.unmap();
        st.busy = false;
        if (found) this.trackSeen[trackJob.k] = { id: trackJob.id, pos: [tracked.x, tracked.y], vel: [tracked.vx, tracked.vy], simTime: trackJob.simTime };
        if (generation === this.worldGeneration && this.onTrack) this.onTrack({ id: trackJob.id, found, tracked, simTime: trackJob.simTime });
      }).catch(() => { st.busy = false; });
    }

    if (watchJob) {
      const { st, ids, full, simTime } = watchJob;
      st.buf.mapAsync(GPUMapMode.READ).then(() => {
        const buf = st.buf.getMappedRange(), f = new Float32Array(buf), u = new Uint32Array(buf);
        const seen = [], scanned = full || u[WATCH_MAX * 5] > 0;
        ids.forEach((id, k) => {
          if (u[WATCH_MAX * 4 + k]) seen.push({ id, x: f[k * 4], y: f[k * 4 + 1], vx: f[k * 4 + 2], vy: f[k * 4 + 3] });
          else if (scanned) this.watchGone.add(id);
        });
        st.buf.unmap();
        st.busy = false;
        if (generation === this.worldGeneration && this.onWatch) this.onWatch({ simTime, seen });
      }).catch(() => { st.busy = false; });
    }
    for (const job of censusJobs) this._censusRead(job, generation);
    if (listenJob) this._listenRead(listenJob, generation);
    if (mindJob) this._mindRead(mindJob, generation);
    if (surveyJob) this._surveyRead(surveyJob, generation);
    if (noteJob) this._notesRead(noteJob, generation);
  }

  /**
   * Profiling (this.passProfile = true, needs timestamps): every pass of the frame timed on its own,
   * named by its pipelines (a simulation step's pass is 'step'). onPassTimes hears
   * [[name, ms], ...] per frame; onGpuTime hears the frame as usual.
   */
  _profileEncoder(enc) {
    const d = this.device, CAP = 4096;
    const P = this._prof ??= { qs: d.createQuerySet({ type: 'timestamp', count: CAP }),
      resolve: d.createBuffer({ size: CAP * 8, usage: U.QUERY_RESOLVE | U.COPY_SRC }), stage: [] };
    const names = [];
    const wrap = (begin) => (desc = {}) => {
      if (names.length * 2 + 2 > CAP) return begin(desc);
      const k = names.push('clear') - 1;
      const pass = begin({ label: `p${k}`, ...desc, timestampWrites: { querySet: P.qs, beginningOfPassWriteIndex: 2 * k, endOfPassWriteIndex: 2 * k + 1 } });
      const set = pass.setPipeline.bind(pass), used = [];
      pass.setPipeline = (p) => {
        // (a step's pass, or the second half of one split over two frames)
        if (!used.includes(p.label)) { used.push(p.label); names[k] = /^resolveCount$|^lifeMain/.test(used[0]) ? 'step' : used.slice(0, 3).join('+'); }
        set(p);
      };
      return pass;
    };
    enc.beginComputePass = wrap(enc.beginComputePass.bind(enc));
    enc.beginRenderPass = wrap(enc.beginRenderPass.bind(enc));
    let job = null;
    return {
      finish: (nSteps, drew, generation) => {
        const n = names.length * 2;
        if (!n) return;
        let st = P.stage.find((s) => !s.busy);
        if (!st) P.stage.push(st = { buf: d.createBuffer({ size: CAP * 8, usage: U.COPY_DST | U.MAP_READ }), busy: false });
        st.busy = true;
        enc.resolveQuerySet(P.qs, 0, n, P.resolve, 0);
        enc.copyBufferToBuffer(P.resolve, 0, st.buf, 0, n * 8);
        job = { st, n, nSteps, drew, generation, names: names.slice() };
      },
      read: () => {
        if (!job) return;
        const { st, n, nSteps, drew, generation, names } = job;
        st.buf.mapAsync(GPUMapMode.READ, 0, n * 8).then(() => {
          const t = new BigUint64Array(st.buf.getMappedRange(0, n * 8).slice(0));
          st.buf.unmap();
          st.busy = false;
          if (generation !== this.worldGeneration) return;
          this.lastPassNames = names;
          const times = names.map((name, k) => [name, Number(t[2 * k + 1] - t[2 * k]) / 1e6]);
          const ms = Number(t[n - 1] - t[0]) / 1e6;
          const simMs = times.reduce((a, [name, x]) => a + (name === 'step' ? x : 0), 0);
          if (this.onPassTimes) this.onPassTimes(times, { ms, simMs, nSteps, drew });
          if (ms > 0 && ms < 5000 && this.onGpuTime) this.onGpuTime(ms, this.count, nSteps, nSteps ? simMs : null, drew);
        }).catch(() => { st.busy = false; });
      },
    };
  }

  /**
   * Every mindEvery frames while a cell is watched: replay its last decision (mindMain) after the
   * frame's steps. While paused the replay is of the same step, so it is cheap to repeat.
   */
  _mindCopy(enc) {
    const N = this.count;
    if (this.mindId === 0xffffffff || !N || !this.frameNo || ++this._mindFrames < this.mindEvery) return null;
    this.want('mind');
    const mind = this.cp[this._kernel('mindMain')];
    const st = this.mindStage.find((s) => !s.busy);
    if (!st || !mind.bg) return null;
    this._mindFrames = 0;
    st.busy = true;
    const b = this.b;
    this.device.queue.writeBuffer(b.mind, 0, new Uint32Array([this.mindId]));
    this._clear(enc, b.mind, 4, 4);
    const pass = enc.beginComputePass();
    pass.setPipeline(mind.pipe);
    pass.setBindGroup(0, mind.bg);
    pass.dispatchWorkgroups(Math.ceil(N / 256));
    pass.end();
    enc.copyBufferToBuffer(b.mind, 0, st.buf, 0, MIND_BYTES);
    return { st, id: this.mindId, simTime: this.simTime };
  }

  _mindRead(job, generation) {
    const { st } = job;
    st.buf.mapAsync(GPUMapMode.READ).then(() => {
      const copy = st.buf.getMappedRange().slice(0);
      st.buf.unmap();
      st.busy = false;
      if (generation !== this.worldGeneration || !this.onMind) return;
      this.onMind({ id: job.id, simTime: job.simTime, u32: new Uint32Array(copy), f32: new Float32Array(copy) });
    }).catch(() => { st.busy = false; });
  }

  /**
   * Every `every` frames while annotating: the cells in the stretch of world annotated (this.watchRect), as drawn now
   * (simTime: the moment shown), and the ring of events the steps wrote there (NOTE_WGSL).
   */
  _notesCopy(enc, simTime) {
    const S = this.notes, R = this.watchRect;
    if (!S || !(R[2] > 0)) return null;
    if (++this._noteFrames < (S.every || 6)) return null;
    const st = this.noteStage.find((s) => !s.busy);
    if (!st) return null;
    this._noteFrames = 0;
    st.busy = true;
    const b = this.b, N = this.count, cap = Math.min(NOTE_CAP, S.cap || NOTE_CAP);
    // past the cap, a steady sample: the share of the last count that fits with a margin, in steps of a quarter octave
    // kept while they fit, so the same cells come back look after look
    const fits = this._noteLast > cap ? (0.9 * cap) / this._noteLast : 1;
    if (fits >= 1) this._noteKeep = 1;
    else if (!(this._noteKeep * this._noteLast <= cap) || this._noteKeep < fits * 0.6) this._noteKeep = 2 ** (Math.floor(Math.log2(fits) * 4) / 4);
    const keep = this._noteKeep;
    const u = new ArrayBuffer(64), f = new Float32Array(u), w = new Uint32Array(u);
    f.set(R, 0); f[4] = this.grid[0]; f[5] = this.grid[1]; w[6] = N; w[7] = cap; f[8] = keep; f[10] = this.level; f.set(this.noteGrid, 12);
    this.device.queue.writeBuffer(b.noteU, 0, u);
    this._clear(enc, b.noteOut, 0, NOTE_HEAD * 4);
    const pass = enc.beginComputePass();
    pass.setPipeline(this.cpNote.pipe);
    pass.setBindGroup(0, this.cpNote.bg);
    pass.dispatchWorkgroups(Math.ceil(Math.max(N, 64) / 256));
    pass.end();
    // as many records as the last count kept, with room to grow (more are read on the next)
    const want = Math.min(cap, Math.ceil(Math.min(this._noteLast, cap) * 1.3) + 512), bytes = (NOTE_HEAD + want * NOTE_REC) * 4;
    enc.copyBufferToBuffer(b.noteOut, 0, st.buf, 0, bytes);
    enc.copyBufferToBuffer(b.ledger, this._noteAt(), st.buf, bytes, NOTE_WORDS * 4);
    return { st, bytes, want, keep, simTime, stepTime: this.simTime, tick: this.tick, rect: [...R], grid: [...this.noteGrid], biteKeep: this.watchBites / 4294967296 };
  }

  _notesRead(job, generation) {
    const { st, bytes } = job;
    st.buf.mapAsync(GPUMapMode.READ, 0, bytes + NOTE_WORDS * 4).then(() => {
      // (into one buffer kept for it, grown when it must: the notes read it at once, so it is free again by the next)
      const need = bytes + NOTE_WORDS * 4;
      if (!this._noteCopy || this._noteCopy.byteLength < need) this._noteCopy = new ArrayBuffer(Math.ceil(need * 1.25 / 4) * 4);
      const copy = this._noteCopy;
      new Uint32Array(copy, 0, need / 4).set(new Uint32Array(st.buf.getMappedRange(0, need)));
      st.buf.unmap();
      st.busy = false;
      const head = new Uint32Array(copy, 0, NOTE_HEAD);
      this._noteLast = head[0];
      if (generation !== this.worldGeneration || !this.onNotes) return;
      this.onNotes({
        simTime: job.simTime, stepTime: job.stepTime, tick: job.tick, rect: job.rect, grid: job.grid, biteKeep: job.biteKeep, keep: job.keep, inView: head[0],
        n: Math.min(head[2], job.want), head, u32: new Uint32Array(copy, 0, bytes / 4), f32: new Float32Array(copy, 0, bytes / 4),
        ring: new Uint32Array(copy, bytes, NOTE_WORDS),
      });
    }).catch(() => { st.busy = false; });
  }

  /** Every so many frames while surveying: what happened in each tile of the world since the last survey. */
  _surveyCopy(enc) {
    const S = this.survey;
    if (!S) { this._surveySim = null; return null; }
    if (this._surveySim == null || this._surveySim > this.simTime) { this._surveySim = this.simTime - 1 / 60; this._surveyDt = Math.min(this.dt, 1 / 60); }
    if (++this._surveyFrames < (S.every || 60)) return null;
    const st = this.surveyStage.find((s) => !s.busy);
    if (!st) return null;
    this._surveyFrames = 0;
    st.busy = true;
    const b = this.b;
    const [gw, gh] = this.grid;
    // tiles of at least 4 grid cells, no more than SURVEY_MAX_TILES of them
    let tile = Math.max(4, Math.ceil(Math.max(gw, gh) / 48));
    while (Math.ceil(gw / tile) * Math.ceil(gh / tile) > SURVEY_MAX_TILES) tile++;
    const tiles = [Math.ceil(gw / tile), Math.ceil(gh / tile)];
    const window = this.simTime - this._surveySim;
    this._surveySim = this.simTime;
    const u = new ArrayBuffer(48), f = new Float32Array(u), w = new Uint32Array(u);
    w[0] = gw; w[1] = gh; w[2] = tiles[0]; w[3] = tiles[1]; w[4] = tile;
    f[5] = this._clock().t; f[6] = window; f[7] = this.K.adhMin; f[8] = 0.5 * this._surveyDt;
    this._surveyDt = this.dt;
    this.device.queue.writeBuffer(b.surveyU, 0, u);
    const bytes = tiles[0] * tiles[1] * SURVEY_WORDS * 4;
    this._clear(enc, b.survey, 0, bytes);
    const pass = enc.beginComputePass();
    pass.setPipeline(this.cpSurvey.pipe);
    pass.setBindGroup(0, this.cpSurvey.bg);
    pass.dispatchWorkgroups(Math.ceil((gw * gh) / 64));
    pass.end();
    enc.copyBufferToBuffer(b.survey, 0, st.buf, 0, bytes);
    return { st, bytes, simTime: this.simTime, window, tiles, tile };
  }

  _surveyRead(job, generation) {
    const { st } = job;
    st.buf.mapAsync(GPUMapMode.READ, 0, job.bytes).then(() => {
      const u = new Uint32Array(st.buf.getMappedRange(0, job.bytes).slice(0));
      st.buf.unmap();
      st.busy = false;
      if (generation !== this.worldGeneration || !this.onSurvey) return;
      this.onSurvey({ simTime: job.simTime, window: job.window, tiles: job.tiles, tile: job.tile, grid: [...this.grid], data: u });
    }).catch(() => { st.busy = false; });
  }

  /** Every few frames while listening: scan for events since the last scan (observational). */
  _listenCopy(enc, cam) {
    const L = this.listen;
    if (!L) { this._listenSim = null; return null; }
    if (this._listenSim == null || this._listenSim > this.simTime) { this._listenSim = this.simTime - 1 / 60; this._listenDt = Math.min(this.dt, 1 / 60); }
    if (++this._listenFrames < (L.every || 6)) return null;
    const st = this.listenStage.find((s) => !s.busy);
    if (!st) return null;
    this._listenFrames = 0;
    st.busy = true;
    const b = this.b;
    const [W, H] = this.size, ppu = Math.max(cam.ppu, 1e-6);
    const view = { x: cam.x, y: cam.y, hx: W > 0 ? W / (2 * ppu) : this.grid[0], hy: H > 0 ? H / (2 * ppu) : this.grid[1] };
    const window = this.simTime - this._listenSim;
    this._listenSim = this.simTime;
    const u = new ArrayBuffer(128), f = new Float32Array(u), w = new Uint32Array(u);
    f[0] = view.x; f[1] = view.y; f[2] = view.hx; f[3] = view.hy; f[4] = this.grid[0]; f[5] = this.grid[1];
    w[6] = this.count; w[7] = (Math.random() * 4294967295) >>> 0;
    f[8] = this._clock().t; f[9] = window; f[10] = L.vscale || 1; w[11] = L.selKind ?? 0xffffffff;
    for (let t = 0; t < 16; t++) f[12 + t] = L.keep ? L.keep[t] : t === 15 ? 0.05 : 1;
    f[28] = 0.5 * this._listenDt;
    f[29] = this.level ?? 1;
    this._listenDt = this.dt;
    this.device.queue.writeBuffer(b.listenU, 0, u);
    this._clear(enc, b.listen, 0, LISTEN_HEAD * 4);
    const pass = enc.beginComputePass();
    pass.setPipeline(this.cpListen.pipe);
    pass.setBindGroup(0, this.cpListen.bg);
    pass.dispatchWorkgroups(Math.ceil(this.count / 256));
    pass.end();
    enc.copyBufferToBuffer(b.listen, 0, st.buf, 0, LISTEN_BYTES);
    return { st, simTime: this.simTime, window, view };
  }

  _listenRead(job, generation) {
    const { st } = job;
    st.buf.mapAsync(GPUMapMode.READ).then(() => {
      const u = new Uint32Array(st.buf.getMappedRange().slice(0));
      st.buf.unmap();
      st.busy = false;
      if (generation !== this.worldGeneration || !this.onListen) return;
      const n = Math.min(u[35], LISTEN_CAP);
      this.onListen({
        simTime: job.simTime, window: job.window, view: job.view,
        inView: u.subarray(0, 15), outView: u.subarray(15, 30),
        living: u[30], speed: u[31] / 1000 / Math.max(1, u[30]), livingAll: u[32], speedAll: u[33] / 1000 / Math.max(1, u[32]),
        particles: u[34], found: u[35],
        viewStats: {
          cysts: u[36], torpid: u[37], hot: u[38], basking: u[39], bonded: u[40],
          stone: u[41], jelly: u[42], ice: u[43],
          full: u[44] / 100 / Math.max(1, u[39]), husks: u[45], silt: u[46], framboids: u[47],
        },
        records: u.subarray(LISTEN_HEAD, LISTEN_HEAD + LISTEN_REC * n), f32: new Float32Array(u.buffer, LISTEN_HEAD * 4, LISTEN_REC * n),
      });
    }).catch(() => { st.busy = false; });
  }

  // the shape atlas and darkfield noise texture bindings in every pipeline that draws cells (DRAW_WGSL)
  _shapeEntries() {
    return [{ binding: 21, resource: this.shapeTex.createView() }, { binding: 22, resource: this.shapeSampler },
      { binding: 23, resource: this.shapePlansTex.createView() },
      { binding: 29, resource: this.noise.view }, { binding: 30, resource: this.noise.sampler }];
  }

  // Bakes the shapes of the species slots whose genome changed since they were baked (shapeDirty, shapeBake): a few
  // a frame, every one for a new world; and their bonds' kinds (bondSp in DRAW_WGSL), every one again when the tight
  // tunables they are reckoned by change
  _shapes(enc) {
    const d = this.device, b = this.b;
    const tight = `${this.K.tightFrom},${this.K.tightSpan}`;
    const fresh = this._shapeGen !== this.worldGeneration || this._shapeTight !== tight;
    if (fresh) { this._shapeGen = this.worldGeneration; this._shapeTight = tight; enc.clearBuffer(b.shapeBaked); }
    const cap = fresh ? MAXK : SHAPE_CAP;
    d.queue.writeBuffer(b.shapeList, 0, new Uint32Array([cap]));
    d.queue.writeBuffer(b.shapeArgs, 0, new Uint32Array([SHAPE_TILE / 8, SHAPE_TILE / 8, 0]));
    const pass = enc.beginComputePass();
    pass.setPipeline(this.cpShapeDirty); pass.setBindGroup(0, this.shapeDirtyBG); pass.dispatchWorkgroups(Math.ceil(MAXK / 64));
    pass.setPipeline(this.cpShapeBake); pass.setBindGroup(0, this.shapeBakeBG); pass.dispatchWorkgroupsIndirect(b.shapeArgs, 0);
    pass.end();
  }

  // detail: resolve cells as they grow on screen (false keeps the distant sprite at every zoom)
  _writeView(buf, data, cam, W, H, dpr, time, selId, detail = true, culled = false, splat = 0, lit = false, split = false, crumble, trails = 0, few = false) {
    const clk = this._clock();
    viewWords(data, this.K, { cam, W, H, dpr, time, anim: this.animTime ?? time, selId, detail, culled, splat, lit, split, crumble, trails, few }, {
      grid: this.grid, exposure: this.settings.exposure, focus: this.focus, level: this.K.pond ? this.level : 1,
      interiors: this.fx.interiors, tide: this.tide, tidePh: clk.tidePh, season: this.season, ambient: this.ambient,
      sky: this.K.pond ? this.sky : 1, t: clk.t, hand: this.hand, wraps: Math.floor(this.simTime / SIM_CLOCK), simT: clk.t, shownLag: this._shownLag ?? 0, simRec: (this.simTime + (this._shownLag ?? 0)) % 4096 });
    this.device.queue.writeBuffer(buf, 0, data);
  }

  // the stone field for one view: every grain of stone adds its kernel (see vsStone)
  // part: 0 the whole; 1 the top two bands (clearing the targets), 2 the rest and the edges, a frame later (a timed
  // relighting spread over frames, _render)
  _drawStone(enc, views, bg, part = 0) {
    const first = part !== 2, last = part !== 1;
    const pass = enc.beginRenderPass({
      colorAttachments: views.slice(0, 2).map((view) => ({ view, loadOp: first ? 'clear' : 'load', clearValue: [0, 0, 0, 0], storeOp: 'store' })),
      depthStencilAttachment: { view: views[2], depthClearValue: 0, depthLoadOp: first ? 'clear' : 'load', depthStoreOp: last ? 'discard' : 'store' } });
    pass.setPipeline(this.pStone);
    // (a band at a time from the top of the pile down: what lies under a grain already drawn fails its depth test
    // before it is shaded, so each pixel is shaded about once, not once for every grain whose quad covers it)
    for (const band of part === 1 ? bg[0].slice(0, 2) : part === 2 ? bg[0].slice(2) : bg[0]) { pass.setBindGroup(0, band); pass.drawIndirect(this.b.frameCtr, 32); }
    if (last) {
      pass.setPipeline(this.pStoneEdge);
      pass.setBindGroup(0, bg[1]);
      pass.drawIndirect(this.b.frameCtr, 32);
    }
    pass.end();
  }

  // A view's cells, bonds and matter (k: 0 the main view, 1 the loupe, 2 the close-up; this.main's pipelines, into the
  // view's scene and living targets). The main view's cells are listed by listMain (pointAt): with insides (full, or
  // lean when left out), with insides and no neck (bare), or plain. A view written split (viewWords) draws its cells
  // without their insides but a new species' sparkle: every cell twice, the lean pipeline all but those sparkling, the
  // full one those alone (vsPoint leaves out the rest), as listMain sorts the main view's (interiorFrom)
  _drawScene(pass, data, k) {
    const pl = this.main, bg = this.sceneBG[k];
    const v = new Float32Array(data);
    const split = v[26] < 0;
    const detail = new Uint32Array(data)[20] === 1;
    // culled: only the particles of the grid rows in view (cullRows wrote the draws' arguments)
    const culled = new Uint32Array(data)[21] === 1 ? this.cull[k].args : null;
    // splatting: points only for the particles too large to splat (splatMain listed them)
    const quads = v[22] !== 0 ? this.b.quads : null;
    if (this.settings.links) {
      // Crossfade native lines and soft strips in this same pass. The strip has zero
      // contribution at its topology switch, so subpixel line coverage cannot pop.
      if (v[7] < 30 || !detail) {
        pass.setPipeline(pl.line);
        pass.setBindGroup(0, bg.line);
        if (culled) pass.drawIndirect(culled, 16); else pass.drawIndirect(this.b.frameCtr, 16);
      }
      if (v[7] > 6 && detail && bg.bridge) {
        pass.setPipeline(pl.bridge);
        pass.setBindGroup(0, bg.bridge);
        if (culled) pass.drawIndirect(culled, 32); else pass.drawIndirect(this.b.bridgeDraw, 0);
      }
      if (bg.jelly?.on) { const j = this.jelly[k]; pass.setPipeline(pl.jelly); pass.setBindGroup(0, j.rim); pass.draw(4, j.cols * j.rows); }
    }
    if (this.settings.nodes) {
      if (v[22] < 0) { pass.setPipeline(pl.small); pass.setBindGroup(0, this.smallBG); pass.drawIndirect(this.b.smallArgs, 0); }
      // (until the full point pipeline lands, the main view's are drawn lean, without their insides, or as sprites; the
      // loupe and the close-up wait for it)
      const cell = !split && bg.point ? 'point' : bg.pointLean ? 'pointLean' : k ? null : 'pointFar';
      const draw = () => { if (quads) pass.drawIndirect(quads, 0); else if (culled) pass.drawIndirect(culled, 0); else pass.draw(4, this.count); };
      if (cell) { pass.setPipeline(pl[cell]); pass.setBindGroup(0, bg[cell] ?? this.farBG); draw(); }
      if (split && bg.point) { pass.setPipeline(pl.point); pass.setBindGroup(0, bg.point); draw(); }
      if (quads && v[22] < 0) {
        // Compute-prepped cell draws (big, tiny, S-arch, L-arch, Bite-arch); overflow (if > POINT_REC_MAX) ran in draw() above.
        const rbg = this.recBG;
        pass.setPipeline(pl.recBig); pass.setBindGroup(0, rbg.big); pass.drawIndirect(quads, 16);
        pass.setPipeline(pl.recTiny); pass.setBindGroup(0, rbg.tiny); pass.drawIndirect(quads, 32);
        // (the rest hold nothing until the last of them has landed: pointPrep under View's few)
        for (const [k, p, at] of [['granS', pl.recGranS, 48], ['lobeS', pl.recLobeS, 64], ['flowS', pl.recFlowS, 80], ['granL', pl.recGranL, 96], ['lobeL', pl.recLobeL, 112],
          ['flowL', pl.recFlowL, 128], ['biteGran', pl.recBiteGran, 144], ['biteLobe', pl.recBiteLobe, 160], ['biteFlow', pl.recBiteFlow, 176]]) {
          if (rbg[k]) { pass.setPipeline(p); pass.setBindGroup(0, rbg[k]); pass.drawIndirect(quads, at); }
        }
      }
      if (detail && bg.calcify) {
        pass.setPipeline(pl.calcify); pass.setBindGroup(0, bg.calcify);
        if (quads && v[22] < 0) pass.drawIndirect(quads, 192);
        else draw();
      }
      if (this._flagOn && detail && v[7] >= 7 && bg.flagellum) {
        pass.setPipeline(pl.flagellum); pass.setBindGroup(0, bg.flagellum); pass.drawIndirect(this.b.flagArgs, 0);
      }
      if (this._evOn && detail && v[7] >= 5.5 && bg.eventFx) {
        pass.setPipeline(pl.eventFx); pass.setBindGroup(0, bg.eventFx); pass.draw(4, EVFX_MAX);
      }
    }
  }

  // A jelly envelope's field for view k (data: its view words), ahead of its scene pass, in which _drawScene draws the
  // rim from it (BOND_JELLY in DRAW_WGSL): each jelly body's cells add their kernels into a target a quarter of the
  // view's size each way, stamping the tiles they reach with this frame's stamp (in the view's words), and the rim is
  // drawn only over the tiles stamped and their neighbors (vsJellyTile). None with bonds hidden, cells kept as sprites
  // (detail off) or the view too far out for a hull to show (JELLY_FROM).
  _jellyField(enc, k, data) {
    const d = this.device, v = new Float32Array(data), u = new Uint32Array(data), s = this.sceneBG[k], b = this.b;
    s.jelly ??= { on: false, bg: null };
    s.jelly.on = false;
    if (!this.settings.links || u[20] !== 1 || v[6] < JELLY_FROM || !this.pJellyField || !this.pJellyFluid || !this.main.jelly) return;
    // (an eighth from close up, where a kernel spans hundreds of pixels and the field is smooth over many texels; vsJellyTile
    // works the size out the same way)
    const step = v[6] >= 400 ? 8 : 4, w = Math.ceil(v[4] / step), h = Math.ceil(v[5] / step);
    let j = this.jelly[k];
    const viewBuf = [b.view, b.viewL, b.viewS][k];
    if (!j || j.w !== w || j.h !== h) {
      j?.tex.destroy(); j?.fx.destroy(); j?.mat?.destroy(); j?.tiles.destroy();
      const tex = d.createTexture({ size: [w, h], format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING, label: 'jelly' });
      const view = tex.createView();
      // (a burst's fluid and flash: JFOut's second target, the rim's jellyFx)
      const fx = d.createTexture({ size: [w, h], format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING, label: 'jellyFx' });
      const fxView = fx.createView();
      // (organism-anchored Lagrangian displacement & positive kernel weight: JFOut's third target, jellyMat)
      const mat = d.createTexture({ size: [w, h], format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING, label: 'jellyMat' });
      const matView = mat.createView();
      // (JELLY_TILE in DRAW_WGSL)
      const cols = Math.ceil(w / 8), rows = Math.ceil(h / 8);
      const tiles = d.createBuffer({ size: cols * rows * 4, usage: U.STORAGE, label: 'jellyTiles' });
      j = this.jelly[k] = { w, h, tex, view, fx, fxView, mat, matView, cols, rows, tiles, rim: d.createBindGroup({ layout: this.main.jelly.getBindGroupLayout(0), entries: [
        { binding: 0, resource: { buffer: viewBuf } }, { binding: 29, resource: view }, { binding: 30, resource: this.sampler }, { binding: 32, resource: { buffer: tiles } },
        { binding: 33, resource: fxView }, { binding: 35, resource: this.noise.view }, { binding: 36, resource: this.noise.sampler }, { binding: 37, resource: matView }] }) };
    }
    if (s.jelly.j !== j) {
      s.jelly.j = j;
      // (9: the records, where a torn jelly's remnant is drawn, jellyAnchor)
      const entries = [[0, viewBuf], [1, b.parts], [2, b.genomes], [3, b.intent], [4, b.livingList], [5, b.focus], [6, b.bondsIn], [9, b.sway], [11, b.thermal],
        [12, this.cull[k].segs], [31, j.tiles]].map(([binding, buffer]) => ({ binding, resource: { buffer } }));
      s.jelly.bg = d.createBindGroup({ layout: this.pJellyField.getBindGroupLayout(0), entries });
      s.jelly.bgFx = d.createBindGroup({ layout: this.pJellyFluid.getBindGroupLayout(0), entries });
    }
    // (a stamp of this frame's, never 0, which a new tile holds; View's jellyStamp and jellyCols)
    this._jellyStamp = (this._jellyStamp % 0xfffffffe) + 1;
    d.queue.writeBuffer(viewBuf, 73 * 4, new Uint32Array([this._jellyStamp, j.cols]));
    const pass = enc.beginRenderPass({ colorAttachments: [{ view: j.view, loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' },
      { view: j.fxView, loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' },
      { view: j.matView, loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' }] });
    const all = () => { if (u[21] === 1) pass.drawIndirect(this.cull[k].args, 16); else pass.drawIndirect(b.frameCtr, 16); };
    pass.setPipeline(this.pJellyField); pass.setBindGroup(0, s.jelly.bg);
    all();
    // (and the needle pressed in, a hole about its point: one more instance, NEEDLE_II in DRAW_WGSL)
    if (this.hand[30] !== 0 || this.hand[31] !== 0) pass.draw(4, 1, 0, 0x7fffffff);
    // (a burst's fluid: each torn cell's, the same cells again, JELLY_FX)
    pass.setPipeline(this.pJellyFluid); pass.setBindGroup(0, s.jelly.bgFx);
    all();
    pass.end();
    s.jelly.on = true;
  }

  // The micro-suspension's specks for the main view (MICRO_WGSL): for each phase and resolved octave
  // of pondMicro, the block of lattice slots whose objects can land in view.
  _drawSpecks(enc, cam, W, H) {
    const d = this.device;
    const [gw, gh] = this.grid;
    const ppu = cam.ppu, t = this.simTime;
    let vmax = 0;
    for (let k = 0; k < 4; k++) vmax += Math.abs(this.waves[k * 4 + 3]);
    const hw = W / (2 * ppu), hh = H / (2 * ppu);
    const iv = new Int32Array(this.microData), fv = new Float32Array(this.microData), uv = new Uint32Array(this.microData);
    let n = 0, total = 0;
    for (let phase = 0; phase < 2; phase++) {
      const clock = t / 4 + phase * 0.5;
      const age = clock - Math.floor(clock);
      const weight = 1 - Math.abs(2 * age - 1);
      if (weight <= 0.001) continue;
      const tau = age * 4;
      for (let oct = 0; oct < 3; oct++) {
        const spacing = [0.055, 0.035, 0.008][oct], depth = oct === 0 ? 0.72 : 1;
        if (spacing * 1.55 * 0.075 * ppu <= 0.6) continue;
        const wx = gw * depth, wy = gh * depth;
        const th = 0.618033989 + oct * 2.39996323, ax = Math.cos(th), ay = Math.sin(th);
        const r0 = [Math.round(ax * wx / spacing), Math.round(ay * wy / spacing)];
        const r1 = [Math.round((-ay + ax * 0.37) * wx / spacing), Math.round((ax + ay * 0.37) * wy / spacing)];
        // the looked-up point: the view shifted to this plane's depth, give or take the drift
        const pad = tau * vmax * depth;
        const cx = cam.x * depth, cy = cam.y * depth;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
          const ux = (cx + sx * (hw + pad)) / wx, uy = (cy + sy * (hh + pad)) / wy;
          const px = r0[0] * ux + r0[1] * uy + oct * 17.3, py = r1[0] * ux + r1[1] * uy + oct * 9.7;
          x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
        }
        // the warp moves a slot up to 0.65, an object sits up to one slot from its corner, and reaches half a slot
        const m = 0.65 + 1.6;
        const sx0 = Math.floor(x0 - m), sy0 = Math.floor(y0 - m);
        const cols = Math.ceil(x1 + m) - sx0 + 1, rows = Math.ceil(y1 + m) - sy0 + 1;
        iv.set([sx0, sy0, cols, rows], n * 4);
        fv.set([weight, tau, Math.floor(clock) + phase * 131, oct], 24 + n * 4);
        uv[48 + n] = total;
        total += cols * rows;
        n++;
      }
    }
    uv[56] = total; uv[57] = n; fv[58] = ppu; uv[59] = MICRO_SPECKS;
    fv[60] = W; fv[61] = H; fv[62] = cam.x; fv[63] = cam.y;
    d.queue.writeBuffer(this.b.microU, 0, this.microData);
    d.queue.writeBuffer(this.b.microArgs, 0, new Uint32Array([4, 0, 0, 0]));
    if (total > 0) {
      const wg = Math.ceil(total / 64);
      const pass = enc.beginComputePass();
      pass.setPipeline(this.cpMicro);
      pass.setBindGroup(0, this.cpMicroBG);
      pass.dispatchWorkgroups(Math.min(wg, 65535), Math.ceil(wg / 65535));
      pass.end();
    }
    const pass = enc.beginRenderPass({ colorAttachments: [{ view: this.microView, loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' }] });
    if (total > 0) {
      pass.setPipeline(this.pSpeck);
      pass.setBindGroup(0, this.speckBG);
      pass.drawIndirect(this.b.microArgs, 0);
    }
    pass.end();
  }

  // Whether view k (main, loupe, specimen), centered on (cx, cy) and reaching hw, hh world units either
  // way, sees little enough of the world to draw only the grid rows it covers; if so, its uniforms for
  // cullRows. Two cells of margin: a cell drifts less than half of one in a step, and its outline
  // reaches about one beyond its center.
  _cullView(k, cx, cy, hw, hh) {
    const [gw, gh] = this.grid, m = 2;
    const nx = Math.min(gw, Math.ceil(2 * hw) + 2 * m + 1), ny = Math.min(gh, Math.ceil(2 * hh) + 2 * m + 1);
    const fx = Math.floor(cx - hw) - m, fy = Math.floor(cy - hh) - m;
    const segs = ny * (nx < gw && ((fx % gw) + gw) % gw + nx > gw ? 2 : 1);
    const on = this.sorted && nx * ny < 0.5 * gw * gh && segs < CULL_SEGS;
    if (on) this.device.queue.writeBuffer(this.cull[k].u, 0, new Uint32Array([((fx % gw) + gw) % gw, ((fy % gh) + gh) % gh, nx, ny, gw, gh, 0, 0]));
    return on;
  }

  // The cameras the murk's layers are drawn from (Post.murk, murkB). They lie deeper than the cells and pan at their
  // MUD_DEPTH of the cells' speed, but a zoom moves nothing in a microscope: the part of the view's move since the last
  // frame that a zoom about a point on the screen explains (the point a wheel or pinch holds still, s pixels from the
  // center, moves the camera s (1/ppu0 - 1/ppu1)) moves them with the world, and only the rest pans them. Kept as
  // offsets from the camera, modulo the world (a layer tiles it at its MUD_DEPTH).
  _murkCam(cam, W, H) {
    const [gw, gh] = this.grid, m = this._murk;
    const wrap = (x, n) => x - n * Math.floor(x / n), near = (x, n) => x - n * Math.round(x / n);
    if (!m || m.gen !== this.worldGeneration) this._murk = { o: MUD_DEPTH.map(() => [0, 0]), x: cam.x, y: cam.y, ppu: cam.ppu, gen: this.worldGeneration };
    else {
      const dx = near(cam.x - m.x, gw), dy = near(cam.y - m.y, gh), dz = 1 / m.ppu - 1 / cam.ppu;
      if (Math.abs(dz) > 1e-9) {
        const zx = Math.min(W / 2, Math.max(-W / 2, dx / dz)) * dz, zy = Math.min(H / 2, Math.max(-H / 2, dy / dz)) * dz;
        MUD_DEPTH.forEach((D, i) => { const o = m.o[i]; o[0] = wrap(o[0] + zx * (1 / D - 1), gw); o[1] = wrap(o[1] + zy * (1 / D - 1), gh); });
      }
      Object.assign(m, { x: cam.x, y: cam.y, ppu: cam.ppu });
    }
    return this._murk.o.flatMap(([ox, oy]) => [wrap(cam.x + ox, gw), wrap(cam.y + oy, gh)]).concat([0, 0]);
  }
  // The cells' own motion (their shapes' flow, their insides, cilia, flagella, bonds' streaming: view.anim, FlagU.anim)
  // runs on a clock of its own that keeps the world's pace: still while it is paused, slower below 1x, faster above,
  // up to ANIM_RATE_MAX (beyond, a beat would only blur). rate: the world's speed (the page's; 0 paused); eased over
  // a tenth of a second so a change of speed bends the beat rather than jerking it. Wraps as real time does.
  _animTick(realT, rate) {
    const dt = this._animAt == null ? 0 : Math.min(0.1, Math.max(0, realT - this._animAt));
    this._animAt = realT;
    const want = Math.min(ANIM_RATE_MAX, Math.max(0, rate));
    this._animRate = this._animRate == null ? want : want + (this._animRate - want) * Math.exp(-dt / 0.1);
    if (this._animRate < 1e-3 && want === 0) this._animRate = 0;
    this.animTime = ((this.animTime ?? 0) + dt * this._animRate) % REAL_WRAP;
  }
  _render(enc, { target, cam, time: realT, dpr, selId, loupe, specimen, tsBegin, tsEnd }) {
    const d = this.device;
    this._fadeFx(realT);
    this._iceShow(enc, realT);
    // real time as the GPU holds it: modulo REAL_WRAP, as an f32 of days of seconds steps by 1/32 s or more
    const time = realT % REAL_WRAP;
    const [W, H] = this.size;
    // the views that see little of the world draw only the rows they cover (CULL_WGSL)
    // (plainDraw: none of the main view's shortcuts, culling, listing or splatting, for tools/popzoom.mjs --bisect)
    const plain = !!this.plainDraw;
    const culled = [!plain && this._cullView(0, cam.x, cam.y, W / (2 * cam.ppu), H / (2 * cam.ppu)),
      !!loupe && this._cullView(1, loupe.cx, loupe.cy, (LOUPE_FIELD * loupe.r) / loupe.ppu, (LOUPE_FIELD * loupe.r) / loupe.ppu),
      !!(specimen && specimen.target && !specimen.studio) && this._cullView(2, specimen.cx, specimen.cy, specimen.w / (2 * specimen.ppu), specimen.h / (2 * specimen.ppu))];
    if (culled.some(Boolean)) {
      const pass = enc.beginComputePass({ timestampWrites: tsBegin() });
      pass.setPipeline(this.cpCull);
      for (let k = 0; k < 3; k++) if (culled[k]) { pass.setBindGroup(0, this.cull[k].bg); pass.dispatchWorkgroups(1); }
      pass.end();
    }
    this._sea(enc);
    this._shapes(enc);
    // the main view, the loupe and the live close-up may skip resolving cells (settings.lod); a portrait (a card's,
    // a mini-card's) always resolves
    const lod = this.settings.lod, loupeLod = !!loupe && lod, specLod = !!specimen && (lod || !specimen.live);
    // seeing most of the world with particles a pixel or so across, it splats those (splatMain), where
    // there are enough of them to pay for the buffer it clears and adds in (a quarter as many as pixels)
    const ps = Math.max(1.1 * dpr, 0.085 * cam.ppu);
    // (culled or not: once fewer than half the world's grid rows were in view, culling turned splatting off and the
    // sprites were drawn as points from then on, which they light a little differently, a jump in the view's brightness
    // as a zoom passed that point, a few percent on Short trails, 4% on Exposure; a culled view splats its rows)
    const splat = !plain && this.settings.nodes && ps <= SPLAT_PX && this.count >= W * H / 4 ? SPLAT_PX : 0;
    // otherwise each sprite in view is sized once and those drawn small take a slim pipeline (listMain); not until the
    // full and bare point pipelines have landed (_compileLate): the lean one drawing in their place would draw the
    // full one's count of a list it does not read, and none of the cells resolved past interiorLOD
    // (the pipelines split off by size and build only make drawing cheaper: until the last of them lands, the one that
    // leaves nothing out draws their cells too, pointPrep under View's few)
    const rbg = this.recBG, recAll = !!rbg && !!this.prepBareBG && Object.values(rbg).every(Boolean);
    const listed = !plain && !splat && this.settings.nodes && !!rbg?.big && !!rbg.tiny;
    // The stone cache: lit at once when the view or a setting leaves it stale; lit again where it is every so often
    // while the world runs, over three frames (the top bands, the rest and the edges, then the light), which the view
    // reads only once lit: at once, an M1 spent about 1.8 ms more on that frame twice a second (now 1.2, then less).
    // Decided before the view is written: a grain worn away is drawn crumbling only once the cache it is read from
    // lets it go (crumbleAt), from when it was drawn (the first part) and lit.
    const stale = this._stoneStale(cam, W, H, selId, realT);
    if (stale === 2) this._stonePart = 0;
    else if (stale === 1 && !this._stonePart) this._stonePart = 1;
    const stonePart = stale === 2 ? 0 : this._stonePart || -1;
    const lit = (this._stoneLit ??= []);
    if (lit.length && lit[0].drawn > this.simTime) lit.length = 0; // (a new world's clock)
    if (stonePart === 0 || stonePart === 1) this._stoneDrawnAt = this.simTime;
    if (stonePart === 0 || stonePart === 3) { lit.unshift({ drawn: this._stoneDrawnAt, lit: this.simTime }); lit.length = Math.min(lit.length, 8); }
    const crumble = lit.flatMap((c) => [this.simTime - c.drawn, this.simTime - c.lit]);
    this._writeView(this.b.view, this.viewData, cam, W, H, dpr, time, selId, lod, culled[0], listed ? -1 : splat, true, false, crumble, this.settings.trails, !recAll);
    if (splat) {
      d.queue.writeBuffer(this.b.quads, 0, new Uint32Array([4, 0, 0, 0, 4, 0, 0, 0]));
      this._clear(enc, this.b.splat, 0, W * H * 20);
      const pass = enc.beginComputePass({ timestampWrites: tsBegin() });
      pass.setPipeline(this.cpSplat); pass.setBindGroup(0, this.splatBG);
      if (culled[0]) pass.dispatchWorkgroupsIndirect(this.cull[0].args, 48); else pass.dispatchWorkgroups(Math.ceil(this.count / 256));
      pass.end();
    }
    // The simulation's existing indirect args contain the living instance count. Only rendering
    // changes the vertex count; keep all ecology WGSL and buffers' contents untouched.
    if ((lod && new Float32Array(this.viewData)[7] > 6) || loupeLod || specLod) {
      enc.copyBufferToBuffer(this.b.frameCtr, 20, this.b.bridgeDraw, 4, 4);
    }

    const pd = this.postData;
    pd[0] = W; pd[1] = H; pd[2] = this._bloom();
    // (the suspension in the loupe and the live close-up, as the main view shows it: micro, below)
    pd[3] = this.settings.specks && this.fx.specks ? 1 : 0;
    pd[4] = time; pd[5] = this.season; pd[6] = this.settings.tide; pd[7] = cam.ppu;
    pd[8] = cam.x; pd[9] = cam.y; pd[10] = this.grid[0]; pd[11] = this.grid[1];
    const clk = this._clock();
    pd[12] = clk.t; pd[13] = this.ambient; pd[14] = this.settings.optics * this.fxFade.look;
    // (the heat haze left out by the tuner: boiling water still roils)
    pd[15] = this.K.heat ? (this.settings.heat === 1 && !this.fx.haze ? 0 : this.settings.heat) : -1;
    pd.set(this.tide, 16);
    pd.set(clk.tidePh, 32);
    pd.set(this.waves, 36);
    // the heat map's span: from a little below the background to framboid-hot
    const tbg = this.tbg;
    pd[52] = tbg; pd[53] = tbg - 2; pd[54] = tbg + 10;
    pd[55] = this.settings.bands;
    // (pd[57], pd[59] and pd[61] unused: no pass draws from the rain, the drying or the frost's share themselves)
    pd[56] = this.K.pond ? this.level : 1; pd[58] = this.sky;
    pd[60] = this.turb; pd[62] = this.freezing; pd[63] = this.K.pond ? this.mudRain : 0;
    pd.set(this.duck, 64);
    pd.set(clk.drops, 72);
    pd[88] = this.K.pond ? this.parch : 0;
    this._seaPost(pd);
    pd.set(this.hand.subarray(0, 4), POST_LAMP);
    pd.set(this.lens, POST_LAMP + 4);
    pd.set(this.tool, POST_LAMP + 8);
    pd.set(this._murkCam(cam, W, H), POST_MURK);
    pd.set(clk.edgePh, POST_EDGE);
    pd.set(this.focusAt, POST_FOCUS);
    pd.set(this.look, POST_LOOK);
    const dsp = this.display;
    pd[POST_DISPLAY] = dsp.peak; pd[POST_DISPLAY + 1] = dsp.p3 ? dsp.wide : 0; pd[POST_DISPLAY + 2] = dsp.p3 ? 1 : 0;
    // (a card's portrait, the close-up not live, reads its own copy: the look whole, the suspension shown, in SDR's
    // sRGB whatever the display, as a PNG holds it; the live close-up the main view's)
    if (specimen && specimen.target && !specimen.live) d.queue.writeBuffer(this.b.postPlain, 0, Float32Array.from(pd).fill(1, 3, 4).fill(0, POST_DISPLAY, POST_DISPLAY + 4));
    if (this.fxFade.look < 1) pd.set(this.look.map((v) => v * this.fxFade.look), POST_LOOK);
    d.queue.writeBuffer(this.b.post, 0, pd);
    if (specimen && specimen.target && specimen.live) d.queue.writeBuffer(this.b.postPlain, 0, pd);
    // the water's bend on a coarse grid of the main view, for the page's overlays (read back after the submit)
    this._shiftPending = null;
    if (this._seaOn && pd[94] > 0 && this.cpShiftBG) {
      const slot = this.shiftRead.find((x) => !x.busy);
      if (slot) {
        const pass = enc.beginComputePass({ label: 'seaShift' });
        pass.setPipeline(this.cpShift); pass.setBindGroup(0, this.cpShiftBG);
        pass.dispatchWorkgroups(Math.ceil(SHIFT_W / 8), Math.ceil(SHIFT_H / 8));
        pass.end();
        enc.copyBufferToBuffer(this.b.shiftMap, 0, slot.buf, 0, SHIFT_W * SHIFT_H * 8);
        this._shiftPending = { slot, cam: { x: cam.x, y: cam.y, ppu: cam.ppu, w: W, h: H }, at: performance.now(), gen: this.worldGeneration };
      }
    } else if (!(pd[94] > 0)) this.seaShifts.length = 0;
    // The composite's smooth fields (fsField: the water's surface, its heat and haze, the scene's light), drawn this
    // early for the trails' carry (fsReprojFilm), which reads their bend this frame against the last frame's (fieldWas,
    // field A as it was, copied out before it is drawn over; with trails only)
    this._fieldWasOK = false;
    if (this._fieldDrawn && this.settings.trails > 0) {
      enc.copyTextureToTexture({ texture: this.fieldTex[0] }, { texture: this.fieldWas }, [this.fieldWas.width, this.fieldWas.height]);
      this._fieldWasOK = true;
    }
    if (this._seaField) {
      const cp = enc.beginComputePass();
      cp.setPipeline(this.cpSeaField); cp.setBindGroup(0, this.seaFieldBG);
      cp.dispatchWorkgroups(Math.ceil(this.seaFieldTex[0].width / 8), Math.ceil(this.seaFieldTex[0].height / 8)); cp.end();
    }
    {
      const pass = enc.beginRenderPass({ colorAttachments: this.fieldViews.map((view) => ({ view, loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' })), timestampWrites: tsBegin() });
      pass.setPipeline(this.pField); pass.setBindGroup(0, this.fieldBG); pass.draw(3); pass.end();
      this._fieldDrawn = true;
    }

    // Cells fuse with their incoming bond partners, and flatten against the cells they press on, only
    // once outlines resolve (vsPoint: detailLOD(pointSize) > 0), so gather both only then, and only
    // for cells in view.
    const mainDetail = lod && new Float32Array(this.viewData)[7] > 2.8;
    if (mainDetail || loupeLod || specLod) {
      // the grid cells each view covers, with a cell of margin so partners just outside still fuse
      const [gw, gh] = this.grid;
      const u = new Int32Array(20);
      const rect = (v, cx, cy, hw, hh) => {
        const x0 = Math.floor(cx - hw) - 1, y0 = Math.floor(cy - hh) - 1;
        u[v * 4] = x0; u[v * 4 + 1] = y0;
        u[8 + v * 4] = Math.min(gw, Math.floor(cx + hw) + 2 - x0); u[8 + v * 4 + 1] = Math.min(gh, Math.floor(cy + hh) + 2 - y0);
      };
      // the loupe lies inside the main view; alone (main view too distant for detail) it is the view
      if (mainDetail) rect(0, cam.x, cam.y, W / (2 * cam.ppu), H / (2 * cam.ppu));
      else if (loupeLod) rect(0, loupe.cx, loupe.cy, LOUPE_FIELD * loupe.r / loupe.ppu, LOUPE_FIELD * loupe.r / loupe.ppu);
      if (specLod) rect(1, specimen.cx, specimen.cy, specimen.w / (2 * specimen.ppu), specimen.h / (2 * specimen.ppu));
      // (u[19]: the moment drawn, behind the last step's end when drawn in between: the records' sim-time clocks, a lunge's or a
      // meal's, run on with the drawing, not by whole steps, so at 0.25x a lunge glides rather than jumping every fourth frame)
      u[16] = gw; u[17] = gh; new Float32Array(u.buffer)[18] = time; new Float32Array(u.buffer)[19] = (this.simTime + (this._shownLag ?? 0)) % 4096;
      // a share of the grid cells search for contacts each frame, in turn (fx.contactsEvery: half, or a quarter;
      // contactGather), while the previous frame's touchCarry covered this view's grid dimensions (padded by 2 cells per
      // axis so smooth panning and zoom-out stay covered without forcing a full search: newly-entered grid cells have
      // keptSlot == NONE and search automatically); the rest take back theirs, carried through the steps between (u[11]
      // the time the last gathering's records hold), stepped or not
      const wgX = Math.max(u[8], u[12]), wgY = Math.max(u[9], u[13]), wgZ = specLod ? 2 : 1;
      const covered = this._gatherGen === this.worldGeneration && this._carry
        && this._carry[0] >= wgX && this._carry[1] >= wgY && this._carry[2] >= wgZ;
      this._gatherN = ((this._gatherN ?? 0) + 1) % 4;
      u[2] = this._gatherN;
      u[3] = covered ? this.fx.contactsEvery : 0;
      u[11] = this._gatherT ?? 0;
      this._gatherGen = this.worldGeneration; this._gatherT = u[18];
      // (count[0].z: the rate the cells' own motion runs at, which contactGather's shape springs keep)
      new Float32Array(u.buffer)[10] = this._animRate ?? 1;
      this._carry = [Math.min(gw, wgX + 2), Math.min(gh, wgY + 2), wgZ];
      d.queue.writeBuffer(this.b.inbondU, 0, u);
      const maxPs = Math.max(mainDetail ? ps : 0, loupeLod ? new Float32Array(this.viewDataL)[7] : 0, specLod ? new Float32Array(this.viewDataS)[7] : 0);
      // Keep an observational view watch rect for procedural interaction FX when zoomed into detail
      if (mainDetail && ps >= 5.5) {
        const hw = W / (2 * cam.ppu) + 1.5, hh = H / (2 * cam.ppu) + 1.5;
        this._fxWatch.set([cam.x - hw, cam.y - hh, Math.min(gw, 2 * hw), Math.min(gh, 2 * hh)]);
      } else this._fxWatch.fill(0);
      if (maxPs >= 7 && this.flagStepBG && this._flagGen !== this.worldGeneration) {
        this._flagGen = this.worldGeneration;
        enc.clearBuffer(this.b.flagella);
      }
      const pass = enc.beginComputePass({ timestampWrites: tsBegin() });
      for (let k = 0; k < 3; k++) {
        pass.setPipeline(this.cpInbond[k]);
        pass.setBindGroup(0, this.inbondBG[k]);
        pass.dispatchWorkgroups(Math.max(u[8], u[12]), Math.max(u[9], u[13]), specLod ? 2 : 1);
      }
      // Sync in-view biological events into the active FX pool & inject synchronized Sway recoil/lunge/mealCol
      if (maxPs >= 5.5 && this.eventSyncBG) {
        const ef = new Float32Array(this.eventData), eu = new Uint32Array(this.eventData);
        const evReset = this._evGen !== this.worldGeneration ? 1 : 0;
        this._evGen = this.worldGeneration;
        ef[0] = gw; ef[1] = gh; ef[2] = (this.simTime + (this._shownLag ?? 0)) % 4096; ef[3] = time;
        eu[4] = this._noteAt() >>> 2; eu[5] = evReset; eu[6] = 0; eu[7] = 0;
        d.queue.writeBuffer(this.b.eventU, 0, this.eventData);
        pass.setPipeline(this.cpEventSync);
        pass.setBindGroup(0, this.eventSyncBG);
        pass.dispatchWorkgroups(1);
        this._evOn = true;
      } else this._evOn = false;
      // Step physics flagella for resolved swimmers in view (only when zoomed close enough for flagella to show)
      if (maxPs >= 7 && this.flagStepBG) {
        const clk = this._clock();
        const fi = new Int32Array(this.flagData), ff = new Float32Array(this.flagData);
        fi.set(u, 0);
        ff.set(this.waves, 20);
        ff.set(clk.wavePh, 36);
        ff[40] = this.turb; ff[41] = this.K.flow; ff[42] = clk.t; ff[43] = maxPs; ff[44] = this.animTime ?? time;
        d.queue.writeBuffer(this.b.flagU, 0, this.flagData);
        d.queue.writeBuffer(this.b.flagArgs, 0, new Uint32Array([26, 0, 0, 0]));
        pass.setPipeline(this.cpFlagella);
        pass.setBindGroup(0, this.flagStepBG);
        pass.dispatchWorkgroups(Math.max(u[8], u[12]), Math.max(u[9], u[13]), specLod ? 2 : 1);
        this._flagOn = true;
      } else this._flagOn = false;
      pass.end();
    } else { this._gatherGen = this._carry = null; this._flagOn = false; this._evOn = false; this._fxWatch.fill(0); }
    if (listed) {
      d.queue.writeBuffer(this.b.quads, 0, new Uint32Array([
        4, 0, 0, 0, 4, 0, 0, 0, 4, 0, 0, 0, 4, 0, 0, 0,
        4, 0, 0, 0, 4, 0, 0, 0, 4, 0, 0, 0, 4, 0, 0, 0,
        4, 0, 0, 0, 4, 0, 0, 0, 4, 0, 0, 0, 4, 0, 0, 0,
        4, 0, 0, 0, 0, 0, 0, 0,
      ]));
      d.queue.writeBuffer(this.b.smallArgs, 0, new Uint32Array([4, 0, 0, 0]));
      const pass = enc.beginComputePass({ timestampWrites: tsBegin() });
      pass.setPipeline(this.cpList); pass.setBindGroup(0, this.listBG);
      if (culled[0]) pass.dispatchWorkgroupsIndirect(this.cull[0].args, 48); else pass.dispatchWorkgroups(Math.ceil(this.count / 256));
      pass.setPipeline(this.cpPointPrepArgs); pass.setBindGroup(0, this.prepArgsBG);
      pass.dispatchWorkgroups(1);
      pass.setPipeline(this.cpPointPrep); pass.setBindGroup(0, this.prepFullBG);
      pass.dispatchWorkgroupsIndirect(this.b.prepArgs, 0);
      // (it lists none until its bare form has landed: View's few)
      if (this.prepBareBG) {
        pass.setPipeline(this.cpPointPrepBare); pass.setBindGroup(0, this.prepBareBG);
        pass.dispatchWorkgroupsIndirect(this.b.prepArgs, 16);
      }
      pass.end();
    }
    this._jellyField(enc, 0, this.viewData);
    {
      const clear = this.clearAccum || this.settings.trails <= 0 || !this.lastCam;
      this.clearAccum = false;
      // after a resize the trails come from the image kept from before it (resize), once
      const carry = this.carry;
      if (carry) { this.carry = null; this.carryDone = carry.tex; }
      const srcI = this.accIdx, dstI = 1 - this.accIdx;
      this.accIdx = dstI;
      const pass = enc.beginRenderPass({
        colorAttachments: [{ view: this.accumViews[dstI], loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' },
          { view: this.liveView, loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' }],
        timestampWrites: tsBegin(),
      });
      let gain = 1; // the light a new frame adds; a cleared image starts from one frame
      if (!clear) {
        const lc = this.lastCam;
        const dx = cam.x - lc.x, dy = cam.y - lc.y;
        const gx = this.grid[0], gy = this.grid[1];
        const wx = dx - gx * Math.round(dx / gx), wy = dy - gy * Math.round(dy / gy);
        // in the last frame's texture coordinates (its size differs after a resize)
        const sx = (lc.ppu * W) / (cam.ppu * lc.w), sy = (lc.ppu * H) / (cam.ppu * lc.h);
        // trails is the fraction kept per 60 Hz frame; raised to the frames elapsed, the fade lasts the
        // same time at any frame rate (and across the gaps between held frames). Each new frame adds
        // (1 - keep) / (1 - trails) of its light, so the image's brightness stays the same however
        // unevenly frames arrive (a busy GPU's 17, 25, 33 ms gaps made it pulse). A repeated draw at
        // the same moment counts as a 60 Hz frame.
        const t = this.settings.trails;
        let keep = Math.pow(t, 60 * (realT > lc.t ? Math.min(0.5, realT - lc.t) : 1 / 60));
        // A moving camera resamples the last image between pixels: raw linear filtering spreads inflated coverage
        // (accum.a > 1) and sharp sub-pixel dots before concave tonemapping and gamma, brightening the view far out;
        // whole-pixel snapping (2026-12-06) instead caused a periodic whole-world flicker on slow pan and banding on
        // slow zoom. For unresolved sprites under a moving camera, reprojTap normalizes each tap's coverage before
        // bilinear filtering (norm: eased out from 5 to 6 px where resolved fills already weight by 1 - trails) and
        // blends into sqrt-space filtering for the smallest sprites (sq: eased out from 0.5 to 3.5 px), keeping trails
        // smooth and visible through pan and zoom without flickering or brightening.
        const shx = (wx * lc.ppu) / lc.w, shy = (wy * lc.ppu) / lc.h;
        let norm = 0, sq = 0;
        if (!carry && ps < 6 && (sx !== 1 || sy !== 1 || wx || wy)) {
          const ease = (x) => { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); };
          norm = ease(6 - ps);
          sq = ease((3.5 - ps) / 3);
        }
        gain = (1 - keep) / (1 - t);
        if (keep > 0) {
          d.queue.writeBuffer(this.b.reprojU, 0, new Float32Array([sx, sy, shx, shy, keep, lc.ppu, lc.w, lc.h, norm, sq, 0, 0]));
          // (burnt in where the water showed them, by the change in its bend since the last frame: fsReprojFilm; after a
          // resize, with no field of the last frame's size, as before)
          const film = !carry && this._fieldWasOK;
          pass.setPipeline(film ? this.main.reprojFilm : this.main.reproj);
          pass.setBindGroup(0, carry ? carry.bg : (film ? this.reprojFilmBG : this.reprojBG)[srcI]);
          pass.draw(3);
        }
      }
      pass.setBlendConstant([gain, gain, gain, gain]);
      if (splat) { pass.setPipeline(this.main.splat); pass.setBindGroup(0, this.splatDrawBG); pass.draw(3); }
      this._drawScene(pass, this.viewData, 0);
      if (this.tubeN && this.tubeBG) { pass.setPipeline(this.main.tube); pass.setBindGroup(0, this.tubeBG); pass.draw(4, this.tubeN); }
      pass.end();
    }
    // (the stone cache, as decided above)
    if (stonePart >= 0) {
      const [cw, ch] = this.stoneSize;
      if (stonePart < 3) {
        this._writeView(this.b.viewC, this.viewDataC, this.stoneCam, cw, ch, dpr, time, selId, lod);
        this._drawStone(enc, this.stoneView, this.bgStone, stonePart);
      }
      if (stonePart === 0 || stonePart === 3) {
        this._lightStone(enc, this.stoneCacheView, this.pStoneCache, this.cacheBG);
        // the dry floor's look, in a low water, when the cache's view, the level or the drought have moved on (the post
        // uniforms it reads are this frame's, written above)
        const c = this.stoneCam, key = [c.x, c.y, c.ppu, cw, ch, Math.round(this.level / 0.002), Math.round(this.parch / 0.02), this.worldGeneration].join();
        if (this.mudBG && this.K.pond && this.level < 1 && key !== this._mudKey) { this._mudKey = key; this._lightStone(enc, this.mudCacheView, this.pMudCache, this.mudBG); }
      }
      this._stonePart = stonePart === 0 || stonePart === 3 ? 0 : stonePart + 1;
    }
    this.lastCam = { x: cam.x, y: cam.y, ppu: cam.ppu, w: W, h: H, t: realT };
    const cur = this.accIdx;
    {
      // the cache's texture coordinates for the view's: uv * xy + zw
      const c = this.stoneCam, [cw, ch] = this.stoneSize, [dx, dy] = this._fromStone(cam);
      const sx = (W * c.ppu) / (cam.ppu * cw), sy = (H * c.ppu) / (cam.ppu * ch);
      d.queue.writeBuffer(this.b.stoneXf, 0, new Float32Array([sx, sy, 0.5 - 0.5 * sx + (dx * c.ppu) / cw, 0.5 - 0.5 * sy + (dy * c.ppu) / ch]));
      // each pixel's place in the pile only where the composite reads it (lensScene, past its start): a target
      // the size of the view written and stored for nothing cost an M1 most of this pass
      const pile = cam.ppu > 0.9 * Math.max(80, 2 * Math.max(W / this.grid[0], H / this.grid[1]));
      const pass = enc.beginRenderPass({ colorAttachments: (pile ? [this.sceneView, this.orderView] : [this.sceneView]).map((view) => ({ view, loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' })) });
      pass.setPipeline(pile ? this.pStoneLit : this.pStoneLitScene); pass.setBindGroup(0, (pile ? this.litBG : this.litSceneBG)[cur]); pass.draw(3); pass.end();
    }

    // The loupe and the close-up draw the world as the main view does (_drawScene, overCells), at their own scale.
    // Cells' insides follow the tuner in every live view: the loupe magnifies the main view and the close-up shows
    // the same world beside it, so where the tuner left them out of the main view (fx.interiors) they are left out of
    // these too; a card's portrait (the close-up not live) keeps them.
    const bare = !this.fx.interiors;
    if (bare) this.want('lean cells');
    // a view's scene pass: its cells' light and the living alone, at full weight (the main view's trails weight theirs)
    const scenePass = (views) => {
      const pass = enc.beginRenderPass({ colorAttachments: views.map((view) => ({ view, loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' })) });
      pass.setBlendConstant([1, 1, 1, 1]);
      return pass;
    };
    // (the loupe and the close-up once their pipelines have landed: _compileLate)
    if (loupe && !(this.pLoupe && this.sceneBG[1].point && this.sceneBG[1].bridge)) loupe = null;
    if (loupe) {
      // the lens is barrel-distorted: its rim shows LOUPE_FIELD times its radius, so render that much
      const span = loupe.r * 2 * LOUPE_FIELD;
      const L = Math.max(64, Math.min(1024, Math.ceil(span / 32) * 32));
      this._ensureLoupeTex(L);
      const lppu = loupe.ppu * (L / span);
      this._writeView(this.b.viewL, this.viewDataL, { x: loupe.cx, y: loupe.cy, ppu: lppu }, L, L, dpr * (L / span), time, selId, lod, culled[1], 0, true, bare);
      d.queue.writeBuffer(this.b.loupeU, 0, new Float32Array([loupe.x, loupe.y, loupe.r, 1, W, H, loupe.ppu, 0]));
      this._jellyField(enc, 1, this.viewDataL);
      const pass = scenePass(this.loupeView);
      this._drawScene(pass, this.viewDataL, 1);
      pass.end();
      this._drawStone(enc, this.loupeStoneView, this.bgStoneL);
      this._lightStone(enc, this.loupeSceneView, this.pStoneLitM, this.loupeLitBG);
      // (its own bloom, from its own scene, as the main view's)
      this._drawBloom(enc, this.loupeBloom);
    }

    if (specimen && specimen.target && this.closeupReady(specimen.studio)) {
      this._ensureSpecTex(specimen.w, specimen.h);
      // (live, in the world's light as the main view; a card's portrait unlit)
      const live = !!specimen.live;
      this._writeView(this.b.viewS, this.viewDataS, { x: specimen.cx, y: specimen.cy, ppu: specimen.ppu }, specimen.w, specimen.h, specimen.dpr, time, selId, specLod, culled[2], 0, live, bare && live);
      if (!specimen.studio) this._jellyField(enc, 2, this.viewDataS);
      let pass = scenePass(this.specView);
      // (the studio: its own cells alone, on no stone)
      if (specimen.studio) {
        // (its bonds under its cells, as the scene draws the world's: those up close enough to be drawn as strips)
        if (this.studioBridgeBG && new Float32Array(this.viewDataS)[7] > 6) { pass.setPipeline(this.main.bridge); pass.setBindGroup(0, this.studioBridgeBG); pass.draw(30, this.studioN); }
        pass.setPipeline(this.pStudio); pass.setBindGroup(0, this.studioBG); pass.draw(4, this.studioN);
      }
      else this._drawScene(pass, this.viewDataS, 2);
      pass.end();
      if (specimen.studio) enc.beginRenderPass({ colorAttachments: this.specStoneView.slice(0, 2).map((view) => ({ view, loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' })) }).end();
      else this._drawStone(enc, this.specStoneView, this.bgStoneS);
      this._lightStone(enc, this.specSceneView, this.pStoneLitM, this.specLitBG);
      // (its own bloom, from its own scene, as the main view's; none in a portrait)
      if (live) this._drawBloom(enc, this.specBloom);
      pass = enc.beginRenderPass({ colorAttachments: [{ view: specimen.target, loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' }] });
      pass.setPipeline(this.pPlain); pass.setBindGroup(0, this.specBG); pass.draw(3); pass.end();
    }

    this._drawBloom(enc, this.bloom);

    // (the murk shows only through the optics: none with the microscope off)
    if (pd[14] > 0) {
      const pass = enc.beginRenderPass({ colorAttachments: [{ view: this.murkView, loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' }] });
      pass.setPipeline(this.pMurk); pass.setBindGroup(0, this.murkBG); pass.draw(3); pass.end();
    }

    const micro = this.settings.specks && this.fx.specks && this.cpMicroBG && this.speckBG && (this.pComp || this.pCompLean) && cam.ppu > Math.max(80, 2 * Math.max(W / this.grid[0], H / this.grid[1]));
    if (micro) this._drawSpecks(enc, cam, W, H);
    // the eyepiece's field stop and dust, when the frame's size, the optics or the look's iris changed
    const opticsKey = [W, H, pd[14], pd[POST_LOOK + 13]].join();
    if (opticsKey !== this.opticsKey) {
      this.opticsKey = opticsKey;
      const cp = enc.beginComputePass();
      cp.setPipeline(this.cpOptics); cp.setBindGroup(0, this.opticsBG);
      cp.dispatchWorkgroups(Math.ceil(this.opticsTex.width / 8), Math.ceil(this.opticsTex.height / 8)); cp.end();
    }
    // (the composite's smooth fields: drawn ahead of the trails, which carry the history by their bend)

    // The lean composite where nothing it leaves out is there: the pool full, no duckweed, no instrument in the
    // water, no map (as fsComposite tests them: post.pond.x, post.duck.w, post.toolB.x; mapsOver's post.tideVis,
    // post.heat.w, post.heatVis and post.lens.w), and no ice (compPick asks the GPU)
    if ((this.pCompLean && !this.compLeanBG) || (this.pCompClearLean && !this.compClearLeanBG)) this._rebindLate();
    const lean = !!(micro ? this.compLeanBG : this.compClearLeanBG) && pd[56] >= 1 && !(this.duck[3] > 0) && !(this.tool[4] > 0)
      && !(pd[6] > 0.5) && !(pd[55] > 0.5) && !(pd[15] > 1.5) && !(this.lens[3] > 0);
    // (the page's full composite in its second wave: until it lands the lean one draws alone, whatever is there)
    const leanOnly = !(this.iceBG && (micro ? this.compBG : this.compClearBG));
    if (lean && !leanOnly) {
      const cp = enc.beginComputePass();
      cp.setPipeline(this.cpCompPick); cp.setBindGroup(0, this.compPickBG); cp.dispatchWorkgroups(1); cp.end();
    }
    // the ice's look, where a composite that adds it draws: the full one, or the lean one with the ice (compPick's fifth
    // draw); whatever its target held before is read only after it is drawn over whole
    if (!leanOnly) {
      // (its target made anew when fx.iceScale changes, and the composites bound to it)
      if (this._iceTarget(W, H)) {
        this.compBG = this.compClearBG = this.compLeanBG = this.compClearLeanBG = null;
        for (const q of this.compParts) q.bg = [null, null];
        this._rebindLate();
      }
      const ip = enc.beginRenderPass({ colorAttachments: [{ view: this.iceView, loadOp: 'load', storeOp: 'store' }] });
      ip.setPipeline(this.pIce); ip.setBindGroup(0, this.iceBG);
      if (lean) ip.drawIndirect(this.b.compArgs, 64); else ip.draw(3);
      ip.end();
    }
    const pass = enc.beginRenderPass({
      colorAttachments: [{ view: target, loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' }],
      timestampWrites: tsEnd,
    });
    const full = () => { pass.setPipeline(micro ? this.pComp : this.pCompClear); pass.setBindGroup(0, micro ? this.compBG : this.compClearBG); };
    const leanP = () => { pass.setPipeline(micro ? this.pCompLean : this.pCompClearLean); pass.setBindGroup(0, micro ? this.compLeanBG : this.compClearLeanBG); };
    // (the lean one with the ice or the bubbles back, or the full one until that has landed)
    const part = (q) => { const i = micro ? 0 : 1; if (q.p[i] && q.bg[i]) { pass.setPipeline(q.p[i]); pass.setBindGroup(0, q.bg[i]); } else full(); };
    if (leanOnly) { leanP(); pass.draw(3); }
    else if (lean) {
      full(); pass.drawIndirect(this.b.compArgs, 0); leanP(); pass.drawIndirect(this.b.compArgs, 16);
      part(this.compParts[0]); pass.drawIndirect(this.b.compArgs, 32); part(this.compParts[1]); pass.drawIndirect(this.b.compArgs, 48);
    }
    else { full(); pass.draw(3); }
    if (loupe && this.loupeBG) { pass.setPipeline(this.pLoupe); pass.setBindGroup(0, this.loupeBG); pass.draw(6); }
    pass.end();
  }
}

/** Where compact (compact.js) finds what it changes in the engine's buffers: a particle's words, the ledger's claims. */
export const STATE_AT = { words: P_BYTES / 4, claims: META_CLAIM };
/** readState() made smaller to keep as a file (worlds.js encodeWorld), st left as it was: { gpu, layout }. */
export const compactState = ({ cpu, gpu }) => compact({ cpu, gpu: Object.fromEntries(Object.entries(gpu).map(([k, b]) => [k, b.slice(0)])) }, STATE_AT);
