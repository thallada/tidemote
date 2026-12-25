struct IceShow { k: f32, cells: u32, w: u32, h: u32 }
@group(0) @binding(0) var<storage, read_write> heat: array<atomic<u32>>;
@group(0) @binding(1) var<uniform> u: IceShow;
@group(0) @binding(2) var<storage, read_write> tiles: array<atomic<u32>>;
@compute @workgroup_size(64) fn iceShowMain(@builtin(global_invocation_id) gid: vec3u) { let c = gid.x; if (c >= u.cells) { return; } let ice = bitcast<f32>(atomicLoad(&heat[1572864u + c])); var s = mix(bitcast<f32>(atomicLoad(&heat[2097156u + c])), ice, u.k); if (ice == 0.0 && s < 0.002) { s = 0.0; } atomicStore(&heat[2097156u + c], bitcast<u32>(s)); if (s > 0.0) { atomicOr(&heat[2621444u], 1u); let t = min(vec2u((vec2f(f32(c % u.w), f32(c / u.w)) + 0.5) * 32.0 / vec2f(f32(u.w), f32(u.h))), vec2u(31u)); atomicOr(&tiles[t.y], 1u << t.x); } }