// Interlude 3: "Glacial Drift (Torpor & Frost)" — ~3:05, F# Sus / Dorian, 58 BPM.
// Best played over: winter freezes, spreading ice sheets, encysted dormancy, suspended stillness.
// Biosphere (Hyperborea) / loscil crystalline darkfield cathedral.
import { midicps, clamp, lerp, makeSections, makeHelpers } from '../track/helpers.mjs';

export function makeSong(d2m) {
  const { sections, bars, secOf } = makeSections([
    ['chill', 6, 58, 58],      // ~24.8s: sub-ice depth, sparse glacial chime pings, hollow glass fifth
    ['suspend', 8, 58, 58],    // ~33.1s: cells curling into cysts — slow breath & crystalline piano droplets
    ['aurora', 10, 60, 62],    // ~39.3s: awe-inspiring arctic darkfield aurora — vast high glass & halo shimmer
    ['thaw', 8, 60, 58],       // ~32.5s: gentle warmth returning, delicate bells & piano thawing
    ['hush', 6, 56, 56],       // ~25.7s: seamless oceanic fade back into natural game audio
  ]);
  const PROG = [0, 3, 2, 4]; // F# Sus: open, timeless, frozen fifths & seconds
  const MEL = [0, 4, 3, 2, 0, 4, 5, 4];

  return {
    name: 'glacial_drift',
    title: 'Glacial Drift (Torpor & Frost)',
    cue: 'Frost, ice sheets, encysted dormancy, suspended winter stillness',
    seed: 303,
    bars, sections, lead: 0.5, tail: 9.0,
    bpm(bb) {
      const s = secOf(Math.floor(bb)), x = clamp((bb - s.bar) / s.bars, 0, 1);
      return lerp(s.b0, s.b1, x * x * (3 - 2 * x));
    },
    length() { let t = 0; for (let n = 0; n < bars * 16; n++) t += 15 / this.bpm(n / 16); return t; },
    harmony(b) {
      const s = secOf(b), i = b - s.bar;
      if (s.name === 'chill' || s.name === 'hush') return { root: 54, mode: 'sus', chord: 0 };
      return { root: 54, mode: 'sus', chord: PROG[Math.floor(i / 2) % 4] };
    },
    bed(b) {
      const nm = secOf(b).name;
      return {
        sea: { chill: 0.7, suspend: 0.65, aurora: 0.55, thaw: 0.7, hush: 0.4 }[nm] ?? 0.65,
        drone: { chill: 0.55, suspend: 0.7, aurora: 0.75, thaw: 0.65, hush: 0.3 }[nm] ?? 0.65,
        tide: 0.32,
        light: { chill: 0.35, suspend: 0.48, aurora: 0.85, thaw: 0.6, hush: 0.3 }[nm] ?? 0.5,
        fdn: { decay: 14.5, damp: nm === 'aurora' ? 6800 : 5200 },
      };
    },
    parts(c) {
      const { note, play, inst, sparkle } = makeHelpers(c, d2m);
      return {
        bar(ts, b, s16) {
          const s = secOf(b), i = b - s.bar, nm = s.name, bar = s16 * 16;
          if ((nm === 'chill' && i === 0) || (nm === 'hush' && i === 0)) {
            play('fx', ts, 'wave', { amp: 0.18, dur: bar * 2.6, bright: 0.35, pan: 0, rev: 0.7 });
          }
          // Deep sub-ice resonance
          if (i % 2 === 0 && nm !== 'hush') {
            play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: nm === 'aurora' ? 0.14 : 0.10, atk: bar * 0.65, sus: bar * 1.1, rel: bar * 1.1, bright: 0.15, rev: 0.45 });
          }
          // Glacial glass & breath cathedral clouds
          if (i % 2 === 0 && nm !== 'hush') {
            const amp = { chill: 0.10, suspend: 0.15, aurora: 0.22, thaw: 0.15 }[nm];
            const br = { chill: 0.42, suspend: 0.52, aurora: 0.78, thaw: 0.5 }[nm];
            inst('pad', ts, 'glass', note(0, 1), amp * 0.75, bar * 2.1, { atk: bar * 0.7, pan: -0.45, bright: br });
            inst('pad', ts + s16 * 2, 'glass', note(3, 1), amp * 0.65, bar * 2.1, { atk: bar * 0.7, pan: 0.45, bright: br });
            if (nm === 'aurora' || nm === 'suspend') {
              inst('pad', ts + s16 * 3, 'halo', note(4, 1), amp * 0.85, bar * 2.2, { atk: bar * 0.75, pan: 0, bright: br, grit: 0.08 });
            }
            if (nm === 'aurora') {
              for (const [j, d] of [0, 2, 3].entries()) inst('pad', ts, 'strings', note(d, 0), 0.17, bar * 2.1, { atk: bar * 0.6, pan: [-0.55, 0, 0.55][j], bright: 0.7 });
              if (i === 0 || i === 4) sparkle(ts + s16 * 2, s16, 6, 0, 0.03);
            }
          }
          // Sparse icy vitreous chimes & breath sighs
          if (nm === 'chill' && i >= 1) {
            inst('lead', ts + s16 * 6, 'chime', note(MEL[i % MEL.length], 2), 0.08 + 0.02 * (i / 6), bar * 1.4, { pan: i % 2 ? 0.5 : -0.5, mineral: 0.22, bright: 0.78 });
          }
          if (nm === 'suspend' && i % 2 === 1) {
            inst('canon', ts + s16 * 4, 'breath', note(MEL[i % MEL.length], 1), 0.11, bar * 1.4, { pan: i % 4 === 1 ? -0.4 : 0.4, bright: 0.3, glide: 0.04 });
          }
          if (nm === 'hush') {
            const g = 1 - i / s.bars;
            if (i === 0) inst('pad', ts, 'glass', note(0, 1), 0.11, bar * 4.5, { atk: bar * 0.6, rel: bar * 2.5, pan: 0, bright: 0.4 });
            if (i < 4) inst('lead', ts + s16 * 6, 'chime', note([4, 3, 2, 0][i], 2), 0.085 * g, bar * 1.6, { pan: i % 2 ? 0.4 : -0.4, mineral: 0.2 });
          }
        },
        step(ts, n, s16) {
          const b = Math.floor(n / 16), k = n % 16, s = secOf(b), i = b - s.bar, nm = s.name;
          // Sparse, crystalline piano droplets & bells (zero drums — pure suspended ice!)
          if (['suspend', 'aurora', 'thaw'].includes(nm) && (k === 0 || k === 6 || k === 12)) {
            if (nm === 'suspend' && k === 12) return;
            if (nm === 'thaw' && i % 2 === 1 && k === 6) return;
            const d = MEL[(i * 2 + (k === 0 ? 0 : k === 6 ? 1 : 2)) % MEL.length];
            const amp = { suspend: 0.16, aurora: 0.20, thaw: 0.15 }[nm];
            inst('keys', ts, 'piano', note(d, 1), amp, s16 * 9, { pan: -0.22 + 0.44 * (k / 12) });
            if (nm === 'aurora' || k === 0) {
              inst('lead', ts + s16 * 2, 'chime', note(d, 2), amp * 0.48, s16 * 10, { pan: k === 0 ? 0.48 : -0.48, mineral: 0.18, bright: 0.78 });
            }
            if (nm === 'aurora' && k === 6) {
              inst('lead', ts, 'bell', note(d, 2), 0.125, s16 * 9, { pan: 0.3 });
            }
          }
        },
      };
    },
  };
}
