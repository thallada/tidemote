// Shared offline synth voices, conductor, WAV writer, and EBU R128 loudness mastering
// used by both the promo track renderer (track.mjs) and the ambient interlude renderer (interludes/render.mjs).
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { Engine } from '../../../src/audio/voices.js';
import { Conductor, d2m, MODES, STEP } from '../../../src/audio/conductor.js';
import { BS, SinOsc, EnvGen, PinkNoise, BPF, HPF, LPF, RLPF, Pan2 } from '../../../src/audio/ugens.js';
import { midicps, clamp } from './helpers.mjs';

export const SR = 48000;
const perc = (atk, rel, curve = -4) => ({ levels: [0, 1, 0], times: [atk, rel], curves: curve });
const blocks = (s, kr) => Math.max(1, Math.round(s * kr));
const smoothstep = (e0, e1, v) => { const t = clamp((v - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const polyblep = (t, dt) => (t < dt ? (t /= dt, t + t - t * t - 1) : t > 1 - dt ? (t = (t - 1) / dt, t * t + t + t + 1) : 0);

function out(B, L, R, rev, dly, send = 1) {
  for (let i = 0; i < BS; i++) {
    const l = L[i] * send, r = R[i] * send;
    B.dryL[i] += l; B.dryR[i] += r;
    B.revL[i] += l * rev; B.revR[i] += r * rev;
    B.dlyL[i] += l * dly; B.dlyR[i] += r * dly;
  }
}

class ExtraVoice {
  constructor(eng, p) {
    this.eng = eng; this.sr = eng.sr; this.kr = eng.kr; this.p = p;
    this.done = false; this.age = 0; this.send = 1; this.rg = eng.fxRg;
    this.pan = new Pan2(p.pan ?? 0);
  }
  tick(B, S) { this.render(B, S); if (++this.age >= this.life) this.done = true; }
  emit(B, S, sig) {
    const L = S.zero(), R = S.zero();
    this.pan.addK(sig, this.p.pan ?? 0, 1, L, R);
    out(B, L, R, this.p.rev ?? 0, this.p.dly ?? 0, this.send);
  }
}

// Organic underwater hydrophone heartbeat pulse
class HeartKick extends ExtraVoice {
  constructor(e, p) {
    super(e, p);
    const dec = p.dec ?? 0.44;
    this.env = new EnvGen(perc(p.atk ?? 0.008, dec, -4.5), this.sr);
    this.pe = new EnvGen({ levels: [p.sweep ?? 2.0, 1], times: [0.065], curves: -5 }, this.sr);
    this.o = new SinOsc(this.sr); this.lp = new LPF(this.sr);
    this.life = blocks(dec + 0.08, this.kr);
  }
  render(B, S) {
    const p = this.p, f = p.freq ?? 44, a = p.amp ?? 0.42;
    const env = S.get(), pe = S.get(), fr = S.get(), s = S.get(), o = S.get();
    this.env.ar(env); this.pe.ar(pe);
    for (let i = 0; i < BS; i++) fr[i] = f * pe[i];
    this.o.ai(fr, s);
    for (let i = 0; i < BS; i++) s[i] = Math.tanh(s[i] * env[i] * 1.35) * a;
    this.lp.ar(s, p.cut ?? 190, o);
    this.emit(B, S, o);
  }
}

// Silky aquatic brush / microscopic cilia shaker
class SoftBrush extends ExtraVoice {
  constructor(e, p) {
    super(e, p);
    const dec = p.dec ?? 0.055;
    this.env = new EnvGen(perc(0.004, dec, -5), this.sr);
    this.n = new PinkNoise(this.rg); this.bp = new BPF(this.sr);
    this.life = blocks(dec + 0.04, this.kr);
  }
  render(B, S) {
    const p = this.p, a = p.amp ?? 0.06, env = S.get(), n = S.get(), b = S.get();
    this.env.ar(env); this.n.ar(n); this.bp.ar(n, p.freq ?? 4600, p.rq ?? 0.55, b);
    for (let i = 0; i < BS; i++) b[i] *= env[i] * a;
    this.emit(B, S, b);
  }
}

// Soft oceanic swell riser
class OceanRiser extends ExtraVoice {
  constructor(e, p) {
    super(e, p);
    this.n = new PinkNoise(this.rg); this.f = new RLPF(this.sr); this.hp = new HPF(this.sr); this.lp = new LPF(this.sr);
    this.t = 0; this.dur = p.dur ?? 4; this.life = blocks(this.dur + 0.08, this.kr);
  }
  render(B, S) {
    const p = this.p, a = p.amp ?? 0.08, x = clamp(this.t / this.dur, 0, 1), up = p.up !== false;
    const k = up ? x : 1 - x, cut = 220 * Math.pow(p.top ?? 12, k);
    const g = up ? Math.pow(x, 1.5) * (1 - smoothstep(0.82, 1, x)) : Math.pow(1 - x, 2) * smoothstep(0, 0.05, x);
    const n = S.get(), s = S.get(), h = S.get(), l = S.get();
    this.n.ar(n); this.f.ar(n, cut, 0.85, s); this.hp.ar(s, 180, h); this.lp.ar(h, 4500, l);
    for (let i = 0; i < BS; i++) l[i] *= a * g;
    this.t += BS / this.sr;
    this.emit(B, S, l);
  }
}

// Deep muffled abyssal hydrophone bloom
class AbyssBoom extends ExtraVoice {
  constructor(e, p) {
    super(e, p);
    const dec = p.dec ?? 2.8;
    this.env = new EnvGen(perc(0.012, dec, -3.5), this.sr);
    this.pe = new EnvGen({ levels: [1.5, 1], times: [0.3], curves: -4 }, this.sr);
    this.o = new SinOsc(this.sr);
    this.life = blocks(dec + 0.1, this.kr);
  }
  render(B, S) {
    const p = this.p, a = p.amp ?? 0.32, env = S.get(), pe = S.get(), fr = S.get(), s = S.get();
    this.env.ar(env); this.pe.ar(pe);
    for (let i = 0; i < BS; i++) fr[i] = (p.freq ?? 38) * pe[i];
    this.o.ai(fr, s);
    for (let i = 0; i < BS; i++) s[i] = Math.tanh(s[i] * env[i] * 1.25) * a;
    this.emit(B, S, s);
  }
}

// Held sub-bass: sine plus a soft low-passed detuned saw swelling smoothly
class SubBass extends ExtraVoice {
  constructor(e, p) {
    super(e, p);
    this.atk = p.atk ?? 0.08; this.len = p.len ?? 0.8; this.rel = p.rel ?? 0.4;
    this.t = 0; this.ph = [0, 0.37];
    this.so = new SinOsc(this.sr); this.lp = new LPF(this.sr); this.lp2 = new LPF(this.sr);
    this.life = blocks(this.atk + this.len + this.rel + 0.04, this.kr);
  }
  render(B, S) {
    const p = this.p, f = midicps(p.note), a = p.amp ?? 0.22, sr = this.sr;
    const sub = S.get(), s = S.get(), o = S.get(), o2 = S.get();
    this.so.kk(f, sub);
    for (let i = 0; i < BS; i++) {
      let v = 0;
      for (let k = 0; k < 2; k++) {
        this.ph[k] = (this.ph[k] + (f * (k ? 1.003 : 0.997)) / sr) % 1;
        const x = this.ph[k];
        v += (2 * x - 1) - polyblep(x, f / sr);
      }
      s[i] = v * 0.5;
    }
    this.lp.ar(s, p.cut ?? 280, o); this.lp2.ar(o, p.cut ?? 280, o2);
    for (let i = 0; i < BS; i++) {
      const t = (this.t + i) / sr, sm = (x) => x * x * (3 - 2 * x);
      const env = t < this.atk ? sm(t / this.atk) : t < this.atk + this.len ? 1 : Math.max(0, 1 - (t - this.atk - this.len) / this.rel) ** 2;
      o2[i] = Math.tanh((sub[i] * 0.85 + o2[i] * (p.body ?? 0.45)) * (p.drive ?? 1.1)) * env * a;
    }
    this.t += BS;
    this.emit(B, S, o2);
  }
}

const EXTRA = { psub: SubBass, hkick: HeartKick, sbrush: SoftBrush, oriser: OceanRiser, aboom: AbyssBoom };

export class SongEngine extends Engine {
  spawn(def, params, id) {
    const C = EXTRA[def];
    if (!C) return super.spawn(def, params, id);
    const v = new C(this, params || {});
    this.voices.push(v);
    if (id != null) { this.nodes.set(id, v); v.persistent = true; }
    return v;
  }
}

// Conductor pre-tuned at t=0 to bar 0's harmony so zero wrong-key sea bleeds into reverb.
export class SongConductor extends Conductor {
  constructor(eng, song, opts = {}) {
    super(eng, opts);
    this.song = song;
    this.barTimes = [];
    this.stepTimes = [];
    this.seaGain = opts.seaGain ?? 0.095;
    this.droneGain = opts.droneGain ?? 0.05;
    this.seaXfade = opts.seaXfade ?? 4;
    this.droneXfade = opts.droneXfade ?? 2.5;
    this.score.bar = () => {}; this.score.overture = () => {}; this.score.bridge = () => {}; this.score.arrive = () => {};
    this.nextStep = song.lead ?? 0.4;
    this.nextWave = 1e9; this.nextAtmos = 1e9;
    const h0 = song.harmony(0), b0 = song.bed(0);
    this.root = h0.root; this.modeName = h0.mode; [this.scale] = MODES[h0.mode]; this.pivot = h0.chord;
    this.queue = [];
    this.grp = 'water';
    this.sea = this.swap(0, 'sea', { ...this.seaChord(this.root), tide: b0.tide, light: b0.light, amp: this.seaGain * b0.sea }, 0);
    const n0 = d2m(this.pivot, this.root, this.scale) - 12;
    this.drone = this.swap(0, 'drone', { amp: this.droneGain * b0.drone, note: n0, light: b0.light }, 0);
    this.droneNote = n0;
    this.under = this.swap(0, 'undercurrent', { note: this.root }, 0);
    this.grp = null;
    if (b0.fdn) this.setAt(0, 'fdn', b0.fdn);
    this.parts = song.parts(this);
  }
  render(outL, outR) {
    const t1 = this.time + BS / this.sr;
    while (this.nextStep < t1 + this.step) {
      if (this.stepN >= this.song.bars * 16) { this.nextStep = 1e9; break; }
      const bpm = this.song.bpm(this.stepN / 16);
      this.setTempo((bpm * 4 * STEP) / 60);
      this.step = 15 / bpm;
      const ts = this.nextStep;
      if (this.stepN % 16 === 0) { this.barTimes.push(ts); this.bar(ts); }
      this.stepTimes.push(ts);
      this.parts.step(ts, this.stepN, this.step);
      this.nextStep += this.step; this.stepN++;
    }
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
  bar(ts) {
    const b = Math.round(this.stepN / 16), h = this.song.harmony(b);
    if (h.root !== this.root || h.mode !== this.modeName) {
      this.root = h.root; this.modeName = h.mode; [this.scale] = MODES[h.mode];
      this.grp = 'water';
      this.sea = this.swap(ts, 'sea', this.seaChord(this.root), b === 0 ? 0 : this.seaXfade, this.sea);
      this.under = this.swap(ts, 'undercurrent', { note: this.root }, b === 0 ? 0 : this.seaXfade, this.under);
      this.grp = null;
    }
    this.pivot = h.chord;
    const lvl = this.song.bed(b);
    this.setAt(ts, this.sea, { tide: lvl.tide, light: lvl.light, surf: lvl.surf ?? 0.45, sing: lvl.sing ?? 1.35, amp: this.seaGain * lvl.sea });
    const note = d2m(this.pivot, this.root, this.scale) - 12;
    if (note !== this.droneNote) {
      this.grp = 'water';
      this.drone = this.swap(ts, 'drone', { amp: this.droneGain * lvl.drone, note, light: lvl.light }, this.droneXfade, this.drone);
      this.grp = null;
      this.droneNote = note;
    }
    this.setAt(ts, this.drone, { light: lvl.light, amp: this.droneGain * lvl.drone });
    if (lvl.fdn) this.setAt(ts, 'fdn', lvl.fdn);
    if (this.field.gain && lvl.field) Object.assign(this.field.gain, lvl.field);
    this.parts.bar(ts, b, this.step);
  }
}

export function writeFloatWav(filePath, L, R, sr = SR) {
  const n = L.length, buf = Buffer.alloc(44 + n * 8);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 8, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(3, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 8, 28); buf.writeUInt16LE(8, 32); buf.writeUInt16LE(32, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 8, 40);
  for (let i = 0; i < n; i++) { buf.writeFloatLE(L[i], 44 + i * 8); buf.writeFloatLE(R[i], 48 + i * 8); }
  fs.writeFileSync(filePath, buf);
}

export function measureLufs(rawPath, fallback = -14) {
  const meas = spawnSync('ffmpeg', ['-hide_banner', '-i', rawPath, '-af', 'ebur128', '-f', 'null', '-']).stderr.toString();
  return +(meas.slice(meas.lastIndexOf('Summary')).match(/I:\s+(-?[\d.]+)/) || [0, fallback])[1];
}

export function masterToLufs(rawPath, outPath, targetLufs, codecArgs) {
  const I = measureLufs(rawPath, targetLufs);
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', rawPath,
    '-af', `volume=${(targetLufs - I).toFixed(2)}dB,alimiter=limit=0.89:attack=2:release=60:level=false`,
    ...codecArgs, outPath]);
  if (r.status) console.error(r.stderr.toString());
  return I;
}
