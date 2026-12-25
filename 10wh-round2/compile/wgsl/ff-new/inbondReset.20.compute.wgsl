struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
@group(0) @binding(2) var<storage, read> parts: array<Particle>;
@group(0) @binding(3) var<storage, read_write> bondsIn: array<atomic<u32>>;
struct Views { first: array<vec4i, 2>, count: array<vec4u, 2>, grid: vec4u }
@group(0) @binding(4) var<uniform> views: Views;
@group(0) @binding(5) var<storage, read> cellStart: array<u32>;
fn liveRange(wg: vec3u) -> vec2u { let v = wg.z; if (any(wg.xy >= views.count[v].xy)) { return vec2u(0u); } let g = vec2i(views.grid.xy); let at = views.first[v].xy + vec2i(wg.xy); if (v == 1u) { let o = (at - views.first[0].xy) - g * vec2i(floor(vec2f(at - views.first[0].xy) / vec2f(g))); if (all(vec2u(o) < views.count[0].xy)) { return vec2u(0u); } } let c = (at % g + g) % g; let cell = u32(c.y) * views.grid.x + u32(c.x); let s0 = cellStart[cell]; return vec2u(s0, min(s0 + cellStart[LIVE_AT + cell], cellStart[cell + 1u])); }
@compute @workgroup_size(64) fn inbondReset(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) l: u32) { let r = liveRange(wg); if (r.x >= r.y) { return; } let n = arrayLength(&parts); for (var i = r.x + l; i < r.y; i += 64u) { if (i < n) { atomicStore(&bondsIn[i * 5u], 0u); } } }
const LIVE_AT = 524289u;