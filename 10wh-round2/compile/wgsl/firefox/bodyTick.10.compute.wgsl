fn atan2z(y: f32, x: f32) -> f32 { return select(atan2(y, x), 0.0, x == 0.0 && y == 0.0); }
const CYST = 14u;
const NONE = 0xffffffffu;
const MAX_CELLS = 524288u;
const TAU = 6.28318530718;
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
struct Genome { sig: array<vec4u, 3>, dev: vec4u, radius: f32, beta: f32, force: f32, drag: f32, metab: f32, lifespan: f32, reproE: f32, share: f32, dGlint: f32, dHusk: f32, dFlesh: f32, mutRate: f32, hue: f32, sat: f32, lum: f32, size: f32, shape: f32, pulse: f32, roleHue: f32, advect: f32, swim: f32, align: f32, photo: f32, col: u32, parent: u32, serial: u32, born: f32, depth: u32, adhesion: f32, calcify: f32, topt: f32, tol: f32, beat: vec4f, tail: vec4f, }
fn roleOf(info: u32) -> u32 { return (info >> 4u) & 3u; }
const JELLY_TORN = 1u << 30u;
fn genOf(info: u32) -> u32 { return (info >> 16u) & 255u; }
fn willOf(info: u32) -> f32 { return f32((info >> 24u) & 15u) * (1.0 / 15.0); }
fn turnOf(info: u32) -> u32 { return (info >> 28u) & 3u; }
fn orderOf(info: u32) -> u32 { return info >> 30u; }
struct Grow { tree: bool, angle: f32, every: u32, curl: f32, pattern: u32, depth: u32, beat: vec3f }
fn growOf(g: Genome) -> Grow { let w = unpack4x8unorm(g.dev.w); let every = g.dev.z >> 29u; let curl = w.y * 2.0 - 1.0; return Grow(g.dev.x >= 0x80000000u, mix(0.25, 2.1, f32(g.dev.y >> 24u) / 255.0), select(every, 2u, every == 1u), curl * curl * curl * 0.7, min(u32(w.z * 5.0), 4u), min(u32(w.w * 4.0), 3u), vec3f(g.beat.x, g.beat.y * TAU, g.beat.z)); }
fn tailCell(g: Genome, info: u32) -> bool { return g.dev.x < 0x80000000u && g.adhesion > 0.15 && g.tail.x > 0.0 && orderOf(info) == 2u; }
fn growAt(g: Genome, info: u32) -> Grow { var gr = growOf(g); if (tailCell(g, info)) { gr.tree = true; gr.every = 0u; gr.curl = 0.0; gr.pattern = 0u; gr.depth = 0u; } return gr; }
fn turnAngle(gr: Grow, turn: u32, gen: u32) -> f32 { let curl = select(gr.curl, -gr.curl, gr.pattern == 4u && (gen & 1u) == 1u); let side = f32(turn == 1u) - f32(turn == 2u); return curl + side * gr.angle * select(1.0, 0.5, gr.pattern == 3u); }
const LIFE_WG = 128u;
override SUBSTEP = false;
override IDLE_HAND = false;
struct Sim { world: vec2f, grid: vec2u, count: u32, frame: u32, dt: f32, time: f32, season: f32, abio: f32, seed: u32, maxSpeed: f32, seedKinds: u32, pSilt: f32, wph0: f32, pHusk: f32, ambient: f32, wph1: f32, wph2: f32, wph3: f32, waves: array<vec4f, 4>, tide: array<vec4f, 4>, tidePh: vec4f, rock: vec4f, tick: u32, ticks: u32, tbg: f32, maxScan: u32, pond: vec4f, weather: vec4f, duck: vec4f, duckB: vec4f, drops: array<vec4f, 4>, hand: Hand, watch: vec4f, watchEv: vec4u, edgePh: vec4f, wraps: vec4u, }
struct Hand { lamp: vec4f, stage: vec4f, rod: vec4f, cut: vec4f, more: vec4f, ids: vec4u, suck: vec4f, needle: vec4f, wake: vec4f, eddies: array<vec4f, 20>, }
@group(0) @binding(0) var<uniform> sim: Sim;
@group(0) @binding(1) var<storage, read_write> parts: array<Particle>;
@group(0) @binding(2) var<storage, read_write> sortedFull: array<Particle>;
@group(0) @binding(10) var<storage, read_write> genomes: array<Genome>;
@group(0) @binding(11) var<storage, read_write> ledger: array<atomic<u32>>;
const HAND_WORDS = 38732u;
fn handAt() -> u32 { return arrayLength(&ledger) - HAND_WORDS - NOTE_WORDS - HEAT_ACC_WORDS; }
const NOTE_WORDS = 16388u;
fn drawn(id: u32) -> bool { let n = sim.hand.ids.w; let b = handAt(); var lo = 0u; var hi = n; while (lo < hi) { let mid = (lo + hi) / 2u; if (atomicLoad(&ledger[b + mid]) < id) { lo = mid + 1u; } else { hi = mid; } } return lo < n && atomicLoad(&ledger[b + lo]) == id; }
const HEAT_ACC_WORDS = 2u * MAX_CELLS + 4u + 64u;
@group(0) @binding(12) var<storage, read_write> livingList: array<u32>;
@group(0) @binding(15) var<storage, read_write> bondsNow: array<u32>;
const BACK = 6u;
const BW = 9u;
fn bondsOf(i: u32) -> vec2u { return vec2u(bondsNow[i * BW], bondsNow[i * BW + 1u]); }
const SW = 18u;
fn subAt(i: u32) -> u32 { return BW * sim.count + SW * i; }
fn subMark(i: u32) -> u32 { return (BW + SW) * sim.count + i; }
fn subMoved(x: u32) -> bool { return x < sim.count && bondsNow[subMark(x)] == sim.frame + 1u; }
fn subWords(o: u32) -> vec4f { return bitcast<vec4f>(vec4u(bondsNow[o], bondsNow[o + 1u], bondsNow[o + 2u], bondsNow[o + 3u])); }
fn subSlot(x: u32, k: u32) -> u32 { return subAt(x) + 10u + 4u * (k & 1u); }
fn subState(x: u32, k: u32) -> vec4f { return subWords(subSlot(x, k)); }
fn backOf(i: u32, k: u32) -> u32 { return bondsNow[i * BW + 2u + k]; }
fn backN(i: u32) -> u32 { return min(backOf(i, 0u), BACK); }
fn holdsBack(j: u32, i: u32) -> bool { let o = bondsOf(j); let c = backN(j); var r = o.x == i || o.y == i; for (var k = 0u; k < c; k++) { r = r || backOf(j, 1u + k) == i; } return r; }
@group(0) @binding(18) var<storage, read> thermal: array<f32>;
const LINK_R = 0.42;
const HEAT_ON = true;
fn handD(p: vec2f, c: vec2f) -> vec2f { var d = p - c; d -= sim.world * round(d / sim.world); return d; }
const NEEDLE_W = 0.45;
const NEEDLE_TAPER = 3.0;
fn needleW(s: f32) -> f32 { return NEEDLE_W * pow(clamp(s / NEEDLE_TAPER, 0.0, 1.0), 0.6); }
fn cutAcross(p: vec2f, d: vec2f) -> bool { let w = sim.hand.more.y; if (IDLE_HAND || w <= 0.0) { return false; } let a = handD(sim.hand.cut.xy, p); let ab = handD(sim.hand.cut.zw, sim.hand.cut.xy); let c0 = a.x * d.y - a.y * d.x; let c1 = (a.x + ab.x) * d.y - (a.y + ab.y) * d.x; let c2 = -a.x * ab.y + a.y * ab.x; let c3 = (d.x - a.x) * ab.y - (d.y - a.y) * ab.x; if (c0 * c1 < 0.0 && c2 * c3 < 0.0) { return true; } let t0 = clamp(dot(-a, ab) / max(dot(ab, ab), 1e-8), 0.0, 1.0); let t1 = clamp(dot(d - a, ab) / max(dot(ab, ab), 1e-8), 0.0, 1.0); let s0 = clamp(dot(a, d) / max(dot(d, d), 1e-8), 0.0, 1.0); let s1 = clamp(dot(a + ab, d) / max(dot(d, d), 1e-8), 0.0, 1.0); let m = min(min(length(a + ab * t0), length(a + ab * t1 - d)), min(length(a - d * s0), length(a + ab - d * s1))); return m < w; }
const PIPE_DRAW = 6.0;
const PIPE_HOLD = 2.0;
fn suckFlow(id: u32, p: vec2f, h: f32) -> vec2f { let sk = sim.hand.suck; if (IDLE_HAND || sk.z <= 0.0) { return vec2f(0.0); } let d = handD(sk.xy, p); let l = length(d); var v = 0.0; if (sk.w > 0.0 && l < sk.z) { v = sk.w; } else if (sim.hand.ids.w > 0u && l < sk.z + PIPE_HOLD && drawn(id)) { v = PIPE_DRAW; } return d / max(l, 1e-4) * min(v * h, l); }
fn handPush(p: vec2f) -> vec2f { if (IDLE_HAND) { return vec2f(0.0); } return needlePush(p) + rodPush(p); }
fn needlePush(p: vec2f) -> vec2f { let nd = sim.hand.needle; let L = length(nd.zw); if (L <= 0.0) { return vec2f(0.0); } let ax = nd.zw / L; let pp = vec2f(-ax.y, ax.x); let a = handD(p, nd.xy); let s = dot(a, ax); if (s > L) { return vec2f(0.0); } let lat = dot(a, pp); if (sim.hand.more.y > 0.0) { let m = handD(nd.xy, sim.hand.cut.xy); let was = lat + dot(m, pp); if (was * lat < 0.0) { let sc = s + dot(m, ax) - was / (was - lat) * dot(m, ax); if (sc >= 0.0 && sc <= L && s >= 0.0) { return pp * (sign(was) * (needleW(s) + 0.06) - lat); } } } let q = a - ax * clamp(s, 0.0, L); let l = length(q); let w = needleW(clamp(s, 0.0, L)) + 0.06; if (l >= w) { return vec2f(0.0); } let side = select(pp * sign(lat + 1e-9), q / max(l, 1e-9), l > 1e-5); return side * (w - l); }
fn rodPush(p: vec2f) -> vec2f { let R = sim.hand.more.x; if (R <= 0.0) { return vec2f(0.0); } let a = handD(p, sim.hand.rod.xy); let m = handD(sim.hand.rod.xy, sim.hand.rod.zw); let w = R + 0.04; let ml = dot(m, m); if (ml > 1e-10) { let b = a + m; let t = dot(b, m) / ml; let side = b - m * t; let sl = length(side); if (t > 0.0 && t < 1.0 && sl < R) { let u = select(vec2f(-m.y, m.x) * inverseSqrt(ml) * sign(fract(dot(p, vec2f(12.9898, 78.233))) - 0.5 + 1e-6), side / sl, sl > 1e-5); return u * (w - sl); } } let l = length(a); if (l >= w) { return vec2f(0.0); } return select(vec2f(w, 0.0), a / max(l, 1e-9) * (w - l), l > 1e-5); }
fn iceOn() -> bool { return HEAT_ON && bitcast<u32>(thermal[4u * MAX_CELLS]) != 0u; }
fn blockCell(block: u32, x: i32, y: i32) -> f32 { return thermal[block * MAX_CELLS + wrapCell(x, y)]; }
fn inIce(p: vec2f) -> bool { if (!iceOn()) { return false; } let u = p - 0.5; let i = vec2i(floor(u)); let t = u - floor(u); return mix(mix(blockCell(3u, i.x, i.y), blockCell(3u, i.x + 1, i.y), t.x), mix(blockCell(3u, i.x, i.y + 1), blockCell(3u, i.x + 1, i.y + 1), t.x), t.y) > 0.97; }
fn wrapPos(p: vec2f) -> vec2f { return p - sim.world * floor(p / sim.world); }
fn wrapCell(x: i32, y: i32) -> u32 { let gw = i32(sim.grid.x); let gh = i32(sim.grid.y); return u32(((y % gh) + gh) % gh) * sim.grid.x + u32(((x % gw) + gw) % gw); }
fn keepBond(i: u32, j: u32, p: Particle) -> u32 { if (j >= sim.count || j == i) { return NONE; } let q = sortedFull[j]; if (q.kind != p.kind) { return NONE; } if ((q.info & 15u) == CYST) { return NONE; } if ((q.info & JELLY_TORN) != 0u && genOf(q.info) < 20u && genomes[q.kind].dev.x < 0x80000000u) { return NONE; } var d = q.pos - p.pos; d -= sim.world * round(d / sim.world); if (dot(d, d) > LINK_R * LINK_R * 1.5625) { return NONE; } if (cutAcross(p.pos, d)) { return NONE; } return j; }
fn restTo(j: u32, size: f32, role: u32, tight: f32) -> f32 { if (j == NONE) { return 0.0; } let info = sortedFull[j].info; return mix(LINK_R * 0.55, 0.9 * 0.085 * size * (2.0 - 0.12 * f32(role + roleOf(info))), select(tight, 1.0, orderOf(info) == 2u)); }
fn treeCellAt(x: u32) -> bool { let q = sortedFull[x]; let g = genomes[q.kind]; return g.adhesion > 0.15 && (g.dev.x >= 0x80000000u || tailCell(g, q.info)); }
fn treeMom(x: u32) -> u32 { let m = bondsOf(x).x; if (m >= sim.count || m == x || sortedFull[m].kind != sortedFull[x].kind) { return NONE; } var d = sortedFull[m].pos - sortedFull[x].pos; d -= sim.world * round(d / sim.world); if (dot(d, d) > LINK_R * LINK_R * 1.5625) { return NONE; } return m; }
fn treeKid(x: u32, k: u32) -> u32 { if (k >= backN(x)) { return NONE; } let c = backOf(x, 1u + k); if (c >= sim.count || c == x || treeMom(c) != x) { return NONE; } return c; }
var<private> subK: u32;
fn treePos(x: u32) -> vec2f { if (SUBSTEP && subK > 0u) { if (subMoved(x)) { return subState(x, subK).xy; } return sortedFull[x].pos + sortedFull[x].vel * (f32(subK) * sim.dt / f32(sim.ticks)); } return sortedFull[x].pos; }
fn treeVel(x: u32) -> vec2f { if (SUBSTEP && subK > 0u && subMoved(x)) { return subState(x, subK).zw; } return sortedFull[x].vel; }
fn treeRel(a: u32, b: u32) -> vec2f { var d = treePos(b) - treePos(a); d -= sim.world * round(d / sim.world); return d; }
fn treeArm(x: u32) -> u32 { let m = treeMom(x); if (m != NONE) { return m; } var best = NONE; var bestId = NONE; for (var k = 0u; k < 3u; k++) { let c = treeKid(x, k); if (c != NONE && sortedFull[c].id < bestId) { best = c; bestId = sortedFull[c].id; } } return best; }
fn turnOfCell(gr: Grow, x: u32) -> f32 { let q = sortedFull[x]; return turnAngle(gr, turnOf(q.info), genOf(q.info)); }
fn bendAt(gr: Grow, m: u32, a: u32, b: u32) -> vec4f { let A = treeRel(m, a); let B = treeRel(m, b); let want = select(turnOfCell(gr, b) - turnOfCell(gr, a), 3.14159265 + turnOfCell(gr, b), a == treeMom(m)); var e = atan2z(A.x * B.y - A.y * B.x, dot(A, B)) - want; e -= TAU * round(e / TAU); let s = e * length(A) * length(B); return vec4f(vec2f(-A.y, A.x) * (s / max(dot(A, A), 1e-8)), vec2f(B.y, -B.x) * (s / max(dot(B, B), 1e-8))); }
fn bendOn(i: u32, gr: Grow) -> vec2f { var F = vec2f(0.0); let arm = treeArm(i); let mom = treeMom(i); for (var k = 0u; k < 3u; k++) { let c = treeKid(i, k); if (c == NONE) { continue; } if (arm != NONE && c != arm) { let f = bendAt(gr, i, arm, c); F -= f.xy + f.zw; } for (var k2 = 0u; k2 < 3u; k2++) { let cc = treeKid(c, k2); if (cc != NONE) { F += bendAt(gr, c, i, cc).xy; } } } if (mom != NONE && treeCellAt(mom)) { let am = treeArm(mom); if (am != i) { F += bendAt(gr, mom, am, i).zw; } else { for (var k = 0u; k < 3u; k++) { let s = treeKid(mom, k); if (s != NONE && s != i) { F += bendAt(gr, mom, i, s).xy; } } } } return F; }
fn beatSpeed(gr: Grow, size: f32, gen: u32, t: f32, ph: f32) -> f32 { return min(gr.beat.x * 0.96 * gr.beat.y / max(gr.beat.z, 0.05), 4.0) * size * cos((gr.beat.y * t + ph) - gr.beat.z * f32(gen)); }
fn beatFold(w: f32) -> f32 { let b = bitcast<u32>(abs(w) / TAU); let k = 135 - i32(b >> 23u); if (k <= 0 || k >= 32) { return 0.0; } let m = (b & 0x7fffffu) | 0x800000u; return sign(w) * TAU * ldexp(f32((m * sim.wraps.x) & ((1u << u32(k)) - 1u)), -k); }
fn treeDeg(x: u32) -> f32 { let m = bondsOf(x).x; return max(2.0, f32(backN(x)) + f32(m < sim.count && m != x)); }
fn beatPull(i: u32, gr: Grow, size: f32, vD: vec2f, fr0: f32) -> vec2f { let info = sortedFull[i].info; let tm = select(sim.time - 0.5 * sim.dt, sim.time - sim.dt + (f32(subK) + 0.5) * sim.dt / f32(sim.ticks), SUBSTEP); let tg = select(1.0, 1.3, orderOf(info) == 2u); let ph = beatFold(gr.beat.y); let si = beatSpeed(gr, size, genOf(info), tm, ph) * tg; let di = treeDeg(i); let vi = treeVel(i); var dv = vec2f(0.0); for (var k = 0u; k < 4u; k++) { let j = select(treeKid(i, k - 1u), treeMom(i), k == 0u); if (j == NONE || (k == 0u && !treeCellAt(j))) { continue; } let a = select(treeRel(i, j), treeRel(j, i), k == 0u); let n = vec2f(-a.y, a.x) / max(length(a), 1e-6); let sj = beatSpeed(gr, size, genOf(sortedFull[j].info), tm, ph) * tg; var slack = smoothstep(1.6, 1.3, length(a) / (0.153 * size)); slack *= 0.5 * (willOf(info) + willOf(sortedFull[j].info)); let vj = treeVel(j); let u = vec2f(n.y, -n.x); dv += (n * (dot(vj - vi, n) + (si - sj) * slack) + u * dot(vj * fr0 - vD, u)) * (2.0 / max(di, treeDeg(j))); } return dv * 0.25; }
fn backAt(i: u32, k: u32, p: Particle, n1: u32, n2: u32) -> u32 { let c = keepBond(i, backOf(i, 1u + k), p); return select(c, NONE, c == n1 || c == n2); }
@group(0) @binding(25) var<uniform> subTick: u32;
@group(0) @binding(26) var<storage, read_write> subL: array<atomic<u32>>;
@compute @workgroup_size(LIFE_WG) fn bodyTick(@builtin(global_invocation_id) gid: vec3u) { var i = NONE; if (subTick == 0u) { i = livingList[gid.x]; if (i == NONE || !subMoved(i)) { return; } atomicStore(&subL[1u + atomicAdd(&subL[0], 1u)], i); } else { if (gid.x >= atomicLoad(&subL[0])) { return; } i = atomicLoad(&subL[1u + gid.x]); } subK = subTick; let h = sim.dt / f32(sim.ticks); let p = sortedFull[i]; let g = genomes[p.kind]; let gr = growAt(g, p.info); let o = subAt(i); let pf = subWords(o); let fw = subWords(o + 4u); var pos = treePos(i); var vel = treeVel(i); let drag = g.drag * mix(1.0, 0.1, smoothstep(0.35, 0.1, g.advect)); let fr0 = pow(0.5, h / drag); let frX = pow(0.5, h * 5.0 / drag); var across = vec2f(0.0); let arm = treeArm(i); if (arm != NONE) { let a = treeRel(i, arm); across = vec2f(-a.y, a.x) / max(length(a), 1e-6); } let vD = vel * fr0 - across * (dot(vel, across) * (fr0 - frX)); vel = (vD + pf.xy * h) * bitcast<f32>(bondsNow[o + 8u]) + fw.zw; let role = roleOf(p.info); let kept = bondsOf(i); let n1 = keepBond(i, kept.x, p); var n2 = keepBond(i, kept.y, p); if (n2 == n1) { n2 = NONE; } var bondF = vec2f(0.0); var baseB = vec2f(0.0); for (var k = 0u; k < 2u; k++) { let j = select(n2, n1, k == 0u); if (j == NONE) { continue; } let e = treeRel(i, j); let l = length(e); let f1 = e * ((l - restTo(j, g.size, role, 1.0)) / max(l, 1e-4)); bondF += f1 * f32(holdsBack(j, i)); if (k == 0u && tailCell(g, p.info) && !treeCellAt(j)) { baseB = f1; } } for (var k = 0u; k < backN(i); k++) { let nb = backAt(i, k, p, n1, n2); if (nb == NONE) { continue; } let e = treeRel(i, nb); let l = length(e); bondF += e * ((l - restTo(nb, g.size, role, 1.0)) / max(l, 1e-4)); } vel += ((bondF - baseB) * 3.0 + baseB + bendOn(i, gr) * 2.0) * (g.adhesion * 60.0 * h); vel += beatPull(i, gr, g.size, vD, fr0); if (bondsNow[o + 9u] != 0u) { vel = vel * exp(-6.0 * h) + fw.xy * h; } let sp = length(vel); if (sp > sim.maxSpeed) { vel *= sim.maxSpeed / sp; } pos += (vel + pf.zw) * h; pos += suckFlow(p.id, pos, h); let sc = handPush(pos); if (any(sc != vec2f(0.0))) { pos += sc; vel += normalize(sc) * max(0.0, 1.0 - dot(vel, normalize(sc))); } if (inIce(p.pos)) { pos = p.pos; vel = vec2f(0.0); } if (subK + 1u < sim.ticks) { let w = bitcast<vec4u>(vec4f(pos, vel)); let st = subSlot(i, subK + 1u); for (var k = 0u; k < 4u; k++) { bondsNow[st + k] = w[k]; } } else { parts[i].pos = wrapPos(pos); parts[i].vel = vel; } }