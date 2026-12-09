// Interlude 9 (Timelapse Variant A): "Epoch Gyre (Solar Timelapse)" — ~3:12, D Mixolydian -> E Lydian, 62->142->58 BPM.
// Composed for full-world overview timelapse runs: clear annotations, rise to full-world zoom (cam.zoom = 1.0),
// ramp speed 1x -> 2x -> 4x -> 8x -> 16x -> 32x (extended sunlit apex), then ramp back down 16x -> 8x -> 4x -> 2x -> 1x.
// Carbon Based Lifeforms / Snow Palms / Helios: expansive solar tides accelerating into shimmering deep-time wonder.
import { midicps, clamp, lerp, makeSections, makeHelpers } from '../track/helpers.mjs';

export function makeSong(d2m) {
  const { sections, bars, secOf } = makeSections([
    ['ascent', 6, 62, 66],      // ~22.5s (1x): clear annotations, rise smoothly to full-world zoom (1.0) & settle
    ['x2_up', 4, 72, 76],       // ~13.0s (2x): first gear shift — currents stir, quarter-note piano & strings enter
    ['x4_up', 6, 86, 90],       // ~16.4s (4x): hydrophone pulse & 3-against-4 tine/pluck ripples lock in
    ['x8_up', 6, 102, 108],     // ~13.8s (8x): driving heartbeat, cilia brush, soaring melody & sweeping wakes
    ['x16_up', 8, 120, 126],    // ~15.7s (16x): accelerating 8th-note cascades & 2-bar oceanic riser into apex
    ['x32_apex', 16, 138, 142], // ~27.4s (32x): KEY LIFT D Mixolydian -> E Lydian! Radiant deep-time climax!
    ['x16_dn', 6, 126, 118],    // ~11.8s (16x): first deceleration — brush & 4-on-floor relax, bells glide
    ['x8_dn', 6, 106, 100],     // ~14.0s (8x): bass softens into warm sub swell, nostalgic strings & piano
    ['x4_dn', 4, 88, 84],       // ~11.2s (4x): kick exits — pure weightless piano, pluck & sweeping wake
    ['x2_dn', 4, 74, 70],       // ~13.3s (2x): wide reflective bells & glass floating over slowing currents
    ['settle', 6, 64, 58],      // ~23.6s (1x): descend back into world, restore annotations & dissolve into sea
  ]);

  const PROG_MIX = [0, 6, 3, 4]; // D Mixolydian: I - bVII - IV - V (expansive sunlit momentum)
  const PROG_LYD = [0, 4, 2, 5]; // E Lydian: I - V - iii - vi (radiant elevated apex)
  const PROG_APEX2 = [0, 3, 4, 5]; // E Lydian #11 lift for second half of 32x apex
  const MEL_UP = [0, 2, 4, 5, 4, 2, 6, 4];
  const MEL_APEX = [0, 4, 6, 7, 9, 7, 6, 4];

  const choreography = [
    { bar: 0, endBar: 4, speed: 1, zoom: 'rise -> 1.0 (full-world overview)', camera: 'smooth zoom-out to world center', annotations: 'clear at bar 0', cue: 'Fade-in ocean swell, rising halo chord' },
    { bar: 4, endBar: 6, speed: 1, zoom: 'hold 1.0 (full-world overview)', camera: 'hold panoramic stillness', annotations: 'hidden', cue: 'Solo piano & glass establish the gyre motif' },
    { bar: 6, endBar: 10, speed: 2, zoom: 'hold 1.0', camera: 'static full-world overview', annotations: 'hidden', cue: 'Gear shift 2x: wake sweep, strings & quarter-note piano' },
    { bar: 10, endBar: 16, speed: 4, zoom: 'hold 1.0', camera: 'static full-world overview', annotations: 'hidden', cue: 'Gear shift 4x: heartbeat kick, psub & 3-against-4 ripples' },
    { bar: 16, endBar: 22, speed: 8, zoom: 'hold 1.0', camera: 'static full-world overview', annotations: 'hidden', cue: 'Gear shift 8x: driving pulse, cilia brush & singing melody' },
    { bar: 22, endBar: 30, speed: 16, zoom: 'hold 1.0', camera: 'static full-world overview', annotations: 'hidden', cue: 'Gear shift 16x: fast arp cascades & 2-bar riser (bars 28–30)' },
    { bar: 30, endBar: 46, speed: 32, zoom: 'hold 1.0', camera: 'static full-world overview (climax)', annotations: 'hidden', cue: '32x APEX! Key lift D->E Lydian, aboom + sparkle; bar 38 opens choir crown' },
    { bar: 46, endBar: 52, speed: 16, zoom: 'hold 1.0', camera: 'static full-world overview', annotations: 'hidden', cue: 'Downshift 16x: cilia brush & 4-on-floor lift away' },
    { bar: 52, endBar: 58, speed: 8, zoom: 'hold 1.0', camera: 'static full-world overview', annotations: 'hidden', cue: 'Downshift 8x: psub softens into warm sub swell & glowing strings' },
    { bar: 58, endBar: 62, speed: 4, zoom: 'hold 1.0', camera: 'static full-world overview', annotations: 'hidden', cue: 'Downshift 4x: percussion exits, weightless piano & pluck ripples' },
    { bar: 62, endBar: 66, speed: 2, zoom: 'hold 1.0', camera: 'static full-world overview', annotations: 'hidden', cue: 'Downshift 2x: spacious bells & glass echoing over slowing tides' },
    { bar: 66, endBar: 70, speed: 1, zoom: 'descend 1.0 -> normal mid zoom', camera: 'smooth zoom-in back to world', annotations: 'hidden', cue: 'Landing 1x: warm ocean wave exhale & sustained E Lydian halo' },
    { bar: 70, endBar: 72, speed: 1, zoom: 'normal viewing zoom', camera: 'resume auto-camera / gentle drift', annotations: 'restore at bar 70', cue: 'Final piano & chime notes dissolve into 8s fade-out to game audio' },
  ];

  return {
    name: 'epoch_gyre',
    title: 'Epoch Gyre (Solar Timelapse)',
    variant: 'timelapse_ramp',
    cue: 'Full-world overview timelapse (1x -> 32x -> 1x) over sunlit, thriving blooms & migrations',
    seed: 901,
    bars, sections, choreography, lead: 0.5, tail: 8.5,
    bpm(bb) {
      const s = secOf(Math.floor(bb)), x = clamp((bb - s.bar) / s.bars, 0, 1);
      return lerp(s.b0, s.b1, x * x * (3 - 2 * x));
    },
    length() { let t = 0; for (let n = 0; n < bars * 16; n++) t += 15 / this.bpm(n / 16); return t; },
    harmony(b) {
      const s = secOf(b), i = b - s.bar, nm = s.name;
      if (['x32_apex', 'x16_dn', 'x8_dn', 'x4_dn', 'x2_dn', 'settle'].includes(nm)) {
        if (nm === 'settle') return { root: 52, mode: 'lydian', chord: 0 }; // E Lydian (52)
        if (nm === 'x32_apex' && i >= 8) return { root: 52, mode: 'lydian', chord: PROG_APEX2[Math.floor((i - 8) / 2) % 4] };
        return { root: 52, mode: 'lydian', chord: PROG_LYD[Math.floor(i / 2) % 4] };
      }
      if (nm === 'ascent') return { root: 50, mode: 'mixolydian', chord: i < 4 ? 0 : 4 }; // D Mixolydian (50)
      return { root: 50, mode: 'mixolydian', chord: PROG_MIX[Math.floor(i / 2) % 4] };
    },
    bed(b) {
      const nm = secOf(b).name;
      const apex = nm === 'x32_apex';
      return {
        sea: { ascent: 0.85, x2_up: 0.78, x4_up: 0.72, x8_up: 0.65, x16_up: 0.58, x32_apex: 0.55, x16_dn: 0.62, x8_dn: 0.7, x4_dn: 0.75, x2_dn: 0.8, settle: 0.45 }[nm] ?? 0.7,
        drone: { ascent: 0.55, x2_up: 0.68, x4_up: 0.72, x8_up: 0.76, x16_up: 0.8, x32_apex: 0.85, x16_dn: 0.78, x8_dn: 0.72, x4_dn: 0.65, x2_dn: 0.58, settle: 0.3 }[nm] ?? 0.65,
        tide: apex ? 0.88 : nm === 'x16_up' || nm === 'x16_dn' ? 0.75 : nm === 'x8_up' || nm === 'x8_dn' ? 0.62 : 0.42,
        light: { ascent: 0.5, x2_up: 0.68, x4_up: 0.82, x8_up: 0.96, x16_up: 1.12, x32_apex: 1.35, x16_dn: 1.15, x8_dn: 0.98, x4_dn: 0.85, x2_dn: 0.72, settle: 0.45 }[nm] ?? 0.8,
        fdn: { decay: apex || nm === 'x16_up' ? 9.5 : 13.0, damp: apex ? 6800 : nm === 'x16_up' || nm === 'x16_dn' ? 5800 : 4800 },
      };
    },
    parts(c) {
      const { note, play, inst, wake, sparkle } = makeHelpers(c, d2m);
      return {
        bar(ts, b, s16) {
          const s = secOf(b), i = b - s.bar, nm = s.name, bar = s16 * 16;

          // Unmistakable section-boundary ocean swells & impacts
          if (i === 0 && ['ascent', 'x2_up', 'x4_dn', 'settle'].includes(nm)) {
            play('fx', ts, 'wave', { amp: nm === 'settle' ? 0.22 : 0.24, dur: bar * 2.4, bright: nm === 'x4_dn' ? 0.65 : 0.46, pan: i % 2 ? -0.25 : 0.25, rev: 0.6 });
          }
          if (i === 0 && ['x4_up', 'x8_up', 'x16_up'].includes(nm)) {
            play('fx', ts, 'aboom', { amp: nm === 'x16_up' ? 0.30 : 0.24, freq: midicps(note(0, -1)), dec: 2.2, rev: 0.38 });
            sparkle(ts, s16, nm === 'x16_up' ? 6 : 4, 0, 0.028);
          }
          if (nm === 'x32_apex' && i === 0) {
            play('fx', ts, 'aboom', { amp: 0.38, freq: midicps(note(0, -1)), dec: 3.4, rev: 0.42 });
            sparkle(ts, s16, 8, 0, 0.038);
          }
          if (nm === 'x32_apex' && i === 8) {
            play('fx', ts, 'wave', { amp: 0.24, dur: bar * 2.6, bright: 0.82, pan: 0, rev: 0.6 });
            sparkle(ts, s16, 8, 2, 0.036);
          }
          if (nm === 'x16_up' && i === s.bars - 2) {
            play('fx', ts, 'oriser', { dur: bar * 2, amp: 0.075, rev: 0.65, top: 14 });
          }

          // Ascent (1x): camera rises smoothly to full-world altitude
          if (nm === 'ascent') {
            const g = (i + 1) / s.bars;
            if (i === 0 || i === 3) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.09 + 0.05 * g, atk: bar * 0.8, sus: bar * 1.4, rel: bar * 1.4, bright: 0.2, rev: 0.45 });
              for (const [j, d] of [0, 4, 6].entries()) {
                inst('pad', ts + 0.2 * j, 'halo', note(d, j === 2 ? 1 : 0), 0.10 + 0.06 * g, bar * 2.8, { atk: bar * 0.9, pan: [-0.45, 0.45, 0][j], bright: 0.35 + 0.22 * g, grit: 0.07 });
              }
            }
            if (i >= 2) {
              inst('keys', ts + s16 * 2, 'piano', note([0, 2, 4, 6][i - 2], 1), 0.16 + 0.05 * g, bar * 1.15, { pan: i % 2 ? 0.22 : -0.22 });
              inst('lead', ts + s16 * 10, 'chime', note([4, 6, 7, 6][i - 2], 2), 0.075 * g, bar * 1.2, { pan: i % 2 ? -0.45 : 0.45, mineral: 0.06 });
            }
            if (i === 4) {
              inst('canon', ts + s16 * 6, 'glass', note(4, 1), 0.11, bar * 1.8, { atk: 0.4, pan: 0.42, bright: 0.62 });
            }
          }

          // Harmonic strings + halo beds across all speed stages
          if (!['ascent', 'settle'].includes(nm) && i % 2 === 0) {
            const amp = { x2_up: 0.14, x4_up: 0.17, x8_up: 0.20, x16_up: 0.23, x32_apex: 0.27, x16_dn: 0.22, x8_dn: 0.19, x4_dn: 0.16, x2_dn: 0.14 }[nm];
            const br = { x2_up: 0.48, x4_up: 0.58, x8_up: 0.68, x16_up: 0.78, x32_apex: 0.92, x16_dn: 0.80, x8_dn: 0.70, x4_dn: 0.60, x2_dn: 0.52 }[nm];
            const grit = nm === 'x16_up' ? 0.28 : nm === 'x32_apex' ? 0.14 : 0.09;
            for (const [j, d] of [0, 2, 4].entries()) {
              inst('pad', ts, 'strings', note(d, 0), amp * 0.78, bar * 2.05, { atk: bar * 0.45, pan: [-0.55, 0, 0.55][j], bright: br });
            }
            inst('pad', ts + s16 * 2, 'halo', note(nm === 'x32_apex' ? 6 : 4, 1), amp * 0.9, bar * 2.05, { atk: bar * 0.5, pan: i % 4 === 0 ? -0.38 : 0.38, bright: br, grit });
            if (nm === 'x32_apex' || nm === 'x16_dn') {
              inst('pad', ts + s16 * 4, 'glass', note(nm === 'x32_apex' && i >= 8 ? 11 : 9, 1), nm === 'x32_apex' ? 0.125 : 0.095, bar * 1.85, { atk: bar * 0.4, pan: i % 4 === 0 ? 0.5 : -0.5, bright: 0.78 });
            }
            // Sub swell on slower stages (faster stages use rhythmic psub)
            if (['x2_up', 'x8_dn', 'x4_dn', 'x2_dn'].includes(nm)) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.12, atk: bar * 0.45, sus: bar * 0.9, rel: bar * 0.9, bright: 0.22, rev: 0.36 });
            }
          }

          // Organic Tidemote water wakes echoing macro-currents
          if (nm === 'x2_up' && i === 0) wake(ts + s16 * 4, -0.7, 0.7, 4, 0.105, 11.5);
          if (nm === 'x8_up' && i % 3 === 1) wake(ts + s16 * 8, 0.72, -0.72, 6, 0.11, 14);
          if (nm === 'x32_apex' && (i === 4 || i === 12)) wake(ts + s16 * 6, -0.75, 0.75, 6, 0.115, 16);
          if (nm === 'x4_dn' && i === 1) wake(ts + s16 * 6, 0.68, -0.68, 4, 0.10, 11);

          // Settle (1x): camera descends smoothly back into the world & fades seamlessly to game sea
          if (nm === 'settle') {
            const g = 1 - i / s.bars;
            if (i === 0) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.11, atk: bar * 0.6, sus: bar * 2.0, rel: bar * 2.6, bright: 0.2, rev: 0.48 });
              for (const [j, d] of [0, 4, 6].entries()) {
                inst('pad', ts, 'halo', note(d, j === 2 ? 1 : 0), 0.14, bar * 4.5, { atk: bar * 0.6, rel: bar * 2.6, pan: [-0.45, 0.45, 0][j], bright: 0.46, grit: 0.06 });
              }
            }
            if (i < 4) {
              inst('keys', ts + s16 * 2, 'piano', note([6, 4, 2, 0][i], 1), 0.18 * g, bar * 1.4, { pan: i % 2 ? 0.2 : -0.2 });
              if (i % 2 === 1) inst('lead', ts + s16 * 10, 'chime', note(4, 2), 0.08 * g, bar * 1.5, { pan: 0, mineral: 0.05 });
            }
          }
        },
        step(ts, n, s16) {
          const b = Math.floor(n / 16), k = n % 16, s = secOf(b), i = b - s.bar, nm = s.name;

          // Held energetic sub-bass during active mid-to-fast speed stages
          if (['x4_up', 'x8_up', 'x16_up', 'x32_apex', 'x16_dn'].includes(nm) && i % 2 === 0 && k === 0) {
            const cut = nm === 'x32_apex' ? 460 : nm === 'x16_up' ? 280 + 220 * (i / s.bars) : nm === 'x16_dn' ? 360 : 250;
            const amp = nm === 'x32_apex' ? 0.22 : nm === 'x4_up' ? 0.15 : 0.19;
            play('bass', ts, 'psub', { note: note(0, -1), amp, len: s16 * 28, atk: 0.14, rel: 0.55, cut });
          }

          // Escalating organic hydrophone heartbeat matching each speed gear
          if (['x4_up', 'x8_up', 'x16_up', 'x32_apex', 'x16_dn', 'x8_dn'].includes(nm)) {
            const pulse = nm === 'x32_apex' || (nm === 'x16_up' && i >= 4) ? k % 4 === 0
              : nm === 'x16_up' || nm === 'x16_dn' || nm === 'x8_up' ? (k === 0 || k === 6 || (i % 2 === 0 && k === 12))
              : nm === 'x4_up' ? (k === 0 || k === 10)
              : (k === 0 || (i % 2 === 0 && k === 10)); // x8_dn softening
            if (pulse) {
              const amp = { x4_up: 0.19, x8_up: 0.25, x16_up: 0.29, x32_apex: 0.32, x16_dn: 0.24, x8_dn: 0.17 }[nm];
              const dec = nm === 'x32_apex' ? 0.34 : nm === 'x16_up' ? 0.4 : 0.5;
              play('kick', ts, 'hkick', { amp, freq: 44, dec, cut: 175, rev: 0.12 });
            }
          }

          // Silky cilia shaker brush on high-speed stages (8x -> 32x -> 16x)
          if (['x8_up', 'x16_up', 'x32_apex', 'x16_dn'].includes(nm) && k % 4 === 2) {
            const amp = nm === 'x32_apex' ? 0.048 : nm === 'x16_up' ? 0.042 : 0.032;
            play('hat', ts, 'sbrush', { amp, dec: k === 14 ? 0.10 : 0.042, freq: nm === 'x32_apex' ? 5000 : 4200, pan: k === 6 ? -0.25 : 0.28, rev: 0.18 });
          }

          // Felt-piano momentum chords: quarter-note on slower stages, eighth-note shimmer on fast stages
          if (['x2_up', 'x4_up', 'x8_up', 'x16_up', 'x32_apex', 'x16_dn', 'x8_dn', 'x4_dn', 'x2_dn'].includes(nm)) {
            if (k % 4 === 0) {
              const pat = [0, 4, 2, 6, 4, 2, 0, 4];
              const d = pat[Math.floor(n / 4) % pat.length];
              const amp = { x2_up: 0.14, x4_up: 0.16, x8_up: 0.17, x16_up: 0.18, x32_apex: 0.19, x16_dn: 0.17, x8_dn: 0.16, x4_dn: 0.15, x2_dn: 0.13 }[nm];
              inst('keys', ts, 'piano', note(d, k === 0 ? -1 : 0), amp, s16 * 5.5, { pan: -0.26 + 0.52 * (k / 12) });
            }
          }

          // Snow Palms 3-against-4 crystalline tine/pluck polyrhythm (4x -> 32x -> 8x)
          if (['x4_up', 'x8_up', 'x16_up', 'x32_apex', 'x16_dn', 'x8_dn'].includes(nm) && n % 3 === 0) {
            const d = [0, 4, 6, 7, 2][(n / 3) % 5];
            const isFast = nm === 'x32_apex' || nm === 'x16_up';
            inst('perc', ts, nm === 'x32_apex' ? 'bell' : 'tine', note(d, isFast ? 2 : 1), isFast ? 0.08 : 0.068, s16 * 2.4, { pan: Math.sin(n * 0.42) * 0.62 });
          }

          // Accelerating crystalline arp cascades (8x -> 32x -> 4x)
          if (['x8_up', 'x16_up', 'x32_apex', 'x16_dn', 'x8_dn', 'x4_dn'].includes(nm) && k % 2 === 0) {
            if (nm === 'x4_dn' && k % 4 !== 2) return;
            const arp = ['x32_apex', 'x16_dn', 'x8_dn', 'x4_dn'].includes(nm) ? [0, 4, 6, 7, 9, 4, 2] : [0, 2, 4, 6, 7, 4, 2];
            const d = arp[Math.floor(n / 2) % arp.length];
            const fast = nm === 'x32_apex' || nm === 'x16_up';
            inst('arp', ts, k % 4 === 0 ? 'bell' : 'pluck', note(d, fast ? 2 : 1), (fast ? 0.092 : 0.075) * (k % 8 === 0 ? 1.2 : 0.82), s16 * (fast ? 2.1 : 3.2), { pan: Math.sin(n * 0.56) * 0.62 });
          }

          // Soaring anthem melody across the arc
          if (['x8_up', 'x16_up', 'x32_apex', 'x16_dn', 'x8_dn', 'x4_dn', 'x2_dn'].includes(nm)) {
            const hits = nm === 'x32_apex' ? [0, 6, 10, 14] : ['x4_dn', 'x2_dn'].includes(nm) ? [0, 8] : [0, 6, 12];
            const si = hits.indexOf(k);
            if (si < 0) return;
            if (nm === 'x2_dn' && i % 2 === 1 && k === 8) return;
            const isLyd = !['x8_up', 'x16_up'].includes(nm);
            const mel = isLyd ? MEL_APEX : MEL_UP;
            const d = mel[(i * 2 + si) % mel.length];
            const oct = nm === 'x32_apex' || nm === 'x16_dn' ? 2 : 1;
            const amp = nm === 'x32_apex' ? 0.21 : ['x16_up', 'x16_dn', 'x8_up'].includes(nm) ? 0.18 : 0.16;
            inst('lead', ts, 'piano', note(d, oct), amp, s16 * 5.5, { pan: -0.18 });
            inst('lead', ts, 'bell', note(d, oct), amp * (nm === 'x32_apex' ? 0.78 : 0.62), s16 * 6.5, { pan: 0.24 });
            if (si === 0 && nm !== 'x2_dn') {
              inst('canon', ts + s16 * 4, 'glass', note(d + 4, oct - 1), 0.11, s16 * 6.5, { pan: 0.48, rev: 0.62 });
            }
            if (nm === 'x32_apex' && i >= 8 && si === 0) {
              inst('lead', ts, 'chime', note(d, 2), 0.095, s16 * 9, { pan: -0.45, mineral: 0.05 });
            }
          }
        },
      };
    },
  };
}
