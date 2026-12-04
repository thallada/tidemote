// Interlude 6: "Stillness After (Catastrophe & Extinction Elegy)" — ~3:05, F Aeolian -> Ab Maj6, 56->60 BPM.
// Best played over: heatwaves, droughts, mass die-offs, drifting husk fields, and quiet surviving cysts.
// Tim Hecker (The Piano Drop) / Biosphere / Nils Frahm: frayed organ-like halo tension yielding to a tender elegy
// and a single luminous ray of fragile persistence.
import { midicps, clamp, lerp, makeSections, makeHelpers } from '../track/helpers.mjs';

export function makeSong(d2m) {
  const { sections, bars, secOf } = makeSections([
    ['fever', 6, 58, 58],       // ~24.8s: warm Tim Hecker frayed halo tension & hollow mineral sighs
    ['collapse', 8, 58, 56],    // ~33.7s: ecosystem disruption — resonant dark strings, crumble & hollow piano
    ['elegy', 10, 56, 56],      // ~42.9s: hushed field of husks — devastatingly tender solo felt piano & breath
    ['remnant', 10, 58, 60],    // ~40.7s: QUIET HOPE in Ab Maj6 — surviving cysts stirring in soft golden light
    ['ember', 6, 58, 56],       // ~25.3s: delicate lone chimes & warm ocean exhale back to game audio
  ]);
  const PROG_F = [0, 5, 3, 2]; // F Aeolian: i - VI - iv - III (deeply mournful & cinematic)
  const PROG_AB = [0, 3, 4, 2]; // Ab Maj6: gentle, resilient major warmth
  const ELEGY = [4, 3, 2, 0, 5, 4, 2, 0];
  const HOPE = [0, 2, 4, 5, 4, 2, 1, 0];

  return {
    name: 'stillness_after',
    title: 'Stillness After (Catastrophe & Extinction Elegy)',
    cue: 'Heatwaves, droughts, mass die-offs, fields of husks & quiet survival',
    seed: 606,
    bars, sections, lead: 0.5, tail: 9.0,
    bpm(bb) {
      const s = secOf(Math.floor(bb)), x = clamp((bb - s.bar) / s.bars, 0, 1);
      return lerp(s.b0, s.b1, x * x * (3 - 2 * x));
    },
    length() { let t = 0; for (let n = 0; n < bars * 16; n++) t += 15 / this.bpm(n / 16); return t; },
    harmony(b) {
      const s = secOf(b), i = b - s.bar;
      if (s.name === 'remnant' || s.name === 'ember') {
        return { root: 44, mode: 'maj6', chord: s.name === 'ember' ? 0 : PROG_AB[Math.floor(i / 2) % 4] }; // Ab Maj6 (44)
      }
      if (s.name === 'fever') return { root: 41, mode: 'aeolian', chord: 0 }; // F Aeolian (41)
      return { root: 41, mode: 'aeolian', chord: PROG_F[Math.floor(i / 2) % 4] };
    },
    bed(b) {
      const nm = secOf(b).name;
      return {
        sea: { fever: 0.65, collapse: 0.6, elegy: 0.72, remnant: 0.78, ember: 0.42 }[nm] ?? 0.65,
        drone: { fever: 0.65, collapse: 0.8, elegy: 0.62, remnant: 0.72, ember: 0.3 }[nm] ?? 0.65,
        tide: nm === 'collapse' ? 0.55 : 0.3,
        light: { fever: 0.45, collapse: 0.35, elegy: 0.3, remnant: 0.92, ember: 0.5 }[nm] ?? 0.45,
        fdn: { decay: nm === 'elegy' ? 14.5 : 12.5, damp: nm === 'remnant' ? 5600 : 3400 },
      };
    },
    parts(c) {
      const { note, play, inst, sparkle } = makeHelpers(c, d2m);
      return {
        bar(ts, b, s16) {
          const s = secOf(b), i = b - s.bar, nm = s.name, bar = s16 * 16;
          if ((nm === 'fever' && i === 0) || (nm === 'remnant' && i === 0)) {
            play('fx', ts, 'wave', { amp: 0.2, dur: bar * 2.6, bright: nm === 'remnant' ? 0.62 : 0.32, pan: 0, rev: 0.65 });
          }
          // Fever: Tim Hecker frayed tape/organ halo swelling softly with distant mineral dissolution
          if (nm === 'fever') {
            const g = (i + 1) / s.bars;
            if (i === 0 || i === 3) {
              play('bass', ts, 'sub', { freq: midicps(note(0, 0)), amp: 0.11 + 0.04 * g, atk: bar * 0.75, sus: bar * 1.4, rel: bar * 1.4, bright: 0.16, rev: 0.45 });
              for (const [j, d] of [0, 4, 2].entries()) inst('pad', ts + 0.2 * j, 'halo', note(d, j === 2 ? 2 : 1), 0.11 + 0.06 * g, bar * 2.9, { atk: bar * 0.85, pan: [-0.45, 0.45, 0][j], bright: 0.42, grit: 0.56 });
            }
            if (i === 2 || i === 5) play('fx', ts + s16 * 6, 'crumble', { freq: midicps(note(0, 2)), amp: 0.095, framboid: 0, pan: i === 2 ? -0.4 : 0.4, rev: 0.55 });
            if (i >= 3) inst('keys', ts + s16 * 4, 'piano', note(ELEGY[i % ELEGY.length], 2), 0.16 * g, bar * 1.3, { pan: -0.15 });
          }
          // Collapse: controlled-chaos dark strings & frayed halo mourning the shift
          if (nm === 'collapse' && i % 2 === 0) {
            for (const [j, d] of [0, 2, 4].entries()) inst('pad', ts, 'strings', note(d, 1), 0.18, bar * 2.1, { atk: bar * 0.55, pan: [-0.55, 0, 0.55][j], bright: 0.42 });
            inst('pad', ts + s16 * 2, 'halo', note(5, 1), 0.21, bar * 2.1, { atk: bar * 0.6, pan: i % 4 === 0 ? -0.35 : 0.35, bright: 0.48, grit: 0.62 });
            play('bass', ts, 'sub', { freq: midicps(note(0, 0)), amp: 0.14, atk: bar * 0.5, sus: bar * 1.0, rel: bar * 1.0, bright: 0.16, rev: 0.4 });
          }
          // Elegy: stripped-back, devastatingly intimate felt piano & hollow breath (husks settling in stillness)
          if (nm === 'elegy') {
            if (i % 2 === 0) {
              inst('pad', ts, 'breath', note(0, 1), 0.13, bar * 2.2, { atk: bar * 0.65, pan: -0.4, bright: 0.28, glide: 0.04 });
              inst('pad', ts + s16 * 4, 'glass', note(4, 1), 0.10, bar * 2.0, { atk: bar * 0.6, pan: 0.42, bright: 0.36 });
            }
            if (i === 4) play('fx', ts + s16 * 10, 'crumble', { freq: midicps(note(2, 2)), amp: 0.085, framboid: 0, pan: 0.35, rev: 0.6 });
          }
          // Remnant: warm Ab Maj6 sunrise of surviving cysts!
          if (nm === 'remnant' && i % 2 === 0) {
            for (const [j, d] of [0, 2, 4].entries()) inst('pad', ts, 'strings', note(d, 1), 0.18, bar * 2.1, { atk: bar * 0.6, pan: [-0.55, 0, 0.55][j], bright: 0.68 });
            inst('pad', ts + s16 * 2, 'halo', note(5, 1), 0.20, bar * 2.1, { atk: bar * 0.65, pan: i % 4 === 0 ? -0.35 : 0.35, bright: 0.72, grit: 0.08 });
            play('bass', ts, 'sub', { freq: midicps(note(0, 0)), amp: 0.12, atk: bar * 0.55, sus: bar * 1.0, rel: bar * 1.0, bright: 0.22, rev: 0.4 });
            if (i === 0) sparkle(ts + s16 * 2, s16, 6, 0, 0.032);
          }
          if (nm === 'ember') {
            const g = 1 - i / s.bars;
            if (i === 0) for (const [j, d] of [0, 4, 5].entries()) inst('pad', ts, 'halo', note(d, 1), 0.13, bar * 4.5, { atk: bar * 0.6, rel: bar * 2.6, pan: [-0.45, 0.45, 0][j], bright: 0.48, grit: 0.06 });
            if (i < 4) {
              inst('keys', ts + s16 * 4, 'piano', note(HOPE[i], 2), 0.17 * g, bar * 1.5, { pan: -0.15 });
              if (i % 2 === 1) inst('lead', ts + s16 * 10, 'chime', note(4, 3), 0.075 * g, bar * 1.6, { pan: 0.35, mineral: 0.06 });
            }
          }
        },
        step(ts, n, s16) {
          const b = Math.floor(n / 16), k = n % 16, s = secOf(b), i = b - s.bar, nm = s.name;
          // Zero drums — pure, aching felt piano & delicate glass/bell persistence
          if (['collapse', 'elegy', 'remnant'].includes(nm) && (k === 0 || k === 6 || k === 12)) {
            if (nm === 'elegy' && k === 12 && i % 2 === 1) return;
            const mel = nm === 'remnant' ? HOPE : ELEGY;
            const d = mel[(i * 2 + (k === 0 ? 0 : k === 6 ? 1 : 2)) % mel.length];
            const amp = { collapse: 0.17, elegy: 0.20, remnant: 0.20 }[nm];
            if (k === 0) inst('keys', ts, 'piano', note(0, 0), amp * 0.8, s16 * 10, { pan: -0.28 });
            inst('lead', ts, 'piano', note(d, 2), amp, s16 * 9, { pan: 0.15 });
            if (nm === 'remnant') {
              if (k === 0 || k === 6) inst('lead', ts, 'bell', note(d, 2), 0.13, s16 * 9, { pan: 0.32 });
              if (k === 0) inst('canon', ts + s16 * 4, 'glass', note(d + 2, 1), 0.105, s16 * 9, { pan: -0.45, rev: 0.65 });
              if (k === 12) inst('lead', ts, 'chime', note(d, 3), 0.075, s16 * 10, { pan: 0.48, mineral: 0.05 });
            }
          }
        },
      };
    },
  };
}
