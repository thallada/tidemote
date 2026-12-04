// Interlude 8: "Emerald Canopy (Duckweed Bloom)" — ~2:55, F Maj6, 62->66 BPM.
// Best played over: floating duckweed blooms casting dappled emerald shade over the sheltered understory.
// Carbon Based Lifeforms (Hydroponic Garden) / Helios / Eno: warm botanical breath, swaying vibe, dappled light shafts.
import { midicps, clamp, lerp, makeSections, makeHelpers } from '../track/helpers.mjs';

export function makeSong(d2m) {
  const { sections, bars, secOf } = makeSections([
    ['fronds', 6, 62, 62],      // ~23.2s: floating fronds drifting overhead — warm sheltered breath & wood
    ['dapple', 8, 64, 64],      // ~30.0s: green-filtered shafts of light — swaying vibe, felt piano & wakes
    ['canopy', 10, 64, 66],     // ~36.9s: lush Hydroponic Garden bloom — rich F Maj6 halo, strings & marimba-wood
    ['sunshaft', 10, 66, 64],   // ~36.9s: shimmering sunbeams parting the duckweed — radiant bells & glass choir
    ['shelter', 6, 60, 58],     // ~24.4s: cozy emerald shade dissolving softly back into live game audio
  ]);
  const PROG = [0, 3, 4, 2]; // F Maj6 (F - G - A - C - D - E): warm, lush, deeply botanical!
  const PROG_S = [0, 2, 3, 4]; // sunshaft elevation
  const MEL = [0, 2, 4, 5, 4, 2, 1, 0];

  return {
    name: 'emerald_canopy',
    title: 'Emerald Canopy (Duckweed Bloom)',
    cue: 'Duckweed canopy blooms, dappled emerald shade & sheltered understory life',
    seed: 808,
    bars, sections, lead: 0.5, tail: 8.5,
    bpm(bb) {
      const s = secOf(Math.floor(bb)), x = clamp((bb - s.bar) / s.bars, 0, 1);
      return lerp(s.b0, s.b1, x * x * (3 - 2 * x));
    },
    length() { let t = 0; for (let n = 0; n < bars * 16; n++) t += 15 / this.bpm(n / 16); return t; },
    harmony(b) {
      const s = secOf(b), i = b - s.bar;
      if (s.name === 'fronds' || s.name === 'shelter') return { root: 53, mode: 'maj6', chord: 0 }; // F Maj6 (53)
      if (s.name === 'sunshaft') return { root: 53, mode: 'maj6', chord: PROG_S[Math.floor(i / 2) % 4] };
      return { root: 53, mode: 'maj6', chord: PROG[Math.floor(i / 2) % 4] };
    },
    bed(b) {
      const nm = secOf(b).name;
      return {
        sea: { fronds: 0.72, dapple: 0.75, canopy: 0.68, sunshaft: 0.65, shelter: 0.45 }[nm] ?? 0.7,
        drone: { fronds: 0.55, dapple: 0.7, canopy: 0.76, sunshaft: 0.78, shelter: 0.32 }[nm] ?? 0.68,
        tide: 0.38,
        // Sheltered dappled brightness — cozy and warm under the duckweed mat, opening in Sunshaft!
        light: { fronds: 0.45, dapple: 0.68, canopy: 0.85, sunshaft: 1.18, shelter: 0.42 }[nm] ?? 0.75,
        fdn: { decay: 11.5, damp: nm === 'sunshaft' ? 5600 : 3900 },
      };
    },
    parts(c) {
      const { note, play, inst, wake, sparkle } = makeHelpers(c, d2m);
      return {
        bar(ts, b, s16) {
          const s = secOf(b), i = b - s.bar, nm = s.name, bar = s16 * 16;
          if ((nm === 'fronds' && i === 0) || (nm === 'sunshaft' && i === 0) || (nm === 'shelter' && i === 0)) {
            play('fx', ts, 'wave', { amp: nm === 'shelter' ? 0.18 : 0.22, dur: bar * 2.5, bright: nm === 'sunshaft' ? 0.65 : 0.38, pan: 0, rev: 0.58 });
          }
          // Fronds: warm botanical woodwind breath & soft low resonance
          if (nm === 'fronds') {
            const g = (i + 1) / s.bars;
            if (i === 0 || i === 3) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.09 + 0.04 * g, atk: bar * 0.75, sus: bar * 1.4, rel: bar * 1.4, bright: 0.18, rev: 0.42 });
              inst('pad', ts, 'breath', note(0, 0), 0.13 + 0.05 * g, bar * 2.6, { atk: bar * 0.8, pan: -0.4, bright: 0.36, glide: 0.03 });
              inst('pad', ts + s16 * 3, 'halo', note(4, 0), 0.11 + 0.05 * g, bar * 2.7, { atk: bar * 0.85, pan: 0.4, bright: 0.38, grit: 0.08 });
            }
            if (i >= 2) inst('lead', ts + s16 * 4, 'vibe', note(MEL[i % MEL.length], 1), 0.16 * g, bar * 1.2, { pan: i % 2 ? 0.32 : -0.32, bright: 0.48 });
          }
          // Lush botanical canopy strings, breath & halo across dapple -> canopy -> sunshaft
          if (['dapple', 'canopy', 'sunshaft'].includes(nm) && i % 2 === 0) {
            const amp = { dapple: 0.15, canopy: 0.21, sunshaft: 0.26 }[nm];
            const br = { dapple: 0.46, canopy: 0.64, sunshaft: 0.84 }[nm];
            for (const [j, d] of [0, 2, 4].entries()) inst('pad', ts, 'strings', note(d, 0), amp * 0.78, bar * 2.05, { atk: bar * 0.55, pan: [-0.55, 0, 0.55][j], bright: br });
            inst('pad', ts + s16 * 2, 'halo', note(5, 0), amp * 0.9, bar * 2.05, { atk: bar * 0.6, pan: i % 4 === 0 ? -0.38 : 0.38, bright: br, grit: 0.08 });
            if (i % 4 === 0) inst('canon', ts + s16 * 4, 'breath', note(2, 1), 0.11, bar * 1.7, { atk: bar * 0.5, pan: 0.35, bright: 0.4 });
            play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: nm === 'sunshaft' ? 0.14 : 0.11, atk: bar * 0.45, sus: bar * 0.9, rel: bar * 0.9, bright: 0.2, rev: 0.36 });
            if (nm === 'sunshaft') {
              inst('pad', ts + s16 * 4, 'glass', note(4, 1), 0.12, bar * 1.8, { atk: bar * 0.45, pan: i % 4 === 0 ? 0.48 : -0.48, bright: 0.72 });
            }
          }
          if (nm === 'sunshaft' && (i === 0 || i === 4)) sparkle(ts + s16 * 2, s16, 6, 0, 0.032);
          if (nm === 'dapple' && i % 3 === 1) wake(ts + s16 * 6, -0.7, 0.68, 2, 0.105, 11.5);
          if (nm === 'canopy' && i % 3 === 2) wake(ts + s16 * 8, 0.72, -0.7, 4, 0.105, 12.5);
          if (nm === 'shelter') {
            const g = 1 - i / s.bars;
            if (i === 0) {
              inst('pad', ts, 'breath', note(0, 0), 0.13, bar * 4.4, { atk: bar * 0.6, rel: bar * 2.5, pan: -0.35, bright: 0.34 });
              inst('pad', ts + s16 * 2, 'halo', note(4, 0), 0.13, bar * 4.5, { atk: bar * 0.6, rel: bar * 2.5, pan: 0.35, bright: 0.42, grit: 0.06 });
            }
            if (i < 4) {
              inst('lead', ts + s16 * 3, 'vibe', note(MEL[i], 1), 0.16 * g, bar * 1.4, { pan: i % 2 ? 0.25 : -0.25, bright: 0.45 });
              if (i % 2 === 1) inst('keys', ts + s16 * 9, 'piano', note(MEL[i + 1], 1), 0.15 * g, bar * 1.5, { pan: -0.2 });
            }
          }
        },
        step(ts, n, s16) {
          const b = Math.floor(n / 16), k = n % 16, s = secOf(b), i = b - s.bar, nm = s.name;
          // Organic wooden marimba/botanical 3-against-4 pulse in Canopy & Sunshaft (Hydroponic Garden feel!)
          if (['canopy', 'sunshaft'].includes(nm) && n % 3 === 0) {
            const d = [0, 2, 4, 5, 2][(n / 3) % 5];
            inst('perc', ts, 'wood', note(d, 0), nm === 'sunshaft' ? 0.085 : 0.072, s16 * 2.5, { pan: Math.sin(n * 0.42) * 0.62, bright: 0.36 });
          }
          // Warm felt-piano & plucked dappled-light droplets
          if (['dapple', 'canopy', 'sunshaft'].includes(nm) && k % 4 === 0) {
            const d = [0, 4, 2, 5][Math.floor(n / 4) % 4];
            inst('keys', ts, 'piano', note(d, k === 0 ? -1 : 0), nm === 'dapple' ? 0.14 : 0.18, s16 * 7, { pan: -0.25 + 0.5 * (k / 12) });
            if (nm === 'canopy' || nm === 'sunshaft') {
              inst('arp', ts + s16 * 2, 'pluck', note(d + 2, 1), 0.078, s16 * 3.5, { pan: Math.sin(n * 0.55) * 0.55, coef: 0.38 });
            }
          }
          // Singing swaying vibraphone + sunlit bells
          if (['dapple', 'canopy', 'sunshaft'].includes(nm) && (k === 0 || k === 6 || k === 12)) {
            if (nm === 'dapple' && k === 12) return;
            const d = MEL[(i * 2 + (k === 0 ? 0 : k === 6 ? 1 : 2)) % MEL.length];
            const oct = nm === 'sunshaft' ? 2 : 1;
            inst('lead', ts, 'vibe', note(d, oct), nm === 'sunshaft' ? 0.18 : 0.16, s16 * 7, { pan: -0.22, depth: 0.28 });
            if (nm === 'sunshaft') {
              inst('lead', ts, 'bell', note(d, oct), 0.14, s16 * 8, { pan: 0.26 });
              if (k === 0) inst('lead', ts, 'chime', note(d, 2), 0.085, s16 * 10, { pan: -0.45, mineral: 0.06 });
            }
            if (k === 0) inst('canon', ts + s16 * 4, 'glass', note(d + 2, oct - 1), 0.105, s16 * 8, { pan: 0.45, rev: 0.6 });
          }
        },
      };
    },
  };
}
