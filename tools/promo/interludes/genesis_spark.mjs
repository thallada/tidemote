// Interlude 7: "Genesis Spark (Abiogenesis Dawn)" — ~3:00, E Mixolydian -> E Lydian, 60->68 BPM.
// Best played over: the birth of a new world, barren mud igniting with the first cells, early evolutionary radiation.
// Brian Eno (2/2) / Althai (Biogenesis) / Snow Palms (Circling): empty stillness -> dividing sparks -> radiant wonder!
import { midicps, clamp, lerp, makeSections, makeHelpers } from '../track/helpers.mjs';

export function makeSong(d2m) {
  const { sections, bars, secOf } = makeSections([
    ['silt', 6, 60, 60],        // ~24.0s: primordial barren tidepool — deep sea, mineral flecks, vast silence
    ['ignite', 8, 62, 64],      // ~30.5s: THE FIRST SPARK! Glints & tentative single-cell tines dividing 1->2->4
    ['divide', 10, 64, 68],     // ~36.4s: cellular multiplication — interlocking Snow Palms piano/bell/pluck canon
    ['radiate', 10, 68, 68],    // ~35.3s: E Mixolydian -> E LYDIAN RADIATION! Vast wondrous bloom of young life!
    ['horizon', 6, 64, 58],     // ~23.6s: peaceful oceanic dissolve as the young world settles into its own song
  ]);
  const PROG_MIX = [0, 6, 3, 4]; // E Mixolydian: grounded, ancient, expectant
  const PROG_LYD = [0, 4, 2, 5]; // E Lydian: luminous #4 breakthrough!
  const CELL = [0, 2, 4, 2, 0, 4, 5, 4];
  const RAD = [0, 4, 6, 7, 6, 4, 2, 0];

  return {
    name: 'genesis_spark',
    title: 'Genesis Spark (Abiogenesis Dawn)',
    cue: 'New worlds, primordial silt, first abiogenesis sparks & early radiation',
    seed: 707,
    bars, sections, lead: 0.5, tail: 8.5,
    bpm(bb) {
      const s = secOf(Math.floor(bb)), x = clamp((bb - s.bar) / s.bars, 0, 1);
      return lerp(s.b0, s.b1, x * x * (3 - 2 * x));
    },
    length() { let t = 0; for (let n = 0; n < bars * 16; n++) t += 15 / this.bpm(n / 16); return t; },
    harmony(b) {
      const s = secOf(b), i = b - s.bar;
      if (s.name === 'radiate' || s.name === 'horizon') {
        return { root: 52, mode: 'lydian', chord: s.name === 'horizon' ? 0 : PROG_LYD[Math.floor(i / 2) % 4] };
      }
      if (s.name === 'silt') return { root: 52, mode: 'mixolydian', chord: 0 };
      return { root: 52, mode: 'mixolydian', chord: PROG_MIX[Math.floor(i / 2) % 4] };
    },
    bed(b) {
      const nm = secOf(b).name;
      return {
        sea: { silt: 0.9, ignite: 0.8, divide: 0.72, radiate: 0.65, horizon: 0.48 }[nm] ?? 0.75,
        drone: { silt: 0.6, ignite: 0.7, divide: 0.75, radiate: 0.82, horizon: 0.32 }[nm] ?? 0.65,
        tide: nm === 'radiate' ? 0.68 : 0.4,
        light: { silt: 0.35, ignite: 0.68, divide: 0.92, radiate: 1.32, horizon: 0.55 }[nm] ?? 0.75,
        fdn: { decay: 13.0, damp: nm === 'radiate' ? 6600 : 4800 },
      };
    },
    parts(c) {
      const { note, play, inst, wake, sparkle } = makeHelpers(c, d2m);
      return {
        bar(ts, b, s16) {
          const s = secOf(b), i = b - s.bar, nm = s.name, bar = s16 * 16;
          if ((nm === 'silt' && i === 0) || (nm === 'radiate' && i === 0) || (nm === 'horizon' && i === 0)) {
            play('fx', ts, 'wave', { amp: nm === 'horizon' ? 0.2 : 0.25, dur: bar * 2.6, bright: nm === 'radiate' ? 0.78 : 0.4, pan: 0, rev: 0.6 });
          }
          // Primordial silt: deep vast open water & tiny mineral ticks before life begins
          if (nm === 'silt') {
            const g = (i + 1) / s.bars;
            if (i === 0 || i === 3) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.10 + 0.04 * g, atk: bar * 0.8, sus: bar * 1.4, rel: bar * 1.4, bright: 0.15, rev: 0.48 });
              for (const [j, d] of [0, 4].entries()) inst('pad', ts, 'halo', note(d, 0), 0.09 + 0.05 * g, bar * 2.9, { atk: bar * 0.9, pan: j ? 0.45 : -0.45, bright: 0.32, grit: 0.08 });
            }
            if (i === 2 || i === 4) inst('lead', ts + s16 * 8, 'chime', note(4, 1), 0.075 * g, bar * 1.4, { pan: i === 2 ? -0.45 : 0.45, mineral: 0.72 });
            if (i === 5) sparkle(ts + s16 * 8, s16, 6, 0, 0.036); // First spark heralding Ignite!
          }
          // Ignite -> Divide -> Radiate: lush evolving harmonic architecture
          if (['ignite', 'divide', 'radiate'].includes(nm) && i % 2 === 0) {
            const amp = { ignite: 0.14, divide: 0.20, radiate: 0.27 }[nm];
            const br = { ignite: 0.5, divide: 0.7, radiate: 0.9 }[nm];
            for (const [j, d] of [0, 2, 4].entries()) inst('pad', ts, 'strings', note(d, 0), amp * 0.8, bar * 2.05, { atk: bar * 0.5, pan: [-0.55, 0, 0.55][j], bright: br });
            inst('pad', ts + s16 * 2, 'halo', note(nm === 'radiate' ? 6 : 4, 1), amp * 0.94, bar * 2.05, { atk: bar * 0.55, pan: i % 4 === 0 ? -0.35 : 0.35, bright: br, grit: 0.09 });
            play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: nm === 'radiate' ? 0.15 : 0.11, atk: bar * 0.45, sus: bar * 0.9, rel: bar * 0.9, bright: 0.22, rev: 0.35 });
            if (nm === 'radiate') inst('pad', ts + s16 * 4, 'glass', note(9, 1), 0.125, bar * 1.8, { atk: bar * 0.45, pan: i % 4 === 0 ? 0.5 : -0.5, bright: 0.78 });
          }
          if (nm === 'ignite' && (i === 0 || i === 4)) sparkle(ts + s16 * 2, s16, 5, 2, 0.032);
          if (nm === 'radiate' && i === 0) {
            play('fx', ts, 'aboom', { amp: 0.34, freq: midicps(note(0, -2)), dec: 3.5, rev: 0.4 });
            sparkle(ts, s16, 8, 0, 0.038);
          }
          if (nm === 'divide' && i % 3 === 1) wake(ts + s16 * 6, -0.72, 0.7, 2, 0.105, 12.5);
          if (nm === 'radiate' && i % 3 === 2) wake(ts + s16 * 8, 0.72, -0.72, 6, 0.105, 13.5);
          if (nm === 'horizon') {
            const g = 1 - i / s.bars;
            if (i === 0) for (const [j, d] of [0, 4, 6].entries()) inst('pad', ts, 'halo', note(d, j === 2 ? 1 : 0), 0.14, bar * 4.5, { atk: bar * 0.6, rel: bar * 2.6, pan: [-0.45, 0.45, 0][j], bright: 0.5, grit: 0.06 });
            if (i < 4) {
              inst('keys', ts + s16 * 2, 'piano', note(RAD[i], 1), 0.18 * g, bar * 1.4, { pan: -0.18 });
              inst('lead', ts + s16 * 9, 'bell', note(RAD[i + 1], 2), 0.11 * g, bar * 1.5, { pan: 0.38 });
            }
          }
        },
        step(ts, n, s16) {
          const b = Math.floor(n / 16), k = n % 16, s = secOf(b), i = b - s.bar, nm = s.name;
          // Gentle mitosis progression: 1 note/bar -> 2 -> 4 -> interlacing Snow Palms ripples!
          if (nm === 'ignite') {
            const div = i < 3 ? 8 : 4;
            if (k % div === 0) {
              const d = CELL[Math.floor(n / div) % CELL.length];
              inst('arp', ts, i < 4 ? 'tine' : 'piano', note(d, 1), 0.14 + 0.04 * (i / 8), s16 * 6, { pan: Math.sin(n * 0.55) * 0.55 });
            }
          }
          if (['divide', 'radiate'].includes(nm)) {
            if (k % 2 === 0) {
              const d = (nm === 'radiate' ? [0, 4, 6, 7, 4, 2, 9] : [0, 2, 4, 6, 4, 2, 5])[Math.floor(n / 2) % 7];
              inst('arp', ts, k % 4 === 0 ? 'bell' : 'pluck', note(d, nm === 'radiate' ? 2 : 1), nm === 'radiate' ? 0.095 : 0.08, s16 * 3.5, { pan: Math.sin(n * 0.5) * 0.62 });
            }
            if (k % 4 === 0) {
              inst('keys', ts, 'piano', note([0, 4, 2, 4][Math.floor(n / 4) % 4], k === 0 ? -1 : 0), nm === 'radiate' ? 0.19 : 0.16, s16 * 7, { pan: -0.25 + 0.5 * (k / 12) });
            }
            if (nm === 'radiate' && (k === 0 || k === 10)) {
              play('kick', ts, 'hkick', { amp: 0.21, freq: 44, dec: 0.52, cut: 155, rev: 0.16 });
            }
            if (k === 0 || k === 6 || k === 12) {
              const mel = nm === 'radiate' ? RAD : CELL;
              const d = mel[(i * 2 + (k === 0 ? 0 : k === 6 ? 1 : 2)) % mel.length];
              const oct = nm === 'radiate' ? 2 : 1;
              inst('lead', ts, 'piano', note(d, oct), nm === 'radiate' ? 0.21 : 0.17, s16 * 7, { pan: -0.18 });
              inst('lead', ts, 'bell', note(d, oct), nm === 'radiate' ? 0.16 : 0.11, s16 * 8, { pan: 0.24 });
              if (k === 0) inst('canon', ts + s16 * 4, 'glass', note(d + 4, oct - 1), 0.115, s16 * 8, { pan: 0.48, rev: 0.65 });
              if (nm === 'radiate' && k === 0) inst('lead', ts, 'chime', note(d, 2), 0.09, s16 * 10, { pan: -0.45, mineral: 0.05 });
            }
          }
        },
      };
    },
  };
}
