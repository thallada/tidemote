// The conductor keeps the soundtrack's time and harmony: the pulse (following the simulation's
// speed), the climate era's mode and root, the pivot, the sea, the waves, the drone, seasonal &
// tidal breath, weather textures (rain, frost, drought) and view-responsive acoustic atmospheres
// (dormant stasis vs sunlit basking vs barren vastness). Runs inside the AudioWorklet; times are
// in seconds of audio rendered.

import { BS, midicps } from './ugens.js';
import { Field } from './field.js';
import { Score } from './score.js';
import { HandSound } from './handsound.js';
import { eraTheme } from '../eras.js';

export const STEP = 0.18; // one sixteenth: tidemote's soundtrack pulse
// offscreen rain, as if heard from under the surface: a dark hiss (its level, center, width and gusts' depth), and
// the drops beyond the view a bar holds in full rain (their level, low ring, impact click and reverb); the drops about
// as loud as the patter they replaced, the hiss well under them
export const RAIN = { hiss: 0.007, hissHz: 2000, hissRq: 2.5, gust: 0.2, drops: 6, drop: 0.025, dropHz: 1700, click: 0.03, wet: 0.9 };
// the layer of the viewer's mix (Engine.groups) that what each message schedules belongs to
const MSG_LAYER = { listen: 'cells', slots: 'cells', hand: 'tools', reset: 'water', open: 'water' };

export const MODES = {
  lydian:     [[0, 2, 4, 6, 7, 9, 11], [0, 0, -2, -3]],
  dorian:     [[0, 2, 3, 5, 7, 9, 10], [0, 0, -1, -4]],
  aeolian:    [[0, 2, 3, 5, 7, 8, 10], [0, 0, -2, -1]],
  mixolydian: [[0, 2, 4, 5, 7, 9, 10], [0, 0, -1, -4]],
  phrygian:   [[0, 1, 3, 5, 7, 8, 10], [0, 0, 1, -2]],
  penta:      [[0, 2, 4, 7, 9],        [0, 0, -1, 1]],
  ionian:     [[0, 2, 4, 5, 7, 9, 11], [0, 0, 3, -2]],
  lyddom:     [[0, 2, 4, 6, 7, 9, 10], [0, 0, 1, 0]],
  minpenta:   [[0, 3, 5, 7, 10],       [0, 0, -1, 2]],
  sus:        [[0, 2, 5, 7, 9],        [0, 0, 1, -2]],
  maj6:       [[0, 2, 4, 7, 9, 11],    [0, 0, -2, -1]],
};
const MODE_OF = {
  warm: 'ionian', cold: 'lyddom', bright: 'lydian', dim: 'aeolian', low: 'phrygian',
  flood: 'mixolydian', calm: 'penta', shift: 'dorian', bloom: 'maj6', lean: 'minpenta',
  hunt: 'phrygian', graze: 'dorian', scavenge: 'phrygian', radiate: 'lyddom',
  recover: 'sus', reign: 'dorian',
};
const FX_OF = {
  bright: { glint: 1.8, bright: 1.25 }, cold: { glint: 1.4, dens: 0.8 }, flood: { tide: 1.4 },
  shift: { dens: 0.85, gyre: 2 }, calm: { dens: 0.65 }, hunt: { dens: 1.25 },
  dim: { bright: 0.6, sea: 1.5 }, bloom: { bloom: 1.3 }, recover: { bloom: 1.15, dens: 0.85 },
  low: { shift: 5 }, radiate: { gyre: 3 }, lean: { level: 0.7, dens: 0.6 },
  scavenge: { bright: 0.8, dens: 0.9 }, warm: { bloom: 1.1, dens: 1.1 },
};
// all 12 chromatic keys across a warm baritone register so worlds and eras never feel stuck in one key
const ROOTS = [43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54];
const OPEN_MODES = ['lydian', 'dorian', 'mixolydian', 'penta', 'ionian', 'aeolian', 'lyddom', 'minpenta', 'sus', 'maj6'];
export const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export const worldHash = (name, ws = 0) => hashStr(`${name}#${ws >>> 0}`);

export function eraMusic(name, prevRoot, ws = 0) {
  const th = eraTheme(name);
  if (!th) {
    const h = worldHash('The First Tides', ws);
    return { name: name || 'The First Tides', mode: OPEN_MODES[h % OPEN_MODES.length], root: ROOTS[(h >>> 8) % ROOTS.length], fx: {} };
  }
  const roots = ROOTS.filter((r) => r !== prevRoot), h = worldHash(name, ws);
  return { name, mode: MODE_OF[th.tone] || OPEN_MODES[(h >>> 8) % OPEN_MODES.length], root: roots[h % roots.length], fx: FX_OF[th.theme] || {} };
}

export const d2m = (deg, root, scale) => {
  const sd = Math.round(deg), acc = Math.round((deg - sd) * 10 * 1e6) / 1e6;
  const n = scale.length, o = Math.floor(sd / n);
  return root + scale[((sd % n) + n) % n] + 12 * o + acc;
};
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export function noteParams(v, midi, dur, amp, o) {
  const { light, td, dim, wet, rr } = o, warm = o.warm || 0;
  const ring = warm < 0 ? 1 - 0.4 * warm : 1 - 0.1 * warm;
  let p;
  switch (v.mat) {
    case 'cplx': p = { freq: midicps(midi), amp: amp * rr(0.7, 1), ratio: v.ratio, index: v.index * (0.5 + td), fold: v.fold * (0.6 + 0.6 * light),
      dec: (0.12 + 0.25 * v.dec) * (dur > 0.3 ? 1.5 : 1), bright: v.bright * (0.4 + 0.6 * light) * dim, rev: wet(0.22), dly: 0.12 }; break;
    case 'tine': p = { freq: midicps(midi), amp: amp * rr(0.7, 1), dec: (0.8 + v.dec) * ring, bright: v.bright * dim, rev: wet(0.28), dly: 0.14 }; break;
    case 'swell': p = { freq: midicps(midi), amp: amp * 0.7, ratio: v.ratio, index: v.index * 0.7, fold: v.fold * 0.6, atk: dur * 0.45, hold: dur * 0.5, rel: dur * 2,
      bright: Math.min(0.6, v.bright * (0.25 + 0.5 * light)) * dim, rev: wet(0.35), dly: 0.06 }; break;
    case 'breath': p = { freq: midicps(midi), amp, atk: dur * 0.5, sus: dur * 0.4, rel: dur * 1.5, bright: v.bright * 0.6 * dim, glide: [0, 0.03, -0.03][Math.min(2, Math.floor(rr(0, 3)))], rev: wet(0.4), dly: 0.08 }; break;
    case 'glass': p = { freq: midicps(midi), amp, atk: dur * 0.4, sus: dur * 0.6, rel: dur * 1.6 * ring, bright: Math.min(1.2, v.bright * (0.5 + light)) * dim, rev: wet(0.5), dly: 0.04 }; break;
    case 'pluck': p = { freq: midicps(midi), amp: amp * rr(0.75, 1), dec: (0.35 + 0.8 * v.dec) * (dur > 0.5 ? 1.4 : 1), bright: v.bright * dim,
      coef: 0.12 + 0.45 * (1 - v.bright) + 0.2 * (1 - light) + (warm < 0 ? 0.08 : 0.06) * warm, rev: wet(0.2), dly: 0.1 }; break;
    case 'bite': p = { freq: midicps(midi), amp: amp * rr(0.7, 1), dec: 0.25 + 0.25 * v.dec, bright: v.bright * dim, rev: wet(0.12) }; break;
    case 'wood': p = { freq: midicps(midi), amp: amp * rr(0.7, 1), dec: 0.35 + 0.3 * v.dec, bright: v.bright * dim, rev: wet(0.18) }; break;
    default: p = null;
  }
  return p;
}

function mulberry32(a) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Conductor {
  constructor(engine, { seed = 1 } = {}) {
    this.eng = engine; this.sr = engine.sr;
    this.rnd = mulberry32(seed >>> 0);
    this.time = 0; this.stepN = 0; this.nextStep = 0.1;
    this.tempo = 1; this.step = STEP; this.slow = STEP;
    this.ws = seed >>> 0;
    this.lapse = false;
    this.field = new Field(this);
    this.hand = new HandSound(this);
    this.post = null;
    this.queue = [];
    this.world = { light: 0.6, tide: 0.5, tideAmp: 0.6, season: 0.55, seasonSlope: 0, warm: 0, rain: 0, frost: 0, freezing: 0, level: 1, parch: 0 };
    this.warm = 0;
    this.hallUntil = 0;
    this.nodeN = 0;
    this.rainBed = null; // the held hiss of offscreen rain while it rains
    this.setEra(eraMusic('The First Tides', null, this.ws), true);
    this.score = new Score(this);
    engine.master.p.gain = 1.6;
    this.grp = 'water';
    this.sea = this.swap(0, 'sea', this.seaChord(this.root), 0);
    this.drone = this.swap(0, 'drone', { amp: 0, note: this.root - 12 }, 0);
    this.under = this.swap(0, 'undercurrent', { note: this.root }, 0);
    this.grp = null;
    engine.spawn('swarm', { grp: 'cells' }, 'swarm');
    this.nextWave = 2;
    this.nextAtmos = 6;
    this.lastSeasonCue = -1e9;
    this.prevSlope = 0;
  }
  seaChord(r) { return { amp: 0.09, surf: 0.45, sing: 1.3, f1: r - 12, f2: r, f3: r + 7, f4: r + 14, f5: r + 19 }; }
  swap(t, def, params, fadeTime, old = null) {
    const id = def + ++this.nodeN;
    this.at(t, def, { ...params, fade: fadeTime ? 0 : 1, fadeTime }, id);
    if (fadeTime) this.setAt(t, id, { fade: 1 });
    if (old) { this.setAt(t, old, { fade: 0, fadeTime }); this.queue.push({ t: t + fadeTime * 1.2, free: old }); }
    return id;
  }
  setTempo(tf) { if (tf > 0 && Math.abs(tf - this.tempo) > 1e-3) { this.tempo = tf; this.step = STEP / tf; this.slow = tf > 1 ? STEP / Math.sqrt(tf) : this.step; } }

  setEra(era, now = false) {
    this.era = era;
    if (now) {
      this.root = era.root + (era.fx.shift || 0);
      [this.scale, this.pivots] = MODES[era.mode];
      this.pivot = 0;
    }
  }

  message(m) {
    this.grp = MSG_LAYER[m.type] ?? null;
    if (m.type === 'world') Object.assign(this.world, m.world);
    else if (m.type === 'listen') this.field.listen(m);
    else if (m.type === 'slots') this.field.slotsMsg(m);
    else if (m.type === 'audition') this.field.audition(m);
    else if (m.type === 'hand') this.hand.message(m);
    else if (m.type === 'fieldGain') Object.assign(this.field.gain, m.gain);
    else if (m.type === 'era') this.pendingEra = m.name;
    else if (m.type === 'open') { this.pendingOpen = true; if (m.seed != null && m.seed >>> 0 !== this.ws) this.rekey(m.seed, null); }
    else if (m.type === 'warm') this.lapse = !!m.on;
    else if (m.type === 'mix') { Object.assign(this.eng.groupTo, m.groups); this.eng.set('fdn', m.fdn); this.eng.set('master', m.master); }
    else if (m.type === 'reset') {
      this.field.slots.clear(); this.pendingEra = null; this.switchAt = null; this.pendingOpen = false; this.lapse = false;
      this.queue = this.queue.filter((q) => (q.def ? q.id != null : q.free || (q.set !== 'fdn' && q.set !== 'ping')));
      this.fdnDecay = this.fdnDamp = null; this.hallUntil = 0;
      this.lastSeasonCue = -1e9; this.prevSlope = 0;
      this.eng.set(this.under, { husks: 0, empty: 0, silt: 0, reef: 0, vent: 0, ice: 0, shade: 0, colony: 0 });
      this.score.reset();
      this.rekey(m.seed ?? this.ws, m.era);
    }
    this.grp = null;
  }
  rekey(seed, era) {
    this.ws = seed >>> 0;
    this.setEra(eraMusic(era || 'The First Tides', null, this.ws), true); this.score.played = []; this.score.setEra(this.era);
    this.sea = this.swap(this.time, 'sea', this.seaChord(this.root), this.time > 0 ? 10 : 0, this.sea);
    this.under = this.swap(this.time, 'undercurrent', { note: this.root }, this.time > 0 ? 10 : 0, this.under);
    this.droneNote = null;
  }

  at(t, def, params, id) {
    if (this.grp && params && params.grp == null) params = { ...params, grp: this.grp };
    this.queue.push({ t, def, params, id }); this.unsorted = true;
  }
  setAt(t, id, params) { this.queue.push({ t, set: id, params }); this.unsorted = true; }
  stopSolo() {
    this.queue = this.queue.filter((q) => !(q.params && q.params.solo));
    for (const v of this.eng.voices) if (v.p.solo) this.eng.release(v);
  }

  render(outL, outR) {
    const t1 = this.time + BS / this.sr;
    while (this.nextStep < t1 + this.step) { if (this.stepN % 16 === 0) this.bar(this.nextStep); this.nextStep += this.step; this.stepN++; }
    this.grp = 'tools'; this.hand.tick(); this.grp = null;
    if (this.queue.length) {
      if (this.unsorted) { this.queue.sort((a, b) => a.t - b.t); this.unsorted = false; }
      let i = 0;
      for (; i < this.queue.length && this.queue[i].t <= t1; i++) {
        const q = this.queue[i];
        if (q.set) this.eng.set(q.set, q.params); else if (q.free) this.eng.free(q.free); else this.eng.spawn(q.def, q.params, q.id);
      }
      if (i) this.queue.splice(0, i);
    }
    this.eng.block(outL, outR);
    this.time = t1;
  }

  // once per bar: climate, harmony, the sea, waves, weather, view atmosphere, drone and score
  bar(ts) {
    const W = this.world, sc = this.field.scene;
    this.grp = 'music';
    if (this.pendingEra) {
      const nx = eraMusic(this.pendingEra, this.era.root, this.ws);
      this.pendingEra = null;
      this.nextEra = nx; this.switchAt = ts + 45; this.fdnDecay = null;
      this.score.bridge(ts, nx, nx.root + (nx.fx.shift || 0), MODES[nx.mode][0], this.switchAt);
    }
    if (this.pendingOpen) { this.pendingOpen = false; if (this.switchAt == null) this.score.overture(ts); }
    if (this.switchAt != null && ts >= this.switchAt) {
      this.setEra(this.nextEra, true); this.switchAt = null;
      this.grp = 'water';
      this.sea = this.swap(ts, 'sea', this.seaChord(this.root), 12, this.sea);
      this.under = this.swap(ts, 'undercurrent', { note: this.root }, 10, this.under);
      this.grp = 'music'; this.score.arrive(ts, this.era);
    }
    const bar = Math.round(this.stepN / 16);
    if (bar % 12 === 0) this.pivot = this.pivots[(bar / 12) % this.pivots.length | 0];
    const fx = this.era.fx, lvl = fx.level || 1;

    // acoustic room (FDN reverb) follows water temperature, dormancy, ice, barren space & drought
    this.warm += ((W.warm || 0) - this.warm) * 0.25;
    const dry = clamp((1 - (W.level ?? 1)) * 2.5 + (W.parch || 0) * 0.5, 0, 1);
    const icy = clamp((W.frost || 0) + sc.ice * 0.8, 0, 1);
    if (this.switchAt == null && !(ts < this.hallUntil)) {
      const w = this.warm;
      let damp = w < 0 ? 5000 - 2000 * w : 5000 - 1500 * w;
      let decay = w < 0 ? 9 - 2 * w : 9 - w;
      // dormant/barren/icy views open a deeper, more suspended space; basking warms & brightens; drought tightens
      decay += 2.2 * sc.dormant + 1.8 * icy + 1.4 * sc.barren - 3.2 * dry;
      damp += 1200 * sc.basking + 1400 * icy - 1400 * sc.dormant - 900 * sc.shade - 800 * dry;
      damp = Math.round(clamp(damp, 1800, 9000));
      decay = Math.round(clamp(decay, 4.2, 15) * 10) / 10;
      if (damp !== this.fdnDamp || decay !== this.fdnDecay) { this.setAt(ts, 'fdn', { damp, decay }); this.fdnDamp = damp; this.fdnDecay = decay; }
    }

    const light = clamp(W.light * (fx.bright || 1), 0, 1.2);
    const td = clamp(W.tide * (fx.tide || 1), 0, 1);
    const tideAmp = clamp(W.tideAmp ?? td, 0, 1);
    const season = clamp(W.season ?? 0.55, 0.1, 1);
    const slope = clamp(W.seasonSlope ?? 0, -1, 1);
    const seaDim = 1 - 0.45 * this.field.z;
    const rain = clamp(W.rain || 0, 0, 1);

    this.grp = 'water';
    // sea responds to tide strength, seasonal warmth, basking light, dormancy, rain & drought
    const seaLight = clamp(light * (0.8 + 0.35 * sc.basking - 0.3 * sc.dormant - 0.25 * sc.shade), 0.08, 1.3);
    const seaSing = clamp(1.25 + 0.45 * sc.basking + 0.25 * sc.dormant - 0.45 * dry, 0.4, 2.0);
    const swellRate = 0.048 + 0.055 * Math.max(td, tideAmp) + 0.03 * rain;
    this.setAt(ts, this.sea, { tide: td, light: seaLight, sing: seaSing, swellRate, amp: 0.09 * (fx.sea || 1) * lvl * seaDim * (1 - 0.45 * dry) });

    const note = d2m(this.pivot, this.root, this.scale) - 12;
    const droneAmp = 0.048 * lvl * seaDim * (0.75 + 0.35 * season + 0.25 * sc.barren - 0.2 * dry);
    if (note !== this.droneNote) { this.drone = this.swap(ts, 'drone', { amp: droneAmp, note, light: seaLight }, 6, this.drone); this.droneNote = note; }
    this.setAt(ts, this.drone, { light: seaLight, amp: droneAmp });
    this.setAt(ts, this.under, { amp: lvl * (1 - 0.35 * dry) });

    // ocean waves & deep hydrophone tide swells: frequency, brightness and sub depth follow tide strength
    if (ts >= this.nextWave) {
      const far = 1 - this.field.z, dur = 5 + 4 * this.rnd();
      const waveAmp = 0.32 * lvl * (0.35 + 0.65 * far) * (0.4 + 0.55 * td + 0.35 * rain) * (1 - 0.7 * dry);
      if (waveAmp > 0.03) {
        const pan = (this.rnd() - 0.5) * 1.4;
        const wt = ts + this.rnd() * 16 * this.step;
        this.at(wt, 'wave', { amp: waveAmp, dur, bright: 0.28 + 0.38 * clamp(seaLight, 0, 1) + 0.2 * rain, pan, rev: 0.45 });
        // strong tide crests carry a deep velvety hydrophone sub-swell
        if (tideAmp > 0.52 && dry < 0.4 && this.rnd() < 0.45 + 0.35 * tideAmp) {
          this.at(wt + dur * 0.15, 'sub', { freq: midicps(d2m(this.pivot, this.root, this.scale) - 12), amp: 0.09 * lvl * (0.4 + 0.6 * far) * tideAmp, atk: dur * 0.4, sus: dur * 0.25, rel: dur * 0.55, bright: 0.25 * seaLight, rev: 0.3 });
        }
      }
      this.nextWave = ts + dur * 0.6 + (14 - 8.5 * Math.max(td, rain)) * (0.5 + this.rnd());
    }

    // offscreen rain, during a storm or a drought's refill, heard from under the surface: a muffled hiss of rain on
    // the water all around and drops landing beyond the view (each a breath of a click and a brief low bubble, far and wet)
    if (rain > 0.02 && !this.rainBed) {
      this.rainBed = 'rain' + ++this.nodeN;
      this.at(ts, 'air', { amp: 0, freq: RAIN.hissHz, rq: RAIN.hissRq, gust: RAIN.gust, rate: 0.3, pan: 0, rev: 0.6, dly: 0 }, this.rainBed);
    }
    if (this.rainBed) {
      this.setAt(ts, this.rainBed, { amp: RAIN.hiss * Math.sqrt(rain) * lvl });
      if (rain <= 0.02) { this.setAt(ts, this.rainBed, { amp: 0 }); this.queue.push({ t: ts + 3, free: this.rainBed }); this.rainBed = null; }
    }
    if (rain > 0.08 && this.switchAt == null) {
      const n = Math.round(rain * RAIN.drops * (0.7 + 0.6 * this.rnd()));
      for (let i = 0; i < n; i++) {
        const k = 0.7 + 0.6 * this.rnd();
        this.at(ts + this.rnd() * 16 * this.step, 'plink', {
          freq: (RAIN.dropHz / k) * (0.85 + 0.35 * this.rnd()), chirp: 1.04 + 0.08 * this.rnd(), dec: (0.015 + 0.015 * this.rnd()) * Math.sqrt(k),
          click: RAIN.click * (1 + this.rnd()), amp: RAIN.drop * rain * lvl * (0.6 + 0.4 * this.rnd()), pan: (this.rnd() - 0.5) * 1.8, rev: RAIN.wet, dly: 0,
        });
      }
    }

    // view-responsive & weather ecological atmosphere (distinct sonic worlds for basking vs dormant vs ice vs hot vs barren)
    if (ts >= this.nextAtmos && this.switchAt == null) {
      this.grp = 'music';
      this.atmosphere(ts, lvl, seaLight, season, slope, icy, dry);
      this.nextAtmos = ts + (8 + 8 * this.rnd()) * this.step / STEP;
    }

    // subtle seasonal turning cues (winter -> spring rise, or summer zenith)
    if (this.switchAt == null && ts - this.lastSeasonCue > 120) {
      if (this.prevSlope <= 0 && slope > 0.05 && season < 0.45) {
        // winter turning toward spring: gentle rising fifth harmonic bloom
        this.grp = 'music';
        const m0 = d2m(this.pivot, this.root, this.scale) + 12, m5 = d2m(this.pivot + 4, this.root, this.scale) + 12;
        this.at(ts + 0.5, 'halo', { freq: midicps(m0), amp: 0.055 * lvl, atk: 3.5, sus: 2, rel: 5.5, bright: 0.5, grit: 0.12, pan: -0.35, rev: 0.7 });
        this.at(ts + 1.8, 'chime', { freq: midicps(m5 + 12), amp: 0.05 * lvl, dec: 3.6, bright: 0.65, mineral: 0.08, pan: 0.35, rev: 0.7, dly: 0.28 });
        this.lastSeasonCue = ts;
      } else if (this.prevSlope >= 0 && slope < -0.05 && season > 0.85) {
        // high summer cresting toward autumn: warm deep resonant breath
        this.grp = 'music';
        const m0 = d2m(this.pivot, this.root, this.scale);
        this.at(ts + 0.4, 'sub', { freq: midicps(m0 - 12), amp: 0.08 * lvl, atk: 3, sus: 2.5, rel: 5, bright: 0.25, rev: 0.35 });
        this.at(ts + 1.1, 'halo', { freq: midicps(m0 + 7), amp: 0.05 * lvl, atk: 3, sus: 2.5, rel: 6, bright: 0.6, grit: 0.2, pan: 0.2, rev: 0.7 });
        this.lastSeasonCue = ts;
      }
    }
    this.prevSlope = slope;

    this.grp = 'music';
    this.score.bar(ts, bar);
    this.grp = null;
  }

  // View- and weather-specific ambient coloration so basking, dormancy, frost, heat stress,
  // reefs and barren expanses each carry a genuinely different emotional timbre.
  atmosphere(ts, lvl, light, season, slope, icy, dry) {
    const sc = this.field.scene, L = lvl * (0.55 + 0.45 * (1 - 0.4 * this.field.z));
    const degs = [0, 2, 4, 7, 9];
    // 1. Lively sunlit basking cells: luminous harmonic solar veil + delicate high overtones (CBL / Helios)
    if (sc.basking > 0.32 && sc.dormant < 0.45) {
      const k = clamp((sc.basking - 0.25) / 0.6, 0, 1);
      const d = degs[Math.floor(this.rnd() * degs.length)];
      const m = d2m(this.pivot + d, this.root, this.scale) + 12;
      this.at(ts + this.rnd() * 1.5, 'halo', { freq: midicps(m), amp: 0.048 * L * k, atk: 3.2, sus: 2.4, rel: 5.5, bright: 0.6 + 0.35 * light, grit: 0.14, pan: (this.rnd() - 0.5) * 1.0, rev: 0.7, dly: 0.14 });
      if (this.rnd() < 0.55 * k) {
        const mc = d2m(this.pivot + degs[(d + 2) % degs.length], this.root, this.scale) + 24;
        this.at(ts + 0.8 + this.rnd() * 2, 'chime', { freq: midicps(mc), amp: 0.036 * L * k, dec: 2.8, bright: 0.75, mineral: 0.06, pan: (this.rnd() - 0.5) * 1.2, rev: 0.65, dly: 0.25 });
      }
    }
    // 2. Dormant / encysted view: suspended glassy stillness — hollow crystalline fifths, muted warmth (Biosphere / Eno)
    if (sc.dormant > 0.28) {
      const k = clamp((sc.dormant - 0.2) / 0.6, 0, 1);
      const d = [0, 4, 7][Math.floor(this.rnd() * 3)];
      const m = d2m(this.pivot + d, this.root, this.scale) + 24;
      this.at(ts + this.rnd() * 2, 'glass', { freq: midicps(Math.min(m, 92)), amp: 0.042 * L * k, atk: 3.0, sus: 2.8, rel: 6.5, bright: 0.28, pan: (this.rnd() - 0.5) * 1.2, rev: 0.82, dly: 0.18 });
    }
    // 3. Frost & ice: crystalline vitreous glints (Biosphere Hyperborea)
    if (icy > 0.15) {
      const k = clamp(icy, 0, 1);
      const m = d2m(this.pivot + [0, 4, 6, 7][Math.floor(this.rnd() * 4)], this.root, this.scale) + 24;
      this.at(ts + this.rnd() * 2, 'chime', { freq: midicps(Math.min(m, 96)), amp: 0.042 * L * k, dec: 3.2, bright: 0.85, mineral: 0.36, pan: (this.rnd() - 0.5) * 1.4, rev: 0.78, dly: 0.3 });
    }
    // 4. Heat stress / scalding disruption: frayed harmonic shimmer (Tim Hecker controlled chaos)
    if (sc.hot > 0.18 || this.field.recentDrama > 0.55) {
      const k = clamp(Math.max(sc.hot * 1.3, (this.field.recentDrama - 0.4) * 0.9), 0, 1);
      const d = [1, 3, 5, 6][Math.floor(this.rnd() * 4)];
      const m = d2m(this.pivot + d, this.root, this.scale) + 12;
      this.at(ts + this.rnd() * 1.2, 'halo', { freq: midicps(m), amp: 0.046 * L * k, atk: 2.4, sus: 1.8, rel: 4.5, bright: 0.55, grit: 0.65 + 0.3 * k, pan: (this.rnd() - 0.5) * 1.1, rev: 0.72, dly: 0.2 });
    }
    // 5. Barren vast water: meditative deep hydrophone sub-resonance (loscil / Deepchord)
    if (sc.barren > 0.65 && dry < 0.5 && this.rnd() < 0.5) {
      const m = d2m(this.pivot + (this.rnd() < 0.6 ? 0 : 4), this.root, this.scale) - 12;
      this.at(ts + this.rnd() * 1.5, 'sub', { freq: midicps(m), amp: 0.075 * L * sc.barren, atk: 3.5, sus: 2.5, rel: 5.5, bright: 0.18, rev: 0.45 });
    }
    // 6. Stone reef presence: occasional quiet mineral resonance
    if (sc.reef > 0.25 && this.rnd() < 0.4 * sc.reef) {
      const m = d2m(this.pivot + [0, 2, 4][Math.floor(this.rnd() * 3)], this.root, this.scale) + 12;
      this.at(ts + this.rnd() * 2, 'chime', { freq: midicps(m), amp: 0.032 * L * sc.reef, dec: 2.2, bright: 0.42, mineral: 0.85, pan: (this.rnd() - 0.5) * 1.0, rev: 0.55, dly: 0.18 });
    }
  }
}
