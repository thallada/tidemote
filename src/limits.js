// The limits asked of the GPU (src/main.js, boot): an adapter can report a limit that its device then refuses. Chrome
// 146 on an NVIDIA card listed maxStorageBufferBindingSize 2147483644 and refused it in requestDevice, "Required limit
// (2147483644) is greater than the supported limit (1073741824). - While validating maxStorageBufferBindingSize"
// (Sentry TIDEMOTE-1E). The page then asks again with that limit at what the browser said it supports. Pure; tested in
// test/limits.test.js.

/** The limits to ask again with after `error` refused `limits`: the one it names lowered to the value it says is
 *  supported, or null where the error is not such a refusal or would not lower one of them. */
export function lowerRefusedLimit(limits, error) {
  const msg = String(error?.message ?? error ?? '');
  const m = /Required limit \((\d+)\) is greater than the supported limit \((\d+)\)[\s\S]*?While validating (\w+)/.exec(msg);
  if (!m) return null;
  const supported = Number(m[2]), key = m[3];
  if (!(key in limits) || !(supported < limits[key])) return null;
  return { ...limits, [key]: supported };
}

/** Asks `adapter` for a device with `limits` (and `features`), lowering a refused limit as the browser says up to
 *  `tries` times; any other error, or a refusal it cannot lower, is thrown as it came. */
export async function requestDeviceWithin(adapter, { features = [], limits, tries = 3 }) {
  let asked = limits;
  for (let i = 0; ; i++) {
    try { return await adapter.requestDevice({ requiredFeatures: features, requiredLimits: asked }); }
    catch (e) {
      const lower = i < tries ? lowerRefusedLimit(asked, e) : null;
      if (!lower) throw e;
      console.warn('[tidemote] the GPU refused a limit it listed; asking again with', JSON.stringify(lower)); // i18n-ignore
      asked = lower;
    }
  }
}
