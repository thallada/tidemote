const FIRST_LIFE = 5u;
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
struct WatchU { count: u32, n: u32, grid: vec2u, ids: array<vec4u, 8>, near: array<vec4f, 32> }
struct WatchOut { at: array<vec4f, 32>, found: array<u32, 32> }
@group(0) @binding(0) var<uniform> wu: WatchU;
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
@group(0) @binding(2) var<storage, read_write> wout: WatchOut;
@group(0) @binding(3) var<storage, read> cellStart: array<u32>;
@compute @workgroup_size(256) fn watchNear(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) l: u32) { let k = wg.y; let g = vec2i(wu.grid); let at = (vec2i(floor(wu.near[k].xy)) + vec2i(i32(wg.x % 5u), i32(wg.x / 5u)) - 2 + g) % g; let cell = u32(at.y * g.x + at.x); let id = wu.ids[k / 4u][k % 4u]; for (var i = cellStart[cell] + l; i < cellStart[cell + 1u]; i += 256u) { let p = parts[i]; if (p.id == id && p.kind >= FIRST_LIFE) { wout.at[k] = vec4f(p.pos, p.vel); wout.found[k] = 1u; } } }