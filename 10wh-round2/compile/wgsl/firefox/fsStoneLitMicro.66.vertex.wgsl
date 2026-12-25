diagnostic(off, derivative_uniformity);
struct VO { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex fn vsFull(@builtin(vertex_index) vi: u32) -> VO { let uv = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u)); var o: VO; o.pos = vec4f(uv * 2.0 - 1.0, 0.0, 1.0); o.uv = vec2f(uv.x, 1.0 - uv.y); return o; }