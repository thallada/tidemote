// Living with a GPU that goes away (src/main.js: boot, run). A browser runs WebGPU in a process of its own, which the
// system may end at any moment: a phone's for its memory, or while the page is in the background, a driver's by crashing.
// Pure; tested in test/gpuloss.test.js.

/** Whether asking for a device failed because the browser's GPU process is gone or still coming back (Chrome after a
 *  crash: "A valid external Instance reference no longer exists."), so asking again in a moment may do: Sentry
 *  TIDEMOTE-1, a boot's retry that met the GPU process before it was back. */
export const gpuAway = (error) => /external Instance reference no longer exists|device (?:was |is )?(?:lost|destroyed)/i.test(String(error?.message ?? error ?? ''));

/** Whether a WebGPU call threw because Safari's GPU process is gone. Chrome's calls on a lost device do nothing; Safari's
 *  throw ("GPUDevice.createCommandEncoder: Unable to make command encoder."), some moments before device.lost
 *  resolves, which is what says so to the viewer (Sentry TIDEMOTE-1F, TIDEMOTE-1G). */
export const thrownByLoss = (error) => error?.name === 'InvalidStateError' && /^GPU\w+\.\w+: Unable to /.test(String(error.message ?? ''));

/** The largest of `sizes` (ascending) Auto gives an iPhone or iPad (the menus mark those past it): the one whose buffers
 *  together, bytesOf(n), fit the largest one buffer its GPU allows, which goes by the device's memory (0.7 GB on the
 *  iPad reported, 1 GB on the iPhones). The GPU itself holds only each buffer to that, and a world has a dozen: 4M
 *  particles, 2 GB in all, pass on both, and the GPU process went seconds after they were chosen (Sentry TIDEMOTE-J).
 *  At least the smallest. */
export const appleParticles = (maxBufferSize, sizes, bytesOf) => sizes.findLast((n) => bytesOf(n) <= maxBufferSize) ?? sizes[0];

const KEY = 'tidemote.restarted', APART = 60e3;
/** Whether the page may start itself again after losing the GPU before its world began, noting that it does: not
 *  within a minute of the last time (a GPU that fails at once, again and again, gets the error screen), nor where that
 *  cannot be noted. store: the tab's sessionStorage. */
export function mayRestart(store, now = Date.now()) {
  try {
    const last = +store.getItem(KEY) || 0;
    if (Math.abs(now - last) < APART) return false;
    store.setItem(KEY, String(now));
    return true;
  } catch { return false; }
}
