// Interlude 12 (Slow-Mo Pan Variant B): "Abyssal Ballet (Nocturnal Slow Drift)" — ~3:28, A Aeolian -> C Lydian, 62->44->58 BPM.
// Composed for continuous slow-motion world panning: clear annotations, continuously pan over the world alternating
// between mid and close zooms while ramping speed 1x -> 0.5x -> 0.25x (extended ~102s darkfield cathedral hold with
// 4 bar-locked close/mid zoom waves) -> 0.5x -> 1x.
// Biosphere / loscil / Stars of the Lid: bioluminescent darkfield grace, hollow glass fifths, breath & hydrophone drops.
import { midicps, clamp, lerp, makeSections, makeHelpers } from '../track/helpers.mjs';

export function makeSong(d2m) {
  const { sections, bars, secOf } = makeSections([
    ['glide_1x', 4, 62, 60],        // ~15.7s (1x): clear annotations, begin slow nocturnal pan at mid zoom
    ['descend_half', 4, 54, 50],    // ~18.5s (0.5x): time slows into velvet abyss, smooth glide mid -> close zoom
    ['abyss_close_a', 5, 44, 44],   // ~27.3s (0.25x, CLOSE): weightless darkfield close-up — glass, breath, piano drops
    ['abyss_mid_a', 5, 45, 45],     // ~26.7s (0.25x, MID): glide close -> mid; vast A Dorian strings, halo & stereo wake
    ['abyss_close_b', 4, 44, 44],   // ~21.8s (0.25x, CLOSE): MODULATION A -> C Lydian! Bioluminescent close-up glow
    ['abyss_mid_b', 5, 45, 46],     // ~26.4s (0.25x, MID): glide close -> mid; radiant pelagic cathedral zenith
    ['surface_half', 4, 52, 56],    // ~17.8s (0.5x, MID): life softly quickens, gentle harp-like pluck & piano drift
    ['return_1x', 5, 60, 58],       // ~20.3s (1x, MID): ease pan to normal drift, restore annotations & dissolve into sea
  ]);

  const PROG_A = [0, 5, 3, 4];  // A Aeolian / Dorian: i - VI - iv - v (haunting darkfield beauty)
  const PROG_C = [0, 4, 2, 5];  // C Lydian: I - V - iii - vi (bioluminescent major breakthrough!)
  const MEL_A = [0, 2, 4, 3, 2, 0, 5, 4];
  const MEL_C = [0, 4, 6, 7, 6, 4, 2, 0];

  const choreography = [
    { bar: 0, endBar: 4, speed: 1, zoom: 'hold mid zoom', camera: 'continuous slow pan begins (clear annotations at bar 0)', annotations: 'clear at bar 0', cue: 'Fade-in nocturnal A Aeolian sea, low sub, hollow breath & chimes' },
    { bar: 4, endBar: 8, speed: 0.5, zoom: 'glide mid -> close zoom', camera: 'continuous pan; smooth 4-bar zoom-in into darkfield close-up', annotations: 'hidden', cue: 'Slowdown 0.5x: tempo melts 54->50 BPM, sparse piano & hydrophone drops' },
    { bar: 8, endBar: 13, speed: 0.25, zoom: 'hold close zoom', camera: 'continuous slow pan at close microscopy', annotations: 'hidden', cue: '0.25x HOLD (Close A): deep suspended stillness — glass fifths, breath & close piano' },
    { bar: 13, endBar: 18, speed: 0.25, zoom: 'glide close -> mid zoom (bars 13–15), hold mid', camera: 'continuous slow pan across glowing colonies', annotations: 'hidden', cue: '0.25x HOLD (Mid A): darkfield wave opens wide strings, warm halo & stereo wake' },
    { bar: 18, endBar: 22, speed: 0.25, zoom: 'glide mid -> close zoom (bars 18–20), hold close', camera: 'continuous slow pan into bioluminescent close-up', annotations: 'hidden', cue: '0.25x HOLD (Close B): MODULATION A->C Lydian! Shimmering intimate bells & piano' },
    { bar: 22, endBar: 27, speed: 0.25, zoom: 'glide close -> mid zoom (bars 22–24), hold mid', camera: 'continuous slow pan over luminous darkfield vista', annotations: 'hidden', cue: '0.25x HOLD (Mid B): pelagic cathedral zenith — full choir strings, halo & sparkle' },
    { bar: 27, endBar: 31, speed: 0.5, zoom: 'gentle breath mid -> close-mid -> mid', camera: 'continuous pan slightly livelier as organisms wake', annotations: 'hidden', cue: 'Wake 0.5x: tempo rises 52->56 BPM, crystalline pluck ripples & piano return' },
    { bar: 31, endBar: 34, speed: 1, zoom: 'hold natural mid zoom', camera: 'ease pan toward normal drift', annotations: 'hidden', cue: 'Return 1x: warm ocean wave & sustained C Lydian halo exhale' },
    { bar: 34, endBar: 36, speed: 1, zoom: 'normal viewing zoom', camera: 'resume auto-camera / gentle drift', annotations: 'restore at bar 34', cue: 'Final vitreous chimes & felt piano dissolve into 8s fade-out' },
  ];

  return {
    name: 'abyssal_ballet',
    title: 'Abyssal Ballet (Nocturnal Slow Drift)',
    variant: 'slowmo_pan',
    cue: 'Continuous slow-motion world pan (1x -> 0.5x -> 0.25x hold -> 0.5x -> 1x) alternating close & mid zooms over nocturnal/darkfield life',
    seed: 904,
    bars, sections, choreography, lead: 0.5, tail: 9.5,
    bpm(bb) {
      const s = secOf(Math.floor(bb)), x = clamp((bb - s.bar) / s.bars, 0, 1);
      return lerp(s.b0, s.b1, x * x * (3 - 2 * x));
    },
    length() { let t = 0; for (let n = 0; n < bars * 16; n++) t += 15 / this.bpm(n / 16); return t; },
    harmony(b) {
      const s = secOf(b), i = b - s.bar, nm = s.name;
      if (['abyss_close_b', 'abyss_mid_b', 'surface_half', 'return_1x'].includes(nm)) {
        return { root: 48, mode: 'lydian', chord: nm === 'return_1x' ? 0 : PROG_C[Math.floor(i / 2) % 4] }; // C Lydian (48)
      }
      if (nm === 'abyss_mid_a') return { root: 45, mode: 'dorian', chord: PROG_A[Math.floor(i / 2) % 4] }; // A Dorian (45)
      if (nm === 'glide_1x') return { root: 45, mode: 'aeolian', chord: 0 }; // A Aeolian (45)
      return { root: 45, mode: 'aeolian', chord: PROG_A[Math.floor(i / 2) % 4] };
    },
    bed(b) {
      const nm = secOf(b).name;
      const isMid = ['abyss_mid_a', 'abyss_mid_b'].includes(nm);
      const isClose = ['abyss_close_a', 'abyss_close_b'].includes(nm);
      return {
        sea: { glide_1x: 0.85, descend_half: 0.72, abyss_close_a: 0.52, abyss_mid_a: 0.70, abyss_close_b: 0.56, abyss_mid_b: 0.68, surface_half: 0.74, return_1x: 0.44 }[nm] ?? 0.68,
        drone: { glide_1x: 0.58, descend_half: 0.68, abyss_close_a: 0.68, abyss_mid_a: 0.80, abyss_close_b: 0.72, abyss_mid_b: 0.82, surface_half: 0.68, return_1x: 0.30 }[nm] ?? 0.68,
        tide: isMid ? 0.52 : isClose ? 0.24 : 0.38,
        light: { glide_1x: 0.35, descend_half: 0.42, abyss_close_a: 0.46, abyss_mid_a: 0.68, abyss_close_b: 0.92, abyss_mid_b: 1.24, surface_half: 0.88, return_1x: 0.46 }[nm] ?? 0.65,
        fdn: { decay: isClose || isMid ? 16.0 : 13.5, damp: nm === 'abyss_mid_b' ? 6400 : isMid ? 5000 : 3900 },
      };
    },
    parts(c) {
      const { note, play, inst, wake, sparkle } = makeHelpers(c, d2m);
      const hydroDrop = (t, deg, pan, amp = 0.036) => {
        const f = midicps(note(deg, 2));
        play('fx', t, 'drop', { freq: clamp(f * 0.75, 260, 740), amp, dec: 0.08, rise: 1.48, pan, rev: 0.66, dly: 0.26 });
      };
      return {
        bar(ts, b, s16) {
          const s = secOf(b), i = b - s.bar, nm = s.name, bar = s16 * 16;
          const isC = ['abyss_close_b', 'abyss_mid_b', 'surface_half', 'return_1x'].includes(nm);
          const padOct = isC ? 0 : 1;

          // Deep velvety ocean swells telegraphing every zoom-out (close -> mid) & landing
          if (i === 0 && ['glide_1x', 'abyss_mid_a', 'abyss_mid_b', 'return_1x'].includes(nm)) {
            play('fx', ts, 'wave', { amp: nm === 'return_1x' ? 0.19 : 0.24, dur: bar * 2.3, bright: nm === 'abyss_mid_b' ? 0.72 : 0.38, pan: nm === 'abyss_mid_a' ? -0.28 : 0.28, rev: 0.7 });
          }

          // Glide 1x: darkfield velvet opening as slow nocturnal pan begins
          if (nm === 'glide_1x') {
            const g = (i + 1) / s.bars;
            if (i === 0 || i === 2) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.09 + 0.04 * g, atk: bar * 0.8, sus: bar * 1.1, rel: bar * 1.4, bright: 0.15, rev: 0.5 });
              inst('pad', ts, 'breath', note(0, 1), 0.11 + 0.04 * g, bar * 2.2, { atk: bar * 0.75, pan: -0.4, bright: 0.32, glide: 0.03 });
              inst('pad', ts + s16 * 2, 'halo', note(4, 1), 0.10 + 0.05 * g, bar * 2.3, { atk: bar * 0.8, pan: 0.4, bright: 0.36, grit: 0.12 });
            }
            if (i >= 1) {
              inst('lead', ts + s16 * 6, 'chime', note(MEL_A[i % MEL_A.length], 2), 0.075 * g, bar * 1.4, { pan: i % 2 ? 0.48 : -0.48, mineral: 0.26, bright: 0.68 });
            }
          }

          // Descend 0.5x: smooth glide mid -> close zoom into suspended stillness
          if (nm === 'descend_half') {
            if (i === 0 || i === 2) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.11, atk: bar * 0.65, sus: bar * 1.0, rel: bar * 1.2, bright: 0.15, rev: 0.5 });
              inst('pad', ts, 'glass', note(0, 1), 0.11, bar * 2.1, { atk: bar * 0.7, pan: -0.44, bright: 0.44 });
              inst('pad', ts + s16 * 3, 'glass', note(4, 1), 0.10, bar * 2.1, { atk: bar * 0.7, pan: 0.44, bright: 0.44 });
            }
            if (i === 1 || i === 3) hydroDrop(ts + s16 * 10, MEL_A[i], i === 1 ? -0.52 : 0.52, 0.032);
          }

          // 0.25x CLOSE ZOOM A & B: hushed darkfield intimacy — glass fifths, hollow breath, sparse bioluminescent drops
          if (nm === 'abyss_close_a' || nm === 'abyss_close_b') {
            if (nm === 'abyss_close_b' && i === 0) {
              // Relative-major C Lydian bioluminescent glow right as camera glides close!
              sparkle(ts + s16 * 2, s16, 7, 0, 0.034);
            }
            if (i === 0 || i === 2 || i === 4) {
              const dur = i === 4 ? bar * 1.6 : bar * 2.15;
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.105, atk: bar * 0.7, sus: bar * 1.0, rel: bar * 1.3, bright: 0.15, rev: 0.52 });
              inst('pad', ts, 'glass', note(0, padOct + 1), 0.115, dur, { atk: bar * 0.65, pan: -0.45, bright: isC ? 0.68 : 0.48 });
              inst('pad', ts + s16 * 3, 'breath', note(4, padOct), 0.12, dur, { atk: bar * 0.7, pan: 0.42, bright: isC ? 0.42 : 0.30, glide: 0.04 });
            }
            if (i % 2 === 1) {
              hydroDrop(ts + s16 * 11, (isC ? MEL_C : MEL_A)[i], i % 4 === 1 ? 0.58 : -0.58, 0.030);
            }
            if (i === 2) {
              inst('lead', ts + s16 * 8, 'chime', note(isC ? 6 : 4, padOct + 2), 0.08, bar * 1.5, { pan: -0.48, mineral: isC ? 0.12 : 0.28, bright: 0.72 });
            }
          }

          // 0.25x MID ZOOM A & B: vast darkfield cathedral — wide stereo strings, glowing halo, sweeping wakes!
          if (nm === 'abyss_mid_a' || nm === 'abyss_mid_b') {
            const climax = nm === 'abyss_mid_b';
            if (i === 0 || i === 2 || i === 4) {
              const dur = i === 4 ? bar * 1.6 : bar * 2.15;
              const amp = climax ? 0.25 : 0.19;
              const br = climax ? 0.86 : 0.58;
              for (const [j, d] of [0, 2, 4].entries()) {
                inst('pad', ts, 'strings', note(d, padOct), amp * 0.80, dur, { atk: bar * 0.55, pan: [-0.58, 0, 0.58][j], bright: br });
              }
              inst('pad', ts + s16 * 2, 'halo', note(climax ? 6 : 4, padOct + 1), amp * 0.92, dur, { atk: bar * 0.6, pan: i % 4 === 0 ? -0.38 : 0.38, bright: br, grit: climax ? 0.08 : 0.18 });
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: climax ? 0.145 : 0.125, atk: bar * 0.5, sus: bar * 1.0, rel: bar * 1.1, bright: 0.2, rev: 0.45 });
              if (climax) {
                inst('pad', ts + s16 * 4, 'glass', note(9, 1), 0.125, dur * 0.9, { atk: bar * 0.5, pan: i % 4 === 0 ? 0.52 : -0.52, bright: 0.78 });
              }
            }
            if (i === 1) wake(ts + s16 * 6, climax ? 0.72 : -0.72, climax ? -0.72 : 0.72, 4, 0.105, 11);
            if (climax && (i === 0 || i === 3)) sparkle(ts + s16 * 2, s16, 7, 0, 0.034);
          }

          // Surface 0.5x: gentle waking ripples in C Lydian
          if (nm === 'surface_half' && i % 2 === 0) {
            for (const [j, d] of [0, 2, 4].entries()) {
              inst('pad', ts, 'strings', note(d, 0), 0.145, bar * 2.05, { atk: bar * 0.5, pan: [-0.52, 0, 0.52][j], bright: 0.62 });
            }
            inst('pad', ts + s16 * 2, 'halo', note(4, 1), 0.15, bar * 2.05, { atk: bar * 0.55, pan: i === 0 ? -0.36 : 0.36, bright: 0.62, grit: 0.07 });
            play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.11, atk: bar * 0.45, sus: bar * 0.9, rel: bar * 0.95, bright: 0.2, rev: 0.42 });
          }

          // Return 1x: serene nocturnal C Lydian exhale & dissolve back into game sea
          if (nm === 'return_1x') {
            const g = 1 - i / s.bars;
            if (i === 0) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.115, atk: bar * 0.55, sus: bar * 1.8, rel: bar * 2.4, bright: 0.18, rev: 0.5 });
              for (const [j, d] of [0, 2, 4].entries()) {
                inst('pad', ts, 'strings', note(d, 0), 0.115, bar * 2.8, { atk: bar * 0.5, rel: bar * 2.2, pan: [-0.5, 0, 0.5][j], bright: 0.5 });
              }
              for (const [j, d] of [0, 4, 6].entries()) {
                inst('pad', ts, 'halo', note(d, j === 2 ? 1 : 0), 0.155, bar * 4.2, { atk: bar * 0.6, rel: bar * 2.6, pan: [-0.45, 0.45, 0][j], bright: 0.48, grit: 0.06 });
              }
            }
            if (i < 4) {
              inst('keys', ts + s16 * 2, 'piano', note([6, 4, 2, 0][i], 1), 0.185 * g, bar * 1.45, { pan: i % 2 ? 0.18 : -0.18 });
              if (i < 3) inst('lead', ts + s16 * 8, 'bell', note([4, 2, 0][i], 2), 0.115 * g, bar * 1.45, { pan: 0.32 });
              if (i % 2 === 1) inst('lead', ts + s16 * 10, 'chime', note(4, 2), 0.082 * g, bar * 1.6, { pan: -0.35, mineral: 0.18 });
            }
          }
        },
        step(ts, n, s16) {
          const b = Math.floor(n / 16), k = n % 16, s = secOf(b), i = b - s.bar, nm = s.name;
          const isC = ['abyss_close_b', 'abyss_mid_b', 'surface_half', 'return_1x'].includes(nm);
          const mel = isC ? MEL_C : MEL_A;
          const keyOct = isC ? 0 : 1;
          const leadOct = isC ? 1 : 2;

          // Gentle darkfield piano broken chords during 1x/0.5x and mid-zoom vistas
          if (['glide_1x', 'descend_half', 'abyss_mid_a', 'abyss_mid_b', 'surface_half'].includes(nm) && k % 4 === 0) {
            if (nm === 'glide_1x' && i < 2) return;
            if (nm === 'descend_half' && i >= 2 && k === 12) return;
            const d = [0, 4, 2, 4, 5, 4, 2, 0][Math.floor(n / 4) % 8];
            const amp = { glide_1x: 0.125, descend_half: 0.135, abyss_mid_a: 0.155, abyss_mid_b: 0.18, surface_half: 0.155 }[nm];
            inst('keys', ts, 'piano', note(d, k === 0 ? keyOct - 1 : keyOct), amp, s16 * 8.5, { pan: -0.26 + 0.52 * (k / 12), felt: 0.70 });
          }

          // Close-zoom darkfield microscopy: hushed felt piano droplets & crystalline chimes (spacious & hypnotic!)
          if (['abyss_close_a', 'abyss_close_b'].includes(nm)) {
            if (k === 0 || k === 6 || k === 12) {
              if (nm === 'abyss_close_a' && k === 12 && i % 2 === 1) return;
              const idx = k === 0 ? 0 : k === 6 ? 1 : 2;
              const d = mel[(i * 2 + idx) % mel.length];
              if (k === 0) inst('keys', ts, 'piano', note(0, keyOct - 1), 0.145, s16 * 12, { pan: -0.24, felt: 0.74 });
              inst('lead', ts, 'piano', note(d, leadOct), 0.19, s16 * 10, { pan: k === 6 ? 0.18 : -0.12, felt: 0.72 });
              if (nm === 'abyss_close_b' && (k === 0 || k === 6)) {
                inst('lead', ts + s16 * 2, 'bell', note(d, leadOct), 0.12, s16 * 10, { pan: 0.32, bright: 0.58 });
              }
              if (k === 6) {
                inst('lead', ts + s16 * 2, 'chime', note(d, leadOct + 1), 0.072, s16 * 11, { pan: -0.44, mineral: isC ? 0.10 : 0.24, bright: 0.74 });
              }
            }
          }

          // Mid-zoom pelagic panorama melody & glass canon
          if (['abyss_mid_a', 'abyss_mid_b', 'surface_half'].includes(nm) && (k === 0 || k === 6 || k === 12)) {
            if (nm === 'surface_half' && k === 12) return;
            const si = k === 0 ? 0 : k === 6 ? 1 : 2;
            const d = mel[(i * 2 + si) % mel.length];
            const oct = nm === 'abyss_mid_b' ? 2 : leadOct;
            const amp = nm === 'abyss_mid_b' ? 0.20 : 0.17;
            inst('lead', ts, 'piano', note(d, oct), amp, s16 * 8.5, { pan: -0.18 });
            if (nm === 'abyss_mid_b' || k === 0) {
              inst('lead', ts, 'bell', note(d, oct), amp * (nm === 'abyss_mid_b' ? 0.76 : 0.56), s16 * 9.5, { pan: 0.26 });
            }
            if (k === 0) {
              inst('canon', ts + s16 * 4, 'glass', note(d + 4, oct - 1), 0.11, s16 * 9.5, { pan: 0.48, rev: 0.68 });
            }
            if (nm === 'abyss_mid_b' && k === 0) {
              inst('lead', ts, 'chime', note(d, 2), 0.088, s16 * 11, { pan: -0.46, mineral: 0.08 });
            }
          }

          // Soft awakening pluck/tine ripples during surface_half (0.5x)
          if (nm === 'surface_half' && k % 2 === 0 && (k % 4 === 2 || k === 0)) {
            const d = [0, 4, 6, 7, 4, 2][Math.floor(n / 2) % 6];
            inst('arp', ts, k % 4 === 0 ? 'tine' : 'pluck', note(d, 1), 0.068, s16 * 4, { pan: Math.sin(n * 0.46) * 0.58 });
          }
        },
      };
    },
  };
}
