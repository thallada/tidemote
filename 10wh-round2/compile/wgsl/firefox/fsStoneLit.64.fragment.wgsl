diagnostic(off, derivative_uniformity);
@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(12) var liveTex: texture_2d<f32>;
@group(0) @binding(16) var stoneCacheTex: texture_2d<f32>;
@group(0) @binding(17) var<uniform> stoneXf: vec4f;
struct VO { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
fn scene(uv: vec2f) -> vec3f { let t = textureSampleLevel(src, samp, uv, 0.0); return t.rgb / max(1.0, t.a); }
fn underCells(t: vec4f, st: vec3f, cells: f32) -> vec4f { return vec4f(t.rgb + st * (1.0 - min(1.0, t.a)) * max(1.0, t.a), t.a); }
fn overCells(t: vec4f, l: vec4f, st: vec3f, cells: f32) -> vec4f { let under = underCells(t, st, cells); if (l.a <= 0.0) { return under; } let a = max(1.0, t.a); return vec4f(mix(under.rgb / a, l.rgb / max(1.0, l.a), min(1.0, l.a)) * a, t.a); }
struct LitOut { @location(0) scene: vec4f, @location(1) pile: vec4f }
@fragment fn fsStoneLit(i: VO) -> LitOut { let cuv = i.uv * stoneXf.xy + stoneXf.zw; let cs = vec2f(textureDimensions(stoneCacheTex)); let pile = textureLoad(stoneCacheTex, vec2i(clamp(cuv * cs, vec2f(0.0), cs - 1.0)), 0).a; let t = textureLoad(src, vec2i(i.pos.xy), 0); let l = textureLoad(liveTex, vec2i(i.pos.xy), 0); let cells = cellShare(t, l); let lit = f32(l.a <= 0.0 && max(l.r, max(l.g, l.b)) > 1e-4); return LitOut(overCells(t, l, textureSampleLevel(stoneCacheTex, samp, cuv, 0.0).rgb, cells), vec4f(max(min(1.0, t.a), lit), 0.0, 0.0, pile)); }
fn lookL(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
fn cellShare(all: vec4f, live: vec4f) -> f32 { return clamp(lookL(live.rgb / max(1.0, live.a)) / max(lookL(all.rgb / max(1.0, all.a)), 1e-4), 0.0, 1.0); }