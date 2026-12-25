diagnostic(off, derivative_uniformity);
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
struct View { cam: vec2f, world: vec2f, res: vec2f, ppu: f32, pointSize: f32, pointGain: f32, lineGain: f32, linkR: f32, time: f32, selId: u32, matterGain: f32, focusOn: u32, roleMask: u32, stateMode: u32, mute: f32, memberKind: u32, memberN: u32, detail: u32, culled: u32, splat: f32, tightFrom: f32, level: f32, flags: u32, interiorFrom: f32, tightSpan: f32, tide: array<vec4f, 4>, tidePh: vec4f, sun: vec4f, lamp: vec4f, crumble: array<vec4f, 4>, bond: f32, jellyStamp: u32, jellyCols: u32, wraps: u32, needle: vec4f, simT: f32, shownLag: f32, anim: f32, simRec: f32, }
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
@group(0) @binding(16) var<storage, read> quadR: array<u32>;
override REC_LIST: u32 = 0u;
const QUAD_HEAD = 56u;
fn toClip(px: vec2f) -> vec4f { return vec4f(px.x / (view.res.x * 0.5), -px.y / (view.res.y * 0.5), 0.0, 1.0); }
struct PointRec { quad: vec4f, colPad: vec4f, geom: vec4f, morph: vec4f, squash: vec4f, jelly: vec4f, tile: vec4f, neck: vec4f, fx: vec4f, bonds0: vec4u, bonds1: vec4u, contacts0: vec4u, contacts1: vec4u, }
@group(0) @binding(39) var<storage, read> pointRecR: array<PointRec>;
struct RecPO { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) rec: u32, }
@vertex fn vsPointRec(@builtin(vertex_index) vi: u32, @builtin(instance_index) inst: u32) -> RecPO { let n = arrayLength(&parts); let recCap = arrayLength(&pointRecR); let recSlot = quadR[QUAD_HEAD + n + recCap + REC_LIST * recCap + inst]; let q = pointRecR[recSlot].quad; let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0; var o: RecPO; o.pos = toClip(q.xy + corner * q.z); o.uv = corner * q.w; o.rec = recSlot; return o; }