diagnostic(off, derivative_uniformity);
struct LO { @builtin(position) pos: vec4f, @location(0) col: vec3f }
@fragment fn fsLine(i: LO) -> @location(0) vec4f { return vec4f(i.col, 0.0); }