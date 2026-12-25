const FIRST_LIFE = 5u;
const SILT = 0u;
const HUSK = 2u;
const LITTER = 0x8000u;
const CYST = 14u;
const WOKE = 15u;
const STONE = 3u;
const FRAMBOID = 4u;
const CALCIFIED = 14u;
const NONE = 0xffffffffu;
const SIM_CLOCK = 32768.0;
fn clockDiff(a: f32, b: f32) -> f32 { let d = a - b; return d - SIM_CLOCK * round(d / SIM_CLOCK); }
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
struct Genome { sig: array<vec4u, 3>, dev: vec4u, radius: f32, beta: f32, force: f32, drag: f32, metab: f32, lifespan: f32, reproE: f32, share: f32, dGlint: f32, dHusk: f32, dFlesh: f32, mutRate: f32, hue: f32, sat: f32, lum: f32, size: f32, shape: f32, pulse: f32, roleHue: f32, advect: f32, swim: f32, align: f32, photo: f32, col: u32, parent: u32, serial: u32, born: f32, depth: u32, adhesion: f32, calcify: f32, topt: f32, tol: f32, beat: vec4f, tail: vec4f, }
const JELLY_TORN = 1u << 30u;
const JELLY_PIERCED = 1u << 31u;
const JELLY_FAST = 8.0;
const TEAR_FAST = 24u;
const JELLY_CLOCK = 2.0;
fn tearSecs(c: u32, frac: f32) -> f32 { return select(f32(TEAR_FAST) / JELLY_FAST + (f32(c) - f32(TEAR_FAST) + frac) / JELLY_CLOCK, (f32(c) + frac) / JELLY_FAST, c < TEAR_FAST); }
fn sheathOf(g: Genome) -> bool { return g.photo > 0.55 && g.tail.w >= 0.5; }
fn pcgHash(v: u32) -> u32 { let s = v * 747796405u + 2891336453u; let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
fn genOf(info: u32) -> u32 { return (info >> 16u) & 255u; }
fn thermoOf(g: Genome) -> f32 { return f32(g.dev.w & 255u) / 255.0; }
struct Thermal { perf: f32, stress: f32, x: f32, torpid: bool }
fn thermalState(g: Genome, t: f32, specBonus: f32, torporAt: f32, flat: f32, warm: f32) -> Thermal { let x = (t - g.topt) / max(g.tol, 0.5); let peak = 1.0 + specBonus * (1.0 - clamp((g.tol - 2.0) / 13.0, 0.0, 1.0)); let y = select(min(x + flat, 0.0), max(x - flat, 0.0) / warm, x > 0.0); let torpid = x < -torporAt; return Thermal(select(peak * exp(-y * y), 0.0, torpid), smoothstep(0.3, 0.9, abs(x)), x, torpid); }
fn eventIn(p: Particle, code: u32, window: f32, slack: f32) -> bool { let early = select(code == 3u && (p.kind == HUSK || p.kind == SILT), code == 9u, p.kind >= FIRST_LIFE); return p.age < window + select(-slack, slack, early); }
struct ListenU { center: vec2f, half: vec2f, world: vec2f, count: u32, seed: u32, now: f32, window: f32, vscale: f32, selKind: u32, keep: array<vec4f, 4>, slack: f32, level: f32, p0: f32, p1: f32, }
@group(0) @binding(0) var<uniform> lu: ListenU;
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
@group(0) @binding(2) var<storage, read> genomes: array<Genome>;
@group(0) @binding(3) var<storage, read_write> lout: array<atomic<u32>>;
@group(0) @binding(4) var<storage, read> heatField: array<f32>;
@group(0) @binding(5) var<storage, read> intent: array<vec4u>;
fn blockAt(base: u32, p: vec2f) -> f32 { let g = vec2i(lu.world); let u = p - 0.5; let i = vec2i(floor(u)); let t = u - floor(u); let x0 = ((i.x % g.x) + g.x) % g.x; let x1 = (x0 + 1) % g.x; let y0 = ((i.y % g.y) + g.y) % g.y; let y1 = (y0 + 1) % g.y; let row0 = base + u32(y0 * g.x); let row1 = base + u32(y1 * g.x); return mix(mix(heatField[row0 + u32(x0)], heatField[row0 + u32(x1)], t.x), mix(heatField[row1 + u32(x0)], heatField[row1 + u32(x1)], t.x), t.y); }
fn waterTempAt(p: vec2f) -> f32 { return blockAt(0u, p); }
fn iceAt(p: vec2f) -> f32 { return blockAt(1572864u, p); }
var<workgroup> wc: array<atomic<u32>, 48>;
@compute @workgroup_size(256) fn listenMain(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_index) l: u32) { if (l < 48u) { atomicStore(&wc[l], 0u); } workgroupBarrier(); let i = gid.x; if (i < lu.count) { let p = parts[i]; var d = p.pos - lu.center; d -= lu.world * round(d / lu.world); let inView = abs(d.x) <= lu.half.x && abs(d.y) <= lu.half.y; let life = p.kind >= FIRST_LIFE; let speed = length(p.vel); let code = p.info & 15u; if (life) { atomicAdd(&wc[32], 1u); atomicAdd(&wc[33], u32(min(speed, 50.0) * 1000.0)); } if (inView) { atomicAdd(&wc[34], 1u); if (life) { atomicAdd(&wc[30], 1u); atomicAdd(&wc[31], u32(min(speed, 50.0) * 1000.0)); } else if (p.kind == STONE) { atomicAdd(&wc[41], 1u); } else if (p.kind == HUSK) { atomicAdd(&wc[45], 1u); } else if (p.kind == SILT) { atomicAdd(&wc[46], 1u); } else if (p.kind == FRAMBOID) { atomicAdd(&wc[47], 1u); } if (iceAt(p.pos) > 0.3) { atomicAdd(&wc[43], 1u); } } var t = NONE; var isJellyPop = false; if (life) { let g = genomes[p.kind]; let isJelly = sheathOf(g) && g.dev.x < 0x80000000u; if (inView) { if (code == CYST) { atomicAdd(&wc[36], 1u); } else { let it = intent[i]; let warmth = (waterTempAt(p.pos) + 4.0 * thermoOf(g) * (1.0 + 0.5 * (f32(it.z != NONE) + f32(it.w != NONE && it.w != it.z)))); let th = thermalState(g, warmth, 0.25, 1.25, 0.5, 0.6); if (th.torpid) { atomicAdd(&wc[37], 1u); } else { t = 15u; if (th.x > 0.6) { atomicAdd(&wc[38], 1u); } if (g.photo > 0.4) { atomicAdd(&wc[39], 1u); atomicAdd(&wc[44], u32(clamp(p.energy / max(g.reproE, 1e-4), 0.0, 1.5) * 100.0)); } } if (it.z != NONE || it.w != NONE) { atomicAdd(&wc[40], 1u); } if (isJelly && (p.info & JELLY_TORN) == 0u) { atomicAdd(&wc[42], 1u); } } } if (isJelly && (p.info & (JELLY_TORN | JELLY_PIERCED)) == (JELLY_TORN | JELLY_PIERCED)) { let tc = genOf(p.info); let dtTicks = u32(max(0.0, floor(lu.now * JELLY_FAST) - floor((lu.now - lu.window) * JELLY_FAST))); if (tc < TEAR_FAST && tc <= dtTicks) { isJellyPop = true; } } } if (eventIn(p, code, lu.window, lu.slack)) { if (life) { if (code == 9u) { t = 0u; let g = genomes[p.kind]; if (g.depth > 0u && abs(clockDiff(g.born, lu.now - p.age)) < 0.05) { t = 1u; } } else if (code == 8u) { t = 2u; } else if (code == WOKE) { t = 7u; } else if (code == CYST) { t = 14u; } } else if (p.kind == HUSK) { if (code == 10u) { t = 10u; } else if (code == 2u) { t = 4u; } else if (code == 3u) { t = select(5u, 9u, (p.info & LITTER) != 0u); } else if (code == 1u) { let cold = iceAt(p.pos) > 0.1 || waterTempAt(p.pos) <= 1.5; t = select(select(3u, 12u, lu.level < 0.99 && speed < 0.015), 11u, cold); } } else if (p.kind == SILT) { if (code == 3u) { t = 6u; } else if (code == 7u || code == 13u) { t = 13u; } } else if (p.kind == STONE && code == CALCIFIED) { t = 13u; } } if (isJellyPop) { t = 8u; } if (t != NONE) { if (t < 15u) { atomicAdd(&wc[select(15u + t, t, inView)], 1u); } var keep = lu.keep[t / 4u][t % 4u]; if (t == 15u && p.kind == lu.selKind) { keep = 1.0; } if (inView && f32(pcgHash(p.id ^ pcgHash(lu.seed + t)) >> 8u) / 16777216.0 < keep) { let r = atomicAdd(&lout[35], 1u); if (r < 512u) { let o = 64u + r * 6u; let uv = clamp(d / lu.half * 0.5 + 0.5, vec2f(0.0), vec2f(1.0)); let roleBits = select((p.info >> 4u) & 3u, select(0u, 1u, code == 13u), t == 13u && p.kind == SILT); atomicStore(&lout[o], t | ((p.kind & 1023u) << 4u) | (roleBits << 14u) | ((p.id & 255u) << 16u) | (u32(clamp(speed / lu.vscale, 0.0, 1.0) * 255.0) << 24u)); atomicStore(&lout[o + 1u], pack2x16unorm(uv)); let reproE = max(genomes[p.kind].reproE, 1e-4); let val = select(select(p.age, clamp(p.energy / reproE, 0.0, 1.5), t == 15u), tearSecs(genOf(p.info), fract(lu.now * JELLY_FAST)), t == 8u); atomicStore(&lout[o + 2u], bitcast<u32>(val)); atomicStore(&lout[o + 3u], p.col); atomicStore(&lout[o + 4u], pack2x16float(p.vel)); atomicStore(&lout[o + 5u], p.id); } } } } workgroupBarrier(); if (l < 48u && l != 35u) { let v = atomicLoad(&wc[l]); if (v > 0u) { atomicAdd(&lout[l], v); } } }