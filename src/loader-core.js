// Pure simulation and 2D canvas renderer for the intro's loading reticle, shared between
// the OffscreenCanvas worker (src/loader-worker.js) and the main-thread fallback (src/loader.js).

const C = {
  line: 'rgba(130, 205, 214, 0.22)', line2: 'rgba(150, 222, 230, 0.55)',
  ink2: '#a3bdbe', ink3: '#6f8a8c', sun: '#f1e3a0', sunLine: 'rgba(241, 227, 160, 0.5)',
  floater: '#e6f7f8', floaterRing: 'rgba(230, 247, 248, 0.45)',
};
const TAU = Math.PI * 2;
const SWEEP = 1.2; // radians of afterglow behind the sweep
// how the colony cells move: force to velocity (per second), velocity kept per frame, the most force a cell's
// neighbors add up to (a crowded colony otherwise kicks), and the fastest a cell goes (px a frame)
const GAIN = 10, DAMP = 0.88, FMAX = 0.72, VMAX = 1.75;
const COLONY_N = 118, FLOATER_N = 7;
const SENTINEL = '\uE000';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pad = (n, w) => String(Math.max(0, Math.round(n))).padStart(w, '0');
const fmt = (tpl, v) => tpl.replace(SENTINEL, String(v));

const font = (ctx) => { ctx.font = "500 9px Saira, 'Bahnschrift', sans-serif"; ctx.letterSpacing = '1.6px'; }; // i18n-ignore (a font)
function label(ctx, text, x, y, { color = C.ink3, align = 'left' } = {}) {
  font(ctx);
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color;
  ctx.fillText(text, x, y); // (its words are written in capitals)
}
function line(ctx, x0, y0, x1, y1, color = C.line) {
  ctx.strokeStyle = color; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
}
// corner brackets around a box: the HUD's lock
function brackets(ctx, x, y, w, h, len, color) {
  ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.beginPath();
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    ctx.moveTo(cx + dx * len, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * len);
  }
  ctx.stroke();
}

export function reticle(W, H, ctx, strings) {
  const { kinds: KINDS, words: W_TPL } = strings;
  const rnd = Math.random;
  const T = KINDS.length;
  const gap = 16;
  let wide = false, colW = 60, R = 60, cx = W / 2, cy = H / 2;

  const measureLayout = (w, h) => {
    const oldCx = cx, oldCy = cy, oldR = R;
    W = w; H = h;
    // The lens is centered with readouts either side. Narrow screens (phones) stack them a word to a line,
    // in columns as wide as their longest, and the lens gives up what room they still lack.
    wide = W >= 2 * (H / 2 - 16) + 220;
    font(ctx);
    const samples = [
      W_TPL.acquiring, W_TPL.specimen, fmt(W_TPL.cells, '00'), KINDS[1][2],
      fmt(W_TPL.size, '000'), W_TPL.field, fmt(W_TPL.lux, '00'), fmt(W_TPL.temp, '00.0'),
    ];
    colW = Math.max(...samples.map((x) => ctx.measureText(x).width));
    R = wide ? H / 2 - 16 : Math.max(36, Math.min(H / 2 - 16, W / 2 - gap - colW - 4));
    cx = W / 2; cy = H / 2;
    if (P && oldR > 0) {
      const s = R / oldR;
      for (const p of P) {
        p.x = cx + (p.x - oldCx) * s;
        p.y = cy + (p.y - oldCy) * s;
        if (p.trail) for (const pt of p.trail) { pt.x = cx + (pt.x - oldCx) * s; pt.y = cy + (pt.y - oldCy) * s; }
      }
      for (const g of glints) { g.x = cx + (g.x - oldCx) * s; g.y = cy + (g.y - oldCy) * s; }
    }
  };

  let P = null;
  const glints = [];
  measureLayout(W, H);

  // kin cling (colonies); other kinds attract or repel asymmetrically (lower MUTUAL) so colonies
  // actively chase, curve around and reshape one another rather than settling into static clumps
  const KIN = [0.45, 0.95], OTHER = [-0.7, 0.42];
  const MUTUAL = 0.35;
  const M = Array.from({ length: T }, (_, a) => Array.from({ length: T }, (_, b) => {
    const [lo, hi] = a === b ? KIN : OTHER;
    return lo + rnd() * (hi - lo);
  }));
  for (let a = 0; a < T; a++) for (let b = 0; b < a; b++) {
    const m = (M[a][b] + M[b][a]) / 2;
    M[a][b] += (m - M[a][b]) * MUTUAL; M[b][a] += (m - M[b][a]) * MUTUAL;
  }
  const Mt = M.map((r) => [...r]);

  P = Array.from({ length: COLONY_N + FLOATER_N }, (_, i) => {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * R * 0.88;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i < COLONY_N) return { x, y, vx: 0, vy: 0, t: i % T, floater: false, ph: rnd() * TAU };
    // floaters: independent wanderers that cruise through the field and bump into colonies instead of grouping up
    const ang = rnd() * TAU, spd = 0.72 + rnd() * 0.45;
    return {
      x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      t: i % T, floater: true, ang, turn: (rnd() - 0.5) * 1.4, spd, ph: rnd() * TAU,
      bumpAt: -9, trail: [],
    };
  });

  let lock = null, lockAt = -9, serial = Math.floor(rnd() * 900) + 100, mutAt = 0;
  const kinOf = (p) => P.filter((q) => !q.floater && q.t === p.t && Math.hypot(q.x - p.x, q.y - p.y) < 16);

  const step = (t, dt) => {
    const rr = 26;
    // colony cell forces (floaters ignore the attraction matrix so they never clump)
    for (let i = 0; i < COLONY_N; i++) {
      const p = P[i];
      let fx = 0, fy = 0;
      for (let j = 0; j < COLONY_N; j++) {
        if (i === j) continue;
        const q = P[j];
        const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
        if (d > rr || d < 1e-3) continue;
        const x = d / rr;
        // pushed apart up close, then drawn or pushed by the matrix, fading at the edge of reach
        const f = x < 0.25 ? x / 0.25 - 1 : M[p.t][q.t] * (1 - Math.abs(2 * x - 1.25) / 0.75);
        fx += (dx / d) * f; fy += (dy / d) * f;
      }
      const fm = Math.hypot(fx, fy);
      if (fm > FMAX) { fx *= FMAX / fm; fy *= FMAX / fm; }
      const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
      // the lens holds them: a wall that stiffens past its edge
      if (d > R * 0.8) { const k = (d - R * 0.8) / (R * 0.1); fx -= (dx / d) * k * k * 2; fy -= (dy / d) * k * k * 2; }
      // a slow swirl plus a gentle shifting eddy and subtle Brownian wiggle so colonies stay alive
      fx += (-dy / R) * 0.22 + Math.sin(t * 0.6 + p.y * 0.045 + p.ph) * 0.07;
      fy += (dx / R) * 0.22 + Math.cos(t * 0.55 + p.x * 0.045 + p.ph) * 0.07;
      p.vx = p.vx * DAMP + fx * GAIN * dt; p.vy = p.vy * DAMP + fy * GAIN * dt;
      const v = Math.hypot(p.vx, p.vy);
      if (v > VMAX) { p.vx *= VMAX / v; p.vy *= VMAX / v; }
    }

    // floaters: cruise with organic wandering steering, bounce off colony cells and jostle them on impact
    for (let i = COLONY_N; i < P.length; i++) {
      const p = P[i];
      p.turn = clamp(p.turn + (rnd() - 0.5) * 6.5 * dt, -2.4, 2.4);
      if (rnd() < dt * 0.55) p.turn = (rnd() - 0.5) * 3.0; // occasional tumble
      p.ang += (p.turn + Math.sin(t * 4.5 + p.ph) * 0.5) * dt;
      // steer gently back toward the lens interior near the rim so floaters keep crossing colonies
      const rx = p.x - cx, ry = p.y - cy, rd = Math.hypot(rx, ry);
      if (rd > R * 0.72) {
        const inward = Math.atan2(-ry, -rx);
        let diff = ((inward - p.ang + Math.PI) % TAU + TAU) % TAU - Math.PI;
        p.ang += diff * clamp((rd - R * 0.72) / (R * 0.2), 0, 1) * 4.5 * dt;
      }
      const tx = Math.cos(p.ang) * p.spd, ty = Math.sin(p.ang) * p.spd;
      p.vx += (tx - p.vx) * Math.min(1, dt * 4.2);
      p.vy += (ty - p.vy) * Math.min(1, dt * 4.2);

      // elastic bumps with colony cells (and other floaters): scatter colonies slightly and deflect the floater
      let hit = false, nxSum = 0, nySum = 0, hitX = 0, hitY = 0, hits = 0;
      for (let j = 0; j < P.length; j++) {
        if (i === j) continue;
        const q = P[j];
        const dx = p.x - q.x, dy = p.y - q.y;
        const bumpR = q.floater ? 10 : 8.5;
        if (Math.abs(dx) > bumpR || Math.abs(dy) > bumpR) continue;
        const d = Math.hypot(dx, dy);
        if (d >= bumpR || d < 1e-3) continue;
        const nx = dx / d, ny = dy / d, pen = 1 - d / bumpR;
        if (q.floater) {
          const kick = 0.55 * pen + 0.25;
          p.vx += nx * kick; p.vy += ny * kick;
          q.vx -= nx * kick; q.vy -= ny * kick;
        } else {
          // jostle the colony cell outward (with a slight tangential scatter so neat clusters ripple apart)
          const kick = 0.95 * pen + 0.55;
          q.vx -= nx * kick - ny * (p.turn * 0.08);
          q.vy -= ny * kick + nx * (p.turn * 0.08);
          const qv = Math.hypot(q.vx, q.vy);
          if (qv > VMAX * 1.35) { q.vx *= (VMAX * 1.35) / qv; q.vy *= (VMAX * 1.35) / qv; }
          nxSum += nx; nySum += ny; hitX += q.x; hitY += q.y; hits++;
        }
        hit = true;
      }
      if (hits) {
        const nm = Math.hypot(nxSum, nySum) || 1;
        const nx = nxSum / nm, ny = nySum / nm;
        // reflect/deflect floater away from the colony it bumped into
        const dot = p.vx * nx + p.vy * ny;
        if (dot < 0) {
          p.vx -= 1.65 * dot * nx;
          p.vy -= 1.65 * dot * ny;
        } else {
          p.vx += nx * 0.45;
          p.vy += ny * 0.45;
        }
        p.ang = Math.atan2(p.vy, p.vx) + (rnd() - 0.5) * 0.35;
        if (t - p.bumpAt > 0.2 && glints.length < 14) {
          p.bumpAt = t;
          glints.push({ x: (p.x + hitX / hits) * 0.5, y: (p.y + hitY / hits) * 0.5, t0: t, col: KINDS[p.t][0] });
        }
      } else if (hit) {
        p.ang = Math.atan2(p.vy, p.vx);
      }
      const v = Math.hypot(p.vx, p.vy);
      const maxFv = p.spd * 1.6;
      if (v > maxFv) { p.vx *= maxFv / v; p.vy *= maxFv / v; }
    }

    // the rules ease toward their mutated values rather than jump
    for (let a = 0; a < T; a++) for (let b = 0; b < T; b++) M[a][b] += (Mt[a][b] - M[a][b]) * Math.min(1, dt * 0.85);
    const fStep = dt * 30;
    for (const p of P) {
      if (p.floater) {
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 8) p.trail.shift();
        p.x += p.vx * fStep; p.y += p.vy * fStep;
      } else {
        p.x += p.vx; p.y += p.vy;
      }
      const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy), max = R * 0.94;
      if (d > max) {
        const nx = dx / d, ny = dy / d;
        p.x = cx + nx * max; p.y = cy + ny * max;
        if (p.floater) {
          const dot = p.vx * nx + p.vy * ny;
          if (dot > 0) { p.vx -= 1.8 * dot * nx; p.vy -= 1.8 * dot * ny; }
          p.ang = Math.atan2(p.vy, p.vx);
        } else {
          p.vx *= 0.5; p.vy *= 0.5;
        }
      }
    }
    // expire old bump ripples
    for (let i = glints.length - 1; i >= 0; i--) if (t - glints[i].t0 > 0.32) glints.splice(i, 1);
  };

  const draw = (t, dt) => {
    step(t, Math.min(dt, 0.05));
    // now and then the rules mutate a little, so colonies keep re-forming and chasing
    if (t - mutAt > 1.8) {
      mutAt = t;
      const a = Math.floor(rnd() * T), b = Math.floor(rnd() * T), [lo, hi] = a === b ? KIN : OTHER;
      const dm = (rnd() - 0.5) * 0.75;
      Mt[a][b] = clamp(Mt[a][b] + dm, lo, hi);
      if (a !== b) Mt[b][a] = clamp(Mt[b][a] + dm * MUTUAL, lo, hi);
    }
    // the lens, its sweep and afterglow
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, 'rgba(127, 214, 223, 0.05)'); g.addColorStop(1, 'rgba(127, 214, 223, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    const sa = t * 0.9;
    const cg = ctx.createConicGradient(sa - SWEEP, cx, cy);
    cg.addColorStop(0, 'rgba(127, 214, 223, 0)'); cg.addColorStop(SWEEP / TAU, 'rgba(127, 214, 223, 0.13)'); cg.addColorStop(SWEEP / TAU + 0.001, 'rgba(127, 214, 223, 0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    line(ctx, cx, cy, cx + Math.cos(sa) * R, cy + Math.sin(sa) * R, 'rgba(127, 214, 223, 0.45)');
    // rings, a turning dashed arc, the bezel's ticks, the center mark
    ctx.strokeStyle = C.line2; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = C.line; ctx.beginPath(); ctx.arc(cx, cy, R * 0.5, 0, TAU); ctx.stroke();
    ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.arc(cx, cy, R + 9, -t * 0.15, -t * 0.15 + TAU * 0.7); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * TAU, long = i % 6 === 0, r1 = R + (long ? 6 : 3);
      line(ctx, cx + Math.cos(a) * R, cy + Math.sin(a) * R, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, long ? C.line2 : C.line);
    }
    line(ctx, cx - 5, cy, cx + 5, cy, C.line2); line(ctx, cx, cy - 5, cx, cy + 5, C.line2);

    // bonds between colony kin close together, fading smoothly as they stretch apart
    ctx.lineWidth = 1;
    for (let i = 0; i < COLONY_N; i++) for (let j = i + 1; j < COLONY_N; j++) {
      const p = P[i], q = P[j];
      if (p.t !== q.t || Math.abs(p.x - q.x) > 12 || Math.abs(p.y - q.y) > 12) continue;
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d < 12) {
        ctx.globalAlpha = 0.42 * (1 - d / 12);
        ctx.strokeStyle = KINDS[p.t][0];
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
      }
    }

    // subtle contact ripples where floaters bumped into colonies
    for (const gl of glints) {
      const u = clamp((t - gl.t0) / 0.32, 0, 1);
      ctx.globalAlpha = (1 - u) * 0.42;
      ctx.strokeStyle = gl.col;
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(gl.x, gl.y, 2.2 + u * 6.5, 0, TAU); ctx.stroke();
    }

    // colony cells, brighter and subtly larger as the sweep passes
    for (let i = 0; i < COLONY_N; i++) {
      const p = P[i];
      const behind = (((sa - Math.atan2(p.y - cy, p.x - cx)) % TAU) + TAU) % TAU;
      const glow = behind < SWEEP ? 1 - behind / SWEEP : 0;
      ctx.globalAlpha = 0.55 + 0.45 * glow;
      ctx.fillStyle = KINDS[p.t][0];
      ctx.beginPath(); ctx.arc(p.x, p.y, 1.7 + 0.35 * glow, 0, TAU); ctx.fill();
    }

    // floater cells: delicate swimming wake + luminous core + crisp halo ring
    for (let i = COLONY_N; i < P.length; i++) {
      const p = P[i];
      const behind = (((sa - Math.atan2(p.y - cy, p.x - cx)) % TAU) + TAU) % TAU;
      const glow = behind < SWEEP ? 1 - behind / SWEEP : 0;
      if (p.trail.length > 1) {
        ctx.lineWidth = 1;
        for (let k = 1; k < p.trail.length; k++) {
          const a = p.trail[k - 1], b = p.trail[k];
          ctx.globalAlpha = (k / p.trail.length) * (0.22 + 0.18 * glow);
          ctx.strokeStyle = C.floater;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      ctx.globalAlpha = 0.26 + 0.30 * glow;
      ctx.strokeStyle = C.floaterRing;
      ctx.lineWidth = 0.85;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.4 + 0.4 * glow, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 0.78 + 0.22 * glow;
      ctx.fillStyle = C.floater;
      ctx.beginPath(); ctx.arc(p.x, p.y, 1.95 + 0.35 * glow, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;

    // every few seconds, lock onto another colony on the readout's side of the lens: never the one just locked (the
    // largest would win every time), one of the larger others at random (at least half the size of the largest)
    if (t - lockAt > 3.2 || (lock && lock.x < cx - R * 0.35)) {
      // (the colony just locked: its kind about where it lies, which a colony's far side lies within)
      const was = (p) => lock && p.t === lock.t && Math.hypot(p.x - lock.x, p.y - lock.y) < 40;
      const seen = new Set(), cands = [];
      for (let i = 0; i < COLONY_N; i++) {
        const p = P[i];
        if (p.x < cx - R * 0.15 || was(p) || seen.has(p)) continue;
        const kin = kinOf(p);
        if (kin.length < 2) continue;
        for (const q of kin) seen.add(q);
        cands.push({ p, n: kin.length });
      }
      const top = Math.max(0, ...cands.map((c) => c.n)), pool = cands.filter((c) => c.n >= top / 2);
      if (pool.length) { lock = pool[Math.floor(rnd() * pool.length)].p; lockAt = t; serial += 1 + Math.floor(rnd() * 40); }
      else if (lock && lock.x < cx - R * 0.35) lock = null;
    }
    const rx = cx + R + (wide ? 22 : gap), ry = cy - 22, lead = wide ? 76 : colW;
    if (lock) {
      const kin = kinOf(lock);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const q of kin) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
      // the brackets close in as the lock takes hold
      const k = clamp((t - lockAt) / 0.5, 0, 1), m = 4 + (1 - k) * 14;
      brackets(ctx, x0 - m, y0 - m, x1 - x0 + 2 * m, y1 - y0 + 2 * m, 4, C.sun);
      // the leader: from the brackets' right edge out past the bezel, then along to the readout
      const ex = x1 + m, ey = (y0 + y1) / 2, bx = cx + R + 12;
      ctx.strokeStyle = C.sunLine; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(Math.min(bx, rx - 2), ry); ctx.lineTo(rx + lead, ry); ctx.stroke();
      // its title above the leader, the rest below it a row apart
      const no = pad(serial, 4), rest = [fmt(W_TPL.cells, pad(kin.length, 2)), KINDS[lock.t][wide ? 1 : 2], fmt(W_TPL.size, pad(Math.hypot(x1 - x0, y1 - y0) * 6.6 + 12, 3))];
      label(ctx, k < 1 ? W_TPL.acquiring : wide ? fmt(W_TPL.specimenNo, no) : W_TPL.specimen, rx, ry - 5, { color: C.sun });
      if (!wide && k >= 1) label(ctx, fmt(W_TPL.no, no), rx, ry + 14, { color: C.sun });
      rest.forEach((s, i) => label(ctx, s, rx, ry + 14 * (i + (wide ? 1 : 2))));
    }
    // the field's readouts, mirroring the specimen's
    const lx = cx - R - (wide ? 22 : gap);
    label(ctx, W_TPL.field, lx, ry - 5, { align: 'right', color: C.ink2 });
    line(ctx, lx - (wide ? 72 : colW), ry, lx + (wide ? 8 : 2), ry);
    [fmt(W_TPL.count, P.length), fmt(W_TPL.temp, (14.6 + Math.sin(t * 0.3) * 0.4).toFixed(1)), fmt(W_TPL.lux, pad(18 + Math.sin(t * 0.2) * 3, 2))]
      .forEach((s, i) => label(ctx, s, lx, ry + 14 * (i + 1), { align: 'right' }));
  };

  draw.resize = measureLayout;
  return draw;
}

const nextTick = (fn) => (typeof requestAnimationFrame === 'function'
  ? requestAnimationFrame(fn)
  : setTimeout(() => fn(performance.now()), 33));
const cancelTick = (id) => (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(id) : clearTimeout(id));

/** Runs reticle() on an HTMLCanvasElement or OffscreenCanvas at 30 fps on the CPU. */
export function createRunner(canvas, strings, pace = 1) {
  const ctx = canvas?.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  let W = 0, H = 0, dpr = 1, draw = null, raf = 0, last = 0, prev = 0, t0 = null, stopped = false;

  const resize = (w, h, r) => {
    w = Math.round(w); h = Math.round(h);
    r = Math.min(r || 1, 2);
    if (w < 120 || h < 80) { W = 0; H = 0; return; }
    if (w === W && h === H && r === dpr && draw) return;
    W = w; H = h; dpr = r;
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (draw) draw.resize(W, H);
    else draw = reticle(W, H, ctx, strings);
  };

  const remeasure = () => { if (!stopped && draw && W >= 120 && H >= 80) draw.resize(W, H); };

  const frame = (now) => {
    if (stopped) return;
    raf = nextTick(frame);
    if (now - last < 1000 / 30 - 2) return;
    last = now;
    t0 ??= now;
    const t = ((now - t0) / 1000) * pace, dt = Math.min(0.1, t - prev);
    prev = t;
    if (!draw || W < 120 || H < 80) return;
    ctx.clearRect(0, 0, W, H);
    draw(t, dt);
  };

  raf = nextTick(frame);
  return {
    resize,
    remeasure,
    stop() { stopped = true; cancelTick(raf); },
  };
}
