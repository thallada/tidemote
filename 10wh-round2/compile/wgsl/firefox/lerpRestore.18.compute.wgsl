struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
struct LerpU { n: u32, alpha: f32, w: f32, h: f32, nBack: u32, dt: f32, p1: u32, p2: u32, views: array<vec4f, 2> }
@group(0) @binding(0) var<uniform> u: LerpU;
@group(0) @binding(1) var<storage, read_write> parts: array<Particle>;
@group(0) @binding(3) var<storage, read_write> endPos: array<vec2f>;
@compute @workgroup_size(256) fn lerpRestore(@builtin(global_invocation_id) gid: vec3u) { let i = gid.x; if (i >= u.nBack) { return; } let e = endPos[i]; if (e.x >= 0.0) { parts[i].pos = e; } }