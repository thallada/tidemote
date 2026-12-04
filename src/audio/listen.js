// Event types reported by the GPU listening scan (LISTEN_WGSL in shaders.js; the order must match
// LISTEN_TYPES there) and the decoding of its records for the audio thread.
// words per record: LISTEN_REC in shaders.js (not imported: this module runs in the audio thread)
export const LISTEN_REC = 6;

const TYPES = [
  'birth', 'mutation', 'spark', 'starved', 'old', 'killed', 'eaten', 'woke',
  'jelly', 'grazed', 'scalded', 'froze', 'dried', 'calcified', 'cyst', 'alive',
];

export const LISTEN = {
  stride: 11, // floats per decoded event: type, slot, x, y, age, speed, hue, idb, role, vx, vy
  events: TYPES.length - 1, // 15 event types (0..14); 'alive' is 15
  types: TYPES,
  index: Object.fromEntries(TYPES.map((t, i) => [t, i])),
  // how many of each type per second the scan reports at most (it samples down to this);
  // rare & dramatic events (mutation, spark, jelly) are never dropped on the GPU; 'alive' is a
  // sample of the awake living cells in view
  target: [14, 1e3, 1e3, 4, 4, 6, 12, 6, 1e3, 6, 5, 5, 4, 8, 6, 60],
};

const hueOf = (col) => {
  const r = (col & 255) / 255, g = ((col >>> 8) & 255) / 255, b = ((col >>> 16) & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < 1e-6) return 0;
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return ((h / 6) % 1 + 1) % 1;
};

/**
 * Records (LISTEN_REC words each) → Float32Array, LISTEN.stride per event: type, slot, x, y (0..1
 * across the view), age (sim seconds; for 'alive', energy toward division 0..1.5), speed (0..1 of
 * vscale), hue, a per-particle byte, cell type (0 α, 1 β, 2 γ).
 * Also returns how many of each type were recorded.
 */
export function decodeRecords(u32, f32) {
  const R = LISTEN_REC, S = LISTEN.stride, N = TYPES.length;
  const n = Math.floor(u32.length / R), out = new Float32Array(n * S), recorded = new Uint32Array(N);
  for (let i = 0; i < n; i++) {
    const w = u32[i * R], uv = u32[i * R + 1], vel = u32[i * R + 4], o = i * S, t = w & 15;
    out[o] = t; out[o + 1] = (w >>> 4) & 1023;
    out[o + 2] = (uv & 0xffff) / 65535; out[o + 3] = (uv >>> 16) / 65535;
    out[o + 4] = f32[i * R + 2]; out[o + 5] = (w >>> 24) / 255;
    out[o + 6] = hueOf(u32[i * R + 3]); out[o + 7] = (w >>> 16) & 255; out[o + 8] = (w >>> 14) & 3;
    out[o + 9] = f16(vel & 0xffff); out[o + 10] = f16(vel >>> 16);
    if (t < N) recorded[t]++;
  }
  return { ev: out, recorded };
}

const f16 = (h) => { // IEEE half → number (WGSL pack2x16float)
  const s = h & 0x8000 ? -1 : 1, e = (h >>> 10) & 31, m = h & 1023;
  if (e === 0) return s * m * 2 ** -24;
  if (e === 31) return m ? NaN : s * Infinity;
  return s * (1 + m / 1024) * 2 ** (e - 15);
};

/**
 * Where each recorded particle was in the world and where it was going, 5 floats per record:
 * x, y, vx, vy (world units, per sim second) and its particle id. For marking the cells that sing.
 */
export function recordCells(u32, view) {
  // 64-bit, so particle ids (a counter that passes 2^24 in a long or large world) stay exact
  const R = LISTEN_REC, n = Math.floor(u32.length / R), out = new Float64Array(n * 5);
  for (let i = 0; i < n; i++) {
    const uv = u32[i * R + 1], vel = u32[i * R + 4], o = i * 5;
    out[o] = view.x + ((uv & 0xffff) / 65535 - 0.5) * 2 * view.hx;
    out[o + 1] = view.y + ((uv >>> 16) / 65535 - 0.5) * 2 * view.hy;
    out[o + 2] = f16(vel & 0xffff); out[o + 3] = f16(vel >>> 16); out[o + 4] = u32[i * R + 5];
  }
  return out;
}

/** Per-type keep probabilities for the next scan, from this scan's counts. */
export function keepFor(inView, wallWindow, target = LISTEN.target) {
  const N = TYPES.length, keep = new Array(N);
  for (let t = 0; t < N; t++) keep[t] = Math.min(1, (target[t] * wallWindow) / Math.max(1, inView[t] || 0));
  return keep;
}

// Listener distance in world units: the side of the view. dRef is a patch of about a dozen cells:
// sounds are as loud as dRef / d. Closeness z (timbre, reverb, single voices over the swarm)
// follows what the page shows: none from dFar, where cells blur into a haze (under ~25 px per
// unit on a 1920 px screen), full from dNear, where their shapes resolve (~120 px per unit).
export const D_REF = 1.2, D_NEAR = 12, D_FAR = 60;
// living cells' typical speed (world units per second) maps to activity 1
export const V_SCALE = 0.4;
/** Distance gain (dRef/d, capped) and closeness z (0 far .. 1 at dRef or nearer). */
export function hearing(hx, hy) {
  const d = Math.sqrt(4 * hx * hy);
  return { d, gd: Math.min(1.25, D_REF / d), z: clamp01(Math.log(D_FAR / d) / Math.log(D_FAR / D_NEAR)) };
}
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

/**
 * View-level ecological state (0..1 each) from the scan's viewStats and the page's local env:
 * dormancy, heat stress, basking in light, reef stone, jelly, ice, husks, barren/empty water,
 * silt, framboids, colonies, local light, flow, shade, and raindrops in view.
 */
export function sceneOf(data, env = null) {
  const vs = data.viewStats || {};
  const liv = Math.max(1, data.living || 0);
  const parts = Math.max(1, data.particles || liv);
  const dormant = clamp01(((vs.cysts || 0) + (vs.torpid || 0)) / liv);
  const hot = clamp01((vs.hot || 0) / liv);
  const prodShare = clamp01((vs.basking || 0) / liv);
  const localLight = env && env.light != null ? clamp01(env.light) : 0.6;
  const full = vs.full != null ? clamp01(vs.full) : 0.7;
  // basking: active photosynthetic producers thriving in bright light (dimmed by shade or low light)
  const basking = clamp01(prodShare * (0.35 + 0.65 * full) * clamp01(localLight * 1.25) * (1 - dormant));
  const reef = clamp01(((vs.stone || 0) / parts) * 3.5);
  const jelly = clamp01(((vs.jelly || 0) / liv) * 2.5);
  const ice = clamp01((vs.ice || 0) / parts);
  const huskCount = vs.husks || 0;
  const siltCount = vs.silt || 0;
  const frambCount = vs.framboids || 0;
  const husks = clamp01((huskCount / Math.max(1, (data.living || 0) + huskCount + (vs.stone || 0))) * 1.8) * clamp01(huskCount / 5);
  // barren: very few living cells relative to the view's area
  const area = Math.max(1, 4 * (data.view?.hx || 1) * (data.view?.hy || 1));
  const density = (data.living || 0) / area;
  const partDensity = (data.particles || 0) / area;
  const barren = data.living <= 2 ? 1 : clamp01(1 - density / 0.35);
  // empty: truly empty or nearly empty open water (very few particles of any kind in frame)
  const empty = (data.particles || 0) <= 6 ? 1 : clamp01(1 - partDensity / 0.85) * clamp01(1 - (data.living || 0) / 8);
  // silt: a dense clump of submerged silt dominating the zoomed-in view
  const silt = clamp01((siltCount / parts) * 1.45) * clamp01((siltCount / area) / 1.0);
  // framboids: a thermal patch of oxidizing pyrite framboids in view
  const framboids = clamp01(frambCount / Math.max(6, parts * 0.1)) * clamp01(frambCount / 3);
  // colony: dense gelatinous or bonded living tissue filling the frame
  const colony = clamp01(Math.max(((vs.jelly || 0) / liv) * 1.8, ((vs.bonded || 0) / liv) * 1.15)) * clamp01((data.living || 0) / 8);
  return {
    dormant, hot, basking, reef, jelly, ice, husks, barren, empty, silt, framboids, colony,
    light: localLight,
    flow: env && env.flow != null ? clamp01(env.flow / 0.25) : 0,
    shade: env && env.shade != null ? clamp01(env.shade) : 0,
    drops: env && env.drops ? env.drops : null, // [[pan, size], ...] raindrops that landed in view
  };
}

/**
 * One scan (engine.onListen data) → the message for the audio thread, and keep probabilities
 * for the next scan. speed: sim seconds per wall second; selSlot/lit: selection and highlight;
 * env: local camera environment ({ light, flow, shade, drops }).
 */
export function digest(data, { speed = 1, selSlot = -1, lit = null, vscale = V_SCALE, seq = -1, env = null } = {}) {
  const { ev, recorded } = decodeRecords(data.records, data.f32);
  const { gd, z } = hearing(data.view.hx, data.view.hy);
  const wall = data.window / Math.max(speed, 1e-6);
  const E = LISTEN.events;
  const inEv = new Array(E), outEv = new Array(E);
  for (let t = 0; t < E; t++) { inEv[t] = data.inView[t] || 0; outEv[t] = data.outView[t] || 0; }
  const inView = [...inEv, data.living]; // events per type, then living cells in view
  return {
    msg: {
      type: 'listen', window: data.window, speed, z, gd, seq, hx: data.view.hx, hy: data.view.hy,
      inView, outView: [...outEv, Math.max(0, (data.livingAll || 0) - (data.living || 0))], recorded: Array.from(recorded),
      living: data.living, act: Math.min(1.5, data.speed / vscale), ev, selSlot, lit,
      scene: sceneOf(data, env),
    },
    keep: keepFor(inView, wall),
  };
}
