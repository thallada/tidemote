diagnostic(off, derivative_uniformity);
const SPRITE_COVER = 0.7;
fn spriteFalloff(uv: vec2f, shape: u32) -> f32 { let d2 = dot(uv, uv); if (d2 >= 1.0) { return 0.0; } if (shape < 12u) { let t = max(0.0, 1.0 - d2 / 0.7225); return t * t / 0.7225; } switch (shape) { case 12u: { let t = (sqrt(d2) - 0.62) / 0.2; return exp(-t * t); } case 13u: { let a = abs(uv); let t = max(0.0, 1.0 - a.x * a.y * 40.0 - d2 * 0.7); return t * t * (1.0 - d2); } default: { let t = 1.0 - d2; return t * t; } } }
struct SmallPO { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) col: vec3f, @location(2) @interpolate(flat) shape: u32 }
@fragment fn fsPointSmall(i: SmallPO) -> PointOut { let far = spriteFalloff(i.uv, i.shape & 255u); let c = vec4f(i.col * far, far * SPRITE_COVER); return PointOut(c, c * f32((i.shape & 256u) != 0u)); }
struct PointOut { @location(0) all: vec4f, @location(1) live: vec4f }