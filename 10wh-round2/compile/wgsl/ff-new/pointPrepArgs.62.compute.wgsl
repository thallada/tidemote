diagnostic(off, derivative_uniformity);
@group(0) @binding(16) var<storage, read> quadR: array<u32>;
@group(0) @binding(40) var<storage, read_write> prepArgsW: array<u32, 8>;
@compute @workgroup_size(1) fn pointPrepArgs() { let nFull = quadR[52]; let nBare = quadR[53]; prepArgsW[0] = (nFull + 63u) / 64u; prepArgsW[1] = 1u; prepArgsW[2] = 1u; prepArgsW[3] = 0u; prepArgsW[4] = (nBare + 63u) / 64u; prepArgsW[5] = 1u; prepArgsW[6] = 1u; prepArgsW[7] = 0u; }