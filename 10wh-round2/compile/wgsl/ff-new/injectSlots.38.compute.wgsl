const MAXK = 1024u;
const FIRST_LIFE = 5u;
const NONE = 0xffffffffu;
const MAX_CELLS = 524288u;
const META_SLOT = 16u;
struct Sim { world: vec2f, grid: vec2u, count: u32, frame: u32, dt: f32, time: f32, season: f32, abio: f32, seed: u32, maxSpeed: f32, seedKinds: u32, pSilt: f32, wph0: f32, pHusk: f32, ambient: f32, wph1: f32, wph2: f32, wph3: f32, waves: array<vec4f, 4>, tide: array<vec4f, 4>, tidePh: vec4f, rock: vec4f, tick: u32, ticks: u32, tbg: f32, maxScan: u32, pond: vec4f, weather: vec4f, duck: vec4f, duckB: vec4f, drops: array<vec4f, 4>, hand: Hand, watch: vec4f, watchEv: vec4u, edgePh: vec4f, wraps: vec4u, }
struct Hand { lamp: vec4f, stage: vec4f, rod: vec4f, cut: vec4f, more: vec4f, ids: vec4u, suck: vec4f, needle: vec4f, wake: vec4f, eddies: array<vec4f, 20>, }
@group(0) @binding(0) var<uniform> sim: Sim;
@group(0) @binding(11) var<storage, read_write> ledger: array<atomic<u32>>;
const SPL_WORDS = 22529u;
const SPL_CAUSE = 1025u;
const SPL_NC = 8u;
fn splBase() -> u32 { return arrayLength(&ledger) - SPL_WORDS - HAND_WORDS - NOTE_WORDS - HEAT_ACC_WORDS; }
const HAND_WORDS = 38732u;
const H_IN = 4097u;
const H_SP = 4105u;
const H_OUT = 30473u;
fn handAt() -> u32 { return arrayLength(&ledger) - HAND_WORDS - NOTE_WORDS - HEAT_ACC_WORDS; }
const NOTE_WORDS = 16388u;
const HEAT_ACC_WORDS = 2u * MAX_CELLS + 4u + 64u;
fn pcg(v: u32) -> u32 { let s = v * 747796405u + 2891336453u; let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
fn claimed(a: u32, v: u32) -> bool { return atomicCompareExchangeWeak(&ledger[a], 0u, v).exchanged; }
fn claimSlot(k: u32) -> bool { if (!claimed(META_SLOT + k, 1u)) { return false; } let o = splBase() + SPL_CAUSE + k * SPL_NC; for (var c = 0u; c < SPL_NC; c++) { atomicStore(&ledger[o + c], 0u); } return true; }
fn allocSlot(s: ptr<function, u32>) -> u32 { for (var t = 0u; t < 12u; t++) { *s = pcg(*s); let k = FIRST_LIFE + (*s % (MAXK - FIRST_LIFE)); if (claimSlot(k)) { return k; } } return NONE; }
@group(0) @binding(23) var<storage, read_write> genomeWords: array<u32>;
const G_WORDS = 56u;
@compute @workgroup_size(64) fn injectSlots(@builtin(global_invocation_id) gid: vec3u) { let j = gid.x; let b = handAt(); if (j >= atomicLoad(&ledger[b + H_IN + 1u])) { return; } let o = b + H_SP + j * 58u; let want = atomicLoad(&ledger[o + 56u]); let stranger = atomicLoad(&ledger[o + 57u]) != 0u; let serial = atomicLoad(&ledger[o + 41u]); var slot = NONE; if (!stranger && want >= FIRST_LIFE && want < MAXK && genomeWords[want * G_WORDS + 41u] == serial) { let r = atomicCompareExchangeWeak(&ledger[META_SLOT + want], 0u, 1u); if (r.exchanged || r.old_value == 1u) { slot = want; } } if (slot == NONE) { var s = pcg(serial ^ sim.seed ^ (j * 7919u)); slot = allocSlot(&s); for (var k = FIRST_LIFE; slot == NONE && k < MAXK; k++) { if (claimSlot(k)) { slot = k; } } if (slot != NONE) { for (var w = 0u; w < G_WORDS; w++) { genomeWords[slot * G_WORDS + w] = atomicLoad(&ledger[o + w]); } if (stranger) { genomeWords[slot * G_WORDS + 40u] = 0u; genomeWords[slot * G_WORDS + 41u] = atomicAdd(&ledger[1], 1u) + 1u; genomeWords[slot * G_WORDS + 42u] = bitcast<u32>(sim.time); genomeWords[slot * G_WORDS + 43u] = 0u; } } } atomicStore(&ledger[b + H_OUT + 1u + j], slot); }