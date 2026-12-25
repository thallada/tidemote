const FIRST_LIFE = 5u;
const SILT = 0u;
const HUSK = 2u;
const NONE = 0xffffffffu;
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
const TOUCH_IDX = 0x07ffffffu;
const WITHER_T = 1.6;
const EATEN_GHOST_T = 0.4;
struct Sway { id: u32, vel: u32, bend: u32, time: f32, squash: u32, rate: u32, face: u32, pack: f32, look: u32, simT: f32, fed: u32, shift: u32, ev: u32, sleep: u32, anchor: vec2f, rawVel: u32, faceW: u32, bend2: u32, pear: u32, pearV: u32, visOff: u32, visVel: u32, mealCol: u32, actInfo: u32, actTime: u32, actTarget: vec2f, ease: u32 }
@group(0) @binding(2) var<storage, read> parts: array<Particle>;
struct Views { first: array<vec4i, 2>, count: array<vec4u, 2>, grid: vec4u }
@group(0) @binding(4) var<uniform> views: Views;
@group(0) @binding(5) var<storage, read> cellStart: array<u32>;
fn cellRange(wg: vec3u) -> vec2u { let v = wg.z; if (any(wg.xy >= views.count[v].xy)) { return vec2u(0u); } let g = vec2i(views.grid.xy); let at = views.first[v].xy + vec2i(wg.xy); if (v == 1u) { let o = (at - views.first[0].xy) - g * vec2i(floor(vec2f(at - views.first[0].xy) / vec2f(g))); if (all(vec2u(o) < views.count[0].xy)) { return vec2u(0u); } } let c = (at % g + g) % g; let cell = u32(c.y) * views.grid.x + u32(c.x); return vec2u(cellStart[cell], cellStart[cell + 1u]); }
const TOUCH_N = 6u;
@group(0) @binding(6) var<storage, read_write> touch: array<u32>;
@group(0) @binding(8) var<storage, read_write> sway: array<Sway>;
@group(0) @binding(10) var<storage, read> aux: array<vec2u>;
fn swaySlot2(id: u32, n: u32) -> u32 { let a = id % n; let b = (((id ^ (id >> 16u)) * 0x45d9f3bu) ^ 0x9e3779b9u) % n; return select(b, (a + 1u) % n, b == a); }
const LIVE_BIT = 0x80000000u;
const LIVE_AT = 524289u;
fn sortedAt(a: vec2u) -> u32 { if ((a.y & LIVE_BIT) != 0u) { return cellStart[a.x] + (a.y & ~LIVE_BIT); } return cellStart[a.x] + cellStart[LIVE_AT + a.x] + a.y; }
fn keptSlot(id: u32) -> u32 { let n = arrayLength(&sway); let a = id % n; let last = bitcast<f32>(views.count[0].w); if (sway[a].id == id && sway[a].time == last) { return a; } let b = swaySlot2(id, n); if (sway[b].id == id && sway[b].time == last) { return b; } return NONE; }
fn heldSlot(id: u32) -> u32 { let n = arrayLength(&sway); if (sway[id % n].id == id) { return id % n; } let b = swaySlot2(id, n); return select(NONE, b, sway[b].id == id); }
@compute @workgroup_size(64) fn touchCarry(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) l: u32) { let r = cellRange(wg); for (var i = r.x + l; i < r.y; i += 64u) { let q = parts[i]; let ghost = (q.kind == HUSK && q.age < WITHER_T * 1.6) || (q.kind == SILT && (q.info & 15u) == 3u && q.age < EATEN_GHOST_T); if (q.kind < FIRST_LIFE && !ghost) { continue; } let slot = select(keptSlot(q.id), heldSlot(q.id), ghost); if (slot == NONE) { continue; } for (var c = 0u; c < TOUCH_N; c++) { let t = touch[slot * TOUCH_N + c]; if (t == NONE) { break; } let j = t & TOUCH_IDX; touch[slot * TOUCH_N + c] = select(NONE, sortedAt(aux[j]) | (t & ~TOUCH_IDX), j < arrayLength(&aux)); } } }