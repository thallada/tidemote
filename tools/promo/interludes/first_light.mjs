// Interlude 1: "First Light (Solar Bloom)" — ~3:15, D Lydian, 64 BPM.
// Best played over: sunlit 1x-speed expanses, photosynthetic blooms, basking colonies.
// Smooth oceanic fade-in and fade-out designed to crossfade seamlessly with the live game soundtrack.
import { midicps, clamp, lerp, makeSections, makeHelpers } from '../track/helpers.mjs';

export function makeSong(d2m) {
  const { sections, bars, secOf } = makeSections([
    ['dawn', 6, 62, 62],       // ~23.2s: gentle fade-in from game sea, warm sub swell, first sunlit chimes
    ['stir', 8, 64, 66],       // ~29.5s: felt piano & glass awakening, swimming wakes, solar halo rising
    ['bloom', 10, 66, 68],     // ~35.8s: luminous Lydian #4 wonder — interlacing bells, piano & strings
    ['zenith', 10, 68, 68],    // ~35.3s: epic wondrous peak — full celestial halo, choir strings, bell canon
    ['drift', 8, 66, 62],      // ~30.0s: glowing golden reflection, piano & glass lingering
    ['fade', 6, 60, 58],       // ~24.4s: seamless oceanic exhale back into natural game audio
  ]);
  const PROG = [0, 4, 2, 5]; // D Lydian: I - V - iii - vi
  const PROG_Z = [0, 3, 4, 5]; // I - IV(#11) - V - vi (breathtaking sunlit elevation)
  const MEL = [0, 2, 4, 6, 4, 2, 7, 6, 4];

  return {
    name: 'first_light',
    title: 'First Light (Solar Bloom)',
    cue: 'Sunlit waters, basking photosynthesizers, thriving warm blooms',
    seed: 101,
    bars, sections, lead: 0.5, tail: 8.5,
    bpm(bb) {
      const s = secOf(Math.floor(bb)), x = clamp((bb - s.bar) / s.bars, 0, 1);
      return lerp(s.b0, s.b1, x * x * (3 - 2 * x));
    },
    length() { let t = 0; for (let n = 0; n < bars * 16; n++) t += 15 / this.bpm(n / 16); return t; },
    harmony(b) {
      const s = secOf(b), i = b - s.bar;
      const root = 50; // D Lydian
      if (s.name === 'dawn' || s.name === 'fade') return { root, mode: 'lydian', chord: 0 };
      if (s.name === 'zenith') return { root, mode: 'lydian', chord: PROG_Z[Math.floor(i / 2) % 4] };
      return { root, mode: 'lydian', chord: PROG[Math.floor(i / 2) % 4] };
    },
    bed(b) {
      const nm = secOf(b).name;
      return {
        sea: { dawn: 0.75, stir: 0.85, bloom: 0.7, zenith: 0.65, drift: 0.8, fade: 0.45 }[nm] ?? 0.7,
        drone: { dawn: 0.5, stir: 0.7, bloom: 0.75, zenith: 0.8, drift: 0.65, fade: 0.3 }[nm] ?? 0.65,
        tide: nm === 'zenith' ? 0.65 : 0.42,
        light: { dawn: 0.5, stir: 0.8, bloom: 1.05, zenith: 1.3, drift: 0.9, fade: 0.45 }[nm] ?? 0.85,
        fdn: { decay: 13.0, damp: nm === 'zenith' ? 6400 : 4800 },
      };
    },
    parts(c) {
      const { note, play, inst, wake, sparkle } = makeHelpers(c, d2m);
      return {
        bar(ts, b, s16) {
          const s = secOf(b), i = b - s.bar, nm = s.name, bar = s16 * 16;
          if ((nm === 'dawn' && i === 0) || (nm === 'bloom' && i === 0) || (nm === 'zenith' && i === 0) || (nm === 'fade' && i === 0)) {
            play('fx', ts, 'wave', { amp: nm === 'fade' ? 0.2 : 0.24, dur: bar * 2.5, bright: nm === 'zenith' ? 0.72 : 0.48, pan: i % 2 ? -0.25 : 0.25, rev: 0.6 });
          }
          // Dawn: slow luminous fade-in
          if (nm === 'dawn') {
            const g = (i + 1) / s.bars;
            if (i === 0 || i === 3) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.08 + 0.05 * g, atk: bar * 0.8, sus: bar * 1.4, rel: bar * 1.4, bright: 0.2, rev: 0.45 });
              for (const [j, d] of [0, 4, 6].entries()) inst('pad', ts + 0.25 * j, 'halo', note(d, j === 2 ? 1 : 0), 0.10 + 0.06 * g, bar * 2.8, { atk: bar * 0.9, pan: [-0.45, 0.45, 0][j], bright: 0.35 + 0.2 * g, grit: 0.06 });
            }
            if (i >= 2) {
              inst('keys', ts + s16 * 2, 'piano', note([0, 4, 6, 4][i - 2], 1), 0.16 + 0.05 * g, bar * 1.2, { pan: i % 2 ? 0.2 : -0.2 });
              inst('lead', ts + s16 * 10, 'chime', note([4, 6, 7, 6][i - 2], 2), 0.075 * g, bar * 1.1, { pan: i % 2 ? -0.45 : 0.45, mineral: 0.05 });
            }
          }
          // Lush strings + solar halo horizons through stir, bloom, zenith, drift
          if (['stir', 'bloom', 'zenith', 'drift'].includes(nm) && i % 2 === 0) {
            const amp = { stir: 0.14, bloom: 0.20, zenith: 0.26, drift: 0.17 }[nm];
            const br = { stir: 0.52, bloom: 0.72, zenith: 0.88, drift: 0.58 }[nm];
            for (const [j, d] of [0, 2, 4].entries()) inst('pad', ts, 'strings', note(d, 0), amp * 0.8, bar * 2.05, { atk: bar * 0.55, pan: [-0.55, 0, 0.55][j], bright: br });
            inst('pad', ts + s16 * 2, 'halo', note(nm === 'zenith' ? 6 : 4, 1), amp * 0.92, bar * 2.05, { atk: bar * 0.6, pan: i % 4 === 0 ? -0.38 : 0.38, bright: br, grit: 0.09 });
            if (nm === 'zenith') {
              inst('pad', ts + s16 * 4, 'glass', note(9, 1), 0.125, bar * 1.8, { atk: bar * 0.45, pan: i % 4 === 0 ? 0.5 : -0.5, bright: 0.75 });
            }
            play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: nm === 'zenith' ? 0.15 : 0.11, atk: bar * 0.45, sus: bar * 0.9, rel: bar * 0.9, bright: 0.22, rev: 0.35 });
          }
          // Organic Tidemote water wakes & solar glints
          if (nm === 'stir' && i % 3 === 1) wake(ts + s16 * 6, -0.7, 0.68, 4, 0.10, 11);
          if (nm === 'bloom' && i % 3 === 0) wake(ts + s16 * 10, 0.72, -0.7, 6, 0.10, 12);
          if (nm === 'zenith' && (i === 0 || i === 4)) sparkle(ts, s16, 6, 0, 0.032);
          // Fade: seamless dissolution back to open ocean
          if (nm === 'fade') {
            const g = 1 - i / s.bars;
            if (i === 0) for (const [j, d] of [0, 4, 6].entries()) inst('pad', ts, 'halo', note(d, j === 2 ? 1 : 0), 0.14, bar * 4.5, { atk: bar * 0.6, rel: bar * 2.5, pan: [-0.45, 0.45, 0][j], bright: 0.45, grit: 0.06 });
            if (i < 4) {
              inst('keys', ts + s16 * 4, 'piano', note([6, 4, 2, 0][i], 1), 0.18 * g, bar * 1.4, { pan: i % 2 ? 0.2 : -0.2 });
              if (i % 2 === 1) inst('lead', ts + s16 * 10, 'chime', note(4, 2), 0.08 * g, bar * 1.5, { pan: 0, mineral: 0.05 });
            }
          }
        },
        step(ts, n, s16) {
          const b = Math.floor(n / 16), k = n % 16, s = secOf(b), i = b - s.bar, nm = s.name;
          // Gentle, breathing felt-piano broken chords (quarter/dotted-8th pace — never rushed!)
          if (['stir', 'bloom', 'zenith', 'drift'].includes(nm) && k % 4 === 0) {
            const pat = [0, 4, 2, 6, 4, 2, 0, 4];
            const d = pat[Math.floor(n / 4) % pat.length];
            const amp = { stir: 0.15, bloom: 0.19, zenith: 0.21, drift: 0.15 }[nm];
            inst('keys', ts, 'piano', note(d, k === 0 ? -1 : 0), amp, s16 * 7, { pan: -0.25 + 0.5 * (k / 12) });
          }
          // Delicate Snow-Palms/Helios bell & pluck ripples in Bloom & Zenith
          if (['bloom', 'zenith'].includes(nm) && k % 2 === 0 && (nm === 'zenith' || k % 4 === 2 || k === 0)) {
            const d = [0, 4, 6, 7, 4, 2, 9][Math.floor(n / 2) % 7];
            inst('arp', ts, k % 4 === 0 ? 'bell' : 'pluck', note(d, nm === 'zenith' ? 2 : 1), nm === 'zenith' ? 0.095 : 0.075, s16 * 4, { pan: Math.sin(n * 0.45) * 0.6 });
          }
          // Singing celestial wonder melody
          if (['stir', 'bloom', 'zenith', 'drift'].includes(nm) && (k === 0 || k === 6 || k === 12)) {
            if (nm === 'stir' && (i % 2 === 1 || k === 12)) return;
            if (nm === 'drift' && k === 12) return;
            const d = MEL[(i * 2 + (k === 0 ? 0 : k === 6 ? 1 : 2)) % MEL.length];
            const oct = nm === 'zenith' ? 2 : 1;
            const amp = { stir: 0.17, bloom: 0.20, zenith: 0.22, drift: 0.17 }[nm];
            inst('lead', ts, 'piano', note(d, oct), amp, s16 * 7, { pan: -0.15 });
            if (nm === 'bloom' || nm === 'zenith') inst('lead', ts, 'bell', note(d, oct), amp * 0.72, s16 * 8, { pan: 0.25 });
            if ((nm === 'bloom' || nm === 'zenith' || nm === 'drift') && k === 0) {
              inst('canon', ts + s16 * 4, 'glass', note(d + 2, oct - 1), 0.11, s16 * 8, { pan: 0.48, rev: 0.62 });
            }
            if (nm === 'zenith' && k === 0) inst('lead', ts, 'chime', note(d, 2), 0.09, s16 * 10, { pan: -0.45, mineral: 0.05 });
          }
        },
      };
    },
  };
}
