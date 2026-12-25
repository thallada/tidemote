const FIRST_LIFE = 5u;
const SILT = 0u;
const NONE = 0xffffffffu;
const MAX_CELLS = 524288u;
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
struct Sim { world: vec2f, grid: vec2u, count: u32, frame: u32, dt: f32, time: f32, season: f32, abio: f32, seed: u32, maxSpeed: f32, seedKinds: u32, pSilt: f32, wph0: f32, pHusk: f32, ambient: f32, wph1: f32, wph2: f32, wph3: f32, waves: array<vec4f, 4>, tide: array<vec4f, 4>, tidePh: vec4f, rock: vec4f, tick: u32, ticks: u32, tbg: f32, maxScan: u32, pond: vec4f, weather: vec4f, duck: vec4f, duckB: vec4f, drops: array<vec4f, 4>, hand: Hand, watch: vec4f, watchEv: vec4u, edgePh: vec4f, wraps: vec4u, }
struct Hand { lamp: vec4f, stage: vec4f, rod: vec4f, cut: vec4f, more: vec4f, ids: vec4u, suck: vec4f, needle: vec4f, wake: vec4f, eddies: array<vec4f, 20>, }
@group(0) @binding(0) var<uniform> sim: Sim;
@group(0) @binding(1) var<storage, read_write> parts: array<Particle>;
@group(0) @binding(9) var<storage, read_write> intent: array<vec4u>;
@group(0) @binding(11) var<storage, read_write> ledger: array<atomic<u32>>;
const HAND_WORDS = 38732u;
const PIPE_SP = 64u;
const H_IN = 4097u;
const H_CELLS = 7817u;
const H_IDS = 26249u;
const PIPE_IDS = 64u;
const H_OUT = 30473u;
const PIPE_MAX = 2048u;
fn handAt() -> u32 { return arrayLength(&ledger) - HAND_WORDS - NOTE_WORDS - HEAT_ACC_WORDS; }
const NOTE_WORDS = 16388u;
const HEAT_ACC_WORDS = 2u * MAX_CELLS + 4u + 64u;
fn pcg(v: u32) -> u32 { let s = v * 747796405u + 2891336453u; let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
fn rnd(s: ptr<function, u32>) -> f32 { *s = pcg(*s); return f32(*s >> 8u) / 16777216.0; }
fn wrapPos(p: vec2f) -> vec2f { return p - sim.world * floor(p / sim.world); }
fn take(raw: f32, skill: f32, fit: f32) -> f32 { return raw * min(0.8, skill * fit * 1.5); }
fn newId() -> u32 { var id = atomicAdd(&ledger[0], 1u); if (id == NONE) { id = atomicAdd(&ledger[0], 1u); } return id; }
@compute @workgroup_size(256) fn injectCells(@builtin(global_invocation_id) gid: vec3u) { let i = gid.x; if (i >= sim.count) { return; } var p = parts[i]; let b = handAt(); let ni = atomicLoad(&ledger[b + H_IN + 5u]); for (var q = 0u; q < ni; q++) { if (p.id == atomicLoad(&ledger[b + H_IDS + q]) && p.kind >= FIRST_LIFE) { atomicStore(&ledger[b + H_IDS + PIPE_IDS + q], i); } } if (p.kind != SILT) { return; } let n = atomicLoad(&ledger[b + H_IN]); let at = vec2f(bitcast<f32>(atomicLoad(&ledger[b + H_IN + 3u])), bitcast<f32>(atomicLoad(&ledger[b + H_IN + 4u]))); let take = bitcast<f32>(atomicLoad(&ledger[b + H_IN + 2u])); var s = pcg(p.id ^ pcg(sim.frame * 2654435761u + sim.seed)); if (rnd(&s) >= take) { return; } let k = atomicAdd(&ledger[b + H_OUT], 1u); if (k >= n) { return; } let c = b + H_CELLS + k * 9u; let slot = atomicLoad(&ledger[b + H_OUT + 1u + atomicLoad(&ledger[c])]); atomicStore(&ledger[b + H_OUT + 1u + PIPE_SP + k], select(i, NONE, slot == NONE)); if (slot == NONE) { return; } let w = array<f32, 6>(bitcast<f32>(atomicLoad(&ledger[c + 1u])), bitcast<f32>(atomicLoad(&ledger[c + 2u])), bitcast<f32>(atomicLoad(&ledger[c + 3u])), bitcast<f32>(atomicLoad(&ledger[c + 4u])), bitcast<f32>(atomicLoad(&ledger[c + 5u])), bitcast<f32>(atomicLoad(&ledger[c + 6u]))); p.pos = wrapPos(at + vec2f(w[0], w[1])); p.vel = vec2f(w[2], w[3]); p.kind = slot; p.energy = w[4]; p.age = w[5]; p.col = atomicLoad(&ledger[c + 7u]); p.info = atomicLoad(&ledger[c + 8u]); p.id = newId(); intent[i].z = NONE; intent[i].w = NONE; atomicStore(&ledger[b + H_OUT + 1u + PIPE_SP + PIPE_MAX + k], p.id); parts[i] = p; }