// Saved worlds. A world is the engine's state (eng.readState: the GPU buffers that hold every
// particle, genome, intent and the ledger, with the clock, light, tides and currents) and the page's
// own record of it (names and lineages, the chronicle, the history, the climate's eras), written as one
// gzipped file. The page keeps them in this browser's IndexedDB; a file downloaded from there opens
// on any device with WebGPU.
//
// The file: 'TMWS', a u32 length, a JSON head ({ version, meta, cpu, sizes, cols, page }), then each GPU
// buffer's bytes in the order of sizes. The head keeps every value exactly, or refuses it (see pack). Files before
// versions ('TMW1', 'TMW2') are worlds of an older format.
//
// A buffer of fixed-size records (the particles, their intents) is kept by columns: each word of
// every record together, and where cols says so, a column's bytes in planes (every record's first
// byte, then every second...), which gzip finds far more alike than records side by side. Floats
// may lose low mantissa bits on the way (encodeWorld's layout), invisible in a world that is never
// bit-reproducible anyway, and the zeros compress. docs/desktop.md has the sizes.

import { tr } from './i18n.js';
import { compact } from './compact.js';

/* global __TIDEMOTE_SAVE_WORKER__ */

/**
 * The save format's version, MAJOR.MINOR.PATCH (semver), kept in each file's head and its meta.
 *   major: a change older versions cannot read, or this one can no longer read older saves by (a
 *     buffer's layout, what readState keeps, how a column is coded, what the page's record means).
 *     A save opens only in a version of its own major.
 *   minor: something added to the head (a field, a part of the page's record) that a version of the same
 *     major can do without, and a newer one gives a default when absent; such a save opens in any version
 *     of its major, older or newer. Buffers are not minor: main.js openWorld wants every buffer it knows at
 *     exactly its size (Engine.stateSizes), so one added, removed or resized is major (an older version
 *     would ignore an extra one, but a newer one refuses a save without it).
 *   patch: a fix that changes nothing a reader sees.
 * Bump it with every change to the format (docs/desktop.md).
 */
export const SAVE_VERSION = '8.2.0';
const MAGIC = [0x54, 0x4d, 0x57, 0x53]; // TMWS, for every version
const major = (v) => (typeof v === 'string' && /^\d+\.\d+\.\d+$/.test(v) ? +v.split('.')[0] : null);

/**
 * Whether this version opens a save of version v (meta.version, or the head's): 'ok', 'newer' (a later
 * major: the save needs a newer Tidemote) or 'older' (an earlier major, or a save from before versions).
 */
export function openable(v) {
  const m = major(v), mine = major(SAVE_VERSION);
  return m == null || m < mine ? 'older' : m > mine ? 'newer' : 'ok';
}
// i18n: why a saved world cannot be opened
export const WHY_NOT = {
  newer: tr('worlds.store.newer', 'This world was saved by a newer version of Tidemote. Update Tidemote to open it.'),
  older: tr('worlds.store.older', 'This world was saved by an older version of Tidemote that is no longer supported.'),
};
const TYPED = { Float32Array, Float64Array, Uint32Array, Int32Array, Uint16Array, Int16Array, Uint8Array, Int8Array };

/**
 * JSON that brings every value back exactly as it was, or refuses it. Plain JSON turns a Set into {},
 * Infinity and NaN into null, and an object held in two places into two copies, without a word: a
 * saved Set came back {} and the first climate event after a load threw, freezing the world. So pack
 * keeps Maps, Sets, typed arrays, the numbers JSON cannot hold (Infinity, NaN, -0) and undefined, and
 * an object met more than once is written once and referred to after (cycles too). Anything else it
 * could not bring back (a function, a Date, a class instance, a key starting with $) throws, naming
 * where it lies, so a new kind of value in the page's record fails its first save instead of a load.
 * unpack(pack(v)) is v, structure and sharing included.
 */
export function pack(v) {
  // first, every object reached more than once (shared, or a cycle) gets an id
  const seen = new Set(), shared = new Map();
  const scan = (x) => {
    if (x === null || typeof x !== 'object') return;
    if (seen.has(x)) { if (!shared.has(x)) shared.set(x, shared.size); return; }
    seen.add(x);
    if (x instanceof Map) for (const [k, y] of x) { scan(k); scan(y); }
    else if (x instanceof Set) for (const y of x) scan(y);
    else if (!ArrayBuffer.isView(x)) for (const k in x) scan(x[k]);
  };
  scan(v);
  const written = new Set();
  const enc = (x, at) => {
    if (x === undefined) return { $n: 'undefined' };
    if (typeof x === 'number') return Number.isFinite(x) && !Object.is(x, -0) ? x : { $n: Object.is(x, -0) ? '-0' : String(x) };
    if (x === null || typeof x === 'string' || typeof x === 'boolean') return x;
    if (typeof x !== 'object') throw new Error(`A world cannot keep ${at || 'its record'}: a ${typeof x}`);
    const id = shared.get(x);
    if (id !== undefined) { if (written.has(x)) return { $ref: id }; written.add(x); }
    const tag = id === undefined ? {} : { $id: id };
    if (Array.isArray(x)) {
      const a = Array.from(x, (y, i) => enc(y, `${at}[${i}]`));
      return id === undefined ? a : { ...tag, $a: a };
    }
    if (x instanceof Map) return { ...tag, $map: [...x].map(([k, y], i) => [enc(k, `${at}<key ${i}>`), enc(y, `${at}<${String(k).slice(0, 20)}>`)]) };
    if (x instanceof Set) return { ...tag, $set: [...x].map((y, i) => enc(y, `${at}<${i}>`)) };
    if (ArrayBuffer.isView(x) && TYPED[x.constructor.name] === x.constructor) return { ...tag, $ta: x.constructor.name, v: Array.from(x, (y) => enc(y)) };
    const proto = Object.getPrototypeOf(x);
    if (proto !== Object.prototype && proto !== null) throw new Error(`A world cannot keep ${at || 'its record'}: a ${x.constructor?.name || 'object'}`);
    const o = { ...tag };
    for (const k of Object.keys(x)) {
      if (k.startsWith('$')) throw new Error(`A world cannot keep ${at}.${k}: keys starting with $ are pack's own`);
      o[k] = enc(x[k], `${at}.${k}`);
    }
    return o;
  };
  return JSON.stringify(enc(v, ''));
}
/**
 * Whether pack(a structured clone of v) is pack(v), its refusals too: a clone keeps all that pack does, but makes a
 * class's instance a plain object, which pack would then take. A function cannot be cloned at all.
 */
export function clonable(v) {
  const seen = new Set();
  const ok = (x) => {
    if (x === null || typeof x !== 'object') return typeof x !== 'function' && typeof x !== 'symbol';
    if (seen.has(x)) return true;
    seen.add(x);
    if (Array.isArray(x)) { for (let i = 0; i < x.length; i++) if (!ok(x[i])) return false; return true; }
    if (x instanceof Map) { for (const [k, y] of x) if (!ok(k) || !ok(y)) return false; return true; }
    if (x instanceof Set) { for (const y of x) if (!ok(y)) return false; return true; }
    if (ArrayBuffer.isView(x)) return TYPED[x.constructor.name] === x.constructor;
    const proto = Object.getPrototypeOf(x);
    if (proto !== Object.prototype && proto !== null) return false;
    for (const k in x) if (!ok(x[k])) return false;
    return true;
  };
  return ok(v);
}
const NUMS = { undefined, NaN, Infinity, '-Infinity': -Infinity, '-0': -0 };
export function unpack(s) {
  const byId = new Map();
  // a container is registered under its id before its contents are read, so a cycle finds it
  const dec = (x) => {
    if (x === null || typeof x !== 'object') return x;
    if (Array.isArray(x)) return x.map(dec);
    if ('$ref' in x) return byId.get(x.$ref);
    if ('$n' in x) return NUMS[x.$n];
    const keep = (y) => { if ('$id' in x) byId.set(x.$id, y); return y; };
    if ('$a' in x) { const a = keep([]); for (const y of x.$a) a.push(dec(y)); return a; }
    if ('$map' in x) { const m = keep(new Map()); for (const [k, y] of x.$map) m.set(dec(k), dec(y)); return m; }
    if ('$set' in x) { const m = keep(new Set()); for (const y of x.$set) m.add(dec(y)); return m; }
    if ('$ta' in x) return keep(TYPED[x.$ta].from(x.v, dec));
    const o = keep({});
    for (const k of Object.keys(x)) if (k !== '$id') o[k] = dec(x[k]);
    return o;
  };
  return dec(JSON.parse(s));
}

const pipe = async (blob, stream) => new Uint8Array(await new Response(blob.stream().pipeThrough(stream)).arrayBuffer());

/**
 * Positions (the first two words of each record, floats in a grid of gw x gh units) as the unit cell
 * each lies in, kept as the change from the record before (records lying mostly sorted by cell, it
 * is nearly always 0), and the place within the cell to 2^-bits of a unit, x and y in one word.
 */
function toCells(u, words, { grid: [gw, gh], bits }) {
  const f = new Float32Array(u.buffer), n = u.length / words, s = 1 << bits, X = gw * s, Y = gh * s;
  // a place comes back exactly as a float only while the grid in fixed point fits its 24 bits
  if (bits > 16 || Math.max(X, Y) > 2 ** 24) throw new Error(`positions of a ${gw} x ${gh} grid do not fit ${bits} bits`);
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const o = i * words;
    let x = Math.round(f[o] * s) % X, y = Math.round(f[o + 1] * s) % Y;
    if (!(x >= 0)) x = x < 0 ? x + X : 0;
    if (!(y >= 0)) y = y < 0 ? y + Y : 0;
    const c = (y >> bits) * gw + (x >> bits);
    u[o] = (c - prev) >>> 0;
    u[o + 1] = ((x & (s - 1)) | ((y & (s - 1)) << 16)) >>> 0;
    prev = c;
  }
}
function fromCells(u, words, { grid: [gw], bits }) {
  const f = new Float32Array(u.buffer), n = u.length / words, s = 1 << bits;
  let c = 0;
  for (let i = 0; i < n; i++) {
    const o = i * words, at = u[o + 1];
    c = (c + (u[o] | 0)) | 0;
    const cx = c % gw, cy = (c - cx) / gw;
    f[o] = (cx * s + (at & 0xffff)) / s;
    f[o + 1] = (cy * s + (at >>> 16)) / s;
  }
}

/**
 * Records of `words` u32 words as columns: word by word, each column cut to keep[w] mantissa bits (23
 * or more: as it is) and, where planes[w], laid out byte by byte; with cell, the first two words a
 * position kept by its cell (toCells). fromColumns undoes all but the cuts.
 */
export function toColumns(buf, { words, keep = [], planes = [], cell = null }) {
  let u = new Uint32Array(buf);
  const n = u.length / words, out = new Uint8Array(buf.byteLength);
  if (cell) { u = u.slice(); toCells(u, words, cell); }
  const col = new Uint32Array(n), cb = new Uint8Array(col.buffer);
  for (let w = 0; w < words; w++) {
    const k = keep[w] ?? 32, mask = k >= 23 ? 0xffffffff : (0xffffffff << (23 - k)) >>> 0;
    for (let i = 0; i < n; i++) col[i] = u[i * words + w] & mask;
    const at = w * n * 4;
    if (planes[w]) for (let j = 0; j < 4; j++) { const o = at + j * n; for (let i = 0; i < n; i++) out[o + i] = cb[i * 4 + j]; }
    else out.set(cb, at);
  }
  return out;
}
export function fromColumns(bytes, { words, planes = [], cell = null }) {
  const n = bytes.byteLength / 4 / words, u = new Uint32Array(n * words);
  const col = new Uint32Array(n), cb = new Uint8Array(col.buffer);
  for (let w = 0; w < words; w++) {
    const at = w * n * 4;
    if (planes[w]) for (let j = 0; j < 4; j++) { const o = at + j * n; for (let i = 0; i < n; i++) cb[i * 4 + j] = bytes[o + i]; }
    else cb.set(bytes.subarray(at, at + n * 4));
    for (let i = 0; i < n; i++) u[i * words + w] = col[i];
  }
  if (cell) fromCells(u, words, cell);
  return u.buffer;
}

/**
 * One world as file bytes: meta describes it for a list, page is the page's record (any value pack
 * keeps), layout ({ buffer: { words, keep, planes } }, optional) the buffers kept by columns.
 */
export async function encodeWorld({ meta, cpu, gpu, page, layout = {} }) {
  const sizes = Object.entries(gpu).map(([k, b]) => [k, b.byteLength]);
  const cols = Object.fromEntries(Object.entries(layout).filter(([k]) => gpu[k]).map(([k, l]) => [k, { words: l.words, planes: l.planes || [], ...(l.cell ? { cell: l.cell } : {}) }]));
  const bufs = Object.entries(gpu).map(([k, b]) => (layout[k] ? toColumns(b, layout[k]) : b));
  const head = new TextEncoder().encode(pack({ version: SAVE_VERSION, meta: { ...meta, version: SAVE_VERSION }, cpu, sizes, cols, page }));
  const len = new Uint8Array(new Uint32Array([head.length]).buffer);
  return pipe(new Blob([new Uint8Array(MAGIC), len, head, ...bufs]), new CompressionStream('gzip'));
}

/** The engine's state (Engine.readState, at: engine.js STATE_AT; its buffers used up) and the page's record as a save's file bytes. */
export const encodeState = ({ meta, cpu, gpu, page, at }) => encodeWorld({ meta, cpu, ...compact({ cpu, gpu }, at), page });

// A worker that says it is ready to write a save (save-worker.js), or null where none starts
function saveWorker() {
  return new Promise((res) => {
    let w = null, url = '';
    const done = (ok) => { clearTimeout(late); URL.revokeObjectURL(url); if (!ok) w?.terminate(); res(ok ? w : null); };
    const late = setTimeout(done, 5000, false);
    try {
      url = URL.createObjectURL(new Blob([__TIDEMOTE_SAVE_WORKER__], { type: 'text/javascript' }));
      w = new Worker(url);
      w.onmessage = () => done(true);
      w.onerror = (e) => { e.preventDefault(); done(false); };
    } catch { done(false); }
  });
}
// The longest a worker may take over a save (4.2M particles: 7 s on four cores): one that ended without a word says nothing
const WORKER_MS = 60000;
// encodeState(st) in worker w, which is given st's buffers; rejects however the worker fails
const encodeIn = (w, st) => new Promise((res, rej) => {
  const late = setTimeout(rej, WORKER_MS, new Error('no answer'));
  const fail = (e) => { clearTimeout(late); rej(e); };
  w.onmessage = ({ data }) => { if (data.bytes) { clearTimeout(late); res(data.bytes); } else fail(data.error); };
  w.onerror = (e) => { e.preventDefault(); fail(new Error(e.message || 'it stopped')); };
  w.onmessageerror = () => fail(new Error('its answer could not be read'));
  try { w.postMessage(st, Object.values(st.gpu)); } catch (e) { fail(e); }
});
let trusted = true; // (until a worker fails: the page then writes every save itself)
/**
 * A save's { meta, bytes }, written off the page's thread in a worker of its own: on the page's, a world of 4M particles
 * held every frame for 5 s. take() takes the world as it is now: { meta, page, at, state (a promise of Engine.readState()) }.
 * The buffers go to the worker (not copied), the page's record as a structured clone, a third of the time pack takes.
 * Where no worker starts, the record holds what a clone would change (clonable), or away is false, the page writes the
 * file. However a worker fails, the buffers it was given are gone with it, so the world is taken again as it is by then
 * and the page writes that: a save fails only as the page's own does, in its words.
 */
export async function encodeStateAway(take, { away = true } = {}) {
  const now = async () => { const { state, ...rest } = take(); return { ...rest, ...await state }; };
  // (started before the world is taken, so the record is as old as the buffers)
  const w = away && trusted ? await saveWorker() : null;
  if (away && !w) trusted = false;
  let st;
  try {
    st = await now();
    if (w && clonable([st.page, st.cpu, st.meta])) {
      try { return { meta: st.meta, bytes: await encodeIn(w, st) }; } catch (e) {
        console.warn('[tidemote] the save worker failed; the page writes the save:', e);
        trusted = false;
        st = null;
      }
    }
  } finally { w?.terminate(); }
  st ??= await now();
  return { meta: st.meta, bytes: await encodeState(st) };
}

/**
 * decodeWorld(encodeWorld(w)) is w (its floats as cut), its GPU buffers as ArrayBuffers. Throws on a
 * file that is not a world, or one of a version this one cannot open (WHY_NOT).
 */
export async function decodeWorld(data) {
  let b; // a fresh buffer: offsets into it are offsets into b
  // i18n: a file opened as a saved world that is not one
  try { b = await pipe(new Blob([data]), new DecompressionStream('gzip')); } catch { throw new Error(tr('worlds.store.not-world', 'Not a Tidemote world.')); }
  if (b.length < 8 || MAGIC.slice(0, 3).some((c, i) => b[i] !== c)) throw new Error(tr('worlds.store.not-world', 'Not a Tidemote world.'));
  // TMW1 and TMW2: the formats before versions
  if (b[3] !== MAGIC[3]) throw new Error(WHY_NOT.older);
  const n = new DataView(b.buffer).getUint32(4, true);
  const head = unpack(new TextDecoder().decode(b.subarray(8, 8 + n)));
  const can = openable(head.version);
  if (can !== 'ok') throw new Error(WHY_NOT[can]);
  const gpu = {};
  let at = 8 + n;
  for (const [k, size] of head.sizes) {
    if (at + size > b.length) throw new Error(tr('worlds.store.incomplete', 'This world’s file is incomplete.'));
    gpu[k] = head.cols?.[k] ? fromColumns(b.subarray(at, at + size), head.cols[k]) : b.buffer.slice(at, at + size);
    at += size;
  }
  return { meta: head.meta, cpu: head.cpu, gpu, page: head.page };
}

/**
 * The saves kept in this browser: a list of each one's meta (newest first) and its file bytes,
 * apart, so the list opens without reading the worlds.
 */
export function createWorldStore(name = 'tidemote') {
  let db = null;
  const open = () => (db ??= new Promise((res, rej) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('saves', { keyPath: 'id' });
      r.result.createObjectStore('files');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => { db = null; rej(r.error); };
  }));
  async function tx(stores, mode, fn) {
    const t = (await open()).transaction(stores, mode);
    const out = fn(...stores.map((s) => t.objectStore(s)));
    return new Promise((res, rej) => {
      t.oncomplete = () => res(out && 'result' in out ? out.result : out);
      t.onerror = t.onabort = () => rej(t.error || new Error(tr('worlds.store.refused', 'The browser could not save the world (storage may be full or blocked).')));
    });
  }
  return {
    async list() {
      const all = await tx(['saves'], 'readonly', (s) => s.getAll());
      return all.sort((a, b) => b.savedAt - a.savedAt);
    },
    async put(meta, bytes) {
      // a first save asks the browser to keep this site's storage when space runs short
      navigator.storage?.persist?.().catch(() => {});
      await tx(['saves', 'files'], 'readwrite', (s, f) => { s.put(meta); f.put(bytes, meta.id); });
    },
    get: (id) => tx(['files'], 'readonly', (f) => f.get(id)),
    remove: (id) => tx(['saves', 'files'], 'readwrite', (s, f) => { s.delete(id); f.delete(id); }),
  };
}
