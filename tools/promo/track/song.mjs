// "Abyssal Bloom" — Tidemote Promo Soundtrack.
// Complete story arc in ~2:30:
//   abyss (C# Aeolian) -> spark -> swarm -> tempest (92->142 BPM) -> peak (142 BPM)
//   -> study (microscope/UI break lifting from minor toward major) -> rebirth (radiant E Lydian) -> outro.
import { midicps, clamp, lerp, makeSections, makeHelpers } from './helpers.mjs';

export function makeSong(d2m) {
  const { sections, bars, secOf } = makeSections([
    ['abyss', 4, 80, 80],     // ~12.0s: serene dark C#m9 ocean opening, lone piano, abiogenesis spark
    ['spark', 8, 84, 90],     // ~22.1s: life stirs — swimming wakes, warm strings, gentle underwater pulse
    ['swarm', 8, 92, 92],     // ~20.9s: thriving ecosystem — CBL polyrhythms, framboid crumble, singing melody
    ['tempest', 8, 92, 142],  // ~16.6s: evolutionary rush — Tim Hecker frayed halo, jelly pops, accelerating drive
    ['peak', 6, 142, 142],    // ~10.1s: electric survival climax — dazzling swarm at max speed
    ['study', 10, 78, 82],    // ~30.0s: quiet microscope & UI discovery — lifting out of C#m toward E major
    ['rebirth', 8, 94, 94],   // ~20.4s: sunlit E Lydian breakthrough — grand luminous wonder, bells, halo, strings
    ['outro', 4, 88, 78],     // ~11.6s: serene luminous tidepool fading into open water
  ]);
  const PROG_DARK = [0, 5, 3, 4];
  const PROG_LIGHT = [0, 4, 2, 5];
  const DARK_MEL = [0, 2, 4, 3, 2, 0];
  const LIGHT_MEL = [0, 4, 6, 7, 6, 4, 2, 0];

  return {
    name: 'abyssal_bloom',
    seed: 23,
    bars, sections, lead: 0.4, tail: 6.5,
    bpm(bb) {
      const s = secOf(Math.floor(bb)), x = clamp((bb - s.bar) / s.bars, 0, 1);
      return lerp(s.b0, s.b1, x * x * (3 - 2 * x));
    },
    length() { let t = 0; for (let n = 0; n < bars * 16; n++) t += 15 / this.bpm(n / 16); return t; },
    harmony(b) {
      const s = secOf(b), i = b - s.bar;
      if (s.name === 'rebirth' || s.name === 'outro') {
        return { root: 52, mode: 'lydian', chord: s.name === 'outro' ? 0 : PROG_LIGHT[Math.floor(i / 2) % 4] };
      }
      if (s.name === 'study') return { root: 49, mode: 'aeolian', chord: [5, 3, 6, 2, 2][Math.floor(i / 2) % 5] };
      if (s.name === 'abyss') return { root: 49, mode: 'aeolian', chord: 0 };
      return { root: 49, mode: 'aeolian', chord: PROG_DARK[Math.floor(i / 2) % 4] };
    },
    bed(b) {
      const nm = secOf(b).name;
      const bright = nm === 'rebirth' || nm === 'outro';
      const f = { abyss: 1.0, spark: 1.15, swarm: 0.9, tempest: 1.0, peak: 0.85, study: 1.6, rebirth: 0.95, outro: 1.4 }[nm] ?? 1.0;
      const field = { alive: f, birth: f * 1.2, killed: f * 1.2, starved: f, old: f, eaten: f, mutation: f, spark: f * 0.8, woke: f, jelly: f * 1.2, crumble: f * 1.1, wake: f };
      return {
        sea: { abyss: 1.05, study: 0.9, outro: 1.1 }[nm] ?? 0.55,
        drone: { abyss: 0.95, study: 0.85, outro: 0.95 }[nm] ?? 0.6,
        tide: nm === 'tempest' || nm === 'peak' ? 0.88 : bright ? 0.65 : 0.48,
        light: { abyss: 0.25, spark: 0.55, swarm: 0.72, tempest: 0.85, peak: 1.0, study: 0.65, rebirth: 1.3, outro: 0.9 }[nm] ?? 0.7,
        fdn: { decay: nm === 'abyss' || nm === 'study' || nm === 'outro' ? 12.5 : 8.5, damp: bright ? 6600 : nm === 'abyss' ? 3400 : 4800 },
        field,
      };
    },
    parts(c) {
      const { note, play, inst, wake, sparkle } = makeHelpers(c, d2m);
      return {
        bar(ts, b, s16) {
          const s = secOf(b), i = b - s.bar, nm = s.name, bar = s16 * 16;
          // Refined Abyss opening: pure, seamless C#m9 oceanic swell -> intimate piano -> abiogenesis spark
          if (nm === 'abyss') {
            if (i === 0) {
              play('fx', ts, 'wave', { amp: 0.26, dur: bar * 2.6, bright: 0.32, pan: 0, rev: 0.62 });
              play('bass', ts, 'sub', { freq: midicps(note(0, -1)), amp: 0.13, atk: bar * 0.65, sus: bar * 1.4, rel: bar * 1.6, bright: 0.16, rev: 0.45 });
              for (const [j, d] of [0, 4, 2].entries()) {
                inst('pad', ts + 0.15 * j, 'halo', note(d, j === 2 ? 1 : 0), 0.14, bar * 2.6, { atk: bar * 0.75, pan: [-0.45, 0.45, 0][j], bright: 0.34, grit: 0.06 });
              }
              inst('lead', ts + s16 * 6, 'chime', note(4, 2), 0.085, 3.8, { pan: 0.42, mineral: 0.05, bright: 0.62 });
            } else if (i === 1) {
              inst('keys', ts, 'piano', note(0, 1), 0.22, s16 * 10, { pan: -0.18 });
              inst('keys', ts + s16 * 6, 'piano', note(1, 1), 0.19, s16 * 8, { pan: 0.05 });
              inst('keys', ts + s16 * 10, 'piano', note(2, 1), 0.23, s16 * 10, { pan: 0.22 });
              inst('canon', ts + s16 * 12, 'glass', note(4, 1), 0.10, s16 * 10, { pan: -0.45, atk: 0.35, bright: 0.5 });
            } else if (i === 2) {
              for (let j = 0; j < 6; j++) {
                play('fx', ts + s16 * 2 + j * s16 * 0.75, 'glint', {
                  freq: midicps(note([0, 2, 4, 6, 7, 9][j], 3)), amp: 0.036 * (1 - j * 0.1), dec: 0.5,
                  pan: (j % 2 ? 1 : -1) * (0.2 + 0.12 * j), rev: 0.65, dly: 0.28,
                });
              }
              inst('keys', ts + s16 * 4, 'piano', note(4, 1), 0.24, s16 * 12, { pan: -0.12 });
              inst('lead', ts + s16 * 10, 'chime', note(6, 2), 0.085, 3.6, { pan: -0.4, mineral: 0.05, bright: 0.65 });
            } else if (i === 3) {
              inst('keys', ts + s16 * 2, 'piano', note(2, 1), 0.21, s16 * 8, { pan: 0.15 });
              inst('keys', ts + s16 * 8, 'piano', note(1, 1), 0.19, s16 * 8, { pan: -0.1 });
              inst('canon', ts + s16 * 12, 'glass', note(2, 1), 0.095, s16 * 8, { pan: 0.38, atk: 0.25 });
            }
          }
          // Section arrivals & swells
          if (i === 0 && ['swarm', 'peak', 'rebirth', 'outro'].includes(nm)) {
            play('fx', ts, 'aboom', { amp: nm === 'rebirth' ? 0.42 : 0.36, freq: midicps(note(0, -2)), dec: nm === 'outro' ? 4.5 : 2.8, rev: 0.38 });
            sparkle(ts, s16, nm === 'rebirth' ? 8 : 5, 0, nm === 'rebirth' ? 0.042 : 0.03);
          }
          if ((nm === 'spark' && i === s.bars - 2) || (nm === 'tempest' && i === s.bars - 2) || (nm === 'study' && i === s.bars - 2)) {
            play('fx', ts, 'oriser', { dur: bar * 2, amp: 0.075, rev: 0.65, top: nm === 'study' ? 14 : 11 });
          }
          // Strings & Halo: frayed grit in Tempest, radiant golden sunlight in Rebirth
          if (['spark', 'swarm', 'tempest', 'peak', 'rebirth', 'outro'].includes(nm) && i % 2 === 0 && !(nm === 'outro' && i > 0)) {
            const amp = { spark: 0.15, swarm: 0.19, tempest: 0.21, peak: 0.24, rebirth: 0.28, outro: 0.20 }[nm];
            const br = { spark: 0.42, swarm: 0.56, tempest: 0.64, peak: 0.78, rebirth: 0.88, outro: 0.58 }[nm];
            const grit = nm === 'tempest' || nm === 'peak' ? 0.58 : nm === 'rebirth' ? 0.10 : 0.20;
            const dur = nm === 'outro' ? bar * 3.6 : bar * 1.95;
            for (const [j, d] of [0, 2, 4].entries()) {
              inst('pad', ts, 'strings', note(d, 0), amp * 0.82, dur, { pan: [-0.55, 0, 0.55][j], bright: br });
            }
            inst('pad', ts + s16 * 2, 'halo', note(nm === 'rebirth' ? 6 : 4, 1), amp * 0.92, dur, { pan: i % 4 === 0 ? -0.35 : 0.35, bright: br, grit });
            if (nm === 'rebirth') {
              inst('pad', ts + s16 * 4, 'glass', note(9, 1), 0.13, bar * 1.6, { pan: i % 4 === 0 ? 0.5 : -0.5, bright: 0.75, atk: 0.45 });
            }
          }
          // Tidemote micro-events woven into the narrative
          if (nm === 'spark' && i % 2 === 1) wake(ts + s16 * 6, -0.72, 0.68, 2, 0.12, 12.5);
          if (nm === 'swarm' && i === 3) play('fx', ts + s16 * 4, 'crumble', { freq: midicps(note(0, 1)), amp: 0.11, framboid: 1, pan: -0.45, rev: 0.48 });
          if (nm === 'tempest' && i % 2 === 1) {
            play('fx', ts + s16 * 4, 'pop', { freq: midicps(note(4, 1)), amp: 0.11, pan: i % 4 === 1 ? -0.45 : 0.45, rev: 0.45 });
            wake(ts + s16 * 10, 0.75, -0.75, 4, 0.125, 16);
          }
          // Study break: felt piano lifting slowly from C#m darkness into E major light
          if (nm === 'study') {
            if (i % 2 === 0) inst('pad', ts, 'halo', note(0, 0), 0.14, bar * 2.1, { pan: 0, bright: 0.35 + 0.05 * i, grit: 0.08 });
            [0, 4, 8, 12].forEach((k, j) => inst('keys', ts + k * s16, 'piano', note([0, 4, 2, 4][j], -1), 0.16, s16 * 5, { pan: -0.22 }));
            const m = i < 6 ? DARK_MEL : LIGHT_MEL;
            [[0, 0], [6, 1], [10, 2]].forEach(([k, idx]) => {
              const d = m[(i + idx) % m.length];
              inst('keys', ts + k * s16, 'piano', note(d, 1), 0.22, s16 * 5, { pan: 0.18 });
              if (i >= 4) inst('canon', ts + (k + 3) * s16, 'glass', note(d + 2, 1), 0.10, s16 * 5, { pan: 0.45, rev: 0.6 });
            });
            if (i === 5) wake(ts + s16 * 8, -0.65, 0.65, 2, 0.10, 11);
          }
          if (nm === 'outro' && i < 3) {
            inst('keys', ts + s16 * 2, 'piano', note(LIGHT_MEL[i * 2], 1), 0.22 * (1 - i * 0.2), s16 * 9, { pan: -0.2 });
            inst('lead', ts + s16 * 8, 'bell', note(LIGHT_MEL[i * 2 + 1], 2), 0.13 * (1 - i * 0.2), s16 * 9, { pan: 0.35 });
          }
        },
        step(ts, n, s16) {
          const b = Math.floor(n / 16), k = n % 16, s = secOf(b), i = b - s.bar, nm = s.name;
          const active = ['spark', 'swarm', 'tempest', 'peak', 'rebirth'].includes(nm);
          if (active && i % 2 === 0 && k === 0) {
            const cut = nm === 'tempest' ? 260 + 360 * (i / s.bars) : nm === 'peak' ? 520 : nm === 'rebirth' ? 420 : 250;
            play('bass', ts, 'psub', { note: note(0, -2), amp: nm === 'spark' ? 0.16 : 0.23, len: s16 * 29, atk: 0.14, rel: 0.55, cut });
          }
          if (active) {
            const pulse = nm === 'peak' || (nm === 'tempest' && i >= 4) ? k % 4 === 0
              : nm === 'spark' ? k === 0 || (i % 2 === 1 && k === 10)
              : k === 0 || k === 6 || (i % 2 === 0 && k === 12);
            if (pulse) play('kick', ts, 'hkick', { amp: nm === 'spark' ? 0.24 : 0.36, freq: 43, dec: nm === 'peak' ? 0.3 : 0.45, cut: 185, rev: 0.08 });
            if (['swarm', 'tempest', 'peak', 'rebirth'].includes(nm) && k % 4 === 2) {
              play('hat', ts, 'sbrush', { amp: 0.05, dec: k === 14 ? 0.12 : 0.045, freq: nm === 'rebirth' ? 4800 : 3800, pan: 0.26, rev: 0.16 });
            }
            if (['swarm', 'tempest', 'peak', 'rebirth'].includes(nm) && n % 3 === 0) {
              const d = [0, 2, 4, 6, 7][(n / 3) % 5];
              inst('perc', ts, nm === 'rebirth' ? 'tine' : 'wood', note(d, 1), 0.095, s16 * 2, { pan: Math.sin(n * 0.4) * 0.62 });
            }
            if (k % 2 === 0) {
              const arp = nm === 'rebirth' ? [0, 4, 6, 7, 9, 4, 2] : [0, 2, 4, 7, 4, 2, 5];
              const d = arp[Math.floor(n / 2) % arp.length];
              inst('arp', ts, nm === 'rebirth' ? 'bell' : 'pluck', note(d, nm === 'rebirth' || nm === 'peak' ? 2 : 1), (nm === 'spark' ? 0.075 : 0.105) * (k % 8 === 0 ? 1.25 : 0.8), s16 * 2, { pan: Math.sin(n * 0.58) * 0.6 });
            }
          }
          if (['swarm', 'peak', 'rebirth'].includes(nm) && [0, 6, 10, 14].includes(k)) {
            const mel = nm === 'rebirth' ? LIGHT_MEL : DARK_MEL;
            const si = [0, 6, 10, 14].indexOf(k);
            const d = mel[(i * 2 + si) % mel.length];
            const oct = nm === 'rebirth' ? 2 : 1;
            inst('lead', ts, 'piano', note(d, oct), 0.21, s16 * 5, { pan: -0.18 });
            inst('lead', ts, 'bell', note(d, oct), nm === 'rebirth' ? 0.17 : 0.13, s16 * 6, { pan: 0.22 });
            if (si === 0 || si === 2) inst('canon', ts + s16 * 3, 'glass', note(d + 4, oct - 1), 0.12, s16 * 6, { pan: 0.48, rev: 0.62 });
            if (nm === 'rebirth' && si === 0) inst('lead', ts, 'chime', note(d, 2), 0.105, s16 * 8, { pan: -0.45, mineral: 0.06 });
          }
        },
      };
    },
  };
}
