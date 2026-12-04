// The field mix: the soundtrack as the sound of what is happening in view. Every few frames the
// page's GPU scan (LISTEN_WGSL) reports a sample of the living cells in view, the events that
// happened since the last scan (births, mutations, sparks, jelly membrane pops, distinct death
// causes, encysting, waking, grazing, calcifying), and view-level ecological telemetry (dormancy,
// basking in light, heat stress, colonies, reefs, ice, shade, barren water). This turns them into
// notes and shapes the acoustic atmosphere of the view. Runs inside the AudioWorklet next to the
// conductor, whose harmony (era mode, root, pivot), sea and drone it shares.

import { d2m, STEP, noteParams } from './conductor.js';
import { LISTEN } from './listen.js';
import { midicps } from './ugens.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

const T = LISTEN.index;
const E_COUNT = LISTEN.events; // 15 event types (0..14); alive is 15
// base amplitude of one sound heard from the reference distance
const AMP = {
  alive: 0.13,
  birth: 0.18,
  mutation: 0.10,
  spark: 0.048,
  starved: 0.12,
  old: 0.11,
  killed: 0.20,
  eaten: 0.072,
  woke: 0.052,
  jelly: 0.15,      // refined hydro-gel snap: tactile and clear without overpowering the mix
  grazed: 0.13,     // distinct soft frayed collapse when grazed to death
  scalded: 0.095,   // warm downward melting dissolve (blends softly into thermal water)
  froze: 0.12,      // brittle crystalline ice-tink
  dried: 0.11,      // parched dry husk click
  calcified: 0.14,  // mineral settling chime into reef stone
  crumble: 0.125,   // stone / spent pyrite framboid crumbling into silt
  cyst: 0.046,      // hushed downward settling breath (mirror of woke)
  rustle: 0.035,
  wake: 0.125,      // hybrid silky hydrophone eddy + cilia pulse + harmonic water wake
};
// playing grid (in steps) and how many notes of a type may share one grid point
const GRID = {
  starved: 2, old: 4, killed: 1, grazed: 1, scalded: 2, froze: 2, dried: 2,
  calcified: 1.5, crumble: 1.5, eaten: 0.5, woke: 1, cyst: 2,
};
const PER_SLOT = {
  starved: 1, old: 1, killed: 1, grazed: 1, scalded: 1, froze: 1, dried: 1,
  calcified: 2, crumble: 2, eaten: 2, woke: 1, cyst: 1,
};
const LATENCY = 0.22; // seconds: one scan interval plus scheduling headroom
const BG_GAIN = 0.05; // the world outside the view, relative to a sound at the reference distance
// Level riding: smooth power compression around P_REF so busy places stay richer without 10 dB jumps
const P_REF = 0.05, RATIO = 2.5, GAIN_RANGE = [0.3, 2];
// Voice priority under load: dramatic events (jelly pops, new species, sparks) survive crowding;
// minor background textures yield first, routine births/deaths yield before priority events.
const CROWDED = 70, FULL = 92;
const MINOR = new Set(['eaten', 'rustle', 'wake', 'cyst']);
const PRIORITY = new Set(['jelly', 'mutation', 'spark']);
// The swarm: grains per second a band plays at most, and level per grain
const SWARM_MAX = 150, GRAIN = 1.75;
// Rate budgets (events per second at most)
const SHOWERS = 0.4, GRAINS = 2.5, RINGS = 1.5;
const STIRS = 1.6, STIR_FOR = 2, STIR_SWARM = 0.3;
const HUSHES = 1.3, HUSH_FOR = 2;
const JELLY_POPS = 3.2, JELLY_DEDUP = 0.24; // seconds to merge simultaneous pierces of one hull
const CALC_RATE = 2.4, CRUMBLE_RATE = 2.6, SCALD_RATE = 1.8;
const SHAPES = [(i) => i, (i, n) => n - 1 - i, (i, n) => Math.min(i, n - 1 - i) * 2, (i) => [0, 2, 1, 3, 2, 4][i]];
const CLOSE = 0.9;
const FOCUS_FADE = 2.5;
export const soloShare = (z) => { const x = clamp((z - 0.1) / 0.5, 0, 1); return x * x * (3 - 2 * x); };

export function tempoFor(speed) {
  if (!(speed > 0)) return 1;
  return speed <= 1 ? Math.max(0.25, speed) : Math.min(4, 1 + 0.6 * Math.log2(speed));
}

const singRate = (v, spd, step) => (v ? 1 / (Math.max(1, v.rate) * step * 4) : 0.15) * (0.55 + 0.9 * Math.min(1, spd / 0.6));

const DEFAULT_SCENE = () => ({
  dormant: 0, hot: 0, basking: 0, reef: 0, jelly: 0, ice: 0, husks: 0, barren: 0,
  empty: 0, silt: 0, framboids: 0, colony: 0,
  light: 0.6, flow: 0, shade: 0,
});
const smooth = (x, lo, hi) => { const t = clamp((x - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t); };

export class Field {
  constructor(cond) {
    this.c = cond; this.rnd = cond.rnd;
    this.slots = new Map(); // species slot -> { serial, v, pop, k }
    this.taken = new Map(); // grid point key -> notes placed there
    this.popSeen = new Map(); // jelly rupture site key -> last audio time (dedup)
    this.z = 0; this.gd = 1; this.act = 0.3;
    this.spatial = true; // 3D microscope spatialization: radial focus, binaural ITD, pan tracking & subtle Doppler
    this.scene = DEFAULT_SCENE(); // smoothed ecological state of the view
    this.gain = {}; // per-type gain overrides (tuning)
    this.budget = {}; // rate-limited event budgets (spend)
    this.agc = 1; this.power = P_REF; this.plan = null;
    this.swarmK = -1; this.bands = null; this.heard = new Map();
    this.sang = [];
    this.duckUntil = 0; // an audition is playing: the field steps back
    this.popDuckUntil = 0; // brief micro-duck after a dramatic jelly pop so it lands cleanly
    this.selPrev = -1; this.greetFor = -1; this.focusEnd = -1e9;
    this.litKey = ''; this.litEnd = -1e9;
    this.recentDrama = 0; // smoothed ecological drama (kills, jelly pops, scalding)
  }

  greet(slot) {
    const v = this.slots.get(slot)?.v;
    if (!v) { this.greetFor = slot; return; }
    this.greetFor = -1;
    this.focusEnd = this.phrase(v, this.c.time + LATENCY, { amp: 0.13, slot, species: slot });
  }
  focus() { return clamp(1 - (this.c.time - this.focusEnd) / FOCUS_FADE, 0, 1); }
  rr(lo, hi) { return lo + (hi - lo) * this.rnd(); }

  slotsMsg(m) {
    for (const s of m.slots) {
      let e = this.slots.get(s.slot);
      if (!e || e.serial !== s.serial) { e = { serial: s.serial, v: null, pop: 0 }; this.slots.set(s.slot, e); }
      if (s.voice) e.v = s.voice;
      e.pop = s.pop;
    }
    if (m.all) { const live = new Set(m.slots.map((s) => s.slot)); for (const k of this.slots.keys()) if (!live.has(k)) this.slots.delete(k); }
  }

  // one scan's worth of events, living cells and view telemetry
  listen(m) {
    this.plan = [];
    this.collect(m);
    const plan = this.plan; this.plan = null;
    const wall = Math.max(1e-3, m.window / Math.max(m.speed, 1e-6));
    let P = 0;
    for (const n of plan) P += n[2] * n[2];
    for (const r of this.crowd.values()) P += r * wall * (AMP.alive * this.gd) ** 2;
    this.power += (P / wall - this.power) * 0.3;
    const target = clamp(Math.pow(P_REF / Math.max(this.power, 1e-9), (1 - 1 / RATIO) / 2), GAIN_RANGE[0], GAIN_RANGE[1]);
    this.agc += (target - this.agc) * 0.2;
    const close = 1 - (1 - CLOSE) * this.z;
    // cells of a species coming in on the same note of its motif sing it as one, louder note
    const unison = new Map();
    for (const n of plan) {
      if (n[0] !== 'alive' && n[0] !== 'birth') continue;
      const o = n[3], e = this.slots.get(o.slot), v = e && e.v;
      if (!v) continue;
      const line = o.role === 1 && v.motif.voice2 ? v.motif.voice2 : v.motif.notes;
      o.on = this.onset(v.motif, line, n[1], o.idb);
      n[1] = o.on.t;
      if (n[0] !== 'alive') continue;
      const key = `${o.slot}:${line === v.motif.notes ? 0 : 1}:${o.on.beat}`, u = unison.get(key);
      if (!u) { unison.set(key, n); n[4] = n[2] * n[2]; continue; }
      u[4] += n[2] * n[2]; u[3].frag = Math.max(u[3].frag || 1, o.frag || 1); n[2] = 0;
    }
    for (const u of unison.values()) u[2] = Math.min(Math.sqrt(u[4]), 2.2 * u[2]);
    // sort so priority events (jelly pops, mutations, sparks) schedule first and win voice slots
    plan.sort((a, b) => (PRIORITY.has(b[0]) ? 1 : 0) - (PRIORITY.has(a[0]) ? 1 : 0));
    const solo = this.c.time < this.duckUntil, duck = solo ? 0.3 : 1;
    for (const n of plan) {
      if (!(n[2] > 0)) continue;
      if (solo && n[3].slot === this.soloSlot && (n[0] === 'alive' || n[0] === 'birth' || n[0] === 'woke' || n[0] === 'cyst')) continue;
      // subtle micro-duck on routine events right after a jelly pop so it lands cleanly without pumping
      const pDuck = !PRIORITY.has(n[0]) && n[1] < this.popDuckUntil ? 0.82 : 1;
      this.play(n[0], n[1], n[2] * this.agc * close * duck * pDuck, n[3]);
    }
    this.swarm();
    this.report();
  }

  report() {
    if (!this.sang.length || !this.c.post) { this.sang.length = 0; return; }
    this.c.post({ type: 'sang', notes: this.sang });
    this.sang = [];
  }

  collect(m) {
    const c = this.c, now = c.time;
    this.z = m.z; this.gd = m.gd;
    this.act += (m.act - this.act) * 0.25;
    // smooth view-level ecological state
    const sc = this.scene;
    if (m.scene) {
      for (const k in sc) if (m.scene[k] != null) sc[k] += (m.scene[k] - sc[k]) * 0.16;
    }
    // pulse responds to sim speed, water warmth, and view dormancy (dormant views breathe slower;
    // lively basking views feel gently buoyant)
    const moodTempo = 1 + 0.06 * c.warm - 0.10 * sc.dormant + 0.03 * sc.basking;
    c.setTempo(tempoFor(m.speed) * clamp(moodTempo, 0.78, 1.15));
    const wall = Math.max(1e-3, m.window / Math.max(m.speed, 1e-6));
    const S = LISTEN.stride, ev = m.ev, n = ev.length / S;
    const comp = new Float32Array(E_COUNT);
    for (let t = 0; t < E_COUNT; t++) comp[t] = Math.min(12, Math.sqrt((m.inView[t] || 0) / Math.max(1, m.recorded[t] || 0)));
    const W = c.world;
    // local brightness blends global light with what falls on this view (basking & duckweed shade!)
    const localBright = clamp(W.light * 0.55 + sc.light * 0.45 + 0.22 * sc.basking - 0.35 * sc.shade - 0.25 * sc.dormant, 0.12, 1.3);
    const td = clamp(W.tide, 0, 1);
    const far = 1 - this.z;
    // dormant or shaded views feel softer & deeper; basking sunlit views open brighter
    const dim = clamp((0.4 + 0.6 * this.z) * (1 - 0.32 * sc.dormant - 0.22 * sc.shade + 0.18 * sc.basking), 0.22, 1.15);
    // barren or dormant views sit deeper in the resonant space; drought tightens it
    const dry = clamp((1 - (W.level ?? 1)) * 2.5 + (W.parch || 0) * 0.5, 0, 1);
    const wet = (r) => clamp(r * (1 + 1.4 * far + 0.35 * sc.dormant + 0.3 * sc.barren - 0.45 * dry), 0.05, 0.95);
    const lit = m.lit ? new Set(m.lit) : null;
    const solo = soloShare(this.z), toSwarm = (1 - solo) / wall;
    this.crowd = new Map();
    const crowd = (slot, r) => this.crowd.set(slot, (this.crowd.get(slot) || 0) + r);
    const sel = m.selSlot;
    if (sel !== this.selPrev) { this.selPrev = sel; this.greetFor = -1; if (sel >= 0) this.greet(sel); else this.focusEnd = -1e9; }
    else if (sel >= 0 && this.greetFor === sel) this.greet(sel);
    const F = sel >= 0 ? this.focus() : 0, near = F > 0.3;
    const litKey = m.lit ? [...m.lit].sort((a, b) => a - b).join(',') : '';
    if (litKey !== this.litKey) { this.litKey = litKey; this.litEnd = litKey ? c.time + 1.5 : -1e9; }
    const LF = clamp(1 - (c.time - this.litEnd) / FOCUS_FADE, 0, 1);
    const focusGain = (slot) => {
      let g = 1;
      if (sel >= 0) g *= slot === sel ? 1 + 1.2 * F : 1 - 0.5 * F;
      if (lit && slot >= 4 && LF > 0) g *= lit.has(slot) ? 1 + 0.3 * LF : 1 - 0.5 * LF;
      return g;
    };
    const sampled = m.sampled && m.sampled.sel >= 0 ? m.sampled : null;
    const hx = Math.max(m.hx || 1.5, 0.25), hy = Math.max(m.hy || 1.0, 0.25);
    const space = (slot, x, y = 0.5, vx = 0, vy = 0) => {
      const sx = x * 2 - 1, sy = y * 2 - 1;
      const pan = clamp(sx * 0.85, -0.9, 0.9);
      const isPicked = near && slot === sel;
      if (!this.spatial) {
        return { pan, panVel: 0, itd: 0, dop: 1, rGain: 1, light: localBright, td, dim: isPicked ? 1 : dim, wet: isPicked ? (r) => r : wet };
      }
      // 3D lens geometry: center of view is directly beneath the virtual hydrophone; edges recede
      const r = Math.min(1.42, Math.hypot(sx, sy)), r1 = Math.min(1, r);
      const slant = Math.sqrt(1 + (r * 0.62) ** 2);
      const rGain = isPicked ? 1 : 1 / slant;
      const yDim = 0.93 + 0.14 * (1 - clamp(y, 0, 1)); // subtle vertical elevation airiness
      const sDim = isPicked ? 1 : clamp(dim * (1 - 0.22 * r1) * yDim, 0.18, 1.2);
      const sWet = isPicked ? (rv) => rv : (rv) => Math.min(0.96, wet(rv) * (1 + 0.38 * r1));
      // micro-Doppler from radial velocity toward/away from center lens (capped to ±27 cents for musicality)
      const svx = vx / hx, svy = vy / hy;
      const vToward = -(sx * svx + sy * svy) / Math.max(0.28, r);
      const dop = 1 + clamp(vToward * 0.016 * (0.25 + 0.75 * this.z), -0.016, 0.016);
      // binaural ITD (up to 0.38 ms) + stereo pan velocity for moving cells
      const itd = pan * 0.00038 * (0.25 + 0.75 * this.z);
      const panVel = clamp(svx * 0.85, -2.0, 2.0);
      return { pan, panVel, itd, dop, rGain, light: localBright, td, dim: sDim, wet: sWet };
    };

    // living awake cells in view
    const aliveIdx = T.alive;
    const alive = [], perSp = new Map();
    let rSum = 0, wSum = 0;
    for (let i = 0; i < n; i++) if (ev[i * S] === aliveIdx) {
      const o = i * S, e = this.slots.get(ev[o + 1]), w = sampled && ev[o + 1] === sampled.sel ? Math.min(1, sampled.keep) : 1;
      const r = singRate(e && e.v, ev[o + 5], c.step) * (ev[o + 1] === sel ? 1 + 0.6 * F : 1) * w;
      alive.push([o, r, i]); rSum += r; wSum += w;
      perSp.set(ev[o + 1], (perSp.get(ev[o + 1]) || 0) + r);
    }
    if (alive.length) {
      const nView = m.inView[aliveIdx] || 0;
      // dormant views thin out living-cell chatter so stillness is palpable
      const wakeScale = 1 - 0.55 * sc.dormant;
      const want = (nView / Math.max(wSum, 1e-6)) * rSum * wall * wakeScale;
      for (const [o, r] of alive) crowd(ev[o + 1], ((want * r) / rSum) * toSwarm * focusGain(ev[o + 1]) ** 2);
      const cap = (4 + 4 * Math.min(1, this.act) + 10 * Math.min(1, want / (30 * wall))) * wall * (1 - 0.4 * sc.dormant);
      const play = Math.min(want * solo, cap), g0 = AMP.alive * this.gd * Math.min(14, Math.sqrt((want * solo) / Math.max(play, 1e-9)));
      const frag = new Map();
      for (const [slot, r] of perSp) {
        const v = this.slots.get(slot)?.v;
        if (!v) continue;
        const perCycle = ((play * r) / rSum / wall) * v.motif.cycle * c.step;
        frag.set(slot, clamp(Math.round(v.motif.notes.length / Math.max(perCycle, 0.25)), 1, Math.min(6, v.motif.notes.length)));
      }
      for (const [o, r, i] of alive) {
        const slot = ev[o + 1], Fr = frag.get(slot) || 1;
        if (this.rnd() >= (play * r) / rSum / Fr) continue;
        const energy = ev[o + 4];
        const sp = space(slot, ev[o + 2], ev[o + 3], ev[o + 9] || 0, ev[o + 10] || 0);
        const g = g0 * (0.6 + 0.4 * Math.min(1, energy)) * focusGain(slot) * sp.rGain;
        this.play('alive', now + LATENCY + this.rnd() * wall, g, { slot, ...sp, hue: ev[o + 6], idb: ev[o + 7], spd: ev[o + 5], role: ev[o + 8], frag: Fr, rec: [m.seq, i] });
      }
    }

    // events in view
    let dramaNow = 0;
    for (let i = 0; i < n; i++) {
      const o = i * S, ti = ev[o];
      if (ti === aliveIdx) continue;
      const rawType = LISTEN.types[ti], slot = ev[o + 1];
      // t == 13 carries both calcification (STONE) and stone/framboid erosion into silt (SILT, slot == 0)
      const type = rawType === 'calcified' && slot === 0 ? 'crumble' : rawType;
      if (AMP[type] == null) continue;
      let t = now + LATENCY - ev[o + 4] / Math.max(m.speed, 1e-6);
      if (t < now + 0.01) t = now + 0.01 + 0.03 * this.rnd();
      const rare = type === 'spark' || type === 'jelly', woke = type === 'woke', cyst = type === 'cyst';
      if (type === 'jelly') {
        dramaNow += 0.6;
        // deduplicate adjacent pierced cells of the same hull rupture
        const pk = `${slot}:${Math.round(ev[o + 2] * 4)}:${Math.round(ev[o + 3] * 4)}`;
        const prev = this.popSeen.get(pk);
        if (prev != null && now - prev < JELLY_DEDUP) continue;
        this.popSeen.set(pk, now);
        if (!this.spend('jelly', JELLY_POPS)) continue;
      } else if (type === 'killed' || type === 'scalded') {
        dramaNow += 0.18;
      }
      if (!rare && slot >= 0 && !cyst && type !== 'crumble') crowd(slot, comp[ti] ** 2 * toSwarm * (woke ? STIR_SWARM : 1));
      if (woke && !(solo > 0.05 && this.spend('stir', STIRS))) continue;
      if (cyst && !(solo > 0.05 && this.spend('hush', HUSHES))) continue;
      if (type === 'calcified' && !this.spend('calc', CALC_RATE)) continue;
      if (type === 'crumble' && !this.spend('crumble', CRUMBLE_RATE)) continue;
      if (type === 'scalded' && !this.spend('scald', SCALD_RATE)) continue;
      const cEff = woke ? Math.min(comp[ti], Math.sqrt(STIR_FOR)) : cyst ? Math.min(comp[ti], Math.sqrt(HUSH_FOR)) : type === 'jelly' ? Math.min(comp[ti], 2.5) : comp[ti];
      const distShare = type === 'jelly' ? 0.35 + 0.65 * solo : type === 'spark' ? 0.3 + 0.7 * solo : solo;
      const sp = space(slot, ev[o + 2], ev[o + 3], ev[o + 9] || 0, ev[o + 10] || 0);
      const g = AMP[type] * this.gd * cEff * focusGain(slot) * Math.sqrt(distShare) * sp.rGain;
      this.play(type, t, g, { slot, ...sp, hue: ev[o + 6], idb: ev[o + 7], spd: ev[o + 5], role: ev[o + 8], rec: [m.seq, i] });
    }
    this.recentDrama += (clamp(dramaNow, 0, 1.5) - this.recentDrama) * 0.15;

    // raindrops landing inside the view (hydrophone surface rings!)
    if (m.scene && m.scene.drops) {
      for (const [pan, sz] of m.scene.drops) {
        const g = 0.055 * clamp(sz / 2.2, 0.5, 1.4) * (0.45 + 0.55 * this.z);
        const f = midicps(d2m(Math.floor(this.rnd() * 7) + c.pivot, c.root, c.scale) + 12);
        const itd = this.spatial ? pan * 0.00038 * (0.25 + 0.75 * this.z) : 0;
        c.at(now + LATENCY + this.rnd() * 0.06, 'drop', { freq: clamp(f * 0.9, 260, 780), amp: g, dec: this.rr(0.06, 0.12), rise: this.rr(1.4, 1.9), pan, itd, rev: wet(0.55), dly: 0.22 });
        c.at(now + LATENCY + 0.02 + this.rnd() * 0.05, 'chime', { freq: clamp(f * 4, 1200, 4200), amp: g * 0.22, dec: this.rr(0.8, 1.5), bright: 0.55, mineral: 0.08, pan, itd, rev: wet(0.65), dly: 0.25 });
      }
    }

    this.background(m, wall, localBright, td);
    this.rustle(m, wall, alive, ev, S, hx, hy);
    this.updateUndercurrent();
    // the sea responds to movement, flow, dormancy, and drought
    const surf = clamp((0.28 + 0.45 * clamp(this.act, 0, 1) + 0.35 * sc.flow) * (1 - 0.5 * sc.dormant) * (1 - 0.65 * dry), 0.08, 1.15);
    c.eng.set(c.sea, { surf });
    if (this.taken.size > 400) for (const [k, v] of this.taken) if (v.t < now) this.taken.delete(k);
    if (this.popSeen.size > 64) for (const [k, t] of this.popSeen) if (now - t > 1) this.popSeen.delete(k);
  }

  beatCap(type, t, o) {
    const key = type + (o.on ? o.on.beat : Math.round(t / this.c.step)), e = this.taken.get(key);
    const cap = type === 'alive' ? 4 : 2;
    if (e) { if (e.n >= cap) return -1; e.n++; } else this.taken.set(key, { n: 1, t });
    return t;
  }

  snap(type, t) {
    const gs = GRID[type];
    if (!gs) return t;
    const step = this.c.step * gs;
    const q = Math.ceil(t / step) * step, key = type + Math.round(q / step);
    const e = this.taken.get(key);
    if (e) { if (e.n >= PER_SLOT[type]) return -1; e.n++; } else this.taken.set(key, { n: 1, t: q });
    return q;
  }

  onset(m, line, t, idb = 0) {
    const c = this.c, b = c.stepN + (t - c.nextStep) / c.step;
    const h = (idb * 0.6180339887) % 1;
    const off = h < m.sync ? 0 : Math.floor(((h - m.sync) / (1 - m.sync)) * (m.cycle / m.unit)) * m.unit;
    const p = (((b - off) % m.cycle) + m.cycle) % m.cycle;
    let j = line.findIndex((nt) => nt.at >= p - 1e-6), wait;
    if (j < 0) { j = 0; wait = m.cycle - p + line[0].at; } else wait = line[j].at - p;
    return { j, t: t + wait * c.step, beat: Math.round(b + wait) };
  }

  speciesNote(slot, t, g, o) {
    const c = this.c, e = this.slots.get(slot), v = e && e.v;
    const { root, scale } = c, piv = c.pivot;
    if (!v) {
      c.at(t, 'tine', { freq: midicps(d2m((Math.floor(o.hue * 10) % 8) + piv, root, scale) + 12), amp: g * 0.8, dec: 0.9, bright: 0.5 * o.dim, pan: o.pan, rev: o.wet(0.3), dly: 0.1 });
      return null;
    }
    const m = v.motif, second = o.role === 1 && !!m.voice2, line = second ? m.voice2 : m.notes;
    const on = o.on || this.onset(m, line, t, o.idb);
    const F = Math.min(o.frag || 1, line.length);
    let first = null;
    for (let i = 0; i < F; i++) {
      const k = (on.j + i) % line.length;
      const dt = (((line[k].at - line[on.j].at) % m.cycle) + m.cycle) % m.cycle;
      const ts = on.t + dt * c.step;
      const midi = this.motifNote(v, line[k], ts, g * (second ? 0.6 : 1) * (i ? 0.85 : 1), o, k);
      if (first == null) first = midi;
      if (o.rec) this.sang.push([slot, ts - c.time, k, second ? 1 : 0, o.rec[0], o.rec[1], Math.min(10, line[k].dur * line[k].leg) * c.step, c.step]);
    }
    return first;
  }

  motifNote(v, nt, t, g, o, k = 0) {
    const c = this.c, m = v.motif, { root, scale } = c, piv = c.pivot;
    if (m.swing && Math.round(nt.at / m.unit) % 2) t += m.swing * m.unit * c.step;
    if (m.rubato) t += (this.rnd() - 0.5) * m.rubato * m.unit * c.step;
    t = Math.max(t, c.time + 0.005);
    const midi = d2m(nt.deg + piv, root, scale) + 12 * v.oct, amp = g * nt.acc;
    if (nt.grace != null) {
      const lead = Math.min(0.09, 0.3 * m.unit * c.step);
      this.strike(v, d2m(nt.grace + piv, root, scale) + 12 * v.oct, Math.max(c.time + 0.005, t - lead), lead, amp * 0.45, o, k);
    }
    this.strike(v, midi, t, Math.min(10, nt.dur * nt.leg) * c.step, amp, o, k);
    return midi;
  }
  strike(v, midi, t, dur, amp, o, k) {
    const c = this.c, dop = o.dop || 1, itd = o.itd || 0;
    const pan1 = o.panVel ? clamp(o.pan + o.panVel * Math.min(dur, 1.2) * 0.65, -0.92, 0.92) : null;
    const move = pan1 != null && Math.abs(pan1 - o.pan) > 0.03 ? { pan1, panDur: Math.max(0.12, Math.min(dur, 1.2)) } : null;
    if (v.mat === 'drop' || v.mat === 'tick') {
      c.at(t, 'drop', { freq: midicps(midi + 12) * dop, amp: amp * 0.8, dec: this.rr(0.04, 0.09), rise: this.rr(1.3, 2.0), pan: o.pan, itd, ...move, rev: o.wet(0.35), dly: 0.15, solo: o.solo });
      return;
    }
    const p = noteParams(v, midi, dur, amp, { light: o.light, td: o.td, dim: o.dim, wet: o.wet, k, rr: (a, b) => this.rr(a, b), warm: this.c.warm });
    if (p) {
      if (dop !== 1) p.freq *= dop;
      p.pan = o.pan;
      if (itd) p.itd = itd;
      if (move) Object.assign(p, move);
      if (o.solo) p.solo = true;
      c.at(t, v.mat, p);
    }
  }

  phrase(v, t0, { amp = 0.16, slot = null, times = 1, species = -1 } = {}) {
    const c = this.c, m = v.motif, light = clamp(c.world.light, 0, 1.2), td = clamp(c.world.tide, 0, 1);
    c.stopSolo();
    this.soloSlot = species;
    const o = { pan: 0, light, td, dim: 1, wet: (r) => r, solo: true };
    const reps = m.cycle * c.step > 5 ? 1 : times;
    for (let r = 0; r < reps; r++) {
      const base = t0 + r * m.cycle * c.step;
      for (const [line, li, a] of [[m.notes, 0, amp], [m.voice2 || [], 1, amp * 0.6]]) {
        line.forEach((nt, k) => {
          const ts = base + nt.at * c.step;
          this.motifNote(v, nt, ts, a, o, k);
          if (slot != null) this.sang.push([slot, ts - c.time, k, li, -1, -1, Math.min(10, nt.dur * nt.leg) * c.step, c.step]);
        });
      }
    }
    const end = t0 + reps * m.cycle * c.step;
    this.duckUntil = Math.max(this.duckUntil, end);
    return end;
  }

  audition(msg) {
    const c = this.c, end = this.phrase(msg.voice, c.time + 0.12, { slot: msg.slot, species: msg.species ?? -1 });
    c.score.duckUntil = Math.max(c.score.duckUntil, end);
    this.report();
  }

  play(type, t0, g, o) {
    const c = this.c;
    if (this.plan) { this.plan.push([type, t0, g, o]); return; }
    if (this.gain[type] != null) g *= this.gain[type];
    if (o.slot !== this.selPrev) g *= c.hand.duck;
    const busy = c.eng.voices.length + c.queue.length;
    const cap = c.eng.maxVoices;
    const prio = PRIORITY.has(type);
    // priority events (jelly pops, mutations, sparks) still play unless completely saturated
    if (!prio && (busy > Math.min(FULL, cap + 8) || (busy > Math.min(CROWDED, cap * 0.75) && (MINOR.has(type) || o.dim === 0.3)))) return;
    if (prio && busy > Math.min(FULL + 10, cap + 16)) return;
    const t = type === 'alive' || type === 'birth' ? this.beatCap(type, t0, o) : type === 'jelly' ? t0 : this.snap(type, t0);
    if (t < 0 || g < 1e-4) return;
    const { root, scale } = c, piv = c.pivot;
    switch (type) {
      case 'alive': this.speciesNote(o.slot, t, g, o); return;
      case 'birth': {
        const midi = this.speciesNote(o.slot, t, g * 0.7, o);
        if (!this.spend('ring', RINGS)) return;
        const f = midicps((midi ?? d2m(Math.floor(o.hue * 7) + piv, root, scale)) + 24);
        c.at(t, 'glint', { freq: f, amp: g * 0.5, dec: 0.35, pan: o.pan, rev: o.wet(0.45), dly: 0.2 });
        return;
      }
      case 'mutation': {
        const base = Math.floor(o.hue * 7);
        for (let i = 0; i < 3; i++) c.at(t + i * c.step * 0.5, 'glint', { freq: midicps(d2m(base + i * 2 + piv, root, scale)) * 4, amp: g * (1 - i * 0.15), dec: 0.25, pan: o.pan, rev: o.wet(0.45), dly: 0.25 });
        return;
      }
      case 'spark': this.spark(t, g, o); return;
      case 'woke': this.stir(t, g, o); return;
      case 'cyst': this.hush(t, g, o); return;
      case 'jelly': this.jellyPop(t, g, o); return;
      case 'starved': // quiet hollow fall
        c.at(t, 'wood', { freq: midicps(d2m(-(o.idb % 4) + piv, root, scale) - 12), amp: g, dec: 0.5, bright: 0.42 * o.dim, pan: o.pan, itd: o.itd || 0, rev: o.wet(0.3) });
        return;
      case 'old': { // a long life ends: a warm solemn low bell (varied harmonic degrees)
        const deg = [0, 4, 2, -2][o.idb & 3];
        c.at(t, 'tine', { freq: midicps(d2m(deg + piv, root, scale) - 12), amp: g, dec: 2.8, bright: 0.34 * o.dim, pan: o.pan, itd: o.itd || 0, rev: o.wet(0.45), dly: 0.12 });
        return;
      }
      case 'killed': // sudden predation: snapping thump + crisp shell click
        c.at(t, 'bite', { freq: midicps(d2m((o.idb % 3) * 2 + piv, root, scale) - 12), amp: g, dec: 0.3, bright: (0.4 + 0.5 * o.hue) * o.dim, pan: o.pan, itd: o.itd || 0, rev: o.wet(0.15) });
        c.at(t, 'tick', { freq: 2600 + 1400 * o.hue, amp: g * 0.5, dec: 0.025, pan: o.pan, itd: o.itd || 0, rev: o.wet(0.2), dly: 0.05 });
        return;
      case 'grazed': { // producer grazed to death: frayed, damped string collapse + tiny falling drop
        const deg = (o.idb % 4) - 1;
        c.at(t, 'pluck', { freq: midicps(d2m(deg + piv, root, scale)), amp: g * 0.85, dec: 0.32, bright: 0.38 * o.dim, coef: 0.58, pan: o.pan, itd: o.itd || 0, rev: o.wet(0.25), dly: 0.08 });
        c.at(t + 0.025, 'drop', { freq: midicps(d2m(deg + 7 + piv, root, scale)) * 1.5, amp: g * 0.32, dec: 0.065, rise: 0.68, pan: o.pan, itd: o.itd || 0, rev: o.wet(0.3), dly: 0.08 });
        return;
      }
      case 'scalded': { // heat death: warm cell melting & dissolving downward into humid water
        const deg = [4, 2, 0, -1, 3][o.idb % 5];
        const f = midicps(d2m(deg + piv, root, scale) + 12); // warm mid-low ~220–420 Hz
        const atk = this.rr(0.06, 0.1) / Math.sqrt(c.tempo);
        c.at(t, 'breath', { freq: f * 0.5, amp: g * 0.42, atk, sus: atk * 1.1, rel: this.rr(0.55, 0.8), glide: this.rr(0.14, 0.2), bright: 0.15 * o.dim, pan: o.pan, itd: o.itd || 0, rev: o.wet(0.55), dly: 0.12 });
        c.at(t + 0.02, 'drop', { freq: clamp(f * 0.9, 190, 420), amp: g * 0.36, dec: this.rr(0.16, 0.23), rise: this.rr(0.6, 0.7), pan: o.pan, itd: o.itd || 0, rev: o.wet(0.45), dly: 0.1 });
        c.at(t, 'rustle', { f0: 460 + 140 * o.hue, f1: 210 + 40 * o.hue, rq: 0.9, atk: 0.04, dec: 0.22, amp: g * 0.24, pan: o.pan, itd: o.itd || 0, rev: o.wet(0.45), dly: 0.06 });
        return;
      }
      case 'froze': { // freeze death: brittle vitreous crystal ping + sharp icy tick in long reverb
        const f = midicps(d2m(2 * (o.idb % 4) + piv, root, scale) + 24);
        c.at(t, 'chime', { freq: clamp(f, 900, 4200), amp: g * 0.62, dec: 1.5, bright: 0.82 * o.dim, mineral: 0.42, pan: o.pan, itd: o.itd || 0, rev: Math.min(0.95, o.wet(0.65)), dly: 0.22 });
        c.at(t, 'tick', { freq: 4200 + 1600 * o.hue, amp: g * 0.25, dec: 0.014, pan: o.pan, itd: o.itd || 0, rev: Math.min(0.95, o.wet(0.55)), dly: 0.1 });
        return;
      }
      case 'dried': { // dried out on mud: parched, close, ultra-dry papery tap + tiny crackle
        c.at(t, 'wood', { freq: midicps(d2m((o.idb % 5) + piv, root, scale)), amp: g * 0.9, dec: 0.085, bright: 0.78 * o.dim, pan: o.pan, itd: o.itd || 0, rev: 0.06, dly: 0.02 });
        c.at(t, 'rustle', { f0: 1300 + 600 * o.hue, f1: 720, rq: 0.55, atk: 0.002, dec: 0.045, amp: g * 0.52, pan: o.pan, itd: o.itd || 0, rev: 0.08, dly: 0 });
        return;
      }
      case 'calcified': { // skeleton turning into reef stone: warm lithic mineral chime settling down
        const deg = [0, 4, 2, 7][o.idb & 3];
        const f = midicps(d2m(deg + piv, root, scale));
        c.at(t, 'chime', { freq: f, amp: g * 0.78, dec: 1.9, bright: (0.45 + 0.3 * o.hue) * o.dim, mineral: 0.88, pan: o.pan, itd: o.itd || 0, rev: o.wet(0.4), dly: 0.14 });
        c.at(t, 'wood', { freq: f * 0.5, amp: g * 0.35, dec: 0.22, bright: 0.35 * o.dim, pan: o.pan, itd: o.itd || 0, rev: o.wet(0.25), dly: 0.05 });
        return;
      }
      case 'crumble': { // stone grain or spent pyrite framboid crumbling into silt
        const deg = [0, 2, 4, 7][o.idb & 3];
        const f = midicps(d2m(deg + piv, root, scale) + 12);
        c.at(t, 'crumble', { freq: f, amp: g, framboid: o.role === 1 ? 1 : 0, pan: o.pan, itd: o.itd || 0, rev: o.wet(0.45), dly: 0.12 });
        return;
      }
      case 'eaten': // grazing and scavenging: water drops
        c.at(t, 'drop', { freq: midicps(d2m(7 + (o.idb % 8), root, scale)) * 2, amp: g, dec: this.rr(0.035, 0.08), rise: this.rr(1.3, 2.1), pan: o.pan, itd: o.itd || 0, rev: o.wet(0.3), dly: 0.12 });
        return;
      case 'wake': { // cells swimming quickly past: silky hydrophone eddy + cilia pulse + harmonic water wake
        const dur = (o.dur ?? this.rr(0.46, 0.64)) / Math.sqrt(Math.max(0.5, c.tempo));
        const p = {
          dur, amp: g, beat: o.beat ?? this.rr(11, 15.5), harm: o.harm ?? 0.34,
          f1: o.f1 ?? midicps(d2m(piv, root, scale) + 12),
          f2: o.f2 ?? midicps(d2m(piv + 4, root, scale) + 12),
          pan: o.pan, itd: o.itd || 0, rev: o.rev ?? Math.min(0.88, 0.34 + 0.44 * (1 - this.z)), dly: 0.06,
        };
        if (o.pan1 != null) { p.pan1 = o.pan1; p.panDur = dur; }
        c.at(t, 'wake', p);
        return;
      }
      case 'rustle': {
        const atk = o.atk ?? this.rr(0.06, 0.15), dec = (o.dec ?? this.rr(0.2, 0.45)) / Math.sqrt(c.tempo);
        const f0 = o.f0 ?? this.rr(300, 1200);
        const f1 = o.f1 ?? (f0 * (this.rnd() < 0.5 ? this.rr(1.15, 1.5) : this.rr(0.65, 0.85)));
        const p = { f0, f1, rq: o.rq ?? this.rr(0.35, 0.7), atk, dec, amp: g, pan: o.pan, itd: o.itd || 0, rev: o.rev ?? Math.min(0.9, 0.35 + 0.5 * (1 - this.z)), dly: 0.04 };
        if (o.pan1 != null) { p.pan1 = o.pan1; p.panDur = atk + dec; }
        c.at(t, 'rustle', p);
        return;
      }
    }
  }

  // A jelly membrane pierced in view: refined hydro-gel snap + whisper-soft downward-settling
  // gel beads spreading across stereo (zero cartoon elasticity), prioritized over births & deaths.
  jellyPop(t, g, o) {
    const c = this.c, { root, scale } = c, piv = c.pivot, v = this.slots.get(o.slot)?.v;
    const deg = v ? v.motif.notes[o.idb % v.motif.notes.length].deg : Math.floor(o.hue * 7);
    const midi = clamp(d2m(deg + piv, root, scale) + 12, 48, 68);
    const pan = (d) => clamp(o.pan + d, -0.92, 0.92);
    const itd = o.itd || 0;
    c.at(t, 'pop', { freq: midicps(midi), amp: g, dec: this.rr(0.5, 0.65), bright: (0.55 + 0.3 * o.hue) * Math.max(0.55, o.dim), pan: o.pan, itd, rev: o.wet(0.45), dly: 0.14 });
    // whisper-soft downward-settling viscous micro-beads dispersing outward
    const pL = pan(-this.rr(0.14, 0.28)), pR = pan(this.rr(0.14, 0.28));
    const itdScale = this.spatial ? 0.00038 * (0.25 + 0.75 * this.z) : 0;
    c.at(t + this.rr(0.022, 0.038), 'drop', { freq: midicps(midi + 19), amp: g * 0.13, dec: this.rr(0.05, 0.072), rise: this.rr(0.76, 0.86), pan: pL, itd: pL * itdScale, rev: o.wet(0.48), dly: 0.14 });
    c.at(t + this.rr(0.055, 0.085), 'drop', { freq: midicps(midi + 16), amp: g * 0.10, dec: this.rr(0.055, 0.078), rise: this.rr(0.74, 0.84), pan: pR, itd: pR * itdScale, rev: o.wet(0.5), dly: 0.16 });
    this.popDuckUntil = Math.max(this.popDuckUntil, t + 0.2);
  }

  spark(t, g, o) {
    const c = this.c, { root, scale } = c, piv = c.pivot;
    const pan = (d) => clamp(o.pan + d, -0.9, 0.9);
    if (this.spend('shower', SHOWERS)) {
      const n = 3 + Math.floor(this.rnd() * 4), shape = SHAPES[Math.floor(this.rnd() * SHAPES.length)], gap = this.rr(0.06, 0.13);
      const base = Math.floor(o.hue * 7), mul = this.rnd() < 0.7 ? 4 : this.rnd() < 0.5 ? 2 : 8, drift = this.rr(-0.25, 0.25);
      for (let i = 0; i < n; i++) {
        const deg = base + piv + 2 * shape(i, n);
        c.at(t + i * gap * this.rr(0.85, 1.15), 'glint', { freq: midicps(d2m(deg, root, scale)) * mul, amp: g * (1 - i * 0.08), dec: this.rr(0.2, 0.4), pan: pan(drift * i), rev: o.wet(0.55), dly: 0.3 });
      }
    } else if (this.spend('grain', GRAINS)) {
      c.at(t, 'glint', { freq: midicps(d2m(Math.floor(this.rnd() * 7) * 2 + piv, root, scale)) * (this.rnd() < 0.5 ? 4 : 2), amp: g * 0.5, dec: this.rr(0.15, 0.35), pan: pan(this.rr(-0.2, 0.2)), rev: o.wet(0.6), dly: 0.3 });
    }
  }

  // A cell waking from a cyst: soft breath rising onto its species' note
  stir(t, g, o) {
    const c = this.c, { root, scale } = c, piv = c.pivot, v = this.slots.get(o.slot)?.v;
    let midi;
    if (v) {
      const line = o.role === 1 && v.motif.voice2 ? v.motif.voice2 : v.motif.notes;
      midi = d2m(line[this.onset(v.motif, line, t, o.idb).j].deg + piv, root, scale) + 12 * v.oct;
    } else midi = d2m(Math.floor(o.hue * 7) + piv, root, scale) + 12;
    const atk = this.rr(0.28, 0.45) / Math.sqrt(c.tempo);
    c.at(t, 'breath', { freq: midicps(Math.min(midi, 88)), amp: g, atk, sus: atk * 0.35, rel: atk * 2.4, glide: -this.rr(0.08, 0.12),
      bright: 0.3 * o.dim, pan: o.pan, rev: o.wet(0.45), dly: 0.1 });
  }

  // A cell curling into a dormant cyst: mirror of stir — a quiet descending breath tucking inward
  hush(t, g, o) {
    const c = this.c, { root, scale } = c, piv = c.pivot, v = this.slots.get(o.slot)?.v;
    let midi;
    if (v) {
      const line = o.role === 1 && v.motif.voice2 ? v.motif.voice2 : v.motif.notes;
      midi = d2m(line[o.idb % line.length].deg + piv, root, scale) + 12 * v.oct;
    } else midi = d2m(Math.floor(o.hue * 7) + piv, root, scale) + 12;
    const atk = this.rr(0.18, 0.32) / Math.sqrt(c.tempo);
    c.at(t, 'breath', { freq: midicps(clamp(midi - 2, 48, 84)), amp: g * 0.85, atk, sus: atk * 0.25, rel: atk * 2.6, glide: this.rr(0.07, 0.11),
      bright: 0.22 * o.dim, pan: o.pan, rev: Math.min(0.92, o.wet(0.58)), dly: 0.12 });
  }

  spend(kind, rate) {
    const b = (this.budget[kind] ||= { n: 2, t: this.c.time });
    b.n = Math.min(2, b.n + (this.c.time - b.t) * rate); b.t = this.c.time;
    if (b.n < 1) return false;
    b.n--;
    return true;
  }

  swarm() {
    const c = this.c, now = c.time, K = Math.floor(now / (16 * c.step)), sc = this.scene;
    for (const [s, h] of this.heard) { h[0] *= 0.85; h[1] *= 0.85; if (h[0] < 0.01 && !this.crowd.has(s)) this.heard.delete(s); }
    const g2 = (AMP.alive * this.gd) ** 2;
    for (const [s, r] of this.crowd) { const h = this.heard.get(s) || [0, 0]; h[0] += 0.15 * r; h[1] += 0.15 * r * g2; this.heard.set(s, h); }
    const sp = [...this.heard].map(([s, h]) => [s, h[0]]).filter(([s, r]) => r > 0 && this.slots.get(s)?.v).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const tot = sp.reduce((a, x) => a + x[1], 0);
    if (K !== this.swarmK || !this.bands) {
      this.swarmK = K;
      const n = sp.map(([, r]) => Math.max(1, Math.round((8 * r) / Math.max(tot, 1e-9))));
      while (n.reduce((a, b) => a + b, 0) > 8) n[n.indexOf(Math.max(...n))]--;
      this.bands = [];
      sp.forEach(([s], i) => { for (let j = 0; j < n[i]; j++) this.bands.push({ s, j, of: n[i] }); });
    }
    const far = 1 - clamp(this.z / 0.6, 0, 1), light = clamp(c.world.light, 0, 1);
    // dormant views blur & soften the swarm into longer misty tones; basking sunlit views open brighter
    const p = {
      atk: 0.012 + 0.07 * far + 0.045 * sc.dormant,
      ring: (0.25 + 0.55 * far + 0.35 * sc.dormant) * (0.8 + 0.4 * light),
      cut: clamp((7000 - 5000 * far) * (1 - 0.45 * sc.dormant - 0.25 * sc.shade + 0.25 * sc.basking), 900, 9000),
    };
    const { root, scale } = c, piv = c.pivot;
    for (let b = 0; b < 8; b++) {
      const B = this.bands[b], h = B && this.heard.get(B.s), r = h ? h[0] / B.of : 0, e = B && this.slots.get(B.s);
      if (!e || !e.v || !(r > 0)) { p['d' + (b + 1)] = 0; continue; }
      const seq = e.v.seq, d = Math.min(r, SWARM_MAX);
      const kb = Math.floor(now / (c.step * (3 + (b % 4))) + b * 0.37);
      p['f' + (b + 1)] = Math.min(96, d2m(seq[(kb + B.j) % seq.length] + piv, root, scale) + 12 * e.v.oct);
      p['d' + (b + 1)] = d;
      p['a' + (b + 1)] = GRAIN * this.agc * Math.sqrt(h[1] / B.of / d);
    }
    c.setAt(now + LATENCY, 'swarm', p);
  }

  background(m, wall, light, td) {
    const c = this.c;
    const o = (slot) => ({ slot, pan: this.rr(-0.6, 0.6), hue: this.rnd(), idb: (this.rnd() * 256) | 0, spd: 0, light, td, dim: 0.3, wet: () => 0.9 });
    for (const [type, cap] of [['alive', 1], ['birth', 1]]) {
      const ti = T[type];
      const N = type === 'alive' ? (m.outView[ti] || 0) * 0.25 * wall : (m.outView[ti] || 0);
      if (!(N > 0)) continue;
      let k = 0;
      const lam = Math.min(N, cap * 0.5);
      for (let L = Math.exp(-lam), p = this.rnd(); p > L && k < cap; k++) p *= this.rnd();
      if (!k) continue;
      const g = AMP[type] * BG_GAIN * Math.min(3, Math.sqrt(N / k));
      for (let i = 0; i < k; i++) this.play(type, c.time + LATENCY + this.rnd() * wall, g, o(type === 'alive' || type === 'birth' ? this.randomSlot() : -1));
    }
  }
  randomSlot() {
    let tot = 0; for (const e of this.slots.values()) tot += e.pop;
    let r = this.rnd() * tot;
    for (const [s, e] of this.slots) { r -= e.pop; if (r <= 0) return s; }
    return -1;
  }

  // Zoomed-in environmental undercurrents: smoothly crossfade in micro-biome textures when zoomed
  // close enough that one environment dominates the visible frame.
  updateUndercurrent() {
    const sc = this.scene;
    const zoom = smooth(this.z, 0.22, 0.75);
    if (zoom <= 0) {
      this.c.eng.set(this.c.under, { husks: 0, empty: 0, silt: 0, reef: 0, vent: 0, ice: 0, shade: 0, colony: 0 });
      return;
    }
    let husks = smooth(sc.husks, 0.30, 0.80);
    let empty = smooth(sc.empty, 0.50, 0.92);
    let silt = smooth(sc.silt, 0.42, 0.86);
    let reef = smooth(sc.reef, 0.25, 0.75);
    let vent = smooth(sc.framboids, 0.12, 0.55);
    let ice = smooth(sc.ice, 0.24, 0.72);
    let shade = smooth(sc.shade, 0.32, 0.82);
    let colony = smooth(sc.colony, 0.32, 0.80);
    const sum = husks + empty + silt + reef + vent + ice + shade + colony;
    const norm = sum > 1.25 ? 1.25 / sum : 1;
    const s = zoom * norm;
    this.c.eng.set(this.c.under, {
      husks: husks * s, empty: empty * s, silt: silt * s, reef: reef * s,
      vent: vent * s, ice: ice * s, shade: shade * s, colony: colony * s,
    });
  }

  rustle(m, wall, alive = null, ev = null, S = 11, hx = 1.5, hy = 1.0) {
    const c = this.c, sc = this.scene;
    const movers = alive && ev ? alive.filter(([o]) => ev[o + 5] > 0.22) : null;
    const moveRate = movers && movers.length ? m.living * Math.max(0, m.act - 0.12) * 0.55 * (1 - 0.7 * sc.dormant) : 0;
    const flowRate = sc.flow > 0.35 ? (sc.flow - 0.35) * 1.4 : 0;
    const rate = moveRate + flowRate;
    if (rate <= 0) return;
    const play = Math.min(rate, 3.5);
    let k = 0;
    for (let L = Math.exp(-play * wall), p = this.rnd(); p > L && k < 3; k++) p *= this.rnd();
    const g0 = AMP.wake * this.gd * Math.min(8, Math.sqrt(rate / play)) * (0.38 + 0.62 * this.z);
    const { root, scale } = c, piv = c.pivot;
    for (let i = 0; i < k; i++) {
      if (movers && movers.length) {
        const [o] = movers[Math.floor(this.rnd() * movers.length)];
        const x = ev[o + 2], y = ev[o + 3], spd = ev[o + 5], vx = ev[o + 9] || 0, hue = ev[o + 6];
        const slot = ev[o + 1], v = this.slots.get(slot)?.v;
        const sx = x * 2 - 1, sy = y * 2 - 1, r = Math.min(1.42, Math.hypot(sx, sy));
        const rGain = this.spatial ? 1 / Math.sqrt(1 + (r * 0.62) ** 2) : 1;
        const pan = clamp(sx * 0.85, -0.9, 0.9);
        const dur = this.rr(0.46, 0.64);
        const pan1 = this.spatial ? clamp(pan + clamp((vx / hx) * 0.85, -2.2, 2.2) * dur * 0.9, -0.92, 0.92) : pan;
        const itd = this.spatial ? pan * 0.00038 * (0.25 + 0.75 * this.z) : 0;
        // harmonic water wake tuned subtly to the swimmer's species degree + fifth in current key
        const deg = v ? v.motif.notes[ev[o + 7] % v.motif.notes.length].deg : Math.floor(hue * 7);
        const f1 = midicps(d2m(deg + piv, root, scale) + 12);
        const f2 = midicps(d2m(deg + 4 + piv, root, scale) + 12);
        const beat = 10.5 + 6.5 * clamp(spd, 0, 1);
        const harm = 0.26 + 0.22 * clamp(spd, 0, 1);
        this.play('wake', c.time + LATENCY + this.rnd() * wall, g0 * rGain * (0.65 + 0.45 * clamp(spd, 0, 1)), {
          pan, pan1, itd, dur, beat, harm, f1, f2,
          rev: Math.min(0.9, (0.34 + 0.44 * (1 - this.z)) * (1 + 0.3 * Math.min(1, r))),
        });
      } else if (flowRate > 0) {
        // gentle current eddy when water flows strongly without fast swimmers
        const pan = this.rr(-0.75, 0.75);
        this.play('wake', c.time + LATENCY + this.rnd() * wall, g0 * 0.55, {
          pan, pan1: clamp(pan + this.rr(-0.35, 0.35), -0.9, 0.9), dur: this.rr(0.6, 0.85), beat: 0.5, harm: 0.16,
          f1: midicps(d2m(piv, root, scale) + 12), f2: midicps(d2m(piv + 4, root, scale) + 12),
        });
      }
    }
  }
}
