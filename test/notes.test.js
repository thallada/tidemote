import test from 'node:test';
import assert from 'node:assert/strict';
import { Notes, readRing, readView, squareOf, EV, TUNE, barrenShape } from '../src/notes.js';
import { NOTE_MAX, NOTE_W, NOTE_WORDS, NOTE_HEAD, NOTE_REC, NOTE_TG, NOTE_TEMPS, FIRST_LIFE, CYST } from '../src/shaders.js';

const NONE = 0xffffffff;
const WORLD = [100, 100];

// a ring holding the given records, its running count `count` (the last of them written last)
function ring(records, count = records.length) {
  const u = new Uint32Array(NOTE_WORDS), f = new Float32Array(u.buffer);
  u[0] = count;
  records.forEach((r, k) => {
    const o = 4 + (((count - records.length + k) >>> 0) % NOTE_MAX) * NOTE_W;
    u[o] = EV[r.ev] | ((r.kind & 1023) << 5) | (((r.akind ?? 0) & 1023) << 15);
    u[o + 1] = r.id; u[o + 2] = r.aid ?? NONE; f[o + 3] = r.x ?? 0; f[o + 4] = r.y ?? 0; u[o + 5] = r.tick ?? 600;
    f[o + 6] = r.ax ?? 0; f[o + 7] = r.ay ?? 0;
  });
  return u;
}

const halfOf = (v) => {
  const f = new Float32Array([v]), i = new Uint32Array(f.buffer)[0];
  const s = (i >>> 16) & 0x8000, e = ((i >>> 23) & 255) - 112, m = (i >>> 13) & 1023;
  return e <= 0 ? s : s | (e << 10) | m;
};

// a scan of the given cells: { id, x, y, kind, cause, vx, vy, fed, tx, torpid, p1, p2 }
function scan(cells, { simTime = 10, tick = 600, rect = [0, 0, 100, 100], grid = [0, 0, 100 / NOTE_TG], temps = 20, ring: r = ring([]), keep = 1 } = {}) {
  const n = cells.length, u = new Uint32Array(NOTE_HEAD + n * NOTE_REC), f = new Float32Array(u.buffer);
  u[0] = n; u[1] = n; u[2] = n;
  for (let k = 0; k < NOTE_TG * NOTE_TG; k++) f[NOTE_TEMPS + k] = typeof temps === 'function' ? temps(k) : temps;
  cells.forEach((c, i) => {
    const o = NOTE_HEAD + i * NOTE_REC;
    u[o] = c.id; f[o + 1] = c.x; f[o + 2] = c.y;
    u[o + 3] = c.kind | ((c.cause ?? 9) << 10) | ((c.img ?? 0) << 16) | ((c.torpid ? 1 : 0) << 27) | ((c.dry ? 1 : 0) << 28) | ((c.will ?? 7) << 29);
    u[o + 4] = halfOf(c.vx ?? 0) | (halfOf(c.vy ?? 0) << 16);
    u[o + 5] = halfOf(c.fed ?? 0.5) | (halfOf(c.tx ?? 0) << 16);
    u[o + 6] = c.p1 ?? NONE; u[o + 7] = c.p2 ?? NONE;
  });
  return { simTime, stepTime: simTime, tick, rect, grid, keep, inView: n, n, head: u.subarray(0, NOTE_HEAD), u32: u, f32: f, ring: r };
}

const SP = {
  [FIRST_LIFE]: { name: 'Hunter', guild: 'predator', topt: 20, tol: 6 },
  [FIRST_LIFE + 1]: { name: 'Prey', guild: 'grazer', topt: 20, tol: 6 },
  [FIRST_LIFE + 2]: { name: 'Weed', guild: 'producer', topt: 24, tol: 4 },
  [FIRST_LIFE + 3]: { name: 'Hardy', guild: 'producer', topt: 30, tol: 10 },
  // (a tree that beats, and a packed body with the beat gene but no tails: its beat moves nothing)
  [FIRST_LIFE + 4]: { name: 'Eel', guild: 'grazer', topt: 20, tol: 6, beat: 0.3, beatHz: 2, tree: true, tail: false },
  [FIRST_LIFE + 5]: { name: 'Lump', guild: 'grazer', topt: 20, tol: 6, beat: 0.3, beatHz: 2, tree: false, tail: false },
};
const H = FIRST_LIFE, P = FIRST_LIFE + 1, Wd = FIRST_LIFE + 2, Hd = FIRST_LIFE + 3;
const notes = () => new Notes({ species: (k) => SP[k] || null, world: () => WORLD, tune: { stepped: false } });
const ctx = (now, o = {}) => ({ now, speed: 1, ppu: 80, phone: false, pool: 20, visible: () => true, ...o });
// a story is told once it has held a moment: look, then look again that moment later
const told = (N, now, o) => { N.update(ctx(now, o)); return N.update(ctx(now + TUNE.hold, o)); };

test('the ring is read from where it was last read, oldest first, across its wrap, with each event\'s sim time', () => {
  const recs = Array.from({ length: 5 }, (_, k) => ({ ev: 'bite', kind: P, akind: H, id: 100 + k, aid: 7, tick: 590 + k }));
  // its running count past 2^32: the five records end at count 3, so they straddle the wrap
  const r = ring(recs, 3);
  const { count, events } = readRing(r, (3 - 5) >>> 0, 600, 10);
  assert.equal(count, 3);
  assert.deepEqual(events.map((e) => e.id), [100, 101, 102, 103, 104]);
  assert.equal(events[0].ev, 'bite');
  assert.equal(events[0].akind, H);
  assert.ok(Math.abs(events[4].t - (10 - 6 / 60)) < 1e-9);
  // the first read takes nothing (what lies in the ring may be old); a read with nothing new, nothing
  assert.equal(readRing(r, null, 600, 10).events.length, 0);
  assert.equal(readRing(r, 3, 600, 10).events.length, 0);
});

test('more events than the ring holds keep the newest NOTE_MAX', () => {
  const r = ring(Array.from({ length: NOTE_MAX }, (_, k) => ({ ev: 'kill', kind: P, id: k })), NOTE_MAX * 3);
  const { events } = readRing(r, 0, 600, 10);
  assert.equal(events.length, NOTE_MAX);
  assert.equal(events[0].id, 0);
});

test('the view reads its cells, their half floats, and its water by squares fixed in the world', () => {
  const v = readView(scan([{ id: 5, x: 99, y: 1, kind: P, vx: 0.25, vy: -1.5, fed: 0.75, tx: 1.25, torpid: true, p1: 9 }], { rect: [90, 95, 20, 20], grid: [96, 96, 2] }), WORLD);
  assert.equal(v.n, 1);
  assert.equal(v.at.get(5), 0);
  assert.equal(v.vx[0], 0.25); assert.equal(v.vy[0], -1.5); assert.equal(v.fed[0], 0.75); assert.equal(v.tx[0], 1.25);
  assert.equal(v.torpid[0], 1); assert.equal(v.p1[0], 9); assert.equal(v.p2[0], NONE);
  // across the world's wrap: x 99 lies in the second square of a grid whose corner is at 96, y 1 in the third
  assert.equal(squareOf(v, 99, 1, WORLD), 2 * NOTE_TG + 1);
  assert.equal(squareOf(v, 50, 1, WORLD), -1);
  // the squares that overlap the view (90..110 by 95..115) are read for its water; those past it are not
  assert.equal(v.sqIn[0], 1); assert.equal(v.sqIn[NOTE_TG - 1], 0); assert.equal(v.sqIn[(NOTE_TG - 1) * NOTE_TG], 0);
});

test('a kill in view is told with its hunter and its quarry, and the same story not again soon', () => {
  const N = notes();
  const cells = [{ id: 1, x: 40, y: 40, kind: H }, { id: 2, x: 41, y: 40, kind: 2, cause: 3 }];
  N.ingest(scan(cells));
  N.ingest(scan(cells, { simTime: 10.1, tick: 606, ring: ring([{ ev: 'kill', kind: P, akind: H, id: 2, aid: 1, x: 41, y: 40, tick: 605 }], 1) }));
  let on = N.update(ctx(100));
  assert.equal(on.length, 1);
  assert.equal(on[0].type, 'hunt');
  assert.equal(on[0].data.actor, 1);
  assert.equal(on[0].data.target, 2);
  assert.equal(on[0].data.kills, 1);
  // a single moment is dropped once read; then its hunter's next kill, soon after, is not told again
  on = N.update(ctx(100 + TUNE.lifeOne + 1));
  assert.ok(on.every((n) => n.exitAt != null));
  N.ingest(scan(cells, { simTime: 30, tick: 1800, ring: ring([{ ev: 'kill', kind: P, akind: H, id: 2, aid: 1, x: 41, y: 40, tick: 1799 }], 2) }));
  on = N.update(ctx(100 + TUNE.lifeOne + 2));
  assert.ok(!on.some((n) => n.exitAt == null && n.type === 'hunt'));
});

test('past four times speed a single moment is not told; what holds for a while still is', () => {
  const N = notes();
  const cells = [{ id: 1, x: 40, y: 40, kind: H }, { id: 2, x: 41, y: 40, kind: 2, cause: 3 }];
  N.ingest(scan(cells));
  N.ingest(scan(cells, { simTime: 10.1, tick: 606, ring: ring([{ ev: 'kill', kind: P, akind: H, id: 2, aid: 1, x: 41, y: 40, tick: 605 }], 1) }));
  assert.equal(N.update(ctx(100, { speed: 16 })).length, 0);
});

test('grazing is told once a pair has bitten often enough, with the grazers counted', () => {
  const N = notes();
  const cells = [];
  for (let k = 0; k < 5; k++) cells.push({ id: 10 + k, x: 30 + k, y: 30, kind: P }, { id: 20 + k, x: 30 + k, y: 31, kind: Wd });
  N.ingest(scan(cells));
  const bites = Array.from({ length: 6 }, (_, k) => ({ ev: k === 5 ? 'grazed' : 'bite', kind: Wd, akind: P, id: 20 + (k % 5), aid: 10 + (k % 5), x: 30, y: 31, tick: 600 + k }));
  N.ingest(scan(cells, { simTime: 10.2, tick: 612, ring: ring(bites, 6) }));
  const on = told(N, 100);
  assert.equal(on.length, 1);
  assert.equal(on[0].type, 'graze');
  assert.equal(on[0].data.bites, 6);
  assert.equal(on[0].data.dead, 1);
  assert.equal(on[0].data.census, P);
});

test('a species in water warmer than it bears is told scalding, beside one that bears it', () => {
  const N = notes();
  const cells = [];
  // the water at 31°: past Weed's 24 + 0.8 · 4, inside Hardy's 30 ± 10
  for (let k = 0; k < 8; k++) cells.push({ id: 10 + k, x: 20 + k, y: 20, kind: Wd, tx: 1.75 }, { id: 30 + k, x: 20 + k, y: 21, kind: Hd, tx: 0.1 });
  N.ingest(scan(cells, { temps: 31 }));
  N.ingest(scan(cells, { temps: 31, simTime: 10.2, tick: 612, ring: ring([0, 1, 2].map((k) => ({ ev: 'scalded', kind: Wd, id: 50 + k, x: 22, y: 20, tick: 610 })), 3) }));
  const on = told(N, 100);
  assert.equal(on.length, 1);
  assert.equal(on[0].type, 'heat');
  assert.equal(on[0].data.kind, Wd);
  assert.equal(on[0].data.scalds, 3);
  assert.equal(on[0].data.fine.kind, Hd);
});

test('the cold: most cells torpid', () => {
  const N = notes();
  const cells = Array.from({ length: 10 }, (_, k) => ({ id: k + 1, x: 10 + k, y: 10, kind: k < 8 ? Wd : Hd, torpid: k < 8 }));
  N.ingest(scan(cells, { temps: 0 }));
  N.ingest(scan(cells, { temps: 0, simTime: 10.2 }));
  const on = told(N, 100);
  assert.equal(on[0].type, 'cold');
  assert.equal(on[0].data.torpid, 8);
  assert.equal(on[0].data.kind, Wd);
});

test('the budget: a few at a time, one arriving at a time, a wide view only the water\'s stories', () => {
  const N = notes();
  const cells = [];
  for (let k = 0; k < 12; k++) for (const kind of [H, P, Wd, Hd]) cells.push({ id: 1000 * kind + k, x: 10 + k * 3, y: 10 + kind, kind, cause: kind === Wd && k < 6 ? CYST : 9, tx: kind === Wd ? 1.5 : 0 });
  const evs = [];
  for (let k = 0; k < 6; k++) evs.push({ ev: 'birth', kind: H, akind: H, id: 5000 + k, aid: 1000 * H, tick: 605 }, { ev: 'cyst', kind: Wd, id: 1000 * Wd + k, tick: 605 }, { ev: 'scalded', kind: Wd, id: 6000 + k, tick: 605 });
  N.ingest(scan(cells));
  N.ingest(scan(cells, { simTime: 10.2, tick: 612, ring: ring(evs, evs.length) }));
  assert.equal(told(N, 100).length, 1);
  assert.equal(N.notes[0].type, 'heat');
  // the next waits its gap
  const t0 = 100 + TUNE.hold;
  assert.equal(N.update(ctx(t0 + TUNE.gap / 2)).filter((n) => n.exitAt == null).length, 1);
  assert.equal(N.update(ctx(t0 + TUNE.gap + 0.1)).filter((n) => n.exitAt == null).length, 2);
  // zoomed out (once the newest has been up its least): only the water's story stays
  const wide = N.update(ctx(t0 + TUNE.gap + 0.2 + TUNE.minLife, { ppu: 5 })).filter((n) => n.exitAt == null);
  assert.deepEqual(wide.map((n) => n.type), ['heat']);
  assert.equal(N.eventMask(5) & (1 << EV.bite), 0);
  assert.notEqual(N.eventMask(80) & (1 << EV.bite), 0);
});

test('a coarse step\'s bite names no grazer: it goes to the nearest in reach whose last meal was that species', () => {
  const N = notes();
  const cells = [];
  for (let k = 0; k < 5; k++) cells.push({ id: 20 + k, x: 30 + 0.1 * k, y: 30, kind: Wd });
  // two of Prey that last ate Weed, beside the plants; a Hunter that last ate Weed too, but out of reach; a Prey that ate nothing
  cells.push({ id: 1, x: 30.3, y: 30.2, kind: P, img: Wd }, { id: 2, x: 30.1, y: 29.8, kind: P, img: Wd }, { id: 3, x: 33, y: 30, kind: H, img: Wd }, { id: 4, x: 30.05, y: 30, kind: P });
  N.ingest(scan(cells));
  const bites = Array.from({ length: 5 }, (_, k) => ({ ev: 'bite', kind: Wd, id: 20 + k, x: 30 + 0.1 * k, y: 30, tick: 600 + k }));
  N.ingest(scan(cells, { simTime: 10.2, tick: 612, ring: ring(bites, 5) }));
  const on = told(N, 100);
  assert.equal(on.length, 1);
  assert.equal(on[0].data.akind, P);
  assert.equal(on[0].data.bites, 5);
});

test('a crowd biting faster than the ring is read: a share of bites is asked for, and each written counts for those left out', () => {
  const N = notes();
  const cells = [];
  for (let k = 0; k < 5; k++) cells.push({ id: 10 + k, x: 30 + k, y: 30, kind: P }, { id: 20 + k, x: 30 + k, y: 31, kind: Wd });
  N.ingest(scan(cells));
  // more than half the ring in one read: half as many bites asked for next
  N.ingest(scan(cells, { simTime: 10.1, ring: ring([], NOTE_MAX) }));
  assert.equal(N.biteKeep, 0.5);
  // read at a quarter: each bite stands for four
  const bites = Array.from({ length: 3 }, (_, k) => ({ ev: 'bite', kind: Wd, akind: P, id: 20 + k, aid: 10 + k, x: 30, y: 31, tick: 600 }));
  const s = scan(cells, { simTime: 10.2, ring: ring(bites, NOTE_MAX + 3) });
  s.biteKeep = 0.25;
  N.ingest(s);
  const on = told(N, 100);
  assert.equal(on[0].type, 'graze');
  assert.equal(on[0].data.bites, 12);
  // a quiet read asks for more again
  assert.ok(N.biteKeep > 0.5);
});

// a chain of n cells of kind k bonded each to the next, from (x, y) along x, moving at (vx, vy)
const chain = (n, k, x, y, vx = 0, vy = 0, id0 = 100) => Array.from({ length: n }, (_, i) => ({ id: id0 + i, x: x + 0.2 * i, y, kind: k, vx, vy,
  p1: i > 0 ? id0 + i - 1 : NONE, p2: i < n - 1 ? id0 + i + 1 : NONE }));

test('an organism: cells bonded into one body are told as one, its shape and size; one moving fast, swimming', () => {
  let N = notes();
  N.ingest(scan(chain(8, Wd, 20, 20)));
  N.ingest(scan(chain(8, Wd, 20, 20), { simTime: 10.2 }));
  let on = told(N, 100);
  assert.equal(on.length, 1);
  assert.equal(on[0].type, 'body');
  assert.equal(on[0].data.cells, 8);
  assert.equal(on[0].data.form, 'filament');
  assert.ok(Math.abs(on[0].data.size - 1.4) < 0.01);
  // the same body, two body lengths a second toward +x: swimming, its heading east
  N = notes();
  const fast = chain(8, Wd, 20, 20, 2.8, 0);
  N.ingest(scan(fast));
  N.ingest(scan(fast, { simTime: 10.2 }));
  on = told(N, 100);
  assert.equal(on[0].type, 'swim');
  assert.ok(Math.abs(on[0].data.lengths - 2) < 0.01);
  assert.ok(Math.abs(on[0].data.heading) < 1e-6);
  assert.deepEqual(on[0].track, [on[0].data.anchor]);
});

test('a hunter heading for a cell of the species it last ate is told stalking it', () => {
  const N = notes();
  const cells = [{ id: 1, x: 40, y: 40, kind: H, img: P, vx: 1, vy: 0.1 }, { id: 2, x: 40.8, y: 40, kind: P },
    // one behind it, nearer, is not what it heads for
    { id: 3, x: 39.6, y: 40, kind: P }];
  N.ingest(scan(cells));
  N.ingest(scan(cells, { simTime: 10.2 }));
  const on = told(N, 100);
  assert.equal(on[0].type, 'stalk');
  assert.equal(on[0].data.actor, 1);
  assert.equal(on[0].data.target, 2);
});

test('the food web in view: who ate whom, by bites and kills', () => {
  const N = notes();
  const cells = [];
  for (const k of [H, P, Wd, Hd]) for (let i = 0; i < 3; i++) cells.push({ id: 100 * k + i, x: 10 + i * 5, y: 10 + k, kind: k });
  N.ingest(scan(cells));
  const evs = [];
  for (let i = 0; i < 4; i++) evs.push({ ev: 'bite', kind: Wd, akind: P, id: 100 * Wd, aid: 100 * P, tick: 600 }, { ev: 'bite', kind: Hd, akind: P, id: 100 * Hd, aid: 100 * P + 1, tick: 600 });
  evs.push({ ev: 'kill', kind: P, akind: H, id: 100 * P + 2, aid: 100 * H, tick: 600 }, { ev: 'kill', kind: P, akind: H, id: 100 * P + 2, aid: 100 * H, tick: 601 });
  N.ingest(scan(cells, { simTime: 10.2, tick: 612, ring: ring(evs, evs.length) }));
  N.update(ctx(100));
  const web = N.cands.find((c) => c.type === 'web');
  assert.ok(web);
  const e = (from, to) => web.edges.find((x) => x.from === from && x.to === to);
  assert.equal(e(Wd, P).bites, 4);
  assert.equal(e(Hd, P).bites, 4);
  assert.equal(e(P, H).kills, 2);
  assert.equal(web.nodes.length, 4);
});

test('a species\' balance: born against died, by cause', () => {
  const N = notes();
  const cells = Array.from({ length: 8 }, (_, i) => ({ id: 10 + i, x: 20 + i, y: 20, kind: P }));
  N.ingest(scan(cells));
  const evs = [];
  for (let i = 0; i < 4; i++) evs.push({ ev: 'birth', kind: P, akind: P, id: 50 + i, aid: 10, tick: 600 });
  for (let i = 0; i < 6; i++) evs.push({ ev: 'grazed', kind: P, id: 60 + i, tick: 600 });
  for (let i = 0; i < 3; i++) evs.push({ ev: 'starved', kind: P, id: 70 + i, tick: 600 });
  N.ingest(scan(cells, { simTime: 10.2, tick: 612, ring: ring(evs, evs.length) }));
  N.update(ctx(100));
  const b = N.cands.find((c) => c.type === 'balance');
  assert.equal(b.born, 4); assert.equal(b.dead, 9); assert.equal(b.died.grazed, 6); assert.equal(b.died.starved, 3);
});

test('sister species: three of one genus in view', () => {
  const sp = { ...SP, [Hd + 1]: { name: 'Hardy Two', guild: 'producer', genus: 7, genusName: 'Hardy' }, [Hd + 2]: { name: 'Hardy Three', guild: 'producer', genus: 7, genusName: 'Hardy' } };
  sp[Hd] = { ...SP[Hd], genus: 7, genusName: 'Hardy' };
  const N = new Notes({ species: (k) => sp[k] || null, world: () => WORLD, tune: { stepped: false } });
  const cells = [];
  for (const k of [Hd, Hd + 1, Hd + 2]) for (let i = 0; i < 3; i++) cells.push({ id: 100 * k + i, x: 10 + i, y: k, kind: k });
  N.ingest(scan(cells));
  N.ingest(scan(cells, { simTime: 10.2 }));
  N.update(ctx(100));
  const g = N.cands.find((c) => c.type === 'genus');
  assert.equal(g.species, 3);
  assert.equal(g.genusName, 'Hardy');
});

test('a note may begin while the view pans, if what it points at will still show; the camera setting off takes the notes with it', () => {
  const N = notes();
  N.ingest(scan(chain(8, Wd, 20, 20)));
  N.ingest(scan(chain(8, Wd, 20, 20), { simTime: 10.2 }));
  // the view shows x from 0 to 50: a pan of 20 units a second takes the body (at x 20) out of it within two seconds
  const view = { visible: (x) => x > 0 && x < 50 };
  assert.equal(told(N, 100, { ...view, camVel: [20, 0] }).length, 0);
  // a gentle pan keeps it in view: told
  const on = told(N, 101, { ...view, camVel: [2, 0] });
  assert.equal(on.length, 1);
  N.update(ctx(102, { leaving: true }));
  assert.ok(N.notes.every((n) => n.exitAt != null));
});

test('a story is told only once it has held a moment; a note whose cell has left the view goes after a grace, never before its least', () => {
  const N = notes();
  N.ingest(scan(chain(8, Wd, 20, 20)));
  N.ingest(scan(chain(8, Wd, 20, 20), { simTime: 10.2 }));
  assert.equal(N.update(ctx(100)).length, 0);
  assert.equal(N.update(ctx(100 + TUNE.hold)).length, 1);
  const n = N.notes[0];
  n.readAt = n.born; // (as the view marks it, once its label can be read)
  // its anchor out of view: kept a moment (it may come back), and in any case until it has been up its least; then gone
  const away = { visible: (x) => x > 50 }, born = n.born;
  N.update(ctx(born + 0.3, away));
  N.update(ctx(born + 0.3 + TUNE.grace + 0.1, away));
  assert.equal(n.exitAt, null);
  N.update(ctx(born + TUNE.minLife + 0.1, away));
  assert.notEqual(n.exitAt, null);
});

test('a community: a dense clump of several species, what it holds and why it holds together', () => {
  const N = notes();
  const cells = [];
  // a sparse view, one cell every 12 units, and a clump of four species, 30 each, in an 8-unit square
  for (let x = 2; x < 100; x += 12) for (let y = 2; y < 100; y += 12) cells.push({ id: cells.length + 1, x, y, kind: Wd });
  [H, P, Wd, Hd].forEach((k, s) => { for (let i = 0; i < 30; i++) cells.push({ id: 1000 + 100 * s + i, x: 40.5 + ((i * 7 + s) % 30) / 4, y: 40.5 + ((i * 11 + s * 3) % 30) / 4, kind: k }); });
  N.ingest(scan(cells));
  const bites = Array.from({ length: 12 }, (_, k) => ({ ev: 'bite', kind: Wd, akind: P, id: 1200 + k, aid: 1100 + k, x: 42, y: 42, tick: 600 }));
  N.ingest(scan(cells, { simTime: 10.2, tick: 612, ring: ring(bites, 12) }));
  N.update(ctx(100));
  const c = N.cands.find((x) => x.type === 'clump');
  assert.ok(c);
  assert.equal(c.species, 4);
  assert.equal(c.many, 4);
  assert.ok(c.why.some(([k]) => k === 'grazing'));
  // the same clump is the same story on the next look
  const key = c.key;
  N.ingest(scan(cells, { simTime: 10.4, tick: 624 }));
  N.update(ctx(101));
  assert.equal(N.cands.find((x) => x.type === 'clump').key, key);
});

test('once shown a note stays its least, and the same kind of story about the same species waits', () => {
  const N = notes();
  N.ingest(scan(chain(8, Wd, 20, 20)));
  N.ingest(scan(chain(8, Wd, 20, 20), { simTime: 10.2 }));
  told(N, 100);
  const n = N.notes[0];
  n.readAt = n.born;
  // its cell gone from view at once: it stays until it has been up its least
  const gone = { visible: () => false };
  N.update(ctx(n.born + 1, gone));
  assert.equal(n.exitAt, null);
  N.update(ctx(n.born + TUNE.minLife + 0.1, gone));
  assert.notEqual(n.exitAt, null);
  // another body of the same species, soon after: not told
  N.ingest(scan(chain(8, Wd, 60, 60, 0, 0, 500), { simTime: 11 }));
  told(N, n.born + TUNE.minLife + TUNE.gap + 1);
  assert.ok(!N.notes.some((m) => m !== n && m.exitAt == null && m.type === 'body'));
});

test('a note keeps the cells it points at while they live: a later bite by another grazer does not move it', () => {
  const N = notes();
  const cells = [];
  for (let k = 0; k < 5; k++) cells.push({ id: 10 + k, x: 30 + k, y: 30, kind: P }, { id: 20 + k, x: 30 + k, y: 31, kind: Wd });
  N.ingest(scan(cells));
  const bite = (aid, id, tick) => ({ ev: 'bite', kind: Wd, akind: P, id, aid, x: 30, y: 31, tick });
  N.ingest(scan(cells, { simTime: 10.2, tick: 612, ring: ring(Array.from({ length: 6 }, (_, k) => bite(10, 20, 600 + k)), 6) }));
  told(N, 100);
  const n = N.notes[0];
  assert.equal(n.data.actor, 10);
  // the newest bite now by grazer 14 on plant 24: the note still points at 10
  N.ingest(scan(cells, { simTime: 10.6, tick: 636, ring: ring([bite(14, 24, 635)], 7) }));
  N.update(ctx(101 + TUNE.detectEvery));
  assert.equal(n.data.actor, 10);
  assert.ok(n.data.bites >= 7);
});

test('cells stranded on dry land are told as stranded', () => {
  const N = notes();
  const cells = Array.from({ length: 8 }, (_, k) => ({ id: k + 1, x: 10 + k, y: 10, kind: Wd, dry: k < 6, cause: k < 2 ? CYST : 9 }));
  N.ingest(scan(cells));
  N.ingest(scan(cells, { simTime: 10.2 }));
  N.update(ctx(100));
  const c = N.cands.find((x) => x.type === 'stranded');
  assert.equal(c.cells, 6);
  assert.equal(c.cysts, 2);
});

test('the auto camera flying on keeps a note about cells that will show where it goes, and takes the rest', () => {
  const N = notes();
  N.ingest(scan(chain(8, Wd, 20, 20)));
  N.ingest(scan(chain(8, Wd, 20, 20), { simTime: 10.2 }));
  told(N, 100);
  const n = N.notes[0];
  n.readAt = n.born;
  // flying to a view about the body: it stays
  N.update(ctx(101, { leaving: true, dest: { x: 21, y: 20, w: 20, h: 12 } }));
  assert.equal(n.exitAt, null);
  // flying elsewhere: it goes
  N.update(ctx(102, { leaving: true, dest: { x: 70, y: 70, w: 20, h: 12 } }));
  assert.notEqual(n.exitAt, null);
});

test('two species meet where each holds a ground of its own; two crowds mixed through each other do not', () => {
  // grounds side by side: Weed thick in x 20–48, Hardy in x 52–80, one cell a unit
  const side = [];
  for (let x = 20; x < 48; x++) for (let y = 30; y < 70; y++) side.push({ id: side.length + 1, x: x + 0.5, y: y + 0.5, kind: Wd }, { id: side.length + 2, x: x + 32.5, y: y + 0.5, kind: Hd });
  // the same cells mixed through one ground, each species thicker in every other square (so the squares each holds
  // most still border one another)
  const s = 100 / NOTE_TG, mixed = side.map((c, q) => {
    const x = 20 + (q >> 1) % 60 + 0.5, y = 30 + Math.floor((q >> 1) / 60) % 40 + 0.5, odd = (Math.floor(x / s) + Math.floor(y / s)) % 2;
    return { ...c, x, y, kind: (q % 5 < 3) === !!odd ? Wd : Hd };
  });
  const front = (cells) => {
    const N = notes();
    N.ingest(scan(cells));
    N.ingest(scan(cells, { simTime: 10.2 }));
    N.update(ctx(100, { ppu: 10 }));
    return N.cands.find((x) => x.type === 'front');
  };
  const f = front(side);
  assert.ok(f);
  assert.deepEqual([f.a.kind, f.b.kind].sort(), [Wd, Hd].sort());
  assert.equal(front(mixed), undefined);
});

test('a beating body is told only when its beat plainly moves it: a tree or tails, its cells swinging hard about it', () => {
  const Eel = FIRST_LIFE + 4, Lump = FIRST_LIFE + 5;
  // a chain whose cells swing across it, every other one each way, at `sw` world units a second
  const swinging = (k, sw) => chain(8, k, 20, 20).map((c, i) => ({ ...c, vy: i % 2 ? sw : -sw }));
  const beat = (cells) => {
    const N = notes();
    N.ingest(scan(cells));
    N.ingest(scan(cells, { simTime: 10.2 }));
    N.update(ctx(100));
    return N.cands.find((x) => x.type === 'beat');
  };
  const b = beat(swinging(Eel, 0.4));
  assert.ok(b);
  assert.equal(b.cells, 8);
  // barely swinging: within the jostle of cells that do not beat
  assert.equal(beat(swinging(Eel, 0.1)), undefined);
  // a packed body with the gene but no tails: its beat moves nothing, whatever its cells do
  assert.equal(beat(swinging(Lump, 0.4)), undefined);
  // swinging hard but at rest (its will to beat a seventh): swung by its neighbors or the water, it is not beating
  assert.equal(beat(swinging(Eel, 0.4).map((c) => ({ ...c, will: 1 }))), undefined);
  assert.ok(beat(swinging(Eel, 0.4).map((c) => ({ ...c, will: 4 }))));
});

test('balance split bar keeps large negative and positive totals inside the annotation plate', async () => {
  const { createNoteView } = await import('../src/noteview.js');
  const plates = [], texts = [];
  const noopPath = () => ({ moveTo() {}, lineTo() {}, arc() {}, rect() {}, closePath() {} });
  const g = {
    font: '', fontStretch: 'normal', letterSpacing: '0px', textAlign: 'left', fillStyle: '', strokeStyle: '', lineWidth: 1, lineJoin: 'miter', globalAlpha: 1,
    save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, rect() {}, clip() {}, stroke() {}, fill() {}, setLineDash() {},
    newPath: noopPath, hatch: () => '', strokeText() {},
    measureText: (s) => ({ width: s.length * 8.5 }),
    fillRect(x, y, w, h) { if (this.fillStyle === 'rgba(4,7,8,0.8)') plates.push({ l: x, t: y, r: x + w, b: y + h }); },
    fillText(s, x, y) {
      const w = s.length * 8.5, l = this.textAlign === 'right' ? x - w : this.textAlign === 'center' ? x - w / 2 : x;
      texts.push({ s, l, r: l + w, y });
    },
  };
  for (const [cx, born, dead] of [[20, 613, 2650], [80, 98765, 123456]]) {
    plates.length = 0; texts.length = 0;
    const view = createNoteView(g);
    const cells = Array.from({ length: 6 }, (_, i) => ({ id: i + 1, x: cx + (i % 3), y: 50 + (i >> 1), vx: 0, vy: 0, kind: Wd }));
    const N = notes();
    N.ingest(scan(cells));
    N.update(ctx(10));
    const note = { id: 1, type: 'balance', born: 0, exitAt: null, data: { type: 'balance', kind: Wd, born, dead, died: { scalded: Math.round(dead * 0.6), starved: dead - Math.round(dead * 0.6) } } };
    view.draw({
      now: 2, dt: 1 / 60, ppu: 10, world: [100, 100], notes: [note], model: N,
      species: () => ({ name: 'Yuskol Luvilix', guild: 'producer', col: '#cfe86a' }),
      project: (p) => [p.x * 10, p.y * 10], radius: () => 5,
      open: { l: 0, t: 0, r: 1000, b: 1000 }, avoid: [], phone: false, roster: false, cap: 64,
    });
    assert.equal(plates.length, 1, 'draws one balance plate');
    const plate = plates[0];
    const neg = texts.find((t) => t.s === `−${dead}`), pos = texts.find((t) => t.s === `+${born}`);
    assert.ok(neg && pos, `draws both split totals (−${dead} and +${born})`);
    assert.ok(neg.l >= plate.l, `negative total left ${neg.l} stays inside plate left ${plate.l}`);
    assert.ok(pos.r <= plate.r, `positive total right ${pos.r} stays inside plate right ${plate.r}`);
  }
});

test('from afar, water merely warm is not told scalding: only deaths seen, or most of a species too warm', () => {
  const heatAt = (hotShare, scalds) => {
    const N = notes(), cells = [];
    for (let k = 0; k < 60; k++) cells.push({ id: 10 + k, x: 5 + (k % 30) * 3, y: 20 + Math.floor(k / 30) * 3, kind: Wd, tx: k < 60 * hotShare ? 1.5 : 0 });
    for (let k = 0; k < 40; k++) cells.push({ id: 200 + k, x: 5 + (k % 20) * 4, y: 60 + Math.floor(k / 20) * 3, kind: Hd });
    const evs = Array.from({ length: scalds }, (_, k) => ({ ev: 'scalded', kind: Wd, id: 900 + k, x: 20, y: 20, tick: 610 }));
    N.ingest(scan(cells));
    N.ingest(scan(cells, { simTime: 10.2, tick: 612, ring: ring(evs, evs.length) }));
    N.update(ctx(100, { ppu: 10 }));
    return N.cands.find((c) => c.type === 'heat');
  };
  // up close a fifth of them in water past what they bear with a few scalded is told, and so is 40% too warm; from
  // afar 40% too warm with none scalded is not
  assert.equal(heatAt(0.4, 0), undefined);
  assert.ok(heatAt(0.7, 0));
  assert.ok(heatAt(0.3, 3));
});

test('a kind of story told lately gives way to the view\'s others', () => {
  const N = notes();
  const s = { prio: 0.6, strength: 10 }, o = { prio: 0.45, strength: 10 };
  // (the same score as schedule() gives: a kind never told counts more, one told counts less each time)
  N.shownAt = [['heat', 0]];
  const cells = [];
  for (let k = 0; k < 12; k++) for (const kind of [Wd, Hd]) cells.push({ id: 1000 * kind + k, x: 10 + k * 3, y: 10 + kind, kind, tx: kind === Wd ? 1.5 : 0 });
  N.ingest(scan(cells));
  N.cands = [{ type: 'heat', key: 'heat:x', ...s }, { type: 'range', key: 'range:x', ...o }];
  N.firstSeen = new Map([['heat:x', 0], ['range:x', 0]]);
  N.schedule(ctx(100, { ppu: 10, inner: () => true, ahead: Infinity }));
  assert.equal(N.notes[0].type, 'range');
});

// a world of many species in squares (100 / NOTE_TG units a side), the view's cells all named
const SPX = { ...SP };
for (let k = 0; k < 12; k++) SPX[FIRST_LIFE + 10 + k] = { name: `Sp${k}`, guild: k < 3 ? 'predator' : k < 6 ? 'grazer' : 'producer', topt: 20, tol: 6, swim: k === 4 ? 0.8 : 0, advect: 0.5 };
const notesX = () => new Notes({ species: (k) => SPX[k] || null, world: () => WORLD, tune: { stepped: false } });
const sq = 100 / NOTE_TG;
// cells spread through every square of the view, `per` a square, of the kinds kindAt(i, j, q) gives
function spread(per, kindAt, extra = () => ({})) {
  const cells = [];
  for (let j = 0; j < NOTE_TG; j++) for (let i = 0; i < NOTE_TG; i++) for (let q = 0; q < per; q++) {
    cells.push({ id: cells.length + 1, x: (i + 0.1 + 0.8 * ((q * 0.37) % 1)) * sq, y: (j + 0.1 + 0.8 * ((q * 0.61) % 1)) * sq, kind: kindAt(i, j, q), ...extra(i, j, q) });
  }
  return cells;
}
const look = (N, cells, o = {}) => { N.ingest(scan(cells)); N.ingest(scan(cells, { simTime: 10.2 })); N.update(ctx(100, { ppu: 10, ...o })); return N.cands; };

test('the richest water: a patch where many more species live side by side than in the rest of the view', () => {
  // two species a square everywhere, ten in a 2 × 2 patch
  const cells = spread(10, (i, j, q) => FIRST_LIFE + 10 + (i >= 6 && i < 8 && j >= 6 && j < 8 ? 2 + (q % 10) : 6 + (q % 2)));
  const r = look(notesX(), cells).find((c) => c.type === 'rich');
  assert.ok(r);
  assert.equal(r.species, 10);
  assert.equal(r.typical, 2);
  // everywhere alike: none
  assert.equal(look(notesX(), spread(10, (i, j, q) => FIRST_LIFE + 10 + 6 + (q % 3))).find((c) => c.type === 'rich'), undefined);
});

test('a species on the move: its swimmers heading one way together, against the water', () => {
  const kindAt = (i, j, q) => FIRST_LIFE + 10 + (q < 2 ? 4 : 7);
  // the swimmers moving east at 0.1 a second, the rest still; the water still
  const cells = spread(6, kindAt, (i, j, q) => (q < 2 ? { vx: 0.1 + 0.03 * Math.sin(q + i * j), vy: 0.03 * Math.cos(i + j) } : {}));
  const m = look(notesX(), cells).find((c) => c.type === 'migrate');
  assert.ok(m);
  assert.equal(m.kind, FIRST_LIFE + 14);
  assert.ok(Math.abs(m.heading) < 0.4);
  assert.equal(m.flow, 'still');
  // carried by a current east at 0.2 with half of it carrying them (advect 0.5): their own swimming is what is told
  const flow = () => [0.2, 0];
  const carried = spread(6, kindAt, (i, j, q) => (q < 2 ? { vx: 0.1 + 0.1, vy: 0 } : { vx: 0.1 }));
  const m2 = look(notesX(), carried, { flow }).find((c) => c.type === 'migrate');
  assert.ok(m2 && m2.flow === 'with' && Math.abs(m2.speed - 0.1) < 0.01);
  // milling every which way: none
  const milling = spread(6, kindAt, (i, j, q) => (q < 2 ? { vx: 0.1 * Math.cos(i * 2.1 + j * 1.3 + q), vy: 0.1 * Math.sin(i * 2.1 + j * 1.3 + q) } : {}));
  assert.equal(look(notesX(), milling).find((c) => c.type === 'migrate'), undefined);
});

test('the hunters\' ground: where the predators in view gather', () => {
  // predators only in a 3 × 3 patch, thick there; the rest producers everywhere
  const cells = spread(8, (i, j, q) => FIRST_LIFE + 10 + (i >= 2 && i < 5 && j >= 2 && j < 5 && q < 3 ? 0 : 6 + (q % 3)));
  const h = look(notesX(), cells).find((c) => c.type === 'hunters');
  assert.ok(h);
  assert.equal(h.akind, FIRST_LIFE + 10);
  assert.ok(h.share > 0.9 && h.areaShare < 0.1);
  // spread through the view: none
  assert.equal(look(notesX(), spread(8, (i, j, q) => FIRST_LIFE + 10 + (q === 0 ? 0 : 6 + (q % 3)))).find((c) => c.type === 'hunters'), undefined);
});

// a stand-in for the canvas the view draws on: what it strokes (polylines in screen px) and the text it writes
function fakeCanvas() {
  const out = { lines: [], texts: [] };
  let path = [], cur = null;
  const noopPath = () => ({ moveTo() {}, lineTo() {}, arc() {}, rect() {}, closePath() {} });
  out.g = {
    font: '', fontStretch: 'normal', letterSpacing: '0px', textAlign: 'left', fillStyle: '', strokeStyle: '', lineWidth: 1, lineJoin: 'miter', globalAlpha: 1,
    save() {}, restore() {}, translate() {}, rotate() {}, clip() {}, fill() {}, setLineDash() {}, arc() {}, rect() {}, fillRect() {}, strokeRect() {}, strokeText() {},
    beginPath() { path = []; cur = null; }, closePath() {},
    moveTo(x, y) { cur = [[x, y]]; path.push(cur); }, lineTo(x, y) { if (cur) cur.push([x, y]); },
    stroke() { for (const p of path) { if (p.length > 2) out.lines.push(p); if (p.length > 1) (out.strokes ||= []).push(p); } },
    newPath: noopPath, hatch: () => '',
    measureText: (s) => ({ width: s.length * 8.5 }),
    fillText(s, x, y) { out.texts.push({ s, x, y, a: this.globalAlpha }); },
  };
  return out;
}

test('the current\'s lines never fold back on themselves, however the water turns', async () => {
  const { createNoteView } = await import('../src/noteview.js');
  const C = fakeCanvas(), view = createNoteView(C.g);
  const N = notesX();
  N.ingest(scan([{ id: 1, x: 50, y: 50, kind: Wd }]));
  N.update(ctx(10));
  // eddies a fifth of the view across, and a drift through them
  const flow = (x, y) => [0.05 + 0.1 * Math.sin(y / 3) * Math.cos(x / 3), -0.1 * Math.cos(y / 3) * Math.sin(x / 3)];
  const note = { id: 1, type: 'current', born: 0, exitAt: null, data: { type: 'current', speed: 0.06, heading: 0 } };
  let worst = 0, n = 0;
  for (let f = 0; f < 30; f++) {
    C.lines.length = 0;
    // (the view panning east)
    const pan = f * 0.4;
    view.draw({ now: 1 + f / 60, dt: 1 / 60, ppu: 10, world: [100, 100], notes: [note], model: N, flow,
      species: () => null, project: (p) => [(p.x - pan) * 10, p.y * 10], radius: () => 5,
      open: { l: 0, t: 0, r: 1000, b: 1000 }, avoid: [], phone: false, roster: false, cap: 64 });
    for (const L of C.lines) {
      let turn = 0;
      for (let k = 2; k < L.length; k++) {
        const a = Math.atan2(L[k - 1][1] - L[k - 2][1], L[k - 1][0] - L[k - 2][0]), b = Math.atan2(L[k][1] - L[k - 1][1], L[k][0] - L[k - 1][0]);
        turn += Math.abs(((b - a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
      }
      worst = Math.max(worst, turn); n++;
    }
  }
  assert.ok(n > 100, `drew ${n} lines`);
  assert.ok(worst < 1.6, `a line turned ${worst.toFixed(2)} radians`);
});

test('a label stays in the neighborhood of its cell as the view pans past it', async () => {
  const { createNoteView } = await import('../src/noteview.js');
  const C = fakeCanvas(), view = createNoteView(C.g);
  const N = notesX();
  N.ingest(scan([{ id: 1, x: 80, y: 50, kind: Wd, vx: 0.5 }, { id: 2, x: 20, y: 50, kind: Wd }]));
  N.update(ctx(10));
  const note = { id: 1, type: 'sprint', born: 0, exitAt: null, readAt: 0, data: { type: 'sprint', actor: 1, akind: Wd, kind: Wd, speed: 0.5, times: 8, heading: 0 } };
  let worst = 0;
  // the camera pans east 60 units in 4 s: the cell, at x 80, crosses the view from its right to its left
  for (let f = 0; f < 240; f++) {
    C.texts.length = 0;
    const pan = f * 0.25, now = 1 + f / 60;
    view.draw({ now, dt: 1 / 60, ppu: 10, world: [100, 100], notes: [note], model: N,
      species: () => ({ name: 'Yuskol Luvilix', guild: 'predator', col: '#cfe86a' }), project: (p) => [(p.x - pan) * 10 + 100, p.y * 10], radius: () => 5,
      open: { l: 0, t: 0, r: 1000, b: 1000 }, avoid: [], phone: false, roster: false, cap: 64 });
    const cellX = (80 - pan) * 10 + 100, t = C.texts.find((x) => x.s.includes('FASTEST'));
    if (t && f > 30 && cellX > 50 && cellX < 950) worst = Math.max(worst, Math.abs(t.x - cellX));
  }
  // (held still while the cell stays beside it; drawn back beside it once it has gone; never across the view)
  assert.ok(worst > 0 && worst < 300, `the label lay ${worst.toFixed(0)} px from its cell`);
});

test('zoomed out past the world\'s size, a label keeps to the repeat of its cell nearest it, never reaching or sliding across the view', async () => {
  const { createNoteView } = await import('../src/noteview.js');
  const C = fakeCanvas(), view = createNoteView(C.g);
  const N = notesX();
  N.ingest(scan([{ id: 1, x: 80, y: 50, kind: Wd }, { id: 2, x: 20, y: 50, kind: Wd }]));
  N.update(ctx(10));
  const note = { id: 1, type: 'sprint', born: 0, exitAt: null, readAt: 0, data: { type: 'sprint', actor: 1, akind: Wd, kind: Wd, speed: 0.5, times: 8, heading: 0 } };
  // the world 600 px across in a view 1000 px wide: it shows more than once. The page shows a world point at its repeat
  // nearest the view's middle, so as the view pans east the cell's place comes back round the world's wrap, and so does
  // the view's own reference point (at x 50), at other moments
  const shown = (x, pan) => { const d = (x - 50 - pan) * 6; return 500 + d - 600 * Math.round(d / 600); };
  let last = null, worstStep = 0, worstReach = 0, longest = 0;
  for (let f = 0; f < 240; f++) {
    C.texts.length = 0; C.strokes = [];
    const pan = f * 0.5, now = 1 + f / 60, sx = shown(80, pan);
    view.draw({ now, dt: 1 / 60, ppu: 6, world: [100, 100], notes: [note], model: N,
      species: () => ({ name: 'Yuskol Luvilix', guild: 'predator', col: '#cfe86a' }), project: (p) => [shown(p.x, pan), p.y * 6], radius: () => 5,
      open: { l: 0, t: 0, r: 1000, b: 1000 }, avoid: [], phone: false, roster: false, cap: 64 });
    const t = C.texts.find((x) => x.s.includes('FASTEST'));
    if (!t || f < 30) continue;
    // (the longest line drawn: the leader, the rest being a lock, a trail and a short arrow)
    for (const L of C.strokes) { let len = 0; for (let k = 1; k < L.length; k++) len += Math.hypot(L[k][0] - L[k - 1][0], L[k][1] - L[k - 1][1]); longest = Math.max(longest, len); }
    // (the cell shows at sx and every 600 px from it)
    const reach = Math.min(...[-3, -2, -1, 0, 1, 2, 3].map((k) => Math.abs(t.x - (sx + 600 * k))));
    worstReach = Math.max(worstReach, reach);
    // (where it can be read: once its cell has gone out of the view's edge it fades out, and in again beside the
    // cell's repeat on the other side, rather than sliding over)
    if (last != null && t.a >= 0.5) worstStep = Math.max(worstStep, Math.abs(t.x - last));
    last = t.a >= 0.5 ? t.x : null;
  }
  assert.ok(longest < 350, `a leader ran ${longest.toFixed(0)} px`);
  assert.ok(worstReach < 300, `the label lay ${worstReach.toFixed(0)} px from the nearest repeat of its cell`);
  assert.ok(worstStep < 40, `the label moved ${worstStep.toFixed(0)} px in a frame`);
});

test('a stretch of the view is told as first found: the view panning over more of a species does not change its range\'s cells', () => {
  const N = notesX(), P0 = FIRST_LIFE + 16;
  // one species holding the left half of the view, the rest spread thin
  const cells = spread(6, (i, j, q) => FIRST_LIFE + 10 + (i < 8 && q < 4 ? 6 : 7 + (q % 3)));
  N.ingest(scan(cells)); N.ingest(scan(cells, { simTime: 10.2 }));
  N.update(ctx(100, { ppu: 10 }));
  const on = N.update(ctx(100 + TUNE.hold, { ppu: 10 })), n = on.find((x) => x.type === 'range');
  assert.ok(n && n.data.lock && n.data.kind === P0);
  const ids = n.data.ids;
  // more of it comes into view (the right half too): the note keeps the cells it was found with
  const more = spread(6, (i, j, q) => FIRST_LIFE + 10 + (q < 4 ? 6 : 7 + (q % 3)));
  N.ingest(scan(more, { simTime: 11 }));
  N.update(ctx(101, { ppu: 10 })); N.update(ctx(101.5, { ppu: 10 }));
  assert.equal(n.data.ids, ids);
});

test('an area comes in by its sweep from when it is first drawn, however late after its note began', async () => {
  const { createNoteView, REVEAL } = await import('../src/noteview.js');
  const mode = REVEAL.mode;
  REVEAL.mode = 'sonar';
  const C = fakeCanvas(), view = createNoteView(C.g);
  const arcs = [];
  C.g.arc = (x, y, r) => arcs.push(r);
  const N = notesX();
  N.ingest(scan([{ id: 1, x: 50, y: 50, kind: Wd }]));
  N.update(ctx(10));
  const G = NOTE_TG * NOTE_TG, field = new Array(G).fill(0);
  for (let j = 0; j < NOTE_TG; j++) for (let i = 0; i < NOTE_TG; i++) field[j * NOTE_TG + i] = Math.max(0, 12 - Math.hypot(((i + 0.5) * 100) / NOTE_TG - 40, ((j + 0.5) * 100) / NOTE_TG - 40));
  // (a note begun long before its area is first drawn: its label waited on room, or its shape on its cells)
  const note = { id: 7, type: 'deaths', born: 0, readAt: 0, exitAt: null, track: [], pins: [],
    data: { type: 'deaths', field, level: 4, grid: [0, 0, 100 / NOTE_TG], died: 41, all: 60, causes: { kill: 22, scalded: 12, starved: 7 } } };
  const radii = [];
  for (let f = 0; f < 150; f++) {
    arcs.length = 0;
    view.draw({ now: 20 + f / 30, dt: 1 / 30, ppu: 10, world: [100, 100], notes: [note], model: N, species: () => null,
      project: (p) => [p.x * 10, p.y * 10], radius: () => 5, open: { l: 0, t: 0, r: 1000, b: 1000 }, avoid: [], phone: false, roster: false, cap: 64 });
    radii.push(arcs.length ? Math.max(...arcs) : 0);
  }
  const first = radii.findIndex((r) => r > 0);
  assert.ok(first >= 0 && first < 30, `the sweep begins as the area is first drawn (frame ${first})`);
  assert.ok(radii.slice(first, first + 4).some((r) => r > 5 && r < Math.max(...radii) * 0.2), 'it begins small and grows');
  const done = Math.ceil(REVEAL.dur * 30) + first + 2;
  REVEAL.mode = mode;
  assert.ok(radii.slice(done).every((r) => r < 10), 'and is gone once the area is in (other marks draw small dots)');
});

test('sonar sweeps each patch of an area from its own middle, and at most a few at once', async () => {
  const { createNoteView, REVEAL } = await import('../src/noteview.js');
  const mode = REVEAL.mode;
  REVEAL.mode = 'sonar';
  const run = (bumps) => {
    const C = fakeCanvas(), view = createNoteView(C.g);
    const arcs = [];
    C.g.arc = (x, y, r) => { if (r > 4) arcs.push([x, y, r]); };
    const N = notesX();
    N.ingest(scan([{ id: 1, x: 50, y: 50, kind: Wd }]));
    N.update(ctx(10));
    const G = NOTE_TG * NOTE_TG, field = new Array(G).fill(0), s = 100 / NOTE_TG;
    for (let j = 0; j < NOTE_TG; j++) for (let i = 0; i < NOTE_TG; i++) for (const [bx, by, br] of bumps) field[j * NOTE_TG + i] = Math.max(field[j * NOTE_TG + i], 10 * (1 - Math.hypot((i + 0.5) * s - bx, (j + 0.5) * s - by) / br));
    const note = { id: 3, type: 'deaths', born: 0, readAt: 0, exitAt: null, track: [], pins: [],
      data: { type: 'deaths', field, level: 4, grid: [0, 0, s], died: 41, all: 60, causes: { kill: 22, scalded: 12, starved: 7 } } };
    let most = 0, widest = 0;
    for (let f = 0; f < 60; f++) {
      arcs.length = 0;
      view.draw({ now: 5 + f / 30, dt: 1 / 30, ppu: 10, world: [100, 100], notes: [note], model: N, species: () => null,
        project: (p) => [p.x * 10, p.y * 10], radius: () => 5, open: { l: 0, t: 0, r: 1000, b: 1000 }, avoid: [], phone: false, roster: false, cap: 64 });
      const centers = new Set(arcs.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`));
      most = Math.max(most, centers.size);
      for (const a of arcs) widest = Math.max(widest, a[2]);
    }
    return { most, widest };
  };
  // two patches far apart: a ring each, neither reaching across to the other
  const two = run([[20, 20, 12], [80, 80, 12]]);
  assert.equal(two.most, 2);
  assert.ok(two.widest < 250, `each ring keeps to its patch (widest ${Math.round(two.widest)} px)`);
  // a scatter of specks: no more than SONAR_MAX rings
  const specks = [];
  for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) specks.push([10 + a * 20, 10 + b * 20, 7]);
  const many = run(specks);
  REVEAL.mode = mode;
  assert.ok(many.most >= 2 && many.most <= 4, `a few rings, not one a speck (${many.most})`);
});

test('an area grows out from the middle of each of its patches, and draws back into them as its note ends', async () => {
  const { createNoteView, REVEAL } = await import('../src/noteview.js');
  assert.equal(REVEAL.mode, 'grow');
  const C = fakeCanvas(), view = createNoteView(C.g);
  // (the paths the area is stroked as: points, recorded)
  let strokes = [];
  C.g.newPath = () => { const pts = []; return { pts, moveTo: (x, y) => pts.push([x, y]), lineTo: (x, y) => pts.push([x, y]), arc() {}, rect() {}, closePath() {} }; };
  C.g.stroke = (P) => { if (P && P.pts && P.pts.length > 2) strokes.push(P.pts); };
  const N = notesX();
  N.ingest(scan([{ id: 1, x: 50, y: 50, kind: Wd }]));
  N.update(ctx(10));
  const G = NOTE_TG * NOTE_TG, field = new Array(G).fill(0), s = 100 / NOTE_TG;
  for (let j = 0; j < NOTE_TG; j++) for (let i = 0; i < NOTE_TG; i++) for (const [bx, by] of [[25, 25], [75, 75]]) field[j * NOTE_TG + i] = Math.max(field[j * NOTE_TG + i], 10 * (1 - Math.hypot((i + 0.5) * s - bx, (j + 0.5) * s - by) / 14));
  const note = { id: 4, type: 'deaths', born: 0, readAt: 0, exitAt: null, track: [], pins: [],
    data: { type: 'deaths', field, level: 4, grid: [0, 0, s], died: 41, all: 60, causes: { kill: 22, scalded: 12, starved: 7 } } };
  // each frame: the two patches' widths (left and right of the view's middle) and their middles
  const frame = (now) => {
    strokes = [];
    view.draw({ now, dt: 1 / 30, ppu: 10, world: [100, 100], notes: [note], model: N, species: () => null,
      project: (p) => [p.x * 10, p.y * 10], radius: () => 5, open: { l: 0, t: 0, r: 1000, b: 1000 }, avoid: [], phone: false, roster: false, cap: 64 });
    const side = (keep) => {
      const pts = strokes.flat().filter(keep);
      if (!pts.length) return null;
      const xs = pts.map((p) => p[0]);
      return { w: Math.max(...xs) - Math.min(...xs), mid: (Math.max(...xs) + Math.min(...xs)) / 2 };
    };
    return [side((p) => p[0] < 500 && p[1] < 500), side((p) => p[0] > 500 && p[1] > 500)];
  };
  const seen = [];
  for (let f = 0; f < 60; f++) seen.push(frame(5 + f / 30));
  const first = seen.findIndex((x) => x[0] && x[1]);
  assert.ok(first >= 0 && first < 10, 'the area is drawn');
  const full = seen[59];
  for (const k of [0, 1]) {
    assert.ok(seen[first][k].w < full[k].w * 0.5, `patch ${k} begins small (${Math.round(seen[first][k].w)} of ${Math.round(full[k].w)} px)`);
    assert.ok(Math.abs(seen[first][k].mid - full[k].mid) < 15, `patch ${k} grows about its own middle`);
  }
  // its note ending: it draws back in
  note.exitAt = 7;
  note.fade = 0.9;
  const out = frame(7.45);
  for (const k of [0, 1]) assert.ok(!out[k] || out[k].w < full[k].w * 0.5, `patch ${k} draws back in`);
});

test('a crowd\'s area (scalding) grows out of each of its cells and shrinks back into them, not toward one middle', async () => {
  const { createNoteView } = await import('../src/noteview.js');
  const C = fakeCanvas(), view = createNoteView(C.g);
  let paths = [];
  C.g.newPath = () => { const P = { loops: [], moveTo: (x, y) => P.loops.push([[x, y]]), lineTo: (x, y) => P.loops.at(-1)?.push([x, y]), arc() {}, rect() {}, closePath() {} }; return P; };
  C.g.stroke = (P) => { if (P && P.loops) paths.push(P.loops.filter((L) => L.length > 2)); };
  const N = notes();
  // two clumps of too-warm cells, 30 units apart
  const cells = [];
  for (let k = 0; k < 6; k++) cells.push({ id: 10 + k, x: 20 + (k % 3) * 0.6, y: 20 + Math.floor(k / 3) * 0.6, kind: Wd, tx: 1.75 }, { id: 30 + k, x: 50 + (k % 3) * 0.6, y: 20 + Math.floor(k / 3) * 0.6, kind: Wd, tx: 1.75 });
  N.ingest(scan(cells, { temps: 31 }));
  N.ingest(scan(cells, { temps: 31, simTime: 10.2, tick: 612 }));
  const on = told(N, 100);
  const d = on.find((n) => n.type === 'heat');
  assert.ok(d, 'scalding is told');
  const note = { ...d, born: 0, readAt: 0, exitAt: null };
  const draw = (now) => {
    paths = [];
    view.draw({ now, dt: 1 / 30, ppu: 20, world: WORLD, notes: [note], model: N, species: (k) => SP[k] || null,
      project: (p) => [p.x * 20, p.y * 20], radius: () => 6, pool: 31, open: { l: 0, t: 0, r: 1600, b: 900 }, avoid: [], phone: false, roster: false, cap: 64 });
    // the area's loops: the paths stroked with more than a few points
    return paths.flat().filter((L) => L.length > 12);
  };
  const frames = [];
  for (let f = 0; f < 30; f++) frames.push(draw(200 + f / 30));
  const first = frames.findIndex((ls) => ls.length);
  assert.ok(first >= 0, 'the area is drawn');
  const full = frames[29], early = frames[first];
  // (the drawing rides its cells' frame, so it is measured against itself: each loop's width and middle)
  const span = (L) => Math.max(...L.map((p) => p[0])) - Math.min(...L.map((p) => p[0]));
  const mid = (L) => L.reduce((a, p) => a + p[0], 0) / L.length;
  const widest = (ls) => Math.max(...ls.map(span));
  assert.ok(early.length > full.length, `as it begins it is in more parts, one about each cell (${early.length} against ${full.length})`);
  assert.ok(widest(early) < widest(full) * 0.5, `each small (${Math.round(widest(early))} px against ${Math.round(widest(full))})`);
  // every early part lies within one of the two clumps' whole shapes, never out in the gap between them
  const clumps = full.map((L) => [Math.min(...L.map((p) => p[0])), Math.max(...L.map((p) => p[0]))]);
  for (const L of early) assert.ok(clumps.some(([a, b]) => mid(L) >= a && mid(L) <= b), `a part sits within a clump (${Math.round(mid(L))})`);
  // going: it shrinks back into them
  note.exitAt = 201.5;
  note.fade = 0.9;
  const going = draw(201.5 + 0.4);
  assert.ok(!going.length || (going.length > full.length && widest(going) < widest(full) * 0.6), 'it shrinks back into its cells');
});

test('an area\'s edge turns smoothly up close, never at a corner between long straight runs', async () => {
  const { createNoteView } = await import('../src/noteview.js');
  const C = fakeCanvas(), view = createNoteView(C.g);
  let paths = [];
  C.g.newPath = () => { const P = { loops: [], moveTo: (x, y) => P.loops.push([[x, y]]), lineTo: (x, y) => P.loops.at(-1)?.push([x, y]), arc() {}, rect() {}, closePath() {} }; return P; };
  C.g.stroke = (P) => { if (P && P.loops) paths.push(...P.loops.filter((L) => L.length > 12)); };
  const N = notesX();
  N.ingest(scan([{ id: 1, x: 50, y: 50, kind: Wd }]));
  N.update(ctx(10));
  // a killing ground of a few squares, seen up close (a square some 100 px across)
  const G = NOTE_TG * NOTE_TG, field = new Array(G).fill(0), s = 100 / NOTE_TG;
  for (let j = 0; j < NOTE_TG; j++) for (let i = 0; i < NOTE_TG; i++) field[j * NOTE_TG + i] = Math.max(0, 10 * (1 - Math.hypot((i + 0.5) * s - 30, (j + 0.5) * s - 30) / 9));
  const note = { id: 5, type: 'deaths', born: 0, readAt: 0, exitAt: null, track: [], pins: [],
    data: { type: 'deaths', field, level: 4, grid: [0, 0, s], died: 41, all: 60, causes: { kill: 22, scalded: 12, starved: 7 } } };
  for (let f = 0; f < 40; f++) {
    paths = [];
    view.draw({ now: 5 + f / 30, dt: 1 / 30, ppu: 30, world: [100, 100], notes: [note], model: N, species: () => null,
      project: (p) => [p.x * 30, p.y * 30], radius: () => 5, open: { l: 0, t: 0, r: 2000, b: 2000 }, avoid: [], phone: false, roster: false, cap: 64 });
  }
  assert.ok(paths.length, 'the area is drawn');
  let worst = 0, longest = 0;
  for (const L of paths) for (let i = 0; i < L.length; i++) {
    const a = L[(i + L.length - 1) % L.length], b = L[i], c = L[(i + 1) % L.length];
    const t1 = Math.atan2(b[1] - a[1], b[0] - a[0]), t2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
    const turn = Math.abs(((t2 - t1 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI), run = Math.min(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1]));
    // (a turn matters where the runs either side of it are long enough to see as straight)
    // (a corner: a turn between runs long enough to see as straight; a tight curve turns more at shorter ones)
    if (run > 8) worst = Math.max(worst, turn);
    longest = Math.max(longest, Math.hypot(c[0] - b[0], c[1] - b[1]));
  }
  // (a straight stretch may be one long run; where the edge bends, it bends a little at each of many short ones)
  assert.ok(worst < 0.2, `no sharp turn between visible runs (${worst.toFixed(2)} rad; longest run ${longest.toFixed(1)} px)`);
});

test('two notes\' areas never overlap: the newer gives way, never shown over the older; apart, both show', async () => {
  const { createNoteView } = await import('../src/noteview.js');
  const run = (second) => {
    const C = fakeCanvas(), view = createNoteView(C.g);
    const N = notesX();
    N.ingest(scan([{ id: 1, x: 50, y: 50, kind: Wd }]));
    N.update(ctx(10));
    const s = 100 / NOTE_TG;
    const fieldAt = (cx, cy) => {
      const f = new Array(NOTE_TG * NOTE_TG).fill(0);
      for (let j = 0; j < NOTE_TG; j++) for (let i = 0; i < NOTE_TG; i++) f[j * NOTE_TG + i] = Math.max(0, 10 * (1 - Math.hypot((i + 0.5) * s - cx, (j + 0.5) * s - cy) / 14));
      return f;
    };
    const deaths = (id, born, cx, cy) => ({ id, type: 'deaths', born, readAt: null, exitAt: null, track: [], pins: [],
      data: { type: 'deaths', field: fieldAt(cx, cy), level: 4, grid: [0, 0, s], died: 41, all: 60, causes: { kill: 22, scalded: 12, starved: 7 } } });
    // (a light note's brightest water, the newer: over the killing ground, or well apart from it)
    const a = deaths(1, 0, 30, 30), b = deaths(2, 2, ...second);
    for (let f = 0; f < 120; f++) {
      const now = 3 + f / 30;
      view.draw({ now, dt: 1 / 30, ppu: 8, world: [100, 100], notes: [a, b], model: N, species: () => null,
        project: (p) => [p.x * 8, p.y * 8], radius: () => 5, open: { l: 0, t: 0, r: 800, b: 800 }, avoid: [], phone: false, roster: false, cap: 64 });
    }
    return { a, b };
  };
  const over = run([38, 36]);
  assert.equal(over.a.hiddenAt ?? null, null, 'the older shows');
  assert.ok(over.b.hiddenAt != null, 'the newer, over it, gives way (its note ends)');
  const apart = run([75, 75]);
  assert.equal(apart.a.hiddenAt ?? null, null);
  assert.equal(apart.b.hiddenAt ?? null, null, 'apart, both show');
});

test('barren water: one rounded piece of the empty, no sliver between crowds, no scatter, small holes filled', async () => {
  // life everywhere but the left third (a few cells adrift in it), a gap one square wide, and an empty corner
  const cells = spread(10, (i, j, q) => (i < 5 && !(i === 2 && j === 8 && q < 3)) || i === 10 || (i >= 13 && j < 2) ? null : FIRST_LIFE + 10 + 6 + (q % 3))
    .filter((c) => c.kind != null);
  const v = readView(scan(cells), WORLD), sh = barrenShape(v, WORLD, { min: 0 });
  assert.ok(sh && sh.share > 0.2 && sh.share < 0.4, `about the left third (${sh?.share})`);
  const at = (x, y) => sh.f[(Math.floor(y / sh.c) - sh.j0) * sh.nx + (Math.floor(x / sh.c) - sh.i0)];
  assert.ok(at(2 * sq, 8 * sq) >= 0, 'the few cells adrift are inside: their hole filled');
  assert.ok(at(1 * sq, 3 * sq) >= 0 && at(4 * sq, 12 * sq) >= 0, 'the empty third is inside');
  assert.ok(at(10.5 * sq, 8 * sq) < 0, 'the one-square gap is no sliver of it');
  assert.ok(at(14.5 * sq, 0.8 * sq) < 0, 'the empty corner, a piece apart, is left out: one piece');
  assert.ok(at(8 * sq, 8 * sq) < 0, 'the crowd is outside');
  // the note found, drawn as one loop
  const N = notesX(), b = look(N, cells).find((c) => c.type === 'barren');
  assert.ok(b && b.shape && Math.abs(b.share - b.shape.share) < 1e-9);
  const { createNoteView } = await import('../src/noteview.js');
  const C = fakeCanvas(), view = createNoteView(C.g);
  let paths = [];
  C.g.newPath = () => { const P = { loops: [], moveTo: (x, y) => P.loops.push([[x, y]]), lineTo: (x, y) => P.loops.at(-1)?.push([x, y]), arc() {}, rect() {}, closePath() {} }; return P; };
  C.g.stroke = (P) => { if (P && P.loops) paths.push(...P.loops.filter((L) => L.length > 12)); };
  const note = { id: 9, type: 'barren', born: 0, readAt: 0, exitAt: null, track: [], pins: [], data: b };
  for (let f = 0; f < 40; f++) {
    paths = [];
    view.draw({ now: 5 + f / 30, dt: 1 / 30, ppu: 10, world: WORLD, notes: [note], model: N, species: () => null,
      project: (p) => [p.x * 10, p.y * 10], radius: () => 5, open: { l: 0, t: 0, r: 1000, b: 1000 }, avoid: [], phone: false, roster: false, cap: 64 });
  }
  // (drawn twice over, its halo and its dashes: one loop, as tall as the view and a third as wide)
  const one = new Set(paths.map((L) => L.map((p) => p.map(Math.round).join()).join(';')));
  assert.equal(one.size, 1, 'its outline one loop');
  const L = paths[0], w = Math.max(...L.map((p) => p[0])) - Math.min(...L.map((p) => p[0])), h = Math.max(...L.map((p) => p[1])) - Math.min(...L.map((p) => p[1]));
  assert.ok(w / h > 0.25 && w / h < 0.5, `about the empty third (${(w / h).toFixed(2)})`);
  // a gap one square wide alone: no barren water at all
  const gap = spread(8, (i, j, q) => (i === 7 ? null : FIRST_LIFE + 16 + (q % 3))).filter((c) => c.kind != null);
  assert.equal(barrenShape(readView(scan(gap), WORLD), WORLD, { min: 0 }), null);
});

test('a label\'s leader never runs across the view, even as its cells pass round the far side of the world', async () => {
  const { createNoteView } = await import('../src/noteview.js');
  const C = fakeCanvas(), view = createNoteView(C.g);
  const N = notesX(), K = FIRST_LIFE + 16;
  // a clump of one species about (50, 50) in a world 100 across, the view 40 across (400 px)
  const cells = Array.from({ length: 30 }, (_, i) => ({ id: 500 + i, x: 48 + (i % 6) * 0.7, y: 48 + Math.floor(i / 6) * 0.7, kind: K }));
  N.ingest(scan(cells)); N.ingest(scan(cells, { simTime: 10.2 })); N.update(ctx(100, { ppu: 10 }));
  const note = { id: 11, type: 'waking', born: 0, readAt: 0, exitAt: null, track: [], pins: [], data: { type: 'waking', kind: K, count: 30, census: K } };
  const wrapD = (d) => d - 100 * Math.round(d / 100);
  let worst = 0;
  // the camera panning east from over the clump, past the far side of the world from it and on
  for (let f = 0; f < 240; f++) {
    const cx = 50 + f * 0.4;
    C.strokes = [];
    view.draw({ now: 5 + f / 30, dt: 1 / 30, ppu: 10, world: [100, 100], notes: [note], model: N, species: () => null,
      project: (p) => [200 + wrapD(p.x - cx) * 10, 200 + wrapD(p.y - 50) * 10], radius: () => 5, open: { l: 0, t: 0, r: 400, b: 400 },
      avoid: [], phone: false, roster: false, cap: 64 });
    for (const L of C.strokes) for (let i = 1; i < L.length; i++) worst = Math.max(worst, Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
  }
  assert.ok(worst < 0.6 * 400 + 1, `no line drawn across the view (longest ${worst.toFixed(0)} px)`);
  // (its cells far off the screen, its label goes, and its note with it, rather than pinned at the edge)
  assert.ok(note.hiddenAt != null, 'the label left pointing at nothing goes');
});

test('a read holding only part of the cells its sample kept (the camera just jumped) is not looked at: no barren water told over a crowd', () => {
  const N = notesX();
  const cells = spread(10, (i, j, q) => FIRST_LIFE + 16 + (q % 3));
  look(N, cells);
  const whole = N.view;
  assert.equal(whole.n, cells.length);
  // the first rows of the view alone written, though all were kept: as a jump's first read
  const band = cells.filter((c) => c.y < 2 * sq), part = scan(band, { simTime: 10.4 });
  part.head[1] = cells.length; part.u32[1] = cells.length;
  N.ingest(part);
  assert.equal(N.view, whole, 'the whole view is kept');
  assert.equal(N.view.n, cells.length, 'its cells untouched');
  N.update(ctx(101, { ppu: 10 }));
  assert.equal(N.cands.find((c) => c.type === 'barren'), undefined, 'no barren water');
  // the next whole read is looked at
  N.ingest(scan(cells, { simTime: 10.6 }));
  assert.notEqual(N.view, whole);
});

test('an area lies under the auto camera\'s caption, never cut off at its box; the other marks keep from under it', async () => {
  const { createNoteView } = await import('../src/noteview.js');
  const C = fakeCanvas(), view = createNoteView(C.g);
  // (each clip: the boxes cut out of it; each stroke of a path: the clip it was drawn under)
  let clip = [], under = [];
  C.g.beginPath = () => { clip = []; };
  C.g.moveTo = (x, y) => clip.push([[x, y]]);
  C.g.lineTo = (x, y) => clip.at(-1)?.push([x, y]);
  let now = [];
  C.g.clip = () => { now = clip.map((r) => r.map((p) => p.join()).join(';')); };
  C.g.save = () => {}; C.g.restore = () => {};
  C.g.newPath = () => { const P = { loops: [], moveTo: (x, y) => P.loops.push([[x, y]]), lineTo: (x, y) => P.loops.at(-1)?.push([x, y]), arc() {}, rect() {}, closePath() {} }; return P; };
  C.g.stroke = (P) => { if (P && P.loops && P.loops.some((L) => L.length > 12)) under.push(now); };
  const N = notesX();
  N.ingest(scan([{ id: 1, x: 50, y: 50, kind: Wd }]));
  N.update(ctx(10));
  const G = NOTE_TG * NOTE_TG, field = new Array(G).fill(0), s = 100 / NOTE_TG;
  for (let j = 0; j < NOTE_TG; j++) for (let i = 0; i < NOTE_TG; i++) field[j * NOTE_TG + i] = Math.max(0, 12 - Math.hypot((i + 0.5) * s - 50, (j + 0.5) * s - 85));
  const note = { id: 6, type: 'deaths', born: 0, readAt: 0, exitAt: null, track: [], pins: [],
    data: { type: 'deaths', field, level: 4, grid: [0, 0, s], died: 41, all: 60, causes: { kill: 22, scalded: 12, starved: 7 } } };
  const capBox = { l: 300, t: 800, r: 700, b: 900 }, capKey = [[300, 800], [300, 900], [700, 900], [700, 800]].map((p) => p.join()).join(';');
  for (let f = 0; f < 40; f++) {
    under = [];
    view.draw({ now: 5 + f / 30, dt: 1 / 30, ppu: 10, world: [100, 100], notes: [note], model: N, species: () => null,
      project: (p) => [p.x * 10, p.y * 10], radius: () => 5, open: { l: 0, t: 0, r: 1000, b: 1000 }, avoid: [capBox], capBox, phone: false, roster: false, cap: 64 });
  }
  assert.ok(under.length, 'the area drawn');
  for (const c of under) assert.ok(!c.includes(capKey), 'never under a clip that cuts the caption out');
});

test('the food web holds still: a species joins once it has stayed, one gone stays a while, each fading in or out', async () => {
  const { createNoteView } = await import('../src/noteview.js');
  const C = fakeCanvas(), view = createNoteView(C.g);
  const N = notesX();
  N.ingest(scan([{ id: 1, x: 50, y: 50, kind: Wd }]));
  N.update(ctx(10));
  const K = (i) => FIRST_LIFE + 10 + i;
  const SPW = { [K(0)]: { name: 'Apex one', guild: 'predator' }, [K(1)]: { name: 'Graze two', guild: 'grazer' }, [K(2)]: { name: 'Weed three', guild: 'producer' },
    [K(3)]: { name: 'Graze four', guild: 'grazer' }, [K(4)]: { name: 'Weed five', guild: 'producer' } };
  const d = { type: 'web', edges: [], nodes: [] };
  const set = (kinds, edges) => { d.nodes = kinds.map((k) => ({ kind: K(k), n: 10 })); d.edges = edges.map(([a, b]) => ({ from: K(a), to: K(b), bites: 5, kills: 0 })); };
  const note = { id: 12, type: 'web', born: 0, readAt: 0, exitAt: null, track: [], pins: [], data: d };
  const names = (now) => {
    C.texts.length = 0;
    view.draw({ now, dt: 1 / 30, ppu: 10, world: [100, 100], notes: [note], model: N, species: (k) => SPW[k] || null,
      project: (p) => [p.x * 10, p.y * 10], radius: () => 5, open: { l: 0, t: 0, r: 1400, b: 900 }, avoid: [], phone: false, roster: false, cap: 64 });
    return new Set(C.texts.filter((x) => x.a > 0.5).map((x) => x.s));
  };
  set([0, 1, 2], [[1, 0], [2, 1]]);
  let t = 5;
  for (; t < 6; t += 1 / 30) names(t);
  assert.ok(names(t).has('THREE'), 'the first look\'s species shown at once');
  // a new grazer in the web: not at once, but once it has stayed
  set([0, 1, 2, 3], [[1, 0], [2, 1], [3, 0]]);
  for (const end = t + 1.5; t < end; t += 1 / 30) assert.ok(!names(t).has('FOUR'), 'a newcomer waits');
  for (const end = t + 3; t < end; t += 1 / 30) names(t);
  assert.ok(names(t).has('FOUR'), 'and joins once it has stayed');
  // the weed gone from the web: kept a while, then gone
  set([0, 1, 3], [[1, 0], [3, 0]]);
  for (const end = t + 5; t < end; t += 1 / 30) assert.ok(names(t).has('THREE'), 'one gone is held');
  for (const end = t + 5; t < end; t += 1 / 30) names(t);
  assert.ok(!names(t).has('THREE'), 'then leaves');
  // a brief visitor never shows
  set([0, 1, 3, 4], [[1, 0], [3, 0], [4, 3]]);
  for (const end = t + 1; t < end; t += 1 / 30) names(t);
  set([0, 1, 3], [[1, 0], [3, 0]]);
  for (const end = t + 4; t < end; t += 1 / 30) assert.ok(!names(t).has('FIVE'), 'a passing species never joins');
});
