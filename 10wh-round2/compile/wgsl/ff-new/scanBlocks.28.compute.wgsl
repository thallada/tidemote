const MAX_CELLS = 524288u;
@group(0) @binding(5) var<storage, read> countsP: array<u32>;
@group(0) @binding(6) var<storage, read_write> cellStart: array<u32>;
@group(0) @binding(7) var<storage, read_write> blockSums: array<u32>;
const LIVE_AT = MAX_CELLS + 1u;
var<workgroup> sh: array<u32, 256>;
@compute @workgroup_size(256) fn scanBlocks(@builtin(local_invocation_index) l: u32, @builtin(workgroup_id) wg: vec3u) { let g = wg.x * 256u + l; let v = countsP[g] + countsP[MAX_CELLS + g]; cellStart[LIVE_AT + g] = countsP[MAX_CELLS + g]; sh[l] = v; workgroupBarrier(); for (var o = 1u; o < 256u; o = o << 1u) { var t = 0u; if (l >= o) { t = sh[l - o]; } workgroupBarrier(); sh[l] = sh[l] + t; workgroupBarrier(); } cellStart[g] = sh[l] - v; if (l == 255u) { blockSums[wg.x] = sh[l]; } }