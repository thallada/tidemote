import test from 'node:test';
import assert from 'node:assert/strict';
import { bandRow, charted, fillBands } from '../src/bands.js';

const col = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
const reg = (cols) => new Map(Object.entries(cols).map(([k, c]) => [+k, { genome: { col: c } }]));
const at = (im, x, y) => [...im.data.slice((y * im.w + x) * 4, (y * im.w + x) * 4 + 4)];

test('a sample is stacked by serial, once', () => {
  const s = { sp: [[7, 5], [2, 3]] }, r = bandRow(s, reg({ 2: col(9, 0, 0) }));
  assert.deepEqual([...r.k], [2, 7]);
  assert.deepEqual([...r.under], [0, 3, 8]);
  assert.deepEqual([...r.known], [1, 0]);
  assert.equal(bandRow(s, reg({})), r);
  assert.deepEqual(s.sp, [[7, 5], [2, 3]]);
});

test('charted counts the species in the samples', () => {
  const rows = [[1, 2], [2, 3], [], [3, 9]].map((k) => bandRow({ sp: k.map((q) => [q, 1]) }, reg({})));
  assert.equal(charted(rows), 5); // (3 lapsed and came back)
  assert.equal(charted(rows), 5);
  assert.equal(charted([rows[0], rows[1], rows[3]]), 4); // thinned
});

test('bands fill their pixels, neighbors sharing one leave a seam, the one pointed at stands out', () => {
  const R = reg({ 1: col(200, 0, 0), 2: col(0, 100, 0) }), rows = [0, 1].map(() => bandRow({ sp: [[1, 1.5], [2, 1.5]] }, R));
  const box = { x0: 2, x1: 6, y0: 10, per: 1, top: 4 };
  const im = fillBands(rows, box);
  assert.deepEqual([im.x, im.y, im.w, im.h], [2, 4, 4, 6]);
  for (let x = 0; x < 4; x++) {
    assert.deepEqual(at(im, x, 5), [180, 0, 0, 255]);
    assert.deepEqual(at(im, x, 4), [60, 60, 0, 191]); // half of one, then half of the other over it: three quarters
    assert.deepEqual(at(im, x, 3), [0, 90, 0, 255]);
    assert.deepEqual(at(im, x, 2), [0, 0, 0, 0]);
  }
  assert.deepEqual(at(fillBands(rows, { ...box, seams: false }), 0, 4), [90, 45, 0, 255]); // half and half
  assert.deepEqual(at(fillBands(rows, { ...box, hot: 2 }), 0, 5), [70, 0, 0, 255]);
  assert.deepEqual(at(fillBands(rows, { ...box, hot: 2 }), 0, 3), [0, 90, 0, 255]);
  assert.deepEqual(at(fillBands([0, 1].map(() => bandRow({ sp: [[5, 2]] }, R)), box), 0, 5).map((v) => Math.round(v / 3)), [85, 67, 47, 69]); // not on record
});

test('the picture is each species\' polygon laid over the last, at any scale', () => {
  let s = 5; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const R = new Map(), n = 23, live = new Map(), hist = [];
  for (let i = 0, serial = 0; i < n; i++) {
    for (const k of [...live.keys()]) if (rnd() < 0.3) live.delete(k); else live.set(k, 1 + rnd() * 30);
    while (live.size < 9) { live.set(++serial, 1 + rnd() * 30); if (rnd() < 0.95) R.set(serial, { genome: { col: col(rnd() * 255, rnd() * 255, rnd() * 255) } }); }
    hist.push({ sp: [...live] });
  }
  const rows = hist.map((h) => bandRow(h, R)), serials = [...new Set(hist.flatMap((h) => h.sp.map((q) => q[0])))].sort((a, b) => a - b);
  for (const [x0, x1, y0, top] of [[3, 17, 24, 2], [3.75, 15.25, 23.4, 1.5], [0, 60, 20, 0]]) {
    const per = (y0 - top) / 290, im = fillBands(rows, { x0, x1, y0, per, top }), want = new Float64Array(im.w * im.h * 4);
    const N = 48; // each pixel's coverage, by slices
    for (const k of serials) {
      const c = R.get(k)?.genome.col, rgb = c == null ? [255, 200, 140] : [c & 255, (c >>> 8) & 255, (c >>> 16) & 255].map((v) => Math.round(v * 0.9)), op = c == null ? 0.81 : 1;
      const edge = rows.map((r) => { let q = 0; while (q < r.k.length && r.k[q] < k) q++; return [r.under[q], r.k[q] === k ? r.under[q + 1] : r.under[q]]; });
      for (let x = 0; x < im.w; x++) {
        const cov = new Float64Array(im.h);
        for (let z = 0; z < N; z++) {
          const u = ((im.x + x + (z + 0.5) / N - x0) / (x1 - x0)) * (n - 1);
          if (u < 0 || u > n - 1) continue;
          const i = Math.min(n - 2, Math.floor(u)), f = u - i, [lo, hi] = [0, 1].map((e) => y0 - (edge[i][e] * (1 - f) + edge[i + 1][e] * f) * per);
          for (let y = 0; y < im.h; y++) cov[y] += Math.max(0, Math.min(lo, im.y + y + 1) - Math.max(hi, im.y + y)) / N;
        }
        for (let y = 0; y < im.h; y++) { const o = (y * im.w + x) * 4, a = cov[y] * op; for (let q = 0; q < 4; q++) want[o + q] = want[o + q] * (1 - a) + (q < 3 ? rgb[q] : 1) * a; }
      }
    }
    let worst = 0;
    for (let o = 0; o < want.length; o += 4) {
      const a = im.data[o + 3] / 255;
      worst = Math.max(worst, 255 * Math.abs(a - want[o + 3]), ...[0, 1, 2].map((q) => Math.abs(im.data[o + q] * a - want[o + q])));
    }
    assert.ok(worst < 2.5, `${worst.toFixed(2)} of 255 off at ${x0}..${x1}`);
  }
});
