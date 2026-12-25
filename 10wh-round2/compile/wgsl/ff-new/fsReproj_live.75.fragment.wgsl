diagnostic(off, derivative_uniformity);
struct Reproj { scale: vec2f, shift: vec2f, k: f32, p0: f32, p1: f32, p2: f32, norm: f32, sq: f32, q1: f32, q2: f32 }
@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(5) var<uniform> rp: Reproj;
struct VO { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
fn reprojLoad(p: vec2i, lim: vec2i) -> vec4f { return max(textureLoad(src, clamp(p, vec2i(0), lim), 0), vec4f(0.0)); }
fn bilerp4(a: vec4f, b: vec4f, c: vec4f, d: vec4f, f: vec2f) -> vec4f { return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
fn reprojTap(u: vec2f) -> vec4f { if (rp.norm <= 0.0) { return textureSampleLevel(src, samp, u, 0.0); } let d = vec2f(textureDimensions(src)); let lim = vec2i(d) - 1; let p = u * d - 0.5; let i0 = vec2i(floor(p)); let f = p - vec2f(i0); let v00 = reprojLoad(i0, lim); let v10 = reprojLoad(i0 + vec2i(1, 0), lim); let v01 = reprojLoad(i0 + vec2i(0, 1), lim); let v11 = reprojLoad(i0 + vec2i(1, 1), lim); let n00 = v00 / max(1.0, v00.a); let n10 = v10 / max(1.0, v10.a); let n01 = v01 / max(1.0, v01.a); let n11 = v11 / max(1.0, v11.a); var res = bilerp4(n00, n10, n01, n11, f); if (rp.sq > 0.0) { let sq = bilerp4(sqrt(n00), sqrt(n10), sqrt(n01), sqrt(n11), f); res = mix(res, sq * sq, rp.sq); } if (rp.norm < 1.0) { res = mix(bilerp4(v00, v10, v01, v11, f), res, rp.norm); } return res; }
@fragment fn fsReproj(i: VO) -> @location(0) vec4f { let u = (i.uv - 0.5) * rp.scale + 0.5 + rp.shift; if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) { return vec4f(0.0); } return reprojTap(u) * rp.k; }