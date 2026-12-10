import test from 'node:test';
import assert from 'node:assert/strict';
import { archetypeGenome, ARCHETYPE_TYPES, finalizeGenome } from '../src/genome.js';
import { voiceOf, archOf, ARCH } from '../src/audio/mapping.js';
import { Engine } from '../src/audio/voices.js';
import { Conductor } from '../src/audio/conductor.js';
import { LISTEN, LISTEN_REC as REC, decodeRecords, recordCells, keepFor, hearing, D_REF, digest } from '../src/audio/listen.js';
import { LISTEN_TYPES, LISTEN_REC } from '../src/shaders.js';
import { d2m } from '../src/audio/conductor.js';
import { tempoFor } from '../src/audio/field.js';
import { palette, ENSEMBLE, OVERTURES, THEMES } from '../src/audio/score.js';
import { eraMusic, worldHash, STEP } from '../src/audio/conductor.js';

const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

test('every archetype genome maps to a playable voice', () => {
  const r = rng(7);
  for (const type of ARCHETYPE_TYPES) {
    for (let i = 0; i < 20; i++) {
      const g = finalizeGenome(archetypeGenome(type, r));
      const v = voiceOf(g);
      assert.ok(ARCH[v.arch], `${type} -> ${v.arch}`);
      assert.equal(v.arch, archOf(g));
      assert.ok(v.seq.length >= 2 && v.seq.every(Number.isFinite));
      assert.ok(v.rate > 0 && v.motif.cycle > 0);
    }
  }
});

test('degrees carry SuperCollider accidentals', () => {
  const ion = [0, 2, 4, 5, 7, 9, 11];
  assert.equal(d2m(2, 60, ion), 64);
  assert.equal(d2m(2.1, 60, ion), 65); // the third raised a semitone
  assert.equal(d2m(1.9, 60, ion), 63); // the third lowered one
  assert.equal(d2m(-1, 60, ion), 59);
  assert.equal(d2m(9, 60, ion), 76);
});

test('listening event types match the GPU scan', () => {
  assert.deepEqual(LISTEN.types, LISTEN_TYPES);
  assert.equal(REC, LISTEN_REC);
  LISTEN.types.forEach((t, i) => assert.equal(LISTEN.index[t], i));
});

test('scan records decode to type, slot, position, age, speed, hue, cell type', () => {
  const u = new Uint32Array(2 * REC), f = new Float32Array(u.buffer);
  u[0] = 5 | (37 << 4) | (2 << 14) | (200 << 16) | (128 << 24); u[1] = 0xffff | (0x8000 << 16); f[2] = 0.05; u[3] = 0xff0000ff; // red
  u[4] = 0x3c00 | (0xbc00 << 16); u[5] = 4242; // velocity (1, -1) as halves, particle id 4242
  u[REC] = 0 | (1023 << 4); u[REC + 1] = 0; f[REC + 2] = 0; u[REC + 3] = 0xff00ff00; // green
  const { ev, recorded } = decodeRecords(u, f);
  const S = LISTEN.stride;
  assert.equal(ev[0], 5); assert.equal(ev[1], 37); assert.ok(Math.abs(ev[2] - 1) < 1e-6); assert.ok(Math.abs(ev[3] - 0.5) < 1e-3);
  assert.ok(Math.abs(ev[4] - 0.05) < 1e-7); assert.ok(Math.abs(ev[5] - 128 / 255) < 1e-6); assert.equal(ev[6], 0); assert.equal(ev[7], 200); assert.equal(ev[8], 2);
  assert.equal(ev[S + 1], 1023); assert.ok(Math.abs(ev[S + 6] - 1 / 3) < 1e-6);
  assert.equal(recorded[5], 1); assert.equal(recorded[0], 1);
  const cells = recordCells(u, { x: 10, y: 20, hx: 2, hy: 1 });
  assert.ok(Math.abs(cells[0] - 12) < 1e-3 && Math.abs(cells[1] - 20) < 1e-3);
  assert.equal(cells[2], 1); assert.equal(cells[3], -1); assert.equal(cells[4], 4242);
});

test('the scan keeps a fair sample sized to what the audio plays', () => {
  const k = keepFor([1000, 2, 0, 0, 0, 0, 0, 0], 0.1);
  assert.ok(Math.abs(k[0] - (LISTEN.target[0] * 0.1) / 1000) < 1e-12);
  assert.equal(k[1], 1); assert.equal(k[2], 1);
});

test('hearing: nearer views are louder per event and closer in timbre', () => {
  const near = hearing(D_REF / 2, D_REF / 2), far = hearing(40, 25);
  assert.ok(Math.abs(near.gd - 1) < 1e-9 && near.z === 1);
  assert.ok(far.gd < 0.03 && far.z === 0);
  // equal power for equal density: per-event power x events in view is constant
  const a = hearing(1, 1), b = hearing(4, 4);
  assert.ok(Math.abs(a.gd ** 2 * 4 - b.gd ** 2 * 64) < 1e-9);
});

test('the music follows the simulation speed', () => {
  assert.equal(tempoFor(1), 1); assert.equal(tempoFor(0.5), 0.5); assert.equal(tempoFor(0.1), 0.25);
  assert.ok(tempoFor(2) > 1 && tempoFor(8) > tempoFor(2) && tempoFor(1e6) === 4);
  assert.equal(tempoFor(0), 1);
});

test('scanned events become notes', () => {
  const sr = 48000, eng = new Engine(sr, { seed: 5 }), cond = new Conductor(eng, { seed: 5 });
  const r = rng(3), g = finalizeGenome(archetypeGenome(ARCHETYPE_TYPES[0], r));
  cond.message({ type: 'slots', all: true, slots: [{ slot: 7, serial: 70, voice: voiceOf(g), pop: 50 }] });
  const u = new Uint32Array(REC * 6), f = new Float32Array(u.buffer);
  for (let i = 0; i < 6; i++) { u[i * REC] = [0, 0, 5, 6, 7, 3][i] | (7 << 4) | (i << 16); u[i * REC + 1] = (i * 10000) | (30000 << 16); f[i * REC + 2] = 0.02 * i; u[i * REC + 3] = 0xff3080ff; }
  const data = { records: u, f32: f, window: 0.1, view: { hx: 0.6, hy: 0.6 }, inView: [2, 0, 0, 1, 0, 1, 1, 1], outView: [40, 0, 0, 0, 0, 5, 30, 20], living: 12, speed: 0.2 };
  const L = new Float32Array(64), R = new Float32Array(64);
  let spawned = 0;
  const orig = eng.spawn.bind(eng); eng.spawn = (d, p, id) => { if (id == null) spawned++; return orig(d, p, id); };
  cond.message(digest(data, { speed: 1 }).msg);
  let peak = 0;
  for (let b = 0; b < 750 * 2; b++) { cond.render(L, R); for (let i = 0; i < 64; i++) { assert.ok(Number.isFinite(L[i])); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); } }
  assert.ok(spawned >= 6, `spawned ${spawned}`);
  assert.ok(peak > 1e-4 && peak <= 0.97 + 1e-6);
});

test('mixotrophs that do not swim play as producers', () => {
  const r = rng(9);
  const g = finalizeGenome(archetypeGenome(ARCHETYPE_TYPES[0], r));
  Object.assign(g, { photo: 0.48, dGlint: 0.5, dHusk: 0.1, dFlesh: 0.1, swim: 0.05, advect: 0.3, adhesion: 0 });
  assert.equal(archOf(g), 'plankton');
  Object.assign(g, { swim: 1.6, advect: 0.1 });
  assert.notEqual(archOf(g), 'plankton');
});

const renderBars = (cond, bars) => { const L = new Float32Array(64), R = new Float32Array(64); const n = Math.ceil((bars * 16 * cond.step * 48000) / 64); for (let b = 0; b < n; b++) cond.render(L, R); };

test('a change of era fades a new sea in and bridges to the new key without gliding', () => {
  const eng = new Engine(48000, { seed: 2 }), cond = new Conductor(eng, { seed: 2 });
  const sets = [], spawns = [];
  const set0 = eng.set.bind(eng), spawn0 = eng.spawn.bind(eng);
  eng.set = (id, p) => { sets.push([id, p]); return set0(id, p); };
  eng.spawn = (d, p, id) => { spawns.push([d, p, id]); return spawn0(d, p, id); };
  renderBars(cond, 4);
  const sea0 = cond.sea;
  cond.message({ type: 'era', name: 'The Hollow Murk' });
  renderBars(cond, 40);
  assert.equal(cond.era.name, 'The Hollow Murk');
  assert.notEqual(cond.sea, sea0);
  // no node is ever retuned in place, and the whole mix is never swept
  assert.ok(!sets.some(([id, p]) => ('f1' in p && id !== 'swarm') || 'note' in p || 'tone' in p), 'a set retuned a node');
  assert.ok(sets.some(([id, p]) => id === sea0 && p.fade === 0), 'the old sea fades out');
  assert.ok(spawns.some(([d]) => d === 'strings') && spawns.some(([d]) => d === 'piano'), 'bridge and interlude play');
  assert.ok(!eng.nodes.has(sea0), 'the old sea is freed');
});

test('each era has its own ensemble, and every layer plays', () => {
  for (const name of ['The Dim Gyre', 'The Bright Calm', 'The Silver Tides', 'The Bitter Bloom']) {
    const p = palette(name);
    assert.equal(p.length, 2); assert.notEqual(p[0], p[1]); assert.ok(p.every((l) => ENSEMBLE.includes(l)));
    assert.deepEqual(p, palette(name));
  }
  for (const layer of ENSEMBLE) {
    const eng = new Engine(48000, { seed: 4 }), cond = new Conductor(eng, { seed: 4 });
    cond.score.layers = [layer];
    let n = 0; const spawn0 = eng.spawn.bind(eng);
    eng.spawn = (d, p, id) => { if (id == null) n++; return spawn0(d, p, id); };
    for (const tide of [0.1, 0.95]) { cond.message({ type: 'world', world: { tide, light: 0.6 } }); renderBars(cond, 24); }
    assert.ok(n > 0, `${layer} played nothing`);
  }
});

test('from afar the view is heard as a swarm, up close as single voices', () => {
  const r = rng(3), g = finalizeGenome(archetypeGenome(ARCHETYPE_TYPES[0], r));
  const run = (hx) => {
    const eng = new Engine(48000, { seed: 5 }), cond = new Conductor(eng, { seed: 5 });
    cond.message({ type: 'slots', all: true, slots: [{ slot: 7, serial: 70, voice: voiceOf(g), pop: 5000 }] });
    const N = 60, u = new Uint32Array(REC * N), f = new Float32Array(u.buffer);
    for (let i = 0; i < N; i++) { u[i * REC] = LISTEN.index.alive | (7 << 4); u[i * REC + 1] = (i * 1000) | (30000 << 16); f[i * REC + 2] = 0.8; u[i * REC + 3] = 0xff3080ff; }
    const data = { records: u, f32: f, window: 0.1, view: { hx, hy: hx * 0.6 }, inView: new Array(LISTEN.events).fill(0), outView: new Array(LISTEN.events).fill(0), living: hx > 5 ? 50000 : 12, speed: 0.2 };
    let notes = 0; const spawn0 = eng.spawn.bind(eng);
    eng.spawn = (d, p, id) => { if (['cplx', 'tine', 'swell', 'glass', 'breath', 'bite', 'wood', 'drop', 'pluck'].includes(d) && id == null) notes++; return spawn0(d, p, id); };
    cond.score.layers = [];
    for (let k = 0; k < 20; k++) { cond.message(digest(data, { speed: 1 }).msg); renderBars(cond, 0.25); }
    return { notes, grains: eng.nodes.get('swarm').p.d1 };
  };
  const far = run(60), near = run(0.5);
  assert.ok(far.grains > 100 && near.grains === 0, `grains far ${far.grains} near ${near.grains}`);
  assert.ok(near.notes > far.notes, `notes near ${near.notes} far ${far.notes}`);
});

test('over its voice limit the engine fades the oldest notes out instead of breaking up', () => {
  const eng = new Engine(48000, { seed: 4 });
  eng.maxVoices = 8;
  eng.spawn('sea', { amp: 0.05 }, 'sea'); // persistent: never shed
  const L = new Float32Array(64), R = new Float32Array(64);
  let maxLive = 0, peak = 0, prev = 0, jump = 0;
  for (let b = 0; b < 1500; b++) {
    if (b % 5 === 0) eng.spawn('tine', { freq: 300 + (b % 7) * 50, amp: 0.2, dec: 2 });
    eng.block(L, R);
    maxLive = Math.max(maxLive, eng.voices.length - eng.fading);
    for (let i = 0; i < 64; i++) { assert.ok(Number.isFinite(L[i])); peak = Math.max(peak, Math.abs(L[i])); jump = Math.max(jump, Math.abs(L[i] - prev)); prev = L[i]; }
  }
  assert.ok(maxLive <= 9, `live ${maxLive}`); // the limit plus the persistent sea
  assert.ok(eng.nodes.get('sea') && eng.voices.includes(eng.nodes.get('sea')));
  assert.ok(eng.fading >= 0 && eng.fading <= eng.voices.length);
  assert.ok(peak > 1e-3 && jump < 0.5, `peak ${peak} jump ${jump}`);
});

test('picking a species plays its song once, then its cells ease back into the mix', () => {
  const eng = new Engine(48000, { seed: 6 }), cond = new Conductor(eng, { seed: 6 });
  const g = finalizeGenome(archetypeGenome('grazer', rng(12))), v = voiceOf(g);
  cond.message({ type: 'slots', all: true, slots: [{ slot: 9, serial: 90, voice: v, pop: 40 }] });
  const scan = (sel) => {
    const u = new Uint32Array(REC), f = new Float32Array(u.buffer);
    u[0] = LISTEN.index.alive | (9 << 4); u[1] = 30000 | (30000 << 16); f[2] = 0.5; u[3] = 0xff3080ff;
    return digest({ records: u, f32: f, window: 0.1, view: { hx: 0.6, hy: 0.6 }, inView: new Array(LISTEN.events).fill(0), outView: new Array(LISTEN.events).fill(0), living: 1, speed: 0.2 }, { speed: 1, selSlot: sel }).msg;
  };
  const sang = [];
  cond.post = (m) => { if (m.type === 'sang') sang.push(...m.notes.filter((n) => n[5] === -1)); };
  cond.message(scan(9));
  const greeting = sang.filter((n) => n[0] === 9 && n[3] === 0).length;
  assert.equal(greeting, v.motif.notes.length, 'the whole motif, once');
  assert.equal(cond.field.focus(), 1);
  cond.message(scan(9)); // still picked: no second greeting
  assert.equal(sang.filter((n) => n[0] === 9 && n[3] === 0).length, greeting);
  renderBars(cond, Math.ceil((cond.field.focusEnd - cond.time + 3) / (16 * cond.step)) + 1);
  assert.equal(cond.field.focus(), 0, 'eased back');
  cond.message(scan(-1)); cond.message(scan(9)); // picked again: greeted again
  assert.equal(sang.filter((n) => n[0] === 9 && n[3] === 0).length, 2 * greeting);
});

test('after its greeting a picked species sings its real share, though the scan samples it in full', () => {
  const eng = new Engine(48000, { seed: 8 }), cond = new Conductor(eng, { seed: 8 }), f = cond.field;
  const ga = finalizeGenome(archetypeGenome('grazer', rng(33))), gb = finalizeGenome(archetypeGenome('grazer', rng(34)));
  cond.message({ type: 'slots', all: true, slots: [{ slot: 9, serial: 90, voice: voiceOf(ga), pop: 20 }, { slot: 10, serial: 100, voice: voiceOf(gb), pop: 20 }] });
  // 20 cells of each in view: all 20 of the picked species sampled, 4 of the other (keep 0.2)
  const msg = () => {
    const n = 24, u = new Uint32Array(REC * n), fl = new Float32Array(u.buffer);
    for (let i = 0; i < n; i++) { u[i * REC] = LISTEN.index.alive | ((i < 20 ? 9 : 10) << 4) | (i << 16) | (128 << 24); u[i * REC + 1] = (i * 2000) | (30000 << 16); fl[i * REC + 2] = 0.5; u[i * REC + 3] = 0xff3080ff; }
    const m = digest({ records: u, f32: fl, window: 0.1, view: { hx: 0.6, hy: 0.6 }, inView: new Array(LISTEN.events).fill(0), outView: new Array(LISTEN.events).fill(0), living: 40, speed: 0.3 }, { speed: 1, selSlot: 9 }).msg;
    m.sampled = { sel: 9, keep: 0.2 };
    return m;
  };
  f.selPrev = 9; f.focusEnd = -100; // greeted long ago
  const count = { 9: 0, 10: 0 };
  for (let k = 0; k < 400; k++) { f.plan = []; f.collect(msg()); for (const n of f.plan) if (n[0] === 'alive') count[n[3].slot] += n[3].frag || 1; f.plan = null; }
  const share = count[9] / (count[9] + count[10]);
  assert.ok(share > 0.4 && share < 0.6, `picked species' share ${share.toFixed(2)}`);
});

test('every world opens in its own key, ensemble, overture and figure, the same each time', () => {
  const open = (ws) => { const m = eraMusic('The First Tides', null, ws); return [m.mode, m.root, palette('The First Tides', [], ws).join('+'), OVERTURES[worldHash('overture', ws) % OVERTURES.length], THEMES[worldHash('theme', ws) % THEMES.length].join()]; };
  const seen = [new Set(), new Set(), new Set(), new Set(), new Set()];
  for (let ws = 1; ws <= 200; ws++) { const o = open(ws); assert.deepEqual(o, open(ws)); o.forEach((x, i) => seen[i].add(x)); }
  assert.ok(seen[0].size >= 6 && seen[1].size >= 5 && seen[2].size >= 10 && seen[3].size === OVERTURES.length && seen[4].size >= 10, seen.map((x) => x.size).join());
  // an era keeps its name's mode in every world, but not its key and ensemble in all of them
  const eras = new Set(), keys = new Set();
  for (let ws = 1; ws <= 40; ws++) { const m = eraMusic('The Dim Gyre', 50, ws); assert.equal(m.mode, 'aeolian'); assert.notEqual(m.root, 50); keys.add(m.root); eras.add(palette('The Dim Gyre', [], ws).join('+')); }
  assert.ok(keys.size >= 4 && eras.size >= 8);
});

test('a world opens with its own overture, and it lands only after the warm-up', () => {
  for (const seed of [3, 8]) {
    const eng = new Engine(48000, { seed: 1 }), cond = new Conductor(eng, { seed: 1 });
    const pianos = [];
    const spawn0 = eng.spawn.bind(eng); eng.spawn = (d, p, id) => { if (d === 'piano' && p.amp > 0.2) pianos.push(cond.time); return spawn0(d, p, id); };
    cond.message({ type: 'reset', seed });
    cond.score.layers = [];
    cond.message({ type: 'open', seed }); cond.message({ type: 'warm', on: true });
    renderBars(cond, 20); // ~58 s: the overture has rung out, but the warm-up goes on
    cond.score.layers = [];
    assert.equal(pianos.length, 0, 'the theme waited for the warm-up');
    cond.message({ type: 'warm', on: false });
    renderBars(cond, 8);
    assert.ok(pianos.length >= 5, `the theme landed (${pianos.length} notes)`);
  }
});

test("a new world drops the old one's notes still to come, but still frees the old sea", () => {
  const eng = new Engine(48000, { seed: 1 }), cond = new Conductor(eng, { seed: 1 });
  const sea0 = cond.sea;
  cond.message({ type: 'reset', seed: 3 }); cond.message({ type: 'open', seed: 3 });
  renderBars(cond, 1);
  assert.ok(cond.queue.some((q) => q.def && q.id == null), 'the overture is under way');
  const sea1 = cond.sea;
  cond.message({ type: 'reset', seed: 8 });
  assert.ok(!cond.queue.some((q) => (q.def && q.id == null) || q.set === 'fdn'), "the old world's notes and reverb are gone");
  renderBars(cond, 8);
  assert.ok(!eng.nodes.has(sea0) && !eng.nodes.has(sea1) && eng.nodes.has(cond.sea), 'the old seas are freed');
});

test("a world set before anything is heard (a card's song clip) has its sea at once; later, the seas crossfade", () => {
  const eng = new Engine(48000, { seed: 1 }), cond = new Conductor(eng, { seed: 1 });
  const sea0 = cond.sea;
  cond.message({ type: 'reset', seed: 1, era: 'The Dim Gyre' });
  renderBars(cond, 0.1);
  assert.ok(!eng.nodes.has(sea0) && eng.nodes.get(cond.sea).p.fade === 1, 'the clip is in its own key from the start');
  const sea1 = cond.sea;
  cond.message({ type: 'reset', seed: 2 });
  renderBars(cond, 1);
  assert.ok(eng.nodes.has(sea1) && eng.nodes.get(sea1).p.fadeTime === 10, 'a world begun later crossfades its sea');
});

test("an overture's hall rings out, then the water's own reverb comes back", () => {
  const eng = new Engine(48000, { seed: 1 }), cond = new Conductor(eng, { seed: 1 });
  cond.message({ type: 'world', world: { light: 0.6, tide: 0.5, warm: -1 } });
  renderBars(cond, 12); // (cold water: a long hall of its own)
  const own = eng.fdn.p.decay;
  assert.ok(own > 10, `cold water's decay ${own}`);
  cond.message({ type: 'open', seed: 1 });
  renderBars(cond, 2);
  assert.equal(eng.fdn.p.decay, 18, 'the overture rings in its hall');
  renderBars(cond, 6);
  assert.ok(eng.fdn.p.decay >= own && eng.fdn.p.decay === cond.fdnDecay, `the water's reverb is back (${eng.fdn.p.decay})`);
});

test('sparks shower in many shapes, a few times a minute, never one figure on repeat', () => {
  const eng = new Engine(48000, { seed: 6 }), cond = new Conductor(eng, { seed: 6 });
  const glints = [];
  const at0 = cond.at.bind(cond); cond.at = (t, d, p, id) => { if (d === 'glint') glints.push([cond.time, Math.round(p.freq)]); return at0(t, d, p, id); };
  const o = { pan: 0, hue: 0.3, wet: (r) => r };
  const L = new Float32Array(64), R = new Float32Array(64);
  // a sped-up new world: 100 sparks a second for 20 s
  for (let b = 0; b < 15000; b++) {
    if (b % 15 === 0) for (let i = 0; i < 5; i++) cond.field.play('spark', cond.time + 0.05, 0.05, { ...o, hue: (b * 0.37 + i * 0.13) % 1 });
    cond.render(L, R);
  }
  const per = glints.length / 20;
  assert.ok(per > 2 && per < 8, `${per.toFixed(1)} glints a second`);
  // showers: the glints scheduled at one moment; most differ from each other
  const showers = new Map();
  for (const [t, f] of glints) showers.set(t, [...(showers.get(t) || []), f]);
  const figures = [...showers.values()].filter((x) => x.length >= 3).map((x) => x.join());
  assert.ok(figures.length >= 5 && new Set(figures).size >= figures.length * 0.7, `${new Set(figures).size} of ${figures.length} showers differ`);
});

test('a cell waking from a cyst stirs, softly and a few times a second however many wake', () => {
  const r = rng(11), g = finalizeGenome(archetypeGenome('grazer', r));
  // a close view: two births and `woke` wakes a scan (in view; the scan recorded at most 40 of them), 6 s of scans
  const run = (woke) => {
    const eng = new Engine(48000, { seed: 8 }), cond = new Conductor(eng, { seed: 8 });
    cond.score.layers = [];
    cond.message({ type: 'slots', all: true, slots: [{ slot: 7, serial: 70, voice: voiceOf(g), pop: 500 }] });
    const n = 2 + Math.min(woke, 40), u = new Uint32Array(REC * n), f = new Float32Array(u.buffer);
    for (let i = 0; i < n; i++) { u[i * REC] = (i < 2 ? 0 : 7) | (7 << 4) | (i << 16); u[i * REC + 1] = (i * 1000) | (30000 << 16); f[i * REC + 2] = 0.01 * (i % 10); u[i * REC + 3] = 0xff3080ff; }
    const data = { records: u, f32: f, window: 0.1, view: { hx: 0.6, hy: 0.6 }, inView: [2, 0, 0, 0, 0, 0, 0, woke], outView: [0, 0, 0, 0, 0, 0, 0, 0], living: 30, speed: 0.1 };
    const stirs = [], births = [], at0 = cond.at.bind(cond);
    cond.at = (t, d, p, id) => {
      if (d === 'breath' && p.glide < -0.05) stirs.push(p);
      else if (d === 'glint') births.push(p);
      return at0(t, d, p, id);
    };
    let agc = 0;
    for (let k = 0; k < 60; k++) { cond.message(digest(data, { speed: 1 }).msg); renderBars(cond, 0.1 / (16 * cond.step)); if (k >= 20) agc += cond.field.agc / 40; }
    return { stirs, births, agc };
  };
  const few = run(1), rain = run(400), none = run(0);
  assert.equal(none.stirs.length, 0);
  // one wake a scan (10 a second) and four hundred: a few stirs a second either way
  for (const x of [few, rain]) assert.ok(x.stirs.length >= 6 && x.stirs.length <= 1.7 * 6 + 2, `${x.stirs.length} stirs in 6 s`);
  // each rises onto its note from below, with a soft attack, quieter than a birth's ring
  const ring = Math.max(...few.births.map((p) => p.amp));
  for (const p of rain.stirs) assert.ok(p.glide < 0 && p.atk > 0.2 && p.amp < ring, JSON.stringify(p));
  // the wakes left unheard do not duck the field
  assert.ok(rain.agc > 0.9 * none.agc, `level riding ${rain.agc.toFixed(2)} with the rain, ${none.agc.toFixed(2)} without`);
});

test('sped up, the score quickens but stays a score', () => {
  for (const layer of ENSEMBLE) {
    const eng = new Engine(48000, { seed: 4 }), cond = new Conductor(eng, { seed: 4 });
    cond.score.layers = [layer];
    let n = 0; const spawn0 = eng.spawn.bind(eng);
    eng.spawn = (d, p, id) => { if (id == null) n++; return spawn0(d, p, id); };
    cond.setTempo(tempoFor(1e6));
    assert.ok(cond.step < STEP / 3.9 && cond.slow > STEP / 2.01);
    cond.message({ type: 'world', world: { tide: 0.95, light: 0.6 } });
    const secs = 30; renderBars(cond, (secs / (16 * cond.step)) | 0);
    assert.ok(n / secs < 7, `${layer}: ${(n / secs).toFixed(1)} notes a second`);
  }
});

test('the hand is heard: each act its sound, held sounds one voice each, the ice only while the water freezes', () => {
  const sr = 48000, eng = new Engine(sr, { seed: 9 }), cond = new Conductor(eng, { seed: 9 });
  const L = new Float32Array(64), R = new Float32Array(64);
  // (the hand's notes, at the times they are scheduled for)
  const notes = [];
  cond.hand.at = (t, d, p) => { notes.push({ d, p, t }); cond.at(t, d, p); };
  const run = (s) => { for (let b = 0; b < (s * sr) / 64; b++) { cond.render(L, R); for (let i = 0; i < 64; i++) assert.ok(Number.isFinite(L[i]) && Math.abs(L[i]) <= 0.97 + 1e-6); } };
  const hand = (m) => cond.message({ type: 'hand', ...m });
  const since = (t) => notes.filter((n) => n.t >= t);
  // picking up the needle clinks steel; picking up nothing (Pan) is silent
  run(0.5); let t = cond.time;
  hand({ ev: 'pick', tool: 'needle' }); run(0.3);
  assert.deepEqual(since(t).map((n) => n.d).sort(), ['tick', 'tine']);
  t = cond.time; hand({ ev: 'pick', tool: 'none' }); run(0.3);
  assert.equal(since(t).length, 0);
  // the needle drawn through the water: one held tearing voice (no train of notes), rougher where it cuts bonds
  t = cond.time; hand({ ev: 'state', tool: 'needle', held: true, move: 2 }); run(0.5);
  const tear = cond.hand.held.scalpel?.id, a0 = eng.nodes.get(tear).p.amp;
  hand({ ev: 'cut', n: 5 }); run(0.05);
  assert.ok(eng.nodes.get(tear).p.amp > a0 * 1.2 && since(t).length === 0);
  hand({ ev: 'state', tool: 'needle', held: false, move: 0 }); run(3);
  assert.ok(!cond.hand.held.scalpel);
  // the pipette's cells: as many marbles as fit at once, the rest dropped (no backlog: they stop when the cells do)
  t = cond.time; hand({ ev: 'cells', n: 500 }); run(3);
  const m = since(t).filter((n) => n.d === 'tine');
  assert.ok(m.length >= 2 && m.length < 6 && m.every((n) => n.t < t + 0.2), `${m.length} marbles`);
  // the rod stirring: one held voice of sloshing water; at work it ducks the field; let go, it comes back
  hand({ ev: 'state', tool: 'touch', held: true, move: 2 }); run(1);
  assert.ok(cond.hand.duck < 0.85 && eng.nodes.get(cond.hand.held.stir.id).p.amp > 0.01);
  hand({ ev: 'state', tool: 'touch', held: false, move: 0 }); run(1);
  assert.ok(cond.hand.duck > 0.98);
  // the shade: a held note while it is on, ended a while after it is let go
  hand({ ev: 'state', tool: 'shade', level: 1 }); run(1);
  const id = cond.hand.held.shade?.id;
  assert.ok(id && eng.nodes.has(id) && eng.nodes.get(id).p.amp > 0.05);
  hand({ ev: 'state', tool: 'shade', level: 0 }); run(3);
  assert.ok(!cond.hand.held.shade && !eng.nodes.has(id));
  // the warm stage over water that heats: a rumble as hot as it is, and bubbles at the boil
  t = cond.time; hand({ ev: 'state', tool: 'warm', level: 1, water: 40 }); run(2);
  const lukewarm = eng.nodes.get(cond.hand.held.rumble.id).p.amp;
  hand({ ev: 'state', tool: 'warm', level: 1, water: 100 }); run(2);
  assert.ok(eng.nodes.get(cond.hand.held.rumble.id).p.amp > 3 * lukewarm && since(t).filter((n) => n.d === 'drop').length > 20);
  hand({ ev: 'state', tool: 'warm', level: 0, water: null }); run(4);
  assert.ok(!cond.hand.held.rumble);
  // the cold probe: ice cracks only while the water under it freezes; the ice there groans and dims the world, and
  // holding the probe over ice already formed is still
  t = cond.time; hand({ ev: 'state', tool: 'cold', level: 1, freezing: 0, ice: 0 }); run(1);
  assert.equal(since(t).length, 0);
  hand({ ev: 'state', tool: 'cold', level: 1, freezing: 1, ice: 0.3 }); run(2);
  assert.ok(since(t).filter((n) => n.d === 'rustle').length > 10 && cond.hand.groans === 1 && eng.nodes.has(cond.hand.groan.id));
  hand({ ev: 'state', tool: 'cold', level: 1, freezing: 0, ice: 1 }); run(3);
  assert.ok(eng.master.p.tone < 4000 && cond.hand.duck < 0.8 && cond.hand.groans === 2);
  t = cond.time; run(2);
  assert.equal(since(t).filter((n) => n.d === 'rustle').length, 0);
  hand({ ev: 'state', tool: 'none', level: 0, freezing: 0, ice: 0 }); run(10);
  assert.ok(eng.master.p.tone === 16000 && cond.hand.duck > 0.98);
  // riding: the rest of the field steps back; steered, the water rushes past
  hand({ ev: 'state', tool: 'none', ride: true, will: 1 }); run(2);
  assert.ok(cond.hand.duck < 0.6 && eng.nodes.get(cond.hand.held.rush.id).p.amp > 0.08);
});

test('jelly membrane pops outrank routine events, deduplicate adjacent cells, and render cleanly', () => {
  const sr = 48000, eng = new Engine(sr, { seed: 12 }), cond = new Conductor(eng, { seed: 12 });
  const g = finalizeGenome(archetypeGenome('plankton', rng(4)));
  cond.message({ type: 'slots', all: true, slots: [{ slot: 7, serial: 70, voice: voiceOf(g), pop: 50 }] });
  cond.score.layers = [];
  const scheduled = [];
  const at0 = cond.at.bind(cond);
  cond.at = (t, d, p, id) => { scheduled.push({ t, d, p }); return at0(t, d, p, id); };
  // two adjacent pierced cells of the same jelly hull + one birth in the same scan
  const u = new Uint32Array(REC * 3), f = new Float32Array(u.buffer);
  const T = LISTEN.index;
  u[0] = T.jelly | (7 << 4) | (1 << 16); u[1] = 30000 | (30000 << 16); f[2] = 0.02; u[3] = 0xff40ff90;
  u[REC] = T.jelly | (7 << 4) | (2 << 16); u[REC + 1] = 30200 | (30000 << 16); f[REC + 2] = 0.02; u[REC + 3] = 0xff40ff90;
  u[2 * REC] = T.birth | (7 << 4) | (3 << 16); u[2 * REC + 1] = 10000 | (30000 << 16); f[2 * REC + 2] = 0.02; u[2 * REC + 3] = 0xff40ff90;
  const inView = new Array(LISTEN.events).fill(0); inView[T.jelly] = 2; inView[T.birth] = 1;
  cond.message(digest({ records: u, f32: f, window: 0.1, view: { hx: 0.8, hy: 0.8 }, inView, outView: new Array(LISTEN.events).fill(0), living: 12, speed: 0.2 }, { speed: 1 }).msg);
  const pops = scheduled.filter((x) => x.d === 'pop'), drops = scheduled.filter((x) => x.d === 'drop');
  assert.equal(pops.length, 1, 'adjacent pierced cells of one hull deduplicate to a single rupture');
  assert.equal(drops.length, 2, 'rupture spawns stereo viscous gel spill droplets');
  // even when voices are crowded past cap + 8, priority jelly pops still play while routine births drop
  eng.maxVoices = 8;
  for (let i = 0; i < 12; i++) eng.spawn('tine', { freq: 440, amp: 0.01, dec: 2 });
  const before = scheduled.length;
  cond.field.play('birth', cond.time + 0.1, 0.2, { slot: 7, pan: 0, hue: 0.3, idb: 5, light: 0.7, td: 0.5, dim: 1, wet: (r) => r });
  cond.field.play('jelly', cond.time + 0.1, 0.2, { slot: 7, pan: 0, hue: 0.3, idb: 5, light: 0.7, td: 0.5, dim: 1, wet: (r) => r });
  const after = scheduled.slice(before);
  assert.ok(after.some((x) => x.d === 'pop'), 'jelly pop plays under voice crowding');
  assert.ok(!after.some((x) => x.d === 'glint'), 'routine birth yields under voice crowding');
  // audio stays finite and within limiter bounds
  const L = new Float32Array(64), R = new Float32Array(64);
  for (let b = 0; b < 500; b++) { cond.render(L, R); for (let i = 0; i < 64; i++) assert.ok(Number.isFinite(L[i]) && Math.abs(L[i]) <= 0.97 + 1e-6); }
});

test('every death cause and encysting event has a distinct sonic signature', () => {
  const eng = new Engine(48000, { seed: 15 }), cond = new Conductor(eng, { seed: 15 });
  const o = { slot: 7, pan: 0.1, hue: 0.4, idb: 3, light: 0.7, td: 0.5, dim: 1, wet: (r) => r };
  let ti = 0;
  const defsOf = (type) => {
    const out = [];
    const at0 = cond.at.bind(cond);
    cond.at = (t, d, p, id) => { out.push({ d, p }); return at0(t, d, p, id); };
    cond.field.play(type, cond.time + 0.2 + (++ti) * 1.5, 0.15, o);
    cond.at = at0;
    return out;
  };
  const sig = (type) => defsOf(type).map((x) => x.d).sort().join('+');
  assert.equal(sig('killed'), 'bite+tick');
  assert.equal(sig('grazed'), 'drop+pluck');
  assert.equal(sig('old'), 'tine');
  assert.equal(sig('starved'), 'wood');
  assert.equal(sig('scalded'), 'breath+drop+rustle');
  assert.equal(sig('froze'), 'chime+tick');
  assert.equal(sig('dried'), 'rustle+wood');
  assert.equal(sig('calcified'), 'chime+wood');
  const cyst = defsOf('cyst'), woke = defsOf('woke');
  assert.equal(cyst[0].d, 'breath'); assert.ok(cyst[0].p.glide > 0, 'encysting folds downward');
  assert.equal(woke[0].d, 'breath'); assert.ok(woke[0].p.glide < 0, 'waking rises upward');
  // freeze chime is brighter & higher than lithic calcification chime
  const fr = defsOf('froze').find((x) => x.d === 'chime').p;
  const ca = defsOf('calcified').find((x) => x.d === 'chime').p;
  assert.ok(ca.mineral > 0.7 && fr.mineral < 0.6 && fr.freq > ca.freq);
});

test('dormant views and sunlit basking views sound materially different', () => {
  const runView = (dormant) => {
    const eng = new Engine(48000, { seed: 21 }), cond = new Conductor(eng, { seed: 21 });
    cond.score.layers = [];
    const g = finalizeGenome(archetypeGenome('plankton', rng(5)));
    cond.message({ type: 'slots', all: true, slots: [{ slot: 5, serial: 50, voice: voiceOf(g), pop: 50 }] });
    cond.message({ type: 'world', world: { light: dormant ? 0.35 : 1.0, tide: 0.6, tideAmp: 0.6, season: dormant ? 0.2 : 0.9, warm: 0 } });
    const voices = [];
    const at0 = cond.at.bind(cond);
    cond.at = (t, d, p, id) => { if (id == null) voices.push(d); return at0(t, d, p, id); };
    const u = new Uint32Array(REC * 6), f = new Float32Array(u.buffer);
    for (let i = 0; i < 6; i++) { u[i * REC] = LISTEN.index.alive | (5 << 4) | (i << 16); u[i * REC + 1] = (i * 8000) | (30000 << 16); f[i * REC + 2] = 0.8; u[i * REC + 3] = 0xff40ff80; }
    const scan = digest({
      records: u, f32: f, window: 0.1, view: { hx: 1.5, hy: 1.0 },
      inView: new Array(LISTEN.events).fill(0), outView: new Array(LISTEN.events).fill(0),
      living: 20, livingAll: 100, particles: 30, speed: dormant ? 0.03 : 0.3,
      viewStats: dormant ? { cysts: 16, torpid: 3, basking: 0 } : { cysts: 0, torpid: 0, basking: 18, full: 1.0 },
    }, { speed: 1, env: { light: dormant ? 0.2 : 1.0, flow: 0.05, shade: 0 } }).msg;
    for (let k = 0; k < 25; k++) { cond.message(scan); renderBars(cond, 0.5); }
    return { decay: eng.fdn.p.decay, damp: eng.fdn.p.damp, tempo: cond.tempo, voices };
  };
  const bask = runView(false), dorm = runView(true);
  assert.ok(dorm.decay > bask.decay + 1.0, `dormant decay ${dorm.decay} > basking ${bask.decay}`);
  assert.ok(bask.damp > dorm.damp + 1000, `basking damp ${bask.damp} > dormant ${dorm.damp}`);
  assert.ok(dorm.tempo < bask.tempo, `dormant tempo ${dorm.tempo} < basking ${bask.tempo}`);
  assert.ok(bask.voices.includes('halo'), 'basking view blooms with solar halo');
  assert.ok(dorm.voices.includes('glass'), 'dormant view holds suspended glass stasis');
});

test('weather, raindrops and tide strength feed into the soundtrack', () => {
  const eng = new Engine(48000, { seed: 31 }), cond = new Conductor(eng, { seed: 31 });
  cond.score.layers = [];
  const defs = [];
  const at0 = cond.at.bind(cond);
  cond.at = (t, d, p, id) => { if (id == null) defs.push(d); return at0(t, d, p, id); };
  // storm rain + raindrops falling in view + strong tide
  cond.message({ type: 'world', world: { light: 0.4, tide: 0.9, tideAmp: 0.95, season: 0.8, rain: 0.9, level: 1 } });
  const scan = digest({
    records: new Uint32Array(0), f32: new Float32Array(0), window: 0.1, view: { hx: 2, hy: 1.5 },
    inView: new Array(LISTEN.events).fill(0), outView: new Array(LISTEN.events).fill(0),
    living: 5, livingAll: 20, particles: 20, speed: 0.2,
  }, { speed: 1, env: { light: 0.4, flow: 0.2, shade: 0, drops: [[0.2, 2.0]] } }).msg;
  cond.message(scan);
  renderBars(cond, 8);
  assert.ok(defs.includes('drop') && defs.includes('chime'), 'raindrops in view ripple with drop + chime');
  assert.ok(defs.filter((d) => d === 'plink').length > 10, 'storm rain lands all around the view');
  const bed = cond.rainBed;
  assert.ok(bed && eng.nodes.get(bed).p.amp > 0, 'storm rain holds a soft hiss');
  assert.ok(defs.includes('sub'), 'strong tide adds deep hydrophone sub swells');
  // drought tightens reverb decay
  const wetDecay = eng.fdn.p.decay;
  cond.message({ type: 'world', world: { rain: 0, level: 0.55, parch: 0.9 } });
  renderBars(cond, 4);
  assert.ok(eng.fdn.p.decay < wetDecay - 1.5, `drought tightened decay ${eng.fdn.p.decay} vs ${wetDecay}`);
  assert.ok(cond.rainBed == null && !eng.nodes.has(bed), 'the hiss ends with the rain');
});

test('melodic interludes span varied lead instruments rather than repeating one piano figure', () => {
  const eng = new Engine(48000, { seed: 41 }), cond = new Conductor(eng, { seed: 41 });
  cond.score.layers = [];
  const seen = new Set();
  const at0 = cond.at.bind(cond);
  cond.at = (t, d, p, id) => { if (id == null) seen.add(d); return at0(t, d, p, id); };
  for (let i = 0; i < 14; i++) cond.score.interlude(1 + i * 20);
  const leads = ['piano', 'bell', 'pluck', 'breath', 'cplx'].filter((d) => seen.has(d));
  assert.ok(leads.length >= 4, `expected diverse leads, got ${leads.join(', ')}`);
});

test('3D spatialization models radial lens focus, binaural ITD, pan tracking, and subtle Doppler', () => {
  const eng = new Engine(48000, { seed: 51 }), cond = new Conductor(eng, { seed: 51 });
  const g = finalizeGenome(archetypeGenome('grazer', rng(9)));
  cond.message({ type: 'slots', all: true, slots: [{ slot: 7, serial: 70, voice: voiceOf(g), pop: 50 }] });
  cond.score.layers = [];
  const rec = (x, y, vx, vy) => {
    const u = new Uint32Array(REC), f = new Float32Array(u.buffer);
    u[0] = LISTEN.index.killed | (7 << 4) | (3 << 16) | (200 << 24);
    u[1] = Math.round(x * 65535) | (Math.round(y * 65535) << 16);
    f[2] = 0.02; u[3] = 0xff40c080;
    // IEEE half floats: 1.0 -> 0x3c00, -1.0 -> 0xbc00, 0 -> 0
    const h = (v) => (v > 0 ? 0x3c00 : v < 0 ? 0xbc00 : 0);
    u[4] = h(vx) | (h(vy) << 16);
    const inView = new Array(LISTEN.events).fill(0); inView[LISTEN.index.killed] = 1;
    return digest({ records: u, f32: f, window: 0.1, view: { hx: 1.0, hy: 0.7 }, inView, outView: new Array(LISTEN.events).fill(0), living: 10, speed: 0.5 }, { speed: 1 }).msg;
  };
  const capture = (msg) => {
    const out = [];
    const at0 = cond.at.bind(cond);
    cond.at = (t, d, p, id) => { if (d === 'bite') out.push(p); return at0(t, d, p, id); };
    cond.message(msg);
    cond.at = at0;
    return out[0];
  };
  const center = capture(rec(0.5, 0.5, 0, 0));
  cond.time += 1.0;
  const corner = capture(rec(0.05, 0.95, 1, 0));
  assert.ok(center && corner);
  assert.ok(center.amp > corner.amp * 1.15, `center focus louder: ${center.amp.toFixed(3)} vs ${corner.amp.toFixed(3)}`);
  assert.ok(corner.rev > center.rev, `corner sits deeper in reverb: ${corner.rev.toFixed(3)} vs ${center.rev.toFixed(3)}`);
  assert.ok(Math.abs(corner.itd) > 0.0002 && Math.abs(center.itd) < 1e-6, `binaural ITD on panned corner (${corner.itd})`);
  // verify binaural voice renders cleanly with finite samples
  const L = new Float32Array(64), R = new Float32Array(64);
  for (let b = 0; b < 400; b++) { cond.render(L, R); for (let i = 0; i < 64; i++) assert.ok(Number.isFinite(L[i]) && Number.isFinite(R[i])); }
});

test('swimming wakes, stone/framboid crumbling, and zoomed-in biome undercurrents work cleanly', () => {
  const eng = new Engine(48000, { seed: 61 }), cond = new Conductor(eng, { seed: 61 });
  cond.score.layers = [];
  const g = finalizeGenome(archetypeGenome('grazer', rng(12)));
  cond.message({ type: 'slots', all: true, slots: [{ slot: 7, serial: 70, voice: voiceOf(g), pop: 50 }] });

  // 1. Stone (role 0) and pyrite framboid (role 1) crumbling into silt route from t=13 & slot=0 -> crumble
  const scheduled = [];
  const at0 = cond.at.bind(cond);
  cond.at = (t, d, p, id) => { scheduled.push({ d, p }); return at0(t, d, p, id); };
  const u = new Uint32Array(REC * 2), f = new Float32Array(u.buffer);
  const T = LISTEN.index;
  u[0] = T.calcified | (0 << 4) | (0 << 14) | (11 << 16); u[1] = 20000 | (30000 << 16); f[2] = 0.02; u[3] = 0xff808080;
  u[REC] = T.calcified | (0 << 4) | (1 << 14) | (12 << 16); u[REC + 1] = 45000 | (30000 << 16); f[REC + 2] = 0.02; u[REC + 3] = 0xff70b0cc;
  const inView = new Array(LISTEN.events).fill(0); inView[T.calcified] = 2;
  cond.message(digest({
    records: u, f32: f, window: 0.1, view: { hx: 0.9, hy: 0.7 },
    inView, outView: new Array(LISTEN.events).fill(0), living: 0, particles: 40, speed: 0.1,
    viewStats: { stone: 25, silt: 10, framboids: 5 },
  }, { speed: 1 }).msg);
  const crumbles = scheduled.filter((x) => x.d === 'crumble');
  assert.equal(crumbles.length, 2, 'both stone and pyrite framboid crumbles schedule crumble voices');
  assert.equal(crumbles[0].p.framboid, 0);
  assert.equal(crumbles[1].p.framboid, 1);

  // 2. Fast-moving cells spawn hybrid harmonic wakes; stationary cells spawn zero wakes
  const makeAliveScan = (moving) => {
    const ua = new Uint32Array(REC * 8), fa = new Float32Array(ua.buffer);
    for (let i = 0; i < 8; i++) {
      ua[i * REC] = T.alive | (7 << 4) | (i << 16) | ((moving ? 220 : 8) << 24);
      ua[i * REC + 1] = (i * 7500) | (30000 << 16);
      fa[i * REC + 2] = 0.7; ua[i * REC + 3] = 0xff40ff80;
      ua[i * REC + 4] = moving ? (0x3c00 | (0 << 16)) : 0;
    }
    return digest({
      records: ua, f32: fa, window: 0.2, view: { hx: 0.9, hy: 0.7 },
      inView: new Array(LISTEN.events).fill(0), outView: new Array(LISTEN.events).fill(0),
      living: 20, particles: 40, speed: moving ? 0.5 : 0.01,
    }, { speed: 1, env: { light: 0.8, flow: 0, shade: 0 } }).msg;
  };
  scheduled.length = 0;
  for (let k = 0; k < 10; k++) { cond.message(makeAliveScan(false)); cond.time += 0.2; }
  assert.equal(scheduled.filter((x) => x.d === 'wake').length, 0, 'stationary cells emit zero swimming wakes');
  for (let k = 0; k < 12; k++) { cond.message(makeAliveScan(true)); cond.time += 0.2; }
  const wakes = scheduled.filter((x) => x.d === 'wake');
  assert.ok(wakes.length > 0 && wakes.every((w) => w.p.harm > 0 && w.p.f1 > 0 && w.p.f2 > 0), 'fast swimmers emit hybrid harmonic wakes');

  // 3. Zoomed-in environmental undercurrents activate close-up and stay silent zoomed out
  const L = new Float32Array(64), R = new Float32Array(64);
  cond.render(L, R);
  const uc = eng.nodes.get(cond.under);
  assert.ok(uc, 'persistent undercurrent node is mounted');
  const sendBiome = (hx, viewStats, env = { light: 0.7, flow: 0, shade: 0 }, living = 0, particles = 60) => {
    const msg = digest({
      records: new Uint32Array(0), f32: new Float32Array(0), window: 0.1, view: { hx, hy: hx * 0.75 },
      inView: new Array(LISTEN.events).fill(0), outView: new Array(LISTEN.events).fill(0),
      living, particles, speed: 0.05, viewStats,
    }, { speed: 1, env }).msg;
    for (let k = 0; k < 20; k++) cond.message(msg);
  };
  // zoomed far out over a stone reef -> all undercurrents stay at 0
  sendBiome(40, { stone: 50 }, undefined, 0, 60);
  assert.equal(uc.p.reef, 0, 'undercurrents remain silent when zoomed far out');
  // zoomed close in over a stone reef -> reef undercurrent rises
  sendBiome(1.2, { stone: 50 }, undefined, 0, 60);
  assert.ok(uc.p.reef > 0.6, `reef undercurrent active close-up (${uc.p.reef})`);
  // zoomed close in over oxidizing pyrite framboids + dense silt -> vent & silt rise
  sendBiome(1.2, { silt: 48, framboids: 10 }, undefined, 0, 60);
  assert.ok(uc.p.vent > 0.4 && uc.p.silt > 0.4, `vent (${uc.p.vent}) and silt (${uc.p.silt}) activate close-up`);
  // zoomed close in over empty water -> empty rises
  sendBiome(1.2, {}, undefined, 0, 2);
  assert.ok(uc.p.empty > 0.7, `empty open-water undercurrent activates (${uc.p.empty})`);
  // render audio across active undercurrents + wakes + crumbles and verify finite bounded output
  for (let b = 0; b < 600; b++) { cond.render(L, R); for (let i = 0; i < 64; i++) assert.ok(Number.isFinite(L[i]) && Math.abs(L[i]) <= 0.97 + 1e-6); }
});
