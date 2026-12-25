const LIFE_WG = 128u;
@group(0) @binding(26) var<storage, read_write> subL: array<atomic<u32>>;
@group(0) @binding(27) var<storage, read_write> subArgs: array<u32, 3>;
@compute @workgroup_size(1) fn bodyArgs() { subArgs = array<u32, 3>((atomicLoad(&subL[0]) + LIFE_WG - 1u) / LIFE_WG, 1u, 1u); }