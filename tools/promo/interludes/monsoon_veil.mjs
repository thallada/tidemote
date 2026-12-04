// Interlude 5: "Monsoon Veil (Storm & Rain)" — ~2:55, G Dorian -> Bb Lydian, 64->70 BPM.
// Best played over: storms, rainstorms refilling the pool, surging currents, and post-rain silver clearing.
// loscil (Catalina 1943) / Deepchord (Melange) / Helios: stereo raindrops, rolling waves, wet felt piano.
import { midicps, clamp, lerp, makeSections, makeHelpers } from '../track/helpers.mjs';

export function makeSong(d2m) {
  const { sections, bars, secOf } = makeSections([
    ['drizzle', 6, 64, 64],     // ~22.5s: first raindrops rippling on the surface, muted sea & lone piano
    ['squall', 8, 66, 68],      // ~28.6s: rain thickens, rolling waves, Deepchord underwater pulse & vibe chords
    ['tempest', 10, 68, 70],    // ~34.8s: grand monsoon swell — deep tidal sub, soaring strings, shimmering drops
    ['clearing', 10, 68, 64],   // ~36.4s: CLOUDS PART into silver Bb Lydian sunlight! Wet glistening bells & halo
    ['afterrain', 6, 62, 58],   // ~24.0s: lingering surface droplets & calm tide fading back to game audio
  ]);
  const PROG_G = [0, 6, 3, 4]; // G Dorian: i - bVII - IV - v
  const PROG_BB = [0, 4, 2, 5]; // Bb Lydian: radiant silver post-rain light!
  const MEL_G = [0, 2, 4, 3, 2, 6, 4, 2];
  const MEL_BB = [0, 4, 6, 7, 6, 4, 2, 0];

  return {
    name: 'monsoon_veil',
    title: 'Monsoon Veil (Storm & Rain)',
    cue: 'Rainstorms, rippling surface droplets, strong surges & post-storm clearing',
    seed: 505,
    bars, sections, lead: 0.5, tail: 8.5,
    bpm(bb) {
      const s = secOf(Math.floor(bb)), x = clamp((bb - s.bar) / s.bars, 0, 1);
      return lerp(s.b0, s.b1, x * x * (3 - 2 * x));
    },
    length() { let t = 0; for (let n = 0; n < bars * 16; n++) t += 15 / this.bpm(n / 16); return t; },
    harmony(b) {
      const s = secOf(b), i = b - s.bar;
      if (s.name === 'clearing' || s.name === 'afterrain') {
        return { root: 46, mode: 'lydian', chord: s.name === 'afterrain' ? 0 : PROG_BB[Math.floor(i / 2) % 4] }; // Bb Lydian (46)
      }
      if (s.name === 'drizzle') return { root: 43, mode: 'dorian', chord: 0 }; // G Dorian (43)
      return { root: 43, mode: 'dorian', chord: PROG_G[Math.floor(i / 2) % 4] };
    },
    bed(b) {
      const nm = secOf(b).name;
      return {
        sea: { drizzle: 0.8, squall: 0.9, tempest: 0.95, clearing: 0.72, afterrain: 0.5 }[nm] ?? 0.75,
        drone: { drizzle: 0.55, squall: 0.72, tempest: 0.82, clearing: 0.75, afterrain: 0.32 }[nm] ?? 0.65,
        tide: nm === 'tempest' ? 0.92 : nm === 'squall' ? 0.78 : 0.5,
        light: { drizzle: 0.42, squall: 0.48, tempest: 0.65, clearing: 1.22, afterrain: 0.6 }[nm] ?? 0.65,
        fdn: { decay: 12.0, damp: nm === 'clearing' ? 6400 : 4400 },
      };
    },
    parts(c) {
      const { note, play, inst, wake, sparkle } = makeHelpers(c, d2m);
      const raindrop = (t, deg, pan, amp = 0.045) => {
        const f = midicps(note(deg, 2));
        play('fx', t, 'drop', { freq: clamp(f * 0.85, 280, 760), amp, dec: 0.075, rise: 1.55, pan, rev: 0.58, dly: 0.22 });
        play('fx', t + 0.025, 'chime', { freq: clamp(f * 2, 1200, 3800), amp: amp * 0.28, dec: 1.1, bright: 0.55, mineral: 0.06, pan, rev: 0.68, dly: 0.24 });
      };
      return {
        bar(ts, b, s16) {
          const s = secOf(b), i = b - s.bar, nm = s.name, bar = s16 * 16;
          // Rolling storm waves (warm, velvety low-passed ocean swell — zero resonant sweeps)
          if ((nm === 'drizzle' && i === 0) || (nm === 'squall' && i % 4 === 0) || (nm === 'tempest' && i % 3 === 0) || (nm === 'clearing' && i === 0)) {
            play('fx', ts, 'wave', { amp: nm === 'tempest' ? 0.25 : 0.20, dur: bar * 2.5, bright: nm === 'clearing' ? 0.56 : 0.42, pan: i % 2 ? -0.35 : 0.35, rev: 0.58 });
          }
          // Subtle stereo micro-droplet shimmer during drizzle, squall & tempest (replaces sweeping rustle!)
          if (['drizzle', 'squall', 'tempest'].includes(nm)) {
            const dAmp = { drizzle: 0.018, squall: 0.024, tempest: 0.028 }[nm];
            const nDrops = nm === 'tempest' ? 3 : 2;
            for (let r = 0; r < nDrops; r++) {
              const dt = (r * 5.5 + ((i * 3 + r) % 4) * 1.1) * s16;
              const deg = MEL_G[(i + r * 2) % MEL_G.length];
              raindrop(ts + dt, deg, [-0.68, 0.52, -0.18][(i + r) % 3], dAmp);
            }
          }
          // Drizzle opening: gentle hydrophone drops + lone rain-soaked felt piano
          if (nm === 'drizzle') {
            const g = (i + 1) / s.bars;
            if (i === 0 || i === 3) {
              play('bass', ts, 'sub', { freq: midicps(note(0, 0)), amp: 0.09 + 0.04 * g, atk: bar * 0.7, sus: bar * 1.4, rel: bar * 1.4, bright: 0.18, rev: 0.45 });
              for (const [j, d] of [0, 4].entries()) inst('pad', ts, 'halo', note(d, 1), 0.10 + 0.05 * g, bar * 2.8, { atk: bar * 0.85, pan: j ? 0.45 : -0.45, bright: 0.38, grit: 0.12 });
            }
            raindrop(ts + s16 * 3, MEL_G[i % MEL_G.length], i % 2 ? -0.55 : 0.55, 0.036 + 0.01 * g);
            if (i >= 2) inst('keys', ts + s16 * 6, 'piano', note(MEL_G[i % MEL_G.length], 2), 0.17 + 0.04 * g, bar * 1.2, { pan: i % 2 ? 0.22 : -0.22 });
          }
          // Lush storm & clearing strings + halo swells
          if (['squall', 'tempest', 'clearing'].includes(nm) && i % 2 === 0) {
            const amp = { squall: 0.16, tempest: 0.24, clearing: 0.25 }[nm];
            const br = { squall: 0.48, tempest: 0.68, clearing: 0.88 }[nm];
            for (const [j, d] of [0, 2, 4].entries()) inst('pad', ts, 'strings', note(d, 1), amp * 0.82, bar * 2.05, { atk: bar * 0.5, pan: [-0.55, 0, 0.55][j], bright: br });
            inst('pad', ts + s16 * 2, 'halo', note(nm === 'clearing' ? 6 : 4, 1), amp * 0.92, bar * 2.05, { atk: bar * 0.55, pan: i % 4 === 0 ? -0.38 : 0.38, bright: br, grit: nm === 'tempest' ? 0.26 : 0.09 });
            play('bass', ts, 'sub', { freq: midicps(note(0, 0)), amp: nm === 'tempest' ? 0.16 : 0.12, atk: bar * 0.45, sus: bar * 0.9, rel: bar * 0.9, bright: 0.22, rev: 0.36 });
            if (nm === 'clearing') inst('pad', ts + s16 * 4, 'glass', note(9, 2), 0.12, bar * 1.8, { atk: bar * 0.45, pan: i % 4 === 0 ? 0.48 : -0.48, bright: 0.78 });
          }
          if (nm === 'clearing' && i === 0) {
            play('fx', ts, 'aboom', { amp: 0.32, freq: midicps(note(0, -1)), dec: 3.4, rev: 0.4 });
            sparkle(ts, s16, 7, 0, 0.036);
          }
          if (nm === 'squall' && i % 2 === 1) wake(ts + s16 * 6, -0.72, 0.7, 2, 0.11, 13);
          if (nm === 'tempest' && i % 2 === 0) wake(ts + s16 * 10, 0.75, -0.72, 4, 0.115, 14.5);
          // After-rain calm dissolve
          if (nm === 'afterrain') {
            const g = 1 - i / s.bars;
            if (i === 0) for (const [j, d] of [0, 4, 6].entries()) inst('pad', ts, 'halo', note(d, 1), 0.14, bar * 4.5, { atk: bar * 0.6, rel: bar * 2.6, pan: [-0.45, 0.45, 0][j], bright: 0.48, grit: 0.06 });
            if (i < 4) {
              raindrop(ts + s16 * 5, MEL_BB[i], i % 2 ? 0.5 : -0.5, 0.038 * g);
              inst('keys', ts + s16 * 2, 'piano', note(MEL_BB[i], 2), 0.17 * g, bar * 1.4, { pan: -0.18 });
            }
          }
        },
        step(ts, n, s16) {
          const b = Math.floor(n / 16), k = n % 16, s = secOf(b), i = b - s.bar, nm = s.name;
          // Gentle hydrophone raindrops dancing in stereo during Squall, Tempest & early Clearing
          if (['squall', 'tempest', 'clearing'].includes(nm) && n % 5 === 2 && !(nm === 'clearing' && i >= 6)) {
            const d = [0, 2, 4, 6, 7][(n / 5) | 0 % 5];
            const f = midicps(note(d, 2));
            play('fx', ts, 'drop', { freq: clamp(f * 0.9, 300, 820), amp: nm === 'tempest' ? 0.044 : 0.032, dec: 0.065, rise: 1.5, pan: Math.sin(n * 0.9) * 0.75, rev: 0.55, dly: 0.2 });
          }
          // Soft submarine pulse during Squall & Tempest (fades out cleanly in Clearing!)
          if (['squall', 'tempest'].includes(nm) && (k === 0 || (nm === 'tempest' && k === 10))) {
            play('kick', ts, 'hkick', { amp: nm === 'tempest' ? 0.25 : 0.18, freq: 42, dec: 0.5, cut: 150, rev: 0.16 });
          }
          // Flowing rain-soaked felt piano + vibe ripples
          if (['squall', 'tempest', 'clearing'].includes(nm) && k % 4 === 0) {
            const d = [0, 4, 2, 6][Math.floor(n / 4) % 4];
            inst('keys', ts, 'piano', note(d, k === 0 ? 0 : 1), nm === 'squall' ? 0.15 : 0.19, s16 * 7, { pan: -0.25 + 0.5 * (k / 12) });
            if (nm === 'squall' || nm === 'tempest') inst('perc', ts + s16 * 2, 'vibe', note(d + 2, 2), 0.11, s16 * 5, { pan: Math.sin(n * 0.5) * 0.5 });
          }
          // Singing melody & silver post-rain bells
          if (['squall', 'tempest', 'clearing'].includes(nm) && (k === 0 || k === 6 || k === 12)) {
            if (nm === 'squall' && k === 12) return;
            const mel = nm === 'clearing' ? MEL_BB : MEL_G;
            const d = mel[(i * 2 + (k === 0 ? 0 : k === 6 ? 1 : 2)) % mel.length];
            inst('lead', ts, 'piano', note(d, 2), nm === 'clearing' ? 0.20 : 0.18, s16 * 7, { pan: -0.18 });
            if (nm === 'clearing' || nm === 'tempest') inst('lead', ts, 'bell', note(d, 2), nm === 'clearing' ? 0.15 : 0.11, s16 * 8, { pan: 0.25 });
            if (k === 0) inst('canon', ts + s16 * 4, 'glass', note(d + 4, 1), 0.11, s16 * 8, { pan: 0.48, rev: 0.62 });
          }
        },
      };
    },
  };
}
