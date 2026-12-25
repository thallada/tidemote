diagnostic(off, derivative_uniformity);
struct Loupe { center: vec2f, radius: f32, strength: f32, res: vec2f, ppu: f32, p1: f32 }
@group(0) @binding(4) var<uniform> loupe: Loupe;
struct LV { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex fn vsLoupe(@builtin(vertex_index) vi: u32) -> LV { let corners = array<vec2f, 6>(vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0), vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0)); let c = corners[vi]; let rr = loupe.radius * 1.2 + 4.0; let px = loupe.center + c * rr; var o: LV; o.pos = vec4f(px.x / loupe.res.x * 2.0 - 1.0, 1.0 - px.y / loupe.res.y * 2.0, 0.0, 1.0); o.uv = c * rr / loupe.radius; return o; }