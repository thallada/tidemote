struct WatchU { count: u32, n: u32, grid: vec2u, ids: array<vec4u, 8>, near: array<vec4f, 32> }
struct WatchOut { at: array<vec4f, 32>, found: array<u32, 32> }
@group(0) @binding(0) var<uniform> wu: WatchU;
@group(0) @binding(2) var<storage, read_write> wout: WatchOut;
@group(0) @binding(4) var<storage, read_write> fallback: array<u32, 3>;
@compute @workgroup_size(1) fn watchArgs() { var all = true; for (var k = 0u; k < wu.n; k++) { all = all && wout.found[k] == 1u; } fallback = array<u32, 3>(select((wu.count + 255u) / 256u, 0u, all), 1u, 1u); }