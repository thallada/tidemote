struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
struct PickU { center: vec2f, radius: f32, selId: u32, maxOut: u32, count: u32, world: vec2f, kindFilter: u32, p0: u32, p1: u32, p2: u32 }
struct PickEntry { particle: Particle, partners: vec2u }
struct PickOut { count: atomic<u32>, found: u32, pad0: u32, pad1: u32, tracked: Particle, entries: array<PickEntry> }
@group(0) @binding(0) var<uniform> pu: PickU;
@group(0) @binding(2) var<storage, read_write> pout: PickOut;
@group(0) @binding(5) var<storage, read_write> fallback: array<u32, 3>;
@compute @workgroup_size(1) fn trackArgs() { fallback = array<u32, 3>(select((pu.count + 255u) / 256u, 0u, pout.found == 1u), 1u, 1u); }