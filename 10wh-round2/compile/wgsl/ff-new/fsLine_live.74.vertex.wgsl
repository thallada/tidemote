diagnostic(off, derivative_uniformity);
const FIRST_LIFE = 5u;
const NONE = 0xffffffffu;
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
struct Genome { sig: array<vec4u, 3>, dev: vec4u, radius: f32, beta: f32, force: f32, drag: f32, metab: f32, lifespan: f32, reproE: f32, share: f32, dGlint: f32, dHusk: f32, dFlesh: f32, mutRate: f32, hue: f32, sat: f32, lum: f32, size: f32, shape: f32, pulse: f32, roleHue: f32, advect: f32, swim: f32, align: f32, photo: f32, col: u32, parent: u32, serial: u32, born: f32, depth: u32, adhesion: f32, calcify: f32, topt: f32, tol: f32, beat: vec4f, tail: vec4f, }
fn roleOf(info: u32) -> u32 { return (info >> 4u) & 3u; }
fn sheathOf(g: Genome) -> bool { return g.photo > 0.55 && g.tail.w >= 0.5; }
fn pcgHash(v: u32) -> u32 { let s = v * 747796405u + 2891336453u; let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
fn renderHash(id: u32) -> f32 { return f32(pcgHash(id)) / 4294967296.0; }
fn orderOf(info: u32) -> u32 { return info >> 30u; }
fn thermoOf(g: Genome) -> f32 { return f32(g.dev.w & 255u) / 255.0; }
struct Thermal { perf: f32, stress: f32, x: f32, torpid: bool }
fn thermalState(g: Genome, t: f32, specBonus: f32, torporAt: f32, flat: f32, warm: f32) -> Thermal { let x = (t - g.topt) / max(g.tol, 0.5); let peak = 1.0 + specBonus * (1.0 - clamp((g.tol - 2.0) / 13.0, 0.0, 1.0)); let y = select(min(x + flat, 0.0), max(x - flat, 0.0) / warm, x > 0.0); let torpid = x < -torporAt; return Thermal(select(peak * exp(-y * y), 0.0, torpid), smoothstep(0.3, 0.9, abs(x)), x, torpid); }
struct View { cam: vec2f, world: vec2f, res: vec2f, ppu: f32, pointSize: f32, pointGain: f32, lineGain: f32, linkR: f32, time: f32, selId: u32, matterGain: f32, focusOn: u32, roleMask: u32, stateMode: u32, mute: f32, memberKind: u32, memberN: u32, detail: u32, culled: u32, splat: f32, tightFrom: f32, level: f32, flags: u32, interiorFrom: f32, tightSpan: f32, tide: array<vec4f, 4>, tidePh: vec4f, sun: vec4f, lamp: vec4f, crumble: array<vec4f, 4>, bond: f32, jellyStamp: u32, jellyCols: u32, wraps: u32, needle: vec4f, simT: f32, shownLag: f32, anim: f32, simRec: f32, }
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
@group(0) @binding(2) var<storage, read> genomes: array<Genome>;
@group(0) @binding(3) var<storage, read> intent: array<vec4u>;
@group(0) @binding(4) var<storage, read> livingList: array<u32>;
@group(0) @binding(5) var<storage, read> focus: array<u32>;
@group(0) @binding(11) var<storage, read> heatField: array<f32>;
fn blockAt(base: u32, p: vec2f) -> f32 { let g = vec2i(view.world); let u = p - 0.5; let i = vec2i(floor(u)); let t = u - floor(u); let x0 = ((i.x % g.x) + g.x) % g.x; let x1 = (x0 + 1) % g.x; let y0 = ((i.y % g.y) + g.y) % g.y; let y1 = (y0 + 1) % g.y; let row0 = base + u32(y0 * g.x); let row1 = base + u32(y1 * g.x); return mix(mix(heatField[row0 + u32(x0)], heatField[row0 + u32(x1)], t.x), mix(heatField[row1 + u32(x0)], heatField[row1 + u32(x1)], t.x), t.y); }
fn waterTempAt(p: vec2f) -> f32 { return blockAt(0u, p); }
@group(0) @binding(12) var<storage, read> segs: array<vec2u>;
fn cullIndex(ii: u32) -> u32 { var lo = 1u; var hi = segs[0].x + 1u; while (hi - lo > 1u) { let mid = (lo + hi) / 2u; if (segs[mid].y <= ii) { lo = mid; } else { hi = mid; } } return segs[lo].x + ii - segs[lo].y; }
fn livingAt(ii: u32) -> u32 { if (view.culled == 1u) { return cullIndex(ii); } return livingList[ii]; }
fn kindOn(k: u32) -> bool { return ((focus[k >> 5u] >> (k & 31u)) & 1u) == 1u; }
fn focusPass(p: Particle, index: u32) -> bool { if (view.focusOn == 0u) { return true; } let k = p.kind; if (!kindOn(k)) { return false; } if (k < FIRST_LIFE) { return true; } if (((view.roleMask >> roleOf(p.info)) & 1u) == 0u) { return false; } if (view.stateMode == 0u) { return true; } let g = genomes[k]; let e = p.energy / g.reproE; if (view.stateMode == 1u) { return e < 0.35; } if (view.stateMode == 2u) { return e > 0.85; } if (view.stateMode >= 4u) { let it = intent[index]; let warmth = (waterTempAt(p.pos) + 4.0 * thermoOf(g) * (1.0 + 0.5 * (f32(it.z != NONE) + f32(it.w != NONE && it.w != it.z)))); let th = thermalState(g, warmth, 0.25, 1.25, 0.5, 0.6); return select(th.x > 0.3, th.torpid, view.stateMode == 5u); } return p.age > 0.8 * g.lifespan; }
fn wrapd(d: vec2f) -> vec2f { return d - view.world * round(d / view.world); }
fn toClip(px: vec2f) -> vec4f { return vec4f(px.x / (view.res.x * 0.5), -px.y / (view.res.y * 0.5), 0.0, 1.0); }
fn detailLOD(radius: f32) -> f32 { return smoothstep(2.8, 6.0, radius) * f32(view.detail); }
fn bondLOD(radius: f32) -> f32 { return smoothstep(6.0, 30.0, radius) * f32(view.detail); }
fn choosePlan(g: Genome, role: u32) -> u32 { let gene = (u32(g.shape) + role * 5u) % 12u; if (renderHash(g.serial ^ g.sig[0].x) > 0.28) { return gene; } if (g.calcify > 0.55) { return select(7u, 4u, gene % 2u == 0u); } if (g.adhesion > 0.7) { return select(10u, 3u, gene % 2u == 0u); } if (g.advect < 0.18 && g.swim < 0.25) { return 9u; } if (g.photo > 0.6) { return select(3u, 11u, gene % 2u == 0u); } if (g.dFlesh > 0.6) { return select(1u, 2u, gene % 2u == 0u); } if (g.swim > 0.6) { return select(5u, 6u, gene % 2u == 0u); } return gene; }
const BOND_WALL = 0u;
const BOND_BRIDGE = 1u;
const BOND_THREAD = 2u;
const BOND_PAD = 3u;
const BOND_HYPHA = 4u;
const BOND_STALK = 5u;
const BOND_NET = 6u;
const BOND_JELLY = 7u;
const BOND_WALL_FROM = 0.9;
const BOND_BRIDGE_FROM = 0.25;
const BOND_LOOSE_UNTIL = 0.5;
fn bondTail(k: u32, info: u32) -> bool { return genomes[k].dev.x < 0x80000000u && genomes[k].adhesion > 0.15 && genomes[k].tail.x > 0.0 && orderOf(info) == 2u; }
fn bondKindOf(kp: u32, kq: u32, infoP: u32, infoQ: u32) -> u32 { let tight = (min(genomes[kp].adhesion, genomes[kq].adhesion) - view.tightFrom) / view.tightSpan; if (tight > BOND_WALL_FROM) { return BOND_WALL; } if (genomes[kp].dev.x >= 0x80000000u || bondTail(kp, infoP) || bondTail(kq, infoQ)) { return select(BOND_HYPHA, BOND_STALK, genomes[kp].beat.x > 0.0); } var m = select(0u, 1u << BOND_BRIDGE, tight > BOND_BRIDGE_FROM); let plan = choosePlan(genomes[kp], 0u); if (plan == 3u || plan == 5u || plan == 6u) { m |= 1u << BOND_PAD; } let producer = genomes[kp].photo > 0.55; if (sheathOf(genomes[kp])) { return BOND_JELLY; } if (tight <= BOND_LOOSE_UNTIL) { if (genomes[kp].calcify > 0.3) { m |= 1u << BOND_THREAD; } if (!producer) { m |= 1u << BOND_NET; } } if (m == 0u) { return BOND_BRIDGE; } for (var k = pcgHash(genomes[kp].serial ^ 0x5bd1e995u) % countOneBits(m); k > 0u; k--) { m &= m - 1u; } return firstTrailingBit(m); }
fn bondSp(k: u32) -> u32 { return focus[65568u + k]; }
fn bondKind(p: Particle, q: Particle) -> u32 { if (view.bond >= 0.0) { return min(u32(view.bond), 7u); } if (p.kind != q.kind) { return bondKindOf(p.kind, q.kind, p.info, q.info); } let e = bondSp(p.kind); let own = e & 0xffu; if (own != BOND_WALL && (e & (1u << 8u)) != 0u && (orderOf(p.info) == 2u || orderOf(q.info) == 2u)) { return (e >> 9u) & 7u; } return own; }
fn bondGlass(c: vec3f) -> vec3f { return vec3f(0.90, 1.01, 1.19) * dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
fn bondFar(kind: u32, col: vec3f, strength: f32) -> vec3f { switch (kind) { case BOND_THREAD: { return bondFarThread(col, strength); } case BOND_PAD: { return bondFarPad(col, strength); } case BOND_HYPHA: { return bondFarHypha(col, strength); } case BOND_STALK: { return bondFarStalk(col, strength); } case BOND_NET: { return bondFarNet(col, strength); } default: { return bondFarBridge(col, strength); } } }
fn bondFarThread(col: vec3f, strength: f32) -> vec3f { return bondGlass(col) * (THREAD_GAIN * THREAD_MIN_PX / (0.35 + 0.65 * strength)); }
fn bondFarBridge(col: vec3f, strength: f32) -> vec3f { return bridgeTint(col) * BRIDGE_FAR; }
fn bondFarPad(col: vec3f, strength: f32) -> vec3f { return padGel(col) * PAD_STRAND; }
fn bondFarHypha(col: vec3f, strength: f32) -> vec3f { return mix(bondGlass(col), col, 0.2) * HYPHA_FAR; }
fn bondFarStalk(col: vec3f, strength: f32) -> vec3f { return bondGlass(col) * STALK_FAR; }
fn bondFarNet(col: vec3f, strength: f32) -> vec3f { var hand = 1.0; if (view.pointSize > 6.0) { hand = (1.0 - netLOD()) / max(1.0 - bondLOD(view.pointSize), 0.001); } return netWhite(col) * (NET_FAR * hand); }
struct LO { @builtin(position) pos: vec4f, @location(0) col: vec3f }
@vertex fn vsLine(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> LO { var o: LO; o.pos = vec4f(2.0, 2.0, 0.0, 1.0); o.col = vec3f(0.0); let i = livingAt(ii); if (i == 0xffffffffu) { return o; } let it = intent[i]; let n = select(it.z, it.w, (vi >> 1u) == 1u); if (n == 0xffffffffu) { return o; } let p = parts[i]; let base = wrapd(p.pos - view.cam); let bp = base * view.ppu; if (abs(bp.x) > view.res.x * 0.5 + 60.0 || abs(bp.y) > view.res.y * 0.5 + 60.0) { return o; } let q = parts[n]; if (p.kind < FIRST_LIFE || q.kind < FIRST_LIFE) { return o; } let kind = bondKind(p, q); if (kind == BOND_JELLY) { return o; } let dq = wrapd(q.pos - p.pos); let t = clamp(1.0 - length(dq) / view.linkR, 0.0, 1.0); let isEnd = (vi & 1u) == 1u; o.pos = toClip((base + select(vec2f(0.0), dq, isEnd)) * view.ppu); let fade = select(view.mute, 1.0, focusPass(p, i)); o.col = bondFar(kind, unpack4x8unorm(select(p.col, q.col, isEnd)).rgb, t) * ((0.35 + 0.65 * t) * view.lineGain * fade); if (view.pointSize > 6.0) { o.col *= 1.0 - bondLOD(view.pointSize); } if (kind == BOND_WALL) { o.col *= 1.0 - detailLOD(view.pointSize); } return o; }
const BRIDGE_FAR = 0.3;
const BRIDGE_TINT = 0.6;
fn bridgeTint(col: vec3f) -> vec3f { return mix(vec3f(dot(col, vec3f(0.2126, 0.7152, 0.0722))), col, BRIDGE_TINT); }
const THREAD_MIN_PX = 0.35;
const THREAD_GAIN = 0.42;
const PAD_STRAND = 0.08;
fn padGel(col: vec3f) -> vec3f { return vec3f(1.0, 0.97, 0.92) * dot(col, vec3f(0.2126, 0.7152, 0.0722)); }
const HYPHA_FAR = 0.4;
const STALK_FAR = 0.45;
const NET_FAR = 0.5;
fn netLOD() -> f32 { return smoothstep(6.0, 14.0, view.pointSize) * f32(view.detail); }
fn netWhite(c: vec3f) -> vec3f { let l = dot(c, vec3f(0.2126, 0.7152, 0.0722)); return mix(vec3f(l * 1.1), c, 0.3); }