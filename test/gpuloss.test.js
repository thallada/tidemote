import test from 'node:test';
import assert from 'node:assert/strict';
import { gpuAway, thrownByLoss, appleParticles, mayRestart } from '../src/gpuloss.js';
import { worldBytes } from '../src/engine.js';

const named = (name, message) => Object.assign(new Error(message), { name });

test('a device asked for while the GPU process is away is asked for again; other refusals are not', () => {
  assert.ok(gpuAway(named('OperationError', "Failed to execute 'requestDevice' on 'GPUAdapter': A valid external Instance reference no longer exists.")));
  assert.ok(gpuAway('Device was destroyed.'));
  assert.ok(gpuAway('device lost while compiling: unknown'));
  assert.ok(!gpuAway(named('OperationError', 'Required limit (2147483644) is greater than the supported limit (1073741824).')));
  assert.ok(!gpuAway(named('TypeError', 'adapter.requestDevice is not a function')));
  assert.ok(!gpuAway(null));
});

test('what Safari throws on a lost device is told from the page\'s own errors', () => {
  assert.ok(thrownByLoss(named('InvalidStateError', 'GPUDevice.createCommandEncoder: Unable to make command encoder.')));
  assert.ok(thrownByLoss(named('InvalidStateError', 'GPUDevice.createBindGroup: Unable to make bind group.')));
  assert.ok(!thrownByLoss(named('InvalidStateError', 'Failed to start the audio device')));
  assert.ok(!thrownByLoss(named('TypeError', 'GPUDevice.createBindGroup: Unable to make bind group.')));
  assert.ok(!thrownByLoss(undefined));
});

test('an iPhone or iPad is offered worlds whose buffers together fit its largest one', () => {
  const sizes = Array.from({ length: 11 }, (_, i) => 8192 << i);
  // (the two devices of TIDEMOTE-J: the 4M that lost their GPU is no longer offered, a million still is)
  assert.equal(appleParticles(715827880, sizes, worldBytes), 1048576);
  assert.equal(appleParticles(1073741824, sizes, worldBytes), 1048576);
  assert.ok(worldBytes(4194304) > 2e9);
  assert.equal(appleParticles(2 ** 32, sizes, worldBytes), 8388608);
  assert.equal(appleParticles(1024, sizes, worldBytes), 8192);
});

test('the page starts itself again once, not in a loop', () => {
  const kept = new Map(), store = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  const t = 1.8e12;
  assert.equal(mayRestart(store, t), true);
  assert.equal(mayRestart(store, t + 4000), false);
  assert.equal(mayRestart(store, t + 59000), false);
  assert.equal(mayRestart(store, t + 61000), true);
  // storage blocked: never, as a loop could not be told
  assert.equal(mayRestart({ getItem() { throw new Error('blocked'); } }, t), false);
  assert.equal(mayRestart(undefined, t), false);
});
