const MAX_CELLS = 524288u;
const SUMS_PER = 8u;
@group(0) @binding(6) var<storage, read_write> cellStart: array<u32>;
@group(0) @binding(7) var<storage, read_write> blockSums: array<u32>;
var<workgroup> sh: array<u32, 256>;
@compute @workgroup_size(256) fn scanSums(@builtin(local_invocation_index) l: u32) { let b = l * SUMS_PER; var s = 0u; for (var k = 0u; k < SUMS_PER; k++) { s += blockSums[b + k]; } sh[l] = s; workgroupBarrier(); for (var o = 1u; o < 256u; o = o << 1u) { var t = 0u; if (l >= o) { t = sh[l - o]; } workgroupBarrier(); sh[l] = sh[l] + t; workgroupBarrier(); } var ex = sh[l] - s; for (var k = 0u; k < SUMS_PER; k++) { let a = blockSums[b + k]; blockSums[b + k] = ex; ex += a; } if (l == 255u) { cellStart[MAX_CELLS] = sh[255]; } }