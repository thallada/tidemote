struct SeaU { casc: array<vec4f, 2>, sys: array<vec4f, 2>, wave: vec4f, clock: vec4f, shape: vec4f, seed: vec4u, lay: array<vec4u, 3>, }
@group(0) @binding(0) var<uniform> sea: SeaU;
@group(0) @binding(3) var seaOut: texture_storage_2d_array<rgba16float, write>;
@group(0) @binding(4) var mipIn: texture_2d_array<f32>;
@compute @workgroup_size(8, 8) fn seaMip(@builtin(global_invocation_id) g: vec3u) { let size = textureDimensions(seaOut); if (any(g.xy >= size)) { return; } let p = vec2i(g.xy * 2u); let layer = sea.lay[g.z].x; let c = i32(layer); let v = textureLoad(mipIn, p, c, 0) + textureLoad(mipIn, p + vec2i(1, 0), c, 0) + textureLoad(mipIn, p + vec2i(0, 1), c, 0) + textureLoad(mipIn, p + vec2i(1, 1), c, 0); textureStore(seaOut, g.xy, layer, v * 0.25); }