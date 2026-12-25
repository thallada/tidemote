// The census chart's bands (charts.js drawLiving), drawn by the pixel instead of as one path a species: a world days old
// has charted tens of thousands of species, most of them a band thinner than a pixel, and a path each took a third of a
// second. Here a drawing costs its columns and the bands that cross each. The picture is the paths' own: a band covers a
// pixel by the area it has in it and is laid over the ones below it in turn, dark seams between neighbors and all, or none
// where the browser's canvas leaves none (charts.js seams; a GPU that samples a path's edges, as Chrome's does, speckles
// too). Pure, no canvas (test/bands.test.js).

/**
 * A history sample's species in the stack's order (by serial) as columns: k their serials, under[q] the cells below band q
 * (under[k.length] the whole stack), col their packed colors where known (on record). Kept with the sample: none of it
 * changes once the sample is taken.
 */
const rows = new WeakMap();
export function bandRow(s, reg) {
  let r = rows.get(s);
  if (!r) {
    let sp = s.sp;
    for (let q = 1; q < sp.length; q++) if (sp[q][0] < sp[q - 1][0]) { sp = sp.slice().sort((a, b) => a[0] - b[0]); break; }
    const n = sp.length, k = new Float64Array(n), under = new Float64Array(n + 1), col = new Uint32Array(n), known = new Uint8Array(n);
    for (let q = 0; q < n; q++) {
      const g = reg.get(sp[q][0]);
      k[q] = sp[q][0]; under[q + 1] = under[q] + sp[q][1];
      if (g) { col[q] = g.genome.col; known[q] = 1; }
    }
    rows.set(s, (r = { k, under, col, known, was: null, fresh: 0 }));
  }
  return r;
}

const NONE = [];
/** About how many species rows have charted (one that lapsed and thrived again counts twice). */
export function charted(rows) {
  let n = 0, was = NONE;
  for (const r of rows) {
    // (each row's newcomers are counted once against the row before it, until the history is thinned)
    if (r.was !== was) {
      r.was = was; r.fresh = 0;
      for (let q = 0, p = 0; q < r.k.length; q++) { while (p < was.length && was[p] < r.k[q]) p++; if (was[p] !== r.k[q]) r.fresh++; }
    }
    n += r.fresh;
    was = r.k;
  }
  return n;
}

// the integral from 0 to z of clamp(t, 0, 1)
const ramp = (z) => (z <= 0 ? 0 : z < 1 ? (z * z) / 2 : z - 0.5);

/**
 * The bands of rows (bandRow, one a sample, evenly spaced from x0 to x1) as an image: { x, y, w, h, data } (RGBA, straight
 * alpha) in the pixels that x0, x1, y0 (the baseline) and per (pixels a cell) are in. top: the highest pixel drawn.
 * hot: the serial that stands out, or null. seams: neighbors that share a pixel let the ground show through it, as separate
 * antialiased paths do; without them they fill it between them.
 */
export function fillBands(rows, { x0, x1, y0, per, top, hot = null, seams = true }) {
  const n = rows.length, X = Math.floor(x0), Y = Math.floor(top), w = Math.ceil(x1) - X, h = Math.ceil(y0) - Y, foot = Math.ceil(y0) - y0;
  const data = new Uint8ClampedArray(w * h * 4);
  // a column being drawn, from the bottom up: each pixel's color (premultiplied) and alpha
  const R = new Float64Array(h), G = new Float64Array(h), B = new Float64Array(h), A = new Float64Array(h);
  // how much of each pixel of the column lies below the band's lower edge (under) and its upper one (over): all of it
  // under row lo, none from row hi up
  let under = new Float64Array(h), over = new Float64Array(h);
  // the samples a column spans: where each is in its species, how high the stack stands there, and the column's cut
  // points between them
  const at = new Int32Array(n), sum = new Float64Array(n);
  const step = (n - 1) / (x1 - x0);
  for (let c = 0; c < w; c++) {
    const u0 = Math.max(0, (X + c - x0) * step), u1 = Math.min(n - 1, (X + c + 1 - x0) * step);
    const i0 = Math.min(n - 2, Math.floor(u0)), i1 = Math.max(i0 + 1, Math.ceil(u1 - 1e-9)), f0 = u0 - i0, f1 = u1 - (i1 - 1);
    R.fill(0); G.fill(0); B.fill(0); A.fill(0);
    let peak = -1;
    for (let i = i0; i <= i1; i++) { at[i] = 0; sum[i] = foot; }
    // the lower edge of the first band: the baseline
    let lo = 0, hi = foot > 0 ? 1 : 0;
    const cut = (u1 - u0) / step; // the column's share within the plot
    if (hi) under[0] = foot * cut;
    for (;;) {
      let key = Infinity;
      for (let i = i0; i <= i1; i++) { const r = rows[i]; if (at[i] < r.k.length && r.k[at[i]] < key) key = r.k[at[i]]; }
      if (key === Infinity) break;
      let col = 0, known = 0;
      for (let i = i0; i <= i1; i++) {
        const r = rows[i], q = at[i];
        if (q < r.k.length && r.k[q] === key) { sum[i] = foot + r.under[q + 1] * per; at[i]++; col = r.col[q]; known = r.known[q]; }
      }
      // the band's upper edge
      let e0 = sum[i0] + (sum[i0 + 1] - sum[i0]) * f0, min = e0, max = e0;
      for (let i = i0 + 1; i <= i1; i++) { const e = i < i1 ? sum[i] : sum[i - 1] + (sum[i] - sum[i - 1]) * f1; if (e < min) min = e; if (e > max) max = e; }
      const nlo = Math.min(h, Math.floor(min)), nhi = Math.min(h, Math.ceil(max));
      for (let r = nlo; r < nhi; r++) over[r] = 0;
      for (let i = i0; i < i1; i++) {
        const a = i === i0 ? f0 : 0, b = i === i1 - 1 ? f1 : 1, wide = (b - a) / step, e1 = i === i1 - 1 ? sum[i] + (sum[i + 1] - sum[i]) * f1 : sum[i + 1];
        const s = Math.min(e0, e1), t = Math.max(e0, e1), rise = t - s;
        const from = Math.min(h, Math.floor(s)), to = Math.min(h, Math.ceil(t));
        for (let r = nlo; r < from; r++) over[r] += wide;
        if (to - from <= 1) { if (from < to) over[from] += wide * ((s + t) / 2 - from); }
        else {
          // a slope: the pixels it crosses whole hold a share falling evenly, the ones at its ends the corner of it they have
          const g = wide / rise, last = to - 1;
          over[from] += g * (ramp(t - from) - ramp(s - from));
          for (let r = from + 1; r < last; r++) over[r] += g * (t - r - 0.5);
          over[last] += g * ramp(t - last);
        }
        e0 = e1;
      }
      const dim = hot == null || hot === key ? 0.9 : 0.35;
      const cr = known ? Math.round((col & 255) * dim) : 255, cg = known ? Math.round(((col >>> 8) & 255) * dim) : 200, cb = known ? Math.round(((col >>> 16) & 255) * dim) : 140, ca = known ? 1 : dim * 0.9;
      for (let r = lo; r < nhi; r++) {
        const v = (r < nlo ? cut : over[r]) - (r < hi ? under[r] : 0);
        if (v <= 0) continue;
        const a = v * ca, z = seams ? 1 - a : 1;
        R[r] = R[r] * z + cr * a; G[r] = G[r] * z + cg * a; B[r] = B[r] * z + cb * a; A[r] = A[r] * z + a;
        if (r > peak) peak = r;
      }
      const o = under; under = over; over = o; lo = nlo; hi = nhi;
    }
    for (let r = 0; r <= peak; r++) {
      const a = A[r], o = ((h - 1 - r) * w + c) * 4;
      if (a > 0) { data[o] = R[r] / a; data[o + 1] = G[r] / a; data[o + 2] = B[r] / a; data[o + 3] = a * 255; }
    }
  }
  return { x: X, y: Y, w, h, data };
}
