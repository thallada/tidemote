// Interlude 2: "Symbiosis (Emergence of Complex Life)" — ~3:20, A Maj6 -> B Lydian, 68 BPM.
// Best played over: multicellular colonies, jelly hulls, intricate predator/prey webs, complex emergence.
// The emotional centerpiece: Nils Frahm felt-piano dialogues swelling into an epic Althai / Snow Palms vista!
import { midicps, clamp, lerp, makeSections, makeHelpers } from '../track/helpers.mjs';

export function makeSong(d2m) {
  const { sections, bars, secOf } = makeSections([
    ['cell', 6, 66, 66],       // ~21.8s: solitary piano cells answering each other across stereo
    ['bond', 8, 68, 68],       // ~28.2s: symbiosis — two motifs lock into canon with warm breath & glass
    ['weave', 10, 68, 72],     // ~34.3s: Snow Palms bell/tine polyrhythms & strings building epic momentum
    ['ascend', 10, 72, 72],    // ~33.3s: KEY LIFT A Maj6 -> B Lydian! Jaw-dropping emergent wonder climax!
    ['reverie', 8, 70, 64],    // ~28.6s: glowing aftermath, tender piano & distant bell echoes
    ['return', 6, 62, 58],     // ~24.0s: serene crossfade back into the natural tidepool
  ]);
  const PROG_A = [0, 3, 4, 2]; // A Maj6 floating progression
  const PROG_B = [0, 4, 2, 5]; // B Lydian radiant epic lift!
  const VOICE1 = [0, 2, 4, 5, 4, 2];
  const VOICE2 = [4, 2, 1, 0, 2, 4];
  const EPIC = [0, 4, 6, 7, 6, 4, 2, 0];

  return {
    name: 'symbiosis',
    title: 'Symbiosis (Emergence of Complex Life)',
    cue: 'Multicellular colonies, jelly bodies, complex food webs emerging',
    seed: 202,
    bars, sections, lead: 0.5, tail: 8.5,
    bpm(bb) {
      const s = secOf(Math.floor(bb)), x = clamp((bb - s.bar) / s.bars, 0, 1);
      return lerp(s.b0, s.b1, x * x * (3 - 2 * x));
    },
    length() { let t = 0; for (let n = 0; n < bars * 16; n++) t += 15 / this.bpm(n / 16); return t; },
    harmony(b) {
      const s = secOf(b), i = b - s.bar;
      if (s.name === 'ascend' || s.name === 'reverie' || s.name === 'return') {
        return { root: 59 - 12, mode: 'lydian', chord: s.name === 'return' ? 0 : PROG_B[Math.floor(i / 2) % 4] }; // B Lydian (47)
      }
      if (s.name === 'cell') return { root: 45, mode: 'maj6', chord: 0 }; // A Maj6 (45)
      return { root: 45, mode: 'maj6', chord: PROG_A[Math.floor(i / 2) % 4] };
    },
    bed(b) {
      const nm = secOf(b).name;
      return {
        sea: { cell: 0.7, bond: 0.75, weave: 0.65, ascend: 0.6, reverie: 0.8, return: 0.45 }[nm] ?? 0.7,
        drone: { cell: 0.5, bond: 0.68, weave: 0.75, ascend: 0.82, reverie: 0.68, return: 0.3 }[nm] ?? 0.65,
        tide: nm === 'ascend' ? 0.72 : 0.48,
        light: { cell: 0.55, bond: 0.78, weave: 0.98, ascend: 1.3, reverie: 0.88, return: 0.45 }[nm] ?? 0.85,
        fdn: { decay: 12.5, damp: nm === 'ascend' ? 6600 : 5000 },
      };
    },
    parts(c) {
      const { note, play, inst, wake, sparkle } = makeHelpers(c, d2m);
      return {
        bar(ts, b, s16) {
          const s = secOf(b), i = b - s.bar, nm = s.name, bar = s16 * 16;
          if ((nm === 'cell' && i === 0) || (nm === 'ascend' && i === 0) || (nm === 'return' && i === 0)) {
            play('fx', ts, 'wave', { amp: nm === 'return' ? 0.2 : 0.25, dur: bar * 2.5, bright: nm === 'ascend' ? 0.75 : 0.45, pan: 0, rev: 0.6 });
          }
          // Cell: stereo piano dialogue — left cell calls, right cell answers!
          if (nm === 'cell') {
            const g = (i + 1) / s.bars;
            if (i === 0 || i === 3) {
              for (const [j, d] of [0, 4].entries()) inst('pad', ts, 'halo', note(d, 1), 0.09 + 0.05 * g, bar * 2.8, { atk: bar * 0.9, pan: j ? 0.45 : -0.45, bright: 0.38, grit: 0.07 });
            }
            inst('keys', ts + s16 * 0, 'piano', note(VOICE1[i % VOICE1.length], 1), 0.17 + 0.05 * g, s16 * 9, { pan: -0.42 });
            inst('keys', ts + s16 * 6, 'piano', note(VOICE2[i % VOICE2.length], 1), 0.16 + 0.05 * g, s16 * 9, { pan: 0.42 });
            if (i >= 3) inst('canon', ts + s16 * 11, 'glass', note(VOICE1[i % VOICE1.length] + 2, 1), 0.085 * g, s16 * 9, { pan: 0, atk: 0.35 });
          }
          // Swelling strings, halo, and sub across bond -> weave -> ascend -> reverie
          if (['bond', 'weave', 'ascend', 'reverie'].includes(nm) && i % 2 === 0) {
            const amp = { bond: 0.15, weave: 0.21, ascend: 0.28, reverie: 0.18 }[nm];
            const br = { bond: 0.5, weave: 0.72, ascend: 0.9, reverie: 0.58 }[nm];
            for (const [j, d] of [0, 2, 4].entries()) inst('pad', ts, 'strings', note(d, 1), amp * 0.8, bar * 2.05, { atk: bar * 0.5, pan: [-0.55, 0, 0.55][j], bright: br });
            inst('pad', ts + s16 * 2, 'halo', note(nm === 'ascend' ? 6 : 4, 1), amp * 0.95, bar * 2.05, { atk: bar * 0.55, pan: i % 4 === 0 ? -0.35 : 0.35, bright: br, grit: 0.1 });
            play('bass', ts, 'sub', { freq: midicps(note(0, 0)), amp: nm === 'ascend' ? 0.15 : 0.11, atk: bar * 0.45, sus: bar * 0.9, rel: bar * 0.9, bright: 0.22, rev: 0.35 });
            if (nm === 'ascend') {
              inst('pad', ts + s16 * 4, 'glass', note(9, 2), 0.12, bar * 1.8, { atk: bar * 0.45, pan: i % 4 === 0 ? 0.5 : -0.5, bright: 0.78 });
            }
          }
          // Epic arrival at Ascend (B Lydian key lift!)
          if (nm === 'ascend' && i === 0) {
            play('fx', ts, 'aboom', { amp: 0.34, freq: midicps(note(0, -1)), dec: 3.5, rev: 0.42 });
            sparkle(ts, s16, 8, 0, 0.036);
          }
          if (nm === 'weave' && i === s.bars - 2) play('fx', ts, 'oriser', { dur: bar * 2, amp: 0.06, rev: 0.65, top: 10 });
          if (nm === 'bond' && i % 3 === 1) wake(ts + s16 * 8, -0.7, 0.7, 2, 0.10, 12);
          if (nm === 'weave' && i % 3 === 2) wake(ts + s16 * 6, 0.72, -0.72, 4, 0.105, 13.5);
          if (nm === 'bond' && i === 4) inst('canon', ts + s16 * 4, 'breath', note(4, 1), 0.12, bar * 1.4, { pan: -0.35, bright: 0.38 });
          if (nm === 'return') {
            const g = 1 - i / s.bars;
            if (i === 0) for (const [j, d] of [0, 4, 6].entries()) inst('pad', ts, 'halo', note(d, 1), 0.14, bar * 4.5, { atk: bar * 0.6, rel: bar * 2.6, pan: [-0.45, 0.45, 0][j], bright: 0.45, grit: 0.06 });
            if (i < 4) {
              inst('keys', ts + s16 * 2, 'piano', note(EPIC[i], 2), 0.17 * g, bar * 1.4, { pan: -0.2 });
              inst('lead', ts + s16 * 9, 'bell', note(EPIC[i + 1], 2), 0.11 * g, bar * 1.5, { pan: 0.35 });
            }
          }
        },
        step(ts, n, s16) {
          const b = Math.floor(n / 16), k = n % 16, s = secOf(b), i = b - s.bar, nm = s.name;
          // Gentle, organic heartbeat only during Weave & Ascend (never aggressive!)
          if (['weave', 'ascend'].includes(nm) && (k === 0 || (nm === 'ascend' && k === 10))) {
            play('kick', ts, 'hkick', { amp: nm === 'ascend' ? 0.24 : 0.17, freq: 44, dec: 0.52, cut: 155, rev: 0.15 });
          }
          // Flowing Frahm felt-piano ostinato
          if (['bond', 'weave', 'ascend', 'reverie'].includes(nm) && k % 2 === 0) {
            if ((nm === 'bond' || nm === 'reverie') && k % 4 !== 0) return;
            const d = [0, 2, 4, 5, 4, 2, 3, 1][Math.floor(n / 2) % 8];
            const amp = { bond: 0.15, weave: 0.17, ascend: 0.19, reverie: 0.14 }[nm] * (k % 8 === 0 ? 1.18 : 0.85);
            inst('arp', ts, 'piano', note(d, 1), amp, s16 * 4.5, { pan: -0.35 + 0.7 * (k / 14) });
          }
          // Snow Palms 3-against-4 crystalline bell/tine interlocking cycle in Weave & Ascend
          if (['weave', 'ascend'].includes(nm) && n % 3 === 0) {
            const d = [0, 4, 6, 7, 2][(n / 3) % 5];
            inst('perc', ts, nm === 'ascend' ? 'bell' : 'tine', note(d, 2), nm === 'ascend' ? 0.085 : 0.068, s16 * 3.5, { pan: Math.sin(n * 0.42) * 0.62 });
          }
          // Soaring melody in Ascend & Reverie
          if (['weave', 'ascend', 'reverie'].includes(nm) && (k === 0 || k === 6 || k === 12)) {
            if (nm === 'reverie' && k === 12) return;
            const mel = nm === 'weave' ? VOICE1 : EPIC;
            const d = mel[(i * 2 + (k === 0 ? 0 : k === 6 ? 1 : 2)) % mel.length];
            const oct = nm === 'ascend' ? 2 : 2;
            inst('lead', ts, 'piano', note(d, oct), nm === 'ascend' ? 0.21 : 0.17, s16 * 7, { pan: -0.2 });
            inst('lead', ts, 'bell', note(d, oct), nm === 'ascend' ? 0.16 : 0.11, s16 * 8, { pan: 0.24 });
            if (k === 0) inst('canon', ts + s16 * 4, 'glass', note(d + 4, oct - 1), 0.11, s16 * 8, { pan: 0.5, rev: 0.65 });
            if (nm === 'ascend' && k === 0) inst('lead', ts, 'chime', note(d, 3), 0.085, s16 * 9, { pan: -0.48, mineral: 0.06 });
          }
        },
      };
    },
  };
}
