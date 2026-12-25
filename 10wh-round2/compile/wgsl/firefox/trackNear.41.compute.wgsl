struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
struct PickU { center: vec2f, radius: f32, selId: u32, maxOut: u32, count: u32, world: vec2f, kindFilter: u32, p0: u32, p1: u32, p2: u32 }
struct PickEntry { particle: Particle, partners: vec2u }
struct PickOut { count: atomic<u32>, found: u32, pad0: u32, pad1: u32, tracked: Particle, entries: array<PickEntry> }
@group(0) @binding(0) var<uniform> pu: PickU;
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
@group(0) @binding(2) var<storage, read_write> pout: PickOut;
@group(0) @binding(4) var<storage, read> cellStart: array<u32>;
@compute @workgroup_size(256) fn trackNear(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) l: u32) { let g = vec2i(pu.world); let at = (vec2i(floor(pu.center)) + vec2i(i32(wg.x % 5u), i32(wg.x / 5u)) - 2 + g) % g; let cell = u32(at.y * g.x + at.x); for (var i = cellStart[cell] + l; i < cellStart[cell + 1u]; i += 256u) { if (parts[i].id == pu.selId) { pout.tracked = parts[i]; pout.found = 1u; } } }