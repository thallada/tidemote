// Shared composition helpers for Tidemote promo track and ambient interludes.
export const midicps = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;

export function makeSections(spec) {
  let at = 0;
  const sections = spec.map(([name, bars, b0, b1]) => {
    const s = { name, bar: at, bars, b0, b1 };
    at += bars;
    return s;
  });
  const secOf = (bar) => sections.find((s) => bar >= s.bar && bar < s.bar + s.bars) || sections[sections.length - 1];
  return { sections, bars: at, secOf };
}

export function makeHelpers(c, d2m) {
  const note = (deg, oct = 0) => d2m(c.pivot + deg, c.root, c.scale) + 12 * oct;
  const play = (layer, t, def, p) => {
    c.at(t, def, p);
    c.events?.push([+t.toFixed(4), layer, def, +(p.amp ?? 0).toFixed(3)]);
  };
  const inst = (layer, t, def, m, amp, len, x = {}) => {
    const f = midicps(m);
    const base = {
      piano: { freq: f, amp: amp * 0.9, dec: 2.2 + len * 2.2, felt: 0.62, rev: 0.42, dly: 0.14 },
      bell: { freq: f, amp: amp * 0.42, dec: 2.2 + len * 1.4, bright: 0.52, depth: 0.16, rev: 0.48, dly: 0.22 },
      chime: { freq: f, amp: amp * 0.45, dec: 1.8 + len * 1.2, bright: 0.62, mineral: 0.10, rev: 0.55, dly: 0.24 },
      halo: { freq: f, amp: amp * 0.38, atk: Math.max(0.5, len * 0.4), sus: len * 0.45, rel: Math.max(1.2, len * 0.6), bright: 0.55, grit: 0.14, rev: 0.68, dly: 0.14 },
      strings: { freq: f, amp: amp * 0.42, atk: Math.max(0.2, len * 0.35), sus: len * 0.5, rel: Math.max(1.0, len * 0.5), bright: 0.55, rev: 0.45 },
      glass: { freq: f, amp: amp * 0.48, atk: 0.04, sus: len * 0.65, rel: 0.8 + len, bright: 0.62, rev: 0.55, dly: 0.2 },
      breath: { freq: f, amp: amp * 0.55, atk: Math.max(0.15, len * 0.35), sus: len * 0.4, rel: 0.8 + len, bright: 0.42, glide: 0.02, rev: 0.5, dly: 0.14 },
      vibe: { freq: f, amp: amp * 0.85, dec: 0.8 + len * 1.2, bright: 0.6, depth: 0.24, rev: 0.42, dly: 0.22 },
      tine: { freq: f, amp: amp * 0.48, dec: 0.5 + len * 0.8, bright: 0.52, rev: 0.38, dly: 0.22 },
      pluck: { freq: f, amp: amp * 0.65, dec: 0.45 + len * 0.6, bright: 0.55, coef: 0.3, rev: 0.35, dly: 0.22 },
      cplx: { freq: f, amp: amp * 0.5, ratio: 2, index: 1.1, fold: 1.1, dec: 0.18 + len * 0.5, bright: 0.6, rev: 0.32, dly: 0.24 },
      wood: { freq: f, amp: amp * 0.65, dec: 0.28, bright: 0.45, rev: 0.28, dly: 0.12 },
    }[def];
    play(layer, t, def, { ...base, ...x });
  };
  const wake = (t, p0, p1, deg = 0, amp = 0.11, beat = 13) => play('fx', t, 'wake', {
    dur: 0.58, amp, beat, harm: 0.38,
    f1: midicps(note(deg, 1)), f2: midicps(note(deg + 4, 1)),
    pan: p0, pan1: p1, panDur: 0.58, itd: p0 * 0.0003, rev: 0.45, dly: 0.08,
  });
  const sparkle = (t, s16, count = 4, baseDeg = 0, amp = 0.032) => {
    for (let j = 0; j < count; j++) {
      play('fx', t + j * s16 * 0.75, 'glint', {
        freq: midicps(note(baseDeg + [0, 2, 4, 7, 9][j % 5], 3)),
        amp: amp * (1 - j * 0.12), dec: 0.45,
        pan: (j % 2 ? 1 : -1) * (0.25 + 0.15 * j), rev: 0.65, dly: 0.28,
      });
    }
  };
  return { note, play, inst, wake, sparkle };
}
