const NONE = 0xffffffffu;
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
const LIFE_WG = 128u;
struct Sim { world: vec2f, grid: vec2u, count: u32, frame: u32, dt: f32, time: f32, season: f32, abio: f32, seed: u32, maxSpeed: f32, seedKinds: u32, pSilt: f32, wph0: f32, pHusk: f32, ambient: f32, wph1: f32, wph2: f32, wph3: f32, waves: array<vec4f, 4>, tide: array<vec4f, 4>, tidePh: vec4f, rock: vec4f, tick: u32, ticks: u32, tbg: f32, maxScan: u32, pond: vec4f, weather: vec4f, duck: vec4f, duckB: vec4f, drops: array<vec4f, 4>, hand: Hand, watch: vec4f, watchEv: vec4u, edgePh: vec4f, wraps: vec4u, }
struct Hand { lamp: vec4f, stage: vec4f, rod: vec4f, cut: vec4f, more: vec4f, ids: vec4u, suck: vec4f, needle: vec4f, wake: vec4f, eddies: array<vec4f, 20>, }
@group(0) @binding(0) var<uniform> sim: Sim;
@group(0) @binding(2) var<storage, read_write> sortedFull: array<Particle>;
@group(0) @binding(12) var<storage, read_write> livingList: array<u32>;
@group(0) @binding(20) var<storage, read_write> bondsAt: array<atomic<u32>>;
const BACK = 6u;
const BW = 9u;
@compute @workgroup_size(LIFE_WG) fn bondBackMain(@builtin(global_invocation_id) gid: vec3u) { let i = livingList[gid.x]; if (i == NONE) { return; } let k = sortedFull[i].kind; let b = vec2u(atomicLoad(&bondsAt[i * BW]), atomicLoad(&bondsAt[i * BW + 1u])); for (var s = 0u; s < 2u; s++) { let j = b[s]; if (j < sim.count && j != i && sortedFull[j].kind == k && atomicLoad(&bondsAt[j * BW]) != i && atomicLoad(&bondsAt[j * BW + 1u]) != i) { let c = atomicAdd(&bondsAt[j * BW + 2u], 1u); if (c < BACK) { atomicStore(&bondsAt[j * BW + 3u + c], i); } } } }