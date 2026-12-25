// A still view left on the screen undrawn (src/still.js): it rests only when everything a frame is made from is as it was,
// and draws on the first frame after anything else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStill, createCompare, createDiff } from '../src/still.js';

const T = 1000 / 60;
// a view of { opts, eng } looped at 60 fps: run(frames) → how many were drawn
function view({ ms = 200, frames = 10, on = true, fix = 0, beat = Infinity, skip = { tick: 1 } } = {}) {
  const v = { still: createStill({ ms, frames, on, fix, beat }), opts: { cam: { x: 1, y: 2 } }, eng: { tick: 0, settings: { bloom: 1 }, look: new Float32Array(4) }, now: 1000, asks: '', must: false, times: [] };
  v.run = (n = 1) => {
    let drawn = 0;
    for (let i = 0; i < n; i++) {
      v.now += T;
      if (v.still.rests(v.now, v.asks, () => [[v.opts], [v.eng, skip]], v.must)) continue;
      drawn++; v.eng.tick++; v.times.push(v.still.time(v.now));
    }
    return drawn;
  };
  return v;
}

test('a view with nothing changed rests once it has settled, and not before', () => {
  const v = view();
  const first = v.run(100);
  assert.ok(first >= 12 && first <= 14, `drawn ${first} frames to settle for 200 ms`);
  assert.equal(v.still.resting, true);
  assert.equal(v.run(600), 0);
  // (as many frames as it settles by, however slowly they come)
  const slow = view({ ms: 10, frames: 10 });
  assert.equal(slow.run(100), 10);
});

test('any change is drawn on the first frame after it, and until it has settled again', () => {
  const changes = {
    'an option': (v) => { v.opts.cam.x = 5; }, 'an option added': (v) => { v.opts.loupe = { x: 1 }; }, 'a setting': (v) => { v.eng.settings.bloom = 0; },
    'a word of an array': (v) => { v.eng.look[3] = 1; }, 'a field nobody named': (v) => { v.eng.novel = 1; }, 'a field gone': (v) => { delete v.eng.look; },
    'something written to the GPU': (v) => v.still.wake(), 'something asked': (v) => { v.asks = 'pick'; }, 'a frame timed': (v) => { v.must = true; },
    'NaN': (v) => { v.eng.settings.bloom = NaN; }, 'a value that is replaced': (v) => { v.eng.pipe = () => {}; },
  };
  for (const [name, change] of Object.entries(changes)) {
    const v = view();
    v.run(100); change(v);
    assert.equal(v.run(1), 1, name);
    v.asks = ''; v.must = false;
    const more = v.run(100);
    if (name !== 'a frame timed') assert.ok(more >= 9, `${name}: drawn on for ${more} frames`);
    assert.equal(v.run(10), 0, `${name}: then at rest`);
  }
});

test('what a frame moves on by itself is no change, and neither is the same value set again', () => {
  const v = view();
  v.run(100);
  v.eng.tick = 99; v.eng.settings = { bloom: 1 }; v.opts = { cam: { x: 1, y: 2 } };
  assert.equal(v.run(10), 0);
});

test('at rest a frame is drawn every beat, the picture\'s own, and it goes on resting', () => {
  const v = view({ fix: 5, beat: 1000 });
  const first = v.run(60);
  assert.ok(first >= 17 && first <= 19, `drawn ${first} frames to settle and stand`);
  const stood = v.times.at(-1);
  assert.ok(v.times.slice(-5).every((t) => Math.abs(t - stood) < 1e-9), 'the last of them at one moment');
  assert.ok(v.times.at(-7) < stood - 0.01, 'and those before as time went');
  v.times.length = 0;
  const beats = v.run(600);
  assert.ok(beats >= 9 && beats <= 10, `${beats} beats in 10 s`);
  assert.ok(v.times.every((t) => Math.abs(t - stood) < 1e-9), 'each the same moment');
  assert.equal(v.still.resting, true);
  v.still.wake(); v.times.length = 0;
  assert.equal(v.run(10), 10);
  assert.ok(Math.abs(v.times[0] - stood - T / 1000) < 1e-9, 'and time goes on from there');
});

test('what throws when it is looked at counts as a change, not as an error', () => {
  const v = view(), ab = new ArrayBuffer(8);
  v.eng.staging = ab;
  v.run(100);
  assert.equal(v.run(1), 0);
  structuredClone(ab, { transfer: [ab] }); // (handed to a worker)
  assert.equal(v.run(5), 5);
  v.eng.staging = null;
  v.run(100);
  assert.equal(v.run(1), 0);
});

test('switched off, every frame is drawn', () => {
  const v = view({ on: false });
  assert.equal(v.run(300), 300);
});

test('the picture\'s clock runs with the real one, stands while the view rests and goes on from there', () => {
  const v = view();
  v.run(1);
  assert.equal(v.times[0], v.now / 1000); // (never rested: the real time itself)
  v.run(600);
  const last = v.times.at(-1);
  v.still.wake(); v.run(3);
  const [a, b] = v.times.slice(-3);
  assert.ok(Math.abs(a - last - T / 1000) < 1e-9, `the first frame ${a - last} s after the last`);
  assert.ok(Math.abs(b - a - T / 1000) < 1e-9);
});

test('writes to the GPU wake the view, but not the frame\'s own nor an empty submit', () => {
  const calls = [], q = { submit: (l) => calls.push(l), writeBuffer: (...a) => { calls.push(a); return 7; }, writeTexture() {}, copyExternalImageToTexture() {} };
  const v = view();
  v.still.watch(q);
  v.run(100);
  q.submit([]);
  assert.equal(v.run(1), 0);
  v.still.begin(); q.writeBuffer(1, 2, 3); q.submit([1]); v.still.end();
  assert.equal(v.run(1), 0);
  assert.equal(q.writeBuffer(1, 2, 3), 7);
  assert.equal(v.run(1), 1);
  v.run(100); q.submit([1]);
  assert.equal(v.run(1), 1);
  assert.deepEqual(calls, [[], [1, 2, 3], [1], [1, 2, 3], [1]]);
});

test('what cannot be compared counts as a change', () => {
  const same = createCompare().same, loop = {}; loop.self = loop;
  same([[loop]]);
  assert.equal(same([[loop]]), false); // (a cycle: never the same)
  const c = createCompare(), big = Array.from({ length: 30000 }, () => 0);
  c.same([[big]]);
  assert.equal(c.same([[big]]), false);
});

test('maps, sets, nested fields left out, and a long array by its identity', () => {
  const c = createCompare(), o = { m: new Map([['a', { x: 1 }]]), s: new Set([1]), parts: [{ p: 1, desc: 1 }], long: new Float32Array(100000), fade: { t: 0, v: 1 } };
  const same = () => c.same([[o, { parts: { desc: 1 }, fade: { t: 1 } }]]);
  same(); assert.ok(same());
  o.m.get('a').x = 2; assert.ok(!same()); assert.ok(same());
  o.s.add(2); assert.ok(!same()); assert.ok(same());
  o.parts[0].desc = 2; o.fade.t = 5; assert.ok(same());
  o.parts[0].p = 2; assert.ok(!same()); assert.ok(same());
  o.long = new Float32Array(100000); assert.ok(!same());
});

test('a diff names the fields that changed', () => {
  const d = createDiff(), o = { a: 1, b: { c: 1 }, t: 0 };
  assert.deepEqual(d(o, { t: 1 }), ['a', 'b']);
  o.b.c = 2; o.t = 9;
  assert.deepEqual(d(o, { t: 1 }), ['b']);
  assert.deepEqual(d(o, { t: 1 }), []);
});
