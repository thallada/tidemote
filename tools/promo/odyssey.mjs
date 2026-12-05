// "The Spark" — 4K 60fps scripted single-take opening odyssey for Abyssal Bloom.
// Synced to tools/promo/track/song.mjs (events.json / times.json):
//   0.000s -  1.525s  ABYSS   Darkfield void with drifting suspension specks & lone center silt grain
//   1.525s (frame 90) SPARK   Initial bell: exact center silt grain sparks in-place into flagellated turquoise hero
//   3.400s (bar 1:0)  WAKE    First piano note: hero unfurls flagellum, glides past diverse drifting, cross-swimming,
//                             dormant-cyst & floating-husk life + gradual zoom-out
//  12.400s (bar 4:0)  REEF    Glides cleanly through natural seedMain bedrock outcrops & reef colonies
//  18.093s (bar 6:0)  EXIT    Banks smoothly beneath the 12-cell canyon-exit filament into open water
//  21.40s  - 29.40s   CHASE   ~7.5s relentless pursuit by sleek crimson predator swooping from off-screen upper-left;
//                             hero sprints & weaves S-curves, breaks free; predator peels downward-left & releases
//  30.00s  - 40.00s   BLOOM   Unobstructed shadow-free leftward sunlight lagoon -> identical turquoise daughters multiply
//  40.00s  - 55.36s   OCEAN   Thriving turquoise colony merges into the yellow Sea of Life swarm as zoom ramps up
//  56.00s  - 66.88s   REVEAL  Lush panoramic origin surroundings + C2 zoom-out cushions into a slow Southeast pan
//
// Run (Windows GPU Node):
//   WSL_INTEROP=/run/WSL/<sock> <win-node> tools/promo/odyssey.mjs \
//     --cache /mnt/d/tidemote-promo/_odyssey_cache --out /mnt/d/tidemote-promo/lib3/odyssey --scale 2 --crf 18 < /dev/null
import fs from 'node:fs';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { openOffline, winPath, cliArgs, S } from './olab.mjs';
import { readGenome, writeGenome, finalizeGenome, packUnorm, hsl2rgb } from '../../src/genome.js';
import { CYST, DEFAULT_K, FIRST_LIFE, G_WORDS, MAXK } from '../../src/shaders.js';

const toWin = (p) => process.platform === 'win32'
  ? (String(p).startsWith('/mnt/') ? winPath(p) : String(p).startsWith('/') ? '\\\\wsl.localhost\\Ubuntu' + String(p).replace(/\//g, '\\') : p)
  : p;

const v = {
  cache: '/mnt/d/tidemote-promo/_odyssey_cache',
  out: '/mnt/d/tidemote-promo/lib3/odyssey',
  name: 'spark_odyssey',
  html: 'dist/tidemote.html',
  vw: 1920,
  vh: 1080,
  scale: 1,
  crf: 20,
  secs: 66.88, // Ends cleanly on bar 25:0 (66.877s, strong kick 0K) after a lush ~6.5s full-world SE pan!
  spotIdx: 0,
  xsea: 152,
  ysea: 86,
  ...cliArgs(),
};

fs.mkdirSync(toWin(v.out), { recursive: true });
const log = (...a) => console.error(`[odyssey]`, ...a);

// ============================================================================
// 1. LOAD CACHED MATURE 1M-PARTICLE WORLD & SCULPT THE LIVING CORRIDOR ON CPU
// ============================================================================
const cacheMeta = JSON.parse(fs.readFileSync(toWin(`${v.cache}/state_meta.json`), 'utf8'));
const cpu = structuredClone(cacheMeta.cpu);
const [W, H] = cpu.grid;
const N = cpu.count;
log(`Loaded cache: N=${N}, grid=${W}x${H}, temp=${cpu.temp.toFixed(1)}C, species=${cacheMeta.info?.species}`);

const gpuBufs = {};
for (const k of Object.keys(cacheMeta.sizes)) {
  gpuBufs[k] = fs.readFileSync(toWin(`${v.cache}/gpu_${k}.bin`));
}

const pU32 = new Uint32Array(gpuBufs.parts.buffer, gpuBufs.parts.byteOffset, gpuBufs.parts.byteLength / 4);
const pF32 = new Float32Array(gpuBufs.parts.buffer, gpuBufs.parts.byteOffset, gpuBufs.parts.byteLength / 4);
const iU32 = new Uint32Array(gpuBufs.intent.buffer, gpuBufs.intent.byteOffset, gpuBufs.intent.byteLength / 4);
const gU32 = new Uint32Array(gpuBufs.genomes.buffer, gpuBufs.genomes.byteOffset, gpuBufs.genomes.byteLength / 4);
const gF32 = new Float32Array(gpuBufs.genomes.buffer, gpuBufs.genomes.byteOffset, gpuBufs.genomes.byteLength / 4);
const lU32 = new Uint32Array(gpuBufs.ledger.buffer, gpuBufs.ledger.byteOffset, gpuBufs.ledger.byteLength / 4);

const wrap = (x, L) => ((x % L) + L) % L;
const wrapD = (d, L) => d - L * Math.round(d / L);
const dist2 = (ax, ay, bx, by) => { const dx = wrapD(ax - bx, W), dy = wrapD(ay - by, H); return dx * dx + dy * dy; };
const dist = (ax, ay, bx, by) => Math.sqrt(dist2(ax, ay, bx, by));

const seaSpot = cacheMeta.topSpots[+v.spotIdx] || [W * 0.5, H * 0.5];
const xSea = v.xsea != null ? +v.xsea : seaSpot[0];
const ySea = v.ysea != null ? +v.ysea : seaSpot[1];

// Hero Journey Path P(s) for s in [0, 38] world units:
// Starts 30.5 units west-southwest of the lush Sea of Life heart, curving gracefully into it!
const x0 = wrap(xSea - 30.5, W);
const y0 = wrap(ySea + 3.6, H);
function pathPt(s) {
  const x = wrap(x0 + s, W);
  const y = wrap(y0 - 0.11 * s + 0.95 * Math.sin(s * 0.22) - 0.25 * Math.sin(s * 0.48), H);
  return [x, y];
}
function pathTan(s) {
  const a = pathPt(s - 0.05), b = pathPt(s + 0.05);
  const dx = wrapD(b[0] - a[0], W), dy = wrapD(b[1] - a[1], H);
  const l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
}
function pathNorm(s) { const [tx, ty] = pathTan(s); return [-ty, tx]; }
function pathOffset(s, dn) {
  const [px, py] = pathPt(s);
  const [nx, ny] = pathNorm(s);
  return [wrap(px + nx * dn, W), wrap(py + ny * dn, H)];
}
function projectToPath(x, y) {
  const dx0 = wrapD(x - x0, W);
  const dy0 = wrapD(y - y0, H);
  if (dx0 < -7 || dx0 > 40 || Math.abs(dy0) > 13) return null;
  const s = Math.max(-5, Math.min(38, dx0));
  const [px, py] = pathPt(s);
  return { s, d: dist(x, y, px, py) };
}

const worldGenomes = new Map();
for (let slot = FIRST_LIFE; slot < MAXK; slot++) {
  const g = readGenome(gU32, gF32, slot);
  if (g.serial > 0) worldGenomes.set(slot, g);
}
const isPredator = (slot) => { const g = worldGenomes.get(slot); return g && g.dFlesh > 0.25 && g.photo < 0.4; };
const isJelly = (slot) => { const g = worldGenomes.get(slot); return g && g.photo > 0.55 && (g.jelly || 0) >= 0.5; };
const isReef = (slot) => { const g = worldGenomes.get(slot); return g && g.photo > 0.55 && (g.calcify || 0) > 0.2; };

let rngState = 0x51a9c37d;
const rnd = () => {
  rngState = (rngState + 0x6d2b79f5) >>> 0;
  let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// 1A. Collect intact bonded colonies from FAR AWAY (> 45 u) via index union-find on intent.z/w
const NONE = 0xffffffff;
const par = new Int32Array(N);
for (let i = 0; i < N; i++) par[i] = i;
const ufFind = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
for (let i = 0; i < N; i++) {
  const k = pU32[i * 10 + 4];
  if (k < FIRST_LIFE) continue;
  for (let b = 2; b <= 3; b++) {
    const j = iU32[i * 4 + b];
    if (j === NONE || j >= N || j === i) continue;
    if (pU32[j * 10 + 4] !== k) continue;
    const ra = ufFind(i), rb = ufFind(j);
    if (ra !== rb) par[ra] = rb;
  }
}
const bodyMap = new Map();
for (let i = 0; i < N; i++) {
  const o = i * 10;
  const k = pU32[o + 4];
  if (k < FIRST_LIFE || isPredator(k)) continue;
  const b1 = iU32[i * 4 + 2], b2 = iU32[i * 4 + 3];
  const r = ufFind(i);
  if (r === i && b1 === NONE && b2 === NONE) continue;
  let arr = bodyMap.get(r);
  if (!arr) bodyMap.set(r, (arr = []));
  arr.push(i);
}
const bodies = [];
for (const cells of bodyMap.values()) {
  if (cells.length < 6 || cells.length > 36) continue;
  const o0 = cells[0] * 10;
  if (dist(pF32[o0], pF32[o0 + 1], x0 + 16, y0) <= 45) continue;
  const kind = pU32[o0 + 4];
  const g = worldGenomes.get(kind);
  // Compute PCA bounding elongation (span, aspect, angle) so we can pick a true luminous filament organism!
  const xRef = pF32[o0], yRef = pF32[o0 + 1];
  let mx = 0, my = 0;
  const pts = cells.map((idx) => {
    const dx = wrapD(pF32[idx * 10] - xRef, W);
    const dy = wrapD(pF32[idx * 10 + 1] - yRef, H);
    mx += dx; my += dy;
    return [dx, dy];
  });
  mx /= cells.length; my /= cells.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const [dx, dy] of pts) {
    const vx = dx - mx, vy = dy - my;
    sxx += vx * vx; syy += vy * vy; sxy += vx * vy;
  }
  const tr = sxx + syy;
  const disc = Math.sqrt(Math.max(0, (sxx - syy) * (sxx - syy) + 4 * sxy * sxy));
  const l1 = Math.max(1e-6, 0.5 * (tr + disc));
  const l2 = Math.max(1e-6, 0.5 * (tr - disc));
  const aspect = Math.sqrt(l1 / l2);
  const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const ca = Math.cos(angle), sa = Math.sin(angle);
  let minP = Infinity, maxP = -Infinity;
  for (const [dx, dy] of pts) {
    const p = (dx - mx) * ca + (dy - my) * sa;
    if (p < minP) minP = p;
    if (p > maxP) maxP = p;
  }
  const span = maxP - minP;
  const beatAmp = g?.beat?.[0] ?? 0;
  bodies.push({
    kind, cells, jelly: isJelly(kind), reef: isReef(kind),
    hue: g?.hue ?? 0, sat: g?.sat ?? 0, lum: g?.lum ?? 0, size: g?.size ?? 1,
    span, aspect, angle, calm: beatAmp < 0.08 && (g?.swim ?? 0) < 0.65,
  });
}
log(`Found ${bodies.length} intact transplantable bodies (jellies: ${bodies.filter((b) => b.jelly).length}, reefs: ${bodies.filter((b) => b.reef).length}, filaments: ${bodies.filter((b) => b.aspect >= 2.2 && b.span >= 0.65).length})`);

// 1B. Clear the scenic corridor cleanly & gather spare silt
const SILT_COL = packUnorm(0.3, 0.34, 0.46, 1.0);
const FRAM_COL = packUnorm(0.84, 0.72, 0.42, 1.0);
const spareSilt = [];
let clearedCells = 0, clearedStones = 0;
const resetToSilt = (i) => {
  const o = i * 10;
  const k = pU32[o + 4];
  if (k >= FIRST_LIFE) clearedCells++; else if (k === 3) clearedStones++;
  pU32[o + 4] = 0; pF32[o + 5] = 0; pU32[o + 8] = SILT_COL; pU32[o + 9] = 0;
  pF32[o + 2] = 0; pF32[o + 3] = 0;
  iU32[i * 4 + 0] = 0; iU32[i * 4 + 1] = 0; iU32[i * 4 + 2] = NONE; iU32[i * 4 + 3] = NONE;
};

for (let i = 0; i < N; i++) {
  const o = i * 10;
  const x = pF32[o], y = pF32[o + 1];
  const k = pU32[o + 4];
  const pr = projectToPath(x, y);
  if (!pr) continue;
  const { s, d } = pr;

  // Tight close-up clearances so surrounding native ecosystems thrive right outside the zoomed-in frame
  // (eliminates the barren origin patch visible on the grand 50s -> 66.88s world zoom-out!).
  // Void pocket (s < 2.2): clear only d < 2.1 + neat 0.16 u halo immediately around (x0, y0)
  if (s < 2.2 && d < 2.1) {
    if (k !== 0) resetToSilt(i);
    if (dist(x, y, x0, y0) < 0.16) {
      // Gently push nearby silt slightly outside the 0.16 u halo so the single central spark grain reads unmistakably!
      pF32[o] = wrap(x0 - 0.35 - rnd() * 0.4, W);
      pF32[o + 1] = wrap(y0 + (rnd() - 0.5) * 0.8, H);
    }
    continue;
  }
  // Sculpted corridor (Lead-up + Reef + Filament + Gallery, s in [2.2, 12.2]): tight channel d < 2.3
  if (s >= 2.2 && s < 12.2 && d < 2.3) {
    if (k !== 0) resetToSilt(i);
    if (rnd() < 0.35) spareSilt.push(i);
    continue;
  }
  // Open-water Predator Chase (s in [12.2, 19.0]): clean arena d < 4.4
  if (s >= 12.2 && s < 19.0) {
    if ((d < 4.4 && k >= FIRST_LIFE) || (d < 2.8 && k === 3)) {
      resetToSilt(i);
    }
    continue;
  }
  // Unobstructed Sunlit Nursery Lagoon (s in [19.0, 26.8]):
  // Clear ALL cells within d < 8.5 so NO swimming colony drifts into our hero's path at 32s-39s,
  // holding off on meeting the advancing yellow Sea of Life swarm cleanly until ~40.0s!
  if (s >= 19.0 && s < 26.8) {
    if ((d < 8.5 && k >= FIRST_LIFE) || (d < 3.5 && k === 3)) {
      resetToSilt(i);
    }
    continue;
  }
  // Keep peaceful outer surroundings: clear ONLY stray predators/grazers (dFlesh/dGlint) around path
  // while leaving ALL peaceful photosynthetic colonies intact for a lush, barren-free world zoom-out!
  if (s < 31.0 && d < 10.5 && k >= FIRST_LIFE) {
    const g = worldGenomes.get(k);
    if (!g || g.dFlesh > 0.08 || g.dGlint > 0.08) resetToSilt(i);
  }
}
for (let i = 0; i < N && spareSilt.length < 9500; i++) {
  const o = i * 10;
  if (pU32[o + 4] !== 0) continue;
  if (dist(pF32[o], pF32[o + 1], x0 + 16, y0) > 75 && rnd() < 0.04) spareSilt.push(i);
}
log(`Cleared corridor: ${clearedCells} cells, ${clearedStones} stones; collected ${spareSilt.length} spare silt`);

let sparePtr = 0;
function placeMatter(x, y, kind, energy, col, age = 90) {
  if (sparePtr >= spareSilt.length) return false;
  const i = spareSilt[sparePtr++];
  const o = i * 10;
  pF32[o] = wrap(x, W); pF32[o + 1] = wrap(y, H);
  pF32[o + 2] = 0; pF32[o + 3] = 0;
  pU32[o + 4] = kind;
  pF32[o + 5] = energy;
  pF32[o + 6] = age;
  pU32[o + 8] = col;
  pU32[o + 9] = 0;
  iU32[i * 4 + 0] = 0; iU32[i * 4 + 1] = 0; iU32[i * 4 + 2] = NONE; iU32[i * 4 + 3] = NONE;
  return true;
}

// 1C. AUTHENTIC TIDEMOTE BEDROCK STONE PATCHES (EXACT rockGrad + rockNoise + rockChance from seedMain!)
// Instead of dumping dense clumps of particles, we convert ONLY existing natural-density background silt particles
// in-place using the exact domain-warped disc-chain fBM from src/shaders.js (lines 2461-2507)!
function pcg32(x) {
  x = Math.imul((x >>> 0), 747796405) + 2891336453;
  x = x >>> 0;
  const word = Math.imul(((x >>> ((x >>> 28) + 4)) ^ x) >>> 0, 277803737) >>> 0;
  return ((word >>> 22) ^ word) >>> 0;
}
function rockGrad(cx, cy, fx, fy, cellsX, cellsY, seed, salt) {
  const mx = ((cx % cellsX) + cellsX) % cellsX;
  const my = ((cy % cellsY) + cellsY) % cellsY;
  const h = (pcg32(seed ^ pcg32((mx * 7919 + my * 104729 + salt) >>> 0)) >>> 8) / 16777216.0;
  const gx = h * 2.0 - 1.0;
  const gy = ((h * 37.17) % 1.0) * 2.0 - 1.0;
  return (gx * fx + gy * fy) * 1.3;
}
function rockNoise(px, py, size, seed, salt) {
  const cellsX = Math.max(1, Math.round(W / size));
  const cellsY = Math.max(1, Math.round(H / size));
  const qx = (px / W) * cellsX, qy = (py / H) * cellsY;
  const cx = Math.floor(qx), cy = Math.floor(qy);
  const fx = qx - cx, fy = qy - cy;
  const wx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const wy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const n00 = rockGrad(cx, cy, fx, fy, cellsX, cellsY, seed, salt);
  const n10 = rockGrad(cx + 1, cy, fx - 1, fy, cellsX, cellsY, seed, salt);
  const n01 = rockGrad(cx, cy + 1, fx, fy - 1, cellsX, cellsY, seed, salt);
  const n11 = rockGrad(cx + 1, cy + 1, fx - 1, fy - 1, cellsX, cellsY, seed, salt);
  const nx0 = n00 + (n10 - n00) * wx;
  const nx1 = n01 + (n11 - n01) * wx;
  return Math.max(0, Math.min(1, 0.5 + 0.9 * (nx0 + (nx1 - nx0) * wy)));
}
const smooth01 = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

// Build 2 organic bedrock disc-chains flanking the reef canyon (s = 3.6 .. 6.8), leaving a clear center swim channel!
const bedrockSeed = 42071337;
const bedrockR = 0.72;
const bedrockDiscs = [];
for (const [s0, dn0, stepS, stepDn] of [
  [3.7, -0.78, 0.42, -0.02], // Upper reef bedrock outcrop chain (5 discs)
  [4.8, +0.82, 0.42, +0.02], // Lower reef bedrock outcrop chain (5 discs)
]) {
  for (let k = 0; k < 5; k++) {
    const [cx, cy] = pathOffset(s0 + k * stepS, dn0 + k * stepDn + (k % 2 === 0 ? -0.06 : 0.06));
    bedrockDiscs.push([cx, cy, bedrockR * (0.68 + 0.34 * ((k * 37) % 10) / 10)]);
  }
}
function bedrockChance(px, py) {
  const wx = px + (rockNoise(px, py, 1.6 * bedrockR, bedrockSeed, 1) - 0.5) * 1.45 * bedrockR;
  const wy = py + (rockNoise(px, py, 1.6 * bedrockR, bedrockSeed, 2) - 0.5) * 1.45 * bedrockR;
  let field = -9.0;
  for (const [cx, cy, r] of bedrockDiscs) {
    const dx = wrapD(wx - cx, W), dy = wrapD(wy - cy, H);
    field = Math.max(field, 1.0 - Math.hypot(dx, dy) / r);
  }
  const n3 = rockNoise(px, py, 0.6 * bedrockR, bedrockSeed, 3);
  const n4 = rockNoise(px, py, 0.45 * bedrockR, bedrockSeed, 4);
  return smooth01(-0.4, 0.15, field + 0.65 * (n3 - 0.5)) * (0.55 + 0.45 * smooth01(0.3, 0.7, n4));
}

// Convert ONLY existing natural-density background silt grains in-place (exact seedMain bedrock placement!)
const BEDROCK_COL = packUnorm(0.46, 0.42, 0.38, 1.0);
let bedrockGrains = 0;
for (let i = 0; i < N; i++) {
  const o = i * 10;
  if (pU32[o + 4] !== 0) continue; // ONLY silt!
  const x = pF32[o], y = pF32[o + 1];
  const pr = projectToPath(x, y);
  if (!pr || pr.s < 2.6 || pr.s > 8.2 || Math.abs(pr.d) < 0.34 || Math.abs(pr.d) > 2.4) continue;
  const ch = bedrockChance(x, y);
  if (ch > 0 && rnd() < ch) {
    pU32[o + 4] = 3; // STONE
    pF32[o + 5] = 2400 * (0.5 + rnd()); // K.rockLife * (0.5 + rnd())
    pF32[o + 6] = 120;
    pU32[o + 8] = BEDROCK_COL;
    pU32[o + 9] = 0;
    bedrockGrains++;
  }
}
log(`Converted ${bedrockGrains} natural-density silt grains into authentic seedMain bedrock outcrops`);

// Just 4 single, already-mature golden pyrite framboids nestled naturally near the bedrock crevices!
for (const [fs, fn] of [
  [3.9, -0.56],
  [5.2, -0.60],
  [5.1, +0.62],
  [6.3, +0.64],
]) {
  const [fx, fy] = pathOffset(fs, fn);
  placeMatter(fx, fy, 4, 290, FRAM_COL, 95);
}

// 1E. TRANSPLANT INTACT LUMINOUS COLONIES (Lively Lead-Up + Bedrock Reef + Canyon-Exit Filament + Gallery!)
// Optional wantAngle isometrically rotates the colony around its centroid (preserving 100% of bond lengths!)
function transplantBody(body, targetX, targetY, wantAngle = null) {
  if (!body) return;
  const i0 = body.cells[0] * 10;
  const xRef = pF32[i0], yRef = pF32[i0 + 1];
  let sx = 0, sy = 0;
  for (const idx of body.cells) {
    sx += wrapD(pF32[idx * 10] - xRef, W);
    sy += wrapD(pF32[idx * 10 + 1] - yRef, H);
  }
  const cx = wrap(xRef + sx / body.cells.length, W);
  const cy = wrap(yRef + sy / body.cells.length, H);
  const dAng = wantAngle != null ? (wantAngle - (body.angle || 0)) : 0;
  const ca = Math.cos(dAng), sa = Math.sin(dAng);
  for (const idx of body.cells) {
    const o = idx * 10;
    const rx = wrapD(pF32[o] - cx, W);
    const ry = wrapD(pF32[o + 1] - cy, H);
    const nx = rx * ca - ry * sa;
    const ny = rx * sa + ry * ca;
    pF32[o] = wrap(targetX + nx, W);
    pF32[o + 1] = wrap(targetY + ny, H);
    pF32[o + 2] = 0;
    pF32[o + 3] = 0;
  }
}
const usedKinds = new Set();
const pickBody = (pred, minN = 8, maxN = 32, scoreFn = null) => {
  const cands = bodies.filter((b) => !usedKinds.has(b.kind) && b.cells.length >= minN && b.cells.length <= maxN && pred(b));
  const sc = scoreFn || ((b) => b.sat * b.lum * Math.sqrt(b.cells.length));
  cands.sort((a, b) => sc(b) - sc(a));
  const b = cands[0] || null;
  if (b) usedKinds.add(b.kind);
  return b;
};

// Wider, richer lead-up encounters visible in the broader 00:00-00:30 frame!
const leadColony1 = pickBody((b) => b.calm && b.hue >= 0.54 && b.hue <= 0.86, 6, 14) || pickBody((b) => b.calm, 6, 14);
const leadColony2 = pickBody((b) => b.calm && (b.hue <= 0.16 || b.hue >= 0.86), 6, 16) || pickBody((b) => b.calm, 6, 16);
const leadColony3 = pickBody((b) => b.calm && b.hue >= 0.18 && b.hue <= 0.50, 6, 16) || pickBody((b) => b.calm, 6, 16);
const leadColony4 = pickBody((b) => b.jelly && b.calm, 8, 16) || pickBody((b) => b.calm, 8, 16);
if (leadColony1) { const [tx, ty] = pathOffset(1.85, -0.46); transplantBody(leadColony1, tx, ty); }
if (leadColony2) { const [tx, ty] = pathOffset(2.55, +0.52); transplantBody(leadColony2, tx, ty); }
if (leadColony3) { const [tx, ty] = pathOffset(3.25, -0.52); transplantBody(leadColony3, tx, ty); }
if (leadColony4) { const [tx, ty] = pathOffset(2.95, -1.18); transplantBody(leadColony4, tx, ty); }

// Reef polyps tucked cleanly ON the bedrock ledges + a graceful jewel-sized jelly hovering near the canyon!
const reefBody1   = pickBody((b) => b.reef, 8, 18) || pickBody((b) => b.calm, 8, 16);
const reefBody2   = pickBody((b) => b.reef, 8, 18) || pickBody((b) => b.calm, 8, 16);
const canyonJelly = pickBody((b) => b.jelly && b.calm, 8, 14) || pickBody((b) => b.jelly, 8, 14);
if (reefBody1)   { const [tx, ty] = pathOffset(4.5, -0.82); transplantBody(reefBody1, tx, ty); }
if (reefBody2)   { const [tx, ty] = pathOffset(5.7, +0.86); transplantBody(reefBody2, tx, ty); }
if (canyonJelly) { const [tx, ty] = pathOffset(5.1, +0.74); transplantBody(canyonJelly, tx, ty); }

// Luminous elongated FILAMENT organism draped diagonally across the exit of the rock canyon (s = 6.9)!
// Hero gracefully banks down & around its trailing tip (dn += +0.58) to emerge into open water!
const canyonFilament = pickBody(
  (b) => b.calm && !b.jelly && b.aspect >= 2.2 && b.span >= 0.65, 10, 30,
  (b) => b.aspect * b.span * (0.4 + b.sat) * (0.4 + b.lum)
) || pickBody((b) => b.aspect >= 1.8 && b.span >= 0.5, 10, 32, (b) => b.aspect * b.span);
if (canyonFilament) {
  const [tx, ty] = pathOffset(6.9, -0.14);
  const [tnx, tny] = pathTan(6.9);
  const perpAngle = Math.atan2(tny, tnx) + Math.PI * 0.44; // Draped steeply across the canyon exit!
  transplantBody(canyonFilament, tx, ty, perpAngle);
}

// Zone 3 Gallery of Other Cells (s = 7.6 .. 8.3): diverse calm colonies flanking the wider view BEFORE the open chase!
// (Kept strictly <= s=8.3 so ZERO colonies can drift forward into the open-water chase corridor at s=10.5..20.5!)
const galJelly1  = pickBody((b) => b.jelly, 8, 16) || pickBody((b) => b.calm && b.sat > 0.6, 8, 16);
const galColony2 = pickBody((b) => b.calm && (b.hue < 0.22 || b.hue > 0.72), 8, 18) || pickBody((b) => b.calm, 8, 18);

if (galJelly1)  { const [tx, ty] = pathOffset(7.8, -1.25); transplantBody(galJelly1, tx, ty); }
if (galColony2) { const [tx, ty] = pathOffset(8.2, +1.20); transplantBody(galColony2, tx, ty); }

// PEPPER DIVERSE PEACEFUL AMBIENT LIFE ALONG INITIAL JAUNT (s = 1.7 .. 9.4):
//   - Drifting varied single cells (gentle ambient drift)
//   - Slowly cross-swimming cells gliding across the water in perpendicular/diagonal directions
//   - Real dormant cysts (info = CYST, age = -60s) nestled calmly near the void edge & canyon ledges
//   - 3 translucent amber husks floating lazily by
const farCells = [];
const farSwimmers = [];
for (let i = 0; i < N; i++) {
  const o = i * 10;
  const k = pU32[o + 4];
  if (k < FIRST_LIFE) continue;
  if (iU32[i * 4 + 2] !== NONE || iU32[i * 4 + 3] !== NONE) continue; // free individual cells only
  if (dist(pF32[o], pF32[o + 1], x0 + 16, y0) < 55) continue;
  const g = worldGenomes.get(k);
  if (!g || g.dFlesh > 0.08 || g.dGlint > 0.08) continue; // strictly peaceful non-biters so nothing ever nips our photosynthetic hero!
  if (g.swim > 0.45) farSwimmers.push(i);
  else if (g.sat > 0.35 && g.lum > 0.30) farCells.push(i);
}
const pickDistinctCell = (pool, seen, idxRef) => {
  while (idxRef.i < pool.length) {
    const id = pool[idxRef.i++];
    const k = pU32[id * 10 + 4];
    if (seen && seen.size < 16 && seen.has(k)) continue;
    if (seen) seen.add(k);
    return id;
  }
  return pool.length ? pool[Math.floor(rnd() * pool.length)] : -1;
};
const seenDrift = new Set(), seenSwim = new Set(), driftPtr = { i: 0 }, swimPtr = { i: 0 };
let placedDrifters = 0, placedSwimmers = 0, placedCysts = 0;

// A) 16 diverse drifting cells flanking the lead-up & canyon (s = 1.75 .. 9.25)
for (const [ds, ddn, dvx, dvy] of [
  [1.75, +0.62, -0.02,  0.03], [2.10, -0.84,  0.03,  0.02],
  [2.45, -0.58,  0.01, -0.03], [2.85, +0.86, -0.03, -0.02],
  [3.45, +0.64,  0.02,  0.03], [3.85, -0.76, -0.02,  0.02],
  [4.25, +0.66,  0.03, -0.02], [4.70, -0.64, -0.02, -0.03],
  [5.20, -0.70,  0.02,  0.02], [5.65, +0.64, -0.03,  0.02],
  [6.15, -0.72,  0.02, -0.02], [6.55, +0.96, -0.02, -0.03],
  [7.35, -0.78,  0.03,  0.02], [7.95, +0.82, -0.02,  0.03],
  [8.60, -0.80,  0.02, -0.02], [9.25, +0.86, -0.03, -0.02],
]) {
  const ci = pickDistinctCell(farCells, seenDrift, driftPtr);
  if (ci < 0) break;
  const [tx, ty] = pathOffset(ds, ddn);
  const o = ci * 10;
  pF32[o] = tx; pF32[o + 1] = ty; pF32[o + 2] = dvx; pF32[o + 3] = dvy;
  pF32[o + 5] = Math.max(pF32[o + 5], 1.2);
  placedDrifters++;
}

// B) 9 slowly cross-swimming cells gliding diagonally/perpendicularly across the water column
for (const [ss0, sdn0, vTan, vNorm] of [
  [2.15, -1.15, -0.05, +0.16], [2.80, +1.25, -0.06, -0.15],
  [3.65, -1.20, +0.04, +0.17], [4.45, +1.15, -0.04, -0.16],
  [5.35, -1.30, +0.05, +0.15], [6.35, +1.35, -0.08, -0.16],
  [7.55, -1.45, +0.04, +0.18], [8.55, +1.45, -0.05, -0.17],
  [9.40, -1.35, -0.06, +0.16],
]) {
  const ci = pickDistinctCell(farSwimmers.length ? farSwimmers : farCells, seenSwim, swimPtr);
  if (ci < 0) break;
  const [tx, ty] = pathOffset(ss0, sdn0);
  const [tnx, tny] = pathTan(ss0);
  const [nnx, nny] = pathNorm(ss0);
  const o = ci * 10;
  pF32[o] = tx; pF32[o + 1] = ty;
  pF32[o + 2] = tnx * vTan + nnx * vNorm;
  pF32[o + 3] = tny * vTan + nny * vNorm;
  pF32[o + 5] = Math.max(pF32[o + 5], 1.5);
  placedSwimmers++;
}

// C) 7 dormant cysts (real CYST=14 curled shells, age=-60s so they stay peacefully dormant)
for (const [cs, cdn] of [
  [2.05, +0.62], [3.35, -0.78], [4.15, -0.64], [5.45, +0.68],
  [6.25, -0.72], [7.45, +0.86], [8.75, -0.82],
]) {
  const ci = pickDistinctCell(farCells, null, driftPtr);
  if (ci < 0) break;
  const [tx, ty] = pathOffset(cs, cdn);
  const o = ci * 10;
  pF32[o] = tx; pF32[o + 1] = ty; pF32[o + 2] = 0; pF32[o + 3] = 0;
  pF32[o + 5] = 0.9;
  pF32[o + 6] = -60.0;
  pU32[o + 9] = CYST;
  placedCysts++;
}

// D) 3 translucent drifting husks (HUSK = 2) floating lazily by in the darkfield current
const HUSK_COL = packUnorm(0.64, 0.45, 0.28, 1.0);
for (const [hs, hdn] of [
  [2.35, +0.46],
  [4.95, -0.48],
  [8.05, +0.56],
]) {
  const [hx, hy] = pathOffset(hs, hdn);
  placeMatter(hx, hy, 2, 0.38, HUSK_COL, 8.0);
}

// E) PANORAMIC TAPESTRY AROUND HERO'S ORIGIN & PATH (eliminates barren scar on the 50s -> 66.88s zoom-out!)
// Transplant 52 lush peaceful colonies into the outer ring west of origin (s in [-13.3, -2.8]) & flanking early path
// — completely off-screen during close-up (00:00 -> 35:00), blooming seamlessly into the mature ocean on zoom-out!
const outerCandidates = bodies.filter((b) => {
  if (usedKinds.has(b.kind) || b.cells.length < 8 || b.cells.length > 36 || b.sat <= 0.35) return false;
  const g = worldGenomes.get(b.kind);
  return g && g.dFlesh <= 0.08 && g.dGlint <= 0.08;
});
const usedOuterBodies = new Set();
let placedOuter = 0;
for (let m = 0; m < 52 && m < outerCandidates.length; m++) {
  const b = outerCandidates[(m * 17) % outerCandidates.length];
  if (usedOuterBodies.has(b)) continue;
  usedOuterBodies.add(b);
  let os, odn;
  if (m < 14) {
    // Rich ecosystems immediately west/behind the hero's origin (-13.3 .. -2.8)
    os = -2.8 - rnd() * 10.5;
    odn = (rnd() - 0.5) * 16.0;
  } else {
    // Flanking ecosystems north & south along early path, staying well clear (|dn| >= 8.8) of sunlit lagoon (os > 16.5)
    os = -3.0 + rnd() * 27.0;
    const minDn = os > 16.5 ? 8.8 : 3.7;
    odn = (m % 2 === 0 ? 1 : -1) * (minDn + rnd() * (13.5 - minDn));
  }
  const [ox, oy] = pathOffset(os, odn);
  transplantBody(b, ox, oy);
  placedOuter++;
}

log(`Jaunt ambient life: ${placedDrifters} drifters, ${placedSwimmers} cross-swimmers, ${placedCysts} dormant cysts, 3 husks | Panoramic outer tapestry: ${placedOuter} colonies`);
log('Transplanted Odyssey gallery:', [
  ['lead1', leadColony1], ['lead2', leadColony2], ['lead3', leadColony3], ['lead4', leadColony4],
  ['canyonJelly', canyonJelly], ['FILAMENT', canyonFilament],
  ['gal1', galJelly1], ['gal2', galColony2],
].filter(([, b]) => b).map(([tag, b]) => `${tag}:kind=${b.kind}(n=${b.cells.length},span=${b.span.toFixed(2)},asp=${b.aspect.toFixed(1)},hue=${b.hue.toFixed(2)})`).join(' | '));

// 1F. PLACE ONE DISTINCT, VISIBLE SILT GRAIN AT (x0, y0) THAT WILL LITERALLY SPARK INTO OUR HERO!
// Its exact live position is picked at f=87 and replaced IN-PLACE by our cause=8 hero spark at f=90 (1.525s bell)!
placeMatter(x0, y0, 0, 0, packUnorm(0.46, 0.52, 0.66, 1.0), 60);
{
  const [ax, ay] = pathOffset(9.6, -0.95);
  for (let m = 0; m < 24; m++) placeMatter(ax + (rnd() - 0.5) * 1.4, ay + (rnd() - 0.5) * 1.0, 0, 0, SILT_COL, 60);
}

// 1G. SCATTER DENSE SPARKLING MINERAL SILT IN SUNLIT NURSERY (s = 17.0 .. 29.0)
const nurserySiltCount = Math.min(6400, spareSilt.length - sparePtr);
for (let k = 0; k < nurserySiltCount; k++) {
  const s = 17.0 + rnd() * 12.0;
  const dn = (rnd() - 0.5) * 4.8;
  const [sx, sy] = pathOffset(s, dn);
  placeMatter(sx, sy, 0, 0, SILT_COL, 60);
}
while (sparePtr < spareSilt.length) {
  placeMatter(wrap(x0 - 80 + (rnd() - 0.5) * 60, W), wrap(y0 + (rnd() - 0.5) * 60, H), 0, 0, SILT_COL, 60);
}

// 1H. NATURAL DIAGONAL SUNLIGHT TIDE MOVING SMOOTHLY LEFTWARD (-x)!
// Positive kx (+6) and positive omega (+0.036) => phase (kx*2pi/W * x + omega * t) = const => dx/dt = -omega*W/(2pi*kx) = -0.28 u/s LEFTWARD!
const tideW = [
  6,  2,  0.036, 1.0,  // Primary sunlight band drifting smoothly LEFTWARD at ~0.28 u/s!
  2, -3,  0.014, 0.24,
 -5,  2, -0.018, 0.14,
  0,  0,  0,     0,
];
function evalTide(px, py, t, ph) {
  const ux = (px / W) * Math.PI * 2, uy = (py / H) * Math.PI * 2;
  let s = 0, n = 0;
  for (let k = 0; k < 4; k++) {
    const w = tideW[k * 4 + 3];
    if (!w) continue;
    s += w * Math.sin(tideW[k * 4] * ux + tideW[k * 4 + 1] * uy + tideW[k * 4 + 2] * t + ph[k]);
    n += w;
  }
  const v = (s * 2.7) / Math.max(n, 1e-3);
  const u = Math.max(0, Math.min(1, (v - 0.35) / (1.9 - 0.35)));
  return u * u * (3 - 2 * u);
}
// Align moving sunbeam so at t_rel = 28s (end of chase) it is still 0.00 (dark shadow!),
// then sweeps smoothly LEFTWARD across our hero starting at t_rel = 30.0s (s=18.0),
// peaking brightly around t_rel = 34.5..44s (s=20..26) and gradually drifting leftward & fading out!
const t0Sim = cpu.simTime;
const [pxSunPeak, pySunPeak] = pathPt(27.0);
const tSunPeak = t0Sim + 43.0;
const ph0 = Math.PI * 0.5 - (tideW[0] * (pxSunPeak / W) * Math.PI * 2 + tideW[1] * (pySunPeak / H) * Math.PI * 2 + tideW[2] * tSunPeak);
const ph1 = Math.PI * 0.4 - (tideW[4] * (pxSunPeak / W) * Math.PI * 2 + tideW[5] * (pySunPeak / H) * Math.PI * 2 + tideW[6] * tSunPeak);
const ph2 = 0.0           - (tideW[8] * (pxSunPeak / W) * Math.PI * 2 + tideW[9] * (pySunPeak / H) * Math.PI * 2 + tideW[10] * tSunPeak);
const tidePh = [ph0, ph1, ph2, 0];

const toArr = (x, len) => Array.isArray(x) ? x : (x && typeof x === 'object' ? Object.keys(x).sort((a, b) => +a - +b).map((k) => x[k]) : new Array(len).fill(0));
cpu.tide = tideW;
cpu.tidePh = tidePh;
cpu.waves = toArr(cpu.waves, 16);
cpu.rock = toArr(cpu.rock, 4);
cpu.drops = new Array(16).fill(0);
cpu.ambient = 0.095;
cpu.season = 1.18;
cpu.sky = 1.0;
cpu.rain = 0; cpu.frost = 0; cpu.freezing = 0; cpu.level = 1.0; cpu.turb = 0.90;
cpu.duck = new Array(toArr(cpu.duck, 64).length || 64).fill(0);

// Log dynamic sunlight as the hero travels AND the sunlight tide moves leftward!
log('Moving sunlight along hero trajectory:', [
  [0, 0], [12, 3.6], [18, 7.2], [24, 11.4], [28, 15.8], [31, 18.0], [34.5, 20.4], [38, 22.8], [42, 25.0], [46, 27.6], [52, 31.4],
].map(([tRel, s]) => {
  const [px, py] = pathPt(s);
  return `t=${tRel}s(s=${s}):${evalTide(px, py, t0Sim + tRel, tidePh).toFixed(2)}`;
}).join(' '));

// ============================================================================
// 2. CRAFT ICONIC HERO (IDENTICAL DAUGHTERS!) & PURSUING HUNTER GENOMES
// ============================================================================
function buildGenomeWords(spec) {
  const randSig = (seed) => {
    let x = seed >>> 0;
    return Array.from({ length: 8 }, () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return (x / 4294967296) * 2 - 1; });
  };
  const surfs = [randSig(spec.seed), randSig(spec.seed + 17), randSig(spec.seed + 31)];
  const Wmat = spec.W;
  const roles = surfs.map((surf, r) => ({
    surf,
    rec: Array.from({ length: 8 }, (_, d) => {
      let s = 0;
      for (let k = 0; k < 3; k++) s += Wmat[r][k] * surfs[k][d] * (spec.preySurf ? 0.30 : 0.88);
      if (spec.preySurf) s += spec.preySurf[d] * 0.95; // biological receptor lock-on to prey surface signature!
      return Math.max(-1, Math.min(1, s));
    }),
  }));
  const g = finalizeGenome({
    roles, dev: spec.dev,
    radius: spec.radius, beta: spec.beta, force: spec.force, drag: spec.drag,
    lifespan: spec.lifespan, reproE: spec.reproE, share: spec.share,
    dGlint: spec.diet[0], dHusk: spec.diet[1], dFlesh: spec.diet[2],
    mutRate: 0,
    hue: spec.hue, sat: spec.sat, lum: spec.lum, size: spec.size,
    shape: spec.shape, pulse: spec.pulse, roleHue: spec.roleHue,
    advect: spec.advect, swim: spec.swim, align: spec.align, photo: spec.photo,
    parent: 0, serial: spec.serial, born: t0Sim, depth: 0,
    adhesion: spec.adhesion, calcify: 0,
    topt: 27.5, tol: 22, thermo: 0.0, // immune to thermal scalding along the warm 27-29C corridor!
    beat: spec.beat, tail: spec.tail, phototaxis: spec.phototaxis, jelly: spec.jelly,
    grow: spec.grow,
  }, DEFAULT_K);
  if (spec.metabOverride != null) g.metab = spec.metabOverride;
  const u32 = new Uint32Array(G_WORDS);
  const f32 = new Float32Array(u32.buffer);
  writeGenome(u32, f32, 0, g);
  return { words: [...u32], g, surfs };
}

// dev = [[1,0,0],[1,0,0],[1,0,0]] and roleHue = 0.0 -> EVERY child has the EXACT SAME
// glowing turquoise slipper shape and exact same color as the original parent!
// Calibrated for 100% PURE authentic tideAt sunlight (NO artificial hand.lamp!):
// reproE=3.10, metabOverride=0.032, diet=[0.04,0.01,0.0] -> stays 1 SINGLE ICONIC CELL through Void, Reef,
// Gallery, and the entire Hunter Chase (light=0.12 -> heroE plateaus < 3.5), then blooms rapidly once the
// natural leftward-drifting tideAt sunlight band arrives (~30-46s, light=1.15 -> 9.6x brighter!)
const heroSpec = buildGenomeWords({
  seed: 77711,
  serial: 99905, // verified single long graceful whipping flagellum (spLen=2.20, twin=false) + exact shape=6 slipper!
  W: [[1.0, 0.8, 0.4], [0.8, 0.6, 0.3], [0.5, 0.4, 0.2]],
  dev: [[1.0, 0.0, 0.0], [1.0, 0.0, 0.0], [1.0, 0.0, 0.0]], // 100% Role 0 -> identical daughter shape & color!
  radius: 0.85, beta: 0.25, force: 6.5, drag: 0.10,
  lifespan: 54, reproE: 7.40, share: 0.50,
  metabOverride: 0.085,
  diet: [0.04, 0.01, 0.0],
  hue: 0.48, sat: 1.0, lum: 0.56, roleHue: 0.0, // identical electric turquoise-cyan across every daughter!
  size: 0.96, shape: 6, pulse: 0.72,
  advect: 0.22, swim: 1.30, align: 0.45, photo: 1.0,
  adhesion: 0.94,
  beat: [0.36, 1.533, 0.68, 0], // gentle rhythmic pulse
  tail: [0.70, 0.65],
  phototaxis: 0.4,
  jelly: 0.0,
  grow: [0.22, 0.28, 0.42, 0.54, 0.68, 0.78],
});

// HUNTER: ONE sleek, menacing, graceful crimson single-cell predator (beat=[0,0,0,0], jelly=0 -> ZERO unnatural flapping
// or broken multi-cell jitter!). Choreographed via real Tidemote will-steering (sim.hand.cut) for a continuous 7-second
// relentless pursuit across the frame, then released smoothly back to 100% natural organism physics once it exits frame!
const hunterSpec = buildGenomeWords({
  seed: 66609,
  serial: 99902,
  W: [[0.55, 0.5, 0.3], [0.5, 0.4, 0.2], [0.8, 0.3, -0.3]],
  dev: [[1.0, 0.0, 0.0], [1.0, 0.0, 0.0], [1.0, 0.0, 0.0]],
  radius: 1.45, beta: 0.22, force: 7.5, drag: 0.34,
  lifespan: 260, reproE: 8.0, share: 0.5,
  metabOverride: 0.020,
  diet: [0.0, 0.0, 1.0],
  hue: 0.01, sat: 1.0, lum: 0.56, roleHue: 0.0, // pure blazing scarlet-crimson!
  size: 1.56, shape: 2, pulse: 0.55,
  advect: 0.52, swim: 1.85, align: 0.85, photo: 0.0,
  adhesion: 0.45,
  beat: [0, 0, 0, 0],       // NO swimming-tree wing flapping!
  tail: [0.68, 0.58],       // graceful natural undulating flagellum!
  phototaxis: -0.25,
  jelly: 0.0,
  grow: [0.2, 0.2, 0.4, 0.5, 0.5, 0.5],
});

// Pre-reserve TWO dedicated culled genome slots directly in gpuBufs.genomes with META_SLOT = 1 (locked!)
// so NO mutant can ever steal them AND setDown({ slot, stranger: false }) hits the fast-path r.old_value == 1u
// with 100.000% mathematical reliability on every single run!
const slotCounts = new Uint32Array(MAXK);
for (let i = 0; i < N; i++) { const k = pU32[i * 10 + 4]; if (k < MAXK) slotCounts[k]++; }
const cullSlots = [];
for (let s = FIRST_LIFE; s < MAXK && cullSlots.length < 140; s++) {
  if (slotCounts[s] <= 3) cullSlots.push(s);
}
const cullSet = new Set(cullSlots);
let culledRare = 0;
for (let i = 0; i < N; i++) {
  const k = pU32[i * 10 + 4];
  if (k >= FIRST_LIFE && cullSet.has(k)) { resetToSilt(i); culledRare++; }
}
const HERO_SLOT = cullSlots[0];
const HUNTER_SLOT = cullSlots[1];
for (const s of cullSlots) {
  lU32[16 + s] = 0;        // META_SLOT + s = 0 (free!)
  lU32[16 + MAXK + s] = 0; // META_POP + s = 0
}
// Lock HERO_SLOT and HUNTER_SLOT with their exact genome words pre-installed AND place 1 hidden anchor cell
// of each species on the far antipode of the world (140 u away, well outside pickR=7.5!) so META_POP >= 1
// prevents reapSlots from EVER freeing HERO_SLOT or HUNTER_SLOT -> 100.000% mathematically guaranteed setDown()!
for (let w = 0; w < G_WORDS; w++) {
  gU32[HERO_SLOT * G_WORDS + w] = heroSpec.words[w];
  gU32[HUNTER_SLOT * G_WORDS + w] = hunterSpec.words[w];
}
lU32[16 + HERO_SLOT] = 1;
lU32[16 + HUNTER_SLOT] = 1;
lU32[16 + MAXK + HERO_SLOT] = 1;
lU32[16 + MAXK + HUNTER_SLOT] = 1;
{
  const ax = wrap(x0 - 140, W), ay = wrap(y0 - 80, H);
  // Reuse two far-away silt particles as permanent hidden slot-keeper cells!
  let kept = 0;
  for (let i = 0; i < N && kept < 2; i++) {
    const o = i * 10;
    if (pU32[o + 4] !== 0) continue;
    if (dist(pF32[o], pF32[o + 1], x0 + 16, y0) < 90) continue;
    pF32[o] = wrap(ax + kept * 4.0, W); pF32[o + 1] = ay;
    pF32[o + 2] = 0; pF32[o + 3] = 0;
    pU32[o + 4] = kept === 0 ? HERO_SLOT : HUNTER_SLOT;
    pF32[o + 5] = kept === 0 ? 2.0 : 25.0; // comfortable energy so neither anchor starves or divides
    pF32[o + 6] = 0;   // age 0
    pU32[o + 8] = kept === 0 ? packUnorm(0.0, 0.9, 0.9, 1.0) : packUnorm(0.95, 0.1, 0.1, 1.0);
    pU32[o + 9] = 0;
    iU32[i * 4 + 0] = 0; iU32[i * 4 + 1] = 0; iU32[i * 4 + 2] = NONE; iU32[i * 4 + 3] = NONE;
    kept++;
  }
}
log(`Reserved antipode-anchored slots HERO_SLOT=${HERO_SLOT}, HUNTER_SLOT=${HUNTER_SLOT} + freed ${cullSlots.length - 2} slots (culled ${culledRare} stray mutants)`);

// ============================================================================
// 3. SERVE SCULPTED GPU STATE OVER LOCALHOST HTTP & OPEN OFFLINE WEBGPU PAGE
// ============================================================================
const bufServer = http.createServer((req, res) => {
  res.setHeader('access-control-allow-origin', '*');
  const k = req.url.replace(/^\/+/, '');
  if (k === 'cpu.json') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(cpu)); }
  if (gpuBufs[k]) { res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': gpuBufs[k].length }); return res.end(gpuBufs[k]); }
  res.writeHead(404); res.end('nope');
});
await new Promise((r) => bufServer.listen(0, '127.0.0.1', r));
const bufPort = bufServer.address().port;

// Film-only temporary build copy with 4 clean surgical WGSL patches (leaves src/ & dist/tidemote.html untouched!):
//  1) SHADOW_K = 0.0 -> 100% shadow-free sunlight
//  2) injectCells in-place silt replacement -> when n==1 & take>=0.99, ONLY the exact target silt grain at `at` sparks into life!
//  3) Dual-actor will-steering via unused sim.hand.cut (eng.hand[12..15]) -> enables a silky 7-second predator pursuit
//     with real Tidemote physics & flagellum animation, then releases smoothly to 100% normal organism physics!
//  4) Hero photosynthetic flagellate (serial == 99905u) -> enables Tidemote's real elastohydrodynamic whipping flagellum
//     for our swimming hero (sprouting smoothly over p.age 0.05..1.15s right after the spark!), keeping photo=1.0 bloom intact!
const odysseyHtml = `${v.cache}/_tidemote_odyssey.html`;
{
  const srcHtml = fs.readFileSync(toWin(v.html), 'utf8');
  let patched = srcHtml.replace(/SHADOW_K\s*=\s*0\.55/g, 'SHADOW_K = 0.0');
  const pInject = 'if (rnd(&s) >= take) { return; }';
  if (!patched.includes(pInject)) throw new Error('Missing injectCells anchor in html');
  patched = patched.replace(
    pInject,
    'if (n == 1u && take >= 0.99 && distance(p.pos, at) > 0.05) { return; } ' + pInject
  );
  const pWillOn = 'let willOn = !IDLE_HAND && any(will != vec2f(0.0)) && bitcast<f32>(sim.hand.ids.z) > 0.0;';
  if (!patched.includes(pWillOn)) throw new Error('Missing willOn anchor in html');
  patched = patched.replace(
    pWillOn,
    'var willGrip = bitcast<f32>(sim.hand.ids.z); if (!IDLE_HAND && !stranded && sim.hand.cut.z > 0.0 && p.kind == u32(sim.hand.cut.w)) { will = sim.hand.cut.xy; willGrip = sim.hand.cut.z; } let willOn = !IDLE_HAND && any(will != vec2f(0.0)) && willGrip > 0.0;'
  );
  const pWillMix = 'clamp(${f(K2.willGrip)} * bitcast<f32>(sim.hand.ids.z) * h, 0.0, 1.0)';
  if (!patched.includes(pWillMix)) throw new Error('Missing willMix anchor in html');
  patched = patched.replace(pWillMix, 'clamp(${f(K2.willGrip)} * willGrip * h, 0.0, 1.0)');

  // Patch 4: Real elastohydrodynamic whipping flagellum on our photosynthetic swimmer hero (serial == 99905u)
  const pFlagGate = 'let effSwim = g.swim * (1.0 - clamp(g.photo, 0.0, 1.0));\n    if (effSwim <= 0.22 || g.photo > 0.55 || g.advect < 0.35) { continue; }';
  if (!patched.includes(pFlagGate)) throw new Error('Missing flagellaStep gate anchor in html');
  patched = patched.replace(
    pFlagGate,
    'let isHeroFlag = g.serial == 99905u;\n    let effSwim = select(g.swim * (1.0 - clamp(g.photo, 0.0, 1.0)), g.swim, isHeroFlag);\n    if (!isHeroFlag && (effSwim <= 0.22 || g.photo > 0.55 || g.advect < 0.35)) { continue; }'
  );
  const pFlagLen = 'let segLen = radius * spLen * 0.2 * (1.0 - 0.85 * fold);';
  if (!patched.includes(pFlagLen)) throw new Error('Missing flagellaStep segLen anchor in html');
  patched = patched.replace(
    pFlagLen,
    'let segLen = radius * spLen * 0.2 * (1.0 - 0.85 * fold) * select(1.0, smoothstep(0.05, 1.15, p.age), isHeroFlag);'
  );
  const pFlagVis = 'let visGain = smoothstep(0.22, 0.65, effSwim) * smoothstep(0.35, 0.55, g.advect) * (1.0 - smoothstep(0.7, 0.95, sleep));';
  if (!patched.includes(pFlagVis)) throw new Error('Missing flagellaStep visGain anchor in html');
  patched = patched.replace(
    pFlagVis,
    'let visGain = select(smoothstep(0.22, 0.65, effSwim) * smoothstep(0.35, 0.55, g.advect), smoothstep(0.15, 0.95, p.age), isHeroFlag) * (1.0 - smoothstep(0.7, 0.95, sleep));'
  );
  fs.writeFileSync(toWin(odysseyHtml), patched);
}

const P = await openOffline({
  html: toWin(odysseyHtml),
  out: v.out,
  mature: 0,
  n: N,
  scale: +v.scale,
  crf: +v.crf,
  vw: +v.vw,
  vh: +v.vh,
});
const { T, setSpeed, wait, shot } = P;

// WAIT FOR ALL LATE SHADERS + WRAP eng._render SO DoF focusAt TRACKS OUR HERO CELL ON EVERY FRAME!
log('Waiting for all late WebGPU pipelines (microSpecks, pSpeck, pComp) to finish compiling...');
const pipeStatus = await T(async () => {
  const T = globalThis.__tidemote;
  const e = T.eng;
  if (e._lateDone) await e._lateDone;
  e.settings.specks = true;
  e.fx.specks = true;
  e.fxFade.bloom = 1; e.fxFade.sea = 1; e.fxFade.look = 1;
  // Lock microscope shallow-DoF focal point directly onto the tracked hero cell (and pre-spark center silt grain!)
  if (!e._odFocusWrapped) {
    e._odFocusWrapped = true;
    const origRender = e._render.bind(e);
    e._render = function (enc, opts) {
      const od = globalThis.__od;
      if (od && od.focusTrack && opts?.cam) {
        const c = opts.cam;
        const wrapD = (d, L) => d - L * Math.round(d / L);
        const uvx = 0.5 + (wrapD(od.heroPos[0] - c.x, od.W) * c.ppu) / Math.max(1, innerWidth);
        const uvy = 0.5 + (wrapD(od.heroPos[1] - c.y, od.H) * c.ppu) / Math.max(1, innerHeight);
        this.focusAt[0] = Math.max(0.05, Math.min(0.95, uvx));
        this.focusAt[1] = Math.max(0.05, Math.min(0.95, uvy));
      }
      return origRender(enc, opts);
    };
  }
  // Dual-actor predator steering hook: writes sim.hand.cut (eng.hand[12..15]) right after T.hand.update()!
  if (!T.hand._odCutWrapped) {
    T.hand._odCutWrapped = true;
    const origHandUpdate = T.hand.update.bind(T.hand);
    T.hand.update = function (dt, simT) {
      origHandUpdate(dt, simT);
      const od = globalThis.__od;
      if (od && od.hGrip > 0 && od.hunterSlot >= 0) {
        e.hand[12] = od.hVx;
        e.hand[13] = od.hVy;
        e.hand[14] = od.hGrip;
        e.hand[15] = od.hunterSlot;
        e.hand[17] = 0; // Keep needle cutter strictly OFF
      }
    };
  }
  return {
    cpMicro: !!e.cpMicro, cpMicroBG: !!e.cpMicroBG,
    pSpeck: !!e.pSpeck, speckBG: !!e.speckBG,
    pComp: !!e.pComp, compBG: !!e.compBG,
    specksOn: !!(e.settings.specks && e.fx.specks),
    focusLocked: !!e._odFocusWrapped,
    cutHooked: !!T.hand._odCutWrapped,
  };
});
log('Shader readiness verified:', JSON.stringify(pipeStatus));

log('Uploading sculpted 1M-particle mature world into WebGPU...');
await T(async ([port, keys]) => {
  const T = globalThis.__tidemote;
  const cpuData = await fetch(`http://127.0.0.1:${port}/cpu.json`).then((r) => r.json());
  const gpu = {};
  for (const k of keys) gpu[k] = await fetch(`http://127.0.0.1:${port}/${k}`).then((r) => r.arrayBuffer());
  T.eng.writeState({ cpu: cpuData, gpu });
  T.eng.settings.trails = 0.48;
  T.eng.settings.bloom = 0.015;
  T.eng.settings.specks = true;
  T.eng.fx.specks = true;
  T.eng.survey = { every: 99999 };
  const cl = T.climate();
  if (cl) { cl.event = null; cl.nextEvent = cpuData.simTime + 9999; }
}, [bufPort, Object.keys(gpuBufs)]);

bufServer.close();
await setSpeed(1);
await wait(1.0); // Let micro-suspension specks & stone lighting settle completely in natural time!

// ============================================================================
// 4. DIRECTOR CHOREOGRAPHY: EXACT AUDIO SYNC, 6s CHASE, PASSING SUN, C2 ZOOM + SE PAN
// ============================================================================
const totalFrames = S(+v.secs);
const kFit = await T(() => {
  const T = globalThis.__tidemote;
  return Math.max(innerWidth / T.eng.grid[0], innerHeight / T.eng.grid[1]);
});
const zMax = await T(() => globalThis.__tidemote.maxZoom()) * kFit;
const vScale = (+v.vw) / 1920;
const zVoid  = Math.min(820 * vScale, zMax * 0.60); // Wider opening view (~22% more world around hero!)
const zStart = Math.min(910 * vScale, zMax * 0.66); // Gentle ~11% bell push-in while the real silt spark twinkles!
const zEnd   = kFit * 1.06; // Full splendid mature world view with silky seamless SE torus panning!
log(`Viewport ${v.vw}x${v.vh} scale=${v.scale} | kFit=${kFit.toFixed(2)} | zVoid=${zVoid.toFixed(0)} -> zPeak=${zStart.toFixed(0)} -> zEnd=${zEnd.toFixed(2)} | frames=${totalFrames} (${v.secs}s)`);

// Wider, livelier 00:00 -> 00:30 framing + smooth C2 progressive zoom-out into full world & SE pan!
const T_Z0 = 3.40;
const T_Z1 = 62.00;
const logZ0 = Math.log(zStart), logZ1 = Math.log(zEnd);
const Z_LUT_N = 1000;
const zLut = new Float64Array(Z_LUT_N + 1);
{
  const ss01 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let acc = 0;
  for (let i = 1; i <= Z_LUT_N; i++) {
    const u = (i - 0.5) / Z_LUT_N;
    const rampIn  = ss01(0.0, 0.025, u);
    const rampOut = 1.0 - ss01(0.83, 1.0, u);
    const speed = (0.26 + 2.30 * Math.pow(u, 2.20)) * rampIn * rampOut;
    acc += speed / Z_LUT_N;
    zLut[i] = acc;
  }
  for (let i = 0; i <= Z_LUT_N; i++) zLut[i] /= acc;
}
function zoomAt(t) {
  if (t <= 1.40) return zVoid;
  if (t < 2.85) {
    const u = (t - 1.40) / (2.85 - 1.40);
    const e = u * u * (3 - 2 * u);
    return Math.exp(Math.log(zVoid) + (logZ0 - Math.log(zVoid)) * e);
  }
  if (t <= T_Z0) return zStart;
  if (t >= T_Z1) return zEnd;
  const x = ((t - T_Z0) / (T_Z1 - T_Z0)) * Z_LUT_N;
  const i = Math.min(Z_LUT_N - 1, Math.floor(x));
  const f = x - i;
  const e = zLut[i] + (zLut[i + 1] - zLut[i]) * f;
  return Math.exp(logZ0 + (logZ1 - logZ0) * e);
}
log('C2 zoom curve:', [0, 1.5, 2.85, 4.0, 5.5, 12.4, 18.1, 24, 30, 34.5, 42, 48, 54, 58, 61.5, 66.8].map((t) => `${t}s:${zoomAt(t).toFixed(1)}`).join(' '));

// Exact path progress sTarget(t) synced to Abyssal Bloom events.json!
// Director's Cut v5 choreography:
//   - Visible center silt grain (0.00s -> 1.50s) replaced IN-PLACE by the real cause=8 spark on the 1.525s bell!
//   - Wider opening view (0.00s -> 30.0s) through diverse lead-up colonies, seedMain bedrock canyon & glowing filament!
//   - 7.2-SECOND RELENTLESS PREDATOR PURSUIT (20.6s -> 28.6s):
//       20.6s -> 22.2s: Sleek crimson predator creeps into frame from off-screen upper-left while hero cruises calmly
//       22.2s -> 27.0s: Hero spots predator, visibly accelerates (0.6 -> 1.55 u/s) weaving athletic S-curves while
//                       predator relentlessly pursues right on its tail (~0.52-0.85 u) for ~5 full seconds!
//       27.0s -> 28.6s: Hero hits decisive escape burst (2.40 u/s) on the big musical lift; predator peels smoothly
//                       downward-left out of frame & releases back to 100% natural unsteered Tidemote physics!
//   - Hero slows smoothly back to calm speed (28.6s -> 30.5s) into completely unobstructed shadow-free sunlit lagoon
//     (s = 19.6 -> 24.2, ZERO blocking colonies at 32s-38s!) where identical turquoise daughters bloom!
//   - At ~40.0s (s >= 24.2), thriving turquoise organism cleanly meets the swarming yellow Sea of Life as zoom ramps up!
const S_KEYS = [
  [0.000,  0.0],   // Void + visible center silt grain & drifting background specks!
  [1.525,  0.0],   // EXACT INITIAL BELL (lead chime @ 1.525s): IN-PLACE SILT -> HERO SPARK ANIMATION!
  [3.400,  0.05],  // EXACT FIRST PIANO NOTE (bar 1:0): Wakes & starts swimming + wider progressive zoom-out!
  [12.400, 3.6],   // bar 4:0 SPARK kick: Enters authentic seedMain bedrock reef corridor!
  [18.093, 7.0],   // bar 6:0: Banks cleanly under the glowing 12-cell canyon-exit filament!
  [21.400, 11.4],  // Glides briskly clear of filament & gallery into open dark water -> predator spawns OFF-SCREEN ABOVE-LEFT!
  [22.900, 12.4],  // Calm 0.66 u/s cruise while predator swoops smoothly INTO FRAME from top-left open water!
  [27.900, 19.6],  // ~5s RELENTLESS PURSUIT (1.44 u/s) — hero speeds up & weaves wide evasive S-curves!
  [29.300, 22.5],  // DECISIVE ESCAPE BURST (2.07+ u/s) — cleanly outpaces predator, which turns downward-left out of frame!
  [31.200, 23.4],  // HERO SLOWS BACK DOWN to calm cruising speed (0.48 u/s) in unobstructed sunlit lagoon!
  [34.488, 24.3],  // bar 12:0 D-MAJOR BLOOM: Unobstructed shadow-free leftward sunlight -> IDENTICAL DAUGHTERS MITOSIS!
  [40.000, 25.8],  // ~00:40: Thriving turquoise colony cleanly meets the bustling yellow swarm as zoom-out ramps up!
  [44.922, 28.6],  // bar 16:0: Merging into the yellow swarm & Sea of Life!
  [55.357, 33.4],  // bar 20:0: Swimming freely in Sea of Life!
  [66.880, 38.0],  // bar 25:0: Full world view + smooth SE pan!
];
function sAt(t) {
  if (t <= S_KEYS[0][0]) return S_KEYS[0][1];
  for (let i = 0; i + 1 < S_KEYS.length; i++) {
    const [t0, s0] = S_KEYS[i], [t1, s1] = S_KEYS[i + 1];
    if (t <= t1) {
      const u = (t - t0) / (t1 - t0);
      return s0 + (s1 - s0) * u;
    }
  }
  return S_KEYS[S_KEYS.length - 1][1];
}

// Adept, fluid lateral weave:
//   - Reef bedrock canyon (s=3.4..6.2): gentle smooth centerline weave
//   - Canyon-exit FILAMENT avoidance (s=6.9, dn=-0.24): hero visibly banks cleanly DOWN & AROUND
//     the glowing filament's trailing tip (peaking at dn = +0.56 right at s = 6.9) before curving back to center!
//   - 7.5-second predator pursuit (t=22.8..29.2): athletic evasive S-curves!
function lateralOffset(t, s) {
  let dn = 0;
  // Reef canyon graceful centerline weave
  if (s > 3.2 && s < 6.2) {
    const env = Math.sin(((s - 3.2) / 3.0) * Math.PI);
    dn += 0.12 * env * Math.sin(((s - 3.2) / 3.0) * Math.PI * 2);
  }
  // Smooth, visible avoidance curve around the luminous filament draped across the canyon exit (s = 6.9)
  const uFil = (s - 6.9) / 0.85;
  dn += 0.56 * Math.exp(-uFil * uFil);
  // Athletic evasive S-curves during relentless 5s pursuit (t = 22.8 .. 29.2)
  if (t > 22.8 && t < 29.2) {
    const u = (t - 22.8) / 6.4;
    const env = Math.sin(u * Math.PI);
    dn += 0.44 * env * Math.sin(u * Math.PI * 3.0);
  }
  return dn;
}

const [hR, hG, hB] = hsl2rgb(heroSpec.g.hue, heroSpec.g.sat, heroSpec.g.lum);
const heroCol = packUnorm(hR, hG, hB, 1.0);
const [pR, pG, pB] = hsl2rgb(hunterSpec.g.hue, hunterSpec.g.sat, hunterSpec.g.lum);
const hunterCol = packUnorm(pR, pG, pB, 1.0);

await T((cfg) => {
  const T = globalThis.__tidemote;
  T.cam.x = cfg.x0;
  T.cam.y = cfg.y0;
  T.cam.anchor = null;
  T.cam.zoom = T.cam.zoomTarget = cfg.z0 / cfg.kFit;
  globalThis.__od = {
    ...cfg,
    seedSiltPos: [cfg.x0, cfg.y0],
    heroId: 0xffffffff,
    heroSlot: -1,
    heroPos: [cfg.x0, cfg.y0],
    heroVel: [0, 0],
    heroCount: 0,
    heroEnergy: 0,
    heroSpawnP: null,
    heroRetryP: null,
    hunterSpawnP: null,
    hunterSlot: -1,
    hunterPos: null,
    hunterDist: null,
    hVx: 0,
    hVy: 0,
    hGrip: 0,
    panic: 0,
    focusTrack: true,
    camX: cfg.x0,
    camY: cfg.y0,
    camVx: 0,
    camVy: 0,
    panOffX: 0,
    panOffY: 0,
    statsLog: [],
  };
}, {
  x0, y0, W, H, kFit,
  z0: zVoid,
  heroSlotReserved: HERO_SLOT,
  hunterSlotReserved: HUNTER_SLOT,
  heroWords: heroSpec.words,
  heroCol,
  hunterWords: hunterSpec.words,
  hunterCol,
});

// Per-frame closed-loop director callback
const eachFrame = async (f) => {
  const t = Math.max(0, f / 60);
  const s = sAt(t);
  const dn = lateralOffset(t, s);
  const [tx, ty] = pathOffset(s, dn);
  const [tanX, tanY] = pathTan(s);
  const zNow = zoomAt(t);

  // Subtle gradual sim speed lift in the final panoramic glide (60s -> 66.88s: 1x -> 2x)
  const wantSpeed = t >= 60.0 ? 2 : 1;

  // Smoothly blended Southeast (+x, +y) orbital pan ramping in across 56.0s -> 63.0s
  const ss = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  const panBlend = ss(56.0, 63.0, t);

  await T(([f, t, tx, ty, tanX, tanY, zNow, wantSpeed, panBlend, logBeat]) => {
    const T = globalThis.__tidemote;
    const od = globalThis.__od;
    const wrap = (x, L) => ((x % L) + L) % L;
    const wrapD = (d, L) => d - L * Math.round(d / L);
    const ss01 = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

    const cl = T.climate();
    if (cl) { cl.event = null; cl.nextEvent = T.eng.simTime + 9999; }
    T.eng.season = 1.08; T.eng.sky = 1.0; T.eng.ambient = 0.105;
    T.eng.settings.specks = true; T.eng.fx.specks = true;
    T.eng.hand[3] = 0; // Ensure Microscope Lamp is strictly OFF (100% pure natural game tideAt sunlight!)
    od.focusTrack = t < 54.0; // Pin microscope shallow-DoF focal plane directly onto center silt grain / tracked hero!

    if (window.__speed !== wantSpeed) {
      window.__speed = wantSpeed;
      T.setSpeed(wantSpeed);
    }

    // 0. TRACK THE EXACT LIVE CENTER SILT GRAIN BEFORE THE SPARK (f < 90)!
    // Keeps the visible center silt grain dead-center & in razor-sharp DoF focus, then replaces it IN-PLACE at f === 90!
    if (f === -24 || f === 0 || f === 30 || f === 60 || f === 86) {
      T.eng.requestPick(od.seedSiltPos, 0.35, 0xffffffff, { kind: 0, maxOut: 16 }).then((res) => {
        if (!res || !res.entries?.length) return;
        let best = null, bestD = Infinity;
        for (const e of res.entries) {
          if (e.kind !== 0) continue;
          const d = Math.hypot(wrapD(e.x - od.seedSiltPos[0], od.W), wrapD(e.y - od.seedSiltPos[1], od.H));
          if (d < bestD) { bestD = d; best = e; }
        }
        if (best && bestD < 0.28) {
          od.seedSiltPos = [best.x, best.y];
          if (od.heroSlot < 0) od.heroPos = [best.x, best.y];
        }
      });
    }

    // 1. REAL TIDEMOTE ABIOGENESIS SPARK ANIMATION REPLACING THAT EXACT SILT GRAIN IN-PLACE!
    // injectCells patch: n==1 && take>=0.99 -> ONLY replaces the silt grain within 0.05 u of od.seedSiltPos!
    if (f === 90 && !od.heroSpawnP) {
      const p = T.eng.setDown({
        at: [od.seedSiltPos[0], od.seedSiltPos[1]],
        take: 1.0,
        species: [{ words: od.heroWords, slot: od.heroSlotReserved, stranger: false }],
        cells: [{
          sp: 0, dx: 0, dy: 0, vx: 0.01, vy: 0,
          energy: 0.45,
          age: 0, col: od.heroCol, info: 8, // cause=8 (SPARK): authentic glowing emergence + twinkling rim star-sparks!
        }],
        earlier: [],
        bonds: [],
      });
      od.heroSpawnP = p;
      p.then((res) => {
        if (res && res.placed > 0 && res.slots[0] !== 0xffffffff && res.ids[0] > 0) {
          od.heroId = res.ids[0];
          od.heroSlot = res.slots[0];
          od.heroCount = 1;
          od.statsLog.push({ t: +t.toFixed(3), ev: 'HERO_SPARK', id: od.heroId, slot: od.heroSlot, at: [+od.seedSiltPos[0].toFixed(3), +od.seedSiltPos[1].toFixed(3)] });
        } else {
          od.statsLog.push({ t: +t.toFixed(3), ev: 'HERO_SPARK_FAILED', res });
        }
      });
    }
    // Safety fallback if the center silt grain ever drifted > 0.05 u in 4 frames (should never trigger!)
    if (f === 94 && od.heroSlot < 0 && !od.heroRetryP) {
      const p = T.eng.setDown({
        at: [od.seedSiltPos[0], od.seedSiltPos[1]],
        take: 0.95,
        species: [{ words: od.heroWords, slot: od.heroSlotReserved, stranger: false }],
        cells: [{ sp: 0, dx: 0, dy: 0, vx: 0.01, vy: 0, energy: 0.45, age: 0, col: od.heroCol, info: 8 }],
        earlier: [],
        bonds: [],
      });
      od.heroRetryP = p;
      p.then((res) => {
        if (res && res.placed > 0 && res.slots[0] !== 0xffffffff && res.ids[0] > 0) {
          od.heroId = res.ids[0];
          od.heroSlot = res.slots[0];
          od.heroCount = 1;
          od.statsLog.push({ t: +t.toFixed(3), ev: 'HERO_SPARK_FALLBACK', id: od.heroId, slot: od.heroSlot });
        }
      });
    }

    // 2. SPAWN SLEEK CRIMSON PREDATOR STRICTLY OFF-SCREEN ABOVE-LEFT AT t = 21.4s (f = 1284)!
    // Hero is at s=11.4 -> spawning at (-0.85*tan - 1.75*norm = 1.95 u) puts predator at s=10.55 (3+ u AHEAD of filament!)
    // and 1.75 u ABOVE hero (0.65+ u strictly above top screen edge!), swooping smoothly down out of upper-left darkness!
    if (f === 1284 && !od.hunterSpawnP) {
      const spX = wrap(od.heroPos[0] - tanX * 0.85 + tanY * 1.75, od.W);
      const spY = wrap(od.heroPos[1] - tanY * 0.85 - tanX * 1.75, od.H);
      const dx = wrapD(od.heroPos[0] - spX, od.W), dy = wrapD(od.heroPos[1] - spY, od.H);
      const l = Math.hypot(dx, dy) || 1;
      const vx = (dx / l) * 1.50, vy = (dy / l) * 1.50;
      od.hunterPos = [spX, spY];
      const p = T.eng.setDown({
        at: [spX, spY],
        take: 0.95,
        species: [{ words: od.hunterWords, slot: od.hunterSlotReserved, stranger: false }],
        cells: [
          { sp: 0, dx: 0.00, dy: 0.00, vx, vy, energy: 3.50, age: 18, col: od.hunterCol, info: 0 },
        ],
        earlier: [],
        bonds: [],
      });
      od.hunterSpawnP = p;
      p.then((res) => {
        if (res && res.placed > 0 && res.slots[0] !== 0xffffffff) {
          od.hunterSlot = res.slots[0];
          od.statsLog.push({ t: +t.toFixed(3), ev: 'HUNTER_CREEP_START', placed: res.placed, slot: od.hunterSlot });
        } else {
          od.statsLog.push({ t: +t.toFixed(3), ev: 'HUNTER_FAILED', res });
        }
      });
    }

    // 3. CLOSED-LOOP TRACKING PICK: STRICTLY SPECIES-FILTERED (ZERO SILT OVERFLOW!)
    // Alternates hero pick (f % 4 === 0, kind = heroSlot) and hunter pick (f % 4 === 2, kind = hunterSlot) at 15 Hz each!
    const inChaseWindow = t >= 21.3 && t <= 31.2 && od.hunterSlot >= 0;
    if (od.heroSlot >= 0 && f % 4 === 0 && t < 56.5) {
      const pickR = Math.min(7.5, Math.max(4.0, 1920 / zNow * 0.80));
      T.eng.requestPick(od.heroPos, pickR, od.heroId, { kind: od.heroSlot, maxOut: 512 }).then((res) => {
        if (!res || !res.entries?.length) return;
        const mine = res.entries.filter((e) => e.kind === od.heroSlot);
        if (mine.length) {
          const xRef = mine[0].x, yRef = mine[0].y;
          let sx = 0, sy = 0, eSum = 0;
          const ids = [];
          let foundRoot = false;
          for (const e of mine) {
            sx += wrapD(e.x - xRef, od.W);
            sy += wrapD(e.y - yRef, od.H);
            eSum += e.energy || 0;
            ids.push(e.id);
            if (e.id === od.heroId) foundRoot = true;
          }
          const nx = wrap(xRef + sx / mine.length, od.W);
          const ny = wrap(yRef + sy / mine.length, od.H);
          const dtP = 4 / 60;
          od.heroVel = [wrapD(nx - od.heroPos[0], od.W) / dtP, wrapD(ny - od.heroPos[1], od.H) / dtP];
          od.heroPos = [nx, ny];
          od.heroCount = mine.length;
          od.heroEnergy = eSum / mine.length;
          if (!foundRoot) od.heroId = mine[0].id;
          ids.sort((a, b) => a - b);
          T.eng.setRideBody(ids);
          if (od.hunterPos) {
            od.hunterDist = Math.hypot(wrapD(od.hunterPos[0] - nx, od.W), wrapD(od.hunterPos[1] - ny, od.H));
          }
        }
      });
    } else if (inChaseWindow && f % 4 === 2) {
      const hCenter = od.hunterPos || od.heroPos;
      T.eng.requestPick(hCenter, 5.5, 0xffffffff, { kind: od.hunterSlot, maxOut: 16 }).then((res) => {
        if (!res || !res.entries?.length) return;
        const hs = res.entries.filter((e) => e.kind === od.hunterSlot);
        if (hs.length) {
          const hx = hs.reduce((a, e) => a + e.x, 0) / hs.length;
          const hy = hs.reduce((a, e) => a + e.y, 0) / hs.length;
          od.hunterPos = [hx, hy];
          od.hunterDist = Math.hypot(wrapD(hx - od.heroPos[0], od.W), wrapD(hy - od.heroPos[1], od.H));
        }
      });
    }

    // 4A. CONTINUOUS 8-SECOND DUAL-ACTOR PREDATOR CHOREOGRAPHY (21.4s -> 29.4s)!
    // Drives real Tidemote will-steering on sim.hand.cut (flagellum, drag & collisions stay 100% live!),
    // then fades grip -> 0.0 at 29.4s so the predator glides off-screen and resumes 100% natural organism physics!
    if (od.hunterSlot >= 0 && od.hunterPos && t >= 21.4 && t <= 29.45) {
      const hx = od.hunterPos[0], hy = od.hunterPos[1];
      // Aim just behind hero's tail so it looks like a relentless tail-chase instead of ramming head-on!
      const vNorm = Math.hypot(od.heroVel[0], od.heroVel[1]);
      const tailX = vNorm > 0.2 ? (od.heroVel[0] / vNorm) * 0.14 : tanX * 0.14;
      const tailY = vNorm > 0.2 ? (od.heroVel[1] / vNorm) * 0.14 : tanY * 0.14;
      const aimX = wrap(od.heroPos[0] - tailX, od.W);
      const aimY = wrap(od.heroPos[1] - tailY, od.H);
      const pdx = wrapD(aimX - hx, od.W);
      const pdy = wrapD(aimY - hy, od.H);
      const pDist = Math.hypot(pdx, pdy) || 1e-4;
      const pDirX = pdx / pDist, pDirY = pdy / pDist;
      const trueDist = od.hunterDist != null ? od.hunterDist : pDist;

      let dirX = pDirX, dirY = pDirY;
      let spd = 1.55;
      let grip = 0.82;

      if (t < 23.0) {
        // Phase A (21.4s -> 23.0s): Menacing creep-in from off-screen upper-left!
        spd = 1.52;
        grip = 0.80 * ss01(21.4, 21.65, t);
      } else if (t < 27.95) {
        // Phase B (23.0s -> 27.95s): ~5 FULL SECONDS of relentless lunging pursuit right on hero's weaving tail!
        const surge = 0.24 * Math.sin((t - 23.0) * 3.3);
        const baseChase = 1.66 + surge;
        // Closed-loop rubberband keeps predator thrillingly close (0.50 .. 0.80 u) without bumping/stalling!
        const catchBoost = trueDist > 0.72 ? Math.min(0.65, (trueDist - 0.72) * 1.15) : 0;
        const closeCushion = trueDist < 0.54 ? Math.max(0.50, (trueDist - 0.26) / 0.28) : 1.0;
        spd = (baseChase + catchBoost) * closeCushion;
        grip = 0.86;
      } else {
        // Phase C (27.95s -> 29.45s): Hero breaks free -> predator smoothly peels off DOWNWARD-LEFT out of frame!
        const breakU = ss01(27.95, 28.50, t);
        const exitX = -tanX * 0.68 - tanY * 0.73; // downward-left (+norm is (-tanY, +tanX))
        const exitY = -tanY * 0.68 + tanX * 0.73;
        const bx = pDirX * (1 - breakU) + exitX * breakU;
        const by = pDirY * (1 - breakU) + exitY * breakU;
        const bl = Math.hypot(bx, by) || 1;
        dirX = bx / bl;
        dirY = by / bl;
        spd = 1.38;
        grip = 0.86 * (1 - ss01(28.90, 29.45, t));
      }
      od.hVx = dirX * spd;
      od.hVy = dirY * spd;
      od.hGrip = grip;
    } else {
      od.hVx = 0;
      od.hVy = 0;
      od.hGrip = 0;
    }

    // 4B. STEER HERO CELL/ORGANISM SMOOTHLY (starts RIGHT ON bar 1:0 = 3.40s!)
    // Calm cruise through Reef & Filament -> visibly accelerates & weaves S-curves during the 5s pursuit (22.8s->27.9s)
    // -> hits decisive escape burst (27.9s->29.3s) -> smoothly decelerates right back to calm speed (29.3s->31.2s)!
    if (od.heroSlot >= 0 && od.heroId !== 0xffffffff && t >= 3.30 && t < 53.5) {
      const chaseEnv = ss01(22.75, 23.15, t) * (1 - ss01(29.25, 30.40, t));
      const burstEnv = ss01(27.75, 28.10, t) * (1 - ss01(29.20, 29.90, t));
      od.panic = chaseEnv;

      let dx = wrapD(tx - od.heroPos[0], od.W);
      let dy = wrapD(ty - od.heroPos[1], od.H);
      let err = Math.hypot(dx, dy);

      // Base speed smoothly reflects each act: calm lead-up -> brisk canyon/exit -> calm pre-chase -> athletic pursuit -> burst -> calm lagoon!
      const baseCruise = t < 12.4 ? 0.56 : (t < 18.2 ? 0.90 : (t < 21.4 ? 1.32 : (t < 22.8 ? 0.64 : 0.52)));
      let maxV = baseCruise + (1.60 - baseCruise) * chaseEnv + 0.90 * burstEnv;

      // Safety close-contact dodge if predator ever closes inside 0.42 u
      if (t >= 22.5 && t <= 29.4 && od.hunterPos && od.hunterDist != null && od.hunterDist < 0.42) {
        const fx = wrapD(od.heroPos[0] - od.hunterPos[0], od.W);
        const fy = wrapD(od.heroPos[1] - od.hunterPos[1], od.H);
        const fl = Math.hypot(fx, fy) || 1;
        dx += (fx / fl) * 0.55;
        dy += (fy / fl) * 0.55;
        err = Math.hypot(dx, dy);
        maxV = Math.max(maxV, 1.95);
      }
      const gain = chaseEnv > 0.1 ? 2.4 : 1.75;
      const vMag = Math.min(maxV, err * gain);
      const vx = err > 1e-4 ? (dx / err) * vMag : 0;
      const vy = err > 1e-4 ? (dy / err) * vMag : 0;
      const gIn = Math.min(1, Math.max(0, (t - 3.30) / 0.7));
      const gOut = Math.min(1, Math.max(0, (53.5 - t) / 3.0));
      T.hand.steer(od.heroId, vx, vy, 0.92 * gIn * gOut, T.eng.simTime, od.heroPos);
    } else if (t >= 53.5) {
      T.hand.steer(0xffffffff);
      T.eng.setRideBody(null);
    }

    // 5. SILKY C2 CAMERA TRACKING + SMOOTHLY BLENDED SOUTHEAST WORLD PAN!
    const dt = 1 / 60;
    const leadWeight = (t > 4.0 && t < 50.0) ? Math.min(1, (t - 4.0) / 2.5) * Math.min(1, (50.0 - t) / 4.0) : 0;
    const viewW = innerWidth / zNow;
    // Slight negative lead during active pursuit so BOTH hero (slightly right-of-center) & pursuing predator (left) stay framed together!
    const chaseFrameBias = ss01(22.2, 23.1, t) * (1 - ss01(28.3, 29.6, t));
    const lead = (0.08 * (1 - chaseFrameBias) - 0.06 * chaseFrameBias) * viewW * leadWeight;

    // Accumulate smooth Southeast (+x, +y) orbital pan velocity as zoom cushions into the full world!
    od.panOffX += 9.5 * panBlend * dt;
    od.panOffY += 5.4 * panBlend * dt;

    const aimX = wrap(od.heroPos[0] + tanX * lead + od.panOffX, od.W);
    const aimY = wrap(od.heroPos[1] + tanY * lead + od.panOffY, od.H);

    // Critically damped spring (w = 3.0 rad/s -> silky gimbal glide, seamlessly blends zoom into SE pan!)
    const wCam = 3.0;
    const ex = wrapD(od.camX - aimX, od.W), ey = wrapD(od.camY - aimY, od.H);
    const eFac = Math.exp(-wCam * dt);
    const c2x = od.camVx + wCam * ex, c2y = od.camVy + wCam * ey;
    od.camX = wrap(aimX + (ex + c2x * dt) * eFac, od.W);
    od.camY = wrap(aimY + (ey + c2y * dt) * eFac, od.H);
    od.camVx = (c2x - wCam * (ex + c2x * dt)) * eFac;
    od.camVy = (c2y - wCam * (ey + c2y * dt)) * eFac;

    T.cam.x = od.camX;
    T.cam.y = od.camY;
    T.cam.anchor = null;
    T.cam.zoom = T.cam.zoomTarget = Math.max(1, zNow / od.kFit);

    if (logBeat) {
      const rec = {
        t: +t.toFixed(2), z: Math.round(zNow), heroN: od.heroCount, heroE: +od.heroEnergy.toFixed(2),
        pos: [+od.heroPos[0].toFixed(2), +od.heroPos[1].toFixed(2)],
      };
      if (od.hunterDist != null && t >= 20.5 && t <= 30.0) {
        rec.hDist = +od.hunterDist.toFixed(2);
        rec.panic = +od.panic.toFixed(2);
        rec.hGrip = +od.hGrip.toFixed(2);
      }
      if (panBlend > 0.01) rec.cam = [+od.camX.toFixed(1), +od.camY.toFixed(1)];
      od.statsLog.push(rec);
    }
  }, [f, t, tx, ty, tanX, tanY, zNow, wantSpeed, panBlend,
      f >= 0 && (f % 120 === 0 || (t >= 20.5 && t <= 29.5 && f % 30 === 0))]);
};

// ============================================================================
// 5. FILM THE CONTINUOUS SINGLE-TAKE ODYSSEY! (pre=36 so background specks drift on frame 0!)
// ============================================================================
log(`Filming ${v.name} (${totalFrames} frames = ${v.secs}s @ ${v.vw * v.scale}x${v.vh * v.scale} 60fps)...`);
await shot(v.name, totalFrames, {
  pre: 36,
  each: eachFrame,
  meta: {
    cat: 'macro',
    scripted: 'odyssey_v5',
    zoom: [Math.round(zStart), 'fit'],
    speed: 1,
    move: 'odyssey',
  },
});

const telemetry = await T(() => globalThis.__od.statsLog);
log('Telemetry summary:');
for (const r of telemetry) log(' ', JSON.stringify(r));
fs.writeFileSync(toWin(`${v.out}/${v.name}.telemetry.json`), JSON.stringify(telemetry, null, 2));

await P.close();

// ============================================================================
// 6. GENERATE 12-FRAME BEAT CONTACT SHEET FOR DIRECTOR CRITIQUE!
// ============================================================================
const mp4 = `${v.out}/${v.name}.mp4`;
const sheet = `${v.out}/${v.name}_beats.jpg`;
const labels = [
  [0.8,  '00.8s SILT GRAIN'],
  [1.7,  '01.7s SILT SPARK!'],
  [14.5, '14.5s REEF CANYON'],
  [18.3, '18.3s FILAMENT'],
  [21.6, '21.6s HUNTER CREEPS'],
  [24.5, '24.5s PURSUIT MID'],
  [27.8, '27.8s ESCAPE BURST'],
  [32.5, '32.5s SUNLIT BLOOM'],
  [36.5, '36.5s TURQUOISE KIDS'],
  [40.5, '40.5s YELLOW SWARM'],
  [48.0, '48.0s SEA OF LIFE'],
  [64.5, '64.5s WORLD SE PAN'],
].filter(([t]) => t < +v.secs - 0.2);

const filterParts = [];
const inputs = [];
labels.forEach(([t, txt], i) => {
  inputs.push('-ss', t.toFixed(2), '-i', mp4);
  filterParts.push(`[${i}:v]scale=480:270,drawbox=x=0:y=0:w=240:h=26:color=black@0.65:t=fill,drawtext=text='${txt}':x=8:y=6:fontsize=16:fontcolor=white[v${i}]`);
});
const cols = 4, rows = Math.ceil(labels.length / cols);
for (let k = 0; k < cols * rows - labels.length; k++) {
  filterParts.push(`color=c=black:s=480x270:d=0.1[v${labels.length + k}]`);
}
const allV = Array.from({ length: cols * rows }, (_, i) => `[v${i}]`).join('');
filterParts.push(`${allV}xstack=inputs=${cols * rows}:layout=${Array.from({ length: cols * rows }, (_, i) => `${(i % cols) * 480}_${Math.floor(i / cols) * 270}`).join('|')}[out]`);

const r = spawnSync('wsl.exe', [
  '-e', 'ffmpeg', '-loglevel', 'error', '-y',
  ...inputs, '-filter_complex', filterParts.join(';'),
  '-map', '[out]', '-frames:v', '1', '-q:v', '3', sheet,
], { encoding: 'utf8' });
if (r.status) log('contact sheet warning:', r.stderr);
else log('Wrote director beat contact sheet:', sheet);
log('DONE!');
