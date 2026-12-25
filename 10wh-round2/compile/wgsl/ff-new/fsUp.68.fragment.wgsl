diagnostic(off, derivative_uniformity);
@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var src: texture_2d<f32>;
struct VO { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
fn scene(uv: vec2f) -> vec3f { let t = textureSampleLevel(src, samp, uv, 0.0); return t.rgb / max(1.0, t.a); }
fn tap(uv: vec2f) -> vec3f { return scene(uv); }
@fragment fn fsUp(i: VO) -> @location(0) vec4f { let h = 0.5 / vec2f(textureDimensions(src)); var c = tap(i.uv + vec2f(-2.0 * h.x, 0.0)); c += tap(i.uv + vec2f(-h.x, h.y)) * 2.0; c += tap(i.uv + vec2f(0.0, 2.0 * h.y)); c += tap(i.uv + vec2f(h.x, h.y)) * 2.0; c += tap(i.uv + vec2f(2.0 * h.x, 0.0)); c += tap(i.uv + vec2f(h.x, -h.y)) * 2.0; c += tap(i.uv + vec2f(0.0, -2.0 * h.y)); c += tap(i.uv + vec2f(-h.x, -h.y)) * 2.0; return vec4f(c / 12.0, 0.0); }