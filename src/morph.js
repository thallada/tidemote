// A shape that morphs: the live annotations' stretches of the world (docs/annotations.md, Steadiness) drawn from a
// field that is eased toward what each look finds, frame by frame, and contoured afresh as it eases. So a shape grows,
// shrinks, splits and joins continuously however noisy the looks under it are: an island is born a point and swells,
// one that goes shrinks to a point, an edge never jumps when a look lands, and a square flickering about the level from
// look to look is averaged into a steady edge rather than blinking in and out. Pure.
//
// The field lives on a lattice fixed in the world (or in a frame that rides with a crowd): side `c`, point (i, j) at
// ((i + off) c, (j + off) c). Each look gives a target over some window of the lattice; it is normalized so the level
// is 0 (inside >= 0), the background (anywhere not given) -1, and clamped to [-1, HI], so a look whose level or scale
// differs from the last (a crowd's peak, the light's halfway) eases rather than jumps. The shown field follows the
// target through two exponential stages (a critically damped follow: no kink in its motion when a look lands). A new
// lattice side (the view's squares an octave coarser or finer, a crowd's radius changed) resamples what is shown onto
// the new lattice, so the shape carries on from where it was.
import { contours, smooth } from './contour.js';

const HI = 4;
const BG = -1;

export class Morph {
  /**
   * tau: each stage's time constant (s); off: where a lattice point sits in its square (0.5: square middles); passes:
   * Chaikin's corner cuts. While `on` is false (morph.on) the shape fades out (vis), keeping its field.
   */
  constructor({ tau = 0.35, off = 0, passes = 2 } = {}) {
    this.tau = tau; this.off = off; this.passes = passes;
    this.c = 0; this.i0 = 0; this.j0 = 0; this.nx = 0; this.ny = 0;
    this.goal = null; this.mid = null; this.shown = null; // target, the first stage, the second (what is drawn)
    this.on = true; this.vis = 0; this.fresh = true;
    this._loops = []; this._dirty = true;
  }

  /**
   * A look's field: values f (nx × ny, row by row) on lattice side c from lattice point (i0, j0); inside where
   * f >= level; `scale` how far from the level counts as wholly in or out (default: the field's own reach from it).
   * valid (optional, per value): where the look saw; elsewhere counts as background.
   */
  target(f, nx, ny, i0, j0, c, level, { scale = 0, valid = null } = {}) {
    if (!(nx > 0 && ny > 0 && c > 0)) return;
    if (!scale) { for (let k = 0; k < f.length; k++) if (!valid || valid[k]) scale = Math.max(scale, Math.abs(f[k] - level)); }
    scale = Math.max(scale, 1e-6);
    if (this.c && Math.abs(this.c - c) > 1e-9 * c) this._resample(c);
    this.c = c;
    // the window: what is kept and what this look gives (a margin so an edge about to grow has room)
    if (!this.shown) { this._alloc(i0, j0, nx, ny); }
    else {
      const a0 = Math.min(this.i0, i0), b0 = Math.min(this.j0, j0), a1 = Math.max(this.i0 + this.nx, i0 + nx), b1 = Math.max(this.j0 + this.ny, j0 + ny);
      if (a0 !== this.i0 || b0 !== this.j0 || a1 - a0 !== this.nx || b1 - b0 !== this.ny) this._grow(a0, b0, a1 - a0, b1 - b0);
    }
    const G = this.goal;
    G.fill(BG);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (valid && !valid[k]) continue;
      const u = (f[k] - level) / scale;
      G[(j + j0 - this.j0) * this.nx + (i + i0 - this.i0)] = u < BG ? BG : u > HI ? HI : u;
    }
    // the first look is shown as found (the note fades in with it)
    if (this.fresh) { this.fresh = false; this.mid.set(G); this.shown.set(G); }
    this._dirty = true;
  }

  /** Eased toward the target over dt seconds; true when what is shown changed. */
  step(dt) {
    this.vis += ((this.on ? 1 : 0) - this.vis) * (1 - Math.exp(-Math.max(0, dt) / 0.25));
    if (this.on && this.vis > 0.999) this.vis = 1;
    if (!this.on && this.vis < 0.001) this.vis = 0;
    if (!this.shown || !(dt > 0)) return false;
    const a = 1 - Math.exp(-dt / this.tau), G = this.goal, M = this.mid, S = this.shown;
    let moved = 0;
    for (let k = 0; k < S.length; k++) {
      const m = M[k] + (G[k] - M[k]) * a, s = S[k] + (m - S[k]) * a;
      moved = Math.max(moved, Math.abs(s - S[k]));
      M[k] = m; S[k] = s;
    }
    if (moved > 1e-4) this._dirty = true;
    // (the window shrunk back to what still matters now and then: rows and columns wholly background on both stages)
    if (this._dirty && this.nx * this.ny > 64) this._trim();
    return this._dirty;
  }

  /** Whether the shown field has changed since its loops were last traced. */
  get dirty() { return this._dirty; }

  /** The loops as last traced (loops() traces them again). */
  get shownLoops() { return this._loops; }

  /** The loops where the shown field crosses the level, in world units (or the riding frame's). */
  loops() {
    if (!this._dirty) return this._loops;
    this._dirty = false;
    if (!this.shown) return (this._loops = []);
    const { c, off, i0, j0 } = this;
    this._loops = contours(this.shown, this.nx, this.ny, 0).map((L) => smooth(L, this.passes, (x, y) => [(x + i0 + off) * c, (y + j0 + off) * c]));
    return this._loops;
  }

  _alloc(i0, j0, nx, ny) {
    this.i0 = i0; this.j0 = j0; this.nx = nx; this.ny = ny;
    const n = nx * ny;
    this.goal = new Float32Array(n).fill(BG); this.mid = new Float32Array(n).fill(BG); this.shown = new Float32Array(n).fill(BG);
  }

  _grow(i0, j0, nx, ny) {
    const old = { i0: this.i0, j0: this.j0, nx: this.nx, ny: this.ny, mid: this.mid, shown: this.shown };
    this._alloc(i0, j0, nx, ny);
    for (let j = 0; j < old.ny; j++) for (let i = 0; i < old.nx; i++) {
      const k = (j + old.j0 - j0) * nx + (i + old.i0 - i0), q = j * old.nx + i;
      this.mid[k] = old.mid[q]; this.shown[k] = old.shown[q];
    }
  }

  _trim() {
    const { nx, ny, mid, shown, goal } = this, live = (k) => goal[k] > BG + 1e-3 || mid[k] > BG + 1e-3 || shown[k] > BG + 1e-3;
    let a0 = nx, a1 = -1, b0 = ny, b1 = -1;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (live(j * nx + i)) { if (i < a0) a0 = i; if (i > a1) a1 = i; if (j < b0) b0 = j; if (j > b1) b1 = j; }
    if (a1 < 0) { a0 = a1 = b0 = b1 = 0; }
    // (a margin of one, so an edge's crossing with the background stays where it was)
    a0 = Math.max(0, a0 - 1); b0 = Math.max(0, b0 - 1); a1 = Math.min(nx - 1, a1 + 1); b1 = Math.min(ny - 1, b1 + 1);
    const w = a1 - a0 + 1, h = b1 - b0 + 1;
    if (w * h > 0.6 * nx * ny) return;
    const old = { goal, mid, shown };
    const i0 = this.i0 + a0, j0 = this.j0 + b0;
    this._alloc(i0, j0, w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const q = (j + b0) * nx + (i + a0), k = j * w + i;
      this.goal[k] = old.goal[q]; this.mid[k] = old.mid[q]; this.shown[k] = old.shown[q];
    }
  }

  // what is shown carried onto a lattice of side c (bilinear, the background beyond the window)
  _resample(c) {
    if (!this.shown) return;
    const o = this.c, off = this.off, { i0, j0, nx, ny } = this;
    const x0 = (i0 + off) * o, y0 = (j0 + off) * o, x1 = (i0 + nx - 1 + off) * o, y1 = (j0 + ny - 1 + off) * o;
    const a0 = Math.floor(x0 / c - off) - 1, b0 = Math.floor(y0 / c - off) - 1, a1 = Math.ceil(x1 / c - off) + 1, b1 = Math.ceil(y1 / c - off) + 1;
    const w = a1 - a0 + 1, h = b1 - b0 + 1;
    if (!(w > 0 && h > 0 && w * h <= 1e6)) { this.shown = null; this.fresh = true; return; }
    const sample = (F, x, y) => {
      const u = x / o - off - i0, v = y / o - off - j0, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
      const at = (p, q) => (p < 0 || q < 0 || p >= nx || q >= ny ? BG : F[q * nx + p]);
      return (at(i, j) * (1 - fu) + at(i + 1, j) * fu) * (1 - fv) + (at(i, j + 1) * (1 - fu) + at(i + 1, j + 1) * fu) * fv;
    };
    const mid = this.mid, shown = this.shown, goal = this.goal;
    this.c = c;
    this._alloc(a0, b0, w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = (i + a0 + off) * c, y = (j + b0 + off) * c, k = j * w + i;
      this.mid[k] = sample(mid, x, y); this.shown[k] = sample(shown, x, y); this.goal[k] = sample(goal, x, y);
    }
  }
}
