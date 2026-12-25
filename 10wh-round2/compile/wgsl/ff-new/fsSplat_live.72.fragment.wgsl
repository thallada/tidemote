diagnostic(off, derivative_uniformity);
struct View { cam: vec2f, world: vec2f, res: vec2f, ppu: f32, pointSize: f32, pointGain: f32, lineGain: f32, linkR: f32, time: f32, selId: u32, matterGain: f32, focusOn: u32, roleMask: u32, stateMode: u32, mute: f32, memberKind: u32, memberN: u32, detail: u32, culled: u32, splat: f32, tightFrom: f32, level: f32, flags: u32, interiorFrom: f32, tightSpan: f32, tide: array<vec4f, 4>, tidePh: vec4f, sun: vec4f, lamp: vec4f, crumble: array<vec4f, 4>, bond: f32, jellyStamp: u32, jellyCols: u32, wraps: u32, needle: vec4f, simT: f32, shownLag: f32, anim: f32, simRec: f32, }
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(14) var<storage, read> splatR: array<u32>;
const SPLAT_FIX = 4096.0;
@fragment fn fsSplat(@builtin(position) at: vec4f) -> PointOut { let q = (u32(at.y) * u32(view.res.x) + u32(at.x)) * 5u; let c = vec4f(f32(splatR[q]), f32(splatR[q + 1u]), f32(splatR[q + 2u]), f32(splatR[q + 3u])) / SPLAT_FIX; let share = clamp(f32(splatR[q + 4u]) / max(f32(splatR[q + 3u]), 1.0), 0.0, 1.0); return PointOut(c, c * share); }
struct PointOut { @location(0) all: vec4f, @location(1) live: vec4f }