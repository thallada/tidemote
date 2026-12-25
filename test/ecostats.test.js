import test from 'node:test';
import assert from 'node:assert/strict';
import {
  communitySample, summarizeRun, summarizeEnsemble, compareEnsembles, checkTargets, wilson, spread, quantile, packing, spatial,
} from '../src/ecostats.js';

const genome = (serial, o = {}) => ({ serial, depth: 0, photo: 0, dGlint: 1, dHusk: 0, dFlesh: 0, swim: 1, advect: 0.5,
  adhesion: 0, size: 1, lifespan: 100, reproE: 1, ...o });
const plant = (serial) => genome(serial, { photo: 0.9, swim: 0, advect: 0.05 });

test('Hill numbers of an even and an uneven community', () => {
  const even = communitySample([1, 2, 3, 4].map((s) => ({ pop: 25, genome: genome(s) })), 0.15);
  assert.ok(Math.abs(even.effSpecies - 4) < 1e-9);
  assert.ok(Math.abs(even.hill2 - 4) < 1e-9);
  assert.equal(even.maxShare, 0.25);
  const uneven = communitySample([{ pop: 97, genome: genome(1) }, { pop: 1, genome: genome(2) },
    { pop: 1, genome: genome(3) }, { pop: 1, genome: plant(4) }], 0.15);
  assert.ok(uneven.effSpecies < 1.3 && uneven.hill2 < uneven.effSpecies);
  assert.equal(uneven.top.length, 1);
  assert.ok(Math.abs(uneven.diet.producer - 0.01) < 1e-9);
});

function series(fn, minutes = 10) {
  const out = [];
  for (let t = 5; t <= minutes * 60; t += 5) out.push({ t, ...fn(t) });
  return out;
}
const world = (species) => communitySample(species.map(([serial, pop, g]) => ({ pop, genome: g ?? genome(serial) })), 0.15);

test('summarizeRun: a stable three-guild world', () => {
  const samples = series(() => world([[1, 300, plant(1)], [2, 200], [3, 150, genome(3, { dFlesh: 1, dGlint: 0 })]]));
  const r = summarizeRun(samples, { count: 2000 });
  assert.equal(r.persisted, true);
  assert.equal(r.lateGuilds, 3);
  assert.equal(r.foodWeb, true);
  assert.equal(r.monoculture, false);
  assert.equal(r.leaderChanges, 0);
  assert.equal(r.outcome, 'producer+grazer+predator');
  assert.ok(Math.abs(r.lateLivingFrac - 0.325) < 1e-9);
  assert.equal(r.lateLivingCV, 0);
});

test('summarizeRun: collapse, monoculture, leader changes and lost guilds', () => {
  const collapse = series((t) => world(t < 300 ? [[1, 500, plant(1)], [2, 500]] : [[2, 10]]));
  const c = summarizeRun(collapse, { count: 2000 });
  assert.equal(c.persisted, false);
  assert.equal(c.outcome, 'collapsed');
  assert.equal(c.guildsLost, 1);
  // The leader alternates every minute; one-sample blips do not count.
  const swap = series((t) => world(Math.floor(t / 60) % 2 || t === 125 ? [[1, 900], [2, 100]] : [[1, 100], [2, 900]]));
  const s = summarizeRun(swap, { count: 2000 });
  assert.equal(s.monoculture, true);
  assert.ok(s.outcome.startsWith('mono:'));
  assert.equal(s.leaderChanges, 8);
  assert.equal(summarizeRun(series(() => world([[1, 5]]), 0.5), { count: 10 }), null);
});

test('wilson interval, quantile and spread', () => {
  const [lo, hi] = wilson(8, 10);
  assert.ok(lo > 0.44 && lo < 0.5 && hi > 0.94 && hi < 0.97);
  assert.deepEqual(wilson(0, 0), [0, 1]);
  assert.equal(quantile([3, 1, 2], 0.5), 2);
  assert.equal(spread([[0, 0], [3, 4]]), 5);
  assert.equal(spread([[1, 1], [1, 1], [1, 1]]), 0);
});

function fakeRuns(n, seed, f) {
  let s = seed;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  return Array.from({ length: n }, () => f(r));
}
const healthy = (r) => ({ persisted: r() < 0.95, foodWeb: r() < 0.8, producersPersist: true, monoculture: r() < 0.1,
  lateGuilds: 3 + (r() < 0.5), lateEffSpecies: 15 + r() * 6, lateHill2: 10, lateLivingFrac: 0.3, notableSpecies: 12,
  leaderChanges: 3, guildsLost: 0, lateLivingCV: 0.1, outcome: ['a', 'b', 'c', 'd'][Math.floor(r() * 4)],
  fingerprint: [r(), r(), r()] });

test('compareEnsembles: equivalent ensembles do not regress, a broken one does', () => {
  const base = fakeRuns(24, 1, healthy);
  const same = compareEnsembles(base, fakeRuns(24, 2, healthy), { iters: 1000 });
  assert.ok(same.every((row) => row.verdict !== 'regressed'), JSON.stringify(same.filter((row) => row.verdict === 'regressed')));
  const broken = fakeRuns(24, 3, (r) => ({ ...healthy(r), foodWeb: r() < 0.2, monoculture: r() < 0.7,
    lateEffSpecies: 4 + r() * 2, lateGuilds: 1 + (r() < 0.3), outcome: 'mono:grazer', fingerprint: [0.5, 0.5, 0.5 + r() * 0.05] }));
  const rows = compareEnsembles(base, broken, { iters: 1000 });
  const regressed = rows.filter((row) => row.verdict === 'regressed').map((row) => row.key);
  for (const key of ['foodWeb', 'notMonoculture', 'lateEffSpecies', 'lateGuilds', 'spread', 'modalOutcome']) assert.ok(regressed.includes(key), key);
  assert.ok(!regressed.includes('lateHill2'), 'ungated metrics never regress');
});

test('summarizeEnsemble and checkTargets', () => {
  const s = summarizeEnsemble(fakeRuns(20, 4, healthy));
  assert.equal(s.runs, 20);
  assert.ok(s.metrics.persisted.rate > 0.5 && s.metrics.persisted.ci[1] <= 1);
  assert.ok(s.metrics.lateEffSpecies.mean > 15);
  assert.ok(s.group.outcomes > 2 && s.group.modalOutcome < 0.6);
  const rows = checkTargets(s, { persisted: { min: 0.5 }, modalOutcome: { max: 0.1 }, lateGuilds: { min: 3 } });
  assert.deepEqual(rows.map((r) => r.ok), [true, false, true]);
});

// packing and spatial as plainly as they can be written, a list of particles a grid cell: what the sorted arrays in
// ecostats.js must match to the last bit
function plainCells({ u32: u, f32: f }, count, gw, take) {
  const cells = new Map(), list = [];
  for (let i = 0; i < count; i++) {
    if (!take(u[i * 10 + 4], u[i * 10 + 9])) continue;
    list.push(i);
    const c = Math.floor(f[i * 10 + 1]) * gw + Math.floor(f[i * 10]);
    (cells.get(c) || cells.set(c, []).get(c)).push(i);
  }
  return { cells, list };
}
function* plainNear({ f32: f }, cells, [gw, gh], i) {
  const x = f[i * 10], y = f[i * 10 + 1];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    for (const j of cells.get(((Math.floor(y) + dy + gh) % gh) * gw + ((Math.floor(x) + dx + gw) % gw)) || []) {
      if (j === i) continue;
      let ex = f[j * 10] - x, ey = f[j * 10 + 1] - y;
      ex -= gw * Math.round(ex / gw); ey -= gh * Math.round(ey / gh);
      yield [j, ex, ey];
    }
  }
}
function plainPacking(parts, count, grid, sizeOf) {
  const u = parts.u32, { cells, list } = plainCells(parts, count, grid[0], (k) => k >= 5);
  const drawn = (i) => 0.085 * sizeOf(u[i * 10 + 4]) * (1 - 0.12 * ((u[i * 10 + 9] >>> 4) & 3));
  let packed = 0, deep = 0, touching = 0;
  for (const i of list) {
    let d = 0, t = 0;
    for (const [j, ex, ey] of plainNear(parts, cells, grid, i)) {
      const r = Math.hypot(ex, ey), sum = drawn(i) + drawn(j);
      if (r < 0.5 * sum) d++;
      if (r < 1.2 * sum) t++;
    }
    if (d >= 5) packed++;
    if (t >= 2) touching++;
    deep += d;
  }
  const n = list.length || 1;
  return { packed: packed / n, deep: deep / n, touching: touching / n, maxPile: Math.max(0, ...[...cells.values()].map((l) => l.length)) };
}
// (the shares of neighbors alone: spatial's own loop)
function plainNeighbors(parts, count, grid, guildOf) {
  const u = parts.u32, { cells, list } = plainCells(parts, count, grid[0], (k, info) => k >= 5 && (info & 15) !== 14), acc = {};
  for (const i of list) {
    const k = u[i * 10 + 4], g = guildOf(k), a = (acc[g] ??= { n: 0, nb: 0, kin: 0, plant: 0, guild: 0, rand: 0 });
    let nb = 0, kin = 0, plant = 0, guild = 0;
    for (const [j, ex, ey] of plainNear(parts, cells, grid, i)) {
      if (ex * ex + ey * ey > 1) continue;
      const kj = u[j * 10 + 4];
      nb++; if (kj === k) kin++; if (guildOf(kj) === 'producer') plant++; if (guildOf(kj) === g) guild++;
    }
    a.n++; a.rand += (list.filter((j) => u[j * 10 + 4] === k).length - 1) / Math.max(list.length - 1, 1);
    if (nb) { a.nb++; a.kin += kin / nb; a.plant += plant / nb; a.guild += guild / nb; }
  }
  return Object.fromEntries(Object.entries(acc).map(([g, a]) => [g, { n: a.n, kin: a.nb ? a.kin / a.nb : null, amongP: a.nb ? a.plant / a.nb : null,
    guild: a.nb ? a.guild / a.nb : null, kinRand: a.rand / a.n, alone: 1 - a.nb / a.n }]));
}

test('packing and spatial match a plain search to the last bit, at the limits and on the world\'s edges', () => {
  let seed = 7;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32, pick = (xs) => xs[Math.floor(rnd() * xs.length)];
  const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
  const below = (x) => { f32[0] = x; u32[0]--; return f32[0]; };
  const guilds = ['grazer', 'producer', 'unknown', 'predator', 'scavenger'];
  let limits = 0;
  for (let run = 0; run < 240; run++) {
    const grid = pick([[3, 3], [4, 3], [7, 5], [23, 13]]), n = pick([0, 1, 40, 400]), step = pick([0, 1 / 8, 1 / 32]);
    const parts = { u32: new Uint32Array(n * 10) }; parts.f32 = new Float32Array(parts.u32.buffer);
    // positions anywhere, or on a lattice (distances repeat, and fall on 1 and on half the world), or on the edges as f32
    // rounding leaves them: the far edge itself, a hair before it and a hair before the near one
    const place = (w) => { const x = rnd() * w; return rnd() < 0.15 ? pick([0, -0, w, below(w), -1e-9, 1e-9, w / 2, 1, below(1)]) : step ? Math.round(x / step) * step : x; };
    for (let i = 0; i < n; i++) {
      const near = i && rnd() < 0.4 ? Math.floor(rnd() * i) : -1; // piled on another
      parts.f32[i * 10] = near < 0 ? place(grid[0]) : parts.f32[near * 10];
      parts.f32[i * 10 + 1] = place(grid[1]);
      parts.u32[i * 10 + 4] = Math.floor(rnd() * 14); // under 5: matter
      parts.u32[i * 10 + 7] = i;
      parts.u32[i * 10 + 9] = pick([0, 0, 0, 14]) | (pick([0, 0, 1, 2]) << 4);
    }
    // sizes whose limits (half and 1.2 of two radii summed) are a lattice distance, or the next double either side
    const sizes = Array.from({ length: 14 }, () => {
      if (!step || rnd() < 0.2) return 0.45 + rnd() * 2;
      const r = Math.hypot(Math.ceil(rnd() * 6) * step, Math.floor(rnd() * 6) * step);
      return (r / 0.085 / pick([1, 2.4])) * (1 + pick([-1, 0, 0, 1]) * 2 ** -52);
    });
    const size = (k) => sizes[k], guildOf = (k) => guilds[k % 5];
    assert.deepEqual(packing(parts, n, grid, size), plainPacking(parts, n, grid, size));
    const { cells, list } = plainCells(parts, n, grid[0], (k) => k >= 5);
    // (how many pairs did fall on a limit)
    for (const i of list) for (const [j, ex, ey] of plainNear(parts, cells, grid, i)) {
      const l = 0.085 * size(parts.u32[i * 10 + 4]) + 0.085 * size(parts.u32[j * 10 + 4]);
      if (l && [0.5, 1.2].some((s) => Math.abs(Math.hypot(ex, ey) / (s * l) - 1) < 1e-15)) limits++;
    }
    // (its regions have no place for a cell before the near edge)
    for (let i = 0; i < n; i++) for (const a of [0, 1]) parts.f32[i * 10 + a] = Math.max(0, parts.f32[i * 10 + a]);
    const { stat, pos } = spatial(parts, n, grid, guildOf);
    const shares = Object.fromEntries(Object.entries(stat).filter(([g]) => g !== 'regions').map(([g, { roam, roamP90, ...a }]) => [g, a]));
    const plain = plainNeighbors(parts, n, grid, guildOf);
    assert.deepEqual(shares, plain);
    assert.deepEqual(Object.keys(shares), Object.keys(plain));
    assert.equal(pos.size, list.filter((i) => (parts.u32[i * 10 + 9] & 15) !== 14).length);
  }
  assert.ok(limits > 1000, `only ${limits} pairs lay on a limit`);
});

test('spatial: how far cells moved the short way round, and the light where they are', () => {
  const at = (xs) => { const u = new Uint32Array(xs.length * 10), f = new Float32Array(u.buffer); xs.forEach(([x, y], i) => { f[i * 10] = x; f[i * 10 + 1] = y; u[i * 10 + 4] = 5; u[i * 10 + 7] = i; }); return { u32: u, f32: f }; };
  const light = (x) => x / 32, guildOf = () => 'grazer';
  const { pos } = spatial(at([[31.5, 4], [8, 4]]), 2, [32, 32], guildOf, 5, null, 1, light);
  const { stat } = spatial(at([[0.5, 4], [8, 7]]), 2, [32, 32], guildOf, 5, pos, 2, light);
  assert.equal(stat.grazer.roam, 1.5);
  assert.equal(stat.grazer.lit, (0.5 / 32 + 8 / 32) / 2);
  assert.deepEqual(stat.regions.lead, [[5, 2], [0, 0], [0, 0], [0, 0]]);
});
