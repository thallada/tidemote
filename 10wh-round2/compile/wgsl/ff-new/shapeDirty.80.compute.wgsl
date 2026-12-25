diagnostic(off, derivative_uniformity);
const MAXK = 1024u;
const FIRST_LIFE = 5u;
struct Genome { sig: array<vec4u, 3>, dev: vec4u, radius: f32, beta: f32, force: f32, drag: f32, metab: f32, lifespan: f32, reproE: f32, share: f32, dGlint: f32, dHusk: f32, dFlesh: f32, mutRate: f32, hue: f32, sat: f32, lum: f32, size: f32, shape: f32, pulse: f32, roleHue: f32, advect: f32, swim: f32, align: f32, photo: f32, col: u32, parent: u32, serial: u32, born: f32, depth: u32, adhesion: f32, calcify: f32, topt: f32, tol: f32, beat: vec4f, tail: vec4f, }
fn sheathOf(g: Genome) -> bool { return g.photo > 0.55 && g.tail.w >= 0.5; }
fn pierceOf(g: Genome) -> bool { return g.photo <= 0.4 && g.tail.w >= 0.5; }
fn pcgHash(v: u32) -> u32 { let s = v * 747796405u + 2891336453u; let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
fn renderHash(id: u32) -> f32 { return f32(pcgHash(id)) / 4294967296.0; }
fn orderOf(info: u32) -> u32 { return info >> 30u; }
struct View { cam: vec2f, world: vec2f, res: vec2f, ppu: f32, pointSize: f32, pointGain: f32, lineGain: f32, linkR: f32, time: f32, selId: u32, matterGain: f32, focusOn: u32, roleMask: u32, stateMode: u32, mute: f32, memberKind: u32, memberN: u32, detail: u32, culled: u32, splat: f32, tightFrom: f32, level: f32, flags: u32, interiorFrom: f32, tightSpan: f32, tide: array<vec4f, 4>, tidePh: vec4f, sun: vec4f, lamp: vec4f, crumble: array<vec4f, 4>, bond: f32, jellyStamp: u32, jellyCols: u32, wraps: u32, needle: vec4f, simT: f32, shownLag: f32, anim: f32, simRec: f32, }
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(2) var<storage, read> genomes: array<Genome>;
fn choosePlan(g: Genome, role: u32) -> u32 { let gene = (u32(g.shape) + role * 5u) % 12u; if (renderHash(g.serial ^ g.sig[0].x) > 0.28) { return gene; } if (g.calcify > 0.55) { return select(7u, 4u, gene % 2u == 0u); } if (g.adhesion > 0.7) { return select(10u, 3u, gene % 2u == 0u); } if (g.advect < 0.18 && g.swim < 0.25) { return 9u; } if (g.photo > 0.6) { return select(3u, 11u, gene % 2u == 0u); } if (g.dFlesh > 0.6) { return select(1u, 2u, gene % 2u == 0u); } if (g.swim > 0.6) { return select(5u, 6u, gene % 2u == 0u); } return gene; }
@group(0) @binding(26) var<storage, read_write> shapeList: array<atomic<u32>>;
@group(0) @binding(28) var<storage, read_write> shapeArgs: array<atomic<u32>, 3>;
@group(0) @binding(27) var<storage, read_write> shapeBaked: array<u32>;
@compute @workgroup_size(64) fn shapeDirty(@builtin(global_invocation_id) gid: vec3u) { let k = gid.x; if (k >= arrayLength(&genomes) || k >= arrayLength(&shapeBaked)) { return; } let serial = genomes[k].serial; if (serial == shapeBaked[k]) { return; } bondKinds(k); let n = atomicAdd(&shapeArgs[2], 1u); if (n < atomicLoad(&shapeList[0])) { atomicStore(&shapeList[1u + n], k); shapeBaked[k] = serial; } else { atomicSub(&shapeArgs[2], 1u); } }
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
const JELLY_SP_PIERCE = 1u << 12u;
@group(0) @binding(34) var<storage, read_write> bondSpW: array<u32>;
fn bondKinds(k: u32) { if (k >= MAXK || 65568u + k >= arrayLength(&bondSpW)) { return; } if (k < FIRST_LIFE || k >= arrayLength(&genomes)) { bondSpW[65568u + k] = 0xffu; return; } let g = genomes[k]; let tail = g.dev.x < 0x80000000u && g.adhesion > 0.15 && g.tail.x > 0.0; bondSpW[65568u + k] = bondKindOf(k, k, 0u, 0u) | select(0u, 1u << 8u, tail) | (select(BOND_HYPHA, BOND_STALK, g.beat.x > 0.0) << 9u) | select(0u, JELLY_SP_PIERCE, pierceOf(g)); }