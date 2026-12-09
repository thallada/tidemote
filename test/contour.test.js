import test from 'node:test';
import assert from 'node:assert/strict';
import { contours, smooth, area } from '../src/contour.js';

const field = (nx, ny, fn) => { const f = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f[j * nx + i] = fn(i, j); return f; };

test('a round hill gives one closed loop about its middle, at the level\'s radius', () => {
  const f = field(21, 21, (i, j) => 10 - Math.hypot(i - 10, j - 10));
  const loops = contours(f, 21, 21, 5);
  assert.equal(loops.length, 1);
  for (const [x, y] of loops[0]) assert.ok(Math.abs(Math.hypot(x - 10, y - 10) - 5) < 0.2);
  assert.ok(Math.abs(Math.abs(area(loops[0])) - Math.PI * 25) < 3);
});

test('two hills apart give two loops; one at the field\'s edge still closes', () => {
  const f = field(30, 12, (i, j) => Math.max(4 - Math.hypot(i - 6, j - 6), 4 - Math.hypot(i - 23, j - 6)));
  assert.equal(contours(f, 30, 12, 2).length, 2);
  const g = field(10, 10, (i, j) => 5 - Math.hypot(i, j));
  const loops = contours(g, 10, 10, 2);
  assert.equal(loops.length, 1);
  assert.ok(loops[0].length >= 4);
});

test('a ring gives its outer edge and its hole; smoothing keeps a loop closed and near', () => {
  const f = field(31, 31, (i, j) => { const d = Math.hypot(i - 15, j - 15); return d > 5 && d < 11 ? 1 : 0; });
  const loops = contours(f, 31, 31, 0.5);
  assert.equal(loops.length, 2);
  const s = smooth(loops[0], 2);
  assert.equal(s.length, loops[0].length * 4);
  assert.ok(Math.abs(Math.abs(area(s)) - Math.abs(area(loops[0]))) / Math.abs(area(loops[0])) < 0.1);
});

test('simplify keeps a smoothed circle within its tolerance with far fewer points', async () => {
  const { simplify } = await import('../src/contour.js');
  const L = Array.from({ length: 400 }, (_, i) => [50 * Math.cos((i / 400) * 2 * Math.PI), 50 * Math.sin((i / 400) * 2 * Math.PI)]);
  const S = simplify(L, 0.2);
  assert.ok(S.length < 80 && S.length >= 12, `${S.length} points`);
  // every original point lies within the tolerance (and a little) of the simplified loop's segments
  for (const p of L) {
    let best = Infinity;
    for (let i = 0; i < S.length; i++) {
      const a = S[i], b = S[(i + 1) % S.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
      best = Math.min(best, Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]));
    }
    assert.ok(best <= 0.21, `${best}`);
  }
});
