// A still view is drawn once, not sixty times a second (docs/performance.md, What keeps the frame rate). Paused, or
// waiting behind the opening menu, a world whose picture nothing has changed for a moment is left on the screen: no
// canvas texture is taken and nothing is submitted, so the browser keeps showing the last image (as the close-up's
// canvas does between drawn frames at Max), and the GPU idles. The first change draws again on that same frame.
//
// It fails open: a frame is skipped only when everything it could be made from has been compared and found the same.
// What reaches the picture comes one of two ways, and both are watched whole, not listed:
// - what the frame itself would write: its options and all of the engine's state, compared value by value (rests' key;
//   engine.js FRAME_OWN names the few fields a frame moves on by itself, and a field nobody has named is compared);
// - anything else written to the GPU: every write and submit outside the frame wakes it (watch).
// What it cannot see is a drawing that moves on the real clock alone (View.time, Post.time in a shader). Such a thing
// is frozen here on purpose (the film grain, the haze's shimmer, silt's twinkle, a selected body's pulse) or must ask for frames while it shows
// (asksFrames in main.js; Engine.asks). Pure; tested in test/still.test.js, on the page by tools/still-check.mjs.
//
// And it cannot stay wrong: whatever none of this sees (a browser that let go of the canvas's image, a buffer changed
// where nobody looked) is mended by a frame drawn whole every STILL.beat all the same.

/**
 * Whether a still view rests at all. Resting freezes what moves only on the real clock: the film grain, the heat
 * haze's shimmer, silt's faint twinkle and the pulse of a selected body's cells. false: a paused world is drawn every frame, as until 2026-12-25.
 */
export const REST_WHEN_STILL = true;

/**
 * How long nothing must change first: ms, and drawn frames. The eases a still world settles by all end within them: the
 * trails (Exposure, 0.88 kept a 60 Hz frame: 1/2000 left after a second), the ice as drawn (ICE_EASE), a cell's
 * contacts let in (15 gatherings of up to 4 frames each), and new species' shapes baked 16 a frame. (The fades the page
 * runs, the bloom's, the sea's, the look's, a panel's glass, are values of the engine's: they are the change.)
 * fix: then frames with the picture's clock held, over which the trails (0.88^45: 0.3% left) come to hold this one
 * moment and no mean of the last ones, so that a frame drawn from now on is the very picture on the screen.
 * beat: ms between the frames drawn at rest all the same, each that same picture: how long anything that spoiled it
 * unseen can last (a frame a second is a sixtieth of the drawing).
 */
export const STILL = { ms: 1500, frames: 75, fix: 45, beat: 1000 };

// (more values than this, or deeper, is not compared but taken for a change: a cycle, or a table that should not be
// walked every frame. An array longer than BIG goes by its identity: its contents reach the GPU by a write, which wakes)
const MOST = 20000, DEEP = 10, BIG = 1024;
const byIdentity = (v) => { const n = v.constructor?.name ?? ''; return n.startsWith('GPU') || n === 'Promise' || (typeof EventTarget !== 'undefined' && v instanceof EventTarget); };

/** Compares what it is shown with what it was last shown: same(roots) (each [value, skip]) is true when nothing differs. */
export function createCompare() {
  const seen = [];
  let n = 0, same = true, had = -1;
  const put = (v) => {
    const was = seen[n];
    if (was !== v && (was === was || v === v)) { seen[n] = v; same = false; } // (a NaN is itself)
    n++;
  };
  // skip: { key: 1 } leaves a field out, { key: { ... } } leaves out some of its own (an array's: of each of its items)
  function walk(v, skip, deep) {
    if (n > MOST || deep > DEEP) { same = false; return; }
    if (v === null || typeof v !== 'object') { put(v); return; }
    if (ArrayBuffer.isView(v) || v instanceof ArrayBuffer) {
      const a = v instanceof ArrayBuffer ? new Uint8Array(v) : v instanceof DataView ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : v;
      put(a.length);
      if (a.length > BIG) put(v); else for (let i = 0; i < a.length; i++) put(a[i]);
      return;
    }
    if (Array.isArray(v)) { put(v.length); for (let i = 0; i < v.length; i++) walk(v[i], skip, deep + 1); return; }
    if (v instanceof Map) { put(v.size); for (const [k, x] of v) { walk(k, null, deep + 1); walk(x, null, deep + 1); } return; }
    if (v instanceof Set) { put(v.size); for (const x of v) walk(x, null, deep + 1); return; }
    if (byIdentity(v)) { put(v); return; }
    let c = 0;
    for (const k in v) {
      const s = skip?.[k];
      if (s === 1) continue;
      c++;
      walk(v[k], s, deep + 1);
    }
    put(c);
  }
  return {
    same(roots) {
      n = 0; same = true;
      for (const [v, skip] of roots) walk(v, skip, 0);
      if (n !== had) same = false;
      had = seen.length = n;
      return same;
    },
    /** How many values were compared last. */
    size: () => n,
  };
}

/** For tools: a function that names an object's fields (skip left out) that changed since it was last called with it. */
export function createDiff() {
  const each = new Map();
  return (obj, skip = {}) => Object.keys(obj).filter((k) => {
    if (skip[k] === 1) return false;
    if (!each.has(k)) each.set(k, createCompare());
    return !each.get(k).same([[obj[k], skip[k]]]);
  });
}

export function createStill({ on = REST_WHEN_STILL, ms = STILL.ms, frames = STILL.frames, fix = STILL.fix, beat = STILL.beat } = {}) {
  const compare = createCompare();
  // (what cannot be looked at, as a buffer handed to a worker, is a change, never an error that stops the world)
  const same = (roots) => { try { return compare.same(roots()); } catch { return false; } };
  let since = null; // when the picture last changed
  let drawn = 0, stood = 0, drewAt = 0; // frames drawn since, those of them with the clock held, and when the last was
  let woken = true, drawing = false;
  let last = null, held = 0; // the picture's clock: the last frame's time, and how long it has been held
  const still = {
    on, beat, resting: false,
    // why the last frame was drawn (for tools): what asked, 'changed', 'settling', 'beat' (at rest, all the same), or ''
    // when it was not
    why: '',
    /**
     * Whether this frame can be left undrawn. asks: what must be drawn whatever has changed, in a word ('' none); roots:
     * what the frame is made from, [value, skip] each (createCompare), compared only when nothing asks; must: this frame
     * is to be drawn, but is no change (a profile being timed).
     */
    rests(now, asks, roots, must = false) {
      const w = woken;
      woken = false;
      let why = still.on ? asks : 'off';
      if (!why && (!same(roots) || w)) why = 'changed';
      let stands = false; // the picture's clock
      if (why) { since = now; drawn = stood = 0; }
      else if (must) why = 'must';
      else if (now - since < ms || drawn < frames) why = 'settling';
      else {
        stands = true;
        if (stood < fix) { stood++; why = 'settling'; }
        else if (now - drewAt >= still.beat) why = 'beat';
      }
      still.why = why;
      still.resting = !why || why === 'beat';
      if (stands) held += now - last;
      last = now;
      if (why) { drawn++; drewAt = now; }
      return !why;
    },
    /** Something may have changed what the screen shows: the next frame is drawn, and those after it until it settles. */
    wake() { woken = true; still.resting = false; },
    /**
     * The picture's clock (s) at this frame: real time, held while the view rests, so that what moves on it (the haze,
     * the grain) stands through a beat's frame, and goes on from there instead of jumping.
     */
    time: (now) => (now - held) / 1000,
    /** The frame's own writes, between begin() and end(), are no change. */
    begin() { drawing = true; },
    end() { drawing = false; },
    /** Every other write to the GPU wakes the view (an empty submit, Firefox's nudge, writes nothing). */
    watch(queue) {
      still.queue = queue; // (held: a browser may drop a wrapper nobody holds, and what was set on it with it)
      for (const k of ['submit', 'writeBuffer', 'writeTexture', 'copyExternalImageToTexture']) {
        const f = queue[k];
        queue[k] = function () {
          if (!drawing && !(k === 'submit' && arguments[0]?.length === 0)) still.wake();
          return f.apply(queue, arguments);
        };
      }
    },
    compared: () => compare.size(),
    diff: createDiff(),
  };
  return still;
}
