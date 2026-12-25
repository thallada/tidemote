const FIRST_LIFE = 5u;
const CYST = 14u;
const NONE = 0xffffffffu;
const MAX_CELLS = 524288u;
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 }
struct Genome { sig: array<vec4u, 3>, dev: vec4u, radius: f32, beta: f32, force: f32, drag: f32, metab: f32, lifespan: f32, reproE: f32, share: f32, dGlint: f32, dHusk: f32, dFlesh: f32, mutRate: f32, hue: f32, sat: f32, lum: f32, size: f32, shape: f32, pulse: f32, roleHue: f32, advect: f32, swim: f32, align: f32, photo: f32, col: u32, parent: u32, serial: u32, born: f32, depth: u32, adhesion: f32, calcify: f32, topt: f32, tol: f32, beat: vec4f, tail: vec4f, }
fn roleOf(info: u32) -> u32 { return (info >> 4u) & 3u; }
const JELLY_TORN = 1u << 30u;
const JELLY_PIERCED = 1u << 31u;
const TEAR_SPILL = 38u;
fn genOf(info: u32) -> u32 { return (info >> 16u) & 255u; }
fn orderOf(info: u32) -> u32 { return info >> 30u; }
fn tailCell(g: Genome, info: u32) -> bool { return g.dev.x < 0x80000000u && g.adhesion > 0.15 && g.tail.x > 0.0 && orderOf(info) == 2u; }
struct Sim { world: vec2f, grid: vec2u, count: u32, frame: u32, dt: f32, time: f32, season: f32, abio: f32, seed: u32, maxSpeed: f32, seedKinds: u32, pSilt: f32, wph0: f32, pHusk: f32, ambient: f32, wph1: f32, wph2: f32, wph3: f32, waves: array<vec4f, 4>, tide: array<vec4f, 4>, tidePh: vec4f, rock: vec4f, tick: u32, ticks: u32, tbg: f32, maxScan: u32, pond: vec4f, weather: vec4f, duck: vec4f, duckB: vec4f, drops: array<vec4f, 4>, hand: Hand, watch: vec4f, watchEv: vec4u, edgePh: vec4f, wraps: vec4u, }
struct Hand { lamp: vec4f, stage: vec4f, rod: vec4f, cut: vec4f, more: vec4f, ids: vec4u, suck: vec4f, needle: vec4f, wake: vec4f, eddies: array<vec4f, 20>, }
struct Lite { pos: vec2f, kr: u32, col: u32, vel: u32, s0: u32, s1: u32, pad: u32 }
@group(0) @binding(0) var<uniform> sim: Sim;
@group(0) @binding(1) var<storage, read_write> parts: array<Particle>;
@group(0) @binding(2) var<storage, read_write> sortedFull: array<Particle>;
@group(0) @binding(3) var<storage, read_write> sortedLite: array<Lite>;
@group(0) @binding(6) var<storage, read_write> cellStart: array<u32>;
@group(0) @binding(8) var<storage, read_write> aux: array<vec2u>;
const LIVE_AT = MAX_CELLS + 1u;
const LIVE_BIT = 0x80000000u;
const JELLY_WALL = 1u << 16u;
const JELLY_PIERCE = 1u << 17u;
const JELLY_RENT = 1u << 18u;
const JELLY_HOLE = 1u << 19u;
const JELLY_PAD = 3u;
@group(0) @binding(9) var<storage, read_write> intent: array<vec4u>;
@group(0) @binding(10) var<storage, read_write> genomes: array<Genome>;
@group(0) @binding(12) var<storage, read_write> livingList: array<u32>;
@group(0) @binding(13) var<storage, read_write> frameCtr: array<atomic<u32>, 12>;
@group(0) @binding(15) var<storage, read_write> bondsNow: array<u32>;
const BW = 9u;
fn sortedAt(a: vec2u) -> u32 { if ((a.y & LIVE_BIT) != 0u) { return cellStart[a.x] + (a.y & ~LIVE_BIT); } return cellStart[a.x] + cellStart[LIVE_AT + a.x] + a.y; }
var<workgroup> wgCount: atomic<u32>;
var<workgroup> wgBase: u32;
@compute @workgroup_size(256) fn scatterMain(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_index) l: u32) { if (l == 0u) { atomicStore(&wgCount, 0u); } workgroupBarrier(); let i = gid.x; var dst = NONE; var slot = NONE; if (i < sim.count) { let a = aux[i]; dst = sortedAt(a); let p = parts[i]; sortedFull[dst] = p; var partners = vec2u(NONE); if (p.kind >= FIRST_LIFE) { for (var k = 0u; k < 2u; k++) { let j = intent[i][k + 2u]; if (j < sim.count && j != i) { partners[k] = sortedAt(aux[j]); } } } bondsNow[dst * BW] = partners.x; bondsNow[dst * BW + 1u] = partners.y; bondsNow[dst * BW + 2u] = 0u; let role = roleOf(p.info); let sig = genomes[p.kind].sig[role].xy; let plant = select(0u, 1u << 12u, (p.kind >= FIRST_LIFE && genomes[p.kind].photo > 0.4)); let hunter = select(0u, 1u << 14u, p.kind >= FIRST_LIFE && genomes[p.kind].dFlesh > 0.5 && genomes[p.kind].photo <= 0.4); let tailBit = select(0u, 1u << 15u, p.kind >= FIRST_LIFE && tailCell(genomes[p.kind], p.info)); let cyst = p.kind >= FIRST_LIFE && (p.info & 15u) == CYST; var jelly = 0u; if (1.0 > 0.0 && p.kind >= FIRST_LIFE && !cyst && genomes[p.kind].tail.w >= 0.5) { let g = &genomes[p.kind]; let photo = g.photo; let adh = g.adhesion; let bonded = partners.x != NONE || partners.y != NONE; if (photo > 0.55 && (bonded || (p.info & JELLY_TORN) != 0u) && adh > 0.15 && g.dev.x < 0x80000000u && tailBit == 0u && (adh - 0.5) / 0.4 <= 0.9) { jelly = select(select(0u, JELLY_RENT | select(0u, JELLY_HOLE, (p.info & JELLY_PIERCED) != 0u), genOf(p.info) < TEAR_SPILL), JELLY_WALL, (p.info & JELLY_TORN) == 0u); } if (photo <= 0.4 && p.energy < (g.reproE + 1.3 * g.size + max(0.0, 60.0 * g.metab / g.share - g.reproE)) * 1.0) { jelly = JELLY_PIERCE; } } sortedLite[dst] = Lite(p.pos, p.kind | (role << 10u) | plant | hunter | tailBit | jelly | select(0u, 1u << 13u, cyst), p.col, pack2x16float(p.vel), sig.x, sig.y, (bitcast<u32>(0.085 * genomes[p.kind].size * (1.0 - 0.12 * f32(role))) & ~JELLY_PAD) | select((jelly >> 16u) & JELLY_PAD, JELLY_PAD, (jelly & JELLY_RENT) != 0u)); if (p.kind >= FIRST_LIFE) { slot = atomicAdd(&wgCount, 1u); } } workgroupBarrier(); if (l == 0u) { wgBase = atomicAdd(&frameCtr[0], atomicLoad(&wgCount)); } let base = workgroupUniformLoad(&wgBase); if (slot != NONE) { livingList[base + slot] = dst; } }