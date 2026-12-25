const FIRST_LIFE = 5u;
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
struct WatchU { count: u32, n: u32, grid: vec2u, ids: array<vec4u, 8>, near: array<vec4f, 32> }
struct WatchOut { at: array<vec4f, 32>, found: array<u32, 32> }
@group(0) @binding(0) var<uniform> wu: WatchU;
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
@group(0) @binding(2) var<storage, read_write> wout: WatchOut;
@compute @workgroup_size(256) fn watchMain(@builtin(global_invocation_id) gid: vec3u) { let i = gid.x; if (i >= wu.count) { return; } let p = parts[i]; if (p.kind < FIRST_LIFE) { return; } for (var k = 0u; k < wu.n; k++) { if (wu.ids[k / 4u][k % 4u] == p.id) { wout.at[k] = vec4f(p.pos, p.vel); wout.found[k] = 1u; } } }