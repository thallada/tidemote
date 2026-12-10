// Runs the intro's loading animation on an OffscreenCanvas in a dedicated Worker so main-thread
// startup work never freezes it. Bundled as a string by build.mjs and loaded via a Blob URL.
import { createRunner } from './loader-core.js';

let runner = null;

async function loadFonts(faces) {
  if (!faces?.length || typeof FontFace === 'undefined' || !self.fonts) return;
  const loaded = [];
  for (const f of faces) {
    try {
      const ff = new FontFace(f.family, f.src, f.desc);
      self.fonts.add(ff);
      loaded.push(ff.load().catch(() => {}));
    } catch { /* ignore unusable or offline font rules */ }
  }
  if (!loaded.length) return;
  await Promise.all(loaded);
  runner?.remeasure();
}

self.onmessage = (e) => {
  const m = e.data;
  if (!m) return;
  if (m.type === 'init') {
    runner = createRunner(m.canvas, m.strings, m.pace || 1);
    if (!runner) return;
    runner.resize(m.w, m.h, m.dpr);
    if (m.fonts?.length) loadFonts(m.fonts);
  } else if (m.type === 'resize') {
    runner?.resize(m.w, m.h, m.dpr);
  } else if (m.type === 'fonts') {
    loadFonts(m.fonts);
  } else if (m.type === 'stop') {
    runner?.stop();
    runner = null;
  }
};
