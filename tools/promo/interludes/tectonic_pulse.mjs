// Interlude 10 (Timelapse Variant B): "Tectonic Pulse (Deep-Time Currents)" — ~3:22, C Dorian -> Eb Lydian, 60->138->56 BPM.
// Composed for full-world overview timelapse runs: clear annotations, rise to full-world zoom (cam.zoom = 1.0),
// ramp speed 1x -> 2x -> 4x -> 8x -> 16x -> 32x (two-act deep-time climax: dark Dorian storm breaking into Eb Lydian!),
// then ramp back down 16x -> 8x -> 4x -> 2x -> 1x.
// Deepchord / loscil / Biosphere / Tim Hecker: geological depth, mineral chimes, wooden polyrhythms & sunlit breakthrough.
import { midicps, clamp, lerp, makeSections, makeHelpers } from '../track/helpers.mjs';

export function makeSong(d2m) {
  const { sections, bars, secOf } = makeSections([
    ['basin', 6, 60, 62],        // ~23.6s (1x): clear annotations, rise smoothly to full-world zoom (1.0)
    ['x2_up', 4, 70, 74],        // ~13.3s (2x): deep currents stir — warm vibe, sub pulse & mineral chimes
    ['x4_up', 6, 84, 88],        // ~16.7s (4x): Deepchord underwater heartbeat & wooden marimba polyrhythm
    ['x8_up', 6, 100, 106],      // ~14.0s (8x): tectonic momentum — psub bassline, cplx sparks & frayed halo
    ['x16_up', 8, 118, 124],     // ~15.9s (16x): surging darkfield drive, rising filter & 2-bar oceanic riser
    ['x32_storm', 8, 134, 136],  // ~14.2s (32x Act I): intense C Dorian deep-time tempest — epochs roar past
    ['x32_break', 10, 136, 138], // ~17.5s (32x Act II): MODULATION C Dorian -> Eb Lydian! Sky opens at 32x!
    ['x16_dn', 6, 122, 116],     // ~12.1s (16x): golden afterglow decelerates, cilia brush & 4-on-floor relax
    ['x8_dn', 6, 104, 98],       // ~14.3s (8x): warm sub swell, glowing strings & mineral vibe echoes
    ['x4_dn', 4, 86, 82],        // ~11.4s (4x): heartbeat fades — pure felt piano, wood & sweeping wakes
    ['x2_dn', 4, 72, 68],        // ~13.7s (2x): slow cathedral bells & lithic chimes drifting over calm water
    ['settle', 6, 60, 56],       // ~24.8s (1x): descend back into world, restore annotations & dissolve into sea
  ]);

  const PROG_C = [0, 6, 3, 4];  // C Dorian: i - bVII - IV - v (hypnotic deep-time pull)
  const PROG_EB = [0, 4, 2, 5]; // Eb Lydian: radiant sunlit breakthrough!
  const MEL_C = [0, 2, 4, 3, 2, 6, 4, 2];
  const MEL_EB = [0, 4, 6, 7, 6, 4, 2, 0];

  const choreography = [
    { bar: 0, endBar: 4, speed: 1, zoom: 'rise -> 1.0 (full-world overview)', camera: 'smooth zoom-out to world center', annotations: 'clear at bar 0', cue: 'Deep abyssal swell, mineral chimes & framboid texture' },
    { bar: 4, endBar: 6, speed: 1, zoom: 'hold 1.0 (full-world overview)', camera: 'hold panoramic stillness', annotations: 'hidden', cue: 'Felt piano & hollow breath frame the full world at 1x' },
    { bar: 6, endBar: 10, speed: 2, zoom: 'hold 1.0', camera: 'static full-world overview', annotations: 'hidden', cue: 'Gear shift 2x: warm vibe chords & subtle ocean pulse' },
    { bar: 10, endBar: 16, speed: 4, zoom: 'hold 1.0', camera: 'static full-world overview', annotations: 'hidden', cue: 'Gear shift 4x: Deepchord heartbeat kick & wood marimba 3-against-4' },
    { bar: 16, endBar: 22, speed: 8, zoom: 'hold 1.0', camera: 'static full-world overview', annotations: 'hidden', cue: 'Gear shift 8x: psub bassline, cplx sparks & rising halo grit' },
    { bar: 22, endBar: 30, speed: 16, zoom: 'hold 1.0', camera: 'static full-world overview', annotations: 'hidden', cue: 'Gear shift 16x: urgent tectonic drive & 2-bar riser (bars 28–30)' },
    { bar: 30, endBar: 38, speed: 32, zoom: 'hold 1.0', camera: 'static full-world overview (climax Act I)', annotations: 'hidden', cue: '32x ACT I (Storm): intense C Dorian deep-time tempest, frayed halo' },
    { bar: 38, endBar: 48, speed: 32, zoom: 'hold 1.0', camera: 'static full-world overview (climax Act II)', annotations: 'hidden', cue: '32x ACT II (Breakthrough): Eb Lydian modulation! aboom + sparkle sky-opening' },
    { bar: 48, endBar: 54, speed: 16, zoom: 'hold 1.0', camera: 'static full-world overview', annotations: 'hidden', cue: 'Downshift 16x: radiant Eb Lydian coasting, brush & 4-on-floor relax' },
    { bar: 54, endBar: 60, speed: 8, zoom: 'hold 1.0', camera: 'static full-world overview', annotations: 'hidden', cue: 'Downshift 8x: warm sub swell, glowing strings & swaying vibe' },
    { bar: 60, endBar: 64, speed: 4, zoom: 'hold 1.0', camera: 'static full-world overview', annotations: 'hidden', cue: 'Downshift 4x: heartbeat fades out — flowing piano & wood ripples' },
    { bar: 64, endBar: 68, speed: 2, zoom: 'hold 1.0', camera: 'static full-world overview', annotations: 'hidden', cue: 'Downshift 2x: resonant mineral chimes & glass drifting over calm currents' },
    { bar: 68, endBar: 72, speed: 1, zoom: 'descend 1.0 -> normal mid zoom', camera: 'smooth zoom-in back to world', annotations: 'hidden', cue: 'Landing 1x: warm ocean wave exhale & sustained Eb Lydian halo' },
    { bar: 72, endBar: 74, speed: 1, zoom: 'normal viewing zoom', camera: 'resume auto-camera / gentle drift', annotations: 'restore at bar 72', cue: 'Final piano & mineral chime notes dissolve into 8s fade-out to game audio' },
  ];

  return {
    name: 'tectonic_pulse',
    title: 'Tectonic Pulse (Deep-Time Currents)',
    variant: 'timelapse_ramp',
    cue: 'Full-world overview timelapse (1x -> 32x -> 1x) over darkfield reefs, dramatic shifts & epochs',
    seed: 902,
    bars, sections, choreography, lead: 0.5, tail: 8.5,
    bpm(bb) {
      const s = secOf(Math.floor(bb)), x = clamp((bb - s.bar) / s.bars, 0, 1);
      return lerp(s.b0, s.b1, x * x * (3 - 2 * x));
    },
    length() { let t = 0; for (let n = 0; n < bars * 16; n++) t += 15 / this.bpm(n / 16); return t; },
    harmony(b) {
      const s = secOf(b), i = b - s.bar, nm = s.name;
      if (['x32_break', 'x16_dn', 'x8_dn', 'x4_dn', 'x2_dn', 'settle'].includes(nm)) {
        return { root: 51, mode: 'lydian', chord: nm === 'settle' ? 0 : PROG_EB[Math.floor(i / 2) % 4] }; // Eb Lydian (51)
      }
      if (nm === 'basin') return { root: 48, mode: 'dorian', chord: 0 }; // C Dorian (48)
      return { root: 48, mode: 'dorian', chord: PROG_C[Math.floor(i / 2) % 4] };
    },
    bed(b) {
      const nm = secOf(b).name;
      const bright = ['x32_break', 'x16_dn', 'x8_dn', 'x4_dn', 'x2_dn'].includes(nm);
      return {
        sea: { basin: 0.85, x2_up: 0.78, x4_up: 0.72, x8_up: 0.65, x16_up: 0.6, x32_storm: 0.58, x32_break: 0.55, x16_dn: 0.65, x8_dn: 0.72, x4_dn: 0.78, x2_dn: 0.8, settle: 0.45 }[nm] ?? 0.7,
        drone: { basin: 0.62, x2_up: 0.7, x4_up: 0.74, x8_up: 0.78, x16_up: 0.82, x32_storm: 0.85, x32_break: 0.84, x16_dn: 0.76, x8_dn: 0.72, x4_dn: 0.66, x2_dn: 0.58, settle: 0.32 }[nm] ?? 0.68,
        tide: ['x32_storm', 'x32_break'].includes(nm) ? 0.90 : ['x16_up', 'x16_dn'].includes(nm) ? 0.76 : 0.48,
        light: { basin: 0.35, x2_up: 0.48, x4_up: 0.58, x8_up: 0.68, x16_up: 0.78, x32_storm: 0.86, x32_break: 1.32, x16_dn: 1.12, x8_dn: 0.92, x4_dn: 0.78, x2_dn: 0.65, settle: 0.45 }[nm] ?? 0.65,
        fdn: { decay: ['x32_storm', 'x32_break', 'x16_up'].includes(nm) ? 10.0 : 13.5, damp: nm === 'x32_break' ? 6600 : bright ? 5400 : 4100 },
      };
    },
    parts(c) {
      const { note, play, inst, wake, sparkle } = makeHelpers(c, d2m);
      return {
        bar(ts, b, s16) {
          const s = secOf(b), i = b - s.bar, nm = s.name, bar = s16 * 16;

          // Boundary swells, booms & mineral accents
          if (i === 0 && ['basin', 'x2_up', 'x4_dn', 'settle'].includes(nm)) {
            play('fx', ts, 'wave', { amp: nm === 'settle' ? 0.21 : 0.25, dur: bar * 2.5, bright: nm === 'x4_dn' ? 0.62 : 0.38, pan: i % 2 ? -0.3 : 0.3, rev: 0.6 });
          }
          if (i === 0 && ['x4_up', 'x8_up', 'x16_up', 'x32_storm'].includes(nm)) {
            play('fx', ts, 'aboom', { amp: nm === 'x32_storm' ? 0.36 : 0.25, freq: midicps(note(0, -1)), dec: nm === 'x32_storm' ? 3.0 : 2.2, rev: 0.4 });
          }
          if (nm === 'x32_break' && i === 0) {
            play('fx', ts, 'aboom', { amp: 0.40, freq: midicps(note(0, -1)), dec: 3.8, rev: 0.42 });
            sparkle(ts, s16, 8, 0, 0.040);
          }
          if (nm === 'x16_up' && i === s.bars - 2) {
            play('fx', ts, 'oriser', { dur: bar * 2, amp: 0.075, rev: 0.65, top: 12 });
          }
          if (nm === 'x32_storm' && i === s.bars - 2) {
            play('fx', ts, 'oriser', { dur: bar * 2, amp: 0.07, rev: 0.65, top: 15 });
          }

          // Basin (1x): abyssal stone-reef stillness as camera rises to full-world overview
          if (nm === 'basin') {
            const g = (i + 1) / s.bars;
            if (i === 0 || i === 3) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.10 + 0.04 * g, atk: bar * 0.75, sus: bar * 1.4, rel: bar * 1.4, bright: 0.16, rev: 0.45 });
              for (const [j, d] of [0, 4].entries()) {
                inst('pad', ts, 'halo', note(d, 0), 0.11 + 0.05 * g, bar * 2.8, { atk: bar * 0.85, pan: j ? 0.45 : -0.45, bright: 0.34, grit: 0.15 });
              }
            }
            if (i >= 1) inst('lead', ts + s16 * 5, 'chime', note(MEL_C[i % MEL_C.length], 1), 0.085 * g, bar * 1.3, { pan: i % 2 ? 0.44 : -0.44, mineral: 0.78, bright: 0.5 });
            if (i === 2) play('fx', ts + s16 * 8, 'crumble', { freq: midicps(note(0, 1)), amp: 0.095, framboid: 1, pan: -0.35, rev: 0.52 });
            if (i >= 4) {
              inst('keys', ts + s16 * 2, 'piano', note([0, 4][i - 4], 1), 0.17, bar * 1.25, { pan: -0.18 });
              inst('canon', ts + s16 * 8, 'breath', note(4, 0), 0.11, bar * 1.4, { pan: 0.36, bright: 0.32 });
            }
          }

          // Evolving strings + halo beds across ramp-up, 2-act climax & ramp-down
          if (!['basin', 'settle'].includes(nm) && i % 2 === 0) {
            const amp = { x2_up: 0.14, x4_up: 0.17, x8_up: 0.20, x16_up: 0.23, x32_storm: 0.25, x32_break: 0.28, x16_dn: 0.22, x8_dn: 0.19, x4_dn: 0.16, x2_dn: 0.14 }[nm];
            const br = { x2_up: 0.42, x4_up: 0.52, x8_up: 0.60, x16_up: 0.68, x32_storm: 0.75, x32_break: 0.92, x16_dn: 0.80, x8_dn: 0.68, x4_dn: 0.58, x2_dn: 0.48 }[nm];
            const grit = { x8_up: 0.30, x16_up: 0.44, x32_storm: 0.54, x32_break: 0.12 }[nm] ?? 0.14;
            for (const [j, d] of [0, 2, 4].entries()) {
              inst('pad', ts, 'strings', note(d, 0), amp * 0.80, bar * 2.05, { atk: bar * 0.5, pan: [-0.55, 0, 0.55][j], bright: br });
            }
            inst('pad', ts + s16 * 2, 'halo', note(nm === 'x32_break' ? 6 : 4, 1), amp * 0.92, bar * 2.05, { atk: bar * 0.55, pan: i % 4 === 0 ? -0.38 : 0.38, bright: br, grit });
            if (nm === 'x32_break' || nm === 'x16_dn') {
              inst('pad', ts + s16 * 4, 'glass', note(9, 1), nm === 'x32_break' ? 0.13 : 0.095, bar * 1.85, { atk: bar * 0.42, pan: i % 4 === 0 ? 0.5 : -0.5, bright: 0.78 });
            }
            if (['x2_up', 'x8_dn', 'x4_dn', 'x2_dn'].includes(nm)) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.125, atk: bar * 0.45, sus: bar * 0.9, rel: bar * 0.9, bright: 0.2, rev: 0.38 });
            }
          }

          // Micro-ecosystem textures woven into macro-time
          if (nm === 'x4_up' && i === 3) play('fx', ts + s16 * 6, 'crumble', { freq: midicps(note(2, 1)), amp: 0.095, framboid: 0, pan: 0.38, rev: 0.5 });
          if (nm === 'x8_up' && i % 3 === 1) wake(ts + s16 * 8, -0.72, 0.72, 4, 0.11, 13);
          if (nm === 'x16_up' && i % 4 === 2) play('fx', ts + s16 * 4, 'pop', { freq: midicps(note(4, 1)), amp: 0.095, pan: i % 8 === 2 ? -0.45 : 0.45, rev: 0.46 });
          if (nm === 'x32_storm' && i % 4 === 1) wake(ts + s16 * 8, 0.75, -0.75, 4, 0.12, 16);
          if (nm === 'x32_break' && i === 4) sparkle(ts + s16 * 2, s16, 7, 2, 0.036);
          if (nm === 'x4_dn' && i === 2) wake(ts + s16 * 6, -0.68, 0.68, 4, 0.10, 11);

          // Settle (1x): camera descends smoothly back into world & fades into open ocean
          if (nm === 'settle') {
            const g = 1 - i / s.bars;
            if (i === 0) {
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.11, atk: bar * 0.6, sus: bar * 2.0, rel: bar * 2.6, bright: 0.18, rev: 0.48 });
              for (const [j, d] of [0, 4, 6].entries()) {
                inst('pad', ts, 'halo', note(d, j === 2 ? 1 : 0), 0.14, bar * 4.5, { atk: bar * 0.6, rel: bar * 2.6, pan: [-0.45, 0.45, 0][j], bright: 0.46, grit: 0.08 });
              }
            }
            if (i < 4) {
              inst('keys', ts + s16 * 3, 'piano', note(MEL_EB[i], 1), 0.17 * g, bar * 1.4, { pan: -0.18 });
              inst('lead', ts + s16 * 10, 'chime', note(MEL_EB[i + 2], 2), 0.082 * g, bar * 1.5, { pan: 0.38, mineral: 0.45 });
            }
          }
        },
        step(ts, n, s16) {
          const b = Math.floor(n / 16), k = n % 16, s = secOf(b), i = b - s.bar, nm = s.name;
          const isLyd = ['x32_break', 'x16_dn', 'x8_dn', 'x4_dn', 'x2_dn'].includes(nm);

          // Rolling Deepchord psub bass through 4x -> 32x -> 16x
          if (['x4_up', 'x8_up', 'x16_up', 'x32_storm', 'x32_break', 'x16_dn'].includes(nm) && i % 2 === 0 && k === 0) {
            const cut = nm === 'x32_storm' ? 480 : nm === 'x32_break' ? 440 : nm === 'x16_up' ? 240 + 240 * (i / s.bars) : nm === 'x16_dn' ? 340 : 230;
            const amp = ['x32_storm', 'x32_break'].includes(nm) ? 0.23 : nm === 'x4_up' ? 0.16 : 0.20;
            play('bass', ts, 'psub', { note: note(0, -1), amp, len: s16 * 28, atk: 0.14, rel: 0.55, cut });
          }

          // Deep underwater heartbeat scaling cleanly with speed gear
          if (['x4_up', 'x8_up', 'x16_up', 'x32_storm', 'x32_break', 'x16_dn', 'x8_dn'].includes(nm)) {
            const pulse = ['x32_storm', 'x32_break'].includes(nm) || (nm === 'x16_up' && i >= 4) ? k % 4 === 0
              : ['x16_up', 'x16_dn', 'x8_up'].includes(nm) ? (k === 0 || k === 6 || (i % 2 === 0 && k === 12))
              : nm === 'x4_up' ? (k === 0 || k === 10)
              : (k === 0 || (i % 2 === 0 && k === 10));
            if (pulse) {
              const amp = { x4_up: 0.20, x8_up: 0.26, x16_up: 0.30, x32_storm: 0.33, x32_break: 0.32, x16_dn: 0.24, x8_dn: 0.18 }[nm];
              const dec = ['x32_storm', 'x32_break'].includes(nm) ? 0.36 : 0.48;
              play('kick', ts, 'hkick', { amp, freq: 41, dec, cut: 155, rev: 0.14 });
            }
          }

          // Cilia brush on 8x -> 32x -> 16x
          if (['x8_up', 'x16_up', 'x32_storm', 'x32_break', 'x16_dn'].includes(nm) && k % 4 === 2) {
            const amp = ['x32_storm', 'x32_break'].includes(nm) ? 0.048 : 0.036;
            play('hat', ts, 'sbrush', { amp, dec: k === 14 ? 0.11 : 0.045, freq: isLyd ? 4800 : 3700, pan: k === 6 ? -0.26 : 0.26, rev: 0.18 });
          }

          // Wooden marimba & lithic 3-against-4 polyrhythm (signature tectonic texture!)
          if (['x4_up', 'x8_up', 'x16_up', 'x32_storm', 'x32_break', 'x16_dn', 'x8_dn', 'x4_dn'].includes(nm) && n % 3 === 0) {
            const d = [0, 2, 4, 6, 4][(n / 3) % 5];
            const def = nm === 'x32_break' ? 'bell' : nm === 'x32_storm' ? 'cplx' : 'wood';
            const oct = def === 'bell' ? 2 : def === 'cplx' ? 1 : 0;
            const amp = def === 'wood' ? 0.088 : 0.075;
            inst('perc', ts, def, note(d, oct), amp, s16 * 2.2, { pan: Math.sin(n * 0.42) * 0.64 });
          }

          // Warm felt-piano & vibe chords
          if (['x2_up', 'x4_up', 'x8_up', 'x16_up', 'x32_storm', 'x32_break', 'x16_dn', 'x8_dn', 'x4_dn', 'x2_dn'].includes(nm) && k % 4 === 0) {
            const d = [0, 4, 2, 4][Math.floor(n / 4) % 4];
            const amp = { x2_up: 0.14, x4_up: 0.15, x8_up: 0.17, x16_up: 0.18, x32_storm: 0.18, x32_break: 0.20, x16_dn: 0.17, x8_dn: 0.16, x4_dn: 0.15, x2_dn: 0.13 }[nm];
            inst('keys', ts, 'piano', note(d, k === 0 ? -1 : 0), amp, s16 * 6, { pan: -0.24 + 0.48 * (k / 12) });
            if (['x2_up', 'x4_up', 'x8_dn'].includes(nm) && k === 8) {
              inst('perc', ts, 'vibe', note(d + 2, 1), 0.125, s16 * 6, { pan: 0.36 });
            }
          }

          // Crystalline 8th-note motion during 8x -> 32x -> 16x
          if (['x8_up', 'x16_up', 'x32_storm', 'x32_break', 'x16_dn'].includes(nm) && k % 2 === 0) {
            const arp = isLyd ? [0, 4, 6, 7, 9, 4, 2] : [0, 2, 4, 6, 4, 2, 5];
            const d = arp[Math.floor(n / 2) % arp.length];
            const def = nm === 'x32_break' ? 'bell' : nm === 'x16_up' || nm === 'x32_storm' ? 'pluck' : 'tine';
            const oct = ['x32_storm', 'x32_break'].includes(nm) ? 2 : 1;
            inst('arp', ts, def, note(d, oct), (['x32_storm', 'x32_break'].includes(nm) ? 0.092 : 0.074) * (k % 8 === 0 ? 1.2 : 0.82), s16 * 2.2, { pan: Math.sin(n * 0.54) * 0.62 });
          }

          // Singing melody & mineral chimes
          if (['x8_up', 'x16_up', 'x32_storm', 'x32_break', 'x16_dn', 'x8_dn', 'x4_dn', 'x2_dn'].includes(nm)) {
            const hits = nm === 'x32_break' ? [0, 6, 10, 14] : ['x4_dn', 'x2_dn'].includes(nm) ? [0, 8] : [0, 6, 12];
            const si = hits.indexOf(k);
            if (si < 0) return;
            if (nm === 'x2_dn' && i % 2 === 1 && k === 8) return;
            const mel = isLyd ? MEL_EB : MEL_C;
            const d = mel[(i * 2 + si) % mel.length];
            const oct = nm === 'x32_break' || nm === 'x16_dn' ? 2 : 1;
            const amp = nm === 'x32_break' ? 0.21 : ['x32_storm', 'x16_up', 'x16_dn'].includes(nm) ? 0.18 : 0.16;
            inst('lead', ts, 'piano', note(d, oct), amp, s16 * 5.8, { pan: -0.18 });
            if (isLyd) {
              inst('lead', ts, 'bell', note(d, oct), amp * 0.76, s16 * 7, { pan: 0.24 });
              if (si === 0) inst('lead', ts, 'chime', note(d, 2), nm === 'x32_break' ? 0.092 : 0.075, s16 * 9.5, { pan: -0.44, mineral: 0.35 });
            } else if (k === 6) {
              inst('lead', ts, 'chime', note(d, 1), 0.082, s16 * 7, { pan: 0.42, mineral: 0.74 });
            }
            if (si === 0 && nm !== 'x2_dn') {
              inst('canon', ts + s16 * 4, 'glass', note(d + 4, oct - 1), 0.11, s16 * 7, { pan: 0.48, rev: 0.62 });
            }
          }
        },
      };
    },
  };
}
