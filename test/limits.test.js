import test from 'node:test';
import assert from 'node:assert/strict';
import { lowerRefusedLimit, requestDeviceWithin } from '../src/limits.js';

// Sentry TIDEMOTE-1E: Chrome 146, NVIDIA Ampere, Windows
const REFUSED = "Failed to execute 'requestDevice' on 'GPUAdapter': Required limit (2147483644) is greater than the supported limit (1073741824).\n - While validating maxStorageBufferBindingSize\n - While validating required limits\n";
const asked = { maxStorageBufferBindingSize: 2147483644, maxBufferSize: 2147483644, maxStorageBuffersPerShaderStage: 10 };

test('a limit the device refuses is lowered to what the browser says it supports', () => {
  assert.deepEqual(lowerRefusedLimit(asked, new Error(REFUSED)), { ...asked, maxStorageBufferBindingSize: 1073741824 });
  // anything else is not such a refusal
  assert.equal(lowerRefusedLimit(asked, new Error('Device was destroyed.')), null);
  // a limit not asked for, or no lower, is left to fail
  assert.equal(lowerRefusedLimit(asked, new Error(REFUSED.replace('maxStorageBufferBindingSize', 'maxComputeWorkgroupSizeX'))), null);
  assert.equal(lowerRefusedLimit({ ...asked, maxStorageBufferBindingSize: 1073741824 }, new Error(REFUSED)), null);
});

test('the device is asked for again, lowered, and other errors pass through', async () => {
  const calls = [];
  const adapter = { requestDevice: async (d) => {
    calls.push(d.requiredLimits.maxStorageBufferBindingSize);
    if (d.requiredLimits.maxStorageBufferBindingSize > 1073741824) throw new Error(REFUSED);
    return { limits: d.requiredLimits };
  } };
  const dev = await requestDeviceWithin(adapter, { features: ['timestamp-query'], limits: asked });
  assert.deepEqual(calls, [2147483644, 1073741824]);
  assert.equal(dev.limits.maxStorageBufferBindingSize, 1073741824);
  const broken = { requestDevice: async () => { throw new Error('OperationError: no device'); } };
  await assert.rejects(requestDeviceWithin(broken, { limits: asked }), /no device/);
  // a browser that keeps refusing is asked a bounded number of times
  let n = 0;
  const stubborn = { requestDevice: async (d) => { n++; const v = d.requiredLimits.maxStorageBufferBindingSize; throw new Error(REFUSED.replace('(1073741824)', `(${v - 4})`)); } };
  await assert.rejects(requestDeviceWithin(stubborn, { limits: asked, tries: 3 }), /Required limit/);
  assert.equal(n, 4);
});
