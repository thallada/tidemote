const FIRST_LIFE = 5u;
const SILT = 0u;
const HUSK = 2u;
const SIM_CLOCK = 32768.0;
fn clockDiff(a: f32, b: f32) -> f32 { let d = a - b; return d - SIM_CLOCK * round(d / SIM_CLOCK); }
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
struct Genome { sig: array<vec4u, 3>, dev: vec4u, radius: f32, beta: f32, force: f32, drag: f32, metab: f32, lifespan: f32, reproE: f32, share: f32, dGlint: f32, dHusk: f32, dFlesh: f32, mutRate: f32, hue: f32, sat: f32, lum: f32, size: f32, shape: f32, pulse: f32, roleHue: f32, advect: f32, swim: f32, align: f32, photo: f32, col: u32, parent: u32, serial: u32, born: f32, depth: u32, adhesion: f32, calcify: f32, topt: f32, tol: f32, beat: vec4f, tail: vec4f, }
fn eventIn(p: Particle, code: u32, window: f32, slack: f32) -> bool { let early = select(code == 3u && (p.kind == HUSK || p.kind == SILT), code == 9u, p.kind >= FIRST_LIFE); return p.age < window + select(-slack, slack, early); }
struct SurveyU { grid: vec2u, tiles: vec2u, tile: u32, now: f32, window: f32, adhMin: f32, slack: f32 }
@group(0) @binding(0) var<uniform> su: SurveyU;
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
@group(0) @binding(2) var<storage, read> genomes: array<Genome>;
@group(0) @binding(3) var<storage, read> cellStart: array<u32>;
@group(0) @binding(4) var<storage, read_write> sout: array<atomic<u32>>;
@compute @workgroup_size(64) fn surveyMain(@builtin(global_invocation_id) gid: vec3u) { let c = gid.x; if (c >= su.grid.x * su.grid.y) { return; } var n = array<u32, 10>(); var mask = 0u; for (var i = cellStart[c]; i < cellStart[c + 1u]; i++) { let p = parts[i]; let code = p.info & 15u; let recent = eventIn(p, code, su.window, su.slack); if (p.kind >= FIRST_LIFE) { let g = genomes[p.kind]; n[0] += 1u; if (g.adhesion > su.adhMin) { n[1] += 1u; } n[8] += u32(min(length(p.vel), 50.0) * 100.0); mask |= 1u << (p.kind & 31u); if (recent && code == 9u) { n[2] += 1u; if (g.depth > 0u && abs(clockDiff(g.born, su.now - p.age)) < 0.05) { n[3] += 1u; } } else if (recent && code == 8u) { n[4] += 1u; } } else if (p.kind == HUSK && recent) { if (code == 1u || code == 2u) { n[5] += 1u; } else if (code == 3u) { n[6] += 1u; } } else if (p.kind == SILT && recent && code == 3u) { n[6] += 1u; } } let t = min(vec2u(c % su.grid.x, c / su.grid.x) / su.tile, su.tiles - 1u); let o = (t.y * su.tiles.x + t.x) * 10u; for (var k = 0u; k < 10u; k++) { if (k == 7u) { if (mask != 0u) { atomicOr(&sout[o + 7u], mask); } } else if (n[k] != 0u) { atomicAdd(&sout[o + k], n[k]); } } }