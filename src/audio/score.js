// The soundtrack's long form: broadly ambient evolving textures with occasional spontaneous bouts
// of generative melody. Each climate era chooses an ensemble of two layers (from 13 distinct
// textures), and both the season/tide and the ecological state of the view (dormancy, basking in
// light, barren vastness, heat stress) shape how they breathe, swell, and thin out.
//
// Every world has its own music: its seed (ws) picks its opening key, mode, ensemble, overture,
// theme, progressions and phrasing. Within long eras, progressions and patterns evolve gently
// every ~30 bars so hours of listening stay fresh and non-repetitive.
//
// The 13 layers:
//   loops    incommensurate drifting single notes (Eno's 2/2), subtly shifting octave & timbre
//   circles  interlocking polyrhythmic figures from the reigning motif, mutating and breathing
//   piano    humanized felt piano with varied broken-chord voicings and breathing silences (Frahm)
//   dub      syncopated echoing chord stabs & sub swells dissolving into tape delay (Deepchord)
//   pad      detuned string chords swelling across bars with seasonal extensions
//   sonar    vast irregular pings and crystalline answers across stereo (loscil)
//   arp      echoing synth/bell arpeggios that bloom, turn, and climb with the tide (Althai)
//   pulse    muffled underwater heartbeat under evolving harmonic haze (Gas, Donato Dozzy)
//   hymn     slow voice-led chorale of glass, reed breath, or halo (Biosphere, Eno)
//   drift    non-looping sparse generative melodic murmurs across shifting timbres (Helios)
//   halo     luminous beating harmonic choir / analog veil with subtle flutter (CBL, Tim Hecker)
//   tides    long architectural crescendo-and-ebb chord vistas (Althai, Hauschka)
//   bells    prime-ratio crystalline chimes & plucked harmonics phasing in darkfield space (Snow Palms)

import { d2m, worldHash, STEP } from './conductor.js';
import { midicps } from './ugens.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const vibeAmp = (f) => Math.pow(f / 440, 0.8);

export const ENSEMBLE = [
  'loops', 'circles', 'piano', 'dub', 'pad', 'sonar', 'arp', 'pulse', 'hymn',
  'drift', 'halo', 'tides', 'bells',
];
const OPENINGS = [
  ['loops', 'sonar'], ['hymn', 'arp'], ['circles', 'pad'], ['loops', 'arp'],
  ['piano', 'hymn'], ['sonar', 'circles'], ['pad', 'arp'], ['hymn', 'pulse'],
  ['dub', 'loops'], ['piano', 'sonar'], ['circles', 'hymn'], ['arp', 'sonar'],
  ['halo', 'drift'], ['tides', 'bells'], ['halo', 'bells'], ['drift', 'pad'],
  ['tides', 'sonar'], ['bells', 'loops'], ['halo', 'piano'], ['drift', 'hymn'],
];
export const OVERTURES = ['swell', 'tape', 'bells', 'rise', 'felt', 'deep', 'halo', 'chime'];
export const THEMES = [
  [0, 2, 4, 1, 3], [4, 2, 3, 1, 0], [0, 4, 3, 2, 4], [2, 0, -1, 0, 4],
  [0, 1, 2, 4, 2], [4, 5, 4, 2, 1, 0], [0, -3, -1, 0, 2], [7, 4, 5, 2, 3],
  [0, 2, 0, 4, 3, 1], [2, 4, 7, 6, 4], [0, 3, 2, 5, 4], [4, 3, 0, 1, 2],
  [0, 4, 7, 6, 4, 2], [2, 5, 4, 2, 0], [-1, 0, 2, 4, 2], [4, 7, 5, 4, 2, 0],
  [0, 2, 5, 4, 1], [7, 6, 4, 2, 4], [0, -2, 0, 3, 2], [2, 4, 5, 7, 4],
];
// 16 ambient progressions (scale degrees above pivot) including modal, pedal, suspended & nostalgic arcs
const PROGS = [
  [0, 5, 3, 4], [0, 3, 5, 4], [0, -2, -4, -3], [0, 2, 5, 3],
  [0, 4, 5, 3], [0, -1, -3, -4], [0, 3, 1, 4], [0, 5, 1, 4],
  [0, 2, 3, -1], [0, -3, -2, 1], [0, 0, 3, 5], [0, 4, 2, 5],
  [0, -2, 1, 0], [0, 5, 4, 2], [0, 3, 4, -2], [0, 1, 4, 3],
];
const LOOP_P = [109, 131, 151, 173, 197, 223], LOOP_PAN = [-0.55, 0.48, -0.22, 0.65, 0.12, -0.72];
const LOOP_DEGS = [
  [0, 4, 9, 5, 8, 2], [0, 2, 4, 7, 9, 11], [4, 0, 7, 2, 9, 6],
  [0, 5, 3, 8, 10, 1], [2, 6, 4, 9, 0, 7], [0, 7, 4, 11, 2, 9],
  [0, 4, 7, 2, 11, 5], [2, 0, 4, 9, 7, 1],
];
const SONAR = [[4, 8], [2, 7], [4, 6], [0, 4], [7, 9], [2, 5], [6, 4], [9, 7], [0, 7], [4, 11], [2, 9]];
const CIRCLES_SETS = [
  [{ every: 2, len: 5, oct: 1, at: 0, pan: -0.35 }, { every: 3, len: 4, oct: 1, at: 0.35, pan: 0.4 }, { every: 8, len: 3, oct: -1, at: 0.6, pan: 0 }],
  [{ every: 3, len: 5, oct: 1, at: 0, pan: -0.45 }, { every: 4, len: 3, oct: 2, at: 0.3, pan: 0.45 }, { every: 8, len: 4, oct: -1, at: 0.55, pan: 0 }],
  [{ every: 2, len: 7, oct: 1, at: 0, pan: -0.3 }, { every: 5, len: 4, oct: 1, at: 0.35, pan: 0.38 }, { every: 12, len: 3, oct: -1, at: 0.5, pan: 0 }],
];
// richer piano patterns: [step, toneIndex] where toneIndex indexes chord tones [0, 2, 4, 7, 9, 11]
const PIANO_CALM = [
  [[0, 0], [8, 2]],
  [[0, 0], [10, 3]],
  [[0, 0], [6, 2], [12, 4]],
  [[0, 1], [8, 3]],
];
const PIANO_MID = [
  [[0, 0], [4, 1], [8, 2], [12, 1]],
  [[0, 0], [3, 2], [8, 3], [12, 4]],
  [[0, 0], [6, 1], [10, 2], [14, 3]],
  [[0, 0], [4, 2], [10, 4], [12, 2]],
];
const PIANO_FULL = [
  [[0, 0], [2, 1], [4, 2], [6, 3], [8, 2], [10, 1], [12, 2], [14, 1]],
  [[0, 0], [3, 1], [6, 2], [8, 4], [10, 3], [14, 2]],
  [[0, 0], [2, 2], [4, 3], [8, 4], [11, 2], [14, 1]],
];
const DUB_STEPS = [[4], [4, 10], [2, 10], [6, 14], [4, 12], [0, 10]];
const ARP_TONE = [0, 2, 4, 7, 9, 11];
const ARP_PATS = [
  [0, 1, 2, 3], [0, 1, 2, 3, 2, 1], [0, 2, 1, 3], [0, 3, 1, 2],
  [0, 2, 4, 1, 3], [3, 2, 0, 1], [0, 1, 3, 2, 4, 2], [0, 2, 4, 5, 3, 1],
  [4, 2, 0, 1, 3], [0, 1, 4, 2, 3, 5],
];
const RHYTHMS = [
  [4, 2, 2, 8], [3, 3, 2, 8], [2, 2, 4, 8], [6, 2, 4, 4],
  [2, 4, 2, 8], [4, 4, 2, 6], [3, 1, 4, 8], [2, 6, 2, 6],
  [6, 4, 2, 8], [4, 2, 4, 6], [2, 2, 6, 6], [5, 3, 4, 8],
];
// prime-ratio bell phases for the 'bells' layer (Snow Palms / darkfield crystal)
const BELL_PHASES = [
  { every: 5, oct: 2, min: 0.08, pan: -0.45, at: 0 },
  { every: 7, oct: 1, min: 0.25, pan: 0.42, at: 0.2 },
  { every: 11, oct: 2, min: 0.04, pan: 0.15, at: 0.5 },
];
const MELODY_LEADS = ['piano', 'bell', 'pluck', 'breath', 'cplx', 'duet'];
const MELODY_FORMS = ['sequence', 'answer', 'canon', 'fragments', 'ornament', 'bloom', 'wander'];

export function palette(name, prev = [], ws = 0) {
  if (!name || name === 'The First Tides') return OPENINGS[worldHash('ensemble', ws) % OPENINGS.length].slice();
  const free = ENSEMBLE.filter((l) => !prev.includes(l)), h = worldHash(name, ws), a = h % free.length;
  let b = (h >>> 8) % (free.length - 1); if (b >= a) b++;
  return [free[a], free[b]];
}

export class Score {
  constructor(cond) {
    this.c = cond; this.rnd = cond.rnd;
    this.I = 0.3;
    this.layers = [];
    this.reset();
    this.setEra(cond.era);
  }
  reset() {
    this.lastInterlude = -1e9; this.lastBout = -1e9; this.duckUntil = 0; this.reign = -1; this.peaked = false;
    this.landAt = null;
    this.at = null; this.barN = 0; this.s = this.c.step; this.k = 1; this.fast = false;
    this.nextBout = 48; // first spontaneous ambient melodic bout after ~48-90s
    this.driftDeg = 0; this.driftRest = 0;
  }
  rr(lo, hi) { return lo + (hi - lo) * this.rnd(); }
  pick(a) { return a[Math.floor(this.rnd() * a.length)]; }

  setEra(era) {
    const h = worldHash(era.name, this.c.ws);
    this.layers = palette(era.name, this.played || [], this.c.ws);
    this.played = this.layers;
    this.progIdx = (h >>> 4) % PROGS.length;
    this.prog = PROGS[this.progIdx];
    this.loopDef = ['glass', 'breath', 'halo', 'bell'][(h >>> 12) & 3];
    this.loopDeg = LOOP_DEGS[(h >>> 7) % LOOP_DEGS.length].slice();
    this.loopAt = LOOP_P.map(() => ({ next: null }));
    const s0 = (h >>> 11) % SONAR.length;
    this.calls = [0, 3, 5, 7].map((k) => SONAR[(s0 + k) % SONAR.length]); this.callN = 0;
    this.sonarP = 32 + 4 * ((h >>> 14) % 6);
    this.sonarDef = ['vibe', 'chime', 'bell'][(h >>> 21) % 3];
    this.arpPat = ARP_PATS[(h >>> 15) % ARP_PATS.length];
    this.arpDef = (h >>> 17) & 1 ? 'cplx' : 'bell';
    this.arpRatio = [1.5, 2, 2, 3][(h >>> 23) & 3];
    this.circleSet = CIRCLES_SETS[(h >>> 18) % CIRCLES_SETS.length];
    this.circleDef = ['vibe', 'chime', 'pluck'][(h >>> 20) % 3];
    this.dubPatIdx = (h >>> 16) % DUB_STEPS.length;
    this.hymnDef = ['glass', 'breath', 'halo'][(h >>> 19) % 3]; this.hymnV = null; this.hymnNext = null;
    this.haloNext = null; this.tidesNext = null; this.tidesPhase = 0;
    this.pulseNext = null;
    this.cells = null; this.sonarNext = null;
    this.driftDef = ['bell', 'piano', 'pluck', 'chime'][(h >>> 22) & 3];
    this.driftDeg = 0; this.driftRest = 0;
    this.evolveBar = 28 + ((h >>> 24) % 12);
    this.c.eng.set('ping', { fb: this.echo() });
  }

  echo() { return this.layers.includes('dub') || this.layers.includes('arp') || this.layers.includes('tides') ? 0.62 : 0.45; }

  theme() { const m = this.reigning(); return m ? m.seq : this.openTheme(); }
  openTheme() { return THEMES[worldHash('theme', this.c.ws) % THEMES.length]; }
  reigning() {
    let best = null;
    for (const e of this.c.field.slots.values()) if (e.v && (!best || e.pop > best.pop)) best = e;
    return best ? best.v.motif : null;
  }
  // pick a secondary living species in view/world for occasional melodic duets
  otherSpeciesTheme(exclude = null) {
    const list = [];
    for (const e of this.c.field.slots.values()) if (e.v && e.v.motif !== exclude && e.pop > 2) list.push(e.v.motif.seq);
    return list.length ? this.pick(list) : this.openTheme();
  }
  chord(deg, n = 3) { const c = this.c; return Array.from({ length: n }, (_, i) => d2m(deg + 2 * i, c.root, c.scale)); }

  bar(ts) {
    const c = this.c, end = ts + 16 * c.step;
    if (this.at == null || this.at < ts - 1) this.at = ts;
    while (this.at < end) { this.s = c.slow; this.sbar(this.at, this.barN++); this.at += 16 * this.s; }
  }
  sbar(ts, barN) {
    const c = this.c, W = c.world, fx = c.era.fx, sc = c.field.scene;
    this.k = clamp(this.s / STEP, 0.5, 1); this.fast = this.k < 0.8;
    const season = clamp(W.season ?? 0.55, 0.1, 1);
    // intensity follows tide, season, basking warmth, and recedes calmly when the view is dormant
    const rawTarget = clamp((W.tide - 0.08) / 0.82, 0, 1) * (0.72 + 0.35 * season) * (fx.dens || 1);
    const viewTarget = clamp(rawTarget * (1 - 0.5 * sc.dormant + 0.15 * sc.basking), 0.05, 1);
    this.I += (viewTarget - this.I) * 0.15;
    const I = this.I;
    if (c.switchAt != null) return;
    if (this.landAt != null && ts >= this.landAt && !c.lapse) { this.landAt = null; this.land(ts + 0.4); }

    // Mid-era evolution: every ~30 bars gently refresh progression, pattern & accent timbre so
    // long sessions never settle into a static loop
    if (barN > 0 && barN % this.evolveBar === 0) {
      this.progIdx = (this.progIdx + 1 + Math.floor(this.rnd() * 3)) % PROGS.length;
      this.prog = PROGS[this.progIdx];
      this.arpPat = this.pick(ARP_PATS);
      this.dubPatIdx = (this.dubPatIdx + 1) % DUB_STEPS.length;
      this.driftDef = this.pick(['bell', 'piano', 'pluck', 'chime']);
    }

    // Major interludes: new reign or high season crest
    const top = this.topSlot();
    if (top !== this.reign) {
      const first = this.reign < 0; this.reign = top;
      if (!first && top >= 0 && ts - this.lastInterlude > 150) this.interlude(ts + 2 * 16 * this.s);
    }
    if (I > 0.84 && !this.peaked) { this.peaked = true; if (ts - this.lastInterlude > 200) this.interlude(ts + 16 * this.s); }
    if (I < 0.58) this.peaked = false;

    // Occasional spontaneous bouts of generative melody (unhurried, broadly ambient, suppressed
    // during deep dormancy so stillness stays intact)
    if (ts >= this.nextBout && ts - this.lastInterlude > 55 && ts >= this.duckUntil && !this.fast && sc.dormant < 0.65) {
      if (this.rnd() < 0.32 + 0.25 * sc.basking) {
        this.bout(ts + 4 * this.s);
        this.nextBout = ts + 70 + 85 * this.rnd();
      } else {
        this.nextBout = ts + 20 + 25 * this.rnd();
      }
    }

    const L = (fx.level || 1) * (1 - 0.6 * c.field.z) * (ts < this.duckUntil ? 0.45 : 1);
    for (const name of this.layers) this[name](ts, barN, I, L);
  }
  topSlot() {
    let s = -1, p = 0;
    for (const [k, e] of this.c.field.slots) if (e.v && e.pop > p) { p = e.pop; s = k; }
    return s;
  }

  // ── ambient layers ─────────────────────────────────────────────────────────
  loops(ts, barN, I, L) {
    const c = this.c, s = this.s, end = ts + 16 * s, n = 2 + Math.round(4 * I);
    for (let i = 0; i < n; i++) {
      const lp = this.loopAt[i], P = LOOP_P[i] * s;
      if (lp.next == null || lp.next < ts - P) lp.next = ts + this.rnd() * P;
      for (; lp.next < end; lp.next += P) {
        if (lp.next < ts) continue;
        const oct = i === 4 && this.rnd() < 0.35 ? 24 : 12;
        const f = midicps(d2m(this.loopDeg[i], c.root, c.scale) + oct);
        const def = this.loopDef;
        if (def === 'bell') {
          c.at(lp.next, 'bell', { freq: f, amp: 0.052 * L * (0.7 + 0.3 * I), dec: 5.5, bright: 0.35 + 0.35 * clamp(c.world.light, 0, 1), ratio: 3, pan: LOOP_PAN[i], rev: 0.65, dly: 0.16 });
        } else if (def === 'halo') {
          c.at(lp.next, 'halo', { freq: f, amp: 0.044 * L * (0.7 + 0.3 * I), atk: 2.8, sus: 2.2, rel: 6.5, bright: 0.35 + 0.35 * clamp(c.world.light, 0, 1), grit: 0.15, pan: LOOP_PAN[i], rev: 0.68, dly: 0.14 });
        } else {
          c.at(lp.next, def, { freq: f, amp: (def === 'breath' ? 0.027 : 0.09) * L * (0.7 + 0.3 * I), atk: 2.5, sus: 2, rel: 7, glide: 0, bright: 0.35 + 0.35 * clamp(c.world.light, 0, 1), pan: LOOP_PAN[i], rev: 0.6, dly: 0.12 });
        }
        if (this.rnd() < 0.2) this.loopDeg[i] = clamp(this.loopDeg[i] + this.pick([-2, -1, 1, 2]), -2, 11);
      }
    }
  }

  circles(ts, barN, I, L) {
    const c = this.c, s = this.s, set = this.circleSet;
    if (!this.cells) {
      const th = this.theme();
      this.cells = set.map((v, i) => Array.from({ length: v.len }, (_, k) => (i === 2 ? [0, 4, -3, 2][k % 4] : i ? th[(th.length - 1 - k + th.length) % th.length] : th[k % th.length])));
    }
    // occasional breathing bar in calm water so circles ebb & regrow (Snow Palms)
    const restBar = I < 0.45 && barN % 6 === 5;
    for (let i = 0; i < set.length; i++) {
      const v = set[i], cell = this.cells[i];
      if (I < v.at || (restBar && i < 2)) continue;
      for (let k = 0; k < 16; k++) {
        const g = barN * 16 + k, every = v.every * (this.fast && i < 2 ? 2 : 1);
        if (g % every) continue;
        const idx = g / every;
        if (idx % v.len === 0 && this.rnd() < 0.14) { const j = Math.floor(this.rnd() * v.len); cell[j] = clamp(cell[j] + (this.rnd() < 0.5 ? -1 : 1), -3, 9); }
        const deg = cell[idx % v.len] + c.pivot, accent = idx % v.len === 0 ? 1 : 0.72, t = ts + k * s;
        if (i === 2) {
          c.at(t, 'strings', { freq: midicps(d2m(deg, c.root, c.scale) - 12), amp: 0.105 * L * accent, atk: 0.12, sus: 4 * s, rel: 1.2, bright: 0.3, pan: v.pan, rev: 0.4 });
        } else if (this.circleDef === 'chime') {
          const f = midicps(d2m(deg, c.root, c.scale) + 12 * v.oct);
          c.at(t, 'chime', { freq: f, amp: 0.068 * L * accent * (0.5 + 0.5 * I), dec: 2.0 * this.k, bright: 0.4 + 0.35 * I, mineral: 0.18, pan: v.pan, rev: 0.42, dly: 0.18 });
        } else if (this.circleDef === 'pluck') {
          const f = midicps(d2m(deg, c.root, c.scale) + 12 * v.oct);
          c.at(t, 'pluck', { freq: f, amp: 0.075 * L * accent * (0.5 + 0.5 * I), dec: 1.4 * this.k, bright: 0.35 + 0.4 * I, coef: 0.32, pan: v.pan, rev: 0.38, dly: 0.18 });
        } else {
          const f = midicps(d2m(deg, c.root, c.scale) + 12 * v.oct);
          c.at(t, 'vibe', { freq: f, amp: 0.085 * vibeAmp(f) * L * accent * (0.5 + 0.5 * I), dec: 2.2 * this.k, bright: 0.35 + 0.4 * I, trem: 4.5, depth: 0.25, pan: v.pan, rev: 0.35, dly: 0.15 });
        }
      }
    }
    if (I > 0.78 && barN % 2 === 0) c.at(ts, 'strings', { freq: midicps(d2m(c.pivot, c.root, c.scale) - 12), amp: 0.078 * L, atk: 2, sus: 16 * s, rel: 4, bright: 0.25, pan: 0, rev: 0.5 });
  }

  piano(ts, barN, I, L) {
    const c = this.c, s = this.s, ch = c.pivot + this.prog[(barN >> 1) % 4];
    const tones = [0, 2, 4, 7, 9, 11].map((d) => d2m(ch + d, c.root, c.scale));
    const human = () => (this.rnd() - 0.5) * 0.036;
    // intimate silence now and then (Nils Frahm breathing space)
    if (barN % 4 === 3 && I < 0.55 && this.rnd() < 0.45) return;
    if (barN % 2 === 0) c.at(ts + 0.01, 'piano', { freq: midicps(tones[0] - 12), amp: 0.105 * L, dec: 6.2, felt: 0.72, pan: -0.15, rev: 0.38, dly: 0.03 });
    const bank = I < 0.35 ? PIANO_CALM : (I < 0.68 || this.fast ? PIANO_MID : PIANO_FULL);
    const pat = bank[(barN + this.progIdx) % bank.length];
    for (const [k, tone] of pat) {
      if (k > 0 && this.rnd() < 0.14) continue; // gentle human omission
      c.at(ts + k * s + 0.02 + human(), 'piano', { freq: midicps(tones[tone % tones.length] + 12), amp: 0.165 * L * (k === 0 ? 1 : 0.78) * this.rr(0.82, 1), dec: 4.2 * this.k, felt: 0.68, pan: 0.12 + this.rr(-0.1, 0.1), rev: 0.38, dly: 0.05 });
    }
    if (I > 0.58 && barN % 2 === 1) {
      const th = this.theme();
      for (const k of this.fast ? [0] : [0, 8]) {
        if (this.rnd() < 0.25) continue;
        c.at(ts + k * s + 0.03 + human(), 'piano', { freq: midicps(d2m(th[(barN * 2 + k / 8) % th.length] + c.pivot, c.root, c.scale) + 24), amp: 0.14 * L, dec: 4.2 * this.k, felt: 0.55, pan: 0.25, rev: 0.42, dly: 0.08 });
      }
    }
  }

  dub(ts, barN, I, L) {
    const c = this.c, s = this.s;
    if (I < 0.32 && barN % 2) return;
    const steps = I < 0.62 ? [DUB_STEPS[this.dubPatIdx][0]] : DUB_STEPS[(this.dubPatIdx + (barN >> 2)) % DUB_STEPS.length];
    const ch = c.pivot + this.prog[(barN >> 2) % 4];
    const sweep = 0.5 + 0.5 * Math.sin(barN * 0.45);
    const voicing = barN % 4 === 0 ? [0, 2, 4, 6] : [0, 2, 4, 9];
    for (const k of steps) {
      if (this.rnd() < 0.15) continue;
      for (const d of voicing) {
        c.at(ts + k * s, 'strings', { freq: midicps(d2m(ch + d, c.root, c.scale)), amp: 0.12 * L, atk: 0.008, sus: 0.05, rel: 0.32 + 0.42 * I, bright: 0.14 + 0.28 * I * (0.5 + 0.5 * sweep), pan: (d - 4) * 0.1, rev: 0.38, dly: 0.58 });
      }
    }
    if (barN % 4 === 0) c.at(ts, 'sub', { freq: midicps(d2m(ch, c.root, c.scale) - 12), amp: 0.062 * L * (0.5 + 0.5 * I), atk: 0.3, sus: 1.5, rel: 2.5, bright: 0.2, rev: 0.25 });
  }

  pad(ts, barN, I, L) {
    const c = this.c, s = this.s, sc = c.field.scene;
    if (barN % 4) return;
    const ch = c.pivot + this.prog[(barN >> 2) % 4], dur = 64 * s;
    const season = clamp(c.world.season ?? 0.55, 0.1, 1);
    const notes = sc.dormant > 0.45 || season < 0.32
      ? [d2m(ch, c.root, c.scale) - 12, d2m(ch, c.root, c.scale), d2m(ch + 4, c.root, c.scale)] // open hollow fifths
      : [d2m(ch, c.root, c.scale) - 12, ...this.chord(ch), ...(I > 0.55 ? [d2m(ch + (barN % 8 === 0 ? 9 : 6), c.root, c.scale)] : [])];
    notes.forEach((m, i) => c.at(ts + i * 0.18, 'strings', { freq: midicps(m), amp: 0.068 * L * (0.35 + 0.65 * I), atk: 0.35 * dur, sus: 0.35 * dur, rel: 0.5 * dur, bright: 0.18 + 0.58 * I, pan: (i - 1.5) * 0.32, rev: 0.62 }));
  }

  sonar(ts, barN, I, L) {
    const c = this.c, s = this.s, end = ts + 16 * s, P = this.sonarP * s;
    if (this.sonarNext == null || this.sonarNext < ts - P) this.sonarNext = ts;
    for (; this.sonarNext < end; this.sonarNext += P * this.rr(0.88, 1.16)) {
      const t = this.sonarNext, [a, b] = this.calls[this.callN % this.calls.length], oct = this.callN % 5 === 4 ? 12 : 24;
      this.callN++;
      const f1 = midicps(d2m(a + c.pivot, c.root, c.scale) + oct), f2 = midicps(d2m(b + c.pivot, c.root, c.scale) + 24);
      const ansDelay = (18 + (this.callN % 3) * 6) * s;
      const playPing = (at, f, amp, pan) => {
        if (this.sonarDef === 'chime') c.at(at, 'chime', { freq: f, amp: amp * 0.9, dec: 4.2, bright: 0.45, mineral: 0.1, pan, rev: 0.65, dly: 0.45 });
        else if (this.sonarDef === 'bell') c.at(at, 'bell', { freq: f * 0.5, amp: amp * 1.1, dec: 4.5, bright: 0.4, ratio: 4, pan, rev: 0.62, dly: 0.45 });
        else c.at(at, 'vibe', { freq: f, amp: amp * vibeAmp(f), dec: 4, bright: 0.3, depth: 0, pan, rev: 0.6, dly: 0.45 });
      };
      playPing(t, f1, 0.06 * L, this.rr(0.15, 0.5));
      if (I > 0.45) playPing(t + ansDelay, f2, 0.045 * L, -this.rr(0.25, 0.55));
    }
  }

  arp(ts, barN, I, L) {
    const c = this.c, s = this.s, sc = c.field.scene;
    const every = I < 0.42 || this.fast || sc.dormant > 0.4 ? 4 : 2;
    const pat = this.arpPat;
    const ch = c.pivot + this.prog[(barN >> 1) % 4];
    const revDir = (barN >> 3) % 2 === 1;
    for (let k = 0; k < 16; k += every) {
      const idx = (barN * 16 + k) / every;
      if (this.rnd() < 0.16 + 0.25 * sc.dormant) continue;
      const pIdx = revDir ? (pat.length - 1 - (idx % pat.length)) : (idx % pat.length);
      const cyc = Math.floor(idx / pat.length), up = I > 0.68 && cyc % 4 >= 2 ? 12 : 0;
      const m = d2m(ch + ARP_TONE[pat[pIdx]], c.root, c.scale) + 12 + up;
      const amp = 0.072 * L * (0.45 + 0.55 * I) * (idx % pat.length === 0 ? 1 : 0.78);
      if (this.arpDef === 'bell') {
        c.at(ts + k * s, 'bell', { freq: midicps(m), amp: amp * 0.55, dec: 0.9 + 0.9 * (1 - I), bright: 0.3 + 0.5 * I, ratio: 3, pan: idx % 2 ? 0.38 : -0.38, rev: 0.48, dly: 0.5 });
      } else {
        c.at(ts + k * s, 'cplx', { freq: midicps(m), amp, ratio: this.arpRatio, index: 0.5 + 0.9 * I, fold: 0.9 + 0.8 * I,
          dec: 0.22 + 0.35 * (1 - I), bright: 0.25 + 0.6 * I, pan: idx % 2 ? 0.35 : -0.35, rev: 0.45, dly: 0.5 });
      }
    }
  }

  pulse(ts, barN, I, L) {
    const c = this.c, s = this.s, end = ts + 16 * s, P = 4 * s, sc = c.field.scene;
    if (this.pulseNext == null || this.pulseNext < ts - P) this.pulseNext = ts;
    const f = midicps(c.root - 12), beat = clamp((I - 0.28) / 0.5, 0, 1) * (1 - 0.7 * sc.dormant);
    for (; this.pulseNext < end; this.pulseNext += P) {
      if (beat > 0.02) c.at(this.pulseNext, 'wood', { freq: f, amp: 0.115 * L * beat, dec: 0.45, bright: 0.05, pan: 0, rev: 0.25 });
    }
    if (barN % 4 === 0) {
      const ch = c.pivot + this.prog[(barN >> 2) % 4], dur = 64 * s;
      const def = barN % 8 === 0 ? 'halo' : 'breath';
      [0, 4, 7].forEach((d, i) => c.at(ts + i * 0.22, def, { freq: midicps(d2m(ch + d, c.root, c.scale)), amp: (def === 'halo' ? 0.030 : 0.02) * L * (0.5 + 0.5 * I), atk: 0.4 * dur, sus: 0.3 * dur, rel: 0.6 * dur, glide: 0, bright: 0.32, grit: 0.18, pan: (i - 1) * 0.5, rev: 0.7, dly: 0.3 }));
    }
  }

  hymn(ts, barN, I, L) {
    const c = this.c, s = this.s, end = ts + 16 * s, P = 40 * s;
    if (this.hymnNext == null || this.hymnNext < ts - P) this.hymnNext = ts;
    for (; this.hymnNext < end; this.hymnNext += P) {
      const t = this.hymnNext, k = Math.round(t / P);
      const ch = c.pivot + this.prog[k % 4];
      const tones = [];
      const ext = I > 0.65 ? [0, 2, 4, 6] : [0, 2, 4];
      for (let o = -1; o <= 2; o++) for (const d of ext) tones.push(d2m(ch + d, c.root, c.scale) + 12 * o);
      if (!this.hymnV) this.hymnV = [c.root, c.root + 7, c.root + 12, c.root + 16];
      const n = I > 0.58 ? 4 : 3;
      for (let v = 0; v < n; v++) {
        const prev = this.hymnV[v];
        let best = tones[0];
        for (const m of tones) if (Math.abs(m - prev) < Math.abs(best - prev) || (Math.abs(m - prev) === Math.abs(best - prev) && this.rnd() < 0.5)) best = m;
        this.hymnV[v] = best;
        const def = this.hymnDef;
        const baseA = def === 'glass' ? 0.06 : def === 'halo' ? 0.036 : 0.022;
        c.at(t + v * 0.35, def, { freq: midicps(best), amp: baseA * L * (0.45 + 0.55 * I), atk: 0.4 * P, sus: 0.35 * P, rel: 0.7 * P, glide: 0,
          bright: 0.25 + 0.35 * I, grit: 0.16, pan: (v - 1.5) * 0.4, rev: 0.65, dly: 0.1 });
      }
    }
  }

  // NEW LAYER: non-looping sparse generative melodic murmurs (Helios / Eno / Frahm)
  drift(ts, barN, I, L) {
    const c = this.c, s = this.s;
    if (this.driftRest > 0) { this.driftRest--; return; }
    // a brief unhurried 2-4 note melodic fragment, then 1-3 bars of open ambient breathing room
    const count = this.fast ? 2 : 2 + Math.floor(this.rnd() * 3);
    const th = this.theme();
    let t = ts + this.rr(0, 4) * s;
    const def = this.driftDef, pan0 = this.rr(-0.45, 0.45);
    for (let i = 0; i < count; i++) {
      // blend smooth stepwise contour with intervals from the reigning motif
      const step = this.rnd() < 0.55 ? this.pick([-2, -1, 1, 2]) : (th[(barN + i) % th.length] - this.driftDeg);
      this.driftDeg = clamp(this.driftDeg + clamp(step, -3, 3), -2, 9);
      const m = d2m(this.driftDeg + c.pivot, c.root, c.scale) + (def === 'chime' ? 24 : 12);
      const pan = clamp(pan0 + (i - 1) * 0.14, -0.8, 0.8), a = (i === 0 ? 1 : 0.82) * L * (0.65 + 0.35 * I);
      if (def === 'piano') c.at(t, 'piano', { freq: midicps(m), amp: 0.15 * a, dec: 4.5 * this.k, felt: 0.72, pan, rev: 0.48, dly: 0.14 });
      else if (def === 'bell') c.at(t, 'bell', { freq: midicps(m), amp: 0.068 * a, dec: 3.8 * this.k, bright: 0.45 + 0.3 * I, ratio: 3, pan, rev: 0.52, dly: 0.22 });
      else if (def === 'pluck') c.at(t, 'pluck', { freq: midicps(m), amp: 0.075 * a, dec: 1.8 * this.k, bright: 0.55, coef: 0.28, pan, rev: 0.48, dly: 0.24 });
      else c.at(t, 'chime', { freq: midicps(m), amp: 0.062 * a, dec: 3.0 * this.k, bright: 0.6, mineral: 0.12, pan, rev: 0.58, dly: 0.25 });
      t += this.pick([2, 3, 4, 6]) * s;
    }
    this.driftRest = this.fast ? 2 : (I < 0.4 ? 2 : 1) + Math.floor(this.rnd() * 2);
  }

  // NEW LAYER: luminous evolving harmonic choir / analog veil (CBL Exosphere / Tim Hecker)
  halo(ts, barN, I, L) {
    const c = this.c, s = this.s, end = ts + 16 * s, P = 48 * s;
    if (this.haloNext == null || this.haloNext < ts - P) this.haloNext = ts;
    for (; this.haloNext < end; this.haloNext += P) {
      const t = this.haloNext, k = Math.round(t / P), ch = c.pivot + this.prog[k % 4];
      const sc = c.field.scene, grit = clamp(0.16 + 0.45 * sc.hot + 0.25 * c.field.recentDrama, 0.12, 0.78);
      const voicings = I > 0.6 ? [0, 4, 7, 9] : [0, 4, 7];
      voicings.forEach((d, i) => {
        const m = d2m(ch + d, c.root, c.scale) + (i === 0 ? 0 : 12);
        c.at(t + i * 0.45, 'halo', { freq: midicps(m), amp: 0.036 * L * (0.45 + 0.55 * I), atk: 0.38 * P, sus: 0.34 * P, rel: 0.65 * P,
          bright: 0.32 + 0.48 * I + 0.2 * sc.basking, grit, pan: (i - 1.5) * 0.42, rev: 0.72, dly: 0.15 });
      });
    }
  }

  // NEW LAYER: architectural crescendo-and-ebb chord vistas (Althai Biogenesis / Hauschka)
  tides(ts, barN, I, L) {
    const c = this.c, s = this.s;
    if (barN % 4 === 0) {
      const ch = c.pivot + this.prog[(barN >> 2) % 4], dur = 64 * s;
      // 16-bar breathing arc: quiet -> crest -> ebb
      const arc = 0.35 + 0.65 * Math.sin(((barN % 16) / 16) * Math.PI);
      c.at(ts, 'sub', { freq: midicps(d2m(ch, c.root, c.scale) - 12), amp: 0.062 * L * arc, atk: 0.3 * dur, sus: 0.35 * dur, rel: 0.5 * dur, bright: 0.25 * arc, rev: 0.3 });
      [0, 4, 9].forEach((d, i) => {
        c.at(ts + i * 0.3, 'halo', { freq: midicps(d2m(ch + d, c.root, c.scale) + 12), amp: 0.034 * L * arc * (0.5 + 0.5 * I), atk: 0.35 * dur, sus: 0.3 * dur, rel: 0.55 * dur, bright: 0.28 + 0.55 * arc * I, grit: 0.2, pan: (i - 1) * 0.45, rev: 0.68, dly: 0.18 });
      });
    }
    // near the crest of the arc, weave delicate echoing bell/chime arpeggios
    const arcBar = barN % 16;
    if (arcBar >= 4 && arcBar <= 10 && !this.fast && I > 0.35) {
      const ch = c.pivot + this.prog[(barN >> 2) % 4];
      const crest = Math.sin(((arcBar - 3) / 9) * Math.PI);
      for (const k of [0, 6, 10]) {
        if (this.rnd() < 0.3) continue;
        const d = ARP_TONE[(barN + k) % ARP_TONE.length];
        c.at(ts + k * s, 'bell', { freq: midicps(d2m(ch + d, c.root, c.scale) + 24), amp: 0.042 * L * crest, dec: 2.6 * this.k, bright: 0.45 + 0.35 * crest, ratio: 3, pan: k === 6 ? 0.4 : -0.35, rev: 0.55, dly: 0.4 });
      }
    }
  }

  // NEW LAYER: prime-ratio crystalline chimes & plucked harmonics (Snow Palms / Oblivion darkfield)
  bells(ts, barN, I, L) {
    const c = this.c, s = this.s, th = this.theme(), sc = c.field.scene;
    for (let i = 0; i < BELL_PHASES.length; i++) {
      const ph = BELL_PHASES[i];
      if (I < ph.at || (this.fast && i === 2)) continue;
      const every = ph.every * (this.fast ? 2 : 1);
      for (let k = 0; k < 16; k++) {
        const g = barN * 16 + k;
        if (g % every) continue;
        if (this.rnd() < 0.22 + 0.3 * sc.dormant) continue;
        const idx = Math.floor(g / every);
        const deg = th[idx % th.length] + c.pivot + (i === 2 ? 4 : 0);
        const m = d2m(deg, c.root, c.scale) + 12 * ph.oct;
        const t = ts + k * s;
        if (i === 1 && idx % 3 === 0) {
          c.at(t, 'pluck', { freq: midicps(m), amp: 0.072 * L * (0.55 + 0.45 * I), dec: 1.8 * this.k, bright: 0.5 + 0.3 * I, coef: 0.24, pan: ph.pan, rev: 0.52, dly: 0.25 });
        } else {
          c.at(t, 'chime', { freq: midicps(Math.min(m, 96)), amp: 0.062 * L * (0.5 + 0.5 * I), dec: 2.8 * this.k, bright: 0.5 + 0.35 * I, mineral: ph.min, pan: ph.pan + this.rr(-0.15, 0.15), rev: 0.58, dly: 0.28 });
        }
      }
    }
  }

  // ── generative melody engine: interludes & spontaneous melodic bouts ────────
  // Plays one melodic note on the chosen lead ensemble (`piano`, `bell`, `pluck`, `breath`, `cplx`)
  melodyNote(lead, t, midi, lenS, amp, pan, isLast) {
    const c = this.c, dec = isLast ? 5.8 : 3.8;
    if (lead === 'piano') {
      c.at(t, 'piano', { freq: midicps(midi), amp: amp * 1.0, dec, felt: 0.55, pan, rev: 0.42, dly: 0.08 });
    } else if (lead === 'bell') {
      c.at(t, 'bell', { freq: midicps(midi), amp: amp * 0.34, dec: dec * 0.9, bright: 0.52, ratio: 3, pan, rev: 0.48, dly: 0.22 });
    } else if (lead === 'pluck') {
      c.at(t, 'pluck', { freq: midicps(midi), amp: amp * 0.40, dec: Math.min(2.6, dec * 0.55), bright: 0.62, coef: 0.22, pan, rev: 0.45, dly: 0.24 });
    } else if (lead === 'breath') {
      c.at(t, 'breath', { freq: midicps(midi), amp: amp * 0.17, atk: Math.min(0.45, lenS * 0.35), sus: lenS * 0.45, rel: 1.8, glide: this.pick([0, 0.025, -0.025]), bright: 0.48, pan, rev: 0.55, dly: 0.14 });
    } else { // cplx echoing synth lead
      c.at(t, 'cplx', { freq: midicps(midi), amp: amp * 0.34, ratio: 2, index: 0.85, fold: 1.15, dec: isLast ? 0.9 : 0.42, bright: 0.55, pan, rev: 0.48, dly: 0.42 });
    }
  }

  // Varied ambient cadences so melodies never end with the same 3-2-1 cliché
  cadenceFor(home) {
    const k = Math.floor(this.rnd() * 6);
    if (k === 0) return [home + 2, home + 4];           // open fifth suspension
    if (k === 1) return [home + 2, home + 4, home + 7]; // rising wonder
    if (k === 2) return [home + 3, home + 2, home];     // plagal settle
    if (k === 3) return [home + 4, home + 5, home + 4]; // hovering modal suspension
    if (k === 4) return [home + 2, home + 1, home];     // classic stepwise settle
    return [home - 1, home];                            // quiet minimal resolution
  }

  // Full melodic interlude (new reign, season peak, era arrival, or overture landing).
  // `opts.lead` may pin the instrument (e.g., 'piano' for overture landing).
  interlude(t0, theme = this.theme(), motif = this.reigning(), s = this.s, opts = {}) {
    const c = this.c, L = (c.era.fx.level || 1) * (1 - 0.3 * c.field.z);
    const th = theme.slice(0, Math.min(6, theme.length));
    let r = this.pick(RHYTHMS);
    if (motif && motif.notes.length >= 2 && this.rnd() < 0.7) {
      const ds = motif.notes.slice(0, th.length).map((nt) => nt.dur), lo = Math.min(...ds);
      r = ds.map((d) => clamp(Math.round((2 * d) / lo), 2, 8));
    }
    const lead = opts.lead || this.pick(MELODY_LEADS);
    const form = this.pick(MELODY_FORMS);
    const cad = this.cadenceFor(th[0]);
    const stepShift = this.pick([1, 2, -1, -2, 4]);
    let phrases;
    if (form === 'answer') {
      phrases = [th, [...th].reverse().map((d) => d + 1), th.slice(0, Math.min(4, th.length)).map((d) => d + 4), cad];
    } else if (form === 'fragments') {
      const a = th.slice(0, 3), b = th.slice(-3);
      phrases = [a, a.map((d) => d + 2), b.map((d) => d + 4), cad];
    } else if (form === 'ornament') {
      const orn = [];
      th.forEach((d, i) => { orn.push(d); if (i < th.length - 1 && Math.abs(th[i + 1] - d) >= 2) orn.push(Math.round((d + th[i + 1]) / 2)); });
      phrases = [th, orn.slice(0, 6), th.map((d) => 2 * th[0] - d), cad];
    } else if (form === 'bloom') {
      phrases = [th.slice(0, 2), th.slice(0, 4), [...th, th[0] + 4, th[0] + 7].slice(0, 6), cad];
    } else if (form === 'wander') {
      const mk = (len, start) => { let cur = start; return Array.from({ length: len }, () => (cur = clamp(cur + this.pick([-2, -1, 1, 2, 3, -3]), -2, 10))); };
      phrases = [th, mk(4, th[th.length - 1]), mk(5, th[0] + 2), cad];
    } else { // sequence or canon
      phrases = [th, th.map((d) => d + stepShift), th.slice(0, Math.min(4, th.length)).map((d) => 2 * th[0] - d), cad];
    }

    const bassSets = [[0, 3, 5, 0], [0, 4, 3, 0], [0, -2, 3, 0], [0, 5, 4, 0], [0, 2, 5, 4]];
    const bassDeg = this.pick(bassSets);
    const dyn = form === 'bloom' ? [0.58, 0.82, 1.08, 0.72] : [0.75, 0.92, 1.0, 0.72];
    const leadA = lead === 'duet' ? this.pick(['piano', 'bell', 'pluck']) : lead;
    const leadB = lead === 'duet' ? this.pick(['bell', 'chime', 'breath', 'cplx'].filter((x) => x !== leadA)) : null;
    const otherTh = lead === 'duet' ? this.otherSpeciesTheme(motif) : null;
    const canonLag = this.pick([2, 3, 4]), canonOct = this.pick([12, 7]);
    const canonDef = this.pick(['vibe', 'chime', 'bell']);

    let t = t0;
    phrases.forEach((ph, pi) => {
      const activePh = lead === 'duet' && pi === 1 && otherTh ? otherTh.slice(0, 4) : ph;
      const curLead = lead === 'duet' && pi % 2 === 1 ? (leadB === 'chime' ? 'bell' : leadB) : leadA;
      const pan = lead === 'duet' ? (pi % 2 === 0 ? -0.28 : 0.3) : 0.14;
      // harmonic foundation under each phrase
      const bm = d2m(c.pivot + bassDeg[pi % bassDeg.length], c.root, c.scale) - 12;
      if (curLead === 'piano') {
        c.at(t, 'piano', { freq: midicps(bm), amp: 0.13 * L * dyn[pi], dec: 7, felt: 0.7, pan: -0.2, rev: 0.4, dly: 0.03 });
      } else {
        c.at(t, 'sub', { freq: midicps(bm), amp: 0.052 * L * dyn[pi], atk: 0.4, sus: 2.2, rel: 3.5, bright: 0.25, rev: 0.35 });
        if (form === 'bloom' && pi === 2) {
          c.at(t + 0.15, 'halo', { freq: midicps(bm + 19), amp: 0.036 * L, atk: 1.8, sus: 2.0, rel: 4.5, bright: 0.65, grit: 0.18, pan: -0.35, rev: 0.7 });
        }
      }
      activePh.forEach((d, k) => {
        const last = k === activePh.length - 1;
        const len = last ? (form === 'fragments' ? 10 : 8) : r[k % r.length];
        const m = d2m(d + c.pivot, c.root, c.scale) + 12;
        const tj = t + (this.rnd() - 0.5) * 0.04;
        this.melodyNote(curLead, tj, m, len * s, 0.28 * L * dyn[pi] * (last ? 0.85 : 1), pan, last);
        if (form === 'canon' && pi < 3) {
          const f = midicps(m + canonOct);
          if (canonDef === 'chime') c.at(t + canonLag * s, 'chime', { freq: f, amp: 0.055 * L * dyn[pi], dec: 2.6, bright: 0.48, mineral: 0.12, pan: -0.32, rev: 0.52, dly: 0.22 });
          else if (canonDef === 'bell') c.at(t + canonLag * s, 'bell', { freq: f, amp: 0.068 * L * dyn[pi], dec: 2.8, bright: 0.4, ratio: 3, pan: -0.32, rev: 0.5, dly: 0.22 });
          else c.at(t + canonLag * s, 'vibe', { freq: f, amp: 0.07 * vibeAmp(f) * L * dyn[pi], dec: 2.5, bright: 0.3, trem: 4, depth: 0.2, pan: -0.3, rev: 0.45, dly: 0.2 });
        }
        t += len * s;
      });
      if (form === 'fragments' && pi < 3) t += 4 * s; // airy pause between fragments
    });
    this.lastInterlude = t0; this.duckUntil = t;
  }

  // Short spontaneous bout of random melody (1-2 airy phrases, gentle and unhurried, never
  // hijacking the ambient bed — gives long sessions those magical unexpected melodic moments)
  bout(t0) {
    const c = this.c, s = this.s, L = (c.era.fx.level || 1) * (1 - 0.35 * c.field.z);
    const lead = this.pick(['bell', 'piano', 'pluck', 'breath', 'cplx']);
    const th = this.rnd() < 0.5 ? this.theme() : this.otherSpeciesTheme();
    const len = 3 + Math.floor(this.rnd() * 4);
    let cur = th[0] ?? 0;
    const notes = [];
    for (let i = 0; i < len; i++) {
      if (i > 0) cur = clamp(cur + (this.rnd() < 0.5 ? (th[i % th.length] - th[(i - 1) % th.length]) : this.pick([-2, -1, 1, 2, 4])), -2, 10);
      notes.push(cur);
    }
    const r = this.pick(RHYTHMS), pan = this.rr(-0.35, 0.35);
    let t = t0;
    notes.forEach((d, k) => {
      const last = k === notes.length - 1, st = last ? 8 : r[k % r.length];
      const m = d2m(d + c.pivot, c.root, c.scale) + 12;
      this.melodyNote(lead, t + this.rr(-0.02, 0.02), m, st * s, 0.2 * L * (last ? 0.8 : 1), pan, last);
      t += st * s;
    });
    // half the time, a distant soft echo-answer on chime or glass across stereo
    if (this.rnd() < 0.55) {
      const ans = notes.slice(-2);
      t += 3 * s;
      ans.forEach((d, k) => {
        const m = d2m(d + c.pivot, c.root, c.scale) + 24;
        c.at(t + k * 4 * s, 'chime', { freq: midicps(Math.min(m, 96)), amp: 0.055 * L, dec: 3.2, bright: 0.55, mineral: 0.1, pan: -pan, rev: 0.65, dly: 0.28 });
      });
    }
    this.lastBout = t0;
  }

  // ── a change of era ────────────────────────────────────────────────────────
  bridge(ts, nx, root, scale, until) {
    const c = this.c, old = new Set(c.scale.map((x) => (x + c.root) % 12));
    this.landAt = null;
    for (const [i, m] of [c.root - 24, c.root - 12, d2m(4, c.root, c.scale) - 12, d2m(1, c.root, c.scale), d2m(2, c.root, c.scale)].entries()) {
      c.at(ts + i * 0.02, 'piano', { freq: midicps(m), amp: 0.2, dec: 9, felt: 0.35, pan: (i - 2) * 0.2, rev: 0.95, dly: 0.1 });
    }
    c.setAt(ts, 'fdn', { decay: 18 }); c.setAt(until, 'fdn', { decay: 9 });
    let best = 4, score = -1;
    for (const d of [4, 3, 5, 1, 2, 6]) {
      const n = [0, 2, 4].filter((i) => old.has((d2m(d + i, root, scale) % 12 + 12) % 12)).length;
      if (n > score) { score = n; best = d; }
    }
    const t1 = ts + 4, T = until - t1;
    [d2m(best, root, scale) - 12, ...[0, 2, 4].map((i) => d2m(best + i, root, scale))].forEach((m, i) => {
      c.at(t1 + i * 0.3, 'strings', { freq: midicps(m), amp: 0.13, atk: 0.8 * T, sus: 0.2 * T, rel: 9, bright: 0.7, pan: (i - 1.5) * 0.35, rev: 0.6 });
    });
    this.layers = [];
  }

  // ── the opening of a world ─────────────────────────────────────────────────
  overture(ts, form = OVERTURES[worldHash('overture', this.c.ws) % OVERTURES.length]) {
    const c = this.c, T = 10, th = this.openTheme(), tonic = [c.root - 12, ...this.chord(0)];
    const hall = () => { c.setAt(ts, 'fdn', { decay: 18 }); c.setAt(ts + T, 'fdn', { decay: 9 }); c.hallUntil = ts + T; c.fdnDecay = null; };
    const lowChord = (amp) => [c.root - 24, c.root - 12, d2m(4, c.root, c.scale) - 12, d2m(2, c.root, c.scale)].forEach((m, i) => {
      c.at(ts + i * 0.02, 'piano', { freq: midicps(m), amp, dec: 9, felt: 0.35, pan: (i - 1.5) * 0.2, rev: 0.95, dly: 0.1 });
    });
    const swell = (t1, amp, bright) => tonic.forEach((m, i) => {
      c.at(t1 + i * 0.3, 'strings', { freq: midicps(m), amp, atk: 0.7 * (ts + T - t1), sus: 0.3 * (ts + T - t1), rel: 12, bright, pan: (i - 1.5) * 0.35, rev: 0.6 });
    });
    const note = (k) => d2m(th[k % th.length], c.root, c.scale);
    hall();
    if (form === 'swell') {
      lowChord(0.18); swell(ts + 1.5, 0.12, 0.6);
    } else if (form === 'tape') {
      lowChord(0.12);
      for (let k = 0; k < 4; k++) c.at(ts + 1 + 2.1 * k, 'glass', { freq: midicps(note(k) + 12), amp: 0.11, atk: 1.6, sus: 2.5, rel: 7, glide: 0, bright: 0.5, pan: [-0.5, 0.45, -0.15, 0.6][k], rev: 0.7, dly: 0.15 });
      swell(ts + 4, 0.07, 0.4);
    } else if (form === 'bells') {
      let t = ts + 0.4, dt = 0.62;
      for (let k = 0; k < 15; k++, t += dt, dt *= 0.95) { const f = midicps(note(k) + 12 + (k >= 10 ? 12 : 0)); c.at(t, 'vibe', { freq: f, amp: 0.095 * vibeAmp(f) * (0.45 + 0.04 * k), dec: 2.6, bright: 0.4, trem: 4.5, depth: 0.25, pan: k % 2 ? 0.35 : -0.35, rev: 0.45, dly: 0.25 }); }
      swell(ts + 3, 0.09, 0.5);
    } else if (form === 'rise') {
      for (let k = 0; k < 12; k++) {
        const m = d2m([0, 2, 4][k % 3] + c.scale.length * Math.floor(k / 3), c.root, c.scale);
        c.at(ts + 0.3 + k * 0.42, 'cplx', { freq: midicps(m), amp: 0.05 + 0.006 * k, ratio: 2, index: 0.5 + 0.08 * k, fold: 1 + 0.06 * k, dec: 0.5, bright: 0.3 + 0.05 * k, pan: k % 2 ? 0.4 : -0.4, rev: 0.5, dly: 0.45 });
      }
      c.at(ts + 5.4, 'glass', { freq: midicps(d2m(4, c.root, c.scale) + 24), amp: 0.08, atk: 1.2, sus: 3, rel: 6, glide: 0, bright: 0.6, pan: 0, rev: 0.7, dly: 0.2 });
      swell(ts + 2, 0.1, 0.6);
    } else if (form === 'felt') {
      c.at(ts, 'piano', { freq: midicps(c.root - 12), amp: 0.14, dec: 9, felt: 0.85, pan: -0.1, rev: 0.5, dly: 0.03 });
      [0, 2, 4, 7, 4, 9].forEach((d, k) => c.at(ts + 1.2 + k * 1.15 + this.rr(-0.05, 0.05), 'piano', { freq: midicps(d2m(d, c.root, c.scale) + 12), amp: 0.17 * (k === 3 ? 1 : 0.8), dec: 6, felt: 0.8, pan: 0.15, rev: 0.45, dly: 0.05 }));
    } else if (form === 'halo') { // luminous analog harmonic vista (CBL / Biosphere)
      c.at(ts, 'sub', { freq: midicps(c.root - 12), amp: 0.10, atk: 3, sus: 4, rel: 8, bright: 0.25, rev: 0.4 });
      [0, 4, 7, 9].forEach((d, i) => c.at(ts + 0.5 + i * 0.9, 'halo', { freq: midicps(d2m(d, c.root, c.scale) + 12), amp: 0.055, atk: 3.5, sus: 3, rel: 9, bright: 0.65, grit: 0.18, pan: (i - 1.5) * 0.4, rev: 0.75, dly: 0.2 }));
    } else if (form === 'chime') { // crystalline darkfield opening (Oblivion / Snow Palms)
      c.at(ts, 'sub', { freq: midicps(c.root - 12), amp: 0.085, atk: 2, sus: 3, rel: 8, bright: 0.2, rev: 0.4 });
      for (let k = 0; k < 8; k++) c.at(ts + 0.6 + k * 0.95, 'chime', { freq: midicps(note(k) + (k >= 5 ? 24 : 12)), amp: 0.085, dec: 4.0, bright: 0.7, mineral: 0.08, pan: (k % 2 ? 0.45 : -0.45) * (0.4 + 0.08 * k), rev: 0.72, dly: 0.3 });
      swell(ts + 3.5, 0.075, 0.45);
    } else { // 'deep'
      c.setAt(ts, 'ping', { fb: 0.72 }); c.setAt(ts + T, 'ping', { fb: this.echo() });
      for (const t of [ts + 0.2, ts + 3.4, ts + 5.0]) for (const d of [0, 2, 4, 6]) {
        c.at(t, 'strings', { freq: midicps(d2m(d, c.root, c.scale)), amp: 0.12, atk: 0.008, sus: 0.06, rel: 0.8, bright: 0.3, pan: (d - 3) * 0.15, rev: 0.45, dly: 0.75 });
      }
      c.at(ts + 1, 'wave', { amp: 0.3, dur: 8, bright: 0.4, pan: 0, rev: 0.5 });
      swell(ts + 4, 0.08, 0.4);
    }
    this.landAt = ts + T; this.lastInterlude = ts;
  }
  land(ts) {
    const c = this.c;
    [c.root - 12, ...this.chord(0)].forEach((m, i) => {
      c.at(ts + i * 0.2, 'strings', { freq: midicps(m), amp: 0.08, atk: 3, sus: 5, rel: 10, bright: 0.45, pan: (i - 1.5) * 0.35, rev: 0.6 });
    });
    this.interlude(ts + 1, this.theme(), this.reigning(), STEP / (1 + 0.06 * c.warm), { lead: 'piano' });
  }

  arrive(ts, era) {
    const c = this.c;
    [c.root - 12, ...this.chord(0)].forEach((m, i) => {
      c.at(ts + i * 0.2, 'strings', { freq: midicps(m), amp: 0.12, atk: 3, sus: 5, rel: 12, bright: 0.5, pan: (i - 1.5) * 0.35, rev: 0.6 });
    });
    this.setEra(era);
    this.interlude(ts + 2 * 16 * this.s);
  }
}
