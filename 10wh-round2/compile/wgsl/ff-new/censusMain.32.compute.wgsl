const MAXK = 1024u;
const FIRST_LIFE = 5u;
const NONE = 0xffffffffu;
const META_SLOT = 16u;
const META_POP = 1040u;
const LIFE_WG = 128u;
@group(0) @binding(11) var<storage, read_write> ledger: array<atomic<u32>>;
@group(0) @binding(12) var<storage, read_write> livingList: array<u32>;
@group(0) @binding(13) var<storage, read_write> frameCtr: array<atomic<u32>, 12>;
@compute @workgroup_size(256) fn censusMain(@builtin(global_invocation_id) gid: vec3u) { let s = gid.x; let n = atomicLoad(&frameCtr[0]); if (s >= FIRST_LIFE && s < MAXK) { if (atomicLoad(&ledger[META_SLOT + s]) == 1u && atomicLoad(&ledger[META_POP + s]) == 0u) { atomicStore(&ledger[META_SLOT + s], 0u); atomicAdd(&ledger[8], 1u); } } let padded = (n + LIFE_WG - 1u) / LIFE_WG * LIFE_WG; if (s < LIFE_WG && n + s < padded) { livingList[n + s] = NONE; } if (s == 0u) { atomicStore(&frameCtr[1], (n + LIFE_WG - 1u) / LIFE_WG); atomicStore(&frameCtr[2], 1u); atomicStore(&frameCtr[3], 1u); atomicStore(&frameCtr[4], 4u); atomicStore(&frameCtr[5], n); atomicStore(&frameCtr[6], 0u); atomicStore(&frameCtr[7], 0u); atomicStore(&frameCtr[8], 4u); atomicStore(&frameCtr[10], 0u); atomicStore(&frameCtr[11], 0u); } }