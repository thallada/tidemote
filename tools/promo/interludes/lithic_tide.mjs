// Interlude 4: "Lithic Tide (Reefs & Hydrothermal Vents)" — ~3:10, C Aeolian -> Eb Lydian, 62 BPM.
// Best played over: calcified stone reefs, oxidizing pyrite framboids, slow geological time & deep currents.
// Deepchord / loscil / Tim Hecker warm mineral depth breaking into golden sunlight over an ancient reef.
import { midicps, clamp, lerp, makeSections, makeHelpers } from '../track/helpers.mjs';

export function makeSong(d2m) {
  const { sections, bars, secOf } = makeSections([
    ['cavern', 6, 62, 62],     // ~23.2s: warm deep stone-reef resonance, mineral chimes, framboid crumble
    ['vent', 8, 62, 64],       // ~30.5s: hydrothermal warmth — slow submarine pulse, felt piano & vibe
    ['current', 10, 64, 66],   // ~37.0s: Deepchord / loscil hypnotic drift — strings, halo & warm wakes
    ['sunbeam', 10, 66, 66],   // ~36.4s: MODULATION C Aeolian -> Eb Lydian! Sunlight piercing down onto the reef!
    ['settle', 6, 62, 58],     // ~24.0s: mineral stillness & ocean exhale back into live game audio
  ]);
  const PROG_C = [0, 5, 3, 4]; // C Aeolian
  const PROG_EB = [0, 4, 2, 5]; // Eb Lydian (relative major sunlit breakthrough!)
  const MEL_C = [0, 2, 4, 3, 2, 0];
  const MEL_EB = [0, 4, 6, 7, 6, 4, 2, 0];

  return {
    name: 'lithic_tide',
    title: 'Lithic Tide (Reefs & Hydrothermal Vents)',
    cue: 'Stone reefs, calcifiers, pyrite framboids, deep mineral currents',
    seed: 404,
    bars, sections, lead: 0.5, tail: 8.5,
    bpm(bb) {
      const s = secOf(Math.floor(bb)), x = clamp((bb - s.bar) / s.bars, 0, 1);
      return lerp(s.b0, s.b1, x * x * (3 - 2 * x));
    },
    length() { let t = 0; for (let n = 0; n < bars * 16; n++) t += 15 / this.bpm(n / 16); return t; },
    harmony(b) {
      const s = secOf(b), i = b - s.bar;
      if (s.name === 'sunbeam' || s.name === 'settle') {
        return { root: 51, mode: 'lydian', chord: s.name === 'settle' ? 0 : PROG_EB[Math.floor(i / 2) % 4] }; // Eb Lydian (51)
      }
      if (s.name === 'cavern') return { root: 48, mode: 'aeolian', chord: 0 }; // C Aeolian (48)
      return { root: 48, mode: 'aeolian', chord: PROG_C[Math.floor(i / 2) % 4] };
    },
    bed(b) {
      const nm = secOf(b).name;
      const bright = nm === 'sunbeam';
      return {
        sea: { cavern: 0.8, vent: 0.75, current: 0.7, sunbeam: 0.65, settle: 0.45 }[nm] ?? 0.7,
        drone: { cavern: 0.65, vent: 0.75, current: 0.78, sunbeam: 0.78, settle: 0.35 }[nm] ?? 0.7,
        tide: nm === 'current' || bright ? 0.68 : 0.46,
        light: { cavern: 0.35, vent: 0.55, current: 0.72, sunbeam: 1.25, settle: 0.5 }[nm] ?? 0.65,
        fdn: { decay: 13.0, damp: bright ? 6200 : 4000 },
      };
    },
    parts(c) {
      const { note, play, inst, wake, sparkle } = makeHelpers(c, d2m);
      return {
        bar(ts, b, s16) {
          const s = secOf(b), i = b - s.bar, nm = s.name, bar = s16 * 16;
          if ((nm === 'cavern' && i === 0) || (nm === 'sunbeam' && i === 0) || (nm === 'settle' && i === 0)) {
            play('fx', ts, 'wave', { amp: nm === 'settle' ? 0.2 : 0.25, dur: bar * 2.6, bright: nm === 'sunbeam' ? 0.7 : 0.38, pan: 0, rev: 0.58 });
          }
          // Cavern: lithic mineral resonance & gentle framboid crumble
          if (nm === 'cavern') {
            const g = (i + 1) / s.bars;
            if (i === 0 || i === 3) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.10 + 0.04 * g, atk: bar * 0.7, sus: bar * 1.4, rel: bar * 1.4, bright: 0.16, rev: 0.45 });
              for (const [j, d] of [0, 4].entries()) inst('pad', ts, 'halo', note(d, 0), 0.11 + 0.05 * g, bar * 2.8, { atk: bar * 0.85, pan: j ? 0.45 : -0.45, bright: 0.34, grit: 0.14 });
            }
            if (i >= 1) inst('lead', ts + s16 * 4, 'chime', note(MEL_C[i % MEL_C.length], 1), 0.085 * g, bar * 1.3, { pan: i % 2 ? 0.42 : -0.42, mineral: 0.82, bright: 0.48 });
            if (i === 3) play('fx', ts + s16 * 8, 'crumble', { freq: midicps(note(0, 1)), amp: 0.10, framboid: 1, pan: -0.35, rev: 0.5 });
          }
          // Deepchord / loscil strings + halo swells
          if (['vent', 'current', 'sunbeam'].includes(nm) && i % 2 === 0) {
            const amp = { vent: 0.15, current: 0.20, sunbeam: 0.27 }[nm];
            const br = { vent: 0.44, current: 0.62, sunbeam: 0.88 }[nm];
            for (const [j, d] of [0, 2, 4].entries()) inst('pad', ts, 'strings', note(d, 0), amp * 0.82, bar * 2.05, { atk: bar * 0.55, pan: [-0.55, 0, 0.55][j], bright: br });
            inst('pad', ts + s16 * 2, 'halo', note(nm === 'sunbeam' ? 6 : 4, 1), amp * 0.92, bar * 2.05, { atk: bar * 0.6, pan: i % 4 === 0 ? -0.38 : 0.38, bright: br, grit: nm === 'current' ? 0.24 : 0.09 });
            play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: nm === 'sunbeam' ? 0.15 : 0.12, atk: bar * 0.45, sus: bar * 0.9, rel: bar * 0.9, bright: 0.2, rev: 0.38 });
            if (nm === 'sunbeam') inst('pad', ts + s16 * 4, 'glass', note(9, 1), 0.125, bar * 1.8, { atk: bar * 0.45, pan: i % 4 === 0 ? 0.5 : -0.5, bright: 0.76 });
          }
          if (nm === 'sunbeam' && i === 0) {
            play('fx', ts, 'aboom', { amp: 0.32, freq: midicps(note(0, -2)), dec: 3.6, rev: 0.4 });
            sparkle(ts, s16, 7, 0, 0.034);
          }
          if (nm === 'vent' && i === 4) play('fx', ts + s16 * 6, 'crumble', { freq: midicps(note(2, 1)), amp: 0.095, framboid: 0, pan: 0.38, rev: 0.5 });
          if (nm === 'current' && i % 3 === 1) wake(ts + s16 * 8, -0.7, 0.7, 4, 0.105, 11.5);
          if (nm === 'settle') {
            const g = 1 - i / s.bars;
            if (i === 0) for (const [j, d] of [0, 4, 6].entries()) inst('pad', ts, 'halo', note(d, j === 2 ? 1 : 0), 0.14, bar * 4.5, { atk: bar * 0.6, rel: bar * 2.6, pan: [-0.45, 0.45, 0][j], bright: 0.48, grit: 0.08 });
            if (i < 4) {
              inst('keys', ts + s16 * 3, 'piano', note(MEL_EB[i], 1), 0.17 * g, bar * 1.4, { pan: -0.18 });
              inst('lead', ts + s16 * 10, 'chime', note(MEL_EB[i + 2], 2), 0.08 * g, bar * 1.5, { pan: 0.38, mineral: 0.5 });
            }
          }
        },
        step(ts, n, s16) {
          const b = Math.floor(n / 16), k = n % 16, s = secOf(b), i = b - s.bar, nm = s.name;
          // Deep, hypnotic Deepchord underwater heartbeat in Vent, Current & Sunbeam
          if (['vent', 'current', 'sunbeam'].includes(nm) && (k === 0 || (nm !== 'vent' && k === 10))) {
            play('kick', ts, 'hkick', { amp: nm === 'vent' ? 0.18 : 0.24, freq: 41, dec: 0.55, cut: 145, rev: 0.16 });
          }
          // Warm felt-piano & lithic vibe chords
          if (['vent', 'current', 'sunbeam'].includes(nm) && k % 4 === 0) {
            const d = [0, 4, 2, 4][Math.floor(n / 4) % 4];
            inst('keys', ts, 'piano', note(d, k === 0 ? -1 : 0), nm === 'sunbeam' ? 0.19 : 0.15, s16 * 7, { pan: -0.25 + 0.5 * (k / 12) });
            if (nm === 'current' && k === 8) inst('perc', ts, 'vibe', note(d + 2, 1), 0.12, s16 * 6, { pan: 0.38 });
          }
          // Singing melody & golden reef sunbeam bells
          if (['vent', 'current', 'sunbeam'].includes(nm) && (k === 0 || k === 6 || k === 12)) {
            if (nm === 'vent' && (i % 2 === 1 || k === 12)) return;
            const mel = nm === 'sunbeam' ? MEL_EB : MEL_C;
            const d = mel[(i * 2 + (k === 0 ? 0 : k === 6 ? 1 : 2)) % mel.length];
            const oct = nm === 'sunbeam' ? 2 : 1;
            inst('lead', ts, 'piano', note(d, oct), nm === 'sunbeam' ? 0.20 : 0.17, s16 * 7, { pan: -0.18 });
            if (nm === 'sunbeam') {
              inst('lead', ts, 'bell', note(d, oct), 0.15, s16 * 8, { pan: 0.24 });
              if (k === 0) inst('lead', ts, 'chime', note(d, 2), 0.085, s16 * 10, { pan: -0.45, mineral: 0.32 });
            } else if (k === 6) {
              inst('lead', ts, 'chime', note(d, 1), 0.08, s16 * 8, { pan: 0.42, mineral: 0.78 });
            }
            if (k === 0 && nm !== 'vent') inst('canon', ts + s16 * 4, 'glass', note(d + 4, oct - 1), 0.11, s16 * 8, { pan: 0.48, rev: 0.62 });
          }
        },
      };
    },
  };
}
