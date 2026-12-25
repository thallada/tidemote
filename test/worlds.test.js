import test from 'node:test';
import assert from 'node:assert/strict';
import { pack, unpack, clonable, encodeWorld, encodeState, decodeWorld, toColumns, fromColumns, SAVE_VERSION, openable } from '../src/worlds.js';
import { compactState, STATE_AT } from '../src/engine.js';
import { META_CLAIM, P_BYTES } from '../src/shaders.js';

test('pack keeps Maps and typed arrays', () => {
  const v = { reg: new Map([[7, { name: 'a', series: { t: Float32Array.of(1, 2.5), v: Float32Array.of(3, 4) } }]]), tide: Float32Array.of(0.25), x: null };
  const back = unpack(pack(v));
  assert.ok(back.reg instanceof Map);
  assert.equal(back.reg.get(7).name, 'a');
  assert.ok(back.reg.get(7).series.t instanceof Float32Array);
  assert.deepEqual([...back.reg.get(7).series.t], [1, 2.5]);
  assert.deepEqual([...back.tide], [0.25]);
  assert.equal(back.x, null);
});

test('pack brings back what plain JSON changes: Sets, numbers JSON cannot hold, undefined', () => {
  const v = { allowed: new Set(['drought', 'frost']), next: Infinity, low: -Infinity, nan: NaN, z: -0, gone: undefined, list: [1, undefined, Infinity],
    nested: new Map([[new Set([1]), new Set([new Map([['k', Float64Array.of(NaN, 2)]])])]]) };
  const back = unpack(pack(v));
  assert.ok(back.allowed instanceof Set);
  assert.ok(back.allowed.has('frost'), 'a Set comes back a Set, not {}');
  assert.equal(back.next, Infinity);
  assert.equal(back.low, -Infinity);
  assert.ok(Number.isNaN(back.nan));
  assert.ok(Object.is(back.z, -0));
  assert.ok('gone' in back && back.gone === undefined);
  assert.deepEqual(back.list, [1, undefined, Infinity]);
  const [[k, s]] = back.nested;
  assert.ok(k instanceof Set && k.has(1));
  assert.ok(Number.isNaN([...s][0].get('k')[0]));
});

test('pack keeps an object held in two places one object, cycles included', () => {
  const ev = { type: 'drought', phase: 'drying' }, sp = { serial: 4, pop: 20 };
  const v = { event: ev, events: [{ type: 'storm' }, ev], reg: new Map([[4, sp]]), last: { grazer: sp }, a: [] };
  v.a.push(v.a); // a cycle
  const back = unpack(pack(v));
  assert.equal(back.event, back.events[1], 'the live event and the log share one object');
  assert.equal(back.last.grazer, back.reg.get(4));
  assert.equal(back.a[0], back.a);
  back.event.phase = 'dry';
  assert.equal(back.events[1].phase, 'dry');
});

test('pack refuses what it could not bring back, naming where it lies', () => {
  assert.throws(() => pack({ climate: { tick() {} } }), /climate\.tick: a function/);
  assert.throws(() => pack({ life: { born: new Date() } }), /life\.born: a Date/);
  class Era { constructor() { this.t = 1; } }
  assert.throws(() => pack({ history: [new Era()] }), /history\[0\]: a Era/);
  assert.throws(() => pack({ x: { $map: 1 } }), /x\.\$map: keys starting with \$/);
  assert.throws(() => pack({ n: 1n }), /a bigint/);
});

test('a world comes back as it was saved', async () => {
  const parts = new Uint8Array(4000).map((_, i) => (i * 37) & 255);
  const thermal = new Float32Array(300).map((_, i) => i / 7);
  const w = {
    meta: { id: 'w1', name: 'The Still Gyre', simTime: 123.5 },
    cpu: { simTime: 123.5, count: 100, grid: [12, 7], tide: Float32Array.of(1, 2, 3) },
    gpu: { parts: parts.buffer, thermal: thermal.buffer },
    page: { life: { reg: new Map([[3, { pop: 9 }]]) } },
  };
  const bytes = await encodeWorld(w);
  assert.equal(bytes[0], 0x1f, 'gzipped');
  const back = await decodeWorld(bytes);
  assert.deepEqual(back.meta, { ...w.meta, version: SAVE_VERSION });
  assert.deepEqual(back.cpu.grid, [12, 7]);
  assert.deepEqual([...back.cpu.tide], [1, 2, 3]);
  assert.deepEqual(new Uint8Array(back.gpu.parts), parts);
  assert.deepEqual(new Float32Array(back.gpu.thermal), thermal);
  assert.equal(back.page.life.reg.get(3).pop, 9);
});

test('a file that is not a world is refused', async () => {
  await assert.rejects(decodeWorld(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]).buffer), /Not a Tidemote world/);
});

test('records kept by columns come back, floats cut only as far as asked', async () => {
  const n = 257, words = 3;
  const u = new Uint32Array(n * words), f = new Float32Array(u.buffer);
  for (let i = 0; i < n; i++) { f[i * 3] = 300 + i / 7; u[i * 3 + 1] = (i * 2654435761) >>> 0; f[i * 3 + 2] = -i / 3; }
  const layout = { words, keep: [16, 32, 23], planes: [1, 0, 1] };
  const back = new Float32Array(fromColumns(toColumns(u.buffer, layout), layout)), bu = new Uint32Array(back.buffer);
  for (let i = 0; i < n; i++) {
    assert.ok(Math.abs(back[i * 3] - f[i * 3]) <= 2 ** (8 - 16), `cut float ${i}`);
    assert.equal(bu[i * 3] & 0x7f, 0, 'its low mantissa bits are zero');
    assert.equal(bu[i * 3 + 1], u[i * 3 + 1], 'an integer column exact');
    assert.equal(back[i * 3 + 2], f[i * 3 + 2], 'a float kept whole exact');
  }
  // and through a whole file
  const w = await decodeWorld(await encodeWorld({ meta: {}, cpu: {}, gpu: { parts: u.buffer, other: Uint8Array.of(9, 8).buffer }, page: {}, layout: { parts: layout } }));
  assert.deepEqual(new Uint32Array(w.gpu.parts), bu);
  assert.deepEqual([...new Uint8Array(w.gpu.other)], [9, 8]);
});

const gzip = async (...parts) => new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
// a file as another version would write it: its head as given, then the buffers
const fileOf = async (head, ...bufs) => {
  const h = new TextEncoder().encode(pack(head));
  return gzip(Uint8Array.of(0x54, 0x4d, 0x57, 0x53), new Uint8Array(new Uint32Array([h.length]).buffer), h, ...bufs);
};

test('a save opens in versions of its own major only', async () => {
  const [M, m] = SAVE_VERSION.split('.').map(Number);
  assert.equal(openable(SAVE_VERSION), 'ok');
  assert.equal(openable(`${M}.${m + 1}.0`), 'ok', 'a newer minor');
  assert.equal(openable(`${M}.0.7`), 'ok', 'an older minor or patch');
  assert.equal(openable(`${M + 1}.0.0`), 'newer');
  assert.equal(openable(`${M - 1}.9.9`), 'older');
  assert.equal(openable(undefined), 'older', 'a save from before versions');
  // older formats, before versions
  for (const d of [0x31, 0x32]) await assert.rejects(decodeWorld(await gzip(Uint8Array.of(0x54, 0x4d, 0x57, d, 0, 0, 0, 0))), /older version/);
  await assert.rejects(decodeWorld(await fileOf({ version: `${M + 1}.0.0`, meta: {}, cpu: {}, sizes: [], page: {} })), /newer version/);
  // a newer minor: what it adds comes along, for the page to ignore
  const w = await decodeWorld(await fileOf({ version: `${M}.${m + 1}.0`, meta: { name: 'x' }, cpu: {}, sizes: [['parts', 4], ['novel', 2]], page: {}, extra: 1 }, Uint8Array.of(1, 2, 3, 4), Uint8Array.of(5, 6)));
  assert.deepEqual([...new Uint8Array(w.gpu.parts)], [1, 2, 3, 4]);
  assert.deepEqual([...new Uint8Array(w.gpu.novel)], [5, 6]);
  // a save's meta carries its version, for a list to tell
  assert.equal((await decodeWorld(await encodeWorld({ meta: {}, cpu: {}, gpu: {}, page: {} }))).meta.version, SAVE_VERSION);
});

test('a kept world drops the action words no pending claim will read', () => {
  const n = 6;
  const intent = new Uint32Array(n * 4).map((_, i) => i + 1);
  const ledger = new Uint32Array(META_CLAIM + n);
  ledger[META_CLAIM + 0] = 3 + 1; // particle 0 claimed by particle 3
  ledger[META_CLAIM + 1] = 0x80000000 | 5; // a coarse step's meal: names no claimer
  const parts = new Float32Array(n * P_BYTES / 4);
  const { gpu, layout } = compactState({ cpu: { grid: [506, 212] }, gpu: { parts: parts.buffer, intent: intent.buffer, ledger: ledger.buffer } });
  const it = new Uint32Array(gpu.intent);
  for (let i = 0; i < n; i++) {
    const kept = i === 3;
    assert.equal(it[i * 4], kept ? intent[i * 4] : 0, `x of ${i}`);
    assert.equal(it[i * 4 + 1], kept ? intent[i * 4 + 1] : 0, `y of ${i}`);
    assert.equal(it[i * 4 + 2], intent[i * 4 + 2], `bonds of ${i} stay`);
    assert.equal(it[i * 4 + 3], intent[i * 4 + 3]);
  }
  assert.equal(intent[0], 1, 'the state read is left as it was');
  assert.deepEqual(layout.parts.cell, { grid: [506, 212], bits: 10 });
});


test('positions kept by their cell come back within half a step, wrapped into the world', () => {
  const words = 3, n = 500, grid = [37, 21], bits = 10;
  const u = new Uint32Array(n * words), f = new Float32Array(u.buffer);
  let r = 7; const rnd = () => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296);
  // mostly sorted by cell, as the engine leaves them, with a few out of order and the world's edges
  for (let i = 0; i < n; i++) { f[i * 3] = (i % 37) + rnd(); f[i * 3 + 1] = Math.floor(i / 37) % 21 + rnd(); u[i * 3 + 2] = i * 977; }
  f[0] = 36.9999999; f[1] = 20.99999; f[3] = 0; f[4] = 0; f[6] = 12.5; f[7] = 3.25;
  const layout = { words, planes: [1, 1, 0], cell: { grid, bits } };
  const back = new Float32Array(fromColumns(toColumns(u.buffer, layout), layout)), bu = new Uint32Array(back.buffer);
  const wrapd = (d, W) => d - W * Math.round(d / W);
  for (let i = 0; i < n; i++) {
    for (const [k, W] of [[0, 37], [1, 21]]) {
      const v = back[i * 3 + k];
      assert.ok(v >= 0 && v < W, `inside the world: ${v}`);
      assert.ok(Math.abs(wrapd(v - f[i * 3 + k], W)) <= 2 ** -(bits + 1) + 1e-6, `record ${i} word ${k}: ${f[i * 3 + k]} came back ${v}`);
    }
    assert.equal(bu[i * 3 + 2], u[i * 3 + 2]);
  }
  assert.equal(back[6], 12.5); assert.equal(back[7], 3.25);
  assert.equal(u[0], new Uint32Array(Float32Array.of(36.9999999).buffer)[0], 'the records given are left as they were');
});

test('a kept world gives its silt new ids in order and keeps only the heat that lasts', () => {
  const n = 5, W = P_BYTES / 4;
  const pu = new Uint32Array(n * W);
  [0, 7, 0, 2, 0].forEach((kind, i) => { pu[i * W + 4] = kind; pu[i * W + 7] = [900, 12, 4, 33, 77][i]; });
  const ledger = new Uint32Array(META_CLAIM + n); ledger[0] = 1000;
  const thermal = new Float32Array(4 * 8 + 4).map((_, i) => i + 1);
  const { gpu } = compactState({ cpu: { grid: [4, 2] }, gpu: { parts: pu.buffer, intent: new Uint32Array(n * 4).buffer, ledger: ledger.buffer, thermal: thermal.buffer } });
  const qu = new Uint32Array(gpu.parts);
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => qu[i * W + 7]), [1000, 12, 1001, 33, 1002], 'silt in order after every id given; the rest as they were');
  assert.equal(new Uint32Array(gpu.ledger)[0], 1003, 'the next id given comes after them');
  assert.equal(ledger[0], 1000, 'the state read is left as it was');
  const t = new Float32Array(gpu.thermal);
  for (let b = 0; b < 4; b++) for (let i = 0; i < 8; i++) assert.equal(t[b * 8 + i], b !== 2 ? thermal[b * 8 + i] : 0, `heat block ${b}`);
  assert.deepEqual([...t.slice(32)], [...thermal.slice(32)], 'how many cells hold ice');
});

test('a record goes to the save worker as a clone only where that packs as the record does', () => {
  const ev = { type: 'storm', at: -0, till: Infinity, gone: undefined }, v = { ev, log: [ev, NaN], reg: new Map([[7, new Set(['a', ev])]]), t: Float32Array.of(1, NaN), bare: Object.assign(Object.create(null), { x: 1 }) };
  v.self = v;
  assert.ok(clonable(v));
  assert.equal(pack(structuredClone(v)), pack(v));
  class Era { constructor() { this.t = 1; } }
  for (const bad of [new Era(), new Date(), () => 1, Symbol('s'), new DataView(new ArrayBuffer(4)), new ArrayBuffer(4)]) {
    for (const at of [bad, [1, bad], { a: { b: bad } }, new Map([[1, bad]]), new Map([[bad, 1]]), new Set([bad])]) {
      assert.throws(() => pack(at));
      assert.ok(!clonable(at));
    }
  }
});

test('a save written in a worker is the page\'s own, byte for byte, and the page writes it however a worker fails', async () => {
  const n = 50, meta = { id: 'w1', name: 'x' }, record = { life: { reg: new Map([[3, { pop: 9 }]]) } };
  const state = async () => ({ cpu: { count: n, grid: [40, 20] }, gpu: {
    parts: new Float32Array(n * P_BYTES / 4).map((_, i) => (i * 7) % 19).buffer, intent: new Uint32Array(n * 4).map((_, i) => i).buffer,
    ledger: new Uint32Array(META_CLAIM + n).map((_, i) => (i > META_CLAIM + 9 ? i % n : 0)).buffer, genomes: new Uint32Array(8).fill(5).buffer, thermal: new Uint32Array(4 * 6 + 4).fill(3).buffer } });
  const st = await state(), before = Object.values(st.gpu).map((b) => Buffer.from(b.slice(0)));
  const today = Buffer.from(await encodeWorld({ meta, cpu: st.cpu, ...compactState(st), page: record }));
  Object.values(st.gpu).forEach((b, i) => assert.ok(before[i].equals(Buffer.from(b)), 'compactState leaves the state as it was'));

  // a worker that does as told: works, never starts, or fails once it has the world
  let mode, given, made, running = 0;
  const { Worker } = globalThis, { warn } = console;
  globalThis.__TIDEMOTE_SAVE_WORKER__ = '';
  globalThis.Worker = class {
    constructor() {
      made++;
      if (mode === 'throws') throw new Error('blocked');
      running++;
      if (mode !== 'never ready') setTimeout(() => { if (mode === 'error') this.onerror({ message: 'blocked', preventDefault() {} }); else this.onmessage({ data: 'ready' }); }, 2);
    }
    postMessage(m, transfer) {
      const data = structuredClone(m, { transfer });
      given++;
      if (mode === 'dies') setTimeout(() => this.onerror({ message: 'out of memory', preventDefault() {} }), 2);
      else if (mode === 'unreadable') setTimeout(() => this.onmessageerror(), 2);
      else if (mode === 'fails') setTimeout(() => this.onmessage({ data: { error: new RangeError('Array buffer allocation failed') } }), 2);
      else if (mode !== 'silent') encodeState(data).then((bytes) => this.onmessage({ data: { bytes } }), (error) => this.onmessage({ data: { error } }));
    }
    terminate() { running--; }
  };
  // a page in this mode (its own copy of the module, which remembers a worker that failed): save(what take gives, options)
  let pages = 0;
  const open = async (m) => {
    mode = m; given = made = 0;
    const { encodeStateAway } = await import(`../src/worlds.js?page=${++pages}`);
    let last = 0;
    const save = async ({ page = record, read = state } = {}, how) => {
      let taken = 0;
      const out = await encodeStateAway(() => { last = ++taken; assert.ok(taken === 1 || running === 0, 'the worker is gone before the world is taken again'); return { meta, page, at: STATE_AT, state: read() }; }, how);
      assert.equal(out.meta, meta);
      return Buffer.from(out.bytes);
    };
    return { save, taken: () => last };
  };
  const waits = [], { setTimeout: real } = globalThis;
  console.warn = () => {};
  try {
    // no worker: the page writes the world it took, and starts no other
    for (const m of ['throws', 'error', 'never ready']) {
      if (m === 'never ready') globalThis.setTimeout = (fn, ms, ...a) => { waits.push(ms); return real(fn, ms >= 5000 ? 5 : ms, ...a); };
      const p = await open(m);
      assert.ok(today.equals(await p.save()) && today.equals(await p.save()), m);
      assert.deepEqual([made, given, p.taken()], [1, 0, 1], m);
    }
    assert.ok(waits.includes(5000));
    // one that fails with the world in hand: taken again, and written by the page, as is every save after
    for (const m of ['dies', 'fails', 'unreadable', 'silent']) {
      const p = await open(m);
      assert.ok(today.equals(await p.save()), m);
      assert.deepEqual([made, given, p.taken()], [1, 1, 2], m);
      assert.ok(today.equals(await p.save()), m);
      assert.deepEqual([made, p.taken()], [1, 1], m);
    }
    assert.ok(waits.includes(60000));
    globalThis.setTimeout = real;
    // the world gone too by then: what reading it says, not what the worker did
    const lost = await open('dies');
    let reads = 0;
    await assert.rejects(lost.save({ read: () => (reads++ ? Promise.reject(new Error('device lost')) : state()) }), /^Error: device lost$/);

    const p = await open('ok');
    assert.ok(today.equals(await p.save()));
    assert.deepEqual([made, given, p.taken()], [1, 1, 1]);
    // the last session, as the app closes: never handed over
    assert.ok(today.equals(await p.save({}, { away: false })));
    assert.equal(made, 1);
    // two at once, each its own (a slow first one lands last)
    const two = await open('ok');
    const slow = { read: async () => { await new Promise((r) => { real(r, 30); }); return state(); } }, order = [];
    const both = await Promise.all([two.save(slow).then((b) => { order.push('first'); return b; }), two.save({ page: { other: 1 } }).then((b) => { order.push('second'); return b; })]);
    assert.ok(today.equals(both[0]) && !today.equals(both[1]));
    assert.deepEqual(order, ['second', 'first']);
    // what a save refuses it still refuses, naming it, whoever writes it
    class Era { constructor() { this.t = 1; } }
    for (const [page, says] of [[{ history: [new Era()] }, /history\[0\]: a Era/], [{ climate: { tick() {} } }, /climate\.tick: a function/], [{ x: { $map: 1 } }, /x\.\$map: keys starting with \$/]]) {
      await assert.rejects((await open('ok')).save({ page }), says);
    }
    await assert.rejects((await open('ok')).save({ read: () => Promise.reject(new Error('device lost')) }), /device lost/);
    await new Promise((r) => { real(r, 5); });
    assert.equal(running, 0, 'no worker left');
  } finally { globalThis.setTimeout = real; globalThis.Worker = Worker; console.warn = warn; delete globalThis.__TIDEMOTE_SAVE_WORKER__; }
});
