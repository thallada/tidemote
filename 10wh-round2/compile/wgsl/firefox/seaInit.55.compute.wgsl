const N = 256u;
const TAU = 6.283185307;
struct SeaU { casc: array<vec4f, 2>, sys: array<vec4f, 2>, wave: vec4f, clock: vec4f, shape: vec4f, seed: vec4u, lay: array<vec4u, 3>, }
@group(0) @binding(0) var<uniform> sea: SeaU;
@group(0) @binding(1) var<storage, read_write> h0: array<vec4f>;
fn pcg(v: u32) -> u32 { let s = v * 747796405u + 2891336453u; let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
fn gauss(c: u32, i: u32, j: u32) -> vec2f { let a = pcg(pcg(pcg(sea.seed.x ^ (c * 0x9e3779b9u)) ^ i) ^ (j * 0x85ebca6bu)); let b = pcg(a ^ 0x68e31da4u); let u1 = (f32(a >> 8u) + 0.5) / 16777216.0; let u2 = f32(b >> 8u) / 16777216.0; return sqrt(-2.0 * log(u1)) * vec2f(cos(TAU * u2), sin(TAU * u2)) * 0.70710678; }
@compute @workgroup_size(16, 16) fn seaInit(@builtin(global_invocation_id) g: vec3u) { let c = g.z; let i = g.x; let j = g.y; let mi = (N - i) % N; let mj = (N - j) % N; let m = gauss(c, mi, mj); h0[(c * N + j) * N + i] = vec4f(gauss(c, i, j), m.x, -m.y); }