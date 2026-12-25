diagnostic(off, derivative_uniformity);
const MAXK = 1024u;
const FIRST_LIFE = 5u;
const CYST = 14u;
const NONE = 0xffffffffu;
const TAU = 6.28318530718;
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
struct Genome { sig: array<vec4u, 3>, dev: vec4u, radius: f32, beta: f32, force: f32, drag: f32, metab: f32, lifespan: f32, reproE: f32, share: f32, dGlint: f32, dHusk: f32, dFlesh: f32, mutRate: f32, hue: f32, sat: f32, lum: f32, size: f32, shape: f32, pulse: f32, roleHue: f32, advect: f32, swim: f32, align: f32, photo: f32, col: u32, parent: u32, serial: u32, born: f32, depth: u32, adhesion: f32, calcify: f32, topt: f32, tol: f32, beat: vec4f, tail: vec4f, }
fn roleOf(info: u32) -> u32 { return (info >> 4u) & 3u; }
const JELLY_TORN = 1u << 30u;
const JELLY_PIERCED = 1u << 31u;
const JELLY_FAST = 8.0;
const TEAR_FAST = 24u;
const JELLY_CLOCK = 2.0;
const TEAR_GONE = 59u;
const TEAR_HEAL = 138u;
const TEAR_HEALED = 158u;
fn tearRate(c: u32) -> f32 { return select(JELLY_CLOCK, JELLY_FAST, c < TEAR_FAST); }
fn tearSecs(c: u32, frac: f32) -> f32 { return select(f32(TEAR_FAST) / JELLY_FAST + (f32(c) - f32(TEAR_FAST) + frac) / JELLY_CLOCK, (f32(c) + frac) / JELLY_FAST, c < TEAR_FAST); }
fn jellyAmp(info: u32, secs: f32) -> f32 { if ((info & JELLY_TORN) == 0u) { return 1.0; } let c = genOf(info); return select(1.0 - smoothstep(0.3, 20.3, secs), smoothstep(f32(TEAR_HEAL), f32(TEAR_HEALED), f32(c)), c >= TEAR_HEAL); }
fn sheathOf(g: Genome) -> bool { return g.photo > 0.55 && g.tail.w >= 0.5; }
fn pcgHash(v: u32) -> u32 { let s = v * 747796405u + 2891336453u; let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
fn renderHash(id: u32) -> f32 { return f32(pcgHash(id)) / 4294967296.0; }
fn genOf(info: u32) -> u32 { return (info >> 16u) & 255u; }
fn orderOf(info: u32) -> u32 { return info >> 30u; }
fn thermoOf(g: Genome) -> f32 { return f32(g.dev.w & 255u) / 255.0; }
struct Thermal { perf: f32, stress: f32, x: f32, torpid: bool }
fn thermalState(g: Genome, t: f32, specBonus: f32, torporAt: f32, flat: f32, warm: f32) -> Thermal { let x = (t - g.topt) / max(g.tol, 0.5); let peak = 1.0 + specBonus * (1.0 - clamp((g.tol - 2.0) / 13.0, 0.0, 1.0)); let y = select(min(x + flat, 0.0), max(x - flat, 0.0) / warm, x > 0.0); let torpid = x < -torporAt; return Thermal(select(peak * exp(-y * y), 0.0, torpid), smoothstep(0.3, 0.9, abs(x)), x, torpid); }
struct Sway { id: u32, vel: u32, bend: u32, time: f32, squash: u32, rate: u32, face: u32, pack: f32, look: u32, simT: f32, fed: u32, shift: u32, ev: u32, sleep: u32, anchor: vec2f, rawVel: u32, faceW: u32, bend2: u32, pear: u32, pearV: u32, visOff: u32, visVel: u32, mealCol: u32, actInfo: u32, actTime: u32, actTarget: vec2f, ease: u32 }
struct View { cam: vec2f, world: vec2f, res: vec2f, ppu: f32, pointSize: f32, pointGain: f32, lineGain: f32, linkR: f32, time: f32, selId: u32, matterGain: f32, focusOn: u32, roleMask: u32, stateMode: u32, mute: f32, memberKind: u32, memberN: u32, detail: u32, culled: u32, splat: f32, tightFrom: f32, level: f32, flags: u32, interiorFrom: f32, tightSpan: f32, tide: array<vec4f, 4>, tidePh: vec4f, sun: vec4f, lamp: vec4f, crumble: array<vec4f, 4>, bond: f32, jellyStamp: u32, jellyCols: u32, wraps: u32, needle: vec4f, simT: f32, shownLag: f32, anim: f32, simRec: f32, }
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
@group(0) @binding(2) var<storage, read> genomes: array<Genome>;
@group(0) @binding(3) var<storage, read> intent: array<vec4u>;
@group(0) @binding(4) var<storage, read> livingList: array<u32>;
@group(0) @binding(5) var<storage, read> focus: array<u32>;
@group(0) @binding(6) var<storage, read> bondsIn: array<u32>;
@group(0) @binding(9) var<storage, read> sway: array<Sway>;
fn swaySlot2(id: u32, n: u32) -> u32 { let a = id % n; let b = (((id ^ (id >> 16u)) * 0x45d9f3bu) ^ 0x9e3779b9u) % n; return select(b, (a + 1u) % n, b == a); }
fn swayAt(id: u32) -> Sway { let n = arrayLength(&sway); let st = sway[id % n]; if (st.id == id) { return st; } return sway[swaySlot2(id, n)]; }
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
const JELLY_SP_PIERCE = 1u << 12u;
fn bondKind(p: Particle, q: Particle) -> u32 { if (view.bond >= 0.0) { return min(u32(view.bond), 7u); } if (p.kind != q.kind) { return bondKindOf(p.kind, q.kind, p.info, q.info); } let e = bondSp(p.kind); let own = e & 0xffu; if (own != BOND_WALL && (e & (1u << 8u)) != 0u && (orderOf(p.info) == 2u || orderOf(q.info) == 2u)) { return (e >> 9u) & 7u; } return own; }
const JELLY_FRAC = 0.78;
override JELLY_FX = false;
fn tearDrawn(info: u32) -> f32 { let c = genOf(info); return tearSecs(c, fract(view.simT * tearRate(c))) + view.shownLag; }
const TEAR_FLASH = 0.6;
const FLUID_T = 3.0;
const TEAR_OPEN = 1.2;
struct JF { @builtin(position) pos: vec4f, @location(0) off: vec2f, @location(1) @interpolate(flat) tri: vec4f, @location(2) @interpolate(flat) fade: f32, @location(3) @interpolate(flat) hole: f32, @location(4) @interpolate(flat) amp: f32, @location(5) @interpolate(flat) fx: vec2f, @location(6) @interpolate(flat) disp: vec2f }
const JELLY_HOLE = 3.0;
const NEEDLE_II = 0x7fffffffu;
const NEEDLE_HOLE = 0.16;
const NEEDLE_HOLE_W = 4.0;
fn jellyHole(i: u32, vi: u32) -> JF { var o: JF; o.pos = vec4f(2.0, 2.0, 0.0, 1.0); let k = parts[i].kind; if (k < FIRST_LIFE || k >= MAXK || (bondSp(k) & JELLY_SP_PIERCE) == 0u) { return o; } let p = parts[i]; let g = genomes[k]; if (p.energy >= (g.reproE + 1.3 * g.size + max(0.0, 60.0 * g.metab / g.share - g.reproE)) * 1.0 || (p.info & 15u) == CYST) { return o; } return jellyHoleQuad(p.pos, p, i, vi, JELLY_HOLE * 0.085 * g.size); }
fn jellyHoleQuad(at: vec2f, p: Particle, i: u32, vi: u32, r: f32) -> JF { var o: JF; o.pos = vec4f(2.0, 2.0, 0.0, 1.0); let base = wrapd(at - view.cam); if (any(abs(base) - r > view.res * 0.5 / view.ppu)) { return o; } o.off = select(vec2f(-r), vec2f(r), vec2u(vi & 1u, vi >> 1u) == vec2u(1u)); o.pos = toClip((base + o.off) * view.ppu); o.fade = select(view.mute, 1.0, focusPass(p, i)); o.hole = r; return o; }
const TEAR_HOLE = 2.4;
const TEAR_HOLE_MIN = 0.2;
const TEAR_HOLE_W = 2.0;
const REMNANT = 1.4;
const REMNANT_WAVER = 0.012;
fn jellyPartners(i: u32) -> vec2u { let it = intent[i]; if (it.z != NONE || it.w != NONE) { return select(it.zw, it.wz, it.z == NONE); } var m = vec2u(NONE); for (var c = 0u; c < min(bondsIn[i * 5u], 4u); c++) { let n = bondsIn[i * 5u + 1u + c]; if (n >= arrayLength(&parts) || n >= m.y) { continue; } let back = intent[n]; if (back.z != i && back.w != i) { continue; } m = select(vec2u(m.x, n), vec2u(n, m.x), n < m.x); } return m; }
@vertex fn vsJellyField(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> JF { var o: JF; o.pos = vec4f(2.0, 2.0, 0.0, 1.0); if (JELLY_FX) { return jellyFluid(vi, ii); } if (ii == NEEDLE_II) { if (all(view.needle.zw == vec2f(0.0))) { return o; } let base = wrapd(view.needle.xy - view.cam); o.off = select(vec2f(-NEEDLE_HOLE), vec2f(NEEDLE_HOLE), vec2u(vi & 1u, vi >> 1u) == vec2u(1u)); o.pos = toClip((base + o.off) * view.ppu); o.fade = 1.0; o.hole = NEEDLE_HOLE; o.amp = NEEDLE_HOLE_W; return o; } let i = livingAt(ii); if (i == NONE) { return o; } let pn = jellyPartners(i); let n = pn.x; let pi = parts[i].info; if (view.bond < 0.0 && (pi & JELLY_TORN) != 0u && genOf(pi) < TEAR_HEAL && parts[i].kind >= FIRST_LIFE && parts[i].kind < MAXK) { let p = parts[i]; let g = &genomes[p.kind]; if ((*g).dev.x < 0x80000000u && (*g).tail.w >= 0.5 && (*g).photo > 0.55) { let at = jellyAnchor(p); let secs = tearDrawn(pi); if ((pi & JELLY_PIERCED) != 0u) { if (genOf(pi) >= TEAR_GONE) { return o; } let open = 0.6 + 0.9 * smoothstep(0.0, TEAR_OPEN, secs); var h = jellyHoleQuad(at, p, i, vi, max(TEAR_HOLE * 0.085 * (*g).size, TEAR_HOLE_MIN) * open); h.amp = TEAR_HOLE_W; return h; } let amp = jellyAmp(pi, secs); if (amp <= 0.0) { return o; } let r = REMNANT * jellyRho((*g).size, pi); let base = wrapd(at - view.cam); if (any(abs(base) - r > view.res * 0.5 / view.ppu)) { return o; } o.off = select(vec2f(-r), vec2f(r), vec2u(vi & 1u, vi >> 1u) == vec2u(1u)); o.pos = toClip((base + o.off) * view.ppu); o.tri = vec4f(0.0); o.fade = select(view.mute, 1.0, focusPass(p, i)); o.hole = -r; o.amp = amp; o.fx = vec2f(0.0, 1.0 - smoothstep(0.0, TEAR_FLASH, secs)); o.disp = wrapd(at - p.pos); return o; } } if (n == NONE) { return jellyHole(i, vi); } let p = parts[i]; if (p.kind < FIRST_LIFE) { return o; } if (view.bond < 0.0 && genomes[p.kind].photo <= 0.55) { return jellyHole(i, vi); } let q = parts[n]; if (q.kind < FIRST_LIFE || bondKind(p, q) != BOND_JELLY) { return o; } let torn = view.bond < 0.0 && (p.info & JELLY_TORN) != 0u; let secs = select(1e3, tearDrawn(p.info), torn); let amp = select(1.0, jellyAmp(p.info, secs), view.bond < 0.0); if (amp <= 0.0) { return o; } o.fx = vec2f(0.0, 1.0 - smoothstep(0.0, TEAR_FLASH, secs)); let at = p.pos; let a = jellyReach(wrapd(q.pos - at)); var b = a; if (pn.y != NONE && pn.y != n) { let w = parts[pn.y]; if (w.kind >= FIRST_LIFE && bondKind(p, w) == BOND_JELLY) { b = jellyReach(wrapd(w.pos - at)); } } let r = jellyRho(genomes[p.kind].size, p.info); let lo = min(min(a, b), vec2f(0.0)) - r; let hi = max(max(a, b), vec2f(0.0)) + r; let base = wrapd(at - view.cam); if (any(base + hi < -view.res * 0.5 / view.ppu) || any(base + lo > view.res * 0.5 / view.ppu)) { return o; } o.off = select(lo, hi, vec2u(vi & 1u, vi >> 1u) == vec2u(1u)); o.pos = toClip((base + o.off) * view.ppu); o.tri = vec4f(a, b); o.fade = select(view.mute, 1.0, focusPass(p, i)); o.hole = -r; o.amp = amp; let stJ = swayAt(p.id); if (stJ.id == p.id && stJ.anchor.x <= -1.5) { let p0 = -stJ.anchor - vec2f(2.0); o.disp = wrapd(p.pos - p0); } return o; }
fn jellyFluid(vi: u32, ii: u32) -> JF { var o: JF; o.pos = vec4f(2.0, 2.0, 0.0, 1.0); if (view.bond >= 0.0) { return o; } let i = livingAt(ii); if (i == NONE) { return o; } let p = parts[i]; if ((p.info & (JELLY_TORN | JELLY_PIERCED)) != (JELLY_TORN | JELLY_PIERCED) || p.kind < FIRST_LIFE || p.kind >= MAXK || genOf(p.info) >= TEAR_FAST) { return o; } let g = &genomes[p.kind]; if ((*g).dev.x >= 0x80000000u || (*g).tail.w < 0.5 || (*g).photo <= 0.55) { return o; } let secs = tearDrawn(p.info); let k = 1.0 - smoothstep(0.15, FLUID_T, secs); if (k <= 0.0) { return o; } let r = 0.085 * (*g).size * 1.8 * (1.0 + 2.5 * smoothstep(0.0, FLUID_T, secs)); let s = k * smoothstep(0.0, 0.12, secs) * 1.6; let base = wrapd(jellyAnchor(p) - view.cam); if (any(abs(base) - r > view.res * 0.5 / view.ppu)) { return o; } o.off = select(vec2f(-r), vec2f(r), vec2u(vi & 1u, vi >> 1u) == vec2u(1u)); o.pos = toClip((base + o.off) * view.ppu); o.fade = select(view.mute, 1.0, focusPass(p, i)); o.hole = r; o.fx = vec2f(s, 0.0); return o; }
fn jellyAnchor(p: Particle) -> vec2f { let st = swayAt(p.id); let at = select(p.pos, st.anchor, st.id == p.id && st.anchor.x >= 0.0); let h = renderHash(p.id) * TAU; return at + REMNANT_WAVER * vec2f(sin(view.simT * 0.9 + h), cos(view.simT * 0.7 + 1.3 * h)); }
fn jellyRho(size: f32, info: u32) -> f32 { return (0.085 * size * (1.0 - 0.12 * f32(roleOf(info))) + 0.035) / JELLY_FRAC; }
fn jellyReach(d: vec2f) -> vec2f { return d * min(1.0, view.linkR / max(length(d), 1e-6)); }