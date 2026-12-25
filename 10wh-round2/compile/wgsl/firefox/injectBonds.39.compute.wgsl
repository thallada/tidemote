const NONE = 0xffffffffu;
const MAX_CELLS = 524288u;
@group(0) @binding(9) var<storage, read_write> intent: array<vec4u>;
@group(0) @binding(11) var<storage, read_write> ledger: array<atomic<u32>>;
const HAND_WORDS = 38732u;
const PIPE_SP = 64u;
const H_IN = 4097u;
const H_IDS = 26249u;
const PIPE_IDS = 64u;
const PIPE_EARLIER = 16384u;
const H_LINKS = 26377u;
const H_OUT = 30473u;
fn handAt() -> u32 { return arrayLength(&ledger) - HAND_WORDS - NOTE_WORDS - HEAT_ACC_WORDS; }
const NOTE_WORDS = 16388u;
const HEAT_ACC_WORDS = 2u * MAX_CELLS + 4u + 64u;
fn injectEnd(b: u32, r: u32, n: u32) -> u32 { if (r < PIPE_EARLIER) { return select(NONE, atomicLoad(&ledger[b + H_OUT + 1u + PIPE_SP + r]), r < n); } let q = r - PIPE_EARLIER; return select(NONE, atomicLoad(&ledger[b + H_IDS + PIPE_IDS + q]), q < atomicLoad(&ledger[b + H_IN + 5u])); }
@compute @workgroup_size(64) fn injectBonds(@builtin(global_invocation_id) gid: vec3u) { let k = gid.x; let b = handAt(); if (k >= atomicLoad(&ledger[b + H_IN + 6u])) { return; } let n = min(atomicLoad(&ledger[b + H_IN]), atomicLoad(&ledger[b + H_OUT])); let l = atomicLoad(&ledger[b + H_LINKS + k]); let a = injectEnd(b, l & 0x7fffu, n); let o = injectEnd(b, (l >> 15u) & 0x7fffu, n); if (a == NONE || o == NONE || a == o) { return; } intent[a][2u + ((l >> 30u) & 1u)] = o; }