const FIRST_LIFE = 5u;
const NONE = 0xffffffffu;
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
struct PickU { center: vec2f, radius: f32, selId: u32, maxOut: u32, count: u32, world: vec2f, kindFilter: u32, p0: u32, p1: u32, p2: u32 }
struct PickEntry { particle: Particle, partners: vec2u }
struct PickOut { count: atomic<u32>, found: u32, pad0: u32, pad1: u32, tracked: Particle, entries: array<PickEntry> }
@group(0) @binding(0) var<uniform> pu: PickU;
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
@group(0) @binding(2) var<storage, read_write> pout: PickOut;
@group(0) @binding(3) var<storage, read> intent: array<vec4u>;
@compute @workgroup_size(256) fn pickMain(@builtin(global_invocation_id) gid: vec3u) { let i = gid.x; if (i >= pu.count) { return; } let p = parts[i]; if (p.id == pu.selId) { pout.tracked = p; pout.found = 1u; } var d = p.pos - pu.center; d -= pu.world * round(d / pu.world); if (dot(d, d) < pu.radius * pu.radius && (pu.kindFilter == NONE || p.kind == pu.kindFilter)) { let k = atomicAdd(&pout.count, 1u); if (k < pu.maxOut) { var partners = vec2u(NONE); if (p.kind >= FIRST_LIFE) { for (var b = 0u; b < 2u; b++) { let j = intent[i][b + 2u]; if (j < pu.count) { let partner = parts[j]; if (partner.kind == p.kind) { partners[b] = partner.id; } } } } pout.entries[k] = PickEntry(p, partners); } } }