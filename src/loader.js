// The intro's loading animation: a specimen under the lens. A few score particles of four kinds follow
// a small attraction matrix (each kind clinging to its own) while independent floater cells wander across
// the field and bump into colonies, as a sweep passes over them and the HUD locks onto one. Drawn on a
// software 2D OffscreenCanvas inside a dedicated Worker at 30 fps (under about 1 ms a frame), so neither
// main-thread startup nor GPU shader compilation stalls it.
// Chosen over a lineage tree, the pool's contours under a scan line and a budding filament (2026-10-23).

import { tr } from './i18n.js';
import { createRunner } from './loader-core.js';

/* global __TIDEMOTE_LOADER_WORKER__ */

// the guilds' tints, muted (photosynth, grazer, predator, scavenger)
// i18n: the intro's loading animation: a specimen's kind in its readout, in capitals, in full on a wide screen,
// short on a narrow one
const KINDS = [['#cfe86a', tr('loader.kind.photosynth', 'PRODUCER'), tr('loader.kind-short.photosynth', 'PHOTO')], ['#7fd6df', tr('loader.kind.grazer', 'GRAZER'), tr('loader.kind-short.grazer', 'GRAZER')],
  ['#ff8a6a', tr('loader.kind.predator', 'PREDATOR'), tr('loader.kind-short.predator', 'PRED')], ['#c3a2f0', tr('loader.kind.scavenger', 'SCAVENGER'), tr('loader.kind-short.scavenger', 'SCAV')]];
// i18n: the intro's loading animation's readouts, in capitals (µm a length): a specimen locked onto (its number, cells,
// size) and the field's (how many particles, the water's temperature, the light)
const WORDS = {
  acquiring: tr('loader.acquiring', 'ACQUIRING'),
  specimen: tr('loader.specimen', 'SPECIMEN'),
  specimenNo: (no) => tr('loader.specimen-no', 'SPECIMEN {no}', { no }),
  no: (no) => tr('loader.no', 'NO {no}', { no }),
  cells: (n) => tr('loader.cells', 'CELLS {n}', { n }),
  size: (n) => tr('loader.size', '{n} µm', { n }),
  field: tr('loader.field', 'FIELD 01'),
  count: (n) => tr('loader.count', 'N {n}', { n }),
  temp: (t) => tr('loader.temp', '{t}°', { t }),
  lux: (n) => tr('loader.lux', 'LUX {n}%', { n }),
};

const SENTINEL = '\uE000';
const loaderStrings = () => ({
  kinds: KINDS,
  words: {
    acquiring: WORDS.acquiring,
    specimen: WORDS.specimen,
    specimenNo: WORDS.specimenNo(SENTINEL),
    no: WORDS.no(SENTINEL),
    cells: WORDS.cells(SENTINEL),
    size: WORDS.size(SENTINEL),
    field: WORDS.field,
    count: WORDS.count(SENTINEL),
    temp: WORDS.temp(SENTINEL),
    lux: WORDS.lux(SENTINEL),
  },
});

// Reads Saira @font-face rules from the page's stylesheets so the OffscreenCanvas worker can measure and draw
// readouts in the same face (silently skipped if offline or cross-origin).
function sairaFaces() {
  const faces = [];
  try {
    for (const sheet of document.styleSheets) {
      let rules;
      try { rules = sheet.cssRules; } catch { continue; }
      for (const r of rules) {
        if (r.type !== CSSRule.FONT_FACE_RULE) continue;
        const fam = r.style.getPropertyValue('font-family').replace(/['"]/g, '').trim();
        if (!/^saira$/i.test(fam)) continue;
        const src = r.style.getPropertyValue('src');
        if (!src) continue;
        const desc = {};
        for (const [prop, key] of [['font-weight', 'weight'], ['font-style', 'style'], ['font-stretch', 'stretch'], ['unicode-range', 'unicodeRange']]) {
          const v = r.style.getPropertyValue(prop);
          if (v) desc[key] = v;
        }
        faces.push({ family: fam, src, desc });
      }
    }
  } catch { /* ignore */ }
  return faces;
}

function observeSize(canvas, onResize) {
  const send = () => {
    const b = canvas.getBoundingClientRect();
    onResize(b.width, b.height, devicePixelRatio || 1);
  };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(send) : null;
  ro?.observe(canvas);
  addEventListener('resize', send);
  return () => { ro?.disconnect(); removeEventListener('resize', send); };
}

/** Starts the animation on canvas; returns stop(). Reduced motion: runs gently at reduced pace rather than freezing still. */
export function startLoader(canvas) {
  if (!canvas) return () => {};
  const strings = loaderStrings();
  const pace = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.35 : 1;

  // Not on Android, where the page's own thread draws it: there Chrome 158 (and Brave) cannot make the shared image a
  // worker's canvas draws into ("Could not find SharedImageBackingFactory", CanvasResourceRasterGmbMappable), the canvas
  // stays white, and the page's WebGPU goes with it: each device is destroyed as soon as it is made ("A valid external
  // Instance reference no longer exists"), so the game never starts (Pixel 11 Pro, 2026-12-13).
  const android = /Android/.test(navigator.userAgent);
  if (!android && typeof __TIDEMOTE_LOADER_WORKER__ === 'string' && typeof Worker !== 'undefined' && typeof canvas.transferControlToOffscreen === 'function') {
    let worker = null, url = null;
    try {
      url = URL.createObjectURL(new Blob([__TIDEMOTE_LOADER_WORKER__], { type: 'text/javascript' }));
      worker = new Worker(url);
      const offscreen = canvas.transferControlToOffscreen();
      const r = canvas.getBoundingClientRect();
      const faces = sairaFaces();
      worker.postMessage({ type: 'init', canvas: offscreen, w: r.width, h: r.height, dpr: devicePixelRatio || 1, pace, strings, fonts: faces }, [offscreen]);
      let alive = true;
      const unobserve = observeSize(canvas, (w, h, dpr) => { if (alive) worker.postMessage({ type: 'resize', w, h, dpr }); });
      if (!faces.length) {
        document.fonts?.ready.then(() => {
          if (!alive) return;
          const later = sairaFaces();
          if (later.length) worker.postMessage({ type: 'fonts', fonts: later });
        });
      }
      return () => {
        if (!alive) return;
        alive = false;
        unobserve();
        worker.postMessage({ type: 'stop' });
        worker.terminate();
        URL.revokeObjectURL(url);
      };
    } catch {
      worker?.terminate();
      if (url) URL.revokeObjectURL(url);
      // fall through to main-thread fallback if transfer/worker failed
    }
  }

  const runner = createRunner(canvas, strings, pace);
  if (!runner) return () => {};
  const r = canvas.getBoundingClientRect();
  runner.resize(r.width, r.height, devicePixelRatio || 1);
  const unobserve = observeSize(canvas, (w, h, dpr) => runner.resize(w, h, dpr));
  document.fonts?.ready.then(() => runner.remeasure());
  return () => { unobserve(); runner.stop(); };
}
