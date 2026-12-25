const MAXK = 1024u;
const FIRST_LIFE = 5u;
const SILT = 0u;
const HUSK = 2u;
const LITTER = 0x8000u;
const STONE = 3u;
const NONE = 0xffffffffu;
const MEAL_CLAIM = 0x80000000u;
const MAX_CELLS = 524288u;
const META_POP = 1040u;
const META_DEATH = 2064u;
const META_ENERGY = 2128u;
const META_CLAIM = 2322u;
const TAU = 6.28318530718;
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
struct Genome { sig: array<vec4u, 3>, dev: vec4u, radius: f32, beta: f32, force: f32, drag: f32, metab: f32, lifespan: f32, reproE: f32, share: f32, dGlint: f32, dHusk: f32, dFlesh: f32, mutRate: f32, hue: f32, sat: f32, lum: f32, size: f32, shape: f32, pulse: f32, roleHue: f32, advect: f32, swim: f32, align: f32, photo: f32, col: u32, parent: u32, serial: u32, born: f32, depth: u32, adhesion: f32, calcify: f32, topt: f32, tol: f32, beat: vec4f, tail: vec4f, }
fn roleOf(info: u32) -> u32 { return (info >> 4u) & 3u; }
const JELLY_TORN = 1u << 30u;
const WILL_BITS = 0x0f000000u;
struct Grow { tree: bool, angle: f32, every: u32, curl: f32, pattern: u32, depth: u32, beat: vec3f }
fn growOf(g: Genome) -> Grow { let w = unpack4x8unorm(g.dev.w); let every = g.dev.z >> 29u; let curl = w.y * 2.0 - 1.0; return Grow(g.dev.x >= 0x80000000u, mix(0.25, 2.1, f32(g.dev.y >> 24u) / 255.0), select(every, 2u, every == 1u), curl * curl * curl * 0.7, min(u32(w.z * 5.0), 4u), min(u32(w.w * 4.0), 3u), vec3f(g.beat.x, g.beat.y * TAU, g.beat.z)); }
fn turnAngle(gr: Grow, turn: u32, gen: u32) -> f32 { let curl = select(gr.curl, -gr.curl, gr.pattern == 4u && (gen & 1u) == 1u); let side = f32(turn == 1u) - f32(turn == 2u); return curl + side * gr.angle * select(1.0, 0.5, gr.pattern == 3u); }
fn rot2(v: vec2f, a: f32) -> vec2f { let c = cos(a); let s = sin(a); return vec2f(c * v.x - s * v.y, s * v.x + c * v.y); }
fn hsl2rgb(h: f32, s: f32, l: f32) -> vec3f { let k = (vec3f(0.0, 8.0, 4.0) + vec3f(h * 12.0)) % vec3f(12.0); let a = s * min(l, 1.0 - l); return vec3f(l) - a * clamp(min(k - vec3f(3.0), vec3f(9.0) - k), vec3f(-1.0), vec3f(1.0)); }
fn roleColor(g: Genome, r: u32) -> vec3f { return hsl2rgb(fract(g.hue + f32(r) * g.roleHue + 1.0), g.sat, g.lum * (1.0 - 0.08 * f32(r))); }
struct Sim { world: vec2f, grid: vec2u, count: u32, frame: u32, dt: f32, time: f32, season: f32, abio: f32, seed: u32, maxSpeed: f32, seedKinds: u32, pSilt: f32, wph0: f32, pHusk: f32, ambient: f32, wph1: f32, wph2: f32, wph3: f32, waves: array<vec4f, 4>, tide: array<vec4f, 4>, tidePh: vec4f, rock: vec4f, tick: u32, ticks: u32, tbg: f32, maxScan: u32, pond: vec4f, weather: vec4f, duck: vec4f, duckB: vec4f, drops: array<vec4f, 4>, hand: Hand, watch: vec4f, watchEv: vec4u, edgePh: vec4f, wraps: vec4u, }
struct Hand { lamp: vec4f, stage: vec4f, rod: vec4f, cut: vec4f, more: vec4f, ids: vec4u, suck: vec4f, needle: vec4f, wake: vec4f, eddies: array<vec4f, 20>, }
@group(0) @binding(0) var<uniform> sim: Sim;
@group(0) @binding(1) var<storage, read_write> parts: array<Particle>;
@group(0) @binding(4) var<storage, read_write> countsA: array<atomic<u32>>;
@group(0) @binding(8) var<storage, read_write> aux: array<vec2u>;
const LIVE_BIT = 0x80000000u;
@group(0) @binding(9) var<storage, read_write> intent: array<vec4u>;
@group(0) @binding(10) var<storage, read_write> genomes: array<Genome>;
@group(0) @binding(11) var<storage, read_write> ledger: array<atomic<u32>>;
const SPL_WORDS = 22529u;
const SPL_CAUSE = 1025u;
const SPL_NC = 8u;
fn splBase() -> u32 { return arrayLength(&ledger) - SPL_WORDS - HAND_WORDS - NOTE_WORDS - HEAT_ACC_WORDS; }
const HAND_WORDS = 38732u;
const PIPE_TAKE = 256u;
const PIPE_TAKE_W = 8u;
const H_TAKEN = 2048u;
fn handAt() -> u32 { return arrayLength(&ledger) - HAND_WORDS - NOTE_WORDS - HEAT_ACC_WORDS; }
const NOTE_WORDS = 16388u;
const NOTE_MAX = 2048u;
const NOTE_W = 8u;
const NOTE_LITTER = 33554432u;
const EV_KILL = 1u;
const EV_GRAZED = 2u;
const EV_BITE = 3u;
const EV_SCAVENGE = 4u;
const EV_BIRTH = 5u;
const EV_NEEDLE = 15u;
fn noteAt() -> u32 { return arrayLength(&ledger) - NOTE_WORDS - HEAT_ACC_WORDS; }
fn watched(pos: vec2f) -> bool { var d = pos - sim.watch.xy; d -= sim.world * floor(d / sim.world); return sim.watch.z > 0.0 && d.x < sim.watch.z && d.y < sim.watch.w; }
fn note(ev: u32, kind: u32, id: u32, pos: vec2f, ak: u32, aid: u32, apos: vec2f) { if (!watched(pos) || (sim.watchEv.x & (1u << (ev & 31u))) == 0u) { return; } if ((ev & 31u) == EV_BITE && pcg(id ^ (sim.tick * 2654435761u)) > sim.watchEv.y) { return; } let b = noteAt(); let o = b + 4u + (atomicAdd(&ledger[b], 1u) % NOTE_MAX) * NOTE_W; atomicStore(&ledger[o], ev | ((kind & 1023u) << 5u) | ((ak & 1023u) << 15u)); atomicStore(&ledger[o + 1u], id); atomicStore(&ledger[o + 2u], aid); atomicStore(&ledger[o + 3u], bitcast<u32>(pos.x)); atomicStore(&ledger[o + 4u], bitcast<u32>(pos.y)); atomicStore(&ledger[o + 5u], sim.tick); atomicStore(&ledger[o + 6u], bitcast<u32>(apos.x)); atomicStore(&ledger[o + 7u], bitcast<u32>(apos.y)); }
fn noteSelf(ev: u32, kind: u32, id: u32, pos: vec2f) { note(ev, kind, id, pos, 0u, NONE, pos); }
fn drawn(id: u32) -> bool { let n = sim.hand.ids.w; let b = handAt(); var lo = 0u; var hi = n; while (lo < hi) { let mid = (lo + hi) / 2u; if (atomicLoad(&ledger[b + mid]) < id) { lo = mid + 1u; } else { hi = mid; } } return lo < n && atomicLoad(&ledger[b + lo]) == id; }
const HEAT_ACC_WORDS = 2u * MAX_CELLS + 4u + 64u;
fn heatAccAt() -> u32 { return arrayLength(&ledger) - HEAT_ACC_WORDS; }
fn splCause(k: u32, c: u32) { atomicAdd(&ledger[splBase() + SPL_CAUSE + k * SPL_NC + c], 1u); }
@group(0) @binding(14) var<storage, read_write> stoneGrid: array<atomic<u32>>;
const HEAT_ON = true;
fn pcg(v: u32) -> u32 { let s = v * 747796405u + 2891336453u; let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
fn rnd(s: ptr<function, u32>) -> f32 { *s = pcg(*s); return f32(*s >> 8u) / 16777216.0; }
fn cellOf(p: vec2f) -> u32 { let g = vec2i(sim.grid); let c = clamp(vec2i(floor(p)), vec2i(0), g - vec2i(1)); return u32(c.y) * sim.grid.x + u32(c.x); }
fn handD(p: vec2f, c: vec2f) -> vec2f { var d = p - c; d -= sim.world * round(d / sim.world); return d; }
fn wrapPos(p: vec2f) -> vec2f { return p - sim.world * floor(p / sim.world); }
fn wrapCell(x: i32, y: i32) -> u32 { let gw = i32(sim.grid.x); let gh = i32(sim.grid.y); return u32(((y % gh) + gh) % gh) * sim.grid.x + u32(((x % gw) + gw) % gw); }
const REEF_FIX = 64.0;
fn dietGuild(g: Genome) -> u32 { if (g.photo > 0.55) { return 0u; } let m = max(g.dFlesh, max(g.dHusk, g.dGlint)); if (g.dFlesh >= m) { return 2u; } if (g.dHusk >= m) { return 3u; } return 1u; }
fn ledgerGuild(g: Genome) -> u32 { let dg = dietGuild(g); if (0u != 2u) { return dg; } if (dg != 0u) { return 3u; } if (g.adhesion <= 0.15) { return 2u; } return select(0u, 1u, growOf(g).tree); }
fn newId() -> u32 { var id = atomicAdd(&ledger[0], 1u); if (id == NONE) { id = atomicAdd(&ledger[0], 1u); } return id; }
fn noteBy(ev: u32, p: Particle, a: u32) { if (!watched(p.pos)) { return; } if (a < sim.count) { let q = parts[a]; note(ev, p.kind, p.id, p.pos, q.kind, q.id, q.pos); } else { noteSelf(ev, p.kind, p.id, p.pos); } }
var<workgroup> hist: array<atomic<u32>, MAXK>;
var<workgroup> roleHist: array<atomic<u32>, 3>;
const MATTER_COPIES = 32u;
var<workgroup> matterHist: array<atomic<u32>, FIRST_LIFE * MATTER_COPIES>;
fn jellyBody(p: Particle, i: u32) -> bool { if (1.0 <= 0.0) { return false; } let g = &genomes[p.kind]; let adh = (*g).adhesion; if ((*g).tail.w < 0.5 || (*g).photo <= 0.55 || (*g).dev.x >= 0x80000000u || adh <= 0.15 || (adh - 0.5) / 0.4 > 0.9) { return false; } return (p.info & JELLY_TORN) != 0u || intent[i].z != NONE || intent[i].w != NONE; }
@compute @workgroup_size(256) fn resolveCount(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_index) l: u32) { for (var k = l; k < MAXK; k += 256u) { atomicStore(&hist[k], 0u); } if (l < FIRST_LIFE * MATTER_COPIES) { atomicStore(&matterHist[l], 0u); } if (l < 3u) { atomicStore(&roleHist[l], 0u); } workgroupBarrier(); let i = gid.x; if (i < sim.count) { var p = parts[i]; if (p.kind < FIRST_LIFE) { intent[i].z = NONE; intent[i].w = NONE; } else if ((p.id == sim.hand.ids.x || (any(sim.hand.needle.zw != vec2f(0.0)) && length(handD(p.pos, sim.hand.needle.xy)) < 0.12)) && !jellyBody(p, i)) { atomicAdd(&ledger[META_DEATH + 4u * ledgerGuild(genomes[p.kind]) + 3u], 1u); splCause(p.kind, 3u); noteSelf(EV_NEEDLE, p.kind, p.id, p.pos); p.energy = 1.3 * genomes[p.kind].size * 0.3; p.kind = HUSK; p.age = 0.0; p.vel *= 0.2; p.info = (p.info & 0xffff7ff0u) | 3u; atomicAdd(&ledger[META_ENERGY + 61u], 1u); parts[i] = p; } else if (sim.hand.suck.z > 0.0 && length(handD(p.pos, sim.hand.suck.xy)) < 0.3 && (sim.hand.suck.w > 0.0 || drawn(p.id))) { let b = handAt(); let k = atomicAdd(&ledger[b + H_TAKEN], 1u); if (k < PIPE_TAKE) { let o = b + H_TAKEN + 1u + k * PIPE_TAKE_W; let w = array<u32, 6>(p.kind, bitcast<u32>(p.energy), bitcast<u32>(p.age), p.id, p.col, p.info); for (var q = 0u; q < 6u; q++) { atomicStore(&ledger[o + q], w[q]); } for (var q = 0u; q < 2u; q++) { let j = intent[i][q + 2u]; atomicStore(&ledger[o + 6u + q], select(NONE, parts[min(j, sim.count - 1u)].id, j < sim.count)); } var s = pcg(p.id ^ sim.seed); p.pos = vec2f(rnd(&s), rnd(&s)) * sim.world; p.kind = SILT; p.energy = 0.0; p.vel = vec2f(0.0); p.age = 0.0; p.info = p.info & 0xffffffc0u; intent[i].z = NONE; intent[i].w = NONE; parts[i] = p; } } let c = atomicLoad(&ledger[META_CLAIM + i]); if (c != 0u) { atomicStore(&ledger[META_CLAIM + i], 0u); var action = 0u; var act = 0u; var ck = 0u; var bites = 1.0; var by = c - 1u; if ((c & MEAL_CLAIM) != 0u) { let cls = (c >> 29u) & 3u; by = select((c & 0x1fffffffu) - 1u, NONE, cls == 3u); act = select(1u, 3u, cls == 3u); ck = select(HUSK, select(NONE, p.kind, p.kind >= FIRST_LIFE), cls == 0u || cls == 3u); if (cls == 3u) { bites = f32(min(c & 0xffffu, sim.ticks)); } } else { action = intent[c - 1u].x; act = action & 3u; ck = (action >> 2u) & 1023u; } if (act == 1u && p.kind == ck) { if (p.kind >= FIRST_LIFE) { atomicAdd(&ledger[META_DEATH + 4u * ledgerGuild(genomes[p.kind]) + 3u], 1u); splCause(p.kind, 3u); noteBy(EV_KILL, p, by); p.energy = 1.3 * genomes[p.kind].size * 0.3; p.kind = HUSK; p.age = 0.0; p.vel *= 0.2; p.info = (p.info & 0xffff7ff0u) | 3u; atomicAdd(&ledger[META_ENERGY + 61u], 1u); } else { if (p.kind == HUSK) { atomicAdd(&ledger[META_ENERGY + select(63u, 62u, (p.info & LITTER) != 0u)], 1u); noteBy(EV_SCAVENGE | select(0u, NOTE_LITTER, (p.info & LITTER) != 0u), p, by); } p.kind = SILT; p.energy = 0.0; p.vel = vec2f(0.0); p.age = 0.0; p.info = (p.info & 0xffffffc0u) | 3u; } } else if (act == 3u && p.kind == ck) { if (p.kind >= FIRST_LIFE) { p.energy -= 0.5 * bites; noteBy(select(EV_BITE, EV_GRAZED, p.energy <= 0.0), p, by); if (p.energy <= 0.0) { atomicAdd(&ledger[META_DEATH + 4u * ledgerGuild(genomes[p.kind]) + 3u], 1u); splCause(p.kind, 3u); p.energy = 1.3 * genomes[p.kind].size; p.kind = HUSK; p.age = 0.0; p.info = (p.info & 0xffff7ff0u) | 3u | LITTER; atomicAdd(&ledger[META_ENERGY + 60u], 1u); } } } else if (act == 2u && ck == HUSK && p.kind == SILT) { p.kind = HUSK; p.energy = bitcast<f32>(intent[c - 1u].y); p.age = 0.0; p.vel *= 0.2; p.info = (p.info & 0xffff7fc0u) | 11u | LITTER; p.col = pack4x8unorm(vec4f(0.36, 0.30, 0.14, 1.0)); } else if (act == 2u && ck >= FIRST_LIFE && p.kind == SILT) { let cr = (action >> 12u) & 3u; let gen = (action >> 14u) & 4095u; let bud = (action >> 26u) & 15u; p.kind = ck; p.energy = bitcast<f32>(intent[c - 1u].y); p.age = 0.0; p.vel = vec2f(0.0); { let mother = parts[c - 1u]; var toward = p.pos - mother.pos; toward -= sim.world * round(toward / sim.world); var dir = select(vec2f(1.0, 0.0), normalize(toward), dot(toward, toward) > 1e-10); let gr = growOf(genomes[ck]); let gm = intent[c - 1u].z; if ((gr.tree || (bud >> 2u) == 2u) && genomes[ck].adhesion > 0.15 && ck == mother.kind && gm < sim.count && parts[gm].kind == ck) { var hd = mother.pos - parts[gm].pos; hd -= sim.world * round(hd / sim.world); if (dot(hd, hd) > 1e-10) { dir = rot2(normalize(hd), select(0.0, turnAngle(gr, bud & 3u, gen), gr.tree)); } } let gap = 0.085 * genomes[ck].size * (2.0 - 0.12 * f32(roleOf(mother.info) + cr)) * 0.95; p.pos = wrapPos(mother.pos + dir * gap); p.vel = mother.vel; } p.id = newId(); p.col = pack4x8unorm(vec4f(roleColor(genomes[ck], cr), 1.0)); p.info = ((gen & 255u) << 16u) | (parts[c - 1u].info & WILL_BITS) | (bud << 28u) | (cr << 4u) | 9u; noteBy(EV_BIRTH, p, c - 1u); intent[i].z = select(NONE, c - 1u, genomes[ck].adhesion > 0.15); intent[i].w = NONE; atomicAdd(&ledger[2], 1u); atomicAdd(&ledger[META_DEATH + 4u * ledgerGuild(genomes[ck])], 1u); splCause(ck, 0u); } parts[i] = p; } let cell = cellOf(p.pos); let alive = p.kind >= FIRST_LIFE; let r = atomicAdd(&countsA[select(cell, MAX_CELLS + cell, alive)], 1u); aux[i] = vec2u(cell, select(r, r | LIVE_BIT, alive)); if (p.kind == STONE) { if ((p.info & 15u) != 0u) { let u = p.pos - 0.5; let i0 = vec2i(floor(u)); let t = u - floor(u); let w00 = u32(round(REEF_FIX * (1.0 - t.x) * (1.0 - t.y))); let w10 = u32(round(REEF_FIX * t.x * (1.0 - t.y))); let w01 = u32(round(REEF_FIX * (1.0 - t.x) * t.y)); atomicAdd(&stoneGrid[wrapCell(i0.x, i0.y)], w00); atomicAdd(&stoneGrid[wrapCell(i0.x + 1, i0.y)], w10); atomicAdd(&stoneGrid[wrapCell(i0.x, i0.y + 1)], w01); atomicAdd(&stoneGrid[wrapCell(i0.x + 1, i0.y + 1)], u32(REEF_FIX) - w00 - w10 - w01); } else { atomicAdd(&stoneGrid[cell], 0x10000u); } } if (p.kind == HUSK && HEAT_ON) { atomicAdd(&ledger[heatAccAt() + MAX_CELLS + cell], 1u); } if (p.kind == HUSK && (p.info & LITTER) != 0u) { atomicAdd(&ledger[META_DEATH + 60u], 1u); } if (p.kind >= FIRST_LIFE) { atomicAdd(&hist[p.kind % MAXK], 1u); atomicAdd(&roleHist[roleOf(p.info)], 1u); } else { atomicAdd(&matterHist[p.kind * MATTER_COPIES + l % MATTER_COPIES], 1u); } } workgroupBarrier(); for (var k = l; k < MAXK; k += 256u) { var v = atomicLoad(&hist[k]); if (k < FIRST_LIFE) { for (var c = 0u; c < MATTER_COPIES; c++) { v += atomicLoad(&matterHist[k * MATTER_COPIES + c]); } } if (v > 0u) { atomicAdd(&ledger[META_POP + k], v); } } if (l < 3u) { let v = atomicLoad(&roleHist[l]); if (v > 0u) { atomicAdd(&ledger[12u + l], v); } } }