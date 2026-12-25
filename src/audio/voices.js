// Tidemote: Copyright (C) Tyler Hallada. Licensed under the GNU General Public License,
// version 3 or (at your option) any later version; see LICENSE.
//
// Saw below is derived from SuperCollider 3.13.0 server/plugins/OscUGens.cpp, Copyright (c) 2002
// James McCartney and the SuperCollider contributors, licensed under the GNU GPL, version 2 or
// any later version. Modified: translated from C++ to JavaScript.
//
// The soundtrack's synth voices, effects and master bus: line-by-line translations of the
// SuperCollider SynthDefs in the original tidemote_soundtrack.scd, built from the UGen
// ports in ugens.js. Rates follow the SynthDefs: SynthDef arguments are control rate,
// `.kr` units step once per block, control values that multiply audio are ramped across
// the block (BinaryOpUGen *_ak), filters read cutoffs at the start of each block.

import {
  BS, RGen, SinOsc, LFNoise2, WhiteNoise, BrownNoise, PinkNoise, EnvGen, KtoA, LPF, HPF, RLPF, Resonz,
  Ringz, BPF, BLowPass, BLowShelf, BHiShelf, MoogFF, Lag, LagUD, Decay2, LeakDC, Compander, Limiter,
  DelayN, DelayC, AllpassC, Pan2, Balance2, Dust, Formlet, Pluck, sinTable, midicps,
} from './ugens.js';
import { LAYERS } from './layers.js';

const clip = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const f32 = Math.fround;

// a pool of scratch blocks shared by every voice (voices run one after another)
class Scratch {
  constructor(n = 48) { this.b = Array.from({ length: n }, () => new Float32Array(BS)); this.i = 0; }
  reset() { this.i = 0; }
  get() { const a = this.b[this.i++]; if (!a) throw new Error('scratch exhausted'); return a; }
  zero() { const a = this.get(); a.fill(0); return a; }
}

// buses as in the SuperCollider score: dry 64, reverb send 66, delay send 68 (all stereo)
export class Buses {
  constructor() { this.dryL = new Float32Array(BS); this.dryR = new Float32Array(BS); this.revL = new Float32Array(BS); this.revR = new Float32Array(BS); this.dlyL = new Float32Array(BS); this.dlyR = new Float32Array(BS); }
  clear() { this.dryL.fill(0); this.dryR.fill(0); this.revL.fill(0); this.revR.fill(0); this.dlyL.fill(0); this.dlyR.fill(0); }
}

// Lightweight headphone 3D externalization (ITD up to ~0.42 ms + subtle far-ear head-shadow LPF).
// Allocated lazily on a Voice only when `p.itd` is non-zero; score layers & parity tests skip it.
class Binaural {
  constructor(sr) { this.sr = sr; this.buf = new Float32Array(32); this.w = 0; this.lp = 0; }
  apply(L, R, itd, outL, outR) {
    const abs = Math.abs(itd);
    if (abs < 1e-6) { outL.set(L); outR.set(R); return; }
    // itd < 0: source on left -> right ear delayed & softly head-shadowed; itd > 0: left ear
    const far = itd < 0 ? R : L, near = itd < 0 ? L : R;
    const oFar = itd < 0 ? outR : outL, oNear = itd < 0 ? outL : outR;
    oNear.set(near);
    const ds = Math.min(28, abs * this.sr), id = Math.trunc(ds), fr = ds - id;
    // subtle acoustic head shadow on the far ear: transparent near center, ~4.2 kHz rolloff at hard pan
    const shade = Math.min(1, abs / 0.00042);
    const a = 1 - Math.exp((-2 * Math.PI * (18000 - 13500 * shade)) / this.sr);
    const b = this.buf;
    let w = this.w, y = this.lp;
    for (let i = 0; i < BS; i++) {
      b[w & 31] = far[i];
      const r0 = b[(w - id) & 31], r1 = b[(w - id - 1) & 31];
      const d = r0 + fr * (r1 - r0);
      y += a * (d - y);
      oFar[i] = y;
      w++;
    }
    this.w = w; this.lp = Math.abs(y) > 1e-15 ? y : 0;
  }
}

// Out.ar(out, sig); Out.ar(revBus, sig * rev); Out.ar(dlyBus, sig * dly)
function outAll(B, L, R, rev, dly, send = 1, sp = null, itd = 0, S = null) {
  const g = send;
  let dL = L, dR = R;
  if (sp && Math.abs(itd) > 1e-6 && S) {
    dL = S.get(); dR = S.get();
    sp.apply(L, R, itd, dL, dR);
  }
  for (let i = 0; i < BS; i++) {
    const l = dL[i] * g, r = dR[i] * g;
    B.dryL[i] += l; B.dryR[i] += r;
    if (rev) { B.revL[i] += L[i] * g * rev; B.revR[i] += R[i] * g * rev; }
    if (dly) { B.dlyL[i] += L[i] * g * dly; B.dlyR[i] += R[i] * g * dly; }
  }
}

// Line.kr(0, 0, dur, doneAction: 2): the synth lives this many control blocks
const lineBlocks = (dur, kr) => Math.max(1, Math.trunc(dur * kr + 0.5));
const perc = (atk, rel, level, curve) => ({ levels: [0, level, 0], times: [atk, rel], curves: curve });

class Voice {
  constructor(eng, p) {
    this.eng = eng; this.sr = eng.sr; this.kr = eng.kr; this.p = p; this.done = false;
    this.rg = new RGen(eng.nextSeed()); this.rg.off = eng.noiseOff;
    this.age = 0; this.send = p.send ?? 1; // spatial send gain (the in-page mix sets this per note)
    this.sp = p.itd ? new Binaural(eng.sr) : null;
  }
  // current pan (glides smoothly from p.pan to p.pan1 over p.panDur when tracking a moving cell)
  curPan() {
    const p = this.p, p0 = p.pan ?? 0;
    if (p.pan1 == null || !(p.panDur > 0)) return p0;
    return p0 + (p.pan1 - p0) * Math.min(1, (this.age * BS) / (this.sr * p.panDur));
  }
  // current ITD (follows moving pan proportionally when spatialized)
  curItd() {
    const p = this.p;
    if (!this.sp) return 0;
    if (p.pan1 == null || !(p.panDur > 0)) return p.itd || 0;
    const p0 = p.pan ?? 0;
    return Math.abs(p0) > 1e-4 ? (p.itd || 0) * (this.curPan() / p0) : this.curPan() * 0.00036;
  }
  out(B, S, L, R, rev, dly) { outAll(B, L, R, rev, dly, this.send, this.sp, this.curItd(), S); }
  tick(B, S) { this.render(B, S); this.age++; }
  // a held voice whose layer is Off, each block: only its glides go on, so it comes back as the water is by then
  rest() {}
}

// ── \cplx: Buchla complex oscillator → sine wavefolder → lowpass gate ───────
export class Cplx extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const { atk = 0.003, dec = 0.3 } = p;
    this.env = new EnvGen(perc(atk, dec, 1, -5), this.sr);
    this.lpg = new LagUD(this.sr);
    this.n1 = new LFNoise2(this.kr, this.rg);
    this.mod = new SinOsc(this.sr); this.carL = new SinOsc(this.sr); this.carR = new SinOsc(this.sr);
    this.subL = new SinOsc(this.sr); this.subR = new SinOsc(this.sr);
    this.mfL = new MoogFF(this.sr, 0.3); this.mfR = new MoogFF(this.sr, 0.3);
    this.bal = new Balance2(p.pan ?? 0, 1);
    this.life = lineBlocks(atk + dec * 1.6 + 0.05, this.kr);
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 440, ratio = p.ratio ?? 2, index = p.index ?? 1, fold = p.fold ?? 1;
    const bright = p.bright ?? 0.5, amp = p.amp ?? 0.1, dec = p.dec ?? 0.3;
    const venv = S.get(), lpg = S.get(), mod = S.get(), ph = S.get(), cL = S.get(), cR = S.get(), sL = S.get(), sR = S.get();
    this.env.ar(venv);
    this.lpg.ar(venv, 0.0005, dec * 0.3, lpg);
    const nz = this.n1.kr(0.3) * 0.4;
    this.mod.kk(f32(freq * ratio + nz), mod);
    for (let i = 0; i < BS; i++) ph[i] = mod[i] * (index * (0.3 + 0.7 * lpg[i]));
    this.carL.ka(freq, ph, cL); this.carR.ka(f32(freq * 1.0023), ph, cR);
    const fk = Math.min(fold, 2400 / freq);
    this.subL.kk(freq, sL); this.subR.kk(f32(freq * 1.0023), sR);
    for (let i = 0; i < BS; i++) {
      const g = fk * (0.35 + 0.65 * lpg[i]);
      cL[i] = Math.sin(cL[i] * g) * 0.6 + sL[i] * 0.4;
      cR[i] = Math.sin(cR[i] * g) * 0.6 + sR[i] * 0.4;
    }
    const cut = clip(freq * 1.2 + lpg[0] * lpg[0] * bright * 9000, 40, 12000); // MoogFF reads IN0(1)
    this.mfL.ar(cL, cut, 0.3, sL); this.mfR.ar(cR, cut, 0.3, sR);
    for (let i = 0; i < BS; i++) {
      const l = sL[i] * 1.6, r = sR[i] * 1.6;
      cL[i] = (l + r * 0.3) * 0.77; cR[i] = (r + l * 0.3) * 0.77;
    }
    const L = S.zero(), R = S.zero();
    this.bal.addK2(cL, cR, this.curPan(), 1, L, R);
    for (let i = 0; i < BS; i++) { const g = lpg[i] * amp * 0.6; L[i] *= g; R[i] *= g; }
    this.out(B, S, L, R, p.rev ?? 0.2, p.dly ?? 0.1);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \swell: legato bloom ─────────────────────────────────────────────────────
export class Swell extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const { atk = 0.3, hold = 0.3, rel = 0.9 } = p;
    this.env = new EnvGen({ levels: [0, 1, 0.75, 0], times: [atk, hold, rel], curves: [2, -1, -3] }, this.sr);
    this.n1 = new LFNoise2(this.kr, this.rg);
    this.mod = new SinOsc(this.sr); this.carL = new SinOsc(this.sr); this.carR = new SinOsc(this.sr);
    this.rL = new RLPF(this.sr); this.rR = new RLPF(this.sr); this.lL = new LPF(this.sr); this.lR = new LPF(this.sr);
    this.bal = new Balance2(p.pan ?? 0, 1);
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 440, ratio = p.ratio ?? 2, index = p.index ?? 1, fold = p.fold ?? 1.5;
    const bright = p.bright ?? 0.5, amp = p.amp ?? 0.1;
    const env = S.get(), mod = S.get(), ph = S.get(), cL = S.get(), cR = S.get(), t1 = S.get(), t2 = S.get();
    this.env.ar(env);
    const nz = this.n1.kr(0.2) * 0.001;
    this.mod.kk(f32(freq * ratio * (1 + nz)), mod);
    for (let i = 0; i < BS; i++) ph[i] = mod[i] * index * (0.4 + 0.6 * env[i] * env[i]);
    this.carL.ka(freq, ph, cL); this.carR.ka(f32(freq * 1.003), ph, cR);
    const fk = Math.min(fold, 2400 / freq);
    for (let i = 0; i < BS; i++) { const g = fk * (0.5 + 0.5 * env[i] * env[i]); cL[i] = Math.sin(cL[i] * g); cR[i] = Math.sin(cR[i] * g); }
    const cut = clip(freq + env[0] * env[0] * bright * 8000, 40, 11000);
    this.rL.ar(cL, cut, 0.55, t1); this.lL.ar(t1, f32(cut * 1.5), cL);
    this.rR.ar(cR, cut, 0.55, t2); this.lR.ar(t2, f32(cut * 1.5), cR);
    for (let i = 0; i < BS; i++) { const l = cL[i], r = cR[i]; t1[i] = (l + r * 0.3) * 0.77; t2[i] = (r + l * 0.3) * 0.77; }
    const L = S.zero(), R = S.zero();
    this.bal.addK2(t1, t2, this.curPan(), 1, L, R);
    for (let i = 0; i < BS; i++) { const g = env[i] * amp * 0.6; L[i] *= g; R[i] *= g; }
    this.out(B, S, L, R, p.rev ?? 0.3, p.dly ?? 0.1);
    if (this.env.done) this.done = true;
  }
}

// DynKlank: a bank of Ringz resonators summed (freqscale applied to the frequencies). (Its voice fills f, a and d
// each block: nothing is allocated on the audio thread once a note has begun.)
class Klank {
  constructor(sr, n) { this.r = Array.from({ length: n }, () => new Ringz(sr)); this.f = new Array(n).fill(0); this.a = new Array(n).fill(0); this.d = new Array(n).fill(0); }
  ar(exc, freqs, amps, rings, out) { out.fill(0); for (let i = 0; i < this.r.length; i++) this.r[i].arAdd(exc, f32(freqs[i]), rings[i], amps[i], out); }
}

// ── \glass: singing glass (modal resonators bowed by noise) ──────────────────
const GLASS_RING = [1.2, 0.9, 0.7, 0.5, 0.4];
export class Glass extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const { atk = 1.5, sus = 2, rel = 4 } = p;
    this.env = new EnvGen({ levels: [0, 1, 0.8, 0], times: [atk, sus, rel], curves: [1.5, 0, -3] }, this.kr);
    this.pink = new PinkNoise(this.rg);
    this.n1 = new LFNoise2(this.kr, this.rg); this.n2 = new LFNoise2(this.kr, this.rg);
    this.exLP = new LPF(this.sr); this.kl = new Klank(this.sr, 5); this.lp = new LPF(this.sr);
    this.excA = new KtoA(0); this.envA = new KtoA(0); this.pan = new Pan2(p.pan ?? 0);
    this.first = true;
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 220, bright = p.bright ?? 0.5, amp = p.amp ?? 0.1;
    const e = this.env.kr();
    if (this.first) { this.excA.prev = 0.3 + 0.7 * e; this.envA.prev = e; this.first = false; }
    const pn = S.get(), exc = S.get(), k1 = S.get(), k2 = S.get(), sig = S.get();
    this.pink.ar(pn);
    this.exLP.ar(pn, Math.min(freq * 8, 9000), exc);
    this.excA.fill(0.3 + 0.7 * e, k1);
    for (let i = 0; i < BS; i++) exc[i] *= k1[i];
    const fs = freq * (1 + this.n1.kr(0.15) * 0.0015);
    const kf = this.kl.f, ka = this.kl.a;
    kf[0] = fs; kf[1] = fs * 2.003; kf[2] = fs * 3.011; kf[3] = fs * 4.03; kf[4] = fs * 5.08;
    ka[0] = 1; ka[1] = 0.45; ka[2] = 0.3 * bright; ka[3] = 0.18 * bright; ka[4] = 0.1 * bright;
    this.kl.ar(exc, kf, ka, GLASS_RING, sig);
    this.lp.ar(sig, Math.min(freq * 7, 11000), k2);
    this.envA.fill(e, k1);
    for (let i = 0; i < BS; i++) k2[i] *= k1[i] * amp * 0.0095;
    const L = S.zero(), R = S.zero();
    this.pan.addK(k2, this.curPan() + this.n2.kr(0.1) * 0.15, 1, L, R);
    this.out(B, S, L, R, p.rev ?? 0.45, p.dly ?? 0.05);
    if (this.env.done) this.done = true;
  }
}

// band-limited Saw (SuperCollider's leaky-integrated DSF), control-rate frequency
class Saw {
  constructor(sr, f0) { this.sr = sr; this.cps = (8192 * 65536 * 0.5) / sr; this.fin = f0; this.N = Math.trunc((sr * 0.5) / f0); this.scale = 0.5 / this.N; this.phase = 0; this.y1 = -0.46; }
  kr(freqin, out) {
    let N, freq, scale, prevN = this.N, prevScale = this.scale, xf = false;
    if (freqin !== this.fin) {
      N = Math.trunc((this.sr * 0.5) / freqin);
      if (N !== this.N) { freq = Math.trunc(this.cps * Math.max(this.fin, freqin)); xf = true; } else freq = Math.trunc(this.cps * freqin);
      this.N = N; this.scale = scale = 0.5 / N; this.fin = freqin;
    } else { N = this.N; freq = Math.trunc(this.cps * freqin); scale = this.scale; }
    const N2 = 2 * N + 1, pN2 = 2 * prevN + 1;
    let phase = this.phase, y1 = this.y1, x = 0;
    const ang = (ph) => (((ph >>> 0) & 0x1fffffff) / 0x20000000) * Math.PI * 2;
    for (let i = 0; i < BS; i++) {
      const th = ang(phase), s = Math.sin(th);
      if (Math.abs(s) < 0.0005) y1 = 1 + 0.999 * y1;
      else {
        const n2 = (Math.sin(ang(Math.imul(phase, N2))) / s - 1) * scale;
        if (xf) { const n1 = (Math.sin(ang(Math.imul(phase, pN2))) / s - 1) * prevScale; y1 = n1 + x * (n2 - n1) + 0.999 * y1; x += 1 / BS; }
        else y1 = n2 + 0.999 * y1;
      }
      out[i] = y1;
      phase = (phase + freq) | 0;
    }
    this.phase = phase; this.y1 = y1;
  }
}

// ── \breath: reed formants over noise and a faint saw ────────────────────────
const BREATH_RQ = [0.012, 0.015, 0.02, 0.025, 0.03], BREATH_H = [1, 2, 3, 4, 6];
export class Breath extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const { atk = 1, sus = 1, rel = 2, glide = 0.02, freq = 220 } = p;
    this.env = new EnvGen({ levels: [0, 1, 0.8, 0], times: [atk, sus, rel], curves: [2, 0, -3] }, this.kr);
    this.genv = new EnvGen({ levels: [1 + glide, 1], times: [atk * 0.8], curves: -3 }, this.kr);
    this.n1 = new LFNoise2(this.kr, this.rg); this.pink = new PinkNoise(this.rg);
    this.sawA = new Saw(this.sr, freq * (1 + glide)); this.sawB = new Saw(this.sr, freq * (1 + glide) * 1.003);
    this.rz = [1, 2, 3, 4, 6].map(() => new Resonz(this.sr)); this.lp = new LPF(this.sr);
    this.envA = new KtoA(0); this.pan = new Pan2(p.pan ?? 0); this.first = true; this.muls = [0, 0, 0, 0, 0];
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 220, bright = p.bright ?? 0.4, amp = p.amp ?? 0.1;
    const e = this.env.kr(), g = this.genv.kr(), nz = this.n1.kr(3) * 0.002;
    if (this.first) { this.envA.prev = e; this.first = false; }
    const f = f32(freq * g * (1 + nz));
    const a = S.get(), b = S.get(), src = S.get(), sig = S.get(), t = S.get(), k = S.get();
    this.sawA.kr(f, a); this.sawB.kr(f32(f * 1.003), b);
    this.pink.ar(t);
    for (let i = 0; i < BS; i++) src[i] = (a[i] + b[i]) * 0.25 * bright + t[i] * 0.8;
    const muls = this.muls, rqs = BREATH_RQ, h = BREATH_H;
    muls[0] = 9; muls[1] = 5; muls[2] = 3.5 * bright; muls[3] = 2.5 * bright; muls[4] = 1.5 * bright;
    sig.fill(0);
    for (let j = 0; j < 5; j++) { this.rz[j].ar(src, f32(f * h[j]), rqs[j], t); const m = muls[j]; for (let i = 0; i < BS; i++) sig[i] += t[i] * m; }
    this.lp.ar(sig, Math.min(f * 8, 11000), t);
    this.envA.fill(e, k);
    for (let i = 0; i < BS; i++) t[i] *= k[i] * amp * 1.29;
    const L = S.zero(), R = S.zero();
    this.pan.addK(t, this.curPan(), 1, L, R);
    this.out(B, S, L, R, p.rev ?? 0.35, p.dly ?? 0.08);
    if (this.env.done) this.done = true;
  }
}

// Below this, what is left of a decay is under half the smallest float (2^-150): in a Float32Array it is exactly 0.
// Let run on, it reaches the denormal doubles, whose arithmetic is many times slower, and stays there: a browser's
// audio thread does not flush them to 0.
const GONE = 1e-60;

// Decay2.ar(Impulse.ar(0), a, d)
class Strike {
  constructor(sr, a, d) { this.d = new Decay2(sr); this.a = a; this.dd = d; this.first = true; this.over = false; this.imp = new Float32Array(BS); }
  ar(out) {
    if (this.over) { out.fill(0); return; }
    this.imp.fill(0); if (this.first) { this.imp[0] = 1; this.first = false; }
    this.d.ar(this.imp, this.a, this.dd, out);
    this.over = this.d.ya < GONE && this.d.yb < GONE;
  }
}

// ── \tine: kalimba ───────────────────────────────────────────────────────────
export class Tine extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const dec = p.dec ?? 1.2;
    this.st = new Strike(this.sr, 0.0004, 0.003); this.wn = new WhiteNoise(this.rg);
    this.kl = new Klank(this.sr, 3); this.lp = new LPF(this.sr); this.pan = new Pan2(p.pan ?? 0);
    this.life = lineBlocks(dec * 1.3 + 0.05, this.kr);
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 440, dec = p.dec ?? 1.2, bright = p.bright ?? 0.5, amp = p.amp ?? 0.1;
    const exc = S.get(), n = S.get(), sig = S.get(), t = S.get();
    this.st.ar(exc); this.wn.ar(n);
    for (let i = 0; i < BS; i++) exc[i] *= 1 + n[i] * 0.3 * bright;
    const { f: kf, a: ka, d: kd } = this.kl;
    kf[0] = freq; kf[1] = freq * 5.95; kf[2] = freq * 13.1; ka[0] = 1; ka[1] = 0.45 * bright; ka[2] = 0.2 * bright; kd[0] = dec; kd[1] = dec * 0.22; kd[2] = dec * 0.09;
    this.kl.ar(exc, kf, ka, kd, sig);
    this.lp.ar(sig, Math.min(freq * 16, 13000), t);
    for (let i = 0; i < BS; i++) t[i] *= amp * 0.0332;
    const L = S.zero(), R = S.zero();
    this.pan.addK(t, this.curPan(), 1, L, R);
    this.out(B, S, L, R, p.rev ?? 0.25, p.dly ?? 0.12);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \pluck: a plucked string (SuperCollider's Pluck, Karplus-Strong) ─────────
export class PluckV extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const dec = p.dec ?? 1.2, bright = p.bright ?? 0.5;
    this.st = new Strike(this.sr, 0.0003, f32(0.002 + f32(0.004 * f32(1 - bright)))); this.wn = new WhiteNoise(this.rg);
    this.pl = new Pluck(this.sr, 0.05); this.lp = new LPF(this.sr); this.pan = new Pan2(p.pan ?? 0);
    this.life = lineBlocks(dec * 1.2 + 0.05, this.kr);
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 220, dec = p.dec ?? 1.2, bright = p.bright ?? 0.5, amp = p.amp ?? 0.1, coef = p.coef ?? 0.35;
    const exc = S.get(), n = S.get(), sig = S.get(), t = S.get();
    this.st.ar(exc); this.wn.ar(n);
    const nm = f32(0.25 * bright);
    for (let i = 0; i < BS; i++) exc[i] += n[i] * nm;
    this.pl.kk(exc, 1, f32(1 / freq), dec, coef, sig);
    this.lp.ar(sig, Math.min(freq * 12, 12000), t);
    for (let i = 0; i < BS; i++) t[i] *= amp;
    const L = S.zero(), R = S.zero();
    this.pan.addK(t, this.curPan(), 1, L, R);
    this.out(B, S, L, R, p.rev ?? 0.2, p.dly ?? 0.1);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \wood: low knock ─────────────────────────────────────────────────────────
export class Wood extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const dec = p.dec ?? 0.5;
    this.st = new Strike(this.sr, 0.0008, 0.006); this.wn = new WhiteNoise(this.rg); this.bp = new BPF(this.sr);
    this.kl = new Klank(this.sr, 3); this.lp = new LPF(this.sr); this.pan = new Pan2(p.pan ?? 0);
    this.life = lineBlocks(dec * 1.2 + 0.05, this.kr);
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 110, dec = p.dec ?? 0.5, bright = p.bright ?? 0.5, amp = p.amp ?? 0.1;
    const exc = S.get(), n = S.get(), bp = S.get(), sig = S.get(), t = S.get();
    this.st.ar(exc); this.wn.ar(n); this.bp.ar(n, 1800, 0.5, bp);
    for (let i = 0; i < BS; i++) exc[i] *= 1 + bp[i] * 0.6 * bright;
    const { f: kf, a: ka, d: kd } = this.kl;
    kf[0] = freq; kf[1] = freq * 3.93; kf[2] = freq * 9.24; ka[0] = 1; ka[1] = 0.3 * bright; ka[2] = 0.1 * bright; kd[0] = dec; kd[1] = dec * 0.22; kd[2] = dec * 0.06;
    this.kl.ar(exc, kf, ka, kd, sig);
    this.lp.ar(sig, Math.min(freq * 12, 9000), t);
    for (let i = 0; i < BS; i++) t[i] *= amp * 0.0224;
    const L = S.zero(), R = S.zero();
    this.pan.addK(t, this.curPan(), 1, L, R);
    this.out(B, S, L, R, p.rev ?? 0.15, p.dly ?? 0.05);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \bite: FM thump with a falling pitch and a shell click ───────────────────
export class Bite extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const dec = p.dec ?? 0.35;
    this.env = new EnvGen(perc(0.002, dec, 1, -4), this.sr);
    this.penv = new EnvGen({ levels: [1.9, 1], times: [0.045], curves: -6 }, this.sr);
    this.cenv = new EnvGen(perc(0.0005, 0.012, 1, -4), this.sr);
    this.o1 = new SinOsc(this.sr); this.o2 = new SinOsc(this.sr);
    this.wn = new WhiteNoise(this.rg); this.bp = new BPF(this.sr); this.pan = new Pan2(p.pan ?? 0);
    this.life = lineBlocks(dec * 1.3 + 0.05, this.kr);
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 73, bright = p.bright ?? 0.5, amp = p.amp ?? 0.1;
    const env = S.get(), pe = S.get(), f1 = S.get(), f2 = S.get(), m = S.get(), sig = S.get(), n = S.get(), c = S.get(), ce = S.get();
    this.env.ar(env); this.penv.ar(pe);
    for (let i = 0; i < BS; i++) { f1[i] = freq * pe[i]; f2[i] = freq * 2 * pe[i]; }
    this.o2.ai(f2, m);
    for (let i = 0; i < BS; i++) m[i] *= env[i] * (1 + 2 * bright);
    this.o1.aa(f1, m, sig);
    this.wn.ar(n); this.bp.ar(n, 2200 + bright * 1500, 0.3, c); this.cenv.ar(ce);
    for (let i = 0; i < BS; i++) sig[i] = (Math.tanh(sig[i] * 1.3) * env[i] + c[i] * ce[i] * 0.6) * amp * 1.17;
    const L = S.zero(), R = S.zero();
    this.pan.addK(sig, this.curPan(), 1, L, R);
    this.out(B, S, L, R, p.rev ?? 0.12, p.dly ?? 0.06);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \drop: bubble ────────────────────────────────────────────────────────────
export class Drop extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const dec = p.dec ?? 0.06;
    this.env = new EnvGen(perc(0.001, dec, 1, -4), this.sr);
    this.fe = new EnvGen({ levels: [0, 1], times: [dec], curves: 2 }, this.sr);
    this.o = new SinOsc(this.sr); this.pan = new Pan2(p.pan ?? 0);
    this.life = lineBlocks(dec + 0.05, this.kr);
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 900, rise = p.rise ?? 1.7, amp = p.amp ?? 0.1;
    const env = S.get(), fe = S.get(), sig = S.get();
    this.env.ar(env); this.fe.ar(fe);
    for (let i = 0; i < BS; i++) fe[i] = freq * (1 + (rise - 1) * fe[i]);
    this.o.ai(fe, sig);
    for (let i = 0; i < BS; i++) sig[i] *= env[i] * amp * 1.88;
    const L = S.zero(), R = S.zero();
    this.pan.addK(sig, this.curPan(), 1, L, R);
    this.out(B, S, L, R, p.rev ?? 0.35, p.dly ?? 0.15);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \tick: snapping shrimp ───────────────────────────────────────────────────
export class Tick extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const dec = p.dec ?? 0.03;
    this.st = new Strike(this.sr, 0.0002, 0.002); this.wn = new WhiteNoise(this.rg);
    this.rz = new Ringz(this.sr); this.hp = new HPF(this.sr); this.pan = new Pan2(p.pan ?? 0);
    this.life = lineBlocks(dec * 3 + 0.05, this.kr);
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 3000, dec = p.dec ?? 0.03, amp = p.amp ?? 0.1;
    const e = S.get(), n = S.get(), sig = S.zero(), t = S.get();
    this.st.ar(e); this.wn.ar(n);
    for (let i = 0; i < BS; i++) e[i] *= n[i];
    this.rz.arAdd(e, freq, dec, 1, sig);
    this.hp.ar(sig, 400, t);
    for (let i = 0; i < BS; i++) t[i] *= amp * 0.5;
    const L = S.zero(), R = S.zero();
    this.pan.addK(t, this.curPan(), 1, L, R);
    this.out(B, S, L, R, p.rev ?? 0.25, p.dly ?? 0.1);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \glint: sparkle grain ────────────────────────────────────────────────────
export class Glint extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const dec = p.dec ?? 0.12;
    this.env = new EnvGen(perc(0.002, dec, 1, -6), this.sr);
    this.m = new SinOsc(this.sr); this.c = new SinOsc(this.sr); this.pan = new Pan2(p.pan ?? 0);
    this.life = lineBlocks(dec + 0.05, this.kr);
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 2000, amp = p.amp ?? 0.05;
    const env = S.get(), m = S.get(), sig = S.get();
    this.env.ar(env);
    this.m.kk(f32(freq * 2.01), m);
    for (let i = 0; i < BS; i++) m[i] *= env[i] * 0.8;
    this.c.ka(freq, m, sig);
    for (let i = 0; i < BS; i++) sig[i] *= env[i] * amp * 0.91;
    const L = S.zero(), R = S.zero();
    this.pan.addK(sig, this.curPan(), 1, L, R);
    this.out(B, S, L, R, p.rev ?? 0.5, p.dly ?? 0.2);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \rustle: something swimming past (new for the field mix; not in the SC score) ──
// White noise through a resonant band that sweeps from f0 to f1 under a soft swell.
export class Rustle extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const atk = p.atk ?? 0.04, dec = p.dec ?? 0.25;
    this.env = new EnvGen({ levels: [0, 1, 0], times: [atk, dec], curves: [2, -3] }, this.sr);
    this.wn = new WhiteNoise(this.rg); this.rz = new Resonz(this.sr); this.pan = new Pan2(p.pan ?? 0);
    this.dur = atk + dec; this.life = lineBlocks(this.dur + 0.03, this.kr);
  }
  render(B, S) {
    const p = this.p, amp = p.amp ?? 0.1, f0 = p.f0 ?? 900, f1 = p.f1 ?? 1800, rq = p.rq ?? 0.2;
    const x = Math.min(1, (this.age * BS) / (this.sr * this.dur));
    const env = S.get(), n = S.get(), sig = S.get();
    this.env.ar(env); this.wn.ar(n);
    this.rz.ar(n, f0 * Math.pow(f1 / f0, x), rq, sig);
    const g = amp * 2.2 / Math.sqrt(rq);
    for (let i = 0; i < BS; i++) sig[i] *= env[i] * g;
    const L = S.zero(), R = S.zero();
    this.pan.addK(sig, this.curPan(), 1, L, R);
    this.out(B, S, L, R, p.rev ?? 0.3, p.dly ?? 0.05);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \plink: a raindrop landing on the water (new for the storm; not in the SC score) ──
// What a hydrophone hears of rain: the drop's impact, a click of bright noise a few milliseconds long, then the
// small bubble it pinches off ringing a few kHz for a few tens of milliseconds, its pitch rising only a little
// (a Minnaert bubble; bigger drops trap bigger bubbles, which ring lower). freq is the bubble's ring, chirp how
// far it rises, click the impact's share; bubble 0 leaves the click alone (a drop that traps no bubble).
export class Plink extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const dec = p.dec ?? 0.03, gap = p.gap ?? 0.003;
    this.ce = new EnvGen({ levels: [0, 1, 0], times: [0.0004, p.clickDec ?? 0.004], curves: [0, -6] }, this.sr);
    this.be = new EnvGen({ levels: [0, 0, 1, 0], times: [gap, 0.0008, dec], curves: [0, 0, -5] }, this.sr);
    this.fe = new EnvGen({ levels: [0, 0, 1], times: [gap, dec], curves: [0, -3] }, this.sr);
    this.wn = new WhiteNoise(this.rg); this.hp = new HPF(this.sr); this.o = new SinOsc(this.sr); this.pan = new Pan2(p.pan ?? 0);
    this.life = lineBlocks(gap + dec + 0.03, this.kr);
  }
  render(B, S) {
    const p = this.p, amp = p.amp ?? 0.05, freq = p.freq ?? 3500, chirp = p.chirp ?? 1.12;
    const click = p.click ?? 0.5, bubble = p.bubble ?? 1;
    const ce = S.get(), be = S.get(), fe = S.get(), n = S.get(), c = S.get(), sig = S.get();
    this.ce.ar(ce); this.be.ar(be); this.fe.ar(fe); this.wn.ar(n);
    this.hp.ar(n, p.clickHz ?? 2500, c);
    for (let i = 0; i < BS; i++) fe[i] = freq * (1 + (chirp - 1) * fe[i]);
    this.o.ai(fe, sig);
    for (let i = 0; i < BS; i++) sig[i] = (sig[i] * be[i] * bubble + c[i] * ce[i] * click * 1.6) * amp;
    const L = S.zero(), R = S.zero();
    this.pan.addK(sig, this.curPan(), 1, L, R);
    this.out(B, S, L, R, p.rev ?? 0.25, p.dly ?? 0);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \air: a held band of moving air or water (the hand's stir, scalpel, rumble and rush; new, not in the SC score) ──
// Pink noise through two resonant bands either side of the pan, their centers and levels wandering
// with the gusts. Held as a node: set amp and the rest as it goes (they glide), free it when done.
export class Air extends Voice {
  constructor(eng, p) {
    super(eng, p);
    this.p = Object.assign({ amp: 0, freq: 600, rq: 0.6, gust: 0.5, rate: 0.4, pan: 0, rev: 0.3, dly: 0 }, p);
    this.pink = [new PinkNoise(this.rg), new PinkNoise(this.rg)]; this.rz = [new Resonz(this.sr), new Resonz(this.sr)];
    this.wf = [new LFNoise2(this.kr, this.rg), new LFNoise2(this.kr, this.rg)]; this.wa = [new LFNoise2(this.kr, this.rg), new LFNoise2(this.kr, this.rg)];
    this.al = new Lag(this.kr, this.p.amp); this.fl = new Lag(this.kr, this.p.freq);
    this.aA = [new KtoA(this.p.amp), new KtoA(this.p.amp)];
    this.pans = [new Pan2(this.p.pan - 0.3), new Pan2(this.p.pan + 0.3)];
  }
  rest() { this.render(null, null, true); }
  render(B, S, resting = false) {
    const P = this.p, a = this.al.kr(P.amp, 0.25), f = this.fl.kr(P.freq, 0.4), g = P.gust;
    if (resting) return;
    const n = S.get(), t = S.get(), k = S.get(), L = S.zero(), R = S.zero();
    for (let i = 0; i < 2; i++) {
      const fi = clip(f * (1 + g * 0.45 * this.wf[i].kr(P.rate)) * (i ? 1.19 : 0.84), 40, 12000);
      const ai = a * Math.max(0, 1 + g * 0.9 * this.wa[i].kr(P.rate * 0.7)) * 1.6 / Math.sqrt(P.rq);
      this.pink[i].ar(n); this.rz[i].ar(n, f32(fi), P.rq, t);
      this.aA[i].fill(ai, k);
      for (let j = 0; j < BS; j++) t[j] *= k[j];
      this.pans[i].addK(t, clip(P.pan + (i ? 0.3 : -0.3), -1, 1), 1, L, R);
    }
    outAll(B, L, R, P.rev, P.dly, this.send);
  }
}

// SinOsc.kr: one table lookup per control block
class SinOscK {
  constructor(kr, phase0) { this.inc = (8192 * 65536) / kr; this.phase = Math.trunc(((8192 * 65536) / (Math.PI * 2)) * phase0) | 0; }
  kr(freq) { const p = this.phase >>> 0, idx = (p >>> 16) & 8191, fr = (p & 0xffff) / 65536; const v = sinTable[idx] + (sinTable[idx + 1] - sinTable[idx]) * fr; this.phase = (this.phase + Math.trunc(this.inc * freq)) | 0; return v; }
}

// ── \sea: persistent bed ─────────────────────────────────────────────────────
export class Sea extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const P = this.p = Object.assign({ amp: 0.1, f1: 38, f2: 45, f3: 50, f4: 57, f5: 64, tide: 0.5, light: 0.5, sing: 1, surf: 1, swellRate: 0.07, fade: 1, fadeTime: 8, rev: 0.3 }, p);
    this.tl = new Lag(this.kr, P.tide); this.ll = new Lag(this.kr, P.light); this.fl = new Lag(this.kr, P.fade); this.fadeA = new KtoA(0);
    this.pinks = [0, 1, 2, 3, 4].map(() => [new PinkNoise(this.rg), new PinkNoise(this.rg)]);
    this.res = [0, 1, 2, 3, 4].map(() => [new Resonz(this.sr), new Resonz(this.sr)]);
    this.nf = [0, 1, 2, 3, 4].map(() => new LFNoise2(this.kr, this.rg));
    this.na = [0, 1, 2, 3, 4].map(() => new LFNoise2(this.kr, this.rg));
    this.brown = [new BrownNoise(this.rg), new BrownNoise(this.rg)];
    this.lp = [new LPF(this.sr), new LPF(this.sr)];
    this.sw = [new SinOscK(this.kr, 0), new SinOscK(this.kr, 2)];
    this.hp = [new HPF(this.sr), new HPF(this.sr)];
    this.resA = [0, 1, 2, 3, 4].map(() => new KtoA(0)); this.wavA = [new KtoA(0), new KtoA(0)];
    this.first = true; this.fs = [0, 0, 0, 0, 0];
  }
  rest() { this.render(null, null, true); }
  render(B, S, resting = false) {
    const P = this.p;
    const tl = this.tl.kr(P.tide, 6), ll = this.ll.kr(P.light, 6);
    const fs = this.fs, fd = this.fl.kr(P.fade, P.fadeTime);
    if (resting) return;
    fs[0] = midicps(P.f1); fs[1] = midicps(P.f2); fs[2] = midicps(P.f3); fs[3] = midicps(P.f4); fs[4] = midicps(P.f5);
    const L = S.zero(), R = S.zero(), t = S.get(), n = S.get(), k = S.get();
    const resGain = 9 * P.sing * (0.5 + ll);
    for (let i = 0; i < 5; i++) {
      const f = f32(fs[i] * (1 + this.nf[i].kr(0.05) * 0.002));
      const a = (this.na[i].kr(0.02 + i * 0.013) * 0.425 + 0.575) * (6 / (i + 2)) * resGain;
      if (this.first) this.resA[i].prev = a;
      this.resA[i].fill(a, k);
      for (let c = 0; c < 2; c++) {
        this.pinks[i][c].ar(n);
        this.res[i][c].ar(n, f, 0.004, t);
        const out = c ? R : L;
        for (let j = 0; j < BS; j++) out[j] += t[j] * k[j];
      }
    }
    const cut = 180 + tl * 700 + ll * 900;
    for (let c = 0; c < 2; c++) {
      this.brown[c].ar(n); this.lp[c].ar(n, cut, t);
      const s = this.sw[c].kr(P.swellRate * (c ? 1.13 : 1)) * 0.425 + 0.575;
      const w = s * s * 0.5 * P.surf * (0.4 + tl);
      if (this.first) this.wavA[c].prev = w;
      this.wavA[c].fill(w, k);
      const out = c ? R : L;
      for (let j = 0; j < BS; j++) out[j] += t[j] * k[j];
    }
    if (this.first) this.fadeA.prev = fd;
    this.first = false;
    this.fadeA.fill(fd, k);
    this.hp[0].ar(L, 30, t); for (let j = 0; j < BS; j++) L[j] = t[j] * P.amp * 1.55 * k[j];
    this.hp[1].ar(R, 30, t); for (let j = 0; j < BS; j++) R[j] = t[j] * P.amp * 1.55 * k[j];
    outAll(B, L, R, P.rev, 0, this.send);
  }
}

// ── \drone ───────────────────────────────────────────────────────────────────
export class Drone extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const P = this.p = Object.assign({ amp: 0.1, note: 38, light: 0.5, fade: 1, fadeTime: 6, rev: 0.15 }, p);
    this.ll = new Lag(this.kr, P.light); this.fl = new Lag(this.kr, P.fade);
    this.n1 = new LFNoise2(this.kr, this.rg); this.n2 = new LFNoise2(this.kr, this.rg);
    this.m = new SinOsc(this.sr); this.a = new SinOsc(this.sr); this.b = new SinOsc(this.sr); this.h = new SinOsc(this.sr);
    this.lp = new LPF(this.sr); this.ampA = new KtoA(0); this.idxA = new KtoA(0); this.first = true;
  }
  rest() { this.render(null, null, true); }
  render(B, S, resting = false) {
    const P = this.p;
    const f = f32(midicps(P.note)), ll = this.ll.kr(P.light, 8), fd = this.fl.kr(P.fade, P.fadeTime);
    if (resting) return;
    const idx = (0.3 + 0.8 * ll) * (this.n1.kr(0.07) * 0.35 + 0.65);
    const ag = P.amp * 0.52 * (this.n2.kr(0.05) * 0.15 + 0.85) * fd;
    if (this.first) { this.idxA.prev = idx; this.ampA.prev = ag; this.first = false; }
    const m = S.get(), a = S.get(), b = S.get(), h = S.get(), k = S.get(), t = S.get();
    this.m.kk(f32(f * 2), m);
    this.idxA.fill(idx, k);
    for (let i = 0; i < BS; i++) m[i] *= k[i];
    this.a.ka(f, m, a); this.b.ka(f32(f * 1.002), m, b); this.h.kk(f32(f * 2.001), h);
    for (let i = 0; i < BS; i++) a[i] = (a[i] + b[i]) * 0.5 + h[i] * 0.18 * ll;
    this.lp.ar(a, f32(f * 6), t);
    this.ampA.fill(ag, k);
    for (let i = 0; i < BS; i++) t[i] *= k[i];
    outAll(B, t, t, P.rev, 0, this.send);
  }
}

// ── \piano: felt piano (two strings a cent apart, six stretched partials each) ──
const PIANO_FS = [1, 2, 3, 4, 5, 6].map((k) => k * Math.sqrt(1 + 0.0003 * k * k));
const PIANO_F = [...PIANO_FS.map((f) => f32(f * 0.9994)), ...PIANO_FS.map((f) => f32(f * 1.0006))];
const PIANO_A = [1, 0.5, 0.3, 0.2, 0.12, 0.08, 1, 0.5, 0.3, 0.2, 0.12, 0.08];
const PIANO_D = [0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5].map((k) => f32(1 / f32(1 + 0.55 * k)));
export class Piano extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const dec = p.dec ?? 5, felt = p.felt ?? 0.6;
    this.st = new Strike(this.sr, f32(0.0004 + f32(0.0016 * felt)), f32(0.003 + f32(0.005 * felt)));
    this.kl = new Klank(this.sr, 12); this.wn = new WhiteNoise(this.rg); this.lp = new LPF(this.sr);
    this.kenv = new EnvGen(perc(0.001, 0.07, 1, -4), this.sr); this.pan = new Pan2(p.pan ?? 0);
    this.life = lineBlocks(dec * 1.1 + 0.05, this.kr);
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 220, dec = p.dec ?? 5, felt = p.felt ?? 0.6, amp = p.amp ?? 0.1;
    const exc = S.get(), sig = S.get(), n = S.get(), kn = S.get(), ke = S.get();
    this.st.ar(exc);
    const kf = this.kl.f, kd = this.kl.d;
    for (let j = 0; j < 12; j++) { kf[j] = PIANO_F[j] * freq; kd[j] = PIANO_D[j] * dec; }
    this.kl.ar(exc, kf, PIANO_A, kd, sig);
    this.wn.ar(n); this.lp.ar(n, 260, kn); this.kenv.ar(ke);
    const g = 0.0045 * Math.sqrt(freq / 220);
    for (let i = 0; i < BS; i++) sig[i] = (sig[i] * g + kn[i] * ke[i] * felt * 0.3) * amp;
    const L = S.zero(), R = S.zero();
    this.pan.addK(sig, this.curPan(), 1, L, R);
    this.out(B, S, L, R, p.rev ?? 0.3, p.dly ?? 0.05);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \strings: detuned saw ensemble with a slow vibrato; the bow brightens as it swells ──
const STR_DET = [0.9978, 1.0013, 1.0024, 0.9989];
export class Strings extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const { atk = 3, sus = 2, rel = 5 } = p, freq = f32(p.freq ?? 220);
    this.env = new EnvGen({ levels: [0, 1, 0.85, 0], times: [atk, sus, rel], curves: [2, 0, -3] }, this.kr);
    this.n1 = new LFNoise2(this.kr, this.rg); this.vib = new SinOscK(this.kr, 0);
    this.saws = STR_DET.map((m) => new Saw(this.sr, f32(freq * m))); // at construction the vibrato is still
    this.lp = [new LPF(this.sr), new LPF(this.sr)]; this.hp = [new HPF(this.sr), new HPF(this.sr)];
    this.bal = new Balance2(p.pan ?? 0, 1); this.envA = new KtoA(0);
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 220, bright = p.bright ?? 0.5, amp = p.amp ?? 0.1;
    const e = this.env.kr();
    const f = f32(freq * (1 + this.vib.kr(5.2 + this.n1.kr(0.5) * 0.6) * 0.0022 * e));
    const a = S.get(), b = S.get(), cL = S.get(), cR = S.get(), t = S.get(), k = S.get();
    this.saws[0].kr(f32(f * STR_DET[0]), a); this.saws[1].kr(f32(f * STR_DET[1]), b);
    for (let i = 0; i < BS; i++) cL[i] = a[i] + b[i];
    this.saws[2].kr(f32(f * STR_DET[2]), a); this.saws[3].kr(f32(f * STR_DET[3]), b);
    for (let i = 0; i < BS; i++) cR[i] = a[i] + b[i];
    const cut = clip(freq * (1.5 + e * bright * 5), 60, 9000);
    this.lp[0].ar(cL, cut, t); this.hp[0].ar(t, 80, cL);
    this.lp[1].ar(cR, cut, t); this.hp[1].ar(t, 80, cR);
    const L = S.zero(), R = S.zero();
    this.bal.addK2(cL, cR, p.pan ?? 0, 1, L, R);
    this.envA.fill(e, k);
    for (let i = 0; i < BS; i++) { const g = k[i] * amp * 0.5; L[i] *= g; R[i] *= g; }
    outAll(B, L, R, p.rev ?? 0.5, p.dly ?? 0, this.send);
    if (this.env.done) this.done = true;
  }
}

// ── \vibe: vibraphone (soft mallet, tuned bar, the motor's tremolo) ──────────
export class Vibe extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const dec = p.dec ?? 3;
    this.st = new Strike(this.sr, 0.0006, 0.004); this.kl = new Klank(this.sr, 3); this.lp = new LPF(this.sr);
    this.trem = new SinOscK(this.kr, 0); this.tA = new KtoA(0); this.pan = new Pan2(p.pan ?? 0); this.first = true;
    this.life = lineBlocks(dec * 1.2 + 0.05, this.kr);
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 440, dec = p.dec ?? 3, bright = p.bright ?? 0.5, amp = p.amp ?? 0.1, depth = p.depth ?? 0.3;
    const exc = S.get(), sig = S.get(), t = S.get(), k = S.get();
    this.st.ar(exc);
    const { f: kf, a: ka, d: kd } = this.kl;
    kf[0] = freq; kf[1] = freq * 3.99; kf[2] = freq * 10.1; ka[0] = 1; ka[1] = 0.3 * bright; ka[2] = 0.1 * bright; kd[0] = dec; kd[1] = dec * 0.25; kd[2] = dec * 0.08;
    this.kl.ar(exc, kf, ka, kd, sig);
    this.lp.ar(sig, Math.min(freq * 14, 12000), t);
    const tv = 1 - depth * (this.trem.kr(p.trem ?? 4.5) * 0.5 + 0.5);
    if (this.first) { this.tA.prev = tv; this.first = false; }
    this.tA.fill(tv, k);
    for (let i = 0; i < BS; i++) t[i] *= k[i] * amp * 0.03;
    const L = S.zero(), R = S.zero();
    this.pan.addK(t, p.pan ?? 0, 1, L, R);
    outAll(B, L, R, p.rev ?? 0.35, p.dly ?? 0.15, this.send);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \swarm: a multitude heard from afar (bands of soft-attack resonator pairs rung by Dust) ──
const SWARM_POS = [-0.75, 0.55, -0.35, 0.15, -0.15, 0.35, -0.55, 0.75];
// (each band's parameters' names: f1, d1, a1, ...)
const SWARM_F = SWARM_POS.map((_, i) => `f${i + 1}`), SWARM_D = SWARM_POS.map((_, i) => `d${i + 1}`), SWARM_A = SWARM_POS.map((_, i) => `a${i + 1}`);
export class Swarm extends Voice {
  constructor(eng, p) {
    super(eng, p);
    this.p = Object.assign({ amp: 1, atk: 0.03, ring: 0.4, cut: 4000, rev: 0.6, dly: 0.1 }, p);
    for (let i = 1; i <= 8; i++) for (const [c, v] of [['f', 60], ['d', 0], ['a', 0]]) if (this.p[c + i] == null) this.p[c + i] = v;
    this.dust = SWARM_POS.map(() => new Dust(this.sr, this.rg));
    this.rz = SWARM_POS.map(() => [new Formlet(this.sr), new Formlet(this.sr)]);
    this.lp = [new LPF(this.sr), new LPF(this.sr)];
    this.pans = SWARM_POS.map((x) => new Pan2(x));
    this.aA = SWARM_POS.map((_, i) => new KtoA(this.p['a' + (i + 1)]));
  }
  render(B, S) {
    const P = this.p, ring = P.ring, atk = P.atk;
    const x = S.get(), k = S.get(), t = S.get(), L = S.zero(), R = S.zero();
    for (let i = 0; i < 8; i++) {
      const d = P[SWARM_D[i]], a = P[SWARM_A[i]], f = midicps(P[SWARM_F[i]]);
      if (d > 0) this.dust[i].ar(d, x); else x.fill(0); // (no impulses: skip the random draws)
      this.aA[i].fill(a, k);
      for (let j = 0; j < BS; j++) x[j] *= k[j];
      t.fill(0);
      this.rz[i][0].arAdd(x, f32(f * 0.9971), atk, ring, 1, t); this.rz[i][1].arAdd(x, f32(f * 1.0029), atk, ring, 1, t);
      this.pans[i].addK(t, SWARM_POS[i], 1, L, R);
    }
    this.lp[0].ar(L, P.cut, x); this.lp[1].ar(R, P.cut, t);
    for (let j = 0; j < BS; j++) { L[j] = x[j] * P.amp; R[j] = t[j] * P.amp; }
    outAll(B, L, R, P.rev, P.dly, this.send);
  }
}

// ── \wave: one swell of water washing in and drawing back, brightening as it crests ──
export class Wave extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const dur = p.dur ?? 7;
    this.env = new EnvGen({ levels: [0, 1, 0.3, 0], times: [dur * 0.4, dur * 0.2, dur * 0.4], curves: [2, -2, -2] }, this.kr);
    this.pink = [new PinkNoise(this.rg), new PinkNoise(this.rg)]; this.lp = [new LPF(this.sr), new LPF(this.sr)];
    this.n1 = new LFNoise2(this.kr, this.rg); this.bal = new Balance2(p.pan ?? 0, 1);
    this.envA = new KtoA(0); this.first = true; this.c2 = [null, null];
  }
  render(B, S) {
    const p = this.p, bright = p.bright ?? 0.5, amp = p.amp ?? 0.1;
    const e = this.env.kr();
    if (this.first) { this.envA.prev = e; this.first = false; }
    const ke = this.envA.fill(e, S.get());
    const n = S.get(), c2 = this.c2;
    c2[0] = S.get(); c2[1] = S.get();
    const cut = 200 + e * e * 2400 * bright;
    for (let c = 0; c < 2; c++) {
      const o = c2[c];
      this.pink[c].ar(n); this.lp[c].ar(n, cut, o);
      for (let i = 0; i < BS; i++) o[i] *= ke[i];
    }
    const L = S.zero(), R = S.zero();
    this.bal.addK2(c2[0], c2[1], (p.pan ?? 0) + this.n1.kr(0.25) * 0.3, 1, L, R);
    for (let i = 0; i < BS; i++) { L[i] *= amp; R[i] *= amp; }
    outAll(B, L, R, p.rev ?? 0.4, 0, this.send);
    if (this.env.done) this.done = true;
  }
}

// ── \pingpong: delay (LocalIn/LocalOut feedback is one block late) ───────────
export class PingPong {
  constructor(sr, p = {}) {
    this.p = Object.assign({ tl: 0.54, tr: 0.36, fb: 0.45, rev: 0.4 }, p); this.ctl = BS / sr;
    this.d1 = new DelayC(sr, 1.5); this.d2 = new DelayC(sr, 1.5); this.hp = new HPF(sr); this.lp = new LPF(sr);
    this.fb = new Float32Array(BS);
  }
  process(B, S) {
    const P = this.p, x = S.get(), l = S.get(), t = S.get(), r = S.get();
    for (let i = 0; i < BS; i++) x[i] = (B.dlyL[i] + B.dlyR[i]) * 0.7 + this.fb[i] * P.fb;
    this.d1.kr(x, P.tl - this.ctl, l);
    this.hp.ar(l, 300, t); this.lp.ar(t, 4200, l);
    this.d2.kr(l, P.tr, r);
    this.fb.set(r);
    for (let i = 0; i < BS; i++) { B.dryL[i] += l[i]; B.dryR[i] += r[i]; B.revL[i] += l[i] * P.rev; B.revR[i] += r[i] * P.rev; }
  }
}

// ── \fdn: 8-line feedback delay network reverb ───────────────────────────────
const FDN_TIMES = [0.0503, 0.0611, 0.0719, 0.0823, 0.0937, 0.1049, 0.1153, 0.1279], FDN_AP = [0.0047, 0.0071, 0.0113, 0.0163];
export class FDN {
  constructor(sr, rg, p = {}) {
    // (space and wet: the viewer's mix, Settings → Audio → Space: the decay's multiple and the wet share's)
    this.p = Object.assign({ decay: 9, damp: 5000, size: 1.3, mix: 0.9, space: 1, wet: 1 }, p); this.ctl = BS / sr;
    this.pre = [new DelayN(sr, 0.06), new DelayN(sr, 0.06)];
    this.ap = [0, 1, 2, 3].map(() => [new AllpassC(sr, 0.05), new AllpassC(sr, 0.05)]);
    this.dl = Array.from({ length: 8 }, () => new DelayC(sr, 0.5));
    this.nz = Array.from({ length: 8 }, () => new LFNoise2(sr, rg));
    this.hp = Array.from({ length: 8 }, () => new HPF(sr)); this.lp = Array.from({ length: 8 }, () => new LPF(sr));
    this.outHp = [new HPF(sr), new HPF(sr)];
    this.loc = Array.from({ length: 8 }, () => new Float32Array(BS));
    this.x = Array.from({ length: 8 }, () => new Float32Array(BS));
    let h = [[1]];
    for (let k = 0; k < 3; k++) h = [...h.map((r) => [...r, ...r]), ...h.map((r) => [...r, ...r.map((v) => -v)])];
    this.H = h;
    this.times = new Array(8).fill(0); this.g = new Array(8).fill(0);
  }
  process(B, S) {
    const P = this.p, times = this.times, g = this.g;
    for (let c = 0; c < 8; c++) times[c] = FDN_TIMES[c] * P.size;
    const sL = S.get(), sR = S.get(), t = S.get(), dt = S.get();
    this.pre[0].ar(B.revL, 0.035, sL); this.pre[1].ar(B.revR, 0.035, sR);
    const apt = FDN_AP;
    for (let i = 0; i < 4; i++) { this.ap[i][0].ar(sL, apt[i], 0.3, t); sL.set(t); this.ap[i][1].ar(sR, f32(apt[i] * 1.13), 0.3, t); sR.set(t); }
    const x = this.x;
    for (let c = 0; c < 8; c++) {
      const src = c & 1 ? sR : sL, li = this.loc[c];
      for (let i = 0; i < BS; i++) t[i] = li[i] + src[i];
      this.nz[c].ar(0.12, dt);
      const base = times[c] - this.ctl;
      for (let i = 0; i < BS; i++) dt[i] = base + (dt[i] * 0.00075 + 0.00075);
      this.dl[c].ar(t, dt, x[c]);
      this.hp[c].ar(x[c], 70, t); this.lp[c].ar(t, P.damp, x[c]);
    }
    for (let c = 0; c < 8; c++) g[c] = Math.pow(10, (-3 * times[c]) / (P.decay * P.space));
    const s8 = 1 / Math.sqrt(8);
    for (let r = 0; r < 8; r++) {
      const row = this.H[r], li = this.loc[r], gr = g[r] * s8;
      for (let i = 0; i < BS; i++) { let acc = 0; for (let c = 0; c < 8; c++) acc += row[c] * x[c][i]; li[i] = acc * gr; }
    }
    const yL = S.get(), yR = S.get();
    for (let i = 0; i < BS; i++) { yL[i] = (x[0][i] + x[2][i] + x[4][i] + x[6][i]) * 0.3; yR[i] = (x[1][i] + x[3][i] + x[5][i] + x[7][i]) * 0.3; }
    const mix = P.mix * P.wet;
    this.outHp[0].ar(yL, 140, t); for (let i = 0; i < BS; i++) B.dryL[i] += t[i] * mix;
    this.outHp[1].ar(yR, 140, t); for (let i = 0; i < BS; i++) B.dryR[i] += t[i] * mix;
  }
}

// ── \master: high-pass, bass to mono, EQ, tone, glue compression, saturation, limiter ──
export class Master {
  constructor(sr, p = {}) {
    // (toneMul, air and airHz: the viewer's mix, Settings → Audio → Tone: the tone's multiple, the high shelf in dB
    // and its corner)
    this.p = Object.assign({ gain: 1, tone: 16000, toneLag: 6, thresh: 0.3, drive: 1.2, ceiling: 0.8, toneMul: 1, air: 2.5, airHz: 8000 }, p);
    const two = (make) => [make(), make()];
    this.hp28 = two(() => new HPF(sr));
    this.lo1 = two(() => new LPF(sr)); this.lo2 = two(() => new LPF(sr));
    this.hi1 = two(() => new HPF(sr)); this.hi2 = two(() => new HPF(sr));
    this.dc = two(() => new LeakDC()); this.ls = two(() => new BLowShelf(sr)); this.hs = two(() => new BHiShelf(sr));
    this.bl = two(() => new BLowPass(sr)); this.tone = new Lag(sr / BS, this.p.tone);
    this.comp = two(() => new Compander(sr)); this.lpa = two(() => new LPF(sr)); this.lpb = two(() => new LPF(sr));
    this.lim = two(() => new Limiter(sr, 0.01)); this.gainA = two(() => new KtoA(this.p.gain));
    this.ins = [null, null]; this.x = [null, null]; this.lo = [null, null]; this.outs = [null, null]; // (filled each block)
  }
  process(B, S, outL, outR) {
    const P = this.p, ins = this.ins, x = this.x, lo = this.lo, outs = this.outs;
    ins[0] = B.dryL; ins[1] = B.dryR; x[0] = S.get(); x[1] = S.get(); lo[0] = S.get(); lo[1] = S.get();
    const t = S.get(), ctl = S.get(), k = S.get();
    for (let c = 0; c < 2; c++) {
      this.hp28[c].ar(ins[c], 28, x[c]);
      this.lo1[c].ar(x[c], 120, t); this.lo2[c].ar(t, 120, lo[c]);
      this.hi1[c].ar(x[c], 120, t); this.hi2[c].ar(t, 120, x[c]);
    }
    for (let i = 0; i < BS; i++) { const m = (lo[0][i] + lo[1][i]) * 0.5; x[0][i] += m; x[1][i] += m; }
    const tone = Math.min(18000, Math.max(300, this.tone.kr(P.tone * P.toneMul, P.toneLag)));
    for (let c = 0; c < 2; c++) {
      this.dc[c].ar(x[c], t); this.ls[c].ar(t, 150, 1, 0, x[c]); this.hs[c].ar(x[c], P.airHz, 1, P.air, t);
      this.bl[c].ar(t, f32(tone), 0.8, x[c]);
      this.gainA[c].fill(P.gain, k);
      for (let i = 0; i < BS; i++) x[c][i] *= k[i];
    }
    for (let i = 0; i < BS; i++) ctl[i] = (x[0][i] + x[1][i]) * 0.5;
    const dn = Math.tanh(P.drive);
    outs[0] = outL; outs[1] = outR;
    for (let c = 0; c < 2; c++) {
      this.comp[c].ar(x[c], ctl, P.thresh, 1, 0.5, 0.03, 0.4, t);
      for (let i = 0; i < BS; i++) t[i] = Math.tanh(t[i] * P.drive) / dn;
      this.lpa[c].ar(t, 15000, x[c]); this.lpb[c].ar(x[c], 15000, t);
      this.lim[c].ar(t, P.ceiling, x[c]);
      const o = outs[c];
      for (let i = 0; i < BS; i++) o[i] = clip(x[c][i], -0.97, 0.97);
    }
  }
}

// ── \pop: jelly membrane rupture (refined hydro-gel snap — zero cartoon elasticity) ──
// Tactile yet restrained underwater membrane rupture: soft low pressure drop (175->108 Hz),
// delicate wet-gel stereo tear, and fragile double key-tuned harmonic shimmer.
export class Pop extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const dec = p.dec ?? 0.55;
    this.pEnv = new EnvGen(perc(0.0015, 0.058, 1, -6), this.sr);
    this.fEnv = new EnvGen({ levels: [175, 108], times: [0.036], curves: -4 }, this.sr);
    this.tEnv = new EnvGen(perc(0.001, 0.095, 1, -4), this.sr);
    this.osc = new SinOsc(this.sr);
    this.pk = new PinkNoise(this.rg);
    this.bpL = new BPF(this.sr); this.bpR = new BPF(this.sr);
    this.r1 = new Ringz(this.sr); this.r2 = new Ringz(this.sr);
    this.st = new Strike(this.sr, 0.0004, 0.003);
    this.pan = new Pan2(p.pan ?? 0); this.bal = new Balance2(p.pan ?? 0, 1);
    this.dur = dec; this.life = lineBlocks(Math.max(dec, 0.65) + 0.18, this.kr);
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 260, bright = p.bright ?? 0.65, amp = p.amp ?? 0.1;
    const pe = S.get(), fe = S.get(), te = S.get(), sub = S.get(), pn = S.get();
    const tL = S.get(), tR = S.get(), se = S.get(), sh = S.zero();
    const x = Math.min(1, (this.age * BS) / (this.sr * 0.1));
    this.pEnv.ar(pe); this.fEnv.ar(fe); this.tEnv.ar(te);
    this.osc.ai(fe, sub); this.pk.ar(pn); this.st.ar(se);
    // delicate wet-gel stereo rip widening gently
    const baseF = 1250 + 550 * bright;
    this.bpL.ar(pn, f32(baseF - 520 * x), 0.75, tL);
    this.bpR.ar(pn, f32(baseF * 1.15 - 600 * x), 0.75, tR);
    // fragile key-tuned double harmonic shimmer dissolving into the room
    const fH1 = Math.min(freq * 2, 4200), fH2 = Math.min(freq * 3.005, 5800);
    this.r1.arAdd(se, f32(fH1), 0.55, 0.015 * (0.5 + 0.6 * bright), sh);
    this.r2.arAdd(se, f32(fH2), 0.35, 0.0085 * (0.5 + 0.6 * bright), sh);
    for (let i = 0; i < BS; i++) {
      sub[i] = (sub[i] * pe[i] * 0.72 + sh[i]) * amp;
      const tg = te[i] * amp * 0.95;
      tL[i] *= tg; tR[i] *= tg;
    }
    const L = S.zero(), R = S.zero();
    const pan = this.curPan();
    this.pan.addK(sub, pan, 1, L, R);
    this.bal.addK2(tL, tR, pan, 1, L, R);
    this.out(B, S, L, R, p.rev ?? 0.45, p.dly ?? 0.14);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \wake: cells swimming quickly past (Hybrid Swim E + Swim C) ──
// Velvety low-passed BrownNoise hydrophone eddy gently pulse-modulated at flagella beat rate,
// layered with a whisper-subtle key-tuned Formlet harmonic water wake & micro-Doppler pass-by.
export class Wake extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const dur = p.dur ?? 0.56;
    this.dur = dur;
    this.env = new EnvGen({ levels: [0, 1, 0], times: [dur * 0.35, dur * 0.65], curves: [2, -2.5] }, this.sr);
    this.br = new BrownNoise(this.rg); this.pk = new PinkNoise(this.rg);
    this.lp = new LPF(this.sr); this.hp = new HPF(this.sr);
    this.lfo = new SinOsc(this.sr);
    this.r1 = new Formlet(this.sr); this.r2 = new Formlet(this.sr); this.hlp = new LPF(this.sr);
    this.pan = new Pan2(p.pan ?? 0);
    this.life = lineBlocks(dur + 0.24, this.kr);
  }
  render(B, S) {
    const p = this.p, amp = p.amp ?? 0.12, beatHz = p.beat ?? 13, harm = p.harm ?? 0.34;
    const f1 = p.f1 ?? 261.6, f2 = p.f2 ?? 392.0;
    const e = S.get(), bn = S.get(), f = S.get(), h = S.get(), m = S.get();
    const pn = S.get(), acc = S.zero(), ho = S.get();
    const x = Math.min(1, (this.age * BS) / (this.sr * this.dur));
    this.env.ar(e);
    // 1. Silky hydrophone eddy + subtle living cilia/flagella pulse (zero resonant sweep)
    this.br.ar(bn); this.lfo.kk(f32(beatHz * (1.08 - 0.16 * x)), m);
    this.lp.ar(bn, f32(360 - 115 * x), f); this.hp.ar(f, 65, h);
    // 2. Subtle key-tuned harmonic water wake with gentle micro-Doppler glide
    if (harm > 1e-4) {
      this.pk.ar(pn);
      for (let i = 0; i < BS; i++) pn[i] *= e[i] * 0.055;
      const dop = 1.012 - 0.024 * x;
      this.r1.arAdd(pn, f32(Math.min(f1 * dop, 3200)), 0.02, 0.14, 1.0, acc);
      this.r2.arAdd(pn, f32(Math.min(f2 * dop, 4200)), 0.02, 0.11, 0.55, acc);
      this.hlp.ar(acc, 1650, ho);
      for (let i = 0; i < BS; i++) h[i] = (h[i] * e[i] * (0.74 + 0.26 * m[i]) + ho[i] * harm) * amp;
    } else {
      for (let i = 0; i < BS; i++) h[i] = h[i] * e[i] * (0.74 + 0.26 * m[i]) * amp;
    }
    const L = S.zero(), R = S.zero();
    this.pan.addK(h, this.curPan(), 1, L, R);
    this.out(B, S, L, R, p.rev ?? 0.38, p.dly ?? 0.06);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \crumble: stone grain or spent pyrite framboid breaking down into silt ──
// Damp underwater mineral micro-fissure giving way to a warm 1.45s tumbling silt cascade,
// with a delicate crystalline pyrite shimmer when `framboid > 0.5`.
export class Crumble extends Voice {
  constructor(eng, p) {
    super(eng, p);
    this.cEnv = new EnvGen(perc(0.0015, 0.04, 1, -5.5), this.sr);
    this.gEnv = new EnvGen({ levels: [0, 1, 0.4, 0], times: [0.06, 0.48, 0.92], curves: [1.5, -2, -3] }, this.kr);
    this.wn = new WhiteNoise(this.rg); this.br = new BrownNoise(this.rg);
    this.rCrack = new Resonz(this.sr); this.rBody = new Resonz(this.sr);
    this.lp = new LPF(this.sr); this.hp = new HPF(this.sr);
    this.dL = new Dust(this.sr, this.rg); this.dR = new Dust(this.sr, this.rg);
    this.fL = new Formlet(this.sr); this.fR = new Formlet(this.sr);
    this.rGlint = new Ringz(this.sr); this.st = new Strike(this.sr, 0.0005, 0.004);
    this.pan = new Pan2(p.pan ?? 0); this.bal = new Balance2(p.pan ?? 0, 1);
    this.life = lineBlocks(1.65, this.kr);
  }
  render(B, S) {
    const p = this.p, amp = p.amp ?? 0.11, fKey = p.freq ?? 293.66, framb = (p.framboid ?? 0) > 0.5;
    const ce = S.get(), se = S.get(), n = S.get(), k1 = S.get(), k2 = S.get();
    const bn = S.get(), bf = S.get(), bh = S.get(), iL = S.get(), iR = S.get();
    const gL = S.zero(), gR = S.zero(), sh = S.zero();
    const x = Math.min(1, (this.age * BS) / (this.sr * 1.45));
    const ge = this.gEnv.kr();
    this.cEnv.ar(ce); this.st.ar(se); this.wn.ar(n);
    for (let i = 0; i < BS; i++) n[i] *= ce[i];
    // muted underwater stone / pyrite micro-fissure
    this.rCrack.ar(n, framb ? 1320 : 840, 0.16, k1);
    this.rBody.ar(n, framb ? 390 : 250, 0.09, k2);
    // subtle metallic crystal glint on pyrite framboids
    this.rGlint.arAdd(se, f32(Math.min(fKey * (framb ? 3.01 : 1.5), 4800)), framb ? 0.55 : 0.25, framb ? 0.015 : 0.005, sh);
    // warm submerged sediment sigh + tumbling silt micro-grains
    this.br.ar(bn); this.lp.ar(bn, f32(360 - 140 * x), bf); this.hp.ar(bf, 85, bh);
    const dens = 44 * ge;
    if (dens > 0.05) { this.dL.ar(dens, iL); this.dR.ar(dens * 0.91, iR); } else { iL.fill(0); iR.fill(0); }
    const cf = (framb ? 1420 : 1040) * (1 - 0.45 * x);
    this.fL.arAdd(iL, f32(cf), 0.005, 0.026, amp * 0.42 * ge, gL);
    this.fR.arAdd(iR, f32(cf * 1.15), 0.005, 0.026, amp * 0.42 * ge, gR);
    for (let i = 0; i < BS; i++) k1[i] = (k1[i] * 0.48 + k2[i] * 0.65 + sh[i] + bh[i] * 0.38 * ge) * amp;
    const L = S.zero(), R = S.zero();
    const pan = this.curPan();
    this.pan.addK(k1, pan, 1, L, R);
    this.bal.addK2(gL, gR, pan, 1, L, R);
    this.out(B, S, L, R, p.rev ?? 0.45, p.dly ?? 0.12);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \undercurrent: zoomed-in micro-biome ambient undercurrents (8 gated layers) ──
// Persistent zero-allocation voice in the 'water' layer. Each micro-biome smoothly crossfades
// over ~3.5s when zoomed in on a dominant environment, and skips DSP entirely when at 0:
//   husks  - dry fragile papery-amber shell micro-crackles & hollow cavity hum
//   empty  - abyssal hydrophone solitude & slow deep sub-pressure waves
//   silt   - warm submerged mineral sediment tumbling gently in water
//   reef   - solid stony cavern fifth-resonance
//   vent   - oxidizing pyrite framboid geothermal micro-simmer & warm hum
//   ice    - sub-ice glacial glass air & sparse muffled frozen micro-creaks
//   shade  - hushed, sheltered duckweed canopy emerald understory warmth
//   colony - velvety breathing biological resonance of living jelly/bonded tissue
const BIOMES = ['husks', 'empty', 'silt', 'reef', 'vent', 'ice', 'shade', 'colony'];
export class Undercurrent extends Voice {
  constructor(eng, p) {
    super(eng, p);
    this.p = Object.assign({
      note: 48, amp: 1, fade: 1, fadeTime: 6, rev: 0.48, dly: 0.08,
      husks: 0, empty: 0, silt: 0, reef: 0, vent: 0, ice: 0, shade: 0, colony: 0,
    }, p);
    this.lags = Object.fromEntries(BIOMES.map((k) => [k, new Lag(this.kr, 0)]));
    this.fadeLag = new Lag(this.kr, this.p.fade);
    // shared low-cost noise & modulation sources
    this.pkL = new PinkNoise(this.rg); this.pkR = new PinkNoise(this.rg);
    this.br = new BrownNoise(this.rg);
    this.n1 = new LFNoise2(this.kr, this.rg); this.n2 = new LFNoise2(this.kr, this.rg);
    // husks
    this.hDustL = new Dust(this.sr, this.rg); this.hDustR = new Dust(this.sr, this.rg);
    this.hBpL = new BPF(this.sr); this.hBpR = new BPF(this.sr);
    this.hR1 = new Resonz(this.sr); this.hR2 = new Resonz(this.sr);
    // empty open water
    this.eO1 = new SinOsc(this.sr); this.eO2 = new SinOsc(this.sr); this.eLp = new LPF(this.sr);
    // dense silt
    this.sDustL = new Dust(this.sr, this.rg); this.sDustR = new Dust(this.sr, this.rg);
    this.sFL = new Formlet(this.sr); this.sFR = new Formlet(this.sr);
    this.sLp = new LPF(this.sr); this.sBp = new BPF(this.sr);
    // stone reef
    this.r1 = new Resonz(this.sr); this.r2 = new Resonz(this.sr);
    this.r3 = new Resonz(this.sr); this.r4 = new Resonz(this.sr);
    // pyrite framboid thermal vent
    this.vDustL = new Dust(this.sr, this.rg); this.vDustR = new Dust(this.sr, this.rg);
    this.vFL = new Formlet(this.sr); this.vFR = new Formlet(this.sr);
    this.vOsc = new SinOsc(this.sr); this.vLp = new LPF(this.sr);
    // frozen ice sheet
    this.iR1 = new Resonz(this.sr); this.iR2 = new Resonz(this.sr);
    this.iDust = new Dust(this.sr, this.rg); this.iF = new Formlet(this.sr);
    // duckweed canopy shade
    this.shBp = new BPF(this.sr); this.shLp = new LPF(this.sr);
    // living jelly / bonded colony
    this.cO1 = new SinOsc(this.sr); this.cO2 = new SinOsc(this.sr); this.cO3 = new SinOsc(this.sr);
    this.cPulse = new SinOscK(this.kr, 0);
  }
  rest() { this.render(null, null, true); }
  render(B, S, resting = false) {
    const P = this.p, amp = (P.amp ?? 1) * this.fadeLag.kr(P.fade, P.fadeTime);
    const gH = this.lags.husks.kr(P.husks, 3.2);
    const gE = this.lags.empty.kr(P.empty, 3.5);
    const gS = this.lags.silt.kr(P.silt, 3.2);
    const gR = this.lags.reef.kr(P.reef, 3.4);
    const gV = this.lags.vent.kr(P.vent, 3.0);
    const gI = this.lags.ice.kr(P.ice, 3.4);
    const gSh = this.lags.shade.kr(P.shade, 3.2);
    const gC = this.lags.colony.kr(P.colony, 3.2);
    const active = gH + gE + gS + gR + gV + gI + gSh + gC;
    if (resting || active * amp < 1e-4) return;

    const fRoot = midicps(P.note);
    const fFifth = fRoot * 1.498307; // 7 semitones
    const fSub = fRoot * 0.5;
    const sw1 = 0.6 + 0.4 * this.n1.kr(0.18);
    const sw2 = 0.5 + 0.5 * this.n2.kr(0.13);

    const L = S.zero(), R = S.zero();
    const t1 = S.get(), t2 = S.get(), t3 = S.get(), t4 = S.get();
    const needPink = gH > 1e-4 || gS > 1e-4 || gR > 1e-4 || gI > 1e-4;
    const needBrown = gE > 1e-4 || gS > 1e-4 || gV > 1e-4 || gSh > 1e-4;
    const pL = needPink ? S.get() : null, pR = needPink ? S.get() : null;
    const bn = needBrown ? S.get() : null;
    if (needPink) { this.pkL.ar(pL); this.pkR.ar(pR); }
    if (needBrown) this.br.ar(bn);

    // 1. Field of mostly husks: warm papery micro-crackles + hollow shell resonance
    if (gH > 1e-4) {
      this.hDustL.ar(3.0, t1); this.hDustR.ar(2.6, t2);
      this.hBpL.ar(t1, 860, 0.55, t3); this.hBpR.ar(t2, 720, 0.55, t4);
      this.hR1.ar(pL, f32(fRoot), 0.025, t1); this.hR2.ar(pR, f32(fFifth * 1.003), 0.025, t2);
      const g = gH * amp;
      for (let i = 0; i < BS; i++) {
        L[i] += (t3[i] * 0.072 + t1[i] * 0.17) * g;
        R[i] += (t4[i] * 0.072 + t2[i] * 0.17) * g;
      }
    }
    // 2. Empty open water: abyssal hydrophone solitude & slow pressure swells
    if (gE > 1e-4) {
      this.eO1.kk(f32(fSub), t1); this.eO2.kk(f32(fSub * 1.4998), t2);
      this.eLp.ar(bn, f32(125 + 50 * sw2), t3);
      const g = gE * amp * 0.78;
      for (let i = 0; i < BS; i++) {
        const s = (t1[i] * 0.048 * sw1 + t2[i] * 0.020 * sw2 + t3[i] * 0.068) * g;
        L[i] += s; R[i] += s;
      }
    }
    // 3. Dense silt clump: warm submerged mineral sediment tumbling softly
    if (gS > 1e-4) {
      this.sDustL.ar(24, t1); this.sDustR.ar(22, t2);
      const cf = 920 + 240 * sw1;
      const g = gS * amp;
      this.sFL.arAdd(t1, f32(cf), 0.006, 0.032, 0.034 * g, L);
      this.sFR.arAdd(t2, f32(cf * 1.15), 0.006, 0.032, 0.034 * g, R);
      this.sLp.ar(bn, 340, t3); this.sBp.ar(pL, 1080, 0.65, t4);
      for (let i = 0; i < BS; i++) {
        const bed = (t3[i] * 0.030 + t4[i] * 0.006) * g;
        L[i] += bed; R[i] += bed;
      }
    }
    // 4. Stone reef: solid mineral cavern fifth & octave resonance
    if (gR > 1e-4) {
      const g = gR * amp;
      this.r1.ar(pL, f32(fRoot), 0.014, t1); this.r2.ar(pL, f32(fFifth), 0.018, t2);
      for (let i = 0; i < BS; i++) L[i] += (t1[i] * 0.30 + t2[i] * 0.22) * g;
      this.r3.ar(pR, f32(fRoot * 1.002), 0.014, t1); this.r4.ar(pR, f32(fRoot * 2), 0.018, t2);
      for (let i = 0; i < BS; i++) R[i] += (t1[i] * 0.30 + t2[i] * 0.20) * g;
    }
    // 5. Pyrite framboid thermal vent: oxidizing geothermal micro-simmer & warm low hum
    if (gV > 1e-4) {
      const g = gV * amp * 0.80;
      this.vOsc.kk(f32(fSub * 1.1225), t1); // warm second/tritone-free low geothermal hum
      this.vLp.ar(bn, f32(190 + 70 * sw1), t2);
      this.vDustL.ar(9.5, t3); this.vDustR.ar(8.5, t4);
      const vf = 1620 + 380 * sw2;
      this.vFL.arAdd(t3, f32(vf), 0.0025, 0.016, 0.015 * g, L);
      this.vFR.arAdd(t4, f32(vf * 1.19), 0.0025, 0.016, 0.015 * g, R);
      for (let i = 0; i < BS; i++) {
        const w = (t1[i] * 0.026 * sw2 + t2[i] * 0.052) * g;
        L[i] += w; R[i] += w;
      }
    }
    // 6. Frozen ice sheet: sub-ice glacial glass air & sparse muffled frozen micro-creaks
    if (gI > 1e-4) {
      const g = gI * amp;
      this.iR1.ar(pL, f32(Math.min(fRoot * 4, 3400)), 0.009, t1);
      this.iR2.ar(pR, f32(Math.min(fFifth * 4, 4200)), 0.009, t2);
      this.iDust.ar(0.85, t3);
      t4.fill(0);
      this.iF.arAdd(t3, f32(360 + 180 * sw1), 0.006, 0.09, 0.065 * g, t4);
      for (let i = 0; i < BS; i++) {
        L[i] += t1[i] * 0.14 * g + t4[i];
        R[i] += t2[i] * 0.14 * g + t4[i] * 0.85;
      }
    }
    // 7. Duckweed canopy shade: hushed, sheltered emerald understory warmth
    if (gSh > 1e-4) {
      const g = gSh * amp * 0.78;
      this.shBp.ar(bn, f32(195 + 35 * sw2), 0.85, t1);
      this.shLp.ar(bn, f32(340 + 80 * sw1), t2);
      for (let i = 0; i < BS; i++) {
        const s = (t1[i] * 0.055 + t2[i] * 0.032) * g;
        L[i] += s; R[i] += s * 0.96;
      }
    }
    // 8. Living jelly / bonded colony: velvety breathing biological resonance
    if (gC > 1e-4) {
      const g = gC * amp * (0.68 + 0.32 * this.cPulse.kr(0.32));
      this.cO1.kk(f32(fRoot), t1);
      this.cO2.kk(f32(fRoot * 1.0032), t2);
      this.cO3.kk(f32(fFifth), t3);
      for (let i = 0; i < BS; i++) {
        L[i] += (t1[i] * 0.026 + t3[i] * 0.011) * g;
        R[i] += (t2[i] * 0.026 + t3[i] * 0.011) * g;
      }
    }

    outAll(B, L, R, P.rev, P.dly, this.send);
  }
}

// ── \chime: crystalline / mineral modal resonance (calcification, frost, solar glass) ──
// `mineral` morphs the overtones from pure harmonic celesta/crystal (0) to lithic stone-marimba (1).
export class Chime extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const dec = p.dec ?? 2.2;
    this.st = new Strike(this.sr, 0.0003, 0.0025);
    this.wn = new WhiteNoise(this.rg);
    this.kl = new Klank(this.sr, 4);
    this.sine = new SinOsc(this.sr);
    this.senv = new EnvGen(perc(0.002, dec * 0.95, 1, -4.5), this.sr);
    this.lp = new LPF(this.sr);
    this.pan = new Pan2(p.pan ?? 0);
    this.life = lineBlocks(dec * 1.25 + 0.06, this.kr);
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 660, dec = p.dec ?? 2.2, bright = p.bright ?? 0.6, amp = p.amp ?? 0.09, min = p.mineral ?? 0.2;
    const exc = S.get(), wn = S.get(), kl = S.get(), sn = S.get(), se = S.get(), t = S.get();
    this.st.ar(exc); this.wn.ar(wn);
    for (let i = 0; i < BS; i++) exc[i] *= 1 + wn[i] * (0.15 + 0.35 * min) * bright;
    const { f: kf, a: ka, d: kd } = this.kl;
    // interpolate modal ratios between harmonic crystal and lithic bar
    kf[0] = freq;
    kf[1] = freq * (2.002 + 0.754 * min);
    kf[2] = freq * (3.008 + 2.396 * min);
    kf[3] = freq * (4.025 + 4.905 * min);
    ka[0] = 0.85; ka[1] = (0.42 - 0.1 * min) * bright; ka[2] = 0.24 * bright; ka[3] = 0.12 * bright;
    kd[0] = dec; kd[1] = dec * (0.42 - 0.18 * min); kd[2] = dec * (0.22 - 0.1 * min); kd[3] = dec * 0.1;
    this.kl.ar(exc, kf, ka, kd, kl);
    this.sine.kk(freq, sn); this.senv.ar(se);
    for (let i = 0; i < BS; i++) kl[i] = kl[i] * 0.022 + sn[i] * se[i] * (0.45 - 0.25 * min);
    this.lp.ar(kl, Math.min(freq * 14, 13500), t);
    for (let i = 0; i < BS; i++) t[i] *= amp;
    const L = S.zero(), R = S.zero();
    this.pan.addK(t, this.curPan(), 1, L, R);
    this.out(B, S, L, R, p.rev ?? 0.45, p.dly ?? 0.2);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \bell: warm felt electric-bell / Rhodes-celesta hybrid (for melodic interludes & bouts) ──
export class Bell extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const dec = p.dec ?? 3.6;
    this.env = new EnvGen(perc(0.004, dec, 1, -4.5), this.sr);
    this.tenv = new EnvGen(perc(0.001, 0.11, 1, -7), this.sr);
    this.mod = new SinOsc(this.sr); this.car = new SinOsc(this.sr); this.h2 = new SinOsc(this.sr);
    this.lp = new LPF(this.sr);
    this.trem = new SinOscK(this.kr, p.phase ?? 0);
    this.pan = new Pan2(p.pan ?? 0);
    this.life = lineBlocks(dec * 1.15 + 0.05, this.kr);
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 440, dec = p.dec ?? 3.6, bright = p.bright ?? 0.5, amp = p.amp ?? 0.11, ratio = p.ratio ?? 3;
    const env = S.get(), te = S.get(), m = S.get(), c = S.get(), h = S.get(), t = S.get();
    this.env.ar(env); this.tenv.ar(te);
    this.mod.kk(f32(freq * ratio), m);
    for (let i = 0; i < BS; i++) m[i] *= te[i] * (0.35 + 1.3 * bright);
    this.car.ka(freq, m, c);
    this.h2.kk(f32(freq * 2.001), h);
    for (let i = 0; i < BS; i++) c[i] = (c[i] + h[i] * 0.16 * bright * env[i]) * env[i];
    this.lp.ar(c, Math.min(freq * (3 + 8 * bright), 11000), t);
    for (let i = 0; i < BS; i++) t[i] *= amp * 0.85;
    const sway = (p.depth ?? 0.18) * this.trem.kr(p.trem ?? 2.8);
    const L = S.zero(), R = S.zero();
    this.pan.addK(t, clip((p.pan ?? 0) + sway, -0.95, 0.95), 1, L, R);
    outAll(B, L, R, p.rev ?? 0.42, p.dly ?? 0.16, this.send);
    if (this.age + 1 >= this.life) this.done = true;
  }
}

// ── \halo: luminous evolving analog/harmonic veil (CBL, Biosphere, Althai, Tim Hecker) ──
// Two gently detuned oscillators + warm sub-saw bloom through a resonant MoogFF with subtle
// tape-like pitch flutter. `grit` blends pure crystalline choir (0) into frayed warm texture (1).
export class Halo extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const { atk = 2.5, sus = 2.5, rel = 5, freq = 220 } = p;
    this.env = new EnvGen({ levels: [0, 1, 0.82, 0], times: [atk, sus, rel], curves: [2, 0, -3] }, this.kr);
    this.n1 = new LFNoise2(this.kr, this.rg); this.n2 = new LFNoise2(this.kr, this.rg);
    this.oL = new SinOsc(this.sr); this.oR = new SinOsc(this.sr);
    this.hL = new SinOsc(this.sr); this.hR = new SinOsc(this.sr);
    this.saw = new Saw(this.sr, f32(freq));
    this.mfL = new MoogFF(this.sr, 0.6); this.mfR = new MoogFF(this.sr, 0.6);
    this.envA = new KtoA(0); this.bal = new Balance2(p.pan ?? 0, 1); this.first = true;
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 220, bright = p.bright ?? 0.5, amp = p.amp ?? 0.08, grit = p.grit ?? 0.25;
    const e = this.env.kr();
    if (this.first) { this.envA.prev = e; this.first = false; }
    const flutter = 1 + this.n1.kr(0.35 + 1.8 * grit) * (0.0018 + 0.005 * grit);
    const f = f32(freq * flutter);
    const oL = S.get(), oR = S.get(), hL = S.get(), hR = S.get(), sw = S.get(), k = S.get(), tL = S.get(), tR = S.get();
    this.oL.kk(f32(f * 0.9985), oL); this.oR.kk(f32(f * 1.0016), oR);
    this.hL.kk(f32(f * 2.002), hL); this.hR.kk(f32(f * 3.004), hR);
    this.saw.kr(f, sw);
    const sg = 0.22 + 0.45 * grit, hg = 0.28 * bright;
    for (let i = 0; i < BS; i++) {
      const s = sw[i] * sg;
      oL[i] = oL[i] * 0.65 + hL[i] * hg + s;
      oR[i] = oR[i] * 0.65 + hR[i] * hg * 0.75 + s;
    }
    const cut = clip(freq * (1.4 + e * (1.2 + 5.5 * bright)) + this.n2.kr(0.2) * freq * 0.4, 80, 9500);
    const res = 0.45 + 1.1 * grit;
    this.mfL.ar(oL, cut, res, tL); this.mfR.ar(oR, cut, res, tR);
    this.envA.fill(e, k);
    for (let i = 0; i < BS; i++) {
      const g = k[i] * amp * 0.55;
      tL[i] = (grit > 0.4 ? Math.tanh(tL[i] * (1 + grit)) : tL[i]) * g;
      tR[i] = (grit > 0.4 ? Math.tanh(tR[i] * (1 + grit)) : tR[i]) * g;
    }
    const L = S.zero(), R = S.zero();
    this.bal.addK2(tL, tR, p.pan ?? 0, 1, L, R);
    outAll(B, L, R, p.rev ?? 0.65, p.dly ?? 0.12, this.send);
    if (this.env.done) this.done = true;
  }
}

// ── \sub: deep hydrophone ocean swell (tide surges, barren depth, seasonal turns) ──
export class Sub extends Voice {
  constructor(eng, p) {
    super(eng, p);
    const { atk = 1.8, sus = 1.6, rel = 3.6 } = p;
    this.env = new EnvGen({ levels: [0, 1, 0.75, 0], times: [atk, sus, rel], curves: [2, -1, -3] }, this.kr);
    this.o1 = new SinOsc(this.sr); this.o2 = new SinOsc(this.sr);
    this.lp = new LPF(this.sr); this.envA = new KtoA(0); this.first = true;
  }
  render(B, S) {
    const p = this.p, freq = p.freq ?? 55, bright = p.bright ?? 0.25, amp = p.amp ?? 0.1;
    const e = this.env.kr();
    if (this.first) { this.envA.prev = e; this.first = false; }
    const a = S.get(), b = S.get(), t = S.get(), k = S.get();
    this.o1.kk(f32(freq), a); this.o2.kk(f32(freq * 2), b);
    for (let i = 0; i < BS; i++) a[i] = a[i] + b[i] * 0.22 * bright;
    this.lp.ar(a, Math.min(freq * 4, 420), t);
    this.envA.fill(e, k);
    for (let i = 0; i < BS; i++) t[i] *= k[i] * amp;
    outAll(B, t, t, p.rev ?? 0.25, 0, this.send);
    if (this.env.done) this.done = true;
  }
}

// ── the engine: voices → delay → reverb → master, block by block ─────────────
const FADE_BLOCKS = 8; // a shed note fades out over 8 blocks (about 11 ms)
const DEFS = { cplx: Cplx, swell: Swell, glass: Glass, breath: Breath, tine: Tine, pluck: PluckV, wood: Wood, bite: Bite, drop: Drop, tick: Tick, glint: Glint, rustle: Rustle, plink: Plink, sea: Sea, drone: Drone, piano: Piano, strings: Strings, vibe: Vibe, swarm: Swarm, wave: Wave, air: Air, pop: Pop, chime: Chime, bell: Bell, halo: Halo, sub: Sub, wake: Wake, crumble: Crumble, undercurrent: Undercurrent };

export class Engine {
  constructor(sr, { seed = 1, noiseOff = false, master = {} } = {}) {
    this.sr = sr; this.kr = sr / BS; this.seed = seed >>> 0; this.noiseOff = noiseOff;
    this.B = new Buses(); this.S = new Scratch();
    this.voices = []; this.nodes = new Map();
    this.fxRg = new RGen(this.nextSeed()); this.fxRg.off = noiseOff;
    this.ping = new PingPong(sr); this.fdn = new FDN(sr, this.fxRg); this.master = new Master(sr, master);
    this.blocks = 0;
    // The most notes that may sound at once (the worklet lowers it when the device can't keep
    // up). Beyond it the oldest notes fade out over a few milliseconds instead of the audio
    // breaking up; persistent nodes (sea, drone, swarm) are never shed.
    this.maxVoices = Infinity; this.fading = 0; this.shedN = 0;
    // The viewer's mix of the soundtrack's layers (Settings → Audio): a voice's p.grp names its layer (the
    // conductor tags what it schedules), and its output is scaled by the layer's gain, eased toward groupTo. At 0
    // (Off, once it has faded out) its notes end and its held voices rest until it is turned up again.
    this.groupTo = Object.fromEntries(LAYERS.map((k) => [k, 1])); this.groups = { ...this.groupTo };
  }
  // Voices are kept in the order they started, so the oldest come first. A whole song's notes (solo)
  // go last, only when nothing else is left to let go.
  shed() {
    let over = this.voices.length - this.fading - this.maxVoices;
    for (const solo of [false, true]) {
      for (let i = 0; i < this.voices.length && over > 0; i++) {
        const v = this.voices[i];
        if (!v.persistent && !v.shed && !!v.p.solo === solo) { this.release(v); this.shedN++; over--; }
      }
    }
  }
  // let a note go: a short fade, then it is done
  release(v) { if (!v.shed && !v.persistent) { v.shed = true; v.fade = FADE_BLOCKS; this.fading++; } }
  nextSeed() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed; }
  // start a synth; id (optional) names a persistent node that can be set later
  spawn(def, params, id) {
    const C = DEFS[def]; if (!C) return null;
    // (a note of a layer that is Off is never begun; its seed is drawn, so the other layers' noise is the same)
    const grp = params && params.grp;
    if (id == null && grp && this.groups[grp] === 0 && this.groupTo[grp] === 0) { this.nextSeed(); return null; }
    const v = new C(this, params || {});
    this.voices.push(v);
    if (id != null) { this.nodes.set(id, v); v.persistent = true; } else if (this.voices.length - this.fading > this.maxVoices) this.shed();
    return v;
  }
  set(id, params) {
    if (id === 'master') { Object.assign(this.master.p, params); return; }
    if (id === 'fdn') { Object.assign(this.fdn.p, params); return; }
    if (id === 'ping') { Object.assign(this.ping.p, params); return; }
    const v = this.nodes.get(id); if (v) Object.assign(v.p, params);
  }
  free(id) { const v = this.nodes.get(id); if (v) { v.done = true; this.nodes.delete(id); } }
  // render one 64-sample block into outL/outR
  block(outL, outR) {
    const B = this.B, S = this.S;
    B.clear();
    const G = this.groups, ease = 1 - Math.exp(-1 / (this.kr * 0.08));
    for (const k in G) { G[k] += (this.groupTo[k] - G[k]) * ease; if (G[k] < GONE) G[k] = 0; }
    const vs = this.voices;
    let w = 0;
    for (let i = 0; i < vs.length; i++) {
      const v = vs[i];
      if (v.fade) { v.send *= (v.fade - 1) / v.fade; if (--v.fade === 0) v.done = true; } // shed: a short linear fade
      S.reset();
      const g = v.p.grp ? G[v.p.grp] : 1;
      if (g === 1) v.tick(B, S);
      else if (g === 0) { if (v.persistent) v.rest(); else v.done = true; } // its layer is Off
      else { const send = v.send; v.send = send * g; v.tick(B, S); v.send = send; }
      if (!v.done) vs[w++] = v; else if (v.shed) this.fading--;
    }
    vs.length = w;
    S.reset(); this.ping.process(B, S);
    S.reset(); this.fdn.process(B, S);
    S.reset(); this.master.process(B, S, outL, outR);
    this.blocks++;
  }
}
