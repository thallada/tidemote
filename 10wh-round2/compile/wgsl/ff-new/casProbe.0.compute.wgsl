@group(0) @binding(0) var<storage, read_write> w: array<atomic<u32>>;
@compute @workgroup_size(1) fn main() { if (atomicCompareExchangeWeak(&w[0], 0u, 1u).exchanged) { atomicAdd(&w[1], 1u); } }