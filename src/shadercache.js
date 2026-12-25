// When a page has Chrome empty its cache of compiled shaders (freshShaders in src/main.js; docs/desktop.md, Shader
// cache): once where the hash of what it compiles changed, and, should that hash ever miss a change, where the shaders
// a start waits for were compiled again on two visits in a row though it did not. What it knows is kept in `store`
// (localStorage). Pure; tested in test/shadercache.test.mjs.
const KEY = 'tidemote.shaders', SLOW = 'tidemote.shaders.slow';
// visits in a row that compiled what the last one should have left in the cache, before the cache is taken to be stale
const SLOW_VISITS = 2;
// of the shaders a start waits longest for (KEPT in src/engine.js), how many compiled again make a visit slow
const SLOW_SHADERS = 4;
// A clear for slowness comes this seldom (ms): where the cache never holds the page's shaders (a slow GPU, a Chrome that
// leaves them be when asked to clear) it would not help, and must not come often
const SLOW_EVERY = 30 * 86400e3;

function slowness(store) {
  let s = null;
  try { s = JSON.parse(store.getItem(SLOW)); } catch { /* none */ }
  return { visits: Number.isInteger(s?.visits) ? s.visits : 0, cleared: Number.isFinite(s?.cleared) ? s.cleared : 0 };
}

/** Why this visit should have the cache cleared: 'changed' (the shaders), 'slow' (starts, though they did not), or null. */
export function clearDue(store, hash, now = Date.now()) {
  if (store.getItem(KEY) !== hash) return 'changed';
  const s = slowness(store);
  return s.visits >= SLOW_VISITS && Math.abs(now - s.cleared) > SLOW_EVERY ? 'slow' : null;
}

/** The cache was cleared (or, on a first visit, holds nothing old). */
export function cacheCleared(store, hash, why, now = Date.now()) {
  store.setItem(KEY, hash);
  store.setItem(SLOW, JSON.stringify({ visits: 0, cleared: why === 'slow' ? now : slowness(store).cleared }));
}

/** A visit that asked for no clear started, having compiled `compiled` of the shaders a start waits longest for. */
export function startTook(store, compiled) {
  const s = slowness(store), visits = compiled >= SLOW_SHADERS ? Math.min(s.visits + 1, SLOW_VISITS) : 0;
  if (visits !== s.visits) store.setItem(SLOW, JSON.stringify({ ...s, visits }));
}
