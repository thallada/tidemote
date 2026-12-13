import test from 'node:test';
import assert from 'node:assert/strict';
import { compileFailure } from '../src/engine.js';

test('a WebKit compile error puts Metal\'s error first, the generated source after', () => {
  const msl = '#include <metal_stdlib>\nusing namespace metal;\n' + 'x'.repeat(50000);
  const m = compileFailure(`Failed to compile the shader source, generated metal:\n${msl} - error program_source:12:3: error: no matching function`, 'lifeMain');
  const lines = m.split('\n');
  assert.equal(lines[0], 'Shader compile failed (lifeMain):');
  assert.equal(lines[1], 'program_source:12:3: error: no matching function');
  assert.ok(m.includes(msl));
  assert.ok(!m.endsWith('no matching function'));
});

test('other browsers\' errors stay as they were, with the label', () => {
  assert.equal(compileFailure('sim:928:1 bad', 'senseMain'), 'Shader compile failed (senseMain):\nsim:928:1 bad');
  assert.equal(compileFailure('oops'), 'Shader compile failed:\noops');
  assert.match(compileFailure('a - error b'), /^Shader compile failed:\na - error b$/);
});
