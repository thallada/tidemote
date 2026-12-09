// Contours: where a field crosses a level, as closed smooth loops (marching squares, then Chaikin's corner cutting).
// The live annotations draw stretches of the world with them (docs/annotations.md): water too warm, ice, light,
// stone, where a species or a crowd lies; organic shapes that follow what they mark rather than a grid's squares.
// Pure.

/**
 * The loops where field f (nx × ny values, row by row, a point each) crosses `level`, in the field's own coordinates
 * (x across, y down, a unit a point). Points outside the field count as below the level, so every loop closes.
 * Inside is where f >= level. Returns [[x, y], ...] loops.
 */
export function contours(f, nx, ny, level) {
  // (the field padded with a ring below the level, so no loop runs off its edge)
  const W = nx + 2, H = ny + 2, at = (i, j) => (i < 1 || j < 1 || i > nx || j > ny ? -Infinity : f[(j - 1) * nx + (i - 1)]);
  // an edge's crossing: horizontal edges (i, j)-(i+1, j) id 2(jW+i), vertical (i, j)-(i, j+1) id 2(jW+i)+1
  const cross = (id) => {
    const h = id % 2 === 0, k = id >> 1, i = k % W, j = Math.floor(k / W);
    const a = at(i, j), b = h ? at(i + 1, j) : at(i, j + 1);
    const t = a === -Infinity ? 1 - 1e-3 : b === -Infinity ? 1e-3 : (level - a) / (b - a);
    return h ? [i + t - 1, j - 1] : [i - 1, j + t - 1];
  };
  // each square's segments, as pairs of edge ids, oriented so the inside lies to their left (next[a] = b + 1, 0 none;
  // typed arrays rather than maps: a crowd's field is contoured every frame)
  const next = new Int32Array(2 * W * H), starts = [];
  const seg = (a, b) => { next[a] = b + 1; starts.push(a); };
  // (each row's corner flags from the last, so a square's four corners are read once)
  for (let j = 0; j < H - 1; j++) {
    let v0 = at(0, j), v3 = at(0, j + 1);
    for (let i = 0; i < W - 1; i++) {
      const v1 = at(i + 1, j), v2 = at(i + 1, j + 1);
      const c = (v0 >= level ? 1 : 0) | (v1 >= level ? 2 : 0) | (v2 >= level ? 4 : 0) | (v3 >= level ? 8 : 0);
      if (c !== 0 && c !== 15) {
        const T = 2 * (j * W + i), R = 2 * (j * W + i + 1) + 1, B = 2 * ((j + 1) * W + i), L = 2 * (j * W + i) + 1;
        switch (c) {
          case 1: seg(L, T); break;
          case 2: seg(T, R); break;
          case 3: seg(L, R); break;
          case 4: seg(R, B); break;
          case 5: { const mid = (v0 + v1 + v2 + v3) / 4; if (mid >= level) { seg(L, B); seg(R, T); } else { seg(L, T); seg(R, B); } break; }
          case 6: seg(T, B); break;
          case 7: seg(L, B); break;
          case 8: seg(B, L); break;
          case 9: seg(B, T); break;
          case 10: { const mid = (v0 + v1 + v2 + v3) / 4; if (mid >= level) { seg(T, L); seg(B, R); } else { seg(T, R); seg(B, L); } break; }
          case 11: seg(B, R); break;
          case 12: seg(R, L); break;
          case 13: seg(R, T); break;
          case 14: seg(T, L); break;
        }
      }
      v0 = v1; v3 = v2;
    }
  }
  // walked into loops
  const loops = [];
  for (const start of starts) {
    if (!next[start]) continue;
    const loop = [];
    let e = start;
    while (next[e]) { const n = next[e] - 1; next[e] = 0; loop.push(cross(e)); e = n; }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}

/**
 * A closed loop rounded by Chaikin's corner cutting, `n` times, each point then placed by `at(x, y)` (default as is).
 * (worked in flat arrays: a crowd's outlines are traced again every few frames, tens of thousands of points)
 */
export function smooth(loop, n = 2, at = null) {
  let m = loop.length, p = new Float64Array(2 * m);
  for (let i = 0; i < m; i++) { p[2 * i] = loop[i][0]; p[2 * i + 1] = loop[i][1]; }
  for (let k = 0; k < n; k++) {
    const q = new Float64Array(4 * m);
    for (let i = 0; i < m; i++) {
      const j = i + 1 === m ? 0 : i + 1, ax = p[2 * i], ay = p[2 * i + 1], bx = p[2 * j], by = p[2 * j + 1];
      q[4 * i] = 0.75 * ax + 0.25 * bx; q[4 * i + 1] = 0.75 * ay + 0.25 * by;
      q[4 * i + 2] = 0.25 * ax + 0.75 * bx; q[4 * i + 3] = 0.25 * ay + 0.75 * by;
    }
    p = q; m *= 2;
  }
  const out = new Array(m);
  for (let i = 0; i < m; i++) out[i] = at ? at(p[2 * i], p[2 * i + 1]) : [p[2 * i], p[2 * i + 1]];
  return out;
}

/** A loop's area (positive when it runs anticlockwise in x-right, y-down coordinates: around an inside). */
export function area(loop) {
  let s = 0;
  for (let i = 0; i < loop.length; i++) { const a = loop[i], b = loop[(i + 1) % loop.length]; s += a[0] * b[1] - b[0] * a[1]; }
  return s / 2;
}

/**
 * A closed loop with the points that lie within `tol` of the line through their neighbours left out (Douglas–Peucker,
 * the loop cut at its first point and the point farthest from it). Drawing costs by the point, and a smoothed outline
 * holds many more than its curve needs at the scale it is drawn.
 */
export function simplify(loop, tol) {
  const n = loop.length;
  if (n <= 4 || !(tol > 0)) return loop;
  let far = 0, fd = -1;
  for (let i = 1; i < n; i++) { const d = (loop[i][0] - loop[0][0]) ** 2 + (loop[i][1] - loop[0][1]) ** 2; if (d > fd) { fd = d; far = i; } }
  const keep = new Uint8Array(n), t2 = tol * tol;
  keep[0] = keep[far] = 1;
  // (each span between kept points, its farthest point from the chord kept while it lies past tol; the second span
  // wraps from the farthest point back to the first)
  const stack = [[0, far], [far, n]];
  while (stack.length) {
    const [a, b] = stack.pop();
    if (b - a < 2) continue;
    const A = loop[a], Bp = loop[b % n], dx = Bp[0] - A[0], dy = Bp[1] - A[1], L2 = dx * dx + dy * dy;
    let m = -1, md = t2;
    for (let i = a + 1; i < b; i++) {
      const P = loop[i];
      let d;
      if (L2 > 0) { const c = (P[0] - A[0]) * dy - (P[1] - A[1]) * dx; d = (c * c) / L2; } else d = (P[0] - A[0]) ** 2 + (P[1] - A[1]) ** 2;
      if (d > md) { md = d; m = i; }
    }
    if (m >= 0) { keep[m] = 1; stack.push([a, m], [m, b]); }
  }
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(loop[i]);
  return out.length >= 3 ? out : loop;
}
