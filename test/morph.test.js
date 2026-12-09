import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Morph } from '../src/morph.js';
import { area } from '../src/contour.js';

// a disc of radius r about (cx, cy) on an n × n field, values 1 inside falling to 0
const disc = (n, cx, cy, r) => Float32Array.from({ length: n * n }, (_, k) => Math.max(0, 1 - Math.hypot((k % n) - cx, Math.floor(k / n) - cy) / r));
const total = (loops) => Math.abs(loops.reduce((s, L) => s + area(L), 0));

test('the first look is shown as found', () => {
  const m = new Morph();
  m.target(disc(20, 10, 10, 6), 20, 20, 0, 0, 1, 0.5);
  const L = m.loops();
  assert.equal(L.length, 1);
  assert.ok(Math.abs(total(L) - Math.PI * 9) < 4, `area ${total(L)}`);
});

test('a shape grows to a new look continuously, never at a jump', () => {
  const m = new Morph();
  m.target(disc(30, 15, 15, 4), 30, 30, 0, 0, 1, 0.5);
  let a = total(m.loops());
  m.target(disc(30, 15, 15, 10), 30, 30, 0, 0, 1, 0.5);
  const a0 = a;
  for (let f = 0; f < 240; f++) {
    m.step(1 / 60);
    const b = total(m.loops());
    assert.ok(b >= a - 1e-6 && b - a < 0.12 * a0 + 2, `frame ${f}: ${a} -> ${b}`);
    a = b;
  }
  assert.ok(Math.abs(a - Math.PI * 25) < 6, `settles at ${a}`);
});

test('an island flickering in and out from look to look is steadied', () => {
  const m = new Morph();
  const on = disc(30, 15, 15, 5), off = new Float32Array(900);
  m.target(on, 30, 30, 0, 0, 1, 0.5);
  m.step(1 / 60); m.loops();
  const areas = [];
  for (let look = 0; look < 60; look++) {
    m.target(look % 3 ? on : off, 30, 30, 0, 0, 1, 0.5, { scale: 1 });
    for (let f = 0; f < 6; f++) { m.step(1 / 60); areas.push(total(m.loops())); }
  }
  const tail = areas.slice(120);
  assert.ok(Math.min(...tail) > 0, 'never vanishes');
  // (from one frame to the next it barely moves)
  for (let i = 1; i < tail.length; i++) assert.ok(Math.abs(tail[i] - tail[i - 1]) < 3, `${tail[i - 1]} -> ${tail[i]}`);
});

test('a lattice an octave coarser carries the shape on', () => {
  const m = new Morph({ off: 0.5 });
  m.target(disc(24, 12, 12, 9), 24, 24, 0, 0, 2, 0.5);
  const a = total(m.loops());
  // the same disc on squares twice the size (centred on the same world point)
  m.target(disc(24, 5.75, 5.75, 4.5), 24, 24, 0, 0, 4, 0.5);
  const b = total(m.loops());
  assert.ok(Math.abs(b - a) < 0.15 * a, `${a} -> ${b}`);
});

test('a hidden shape fades out and back', () => {
  const m = new Morph();
  m.target(disc(20, 10, 10, 6), 20, 20, 0, 0, 1, 0.5);
  for (let f = 0; f < 120; f++) m.step(1 / 60);
  assert.equal(m.vis, 1);
  m.on = false;
  m.step(1 / 60);
  assert.ok(m.vis > 0.9);
  for (let f = 0; f < 240; f++) m.step(1 / 60);
  assert.equal(m.vis, 0);
});
