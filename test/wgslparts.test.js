import test from 'node:test';
import assert from 'node:assert/strict';
import { bare, rewritten, wgslParts } from '../src/wgslparts.js';
import * as S from '../src/shaders.js';

const SMALL = `diagnostic(off, derivative_uniformity);
// a comment with { braces } and a "fn"
struct A { x: f32, /* nested /* block */ } */ y: B }
struct B { z: u32 };
struct Unused { w: u32 }
const N = 4u;
const M = N * 2u;
override FLAG: bool = true;
@group(0) @binding(0) var<storage, read_write> buf: array<A, M>;
@group(0) @binding(1) var<uniform> other: vec4f;
fn helper(a: A) -> f32 { return a.x; }
fn unused() -> f32 { return other.x; }
@compute @workgroup_size(N, 1) fn main(@builtin(global_invocation_id) id: vec3u) { buf[id.x].x = helper(buf[id.x]); }
@fragment fn frag() -> @location(0) vec4f { return other; }`;

test('a module is cut down to what an entry point reaches, in the order written', () => {
  const p = wgslParts(SMALL), main = p.only(['main']);
  for (const k of ['struct A', 'struct B', 'const N', 'const M', 'buf: array', 'fn helper', 'fn main', 'diagnostic(']) assert.ok(main.includes(k), k);
  for (const k of ['Unused', 'unused', 'other', 'frag', 'FLAG', 'comment', 'nested']) assert.ok(!main.includes(k), k);
  assert.ok(main.indexOf('struct A') < main.indexOf('struct B') && main.indexOf('const M') < main.indexOf('fn main'));
  assert.equal(p.only(['frag']).split('\n').length, 3);
});

test('an override a pipeline sets is kept where nothing reads it', () => {
  assert.ok(wgslParts(SMALL).only(['main'], ['FLAG']).includes('override FLAG'));
  assert.throws(() => wgslParts(SMALL).only(['nowhere']), /no nowhere/);
});

test('comments and layout do not change the text a cache keys on', () => {
  assert.equal(bare('fn a() { // one\n  return;\n}'), bare('/* two */ fn a() {   return; }'));
});

test('every entry point of the engine\'s modules is cut to declarations that stand alone', () => {
  const mods = { sim: S.simWGSL(S.DEFAULT_K, { dp4a: true, lifeWG: 128, cas: true }) };
  for (const [k, v] of Object.entries(S)) if (/_WGSL$/.test(k) && typeof v === 'string' && /@(compute|vertex|fragment)/.test(v)) mods[k] = v;
  let whole = 0, cut = 0, n = 0;
  for (const [name, code] of Object.entries(mods)) {
    const p = wgslParts(code), names = new Set(p.names);
    assert.equal(names.size, p.names.length, `${name}: a declaration's name twice`);
    for (const m of bare(code).matchAll(/@(?:compute|vertex|fragment)\b[^;{}]*?\bfn (\w+)/g)) {
      const text = p.only([m[1]]), has = new Set(wgslParts(text).names);
      // (whatever the cut text names of the module's is in it)
      for (const w of new Set(text.match(/[A-Za-z_]\w*/g))) if (names.has(w)) assert.ok(has.has(w), `${name} ${m[1]} lacks ${w}`);
      whole += code.length; cut += text.length; n++;
    }
  }
  assert.ok(n > 60 && cut < whole / 8, `${n} entry points, ${cut} of ${whole} characters`);
});

test('a shader written again is the same but for a test nothing passes', () => {
  const code = '@group(0) @binding(0) var<storage, read_write> w: array<u32>;\nfn half(x: u32) -> u32 { return x / 2u; }\n@compute @workgroup_size(vec3(1, 1, 1).x) fn go(@builtin(global_invocation_id) id: vec3<u32>, @builtin(num_workgroups) n: vec3<u32>) { w[id.x] = half(n.x); }\n';
  assert.equal(rewritten(code, 'go', 0), code);
  assert.equal(rewritten(code, 'go', 3), code.replace('n: vec3<u32>) {', 'n: vec3<u32>) { let given_ = arrayLength(&w); if (given_ * given_ == 14u) { return; }'));
  const given = (vars, number) => {
    const fs = `${vars}\n@fragment fn fs(p: P) -> @location(0) vec4<f32> { return p.c; }`;
    assert.equal(rewritten(fs, 'fs', 2), fs.replace('vec4<f32> {', `vec4<f32> { let given_ = ${number}; if (given_ * given_ == 10u) { return vec4<f32>(); }`));
  };
  given('@group(0) @binding(1) var tex: texture_2d<f32>;', 'textureDimensions(tex).x');
  given('struct View { cam: vec2f, ppu: f32, n: u32 }\n@group(0) @binding(0) var<uniform> view: View;', 'bitcast<u32>(view.ppu)');
  // (no square is 2 past a multiple of 4, wrapped to 32 bits or not)
  for (let i = 0, x = 1; i < 1000; i++, x = Math.imul(x, 69069) + 1 >>> 0) assert.ok((Math.imul(x, x) >>> 0) % 4 < 2);
  const alone = '@fragment fn fs() -> @location(0) vec4<f32> { return vec4(0.); }';
  assert.equal(rewritten(alone, 'fs', 2), alone);
});
