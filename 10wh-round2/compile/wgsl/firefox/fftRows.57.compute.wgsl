const N = 256u;
const BITS = 8u;
const TAU = 6.283185307;
struct SeaU { casc: array<vec4f, 2>, sys: array<vec4f, 2>, wave: vec4f, clock: vec4f, shape: vec4f, seed: vec4u, lay: array<vec4u, 3>, }
@group(0) @binding(0) var<uniform> sea: SeaU;
@group(0) @binding(2) var<storage, read_write> work: array<vec4f>;
fn bandAt(t: u32, f: u32) -> u32 { return select(t, t + N - (2u * f + 1u), t > f); }
fn cmul(a: vec2f, b: vec2f) -> vec2f { return vec2f(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
var<workgroup> line: array<vec4f, 256>;
fn fftLine(t: u32) { for (var s = 0u; s < BITS; s++) { workgroupBarrier(); let half = 1u << s; let pos = t & (half - 1u); let i0 = ((t >> s) << (s + 1u)) + pos; let i1 = i0 + half; let a = TAU * f32(pos) / f32(half * 2u); let w = vec2f(cos(a), sin(a)); let u = line[i0]; let v = line[i1]; let vw = vec4f(cmul(v.xy, w), cmul(v.zw, w)); line[i0] = u + vw; line[i1] = u - vw; } workgroupBarrier(); }
fn rev(i: u32) -> u32 { return reverseBits(i) >> (32u - BITS); }
@compute @workgroup_size(128) fn fftRows(@builtin(local_invocation_id) l: vec3u, @builtin(workgroup_id) wg: vec3u) { let lay = sea.lay[wg.y]; if (wg.x > 2u * lay.z) { return; } let t = l.x; let base = (lay.x * N + bandAt(wg.x, lay.z)) * N; line[rev(t)] = work[base + t]; line[rev(t + N / 2u)] = work[base + t + N / 2u]; fftLine(t); work[base + t] = line[t]; work[base + t + N / 2u] = line[t + N / 2u]; }