// Interlude 11 (Slow-Mo Pan Variant A): "Amber Suspension (Sunlit Slow Drift)" — ~3:20, F Maj6 -> G Lydian, 64->45->60 BPM.
// Composed for continuous slow-motion world panning: clear annotations, continuously pan over the world alternating
// between mid and close zooms while ramping speed 1x -> 0.5x -> 0.25x (long ~94s suspended hold with 4 bar-locked
// close/mid zoom waves) -> 0.5x -> 1x.
// Nils Frahm / Brian Eno (Lux) / Helios: zero drums, liquid weightlessness, intimate felt piano & golden sunlit haze.
import { midicps, clamp, lerp, makeSections, makeHelpers } from '../track/helpers.mjs';

export function makeSong(d2m) {
  const { sections, bars, secOf } = makeSections([
    ['drift_1x', 4, 64, 62],        // ~15.2s (1x): clear annotations, begin continuous pan at mid zoom
    ['slow_half', 4, 56, 52],       // ~17.8s (0.5x): time softens, smooth glide mid -> close zoom
    ['quarter_close_a', 4, 46, 46], // ~20.9s (0.25x, CLOSE): intimate solo felt piano, breath & micro-vibe droplets
    ['quarter_mid_a', 5, 46, 46],   // ~26.1s (0.25x, MID): glide close -> mid; blooming F Maj6 strings, halo & wake
    ['quarter_close_b', 4, 45, 45], // ~21.3s (0.25x, CLOSE): KEY LIFT F Maj6 -> G Lydian! Luminous close-up heart
    ['quarter_mid_b', 5, 46, 46],   // ~26.1s (0.25x, MID): glide close -> mid; radiant sunlit cathedral zenith
    ['wake_half', 4, 52, 58],       // ~17.5s (0.5x, MID->CLOSE->MID): motion gently returns, rippling bells & piano
    ['return_1x', 5, 62, 60],       // ~19.7s (1x, MID): settle pan speed, restore annotations & dissolve into sea
  ]);

  const PROG_F = [0, 3, 4, 2];  // F Maj6 (6-note scale: I - V - vi - iii)
  const PROG_G = [0, 4, 2, 5];  // G Lydian (7-note scale: I - V - iii - vi)
  const MEL_F = [0, 2, 3, 5, 4, 3, 2, 0];
  const MEL_G = [0, 4, 6, 7, 6, 4, 2, 0];

  const choreography = [
    { bar: 0, endBar: 4, speed: 1, zoom: 'hold mid zoom', camera: 'continuous slow pan begins (clear annotations at bar 0)', annotations: 'clear at bar 0', cue: 'Fade-in golden F Maj6 sea, warm halo & gentle swaying vibe' },
    { bar: 4, endBar: 8, speed: 0.5, zoom: 'glide mid -> close zoom', camera: 'continuous pan; smooth 4-bar zoom-in into close-up', annotations: 'hidden', cue: 'Slowdown 0.5x: tempo melts 56->52 BPM, ripples soften into breath' },
    { bar: 8, endBar: 12, speed: 0.25, zoom: 'hold close zoom', camera: 'continuous slow pan at close microscopy', annotations: 'hidden', cue: '0.25x HOLD (Close A): intimate felt piano, soft breath & micro-tines' },
    { bar: 12, endBar: 17, speed: 0.25, zoom: 'glide close -> mid zoom (bars 12–14), hold mid', camera: 'continuous slow pan across colonies', annotations: 'hidden', cue: '0.25x HOLD (Mid A): ocean wave opens wide strings, halo & stereo wake' },
    { bar: 17, endBar: 21, speed: 0.25, zoom: 'glide mid -> close zoom (bars 17–19), hold close', camera: 'continuous slow pan into luminous close-up', annotations: 'hidden', cue: '0.25x HOLD (Close B): KEY LIFT F->G Lydian! Sparkling intimate piano & bells' },
    { bar: 21, endBar: 26, speed: 0.25, zoom: 'glide close -> mid zoom (bars 21–23), hold mid', camera: 'continuous slow pan over sunlit panorama', annotations: 'hidden', cue: '0.25x HOLD (Mid B): cathedral zenith — full strings, glass choir & chime crown' },
    { bar: 26, endBar: 30, speed: 0.5, zoom: 'gentle breath mid -> close-mid -> mid', camera: 'continuous pan slightly livelier as life quickens', annotations: 'hidden', cue: 'Wake 0.5x: tempo rises 52->58 BPM, felt-piano broken chords & bells return' },
    { bar: 30, endBar: 33, speed: 1, zoom: 'hold natural mid zoom', camera: 'ease pan toward normal drift', annotations: 'hidden', cue: 'Return 1x: warm ocean wave & glowing G Lydian halo exhale' },
    { bar: 33, endBar: 35, speed: 1, zoom: 'normal viewing zoom', camera: 'resume auto-camera / gentle drift', annotations: 'restore at bar 33', cue: 'Final felt piano & crystal chime notes dissolve into 8s fade-out' },
  ];

  return {
    name: 'amber_suspension',
    title: 'Amber Suspension (Sunlit Slow Drift)',
    variant: 'slowmo_pan',
    cue: 'Continuous slow-motion world pan (1x -> 0.5x -> 0.25x hold -> 0.5x -> 1x) alternating close & mid zooms over sunlit life',
    seed: 903,
    bars, sections, choreography, lead: 0.5, tail: 9.5,
    bpm(bb) {
      const s = secOf(Math.floor(bb)), x = clamp((bb - s.bar) / s.bars, 0, 1);
      return lerp(s.b0, s.b1, x * x * (3 - 2 * x));
    },
    length() { let t = 0; for (let n = 0; n < bars * 16; n++) t += 15 / this.bpm(n / 16); return t; },
    harmony(b) {
      const s = secOf(b), i = b - s.bar, nm = s.name;
      if (['quarter_close_b', 'quarter_mid_b', 'wake_half', 'return_1x'].includes(nm)) {
        return { root: 55, mode: 'lydian', chord: nm === 'return_1x' ? 0 : PROG_G[Math.floor(i / 2) % 4] }; // G Lydian (55)
      }
      if (nm === 'drift_1x') return { root: 53, mode: 'maj6', chord: i < 2 ? 0 : 3 }; // F Maj6 (53)
      return { root: 53, mode: 'maj6', chord: PROG_F[Math.floor(i / 2) % 4] };
    },
    bed(b) {
      const nm = secOf(b).name;
      const isMid = ['quarter_mid_a', 'quarter_mid_b'].includes(nm);
      const isClose = ['quarter_close_a', 'quarter_close_b'].includes(nm);
      return {
        sea: { drift_1x: 0.82, slow_half: 0.72, quarter_close_a: 0.55, quarter_mid_a: 0.72, quarter_close_b: 0.58, quarter_mid_b: 0.7, wake_half: 0.75, return_1x: 0.45 }[nm] ?? 0.68,
        drone: { drift_1x: 0.52, slow_half: 0.62, quarter_close_a: 0.65, quarter_mid_a: 0.78, quarter_close_b: 0.7, quarter_mid_b: 0.82, wake_half: 0.68, return_1x: 0.3 }[nm] ?? 0.65,
        tide: isMid ? 0.55 : isClose ? 0.25 : 0.4,
        light: { drift_1x: 0.62, slow_half: 0.72, quarter_close_a: 0.78, quarter_mid_a: 1.02, quarter_close_b: 1.05, quarter_mid_b: 1.32, wake_half: 0.92, return_1x: 0.5 }[nm] ?? 0.85,
        fdn: { decay: isClose || isMid ? 15.5 : 12.5, damp: nm === 'quarter_mid_b' ? 6600 : isMid ? 5600 : 4400 },
      };
    },
    parts(c) {
      const { note, play, inst, wake, sparkle } = makeHelpers(c, d2m);
      return {
        bar(ts, b, s16) {
          const s = secOf(b), i = b - s.bar, nm = s.name, bar = s16 * 16;
          const isG = ['quarter_close_b', 'quarter_mid_b', 'wake_half', 'return_1x'].includes(nm);

          // Velvety oceanic swells telegraphing every zoom-out (close -> mid) & landing
          if (i === 0 && ['drift_1x', 'quarter_mid_a', 'quarter_mid_b', 'return_1x'].includes(nm)) {
            play('fx', ts, 'wave', { amp: nm === 'return_1x' ? 0.19 : 0.23, dur: bar * 2.2, bright: nm === 'quarter_mid_b' ? 0.76 : 0.52, pan: nm === 'quarter_mid_a' ? -0.25 : 0.25, rev: 0.68 });
          }

          // Drift 1x: warm amber sunrise opening as pan begins at mid zoom
          if (nm === 'drift_1x') {
            const g = (i + 1) / s.bars;
            if (i === 0 || i === 2) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.08 + 0.04 * g, atk: bar * 0.75, sus: bar * 1.1, rel: bar * 1.3, bright: 0.18, rev: 0.48 });
              for (const [j, d] of [0, 3, 5].entries()) {
                inst('pad', ts + 0.22 * j, 'halo', note(d, j === 2 ? 0 : 0), 0.10 + 0.05 * g, bar * 2.3, { atk: bar * 0.8, pan: [-0.45, 0.45, 0][j], bright: 0.42 + 0.16 * g, grit: 0.06 });
              }
            }
            if (i >= 1) inst('lead', ts + s16 * 4, 'vibe', note(MEL_F[i % MEL_F.length], 1), 0.14 * g, bar * 1.2, { pan: i % 2 ? 0.3 : -0.3, bright: 0.52 });
          }

          // Slow 0.5x: smooth glide mid -> close zoom as world melts into slow motion
          if (nm === 'slow_half') {
            if (i === 0 || i === 2) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.105, atk: bar * 0.6, sus: bar * 1.0, rel: bar * 1.2, bright: 0.18, rev: 0.48 });
              inst('pad', ts, 'breath', note(0, 0), 0.125, bar * 2.1, { atk: bar * 0.65, pan: -0.38, bright: 0.38, glide: 0.03 });
              inst('pad', ts + s16 * 3, 'halo', note(4, 0), 0.135, bar * 2.15, { atk: bar * 0.7, pan: 0.38, bright: 0.48, grit: 0.06 });
            }
            if (i === 1) wake(ts + s16 * 8, -0.68, 0.68, 3, 0.095, 10.5);
          }

          // 0.25x CLOSE ZOOM A & B: microscopic intimacy — close felt piano, breath, subtle halo (strings pull back!)
          if (nm === 'quarter_close_a' || nm === 'quarter_close_b') {
            if (nm === 'quarter_close_b' && i === 0) {
              // Silky G Lydian key-lift shimmer right on the zoom-in arrival!
              sparkle(ts + s16 * 2, s16, 7, 0, 0.032);
            }
            if (i % 2 === 0) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.10, atk: bar * 0.65, sus: bar * 1.1, rel: bar * 1.3, bright: 0.16, rev: 0.5 });
              inst('pad', ts, 'breath', note(0, 0), 0.12, bar * 2.1, { atk: bar * 0.7, pan: i === 0 ? -0.35 : 0.35, bright: isG ? 0.44 : 0.34, glide: 0.03 });
              inst('pad', ts + s16 * 4, 'glass', note(isG ? 4 : 3, 1), 0.105, bar * 2.0, { atk: bar * 0.6, pan: i === 0 ? 0.42 : -0.42, bright: isG ? 0.68 : 0.52 });
            }
            if (i === 2) {
              inst('lead', ts + s16 * 10, 'chime', note(isG ? 6 : 5, 2), 0.075, bar * 1.4, { pan: 0.46, mineral: 0.06, bright: 0.68 });
            }
          }

          // 0.25x MID ZOOM A & B: expansive panoramic bloom — wide stereo strings + celestial halo + glass + wakes!
          if (nm === 'quarter_mid_a' || nm === 'quarter_mid_b') {
            const climax = nm === 'quarter_mid_b';
            if (i === 0 || i === 2 || i === 4) {
              const dur = i === 4 ? bar * 1.6 : bar * 2.15;
              const amp = climax ? 0.25 : 0.19;
              const br = climax ? 0.88 : 0.68;
              const triad = isG ? [0, 2, 4] : [0, 2, 3];
              for (const [j, d] of triad.entries()) {
                inst('pad', ts, 'strings', note(d, 0), amp * 0.80, dur, { atk: bar * 0.55, pan: [-0.58, 0, 0.58][j], bright: br });
              }
              inst('pad', ts + s16 * 2, 'halo', note(isG ? 6 : 5, isG ? 1 : 0), amp * 0.92, dur, { atk: bar * 0.6, pan: i % 4 === 0 ? -0.4 : 0.4, bright: br, grit: 0.07 });
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: climax ? 0.145 : 0.12, atk: bar * 0.5, sus: bar * 1.0, rel: bar * 1.1, bright: 0.22, rev: 0.42 });
              if (climax) {
                inst('pad', ts + s16 * 4, 'glass', note(9, 1), 0.12, dur * 0.9, { atk: bar * 0.5, pan: i % 4 === 0 ? 0.52 : -0.52, bright: 0.78 });
              }
            }
            if (i === 1) wake(ts + s16 * 6, climax ? 0.72 : -0.72, climax ? -0.72 : 0.72, isG ? 4 : 3, 0.10, 10.5);
            if (climax && (i === 0 || i === 3)) sparkle(ts + s16 * 2, s16, 6, 2, 0.032);
          }

          // Wake 0.5x: tempo softly lifts back up as life resumes brisker motion
          if (nm === 'wake_half' && i % 2 === 0) {
            for (const [j, d] of [0, 2, 4].entries()) {
              inst('pad', ts, 'strings', note(d, 0), 0.14, bar * 2.05, { atk: bar * 0.5, pan: [-0.5, 0, 0.5][j], bright: 0.64 });
            }
            inst('pad', ts + s16 * 2, 'halo', note(4, 1), 0.15, bar * 2.05, { atk: bar * 0.55, pan: i === 0 ? -0.35 : 0.35, bright: 0.64, grit: 0.07 });
            play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.11, atk: bar * 0.45, sus: bar * 0.9, rel: bar * 0.95, bright: 0.2, rev: 0.4 });
          }

          // Return 1x: serene sunlit exhale & fade back into live game audio
          if (nm === 'return_1x') {
            const g = 1 - i / s.bars;
            if (i === 0) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.11, atk: bar * 0.55, sus: bar * 1.8, rel: bar * 2.4, bright: 0.18, rev: 0.48 });
              for (const [j, d] of [0, 2, 4].entries()) {
                inst('pad', ts, 'strings', note(d, 0), 0.11, bar * 2.8, { atk: bar * 0.5, rel: bar * 2.2, pan: [-0.5, 0, 0.5][j], bright: 0.5 });
              }
              for (const [j, d] of [0, 4, 6].entries()) {
                inst('pad', ts, 'halo', note(d, j === 2 ? 1 : 0), 0.155, bar * 4.2, { atk: bar * 0.6, rel: bar * 2.6, pan: [-0.45, 0.45, 0][j], bright: 0.5, grit: 0.05 });
              }
            }
            if (i < 4) {
              inst('keys', ts + s16 * 2, 'piano', note([6, 4, 2, 0][i], 1), 0.19 * g, bar * 1.4, { pan: i % 2 ? 0.18 : -0.18 });
              if (i < 3) inst('lead', ts + s16 * 8, 'bell', note([4, 2, 0][i], 2), 0.115 * g, bar * 1.4, { pan: 0.3 });
              if (i % 2 === 1) inst('lead', ts + s16 * 10, 'chime', note(4, 2), 0.08 * g, bar * 1.5, { pan: -0.32, mineral: 0.05 });
            }
          }
        },
        step(ts, n, s16) {
          const b = Math.floor(n / 16), k = n % 16, s = secOf(b), i = b - s.bar, nm = s.name;
          const isG = ['quarter_close_b', 'quarter_mid_b', 'wake_half', 'return_1x'].includes(nm);
          const mel = isG ? MEL_G : MEL_F;

          // Liquid felt-piano arpeggiation: slows and simplifies in 0.25x, ripples back gently in wake_half
          if (['drift_1x', 'slow_half', 'quarter_mid_a', 'quarter_mid_b', 'wake_half'].includes(nm) && k % 4 === 0) {
            if (nm === 'drift_1x' && i < 2) return;
            if (nm === 'slow_half' && i >= 2 && k === 12) return;
            const pat = isG ? [0, 4, 2, 6, 4, 2, 0, 4] : [0, 3, 2, 5, 3, 2, 0, 3];
            const d = pat[Math.floor(n / 4) % pat.length];
            const amp = { drift_1x: 0.13, slow_half: 0.14, quarter_mid_a: 0.16, quarter_mid_b: 0.18, wake_half: 0.16 }[nm];
            inst('keys', ts, 'piano', note(d, k === 0 ? -1 : 0), amp, s16 * 8, { pan: -0.25 + 0.5 * (k / 12), felt: 0.68 });
          }

          // Close-zoom microscopic intimacy: close felt piano, delicate tine/vibe glints (never crowded!)
          if (['quarter_close_a', 'quarter_close_b'].includes(nm)) {
            if (k === 0 || k === 6 || k === 11) {
              const idx = k === 0 ? 0 : k === 6 ? 1 : 2;
              const d = mel[(i * 2 + idx) % mel.length];
              if (k === 0) inst('keys', ts, 'piano', note(0, -1), 0.15, s16 * 12, { pan: -0.22, felt: 0.74 });
              inst('lead', ts, 'piano', note(d, 1), 0.195, s16 * 10, { pan: k === 6 ? 0.16 : -0.10, felt: 0.72 });
              if (nm === 'quarter_close_b' && (k === 0 || k === 6)) {
                inst('lead', ts + s16 * 2, 'bell', note(d, 1), 0.115, s16 * 10, { pan: 0.30, bright: 0.56 });
              }
            }
            if (k === 4 || k === 14) {
              const d = mel[(i + (k === 4 ? 1 : 3)) % mel.length];
              inst('arp', ts, nm === 'quarter_close_a' ? 'vibe' : 'tine', note(d, nm === 'quarter_close_a' ? 1 : 2), 0.085, s16 * 7, { pan: k === 4 ? -0.42 : 0.44 });
            }
          }

          // Mid-zoom panoramic melody & bell/glass choir
          if (['quarter_mid_a', 'quarter_mid_b', 'wake_half'].includes(nm) && (k === 0 || k === 6 || k === 12)) {
            if (nm === 'wake_half' && k === 12) return;
            const si = k === 0 ? 0 : k === 6 ? 1 : 2;
            const d = mel[(i * 2 + si) % mel.length];
            const oct = nm === 'quarter_mid_b' ? 2 : 1;
            const amp = nm === 'quarter_mid_b' ? 0.20 : 0.175;
            inst('lead', ts, 'piano', note(d, oct), amp, s16 * 8.5, { pan: -0.16 });
            inst('lead', ts, 'bell', note(d, oct), amp * (nm === 'quarter_mid_b' ? 0.78 : 0.60), s16 * 9.5, { pan: 0.24 });
            if (k === 0) {
              inst('canon', ts + s16 * 4, 'glass', note(d + (isG ? 4 : 3), oct - 1), 0.11, s16 * 9, { pan: 0.48, rev: 0.66 });
            }
            if (nm === 'quarter_mid_b' && k === 0) {
              inst('lead', ts, 'chime', note(d, 2), 0.088, s16 * 11, { pan: -0.46, mineral: 0.05 });
            }
          }

          // Gentle bell ripples returning during wake_half (0.5x)
          if (nm === 'wake_half' && k % 2 === 0 && (k % 4 === 2 || k === 0)) {
            const d = [0, 4, 6, 7, 4, 2][Math.floor(n / 2) % 6];
            inst('arp', ts, 'pluck', note(d, 1), 0.068, s16 * 4, { pan: Math.sin(n * 0.48) * 0.56 });
          }
        },
      };
    },
  };
}
