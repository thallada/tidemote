const FIRST_LIFE = 5u;
const MAX_CELLS = 524288u;
const TAU = 6.28318530718;
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
struct Sim { world: vec2f, grid: vec2u, count: u32, frame: u32, dt: f32, time: f32, season: f32, abio: f32, seed: u32, maxSpeed: f32, seedKinds: u32, pSilt: f32, wph0: f32, pHusk: f32, ambient: f32, wph1: f32, wph2: f32, wph3: f32, waves: array<vec4f, 4>, tide: array<vec4f, 4>, tidePh: vec4f, rock: vec4f, tick: u32, ticks: u32, tbg: f32, maxScan: u32, pond: vec4f, weather: vec4f, duck: vec4f, duckB: vec4f, drops: array<vec4f, 4>, hand: Hand, watch: vec4f, watchEv: vec4u, edgePh: vec4f, wraps: vec4u, }
struct Hand { lamp: vec4f, stage: vec4f, rod: vec4f, cut: vec4f, more: vec4f, ids: vec4u, suck: vec4f, needle: vec4f, wake: vec4f, eddies: array<vec4f, 20>, }
@group(0) @binding(0) var<uniform> sim: Sim;
@group(0) @binding(1) var<storage, read_write> parts: array<Particle>;
@group(0) @binding(11) var<storage, read_write> ledger: array<atomic<u32>>;
const SPL_WORDS = 22529u;
const SPL_RANGE = 17409u;
fn splBase() -> u32 { return arrayLength(&ledger) - SPL_WORDS - HAND_WORDS - NOTE_WORDS - HEAT_ACC_WORDS; }
const HAND_WORDS = 38732u;
const NOTE_WORDS = 16388u;
const HEAT_ACC_WORDS = 2u * MAX_CELLS + 4u + 64u;
@compute @workgroup_size(256) fn rangeMain(@builtin(global_invocation_id) gid: vec3u) { let stride = max(1u, (sim.count + 32767u) / 32768u); let i = gid.x * stride + sim.frame % stride; if (i >= sim.count) { return; } let p = parts[i]; if (p.kind < FIRST_LIFE) { return; } let a = p.pos / sim.world * TAU; let o = splBase() + SPL_RANGE + p.kind * 5u; atomicAdd(&ledger[o], u32((cos(a.x) + 1.0) * 127.0 + 0.5)); atomicAdd(&ledger[o + 1u], u32((sin(a.x) + 1.0) * 127.0 + 0.5)); atomicAdd(&ledger[o + 2u], u32((cos(a.y) + 1.0) * 127.0 + 0.5)); atomicAdd(&ledger[o + 3u], u32((sin(a.y) + 1.0) * 127.0 + 0.5)); atomicAdd(&ledger[o + 4u], 1u); }