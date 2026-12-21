// WGSL for the Tidemote biosphere.
// Kinds: 0 silt, 1 (unused: once glint), 2 husk, 3 stone, 4 framboid, 5..1023 living genomes.
// Each living genome has up to three cell roles with their own signatures.

import { SEA, SEA_N, SEA_CASCADES, SEA_LAYERS } from './sea.js';
import { SRGB_WGSL } from './hdr.js';

export const MAXK = 1024;
export const FIRST_LIFE = 5;
export const STONE = 3;
// grid cells at most: K.density particles to a cell, 2^19 holds 8M particles with room
export const MAX_CELLS = 1 << 19;
// the heat field's words (b.thermal): four blocks of MAX_CELLS (temperature, floor, freeze order, ice), then ICE_N and HOT_N
export const THERMAL_WORDS = 4 * MAX_CELLS + 4;
// after them, never saved: the ice as drawn (ICE_SHOW_WGSL), the heat field's eased toward it in real time, a block
// of MAX_CELLS, then whether any is drawn
export const ICE_SHOWN = THERMAL_WORDS;
export const ICE_SHOWN_ANY = ICE_SHOWN + MAX_CELLS;
// then each ice grain's stem axis as drawn (iceAxesMain; iceGrain), a block of MAX_CELLS (the grains are fewer than
// the grid's cells: ICE_GS is over a unit)
export const ICE_AXES = ICE_SHOWN_ANY + 4;
export const ICE_WORDS = ICE_AXES + MAX_CELLS;
// the ice's grains' spacing (world units; iceLook's ICE_GS)
const ICE_GRAIN = 2.0;
// The water seen in tiles (TILES × TILES of them over the world, a word a row and a bit a column): which hold ice and
// which water warm enough that bubbles may show near it, ice's rows then hot water's (b.heatTiles; heatMain, and the
// ice still drawn, ICE_SHOW_WGSL; compPick)
export const TILES = 32;
// heatMain's workgroup: a thread a grid cell, whose threads then hand on the workgroup's tile bits a word each (its
// thread li the word li of 2 × TILES), so it is as wide as there are words
export const HEAT_WG = 2 * TILES;
export const META_SLOT = 16;
export const META_POP = META_SLOT + MAXK;
export const META_DEATH = META_POP + MAXK;
export const META_ENERGY = META_DEATH + 64;
// K.diag's counters, DIAG_STRIDE per diet guild (headless forks record them, tools/fastforward/fork-diag.cjs):
// once a second per cell its neighborhood, motion, light, hunger, energy and overlap (cells inside its
// core); at hunters' kill opportunities the kill funnel; and their contact density (animals within reach
// and twice reach).
export const DIAG_SLOTS = ['samples', 'crowd', 'silt', 'pack', 'kin', 'speed', 'photo', 'light', 'hungry', 'hungryFood', 'force', 'energy', 'overlap',
  'killOpp', 'preyInReach', 'tried', 'missed', 'lost', 'won', 'preyNear', 'preyNear2', 'huntSamples', 'perf', 'warmOff',
  // bonds to its own kind let go for their length (every tick); other species deep inside it, under half
  // their drawn radii summed (once a second)
  'torn', 'deepOther'];
export const DIAG_STRIDE = 26;
export const META_DIAG = META_ENERGY + 64;
export const META_CLAIM = META_DIAG + 5 * DIAG_STRIDE;
// The species ledger, observational (it feeds the chronicler, src/chronicler.js; nothing reads it back):
// SPL_WORDS more words at the ledger's end, after the claims, never saved with a world. Word 0 is the
// watch map's version and words SPL_MAP.. the map itself (a slot's watched index + 1, 0 if not
// watched), both written by the page. Then per slot, cumulative, SPL_CAUSES counters (zeroed when a
// mutant or a spark claims the slot); per pair of watched species (eater, eaten) its tries and its
// meals; and per slot a sample of where its cells are (sums of the cosines and sines of x and y around
// the torus, each (v + 1) * 127, and a count), taken afresh before each census that reads it (rangeMain).
export const SPL_WATCH = 64;
export const SPL_CAUSES = ['born', 'starved', 'old', 'eaten', 'scalded', 'stranded', 'cyst', 'woke'];
export const SPL_MAP = 1;
export const SPL_CAUSE = SPL_MAP + MAXK;
export const SPL_PAIR = SPL_CAUSE + MAXK * SPL_CAUSES.length;
export const SPL_RANGE = SPL_PAIR + SPL_WATCH * SPL_WATCH * 2;
export const SPL_WORDS = SPL_RANGE + MAXK * 5;
// rangeMain samples at most about this many particles (every stride-th, from a rotating start)
export const SPL_RANGE_SAMPLES = 32768;
// The annotations' record of what happens in view (docs/annotations.md; observational: nothing in the world reads
// it). The page sets sim.watch to the stretch of world it annotates (none: size 0, as in every headless run); each
// event there is written where it happens, into a ring at the ledger's end (after the hand's words): word 0 counts
// every record ever written (wrapping), then NOTE_MAX records of NOTE_W words: what happened (NOTE_EV) | the cell's
// kind << 5 | the doer's kind << 15 | NOTE_LITTER; the cell's id; the doer's id (NONE: none, or one a coarse step's
// grazing does not name); where it was (x, y); sim.tick; where the doer was (x, y).
export const NOTE_MAX = 2048;
export const NOTE_W = 8;
export const NOTE_WORDS = 4 + NOTE_MAX * NOTE_W;
export const NOTE_EV = ['', 'kill', 'grazed', 'bite', 'scavenge', 'birth', 'starved', 'old', 'scalded', 'dried', 'froze', 'cyst', 'woke', 'spark', 'rot', 'needle'];
export const NOTE_LITTER = 1 << 25;
// the temperatures the hand's heated stage and cold probe draw the water toward at full strength (the stage hotter
// than a boil, so the water under it comes to one; ice), and the share a second of the way there they take the water
// under them (at a quarter strength, a quarter of the way from the open water's temperature). Water boils at BOIL:
// no hotter (the heat goes into steam).
const STAGE = { hot: 115, cold: -20, rate: 0.8 };
const BOIL = 100;
// dissolved air comes out of water warmer than this (bubSet); a step counts the cells near it (heatMain, HOT_N)
const GAS_FROM = 42;
// the share of the light the hand's shade takes, pressed (hand.js; shadeOver shows it)
export const SHADE = 0.9;
// The needle in the water (docs/hand.md): its shaft's half-width, the length over which it tapers to its point, how
// much of it is in the water (it comes down steeply from above: the rest is over the water, out of focus, and
// touches nothing), and how near its point a cell must come to be pricked (world units). Close up wet is in the
// water; zoomed out, more of it is let down, so it stays wetPx css pixels long on the screen and sweeps more cells,
// up to wetMax (hand.wet, the page's).
// (slopPx: how far the pointer goes on the screen, CSS px, before a held needle cuts again: a finger's tremor never does)
// (tear: how near its point or stroke passes a jelly's cell to pierce it, just past the cells it kills, so the jelly opens
// where it is pressed and no wider)
export const NEEDLE = { w: 0.45, taper: 3, wet: 1.2, wetPx: 110, wetMax: 10, kill: 0.12, slopPx: 12, tear: 0.18 };
// The pipette comes into the water aslant: how much of it is in the water (sharp), how fast it goes out of focus up
// from there (world units of blur a world unit along it), and how out of focus an instrument is raised over the
// water (world units), the cells in its bore as much as its glass
export const PIPETTE_DOF = { wet: 0.6, rate: 0.035, raised: 0.5 };
// The pipette's working words (docs/hand.md), in the ledger after the species ledger: the cells it draws toward its
// tip (their IDs, sorted), those taken there (PIPE_TAKE_W words each: kind, energy, age, id, color, info, its
// partners' IDs), and what it sets down: a header, the species' genomes, the cells (9 words: species, offset,
// velocity, energy, age, color, info), the IDs of cells set down before that its cells bond to (and where they are found), and the bonds (a
// keeper, its partner and the keeper's slot; each a cell of this set-down or one of those IDs); with what came of
// it (how many grains were taken, each species' slot, each cell's index and new ID). The header: how many cells
// and species, the chance a grain of silt is taken for one, the tip, how many earlier cells and bonds. Never saved.
export const PIPE_MAX = 2048; // cells drawn, or set down, at once
export const PIPE_TAKE = 256; // cells taken at the tip in a frame
export const PIPE_TAKE_W = 8; // words per cell taken
export const PIPE_SP = 64; // species set down at once
export const PIPE_IDS = 64; // cells set down before that a set-down's cells bond to
export const PIPE_EARLIER = 0x4000; // a bond's end at or past this: one of those (PIPE_EARLIER + its index)
export const H_TAKEN = PIPE_MAX;
export const H_IN = H_TAKEN + 1 + PIPE_TAKE * PIPE_TAKE_W;
export const H_SP = H_IN + 8;
export const H_CELLS = H_SP + PIPE_SP * 58;
export const H_IDS = H_CELLS + PIPE_MAX * 9;
export const H_LINKS = H_IDS + 2 * PIPE_IDS;
export const H_OUT = H_LINKS + 2 * PIPE_MAX;
export const H_CUTS = H_OUT + 1 + PIPE_SP + 2 * PIPE_MAX; // the bonds the needle cut since the page last looked (heard)
// The ridden body (docs/hand.md, Riding): how many of its cells, then their IDs, sorted; every one takes on the will.
export const RIDE_MAX = 4096;
export const H_RIDE = H_CUTS + 1;
export const HAND_WORDS = H_RIDE + 1 + RIDE_MAX;
// Energy ledger per diet guild, in thousandths: light, (glint: unused), plant bites, husks, kills, upkeep,
// children, heat-making. META_ENERGY + 40.. holds the thermal sample (THERMAL_LEDGER).
export const ENERGY_SLOTS = ['light', 'glint', 'plant', 'husk', 'flesh', 'upkeep', 'children', 'heat'];
// Sampled once a second per living cell: the warmth it lives at (HEAT_BINS bins of HEAT_BIN degrees
// from 0), how many were torpid, and how many were heat-makers. Heat deaths per guild are
// META_DEATH + 20 + guild.
export const HEAT_BINS = 16;
export const HEAT_BIN = 3;
// framboids: how many have formed (seeded ones included), cumulative
export const THERMAL_LEDGER = { hist: 40, torpid: 56, makers: 57, framboidsMade: 58 };
// A pyrite framboid: its particle kind, and the cause code (info & 15) of one grown in a rotting pile.
export const FRAMBOID = 4;
export const FRAMBOID_GROWN = 12;
// The heat field: deposits (fixed point), then this step's temperatures.
export const HEAT_FIX = 1048576;
// a dormant living cell's cause code (info & 15)
export const CYST = 14;
// a cell woken from a cyst: its cause code, until it next encysts or dies (not a birth's, 9, which the soundtrack's
// scan, the auto camera's survey and the view take for a newborn; nothing in the step tells it from any other cause)
export const WOKE = 15;
export const P_BYTES = 40;
// the pipette's bore drawn as cells (vsTube): at most this many, of at most TUBE_K species
export const TUBE_N = 400;
export const TUBE_K = 16;
export const STUDIO_N = 64; // a mini-card's portrait drawn alone (setStudio): the most cells it holds
// The loupe's barrel distortion: its rim shows this many times its radius.
export const LOUPE_FIELD = 1.1;
export const PICK_WORDS = 12; // Particle's 10 words, then two partner IDs (NONE if absent).
export const G_BYTES = 224;
export const G_WORDS = 56;
export const LITE_BYTES = 32;
// a cell's drawn motion and events (ANIM_WGSL's Sway)
export const SWAY_BYTES = 120;
export const QUAD_HEAD = 56;
export const POINT_REC_MAX = 65536;
export const POINT_REC_BYTES = 208;
export const FLAG_SLOTS = 65536;
export const FLAG_BYTES = 48;
export const FLAG_MAX_DRAW = 16384;
export const EVFX_MAX = 256;
export const EVFX_BYTES = 48;
// the water's bend read back for the page's overlays: a grid this many points across and down the main view
export const SHIFT_W = 64, SHIFT_H = 36;
// A cell's two slots in the sway table (contactGather keeps its drawn motion there, by id): id modulo the table's
// length, or a second, differently hashed one when another cell in view holds the first. One slot each, two cells
// in view sharing one (ids grow with every birth, so it happens at any size, the more the more cells are in view)
// overwrote each other's record every frame, and both spun; with two, both slots held by others is about the square
// as rare, and a clash settles within a frame.
const SWAY_SLOTS = /* wgsl */ `
fn swaySlot2(id: u32, n: u32) -> u32 {
  let a = id % n;
  let b = (((id ^ (id >> 16u)) * 0x45d9f3bu) ^ 0x9e3779b9u) % n;
  return select(b, (a + 1u) % n, b == a);
}
`;
// Where the step's sort puts a particle, from its aux (resolveCount: its grid cell, and its rank among the cell's
// living, LIVE_BIT set, or among its matter): its grid cell's start, then its rank (past the cell's living, for
// matter). scatterMain moves it there, touchCarry follows it there.
const SORTED_AT = /* wgsl */ `fn sortedAt(a: vec2u) -> u32 {
  if ((a.y & LIVE_BIT) != 0u) { return cellStart[a.x] + (a.y & ~LIVE_BIT); }
  return cellStart[a.x] + cellStart[LIVE_AT + a.x] + a.y;
}
`;
// The selected cell's mind (mindMain): a header of MIND_HEAD words, then MIND_NBR living neighbors
// of MIND_NBR_WORDS words each. See parseMind in mind.js for the layout.
export const MIND_HEAD = 68;
export const MIND_NBR = 48;
export const MIND_NBR_WORDS = 8;
export const MIND_BYTES = (MIND_HEAD + MIND_NBR * MIND_NBR_WORDS) * 4;

export const DEFAULT_K = {
  density: 22,
  decay: 0.011,
  huskMin: 0.08,
  huskFrac: 0.5,
  eatR: 0.3,
  linkR: 0.42,
  bondBreak: 1.25,  // persistent bonds break beyond 1.25 × their formation range (linkR)
  sated: 1.0,       // cells stop feeding above this × the energy needed to divide
  killEvery: 4,     // handling time: kills only on every Nth meal opportunity
  biteEvery: 1,     // ...and bites of plant cells on every Nth
  plantPref: 0.1,   // how much a flesh-eater values plant cells relative to a grazer
  grazePref: 1,   // how much a grazer values a plant cell
  forage: 0.35,     // pull of husks on a hungry forager, relative to signature forces
  hunt: 0.12,       // pull of living prey on a hungry forager
  kinCrowd: 0.06,   // upkeep added per crowding same-species neighbor, excluding bond partners
  kinFree: 4,       // same-species neighbors tolerated before crowding costs
  anchorCost: 0.003, // upkeep for resisting the currents
  flowFeed: 0.8,    // anchored photosynthesizers gain this much per 0.2 cells/s of current flowing past
  bodyThrift: 0.15, // upkeep saved by a cell with two bonds: bodies share the cost of living
  kinShade: 0.25,   // how much a bonded body shades itself, relative to strangers
  armor: 1,         // bonded bodies resist being killed or bitten
  sheath: 1,        // a sheathed producer's body (its jelly, docs/ecosystem.md, Jelly) is a wall to strangers' cells: 0 drawn only
  sheathGap: 0.035, // ...its hull this far past its cells' edges (drawn, JELLY_FRAC; held, a plain stranger off the triangles its two nearest jelly cells make with their kept partners, two bodies of different species off each other's cells)
  sheathReach: 0.25, // ...those two sought within this past it (about a bond: in a gap the two whose bond spans it)
  sheathPull: 0.08, // ...and its jelly draws its cells together: each pulled toward the middle of its kind's wall cells near it, this (of a full overlap's push) at most...
  sheathPullReach: 0.25, // ...those within this of touching it, the pull full once their middle is this far off
  sheathPush: 2,    // ...and pushed out sheathPush times as stiffly as cells push each other...
  sheathCap: 0.3,   // ...but no harder than at this share of its margin and radius in (deeper in, it drifts out)
  sheathCost: 0.008, // upkeep of a producer making its jelly (× metab)
  pierceCost: 0.008, // upkeep of an eater able to pierce jelly (× metab)
  tearSpread: 15,   // a hungry piercer at a jelly's hull (or the needle) tears it there, and the tear runs through its body: a fresh tear's
                    // cell tears each of its kind's walls within a bond's reach at this rate a second (15: a body of 40 bursts in about
                    // half a second, an event, where 2 crept through it). A torn cell is no wall (any cell passes), its pull gone...
  tearSpill: 0.25,  // ...for its first 10 s spilling (this of a full overlap's push): a cell near a hole of its kind within tearSpillReach
                    // (where it was pierced: the opening, which stays) after it as it moves, and in the burst to it and out through it...
  tearSpillReach: 0.8,
  tearSpillSpeed: 0.4, // ...pushed only while slower than this (world units a second): an ooze, not cells thrown out...
  tearSurge: 4,     // ...but in the burst's first moments pushed 1 + this times as hard (6, to 2.8 a second, threw cells off, ricocheting far)...
  tearSurgeSpeed: 1.0, // ...and up to this fast (world units a second), easing to the ooze over 2.5 s: the contents surge out
  tearFade: 20,     // ...its jelly withering away over this many seconds (drawn: the hull thinning to nothing; DEFAULT_K's)...
  tearHeal: 60,     // ...till, this many seconds torn and bonded to its kind, it grows jelly again (over 10 s, then a wall; at most 117)
  foundJelly: 1,    // the share of founders and sparks with the jelly gene, × theirs (0: none, so it must arise by mutation)
  searchImage: 0.7, // chance a hunter or grazer misses living prey unlike its last catch
  specPow: 2,       // >0: a diet's share d earns d^specPow of a specialist's take; steep: mixing pays little
  photoPow: 3,      // light earned grows as photo^photoPow: steep, and an animal with a little photosynthesis gets nearly none
  mutScale: 3,      // scale on every species' chance that a birth is a mutant (a new species)
  plantRefuge: 0.25,   // an attack on an animal fails with this × the producers close around (up to refugeMax): prey hide in meadows
  flee: 0.5,          // an animal that does not hunt is pushed away from hunters within reach at this × its swimming
  recognize: 0.4,     // living prey (and plants) escape an eater whose receptors do not match their surface: up to this
                    // share of attempts on a perfectly mismatched one (coevolution, frequency-dependent predation)
  matterSkill: 1.0,   // eating a husk succeeds with (eatEff × that diet) / this, certain past it (0: always)
  catchSkill: 0.6,  // catch chance scales with eating skill (eatEff × preference), reaching certainty here
  nutrHalf: 8.0,    // silt grains nearby at which photosynthesis runs at half speed
  allee: 0.65,      // producers grow at (1 - allee) of their rate alone, rising to full among 3 of their own species
  swimCost: 0.018,
  kin: 0.8,
  socialN: 24,      // pair forces are averaged past this many particles within reach
  tissueSig: 0.2,   // how much of their signature forces the tightest species' kin keep (contact shapes them)
  tightFrom: 0.5,   // the adhesion where bodies start to close into tissue...
  tightSpan: 0.4,   // ...and how much more until they are tissue through and through
  bondLook: -1,     // view only: how bonds are drawn (docs/look.md, Bonds): below 0 each species' own kind (bondKind), 0..7
                    // every bond as that kind (0 wall, 1 bridge, 2 thread, 3 pad, 4 hypha, 5 stalk, 6 net, 7 jelly; tools/bondlab.mjs)
  // a bonded species whose growth plan says so grows as a tree, bonded mother to daughter only, from its
  // tips at the angles its plan sets (growOf), so it branches, curls, forks and zigzags
  growStiff: 2,     // how firmly a tree holds its angles (bendOn), relative to its bonds' pull
  treeAge: 0.25,    // how fast a tree's cell ages once it has grown a daughter (1: as any cell)
  growTipA: 10,     // seconds an animal colony's tip waits before budding again if it grows from its tips (beat.w;
                    // others grow up first, mature, as every cell does: a plant tree's tips too, or trees outgrow single cells)
  growFeed: 1,      // with bodyShare, rate (per second) at which a tree's grown cells pass their surplus on to their daughters
  // swimming trees: a thin body slips along its length more easily than sideways (resistive force theory),
  // so a wave run down a tree by its beat genes (amplitude, frequency, wavelength) drives it through the water
  sideDrag: 5,      // a tree's cell's drag across its branch, relative to along it (1: the same every way)
  // a beating tree's muscles (beatPull): each bond's two cells are brought a share beatMix a step toward the
  // relative velocity the beat asks across it, a wave of heading swing beatGain x the amplitude gene, its
  // cells' lateral speed at most beatTop (world units/s per unit of size)
  beatMix: 0.25,
  beatGain: 6,
  beatTop: 4,
  treeBond: 3,      // a beating tree's bonds' pull, relative to a body's (bond): its beat swings its cells hard
  tailOdds: 1,      // a packed body's tails: the chance a bud at its edge starts one, times the tail gene, when no
  tailSpace: 0.6,   // tail of its kind is within this (world units); a tail grows 3 to tailMax cells by its length gene
  tailMax: 16,
  tailGain: 1.3,    // a tail's beat is this much stronger than a tree's (it carries its whole body)
  beatCost: 0.005,   // upkeep per unit of beat amplitude (radians) times frequency (Hz)
  // A beat at will (docs/growth.md): 0, a beating body beats always at its genes' amplitude, paying for it in its
  // upkeep; 1, each cell holds a will to beat (0..1 in fifteenths, info's bits 24-27: willOf) that scales its beat's
  // amplitude and what the beat costs. A body beats in bouts: its leader starts one now and then (beatKick a second at
  // full drive), as strong as its drive (an eater's hunger, a producer's light), by chance from beatLift of that to
  // all of it; its cells take up the strongest bout among their partners, and bouts fade beatFade fifteenths a second.
  beatWill: 1,
  beatRest: 0.15,   // the share of its division energy below which a cell cannot beat (over as much again, fully)
  beatEat: 0.25,    // what is left of a hungry cell's drive with food in reach (it stops to eat)
  beatDark: 0.3,    // a producer's drive is full this far above the open water's ambient light
  beatDim: 0.25,    // a producer's drive in the dark (at the ambient light or less), a share of full
  beatKick: 0.5,    // the bouts a body's leader starts a second at full drive
  beatLift: 0.4,    // the weakest a bout starts, a share of its leader's drive
  beatFade: 1.5,    // the fifteenths a bout fades a second (a full one lasts 10 s)
  bodyHold: 0.3,    // with bodyPush, the share of overlap undone each tick by velocity (contact as a constraint)
  bodyGive: 0.85,   // with bodyPush, how far cells may squash against each other first (share of touching; bonds rest at bondTouch)
  bodyPush: 30,     // contactMain: how hard overlapping cells' bodies push apart (units/s² per unit of overlap, summed; 0: off)
  pushTheta: 0.25,  // how implicit a coarse step's contact push is (0 explicit: overshoots, cells part and speed up; 1 backward Euler: overpacks); docs/fast-forward.md
  coarseBend: 0.5,  // a coarse step's correction takes a still tree's bend as this much stiffness across each arm, relative to growStiff over the arm's length (1: tree births +27% at 6 ticks, 0.5: +4-10%); docs/fast-forward.md
  crowdVisc: 20,    // contactMain: rate (per second) at which a cell crowded by four or more takes on the motion of those it touches
  tissue: 12,       // bodies as tissue: bonds pull both ways, a body's cells take on their partners' motion
                    // at this rate (per second), and a free bond slot only closes a triangle within the body
  huntCore: 0.15,   // how much of other species' personal space a hungry forager respects
  liveScan: 64,     // each grid cell's living are sorted first, and a cell weighs its living neighbors exactly up to this many (sampled evenly past it), sampling only the matter
  contactReach: 0.14, // contactMain: the largest radius a neighbor is taken to have (grid cells within touching are walked)...
  contactCap: 128,  // ...every living one up to this many in them, every so many past it (at the default maxScan: Settings → Neighbors scales it)
  maxScan: 112,     // neighbors a cell weighs per step in a crowd, sampled evenly (each counts for those skipped)
  diag: 0,          // 1: count K.diag's diagnostics into the ledger (DIAG_SLOTS; headless forks record them); 2: also count the per-guild ledgers by a producer's body form (tools/fastforward/forms.py)
  affScale: 0.42,
  matterPull: 0.6,
  metab: 0.75,
  jitter: 0.5,
  colorMix: 0.02,
  baseMix: 0.04,
  maxSpeed: 7.0,
  photo: 5.3,       // energy per second for a pure photosynth in full light
  shadeP: 1.4,      // light per area: only photosynthesizers shade, this much per neighbor (a patch's light
                    // saturates, so a grazed meadow regrows: docs/ecosystem.md)
  align: 3.0,
  bond: 60,         // spring strength of bonds between cells of one body
  adhMin: 0.15,     // adhesion needed before a species forms bonds
  bite: 0.5,        // energy taken per bite from a photosynthesizing cell (big enough to outpace a patch's regrowth: booms and crashes)
  eatEvery: 6,      // frames between meals
  dietMin: 0.15,    // share of the diet a food must have before a cell bothers to eat it
  // Stone: calcified remains and bedrock. Immobile, solid to all but calcifiers, slowly eroding back to silt.
  calcCost: 0.012,  // upkeep of a fully calcifying cell (× metab)
  reefs: 1,         // 0: calcifying cells never leave stone (bedrock only)
  nucleate: 0.12,   // chance of leaving stone away from other stone, relative to beside it: reefs accrete
  stoneLife: 400,   // seconds a grain of reef stone lasts on average before it crumbles to silt...
  rockLife: 3000,   // ...and a grain of bedrock
  wearLoose: 3,     // how fast a loose grain of reef stone wears, relative to stoneLife...
  wearPacked: 0.3,  // ...and a grain packed into a reef...
  packedAt: 8,      // ...with this many grains in its grid cell
  // How much reef the ground holds: each world's ground takes reefs well in lobes of warped noise (reefGround cells
  // across), as its bedrock lies, and poorly between them. A cell of reef holds up to reefDense grains where the ground
  // is best, thinning from reefGood toward reefFloor's share anywhere; grains beyond that wear fast, so reefs grow
  // into outcrops of the ground's shape wherever calcifiers settle on it, and at most the good ground fills.
  reefGround: 14,   // cells across the lobes
  reefDense: 14,    // grains a cell of the best ground holds
  reefGood: 0.4,    // ground (-1 to 1) above which it holds more than the floor
  reefFloor: 0.15,  // share of reefDense any ground holds: loose rubble wherever calcifiers die
  reefOver: 4,      // wear added per grain over what the ground holds (× stoneLife's rate)
  rocks: 0.5,       // scales each world's bedrock outcrops (0: none)
  stoneR: 0.32,     // distance within which stone pushes cells away
  stoneWall: 5.0,   // how hard stone pushes (scaled down for calcifiers, which settle on it)
  refuge: 0.12,     // chance per nearby grain of stone that an attack made from among stone misses...
  refugeMax: 0.6,   // ...up to this (a leaky refuge: hunters at reefs still make a living)
  // Heat: a field on the binning grid that life writes (its spent energy) and reads (each species'
  // preferred temperature). Degrees are notional; see docs/heat.md.
  heat: 1,          // 0: no field, and temperature has no effect (nor any ice: a frost only darkens)
  // heatD and heatLoss set how far a hot spot spreads, sqrt(heatD / heatLoss) ≈ 2.8 cells: about a
  // colony's own neighborhood, so warm patches stay distinct rather than blurring into one haze
  heatD: 0.25,      // diffusion, cells²/s
  heatLoss: 0.033,  // relaxation toward the background temperature, per second
  metabHeat: 0.18,  // degrees per unit of energy spent on upkeep
  sunHeat: 0.04,    // degrees per second in full light
  rotHeat: 0.3,     // degrees per unit of energy a husk loses as it rots
  // Pyrite framboids: raspberry clusters of iron sulfide that form where carcasses rot (their sulfide)
  // and warm their water as they oxidize, until they are spent and crumble to silt.
  framboids: 0.02,  // share of the silt in a world's mud patches that starts as framboids
  framboidLife: 300, // seconds a framboid burns on average at tRef (twice as fast per 10° warmer)
  framboidHeat: 1.5, // degrees per second it warms its grid cell (before stone's heat capacity)
  framboidForm: 0.1, // chance a husk rotting out in a pile of them leaves a framboid instead of silt...
  framboidPile: 8,  // ...in a grid cell holding this many husks (rising from three), in water no warmer than
                    // the background (none at 6° above it: pyrite forms in cool mud)
  stoneMass: 0.15,  // heat capacity added by each grain of stone in a grid cell
  // Ice is the water's own phase (thermal block 3, each grid cell's frozen share): water below 0° freezes and ice
  // above it melts, each held at 0° until this latent heat (degrees of the water's) is given up or taken in
  iceLatent: 8,
  // ...once nucleated: open water supercools to between these (°below 0, by patches of the world's noise) before it
  // freezes by itself; ice beside it (this share, in any of its four neighbors) or stone in it seeds it at 0°
  iceSupercool: [0.2, 1.0],
  iceSeed: 0.1,
  tRef: 16,         // the temperature at which husks wear at their base rates
  specBonus: 0.25,  // extra performance at its optimum of the narrowest tolerance (2°)
  thermalFlat: 0.5, // tolerances either side of its optimum where a cell works at its best
  thermalWarm: 0.6, // how wide the warm side of the curve is relative to the cold side (heat kills)
  stressCost: 0.5,  // extra upkeep at full thermal stress
  torporAt: 1.25,   // tolerances below its optimum where a cell goes torpid...
  torporCost: 0.25, // ...and the share of its upkeep it then pays
  scald: 0.03,      // chance per second of dying at full heat stress
  // a ridden cell's will (docs/hand.md): the speed it takes on toward where it is steered (world units a second, a
  // full swimmer at full strength), the share of it a cell adrift has and an anchored one keeps, how fast it takes
  // it on (a second), and what it costs, relative to its upkeep (the hand only: no headless run steers a cell)
  will: 3,
  willDrift: 0.5,
  willAnchored: 0.35,
  willGrip: 45,
  willCost: 0.6,
  thermotaxis: 0.6, // how hard swimmers steer toward water that suits them, relative to their swimming
  phototaxis: 6,    // a cell's push up the light's slope at a full phototaxis gene (down it, negative): a motility of its own,
  phototaxisCost: 0.012, // so a drifting producer can follow the light; its upkeep per second at a full gene (either sign)
  photoSoft: 0.3,   // the share of the waves' steepest slope below which the push fades with it (0: a full push up to the crest)
  thermoCost: 0.03, // energy per second a full heat-maker burns to warm itself and its water
  selfWarm: 4,      // degrees a full heat-maker runs above its water (×1.5 with one bond, ×2 with two)
  rotQ10: 2.5,      // husks rot this much faster per 10° above tRef
  abioHeat: 3,      // extra weight of sparks of life in hot water
  marangoni: 0,     // matter drifts from warm water toward cold at this many cells/s per °/cell
  bodyE: 1.3,       // energy a cell's body holds, by size: a child's body costs this, a death leaves it as the husk, and a kill
                    // passes on at most the prey's energy and body, so energy only enters as light
  assimilate: 1.5,  // an eater keeps this × its skill (specialization × eatEff × warmth) of the energy in
  assimCap: 0.8,    // flesh, plants and husks, at most this share
  carcassKeep: 0.3, // the share of a killed cell's body left in its carcass (the killer gets the rest)
  provision: 60,     // a cell divides only once its child's share would cover this many seconds of its upkeep (feeding
                    // until then; 0: at divE): hunters, whose meals are far apart, raise viable young
  dungE: 0.6,       // what an eater cannot assimilate (of bites and kills) fills its gut and is dropped as a husk once it holds this much
  satiety: 1,       // a fed hunter rests: attacks on animals fall off as it nears the energy to divide (1: in proportion)
  satietyAt: 1.2,     // ...counting a hunter full at this × the energy to divide (above 1: it still hunts its way to dividing)
  holdfast: 0.1,      // scale on an anchored cell's velocity half-life (low advect): 0.1 and pushes barely move it
  mature: 0.2,        // a cell divides only once older than this share of its lifespan (it grows up first; 0: at once)
  bodyShare: 1,     // rate (per second) at which energy flows along a body's bonds toward the poorer cell
  tideSpeed: 3,     // scale on how fast the tide's bands of light travel
  cystAt: 0.3,      // a seed bank: an animal short of energy with no food in reach may go dormant (a cyst) below this share of its division energy...
  cystRate: 0.2,    // ...at this chance per second
  cystLeak: 0.002,  // energy a cyst loses per second (it dies as a husk at none)
  cystWake: 0.022,  // chance per second a cyst wakes (about every 90 s)
  foundHunt: 0.125, // the largest share of a new world's founding species that eat flesh (hunters, crawlers)
  foundEach: 2,     // every new world founds at least this many species of each core niche (producer, grazer, hunter, scavenger)
  // A new world starts as one recovering from a collapse (docs/founding.md): a little life in small
  // colonies in empty water, each colony a different community, so patches grow into a mosaic
  foundKinds: 96,   // founding species
  foundLife: 0.02,  // the share of a new world's particles alive at the start
  foundColonies: 48, // founding colonies...
  foundMixed: 6,    // ...each a community of about this many founding species...
  foundPatch: 3,    // ...about this many grid units across (the spread of a gaussian)
  foundHuntSleep: 300, // flesh-eating founders start as cysts that wake over about this many seconds, after their prey
  interfere: 0.6,     // a hunter misses living prey more among its own kind: catch chance / (1 + this × kin
                    // within reach, its bond partners aside)
  // The pool (docs/catastrophes.md): its floor's relief (src/geography.js) and the water level the climate sets
  // decide where it is dry. The water's edge drags stranded cells back with it; cells left on dry ground dry out
  // or rest as cysts until rain wets them again; grains and husks lie where the water left them.
  pond: 1,          // 0: the floor is never dry (no relief)
  filmR: 1.2,       // world units from the water's edge over which the film of water pulls stranded cells back
  meniscus: 2.5,    // how hard (units/s² at the edge, fading over filmR) the edge pulls a stranded cell toward the water
  dryDrag: 6,       // rate (per second) a stranded cell's motion dies away (it is stuck in the drying film)
  dryCyst: 0.25,    // chance per second a stranded cell rests as a cyst (any guild; a producer as a spore)
  dryCost: 0.08,    // energy per second a stranded cell that has not encysted loses as it dries
  dryRot: 0.15,     // how fast husks rot on dry ground, relative to in water
  rainWake: 12,     // cysts wake this much faster (× the rain) while rain falls: rain hatches the resting bank
  ringPull: 1.2,    // units/s at which matter near a receding edge is carried to it (× how fast it recedes):
                    // a drying edge strands grains in lines, as a coffee ring
  shoreCalm: 1.0,   // world units from the edge over which the currents die away
  edgeSway: 0.5,    // how far (units per unit/s of current toward or away from it) the water's edge creeps out or draws
                    // back as the currents push it, a meniscus on a film; raindrops' rings surge it too
  edgeWobble: 0.12, // and how far it wavers on its own, pinning and slipping on the grains (units)
  dropSpeed: 7,     // a raindrop's ring wave: speed (units/s), width (units) and how long it lasts (s)
  dropWidth: 2.5,
  dropLife: 5,
  // the climate's events (src/climate.js): the first no sooner than eventFirst minutes, then one about every
  // eventEvery minutes (0: none), drawn drought, storm, duckweed, frost by eventMix; eventPlan forces some ("drought@900");
  // lowEras is the share of climate eras whose water stands low enough to show sandbars and islands
  eventEvery: 60,
  eventFirst: 25,
  eventMix: [0.35, 0.2, 0.2, 0.25],
  eventPlan: '',
  lowEras: 0.17,    // about one era in six (at 0.35, runs of low eras left islands showing for an hour or more)
  lowLevel: [0.96, 0.99], // a low era's water level (the share of the floor still wet)
  floorDrift: 0.3,  // the share of the floor's relief redrawn at each new era (moving geography: sediment shifts)
  // each event's draw (ranges): a drought's fall, hold and refill (s) and how low the water falls (the share of the
  // floor left wet); a storm's length (s)
  droughtFall: [300, 480],
  droughtHold: [150, 300],
  droughtRefill: [90, 150],
  droughtLow: [0.35, 0.6],
  stormDur: [240, 420],
  // rain's weather (a storm's and a drought's refill), as shares of the full weather: cold (−4°), clouds (light
  // × 0.4 at full; at 0.35, × 0.79: full cloud starved the producers and crashed the pool, docs/catastrophes.md),
  // rough water (currents × 2.6), raindrops (about one a second)
  rainCold: 1,
  rainDark: 0.35,
  rainTurb: 1,
  rainDrops: 1,
  frostCold: 1,     // a frost's night, as shares of the full: cold (the water chilled to 0.5°) and dark (light × 0.4 at full)
  frostDark: 0.35,
  // a frost's night freezes the pool through its heat: where the pool's order to freeze lies under the frost's
  // share, it draws the water (at frostRate a second) to frostEdge° below freezing and frostSpan° colder per unit of
  // the order under the share; ice where it lies over the share, as far above freezing and as much warmer per unit
  // of the order over it (the open water follows the night's background, as in any weather)
  frostRate: 0.3,
  frostSpan: 4,
  frostEdge: 1.5,
  // duckweed: its mother frond's half-length (share of the world's shorter side), its fronds' darkness, its stay (s)
  // and how fast it drifts (units/s)
  duckLen: [0.12, 0.2],
  duckDark: [0.75, 0.92],
  duckDur: [420, 720],
  duckDrift: [0.0175, 0.07],
  // a frost's growth, hold and thaw (s), and the share of the pool its night freezes
  frostGrow: [150, 270],
  frostHold: [120, 240],
  frostThaw: [100, 160],
  frostMax: [0.6, 0.85],
};

// WGSL for the energy in a body of genome expression G (K.bodyE by size), and a dying cell's litter flag
const litterOf = (G) => ` | select(0u, LITTER, ${G}.photo > 0.4)`;
const bodyOf = (K, G) => `${f(K.bodyE)} * ${G}.size`;

const packCol = (r, g, b) => (Math.round(r * 255) | (Math.round(g * 255) << 8) | (Math.round(b * 255) << 16) | (255 << 24)) >>> 0;
const f = (x) => {
  const s = String(x);
  return /[.eE]/.test(s) ? s : s + '.0';
};
// The hand's limits and the needle's shape, as the simulation and the composite both have them.
const HAND_SHAPES = /* wgsl */ `
const STAGE_HOT = ${f(STAGE.hot)};
const STAGE_COLD = ${f(STAGE.cold)};
const NEEDLE_W = ${f(NEEDLE.w)};
const NEEDLE_TAPER = ${f(NEEDLE.taper)};
const PIPE_WET = ${f(PIPETTE_DOF.wet)};
const PIPE_DOF = ${f(PIPETTE_DOF.rate)};
const TOOL_RAISED = ${f(PIPETTE_DOF.raised)};
// The needle's half-width s world units back from its point along its shaft.
fn needleW(s: f32) -> f32 { return NEEDLE_W * pow(clamp(s / NEEDLE_TAPER, 0.0, 1.0), 0.6); }
`;

// The kinds of sediment grain, shared by the stone pass (vsStone, mineralSurf) and the specimen panel:
// each kind's color variants (a key naming it, GRAIN in fmt.js, and a color, from a share of grains on), and how
// bedrock and reef stone (laid down by calcifiers) mix them, as [kind, cumulative share].
export const STONE_KINDS = [
  [{ key: 'quartz', col: [0.74, 0.75, 0.73] }, { from: 0.6, key: 'smokyQuartz', col: [0.56, 0.48, 0.41] }, { from: 0.9, key: 'roseQuartz', col: [0.82, 0.62, 0.64] }],
  [{ key: 'pinkFeldspar', col: [0.95, 0.55, 0.42] }, { from: 0.6, key: 'creamFeldspar', col: [0.95, 0.85, 0.64] }],
  [{ key: 'hornblende', col: [0.16, 0.18, 0.17] }, { from: 0.5, key: 'hornblende', col: [0.18, 0.26, 0.15] }, { from: 0.85, key: 'hornblende', col: [0.28, 0.15, 0.12] }],
  [{ key: 'sand', col: [0.92, 0.78, 0.55] }, { from: 0.55, key: 'sand', col: [0.76, 0.75, 0.72] }, { from: 0.85, key: 'ironSand', col: [0.9, 0.56, 0.32] }],
  [{ key: 'foraminifer', col: [1.0, 0.95, 0.85] }, { from: 0.7, key: 'foraminifer', col: [1.0, 0.8, 0.74] }],
  [{ key: 'diatom', col: [0.74, 0.9, 0.84] }, { from: 0.6, key: 'diatom', col: [0.9, 0.85, 0.55] }],
  [{ key: 'shell', col: [0.98, 0.9, 0.78] }, { from: 0.6, key: 'shell', col: [0.9, 0.7, 0.54] }],
  [{ key: 'spicule', col: [0.84, 0.87, 0.87] }],
];
const BEDROCK_MIX = [[0, 0.35], [1, 0.55], [2, 0.67], [3, 0.82], [4, 0.88], [5, 0.93], [6, 0.97], [7, 1]];
const REEF_MIX = [[4, 0.3], [6, 0.55], [3, 0.75], [5, 0.88], [7, 1]];
// renderHash (WGSL, below) on the CPU
const hashU = (id) => {
  let h = (Math.imul(id >>> 0, 747796405) + 2891336453) >>> 0;
  h = Math.imul(((h >>> ((h >>> 28) + 4)) ^ h) >>> 0, 277803737) >>> 0;
  return (((h >>> 22) ^ h) >>> 0) / 4294967296;
};
/** The kind of sediment a stone grain is drawn as (vsStone): { kind, key (its variant's), col } from its id and info. */
export function stoneGrain(id, info) {
  const h = hashU(id ^ 0x9e3779b9), h2 = hashU(id ^ 0x85ebca6b);
  const kind = ((info & 15) !== 0 ? REEF_MIX : BEDROCK_MIX).find(([, upTo]) => h < upTo)?.[0] ?? 7;
  const v = STONE_KINDS[kind].filter((x) => !x.from || h2 > x.from).at(-1);
  return { kind, key: v.key, col: v.col };
}
// The same choices in WGSL: a nested select over the mix, and each kind's color over its variants.
const v3 = (c) => `vec3f(${c.map(f).join(', ')})`;
const mixWGSL = (mix) => mix.slice(0, -1).reduceRight((e, [k, upTo]) => `select(${e}, ${k}u, h < ${f(upTo)})`, `${mix.at(-1)[0]}u`);
// Smooth noise, 0..1, from the hash function named: gradient noise on a lattice turned off the axes (value noise shows
// its square grid as blocks wherever it is thresholded into patches or an edge filter reads it, as the look's relief
// and rims read stone). Each lattice point's gradient from one hash, no trigonometry: its two halves, centered.
const gradNoiseWGSL = (name, hash) => /* wgsl */ `
fn ${name}Grad(c: vec2f, f: vec2f) -> f32 { let h = ${hash}(c); return dot(vec2f(h, fract(h * 37.17)) * 2.0 - 1.0, f) * 1.3; }
fn ${name}(p: vec2f) -> f32 {
  let q = mat2x2f(0.8, 0.6, -0.6, 0.8) * p;
  let c = floor(q);
  let f = fract(q);
  let w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  let n = mix(mix(${name}Grad(c, f), ${name}Grad(c + vec2f(1.0, 0.0), f - vec2f(1.0, 0.0)), w.x),
    mix(${name}Grad(c + vec2f(0.0, 1.0), f - vec2f(0.0, 1.0)), ${name}Grad(c + vec2f(1.0, 1.0), f - vec2f(1.0, 1.0)), w.x), w.y);
  return clamp(0.5 + 0.9 * n, 0.0, 1.0);
}`;
const STONE_COL_WGSL = STONE_KINDS.map((vs, k) => `      case ${k}u: { mc = ${vs.slice(1).reduce((e, x) => `select(${e}, ${v3(x.col)}, h2 > ${f(x.from)})`, v3(vs[0].col))}; }`).join('\n');

// Simulated time reaches the GPU modulo SIM_CLOCK seconds (9.1 hours): an f32 holds that to about 2 ms,
// where the whole of a long world's time (145 simulated hours: 1/16 s steps) lost the swimming beat, the
// raindrops' rings and the founders' births. The engine folds what is wrapped off into the tide's and the
// currents' phases (in f64), so light and flow run on unbroken; a genome's born is kept modulo it too.
export const SIM_CLOCK = 32768;
// A jelly's tear's clock (COMMON's JELLY_FAST...): fastN counts at fast a second, then slow a second; the marks, in seconds
// since the tear: spilling till, drawn whole till (then withering over K.tearFade), surging till (K.tearSurge: bonds let go,
// pushed out harder)
export const TEAR_CLOCK = { fast: 8, fastN: 24, slow: 2, spill: 10, whole: 0.3, surge: 2.5, out: 0.4 };
// the clock's count s seconds after a tear
export const tearCount = (s) => Math.round(s <= TEAR_CLOCK.fastN / TEAR_CLOCK.fast ? s * TEAR_CLOCK.fast : TEAR_CLOCK.fastN + (s - TEAR_CLOCK.fastN / TEAR_CLOCK.fast) * TEAR_CLOCK.slow);
// the water's edge's wavering (edgeSway): its three waves' angular frequencies (radians a second), whose phases the
// engine folds the wrapped time into as it does the tide's (Sim.edgePh, Post.edgePh)
export const EDGE_SWAY_W = [0.7, 0.45, 1.3];
// What every module shares, with the tunables K (tailCell's adhMin): the simulation's with its run's (simWGSL), the
// passes that only show or hear the world (COMMON) with the defaults, as they read the heat (shownThermal).
const commonWGSL = (K) => /* wgsl */ `
// x squared: pow(x, 2.0) is undefined for negative x (NaN, drawn black, on Metal and Vulkan), so never use it to square
fn sqr(x: f32) -> f32 { return x * x; }
// an angle: atan2(0, 0) is NaN on Metal (0 on Windows), and a NaN mixed in at weight 0 is still NaN, so the drawing's
// angles of vectors that may be zero (a still cell's velocity, a squash not yet begun) take 0 there
fn atan2z(y: f32, x: f32) -> f32 { return select(atan2(y, x), 0.0, x == 0.0 && y == 0.0); }
// a direction: normalize of a zero vector is NaN, and of one under about 1e-19 infinite on Metal (fast math), so a
// vector that may be still (a cell's velocity) takes +x there
fn dirz(v: vec2f) -> vec2f { return select(vec2f(1.0, 0.0), normalize(v), dot(v, v) > 1e-20); }
// Relief, as in DIC microscopy: one light from the upper left (screen y down) for every resolved shape.
const TO_LIGHT = vec2f(-0.633, -0.774);
const MAXK = ${MAXK}u;
const FIRST_LIFE = ${FIRST_LIFE}u;
const SILT = 0u;
const GLINT = 1u;  // a kind no longer made (glint): kept so the kind numbers hold
const HUSK = 2u;
// a husk left by a producer: plant litter, grazers' to break down; other husks are carcasses
const LITTER = 0x8000u;
// a dormant living cell: its cause code (info & 15)
const CYST = ${CYST}u;
// a living cell woken from a cyst: its cause code (info & 15)
const WOKE = ${WOKE}u;
// META_DEATH slots counting each guild's cysts, afresh each step (57-59, 61, 62; 60 is the litter)
fn cystSlot(gi: u32) -> u32 { return META_DEATH + select(57u + gi, 58u + gi, gi >= 3u); }
const STONE = ${STONE}u;
const FRAMBOID = ${FRAMBOID}u;
// a grain of stone a calcifying cell's skeleton just became (its cause bits; ANIM_WGSL, CALCIFY_T)
const CALCIFIED = 14u;
const NONE = 0xffffffffu;
const SIM_CLOCK = ${SIM_CLOCK}.0;
// the seconds from b to a on the GPU's clock (modulo SIM_CLOCK), between -SIM_CLOCK/2 and SIM_CLOCK/2
fn clockDiff(a: f32, b: f32) -> f32 { let d = a - b; return d - SIM_CLOCK * round(d / SIM_CLOCK); }
// A claim made by a coarse step's walk (lifeMain) says what it is for itself rather than through the
// claimer's intent: bit 31, then a class in bits 29-30 (0 a kill, 1 unused, 2 a husk, each taken by the
// claimer + 1 in bits 0-23; 3 bites of a photosynthesizer, counted in bits 0-15, any number of eaters).
const MEAL_CLAIM = 0x80000000u;
const MAX_CELLS = ${MAX_CELLS}u;
const SUMS_PER = ${MAX_CELLS / 65536}u;
const META_SLOT = ${META_SLOT}u;
const META_POP = ${META_POP}u;
const META_DEATH = ${META_DEATH}u;
const META_ENERGY = ${META_ENERGY}u;
const META_DIAG = ${META_DIAG}u;
const DIAG_STRIDE = ${DIAG_STRIDE}u;
const META_CLAIM = ${META_CLAIM}u;
const TAU = 6.28318530718;

// Info: 0..3 cause, 4..5 role, 6..15 search image, 16..27 generation, 28..29 a tree cell's turn, 30..31 its branch order
// (a packed body's tail cell: order 2, its generation counted from the tail's base).
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 };
struct Genome {
  sig: array<vec4u, 3>,
  dev: vec4u,
  radius: f32, beta: f32, force: f32, drag: f32,
  metab: f32, lifespan: f32, reproE: f32, share: f32,
  dGlint: f32, dHusk: f32, dFlesh: f32, mutRate: f32,
  hue: f32, sat: f32, lum: f32, size: f32,
  shape: f32, pulse: f32, roleHue: f32, advect: f32,
  swim: f32, align: f32, photo: f32, col: u32,
  parent: u32, serial: u32, born: f32, depth: u32,
  adhesion: f32, calcify: f32, topt: f32, tol: f32,
  beat: vec4f,
  // a packed body's tails: how readily its edge buds one (x), how long one grows (y); z phototaxis
  // (-1..1: toward the light, or away from it, negative); w spare
  tail: vec4f,
};

fn roleOf(info: u32) -> u32 { return (info >> 4u) & 3u; }
// A jelly's tear (K.tearSpread): in a jelly body's cell (no tree's, no tail's, so never the branch order these bits
// hold there), torn (no wall to strangers), and where it was pierced (a piercer's or the needle's, drawn a hole); while
// torn its generation's bits are its clock (since the tear), a daughter's going on from her mother's, torn with her.
// The clock counts the simulation's own ticks of it, the same for every cell: TEAR_FAST counts at JELLY_FAST a second
// (the burst, its flash, its gap opening, its fluid, drawn smoothly between counts by how far the clock is into the
// next: tearSecs), then JELLY_CLOCK a second (once drawn at random each step: a count's moment unknown, the burst could
// not be drawn smoothly)
const JELLY_TORN = 1u << 30u;
const JELLY_PIERCED = 1u << 31u;
const JELLY_FAST = ${f(TEAR_CLOCK.fast)};
const TEAR_FAST = ${TEAR_CLOCK.fastN}u;
const JELLY_CLOCK = ${f(TEAR_CLOCK.slow)};
// the clock's marks, in its counts: spilling (JELLY_RENT) till; the jelly drawn whole till, then withering till;
// growing again from, whole (a wall) at
const TEAR_SPILL = ${tearCount(TEAR_CLOCK.spill)}u;
const TEAR_GONE = ${tearCount(TEAR_CLOCK.whole + DEFAULT_K.tearFade)}u;
const TEAR_HEAL = ${Math.min(234, tearCount(DEFAULT_K.tearHeal))}u;
const TEAR_HEALED = ${Math.min(254, tearCount(DEFAULT_K.tearHeal + 10))}u;
// the clock's rate (counts a second) at count c
fn tearRate(c: u32) -> f32 { return select(JELLY_CLOCK, JELLY_FAST, c < TEAR_FAST); }
// seconds since the tear at count c, the clock frac (0..1) of the way to its next count
fn tearSecs(c: u32, frac: f32) -> f32 {
  return select(f32(TEAR_FAST) / JELLY_FAST + (f32(c) - f32(TEAR_FAST) + frac) / JELLY_CLOCK, (f32(c) + frac) / JELLY_FAST, c < TEAR_FAST);
}
// how much of a jelly cell's jelly is drawn (1 whole, 0 none) by its info word, secs since the tear: as it withers and
// grows again
fn jellyAmp(info: u32, secs: f32) -> f32 {
  if ((info & JELLY_TORN) == 0u) { return 1.0; }
  let c = genOf(info);
  return select(1.0 - smoothstep(${f(TEAR_CLOCK.whole)}, ${f(TEAR_CLOCK.whole + DEFAULT_K.tearFade)}, secs), smoothstep(f32(TEAR_HEAL), f32(TEAR_HEALED), f32(c)), c >= TEAR_HEAL);
}
// One gene (tail.w, 0..1, a habit expressed from 0.5) read by diet: a producer's jelly, the matrix its body lives in, a
// wall its own kind and kin pass and strangers do not (K.sheath); an eater's means of piercing a jelly (a perforating
// amoeba's, a rotifer's), so it may burst in to graze or hunt within while it is hungry (docs/ecosystem.md, Jelly)
fn sheathOf(g: Genome) -> bool { return g.photo > 0.55 && g.tail.w >= 0.5; }
fn pierceOf(g: Genome) -> bool { return g.photo <= 0.4 && g.tail.w >= 0.5; }
// the PCG hash (RXS-M-XS), for the observational passes (the simulation's pcg is its own), and as 0..1
fn pcgHash(v: u32) -> u32 {
  let s = v * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn renderHash(id: u32) -> f32 { return f32(pcgHash(id)) / 4294967296.0; }
// a living cell's generation (counting on from its mother's, wrapping past 255) and its will to beat (K.beatWill,
// 0..1 in fifteenths; the bits above the generation)
fn genOf(info: u32) -> u32 { return (info >> 16u) & 255u; }
const WILL_BITS = 0x0f000000u;
fn willOf(info: u32) -> f32 { return f32((info >> 24u) & 15u) * (1.0 / 15.0); }
// A tree's cell: the turn it grew at from its mother (0 straight on, 1 left, 2 right) and its
// branch order (0: the main axis)
fn turnOf(info: u32) -> u32 { return (info >> 28u) & 3u; }
fn orderOf(info: u32) -> u32 { return info >> 30u; }
// A bonded species' growth plan, six genes in the developmental matrix's spare bytes: whether it grows as a
// tree; the angle its branches leave at; every how many cells along an axis it branches (0: never); how far
// each cell turns from the one before (curl: spirals and rings); the branching pattern (alternate,
// one-sided, opposite, forking, or alternate with the curl changing side cell by cell: a zigzag); and how
// many orders of branches branch again
struct Grow { tree: bool, angle: f32, every: u32, curl: f32, pattern: u32, depth: u32, beat: vec3f };
fn growOf(g: Genome) -> Grow {
  let w = unpack4x8unorm(g.dev.w);
  let every = g.dev.z >> 29u;
  let curl = w.y * 2.0 - 1.0;
  return Grow(g.dev.x >= 0x80000000u, mix(0.25, 2.1, f32(g.dev.y >> 24u) / 255.0), select(every, 2u, every == 1u),
    curl * curl * curl * 0.7, min(u32(w.z * 5.0), 4u), min(u32(w.w * 4.0), 3u), vec3f(g.beat.x, g.beat.y * TAU, g.beat.z));
}
// A packed body's tail: a cell of a species that is no tree, bonded, of branch order 2 (tailCell) grows as
// a straight filament from its base (a cell of the body), from its tip, and beats with the species' beat.
fn tailCell(g: Genome, info: u32) -> bool {
  return g.dev.x < 0x80000000u && g.adhesion > ${f(K.adhMin)} && g.tail.x > 0.0 && orderOf(info) == 2u;
}
// A cell's growth plan: its species', or a tail's (straight, never branching)
fn growAt(g: Genome, info: u32) -> Grow {
  var gr = growOf(g);
  if (tailCell(g, info)) { gr.tree = true; gr.every = 0u; gr.curl = 0.0; gr.pattern = 0u; gr.depth = 0u; }
  return gr;
}

// The angle a daughter grows at from her mother's heading, by her turn and generation.
fn turnAngle(gr: Grow, turn: u32, gen: u32) -> f32 {
  let curl = select(gr.curl, -gr.curl, gr.pattern == 4u && (gen & 1u) == 1u);
  let side = select(0.0, 1.0, turn == 1u) - select(0.0, 1.0, turn == 2u);
  return curl + side * gr.angle * select(1.0, 0.5, gr.pattern == 3u);
}
// The daughters (bits by turn) a tree's cell of this generation and order grows.
fn growWants(gr: Grow, gen: u32, order: u32) -> u32 {
  if (gr.every == 0u || order >= gr.depth || gen % gr.every != 0u) { return 1u; }
  switch gr.pattern {
    case 1u: { return 3u; }
    case 2u: { return 7u; }
    case 3u: { return 6u; }
    default: { return select(5u, 3u, (gen / gr.every) % 2u == 0u); }
  }
}
fn rot2(v: vec2f, a: f32) -> vec2f {
  let c = cos(a); let s = sin(a);
  return vec2f(c * v.x - s * v.y, s * v.x + c * v.y);
}

// The hand's lamp (Hand.lamp: center, radius, strength) at wp: + the light it adds, − the share of the light its shade
// takes, as lampLight has it; and the light l under it.
fn lampOf(wp: vec2f, lamp: vec4f, world: vec2f) -> f32 {
  if (lamp.w == 0.0) { return 0.0; }
  var d = wp - lamp.xy;
  d -= world * round(d / world);
  return lamp.w * (1.0 - smoothstep(0.94 * lamp.z, lamp.z, length(d)));
}
fn withLamp(l: f32, b: f32) -> f32 { return select(l * (1.0 + b), l + b, b > 0.0); }
// How bright the scene's light l is as it is shown (docs/look.md, Light), in log: 0 at the open water's (ambient), 1 at
// a summer band's (LIT_SPAN times it).
const LIT_SPAN = 4.4;
fn litR(l: f32, ambient: f32) -> f32 { return log(max(l, 1e-4) / ambient) / log(LIT_SPAN); }
fn tideAt(p: vec2f, world: vec2f, t: f32, w: array<vec4f, 4>, ph: vec4f) -> f32 {
  let u = p / world * TAU;
  var s = 0.0;
  var n = 0.0;
  for (var k = 0u; k < 4u; k++) {
    s += w[k].w * sin(w[k].x * u.x + w[k].y * u.y + w[k].z * t + ph[k]);
    n += w[k].w;
  }
  return smoothstep(0.35, 1.9, s * 2.7 / max(n, 1e-3));
}

// Duckweed floating on the pool shades the water under it (docs/catastrophes.md). A colony of Lemna: a mother frond
// centered at lf.xy, lf.z its half-length, its darkness lf.w (0: none), turned lb.x, lb.z wide (relative to its
// length), and lb.w daughters (their sizes and angles drawn from the seed lb.y) budding from the pouches either side
// of its node, near its base, each pointing out and back from it. Frond k: center, axis (base to tip), half-length,
// half-width.
struct Frond { c: vec2f, ax: vec2f, L: f32, W: f32 };
// (no sin: the page's CPU copy, duckShade in src/flow.js, must draw the same fronds)
fn duckHash(x: f32) -> f32 { var p = fract(x * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
fn frondOf(lf: vec4f, lb: vec4f, k: i32) -> Frond {
  let ax = vec2f(cos(lb.x), sin(lb.x));
  var f = Frond(lf.xy, ax, lf.z, lf.z * lb.z);
  if (k == 0) { return f; }
  let node = lf.xy - ax * 0.7 * lf.z;
  let fk = f32(k);
  // the first two to either side, a third, younger, beside the first
  let side = select(1.0, -1.0, k == 2);
  let back = side * (0.5 + 0.6 * duckHash(lb.y + fk * 3.1) + select(0.0, 0.5, k == 3));
  let dax = rot2(-ax, back);
  let L = lf.z * select(mix(0.45, 0.85, duckHash(lb.y + fk * 5.7)), mix(0.25, 0.4, duckHash(lb.y + 9.3)), k == 3);
  f.ax = dax; f.L = L; f.W = L * lb.z * mix(0.9, 1.05, duckHash(lb.y + fk * 7.9));
  f.c = node + dax * 0.72 * L;
  return f;
}
// where p lies against frond f: x along its axis, y across (both in half-lengths), and the distance out of its edge
fn frondAt(p: vec2f, f: Frond, world: vec2f) -> vec3f {
  var d = p - f.c;
  d -= world * round(d / world);
  let x = dot(d, f.ax) / f.L;
  let y = (f.ax.x * d.y - f.ax.y * d.x) / f.L;
  // elliptic, a little narrower toward the node
  let r = length(vec2f(x, y * f.L / (f.W * (1.0 + 0.12 * clamp(x, -1.0, 1.0)))));
  return vec3f(x, y, (r - 1.0) * f.W);
}
// 0..1 at p: the shade of the colony's fronds, their edges soft (they float far above the focal plane)
fn duckShade(p: vec2f, lf: vec4f, lb: vec4f, world: vec2f) -> f32 {
  if (lf.w <= 0.0) { return 0.0; }
  var sh = 0.0;
  for (var k = 0; k <= i32(lb.w); k++) {
    let a = frondAt(p, frondOf(lf, lb, k), world);
    sh = max(sh, 1.0 - smoothstep(-1.2, 1.2, a.z));
  }
  return lf.w * sh;
}

fn hsl2rgb(h: f32, s: f32, l: f32) -> vec3f {
  let k = (vec3f(0.0, 8.0, 4.0) + vec3f(h * 12.0)) % vec3f(12.0);
  let a = s * min(l, 1.0 - l);
  return vec3f(l) - a * clamp(min(k - vec3f(3.0), vec3f(9.0) - k), vec3f(-1.0), vec3f(1.0));
}

fn roleColor(g: Genome, r: u32) -> vec3f {
  return hsl2rgb(fract(g.hue + f32(r) * g.roleHue + 1.0), g.sat, g.lum * (1.0 - 0.08 * f32(r)));
}

// A heat-maker's output, 0..1, kept in the spare fourth developmental word.
fn thermoOf(g: Genome) -> f32 { return f32(g.dev.w & 255u) / 255.0; }
// How well a cell of genome g works at temperature t (its own, body warmth included): perf scales
// photosynthesis, digestion and swimming, peaking higher the narrower its tolerance and falling
// about twice as steeply above its optimum as below (heat kills, cold stills). x is how many
// tolerances it is from its optimum.
struct Thermal { perf: f32, stress: f32, x: f32, torpid: bool };
fn thermalState(g: Genome, t: f32, specBonus: f32, torporAt: f32, flat: f32, warm: f32) -> Thermal {
  let x = (t - g.topt) / max(g.tol, 0.5);
  let peak = 1.0 + specBonus * (1.0 - clamp((g.tol - 2.0) / 13.0, 0.0, 1.0));
  let y = select(min(x + flat, 0.0), max(x - flat, 0.0) / warm, x > 0.0);
  let torpid = x < -torporAt;
  return Thermal(select(peak * exp(-y * y), 0.0, torpid), smoothstep(0.3, 0.9, abs(x)), x, torpid);
}
`;
const COMMON = commonWGSL(DEFAULT_K);
// The water's temperature where a cell is, for passes that only show it (rendering, listening):
// bilinear between grid-cell centers, so a cell jostling across a grid line doesn't flick between
// its cells' temperatures (and its heat color with them).
// The pool's moving water (docs/catastrophes.md), as the simulation has it and the composite draws it: u the
// uniforms (sim or post), t their time, K the tunables. dropFlow: raindrops' ring waves, each shoving the water
// outward as it passes; edgeSway: how far the water's edge stands out from where the floor alone would put it (world
// units), the currents (flow) pushing the meniscus out over the floor or drawing it back, wavering as it pins and
// slips; n uphill (toward the dry); its phases (edgePh) hold the time wrapped off the clock.
const pondFlowWGSL = (u, t, K) => /* wgsl */ `
fn dropFlow(p: vec2f) -> vec2f {
  var v = vec2f(0.0);
  for (var k = 0u; k < 4u; k++) {
    let dr = ${u}.drops[k];
    let age = ${t} - dr.z;
    if (dr.w > 0.0 && age > 0.0 && age < ${f(K.dropLife)}) {
      var d = p - dr.xy;
      d -= ${u}.world * round(d / ${u}.world);
      let r = length(d);
      let x = (r - age * ${f(K.dropSpeed)}) / ${f(K.dropWidth)};
      // (the ring dies out before it meets its own copy across the world's wrap)
      let fade = 1.0 - smoothstep(0.3, 0.45, r / min(${u}.world.x, ${u}.world.y));
      v += d / max(r, 1e-3) * (dr.w * exp(-x * x) * (1.0 - age / ${f(K.dropLife)}) * fade);
    }
  }
  return v;
}
fn edgeSway(p: vec2f, n: vec2f, flow: vec2f) -> f32 {
  let t = ${t};
  let push = clamp(dot(flow, n) * ${f(K.edgeSway)}, -0.9, 0.9);
  let ph = ${u}.edgePh;
  let wob = sin(dot(p, swayK(vec2f(0.83, 0.56) * 0.9)) + (t * ${f(EDGE_SWAY_W[0])} + ph.x)) * sin(dot(p, swayK(vec2f(-0.42, 0.91) * 0.6)) - (t * ${f(EDGE_SWAY_W[1])} + ph.y))
    + 0.5 * sin(dot(p, swayK(vec2f(0.29, -0.96) * 2.1)) + (t * ${f(EDGE_SWAY_W[2])} + ph.z));
  return push + ${f(K.edgeWobble)} * wob;
}
// A wobble's wave vector rounded to whole waves across the world, so the edge meets itself across the wrap: as they
// were, the waves jumped at the world's edges (by up to 0.36 units), the drawn shore cut off in straight lines there
// and the simulation's stranding with it.
fn swayK(k: vec2f) -> vec2f {
  let q = 6.2831853 / ${u}.world;
  return round(k / q) * q;
}
`;
// whether any water is warm enough for bubbles (the heat field's HOT_N), for passes that show it
const heatAnyWGSL = `fn hotAny() -> bool { return bitcast<u32>(heatField[${4 * MAX_CELLS + 1}u]) != 0u; }
// (and whether any ice is drawn: what the simulation has, and what is still fading out, ICE_SHOWN)
fn iceShownAny() -> bool { return bitcast<u32>(heatField[${ICE_SHOWN_ANY}u]) != 0u; }`;
const shownWater = (world) => /* wgsl */ `
// a thermal block's field at p, bilinear
fn blockAt(base: u32, p: vec2f) -> f32 {
  let g = vec2i(${world});
  let u = p - 0.5;
  let i = vec2i(floor(u));
  let t = u - floor(u);
  let x0 = ((i.x % g.x) + g.x) % g.x; let x1 = (x0 + 1) % g.x;
  let y0 = ((i.y % g.y) + g.y) % g.y; let y1 = (y0 + 1) % g.y;
  let row0 = base + u32(y0 * g.x); let row1 = base + u32(y1 * g.x);
  return mix(mix(heatField[row0 + u32(x0)], heatField[row0 + u32(x1)], t.x),
             mix(heatField[row1 + u32(x0)], heatField[row1 + u32(x1)], t.x), t.y);
}
fn waterTempAt(p: vec2f) -> f32 { return blockAt(0u, p); }
${heatAnyWGSL}
// how much of the water at p is frozen (block 3), and how much as drawn (ICE_SHOWN)
fn iceAt(p: vec2f) -> f32 { return blockAt(${3 * MAX_CELLS}u, p); }
fn iceShownAt(p: vec2f) -> f32 { return blockAt(${ICE_SHOWN}u, p); }
`;
// The same, with the default tunables, for passes that only show it (rendering, listening).
const shownThermal = (g, t) => `thermalState(${g}, ${t}, ${f(DEFAULT_K.specBonus)}, ${f(DEFAULT_K.torporAt)}, ${f(DEFAULT_K.thermalFlat)}, ${f(DEFAULT_K.thermalWarm)})`;
// A living cell's own warmth as lifeMain reckons it, with the default tunables, for the same passes: the water (water,
// a WGSL expression) and a heat-maker's own heat, insulated by each bond the cell keeps (it: a variable holding its
// intent, whose z and w are the bonds its last step kept, as lifeMain's keep1 and keep2).
const shownWarmth = (water, g, it) => `(${water} + ${f(DEFAULT_K.selfWarm)} * thermoOf(${g}) * (1.0 + 0.5 * (select(0.0, 1.0, ${it}.z != NONE) + select(0.0, 1.0, ${it}.w != NONE && ${it}.w != ${it}.z))))`;

// Whether the highlight (the page's focus: kinds, roles, a state) passes a particle, for every pass that dims what it
// passes by (DRAW_WGSL, FLAGELLA_WGSL's ribbons): it reads view (focusOn, roleMask, stateMode), focus, genomes, intent
// and waterTempAt (shownWater).
const focusWGSL = /* wgsl */ `
fn kindOn(k: u32) -> bool { return ((focus[k >> 5u] >> (k & 31u)) & 1u) == 1u; }
// (index: the particle's, for the bonds it keeps)
fn focusPass(p: Particle, index: u32) -> bool {
  if (view.focusOn == 0u) { return true; }
  let k = p.kind;
  if (!kindOn(k)) { return false; }
  if (k < FIRST_LIFE) { return true; }
  if (((view.roleMask >> roleOf(p.info)) & 1u) == 0u) { return false; }
  if (view.stateMode == 0u) { return true; }
  let g = genomes[k];
  let e = p.energy / g.reproE;
  if (view.stateMode == 1u) { return e < 0.35; }
  if (view.stateMode == 2u) { return e > 0.85; }
  if (view.stateMode >= 4u) {
    // heat-stressed (4) or torpid (5), at its own warmth (the water's where the cell is, and a heat-maker's own)
    let it = intent[index];
    let warmth = ${shownWarmth('waterTempAt(p.pos)', 'g', 'it')};
    let th = ${shownThermal('g', 'warmth')};
    return select(th.x > 0.3, th.torpid, view.stateMode == 5u);
  }
  return p.age > 0.8 * g.lifespan;
}
`;

// One living cell's senses, forces and energy budget for this frame, shared by lifeMain and mindMain.
// w (mindMain only) adds statements that record each term; without it the text is lifeMain's alone.
// A living cell's step (docs/performance.md, The step in two kernels), in the parts a kernel takes: 'sense'
// (senseMain: its bonds kept and what its scan of the neighborhood finds, left in sense[]), 'act' (lifeMain: the rest,
// from what senseMain left) or 'all' (mindMain: both, for the one cell watched). Two kernels because one held more
// values at once than a phone's GPU has registers for: an Adreno 630 ran the single kernel some thirty times slower
// than the two (a kernel's widest moment sets how many cells the GPU works on at once, whatever runs).
// w: with mindMain's recording hooks.
// Where senseMain leaves what its scan found for lifeMain (sense[]): lifeMain reads each where it is used, since a
// value held costs a phone's GPU more than a load again (fc: a coarse step's four best foods, n 0..3; jF, jS: the
// gradients, scaled by the scan's stride already; kinCol: its kin's mean color, a: 1 where there were any)
const SENSE = {
  force: 'sGet2(so)', stoneF: 'sGet2(so + 2u)', kinVel: 'sGet2(so + 4u)', kinN: 'sGet(so + 6u)', crowdP: 'sGet(so + 7u)',
  nutr: 'sGet(so + 8u)', pack: 'sGet(so + 9u)', stoneN: 'sGet(so + 10u)', plantN: 'sGet(so + 11u)', animN: 'sGet(so + 12u)',
  kinCol: 'unpack4x8unorm(sense[so + 13u])', food: 'sense[so + 16u]', silt: 'sense[so + 17u]',
  jF: 'vec3f(sGet2(so + 19u), sGet(so + 21u))', jS: 'vec3f(sGet2(so + 22u), sGet(so + 24u))',
  fc: (n) => `select(sense[so + 28u + ${n}], sense[so + 16u], ${n} == 0u)`, silt2: 'sense[so + 32u]',
};
function cellWGSL(K, w, part = 'all') {
  const W = (s) => (w ? ' ' + s : '');
  const scan = part !== 'act';
  // what the scan found: as it found it, or (lifeMain) where senseMain left it
  const F = (v) => (scan ? v : SENSE[v]);
  const head = /* wgsl */ `  let p = sortedFull[i];
  let g = &genomes[p.kind];
  let role = roleOf(p.info);
  let sg = g.sig[role];
  // its surface signature (x, y) and receptors (z, w), kept packed: sdot reads them as they are
  let myNorm = sdot(sg.x, sg.x) + sdot(sg.y, sg.y);
  let world = sim.world;
  let invWorld = 1.0 / world;
  let gw = i32(sim.grid.x);
  let gh = i32(sim.grid.y);
  let cc = clamp(vec2i(floor(p.pos)), vec2i(0), vec2i(gw - 1, gh - 1));
  let R = g.radius;
  let R2 = R * R;
  let invR = 1.0 / R;
  let beta = g.beta;
  let invBeta = 1.0 / beta;
  let invOM = 1.0 / (1.0 - beta);
  // photosynthesis and eating don't mix well: a cell that does both does neither efficiently
  let eatEff = (1.0 - g.photo) * (1.0 - g.photo);
  // (a jelly's cell in its burst's surge keeps no bond and takes none: its body comes apart and spills, TEAR_SURGE)
  let bonding = g.adhesion > ${f(K.adhMin)} && !((p.info & JELLY_TORN) != 0u && genOf(p.info) < ${tearCount(TEAR_CLOCK.surge)}u && g.dev.x < 0x80000000u);
  var dn1 = vec2f(0.0);
  var dn2 = vec2f(0.0);

  var force = vec2f(0.0);
  // a coarse step, in lifeMainCoarse (COARSE: a 1/60 s step's pipeline leaves all of it out)
  let coarse = COARSE && sim.ticks > 1u;
  // Coarse steps also gather how the pair and stone forces change as this cell moves
  // (their gradients jF, jS: xx, xy, yy) and its neighbors' velocity weighted by how stiffly each holds
  // it (vN / wN, with wN2 for their number): see the motion below.
  var jF = vec3f(0.0);
  var jS = vec3f(0.0);
  var vN = vec2f(0.0);
  var wN = 0.0;
  var wN2 = 0.0;
  var csum = vec3f(0.0);
  var wsum = 0.0;
  var kinVel = vec2f(0.0);
  var kinN = 0.0;
  var crowd = 0.0;
  var crowdP = 0.0;
  var nutr = 0.0;
  var d1 = 1e9; var d2 = 1e9;
  var n1 = NONE; var n2 = NONE;
  // (K.diag: kept bonds to its own kind let go for their length)
  var torn = 0u;
  // its jelly torn this step (K.tearSpread), and whether here (by a piercer or the needle) rather than by its body's tear
  var rend = false;
  var pierced = false;
`;
  // the bonds it keeps: found by the scan's kernel; lifeMain takes them (and those the scan took up) from sense[]
  const bonds = scan ? /* wgsl */ `  if (bonding) {
    let kept = bondsOf(i);
    n1 = keepBond(i, kept.x, p);
    n2 = keepBond(i, kept.y, p);
${w ? '' : '    if (sim.hand.more.y > 0.0) { handCut(i, kept, p.pos); }'}
    if (DIAG) {
      if (n1 == NONE && kept.x < sim.count && kept.x != i && sortedFull[kept.x].kind == p.kind) { torn += 1u; }
      if (n2 == NONE && kept.y < sim.count && kept.y != i && kept.y != kept.x && sortedFull[kept.y].kind == p.kind) { torn += 1u; }
    }
    if (n2 == n1) { n2 = NONE; }
    // a body's cell lets go of a partner that cannot hold it back (kept by BACK others already): such a
    // bond would pull this cell alone, so it bonds elsewhere (a tree's and a tail's bonds are held by plan)
    if (!treeCellAt(i)) {
      if (n1 != NONE && !holdsBack(n1, i)) { n1 = NONE; }
      if (n2 != NONE && !holdsBack(n2, i)) { n2 = NONE; }
    }
    if (n1 != NONE) {
      dn1 = sortedFull[n1].pos - p.pos;
      dn1 -= world * round(dn1 * invWorld);
      d1 = length(dn1);
    }
    if (n2 != NONE) {
      dn2 = sortedFull[n2].pos - p.pos;
      dn2 -= world * round(dn2 * invWorld);
      d2 = length(dn2);
    }
  }
  let keep1 = n1 != NONE; let keep2 = n2 != NONE;
` : /* wgsl */ `  let so = i * SENSE_W;
  let sf = sense[so + 18u];
  n1 = sense[so + 14u]; n2 = sense[so + 15u];
  if (n1 != NONE) { dn1 = sortedFull[n1].pos - p.pos; dn1 -= world * round(dn1 * invWorld); d1 = length(dn1); }
  if (n2 != NONE) { dn2 = sortedFull[n2].pos - p.pos; dn2 -= world * round(dn2 * invWorld); d2 = length(dn2); }
  torn = (sf >> 7u) & 3u;
  let keep1 = (sf & 1u) != 0u; let keep2 = (sf & 2u) != 0u;
`;
  const mid = /* wgsl */ `  // a tree grows from its tips at the angles of its plan, bonded mother to daughter only
  let gr = growAt(*g, p.info);
  let tree = bonding && gr.tree;
  // a tail cell (a packed body's), and a cell of such a body that bears tails (tails: its species' habit)
  let tail = tree && tailCell(*g, p.info);
  let tails = bonding && !tree && g.tail.x > 0.0;
  // how tightly its bodies hold: the most adhesive species grow tissue, membrane to membrane; the
  // least keep open, strung-out bodies (a tree's cells touch)
  let tight = select(clamp((g.adhesion - ${f(K.tightFrom)}) / ${f(K.tightSpan)}, 0.0, 1.0), 1.0, tree);

  // warmth: the water here, plus a heat-maker's own (a body insulates its cells)
  let thermo = thermoOf(*g);
  let heat = heatSample(p.pos);
  let Tc = heat.x + ${f(K.selfWarm)} * thermo * (1.0 + 0.5 * (select(0.0, 1.0, keep1) + select(0.0, 1.0, keep2)));
  let th = cellThermal(*g, Tc);
  // a torpid cell neither hunts, grazes nor divides
  // a child's body costs bodyCost (K.bodyE, by size); divE: the energy a cell divides at, reproE beyond it
  let bodyCost = ${bodyOf(K, 'g')};
  let divE = g.reproE + bodyCost + max(0.0, ${f(K.provision)} * g.metab / g.share - g.reproE);
  let hungry = p.energy < divE * ${f(K.sated)} && eatEff > 0.1 && !th.torpid;
  let canHunt = (g.dFlesh > DIET_MIN || g.dGlint > DIET_MIN) && hungry;
  // food in reach is gathered by hungry cells; in a coarse step also by any that may grow hungry in it
  let seek = hungry || (coarse && eatEff > 0.1 && !th.torpid);
  let seekHunt = canHunt || (seek && (g.dFlesh > DIET_MIN || g.dGlint > DIET_MIN));
  // a jelly's cells are no food to an eater that cannot pierce it now (JELLY_PIERCE, set as the cells were sorted)
${scan ? `  let walled = select(JELLY_WALL, 0u, (sortedLite[i].kr & JELLY_PIERCE) != 0u);` : ''}
  var food = NONE; var foodScore = -1e9;
  // a coarse step keeps the four best, for its meals and for claims lost to other eaters
  var fc = vec4u(NONE);
  var fsc = vec4f(-1e9);
  var silt = NONE; var siltD = 1e9;
  var silt2 = NONE; var siltD2 = 1e9;
  var stoneF = vec2f(0.0);
  var stoneN = 0.0;
  var plantN = 0.0;
  var animN = 0.0;
  var pack = 0.0;
  // (K.diag: neighbors inside this cell's core; animals within reach and twice reach)
  var overlap = 0.0;
  // (K.diag: other species deep inside it by their drawn radii)
  var deepOther = 0.0;
  let myR = 0.085 * g.size * (1.0 - 0.12 * f32(role));
  // what would tear its jelly: a hungry piercer of another kind at its hull (certain), fresh tears in its kind's jelly
  var tear = 0.0;
  var nIn = 0.0;
  var preyNear = vec2f(0.0);
  let s0 = pcg(p.id ^ pcg(sim.frame * 747796405u + sim.seed));
  var s = s0;
  // a tree grows from its tips: the daughter this cell lacks (budTurn; 3: none), where she would grow
  // (budAt, from here) and whether a cell is in the way (budBlocked)
  var budTurn = 3u;
  var budAt = vec2f(0.0);
  var budBlocked = false;
  var hasKid = false;
  // (a tail of its own kind within tailSpace: a body bearing tails buds no other there)
  var tailNear = false;
  // (a hunter of others within its reach, from which it flees: beatWill)
  var threat = false;
  let budGap = 0.9 * 0.085 * g.size * (2.0 - 0.24 * f32(role));
`;
  // what the neighborhood holds: scanned, or as senseMain left it
  const found = scan ? /* wgsl */ `  if (tree) {
    var have = 0u;
    for (var k = 0u; k < backN(i); k++) {
      let c = backOf(i, 1u + k);
      if (c < sim.count && sortedFull[c].kind == p.kind) { have |= 1u << turnOf(sortedFull[c].info); }
    }
    hasKid = have != 0u;
    // (a tail grows to its length)
    let miss = select(growWants(gr, genOf(p.info), orderOf(p.info)), 0u, tail && genOf(p.info) + 1u >= tailLen(*g)) & ~have;
    if (miss != 0u) {
      budTurn = firstTrailingBit(miss);
      let hd = headingOf(i, gr);
      budAt = rot2(hd.dir, turnAngle(gr, budTurn, genOf(p.info) + 1u)) * budGap;
    }
  }
  // a body bearing tails may start one at a bud, straight out from the partner it holds first (budTurn 0
  // here only asks the scan whether a cell is in the way)
  if (tails && n1 != NONE) { budTurn = 0u; budAt = -dn1 / max(d1, 1e-4) * budGap; }

  // (its own drift, for a coarse step's grains)
  var selfVel = p.vel;
  if (coarse) { selfVel += flowAt(p.pos) * g.advect; }
  // (the genome's traits the scan reads for every neighbor, in registers: g is a pointer, each g.x a load)
  let gSize = g.size; let gFlesh = g.dFlesh; let gGlint = g.dGlint; let gHusk = g.dHusk; let gSwim = g.swim; let gPhoto = g.photo;
  // The 3x3 neighborhood as eighteen index ranges: each grid cell's living (first in it), then each
  // one's matter. The living are weighed exactly (sampled evenly past liveScan of them), the matter
  // sampled with what the budget leaves: in a heap of grains a cell still feels every cell it touches.
  // (each range is read from cellStart again as the scan reaches it: kept in arrays they cost registers)
  // How sparsely to sample is set by the crowd as it varies smoothly over the water (the grid cells'
  // counts interpolated between their centers, at this cell), not by the nine cells' totals, which jump
  // as the cell crosses a grid line: those jumps showed as cells gathering in grid-cell middles.
  var totL = 0.0;
  var totM = 0.0;
  // (and never below a third of what the nine cells' totals ask, so beside a heap the scan stays short)
  var allL = 0u;
  var allM = 0u;
  let mid = p.pos - vec2f(cc) - 0.5;
  for (var c9 = 0; c9 < 9; c9++) {
    let c = u32(((cc.y + c9 / 3 - 1 + gh) % gh) * gw + (cc.x + c9 % 3 - 1 + gw) % gw);
    let a0 = cellStart[c];
    let lv = cellStart[LIVE_AT + c];
    let e0 = cellStart[c + 1u];
    let tent = max(vec2f(0.0), 1.0 - abs(vec2f(f32(c9 % 3 - 1), f32(c9 / 3 - 1)) - mid));
    let w = tent.x * tent.y * 9.0;
    totL += f32(lv) * w; totM += f32(e0 - a0 - lv) * w;
    allL += lv; allM += e0 - a0 - lv;
  }
  let strideL = max(1.0, max(totL, f32(allL) / 3.0) / ${f(K.liveScan)});
  let strideM = max(1.0, max(totM, f32(allM) / 3.0) / max(f32(sim.maxScan) - min(totL, ${f(K.liveScan)}), 48.0));
  // sums are scaled by strideM after the scan, the living's by strideL / strideM between the two loops
  let stride = strideM;
  var st = strideL;
  var at = select(0.0, rnd(&s) * strideL, strideL > 1.0);
  // Living neighbors (k = 0..8): split from matter so neither loop carries the other's branches or live registers.
  for (var k = 0; k < 9; k++) {
    let cell = u32(((cc.y + k / 3 - 1 + gh) % gh) * gw + (cc.x + k % 3 - 1 + gw) % gw);
    let cs0 = cellStart[cell];
    let len = f32(cellStart[LIVE_AT + cell]);
    for (; at < len; at += st) {
      let j = cs0 + u32(at);
      let q = sortedLite[j];
      var d = q.pos - p.pos;
      d -= world * round(d * invWorld);
      let r2 = dot(d, d);
      if (r2 >= R2 || r2 < 1e-12) { continue; }
      nIn += 1.0;
      let r = sqrt(r2);
      let x = r * invR;
      let qk = q.kr & 1023u;
      if ((q.kr & JELLY_PIERCE) != 0u && qk != p.kind && r < myR + bitcast<f32>(q.pad) + ${f(K.sheathGap)}) { tear += 1e4; }
      if ((q.kr & JELLY_RENT) != 0u && qk == p.kind && r < LINK_R) { tear += st; }
      // A tight body's kin keep personal space only down to touching (where their two roles' sizes
      // meet), so they press membrane to membrane, and keep less of their signature forces beyond it.
      var bk = beta; var invBk = invBeta; var invOMk = invOM; var sigK = 1.0;
      // (a body and its tails meet as a tail's cells meet: touching, no pull, alike from either side)
      let withTail = qk == p.kind && (tail || (q.kr & (1u << 15u)) != 0u);
      let tightQ = select(tight, 1.0, withTail);
      if (tightQ > 0.0 && qk == p.kind) {
        let tq = 0.085 * gSize * (2.0 - 0.12 * f32(role + ((q.kr >> 10u) & 3u)));
        bk = mix(beta, min(beta, tq * invR), tightQ);
        invBk = 1.0 / bk;
        invOMk = 1.0 / (1.0 - bk);
        sigK = mix(1.0, ${f(K.tissueSig)}, tightQ);
        // a tree's shape is its bonds': its branches neither draw together nor apart
        if (tree || withTail) { sigK = 0.0; }
      }
      var join = false;
      var fr: f32;
      // how fr changes with distance (coarse steps' gradient), and the pull that scales shape
      var dfr = 0.0;
      var pull = 0.0;
      // its own kind in the way stops it (a tree fills space without overlapping itself); strangers are shoved aside
      if (budTurn < 3u && qk == p.kind && distance(d, budAt) < 0.7 * budGap) { budBlocked = true; }
      // a hungry forager lets other species inside its personal space so it can reach them
      let core = select(1.0, ${f(K.huntCore)}, canHunt && qk != p.kind);
      // hungry foragers are drawn toward the cells their diet favors
      if ((q.kr & (1u << 12u)) != 0u && r < 0.5) { plantN += 1.0; }
      if ((q.kr & (1u << 12u)) == 0u && qk != p.kind) { animN += 1.0; }
      if (x < bk) {
        fr = (x * invBk - 1.0) * core;${W('mFr0 = fr; mFl = 0.0;')}
        dfr = core * invBk * invR;
      } else {
        let a = clamp((sdot(sg.z, q.s0) + sdot(sg.w, q.s1)) * ${f(K.affScale)}, -1.0, 1.0);
        let shape = 1.0 - abs(2.0 * x - 1.0 - bk) * invOMk;
        fr = a * shape * sigK;${W('mFr0 = fr; mFl = 0.0;')}
        let appetite = select(0.0, select(gFlesh, ${f(K.grazePref)} * gGlint + ${f(K.plantPref)} * gFlesh, (q.kr & (1u << 12u)) != 0u) * eatEff * ${f(K.hunt)}, canHunt && qk != p.kind && (q.kr & walled) == 0u);
        fr += appetite * shape;
        pull = a + appetite;
      }
      // an animal that is not a hunter swims away from hunters near it, the harder the closer they are
      if ((q.kr & (1u << 14u)) != 0u && qk != p.kind && gFlesh <= 0.5 && gPhoto <= 0.4) { threat = true; fr -= ${f(K.flee)} * min(gSwim, 1.0) * (1.0 - x);${W(`mFl = ${f(K.flee)} * min(gSwim, 1.0) * (1.0 - x);`)} }
      crowd += (1.0 - x) * select(1.0, ${f(K.kinShade)}, bonding && qk == p.kind);
      if ((q.kr & (1u << 12u)) != 0u) { crowdP += (1.0 - x) * select(1.0, ${f(K.kinShade)}, bonding && qk == p.kind); }
      if (DIAG) {
        if (x < beta) { overlap += 1.0; }
        if (qk != p.kind && r < 0.5 * (myR + bitcast<f32>(q.pad))) { deepOther += 1.0; }
        if (qk != p.kind && (q.kr & (1u << 12u)) == 0u && r < 2.0 * EAT_R) { preyNear += vec2f(select(0.0, 1.0, r < EAT_R), 1.0); }
      }
      if (r < LINK_R) { let w = 1.0 - r / LINK_R; pack += w * w; }
      if (qk == p.kind) {
        kinVel += unpack2x16float(q.vel);
        kinN += 1.0;
        if ((q.kr & (1u << 15u)) != 0u && r < ${f(K.tailSpace)}) { tailNear = true; }
      }
      if (r < LINK_R) {
        // color only blends within a species, so mixed neighborhoods stay visibly mixed
        if (qk == p.kind) {
          let w = 1.0 - r / LINK_R;
          csum += unpack4x8unorm(q.col).rgb * w;
          wsum += w;
        }
        // (a free bond slot may take it up: asked at the pair's end, below, where less is held)
        join = bonding && !tree && qk == p.kind && j != n1 && j != n2 && (q.kr & ((1u << 13u) | (1u << 15u))) == 0u && ((!keep1 && r < d1) || (!keep2 && r < d2));
      }
      if (seekHunt && r < EAT_R && qk != p.kind && (q.kr & ((1u << 13u) | walled)) == 0u) {
        // how far its signature is from this cell's: |s - my|^2
        let far = sdot(q.s0, q.s0) + sdot(q.s1, q.s1) - 2.0 * (sdot(q.s0, sg.x) + sdot(q.s1, sg.y)) + myNorm;
        if (far > ${f(K.kin)}) {
          // grazers crop plant cells; flesh-eaters hunt animals (and crop plants reluctantly)
          let plant = (q.kr & (1u << 12u)) != 0u;
          let pref = select(gFlesh, ${f(K.grazePref)} * gGlint + ${f(K.plantPref)} * gFlesh, plant);
          let sc = pref - r;
          if (pref > DIET_MIN && sc > foodScore) { foodScore = sc; food = j; }
          if (pref > DIET_MIN && coarse) { let gt = vec4f(sc) > fsc; fc = pushedU(fc, vec4u(j), gt); fsc = pushedF(fsc, vec4f(sc), gt); }
        }
      }
      if (x >= bk) { dfr = select(-2.0, 2.0, 2.0 * x < 1.0 + bk) * invOMk * invR * pull; }
      force += d * (fr / r);${W('mPair(j, q, d, r, x < beta, qk == p.kind, mFr0, fr);')}
      if (coarse) {
        // the pair force d g(r), g = fr / r, has gradient in this cell's position -(g I + g'/r d d')
        let gr = fr / r;
        let c = (dfr * r - fr) / (r2 * r);
        jF -= vec3f(gr + c * d.x * d.x, c * d.x * d.y, gr + c * d.y * d.y);
        let w = abs(gr) + abs(c) * r2;
        vN += unpack2x16float(q.vel) * w;
        wN += w;
        wN2 += w * w;
      }
      if (join && joinable(i, j, select(NONE, n1, keep1), select(NONE, n2, keep2))) {
        if (!keep1 && r < d1) {
          if (!keep2) { d2 = d1; n2 = n1; dn2 = dn1; }
          d1 = r; n1 = j; dn1 = d;
        } else if (!keep2 && r < d2) { d2 = r; n2 = j; dn2 = d; }
      }
    }
    at -= len;
  }
  {
    let toM = strideL / strideM;
    overlap *= toM; deepOther *= toM; preyNear *= toM; force *= toM; crowd *= toM; crowdP *= toM; pack *= toM; kinVel *= toM; kinN *= toM; jF *= toM; nIn *= toM;
  }
  st = strideM;
  at = select(0.0, rnd(&s) * strideM, strideM > 1.0);
  // Matter neighbors (k = 0..8): skips living-only checks and skips sdot/force when x < beta.
  if (allM > 0u) {
    for (var k = 0; k < 9; k++) {
      let cell = u32(((cc.y + k / 3 - 1 + gh) % gh) * gw + (cc.x + k % 3 - 1 + gw) % gw);
      let cs0 = cellStart[cell];
      let lvk = cellStart[LIVE_AT + cell];
      let rs0 = cs0 + lvk;
      let len = f32(cellStart[cell + 1u] - rs0);
      for (; at < len; at += st) {
        let j = rs0 + u32(at);
        let q = sortedLite[j];
        var d = q.pos - p.pos;
        d -= world * round(d * invWorld);
        let r2 = dot(d, d);
        if (r2 >= R2 || r2 < 1e-12) { continue; }
        nIn += 1.0;
        let r = sqrt(r2);
        let x = r * invR;
        let qk = q.kr & 1023u;
        var fr = 0.0;
        var pull = 0.0;
        if (x >= beta) {
          let a = clamp((sdot(sg.z, q.s0) + sdot(sg.w, q.s1)) * ${f(K.affScale)}, -1.0, 1.0);
          let shape = 1.0 - abs(2.0 * x - 1.0 - beta) * invOM;
          fr = a * shape * ${f(K.matterPull)};
          pull = a * ${f(K.matterPull)};
          if (hungry && qk != STONE && qk != FRAMBOID && qk != SILT) {
            fr += gHusk * eatEff * ${f(K.forage)} * shape;
            pull += gHusk * eatEff * ${f(K.forage)};
          }
        }${W('mFr0 = fr; mFl = 0.0;')}
        if (qk == STONE || qk == FRAMBOID) {
          // stone (and a framboid) is solid: it pushes cells out however hard they swim, and shelters those among it
          if (r < ${f(K.stoneR)}) {
            stoneF += d * ((r - ${f(K.stoneR)}) / (${f(K.stoneR)} * r));
            // its push, g(r) = 1/stoneR - 1/r along d, has gradient -(g I + d d' / r^3)
            let gs = (r - ${f(K.stoneR)}) / (${f(K.stoneR)} * r); let cs = 1.0 / (r2 * r);
            jS -= vec3f(gs + cs * d.x * d.x, cs * d.x * d.y, gs + cs * d.y * d.y);
          }
          if (r < 0.5) { stoneN += 1.0; }
        } else {
          if (qk == SILT) { nutr += 1.0; }
          // a cell ready to divide looks for a grain every tick, so in a coarse step a grain counts if it
          // came within reach at any tick of it: the closest approach of their paths over the step
          var rc = r;
          if (qk == SILT && coarse) {
            let w = unpack2x16float(q.vel) - selfVel;
            let ww = dot(w, w);
            rc = length(d + w * select(0.0, clamp(-dot(d, w) / ww, 0.0, sim.dt), ww > 1e-12));
          }
          if (qk == SILT && rc < EAT_R) {
            if (rc < siltD) { siltD2 = siltD; silt2 = silt; siltD = rc; silt = j; }
            else if (rc < siltD2) { siltD2 = rc; silt2 = j; }
          } else if (qk != SILT && r < EAT_R && seek) {
            let dv = gHusk;
            let sc = dv - r;
            if (dv > DIET_MIN && sc > foodScore) { foodScore = sc; food = j; }
            if (dv > DIET_MIN && coarse) { let gt = vec4f(sc) > fsc; fc = pushedU(fc, vec4u(j), gt); fsc = pushedF(fsc, vec4f(sc), gt); }
          }
        }
        ${W('mPair(j, q, d, r, x < beta, false, mFr0, fr);')}
        if (x >= beta) {
          force += d * (fr / r);
          if (coarse) {
            let dfr = select(-2.0, 2.0, 2.0 * x < 1.0 + beta) * invOM * invR * pull;
            let gr = fr / r;
            let c = (dfr * r - fr) / (r2 * r);
            jF -= vec3f(gr + c * d.x * d.x, c * d.x * d.y, gr + c * d.y * d.y);
            let w = abs(gr) + abs(c) * r2;
            vN += unpack2x16float(q.vel) * w;
            wN += w;
            wN2 += w * w;
          }
        }
      }
      at -= len;
    }
  }
  overlap *= stride; deepOther *= stride; preyNear *= stride;
  force *= stride;
  // a cell answers its neighbors as a whole, not each one in full: past socialN within reach the pair
  // forces are averaged, so a crowd drives a cell no harder than a neighborhood does
  // (a wall's cell only: a jelly torn is no wall)
  // (or the needle's prick: its point or its stroke within NEEDLE.tear of the cell, needleAt)
  pierced = (sortedLite[i].kr & JELLY_WALL) != 0u && (tear >= 1e4 || needleAt(p.pos, ${f(NEEDLE.tear)}));
  rend = pierced || ((sortedLite[i].kr & JELLY_WALL) != 0u && tear > 0.0 && rnd(&s) < tear * ${f(K.tearSpread)} * sim.dt);
  let social = ${f(K.socialN)} / max(${f(K.socialN)}, nIn * stride);
  force *= social; jF *= social;
  crowd *= stride; pack *= stride; nutr *= stride; kinVel *= stride; kinN *= stride; stoneF *= stride; stoneN *= stride; plantN *= stride; animN *= stride;
` : /* wgsl */ `  budTurn = (sf >> 5u) & 3u; budBlocked = (sf & 4u) != 0u; tailNear = (sf & 8u) != 0u; hasKid = (sf & 16u) != 0u; threat = (sf & 512u) != 0u; rend = (sf & 1024u) != 0u; pierced = (sf & 2048u) != 0u;
  // (the rest is read where used: SENSE)
  let stride = 1.0;
  if (DIAG) { crowd = sGet(so + 34u); overlap = sGet(so + 35u); deepOther = sGet(so + 36u); preyNear = sGet2(so + 37u); }
`;
  if (part === 'sense') {
    return head + bonds + mid + found + /* wgsl */ `  let so = i * SENSE_W;
  sPut2(so, force); sPut2(so + 2u, stoneF); sPut2(so + 4u, kinVel); sPut(so + 6u, kinN);
  sPut(so + 7u, crowdP); sPut(so + 8u, nutr); sPut(so + 9u, pack); sPut(so + 10u, stoneN); sPut(so + 11u, plantN); sPut(so + 12u, animN);
  sense[so + 13u] = pack4x8unorm(vec4f(csum / max(wsum, 1e-9), select(0.0, 1.0, wsum > 0.0)));
  sense[so + 14u] = n1; sense[so + 15u] = n2; sense[so + 16u] = food; sense[so + 17u] = silt;
  sense[so + 18u] = select(0u, 1u, keep1) | select(0u, 2u, keep2) | select(0u, 4u, budBlocked) | select(0u, 8u, tailNear) | select(0u, 16u, hasKid) | (budTurn << 5u) | (min(torn, 3u) << 7u) | select(0u, 512u, threat) | select(0u, 1024u, rend) | select(0u, 2048u, pierced);
  if (coarse) {
    sPut2(so + 19u, jF.xy * stride); sPut(so + 21u, jF.z * stride); sPut2(so + 22u, jS.xy * stride); sPut(so + 24u, jS.z * stride);
    sPut2(so + 25u, vN); sPut(so + 27u, wN); sPut(so + 28u, wN2);
    sense[so + 29u] = fc[1]; sense[so + 30u] = fc[2]; sense[so + 31u] = fc[3];
    sense[so + 32u] = silt2;
  }
  if (DIAG) { sPut(so + 34u, crowd); sPut(so + 35u, overlap); sPut(so + 36u, deepOther); sPut2(so + 37u, preyNear); }
`;
  }
  return head + bonds + mid + found + /* wgsl */ `  // (from here its rolls are a stream of their own, the same whichever kernel scanned)
  s = pcg(s0 ^ 0x9e3779b9u);
  // the currents and the pond here, read once for all the cell's uses
  let openHere = openFlow(p.pos);
  let pond = pondWith(p.pos, openHere);
  let flowHere = flowWith(openHere, pond);
  // whether a bud of a body bearing tails, if it buds now, starts a tail (none of its kind near, room ahead)
  let sprout = tails && budTurn == 0u && !budBlocked && !tailNear && rnd(&s) < g.tail.x * ${f(K.tailOdds)};

  let heavy = 1.0 - 0.7 * g.photo;
  // Persistent bonds pull on the partners' current positions, even outside the sampled scan.
  var bondF = vec2f(0.0);
  // the partners that keep this cell (a tissue's bonds pull both ways), up to BACK of them, read where
  // they are used rather than held through the scan (it is short of registers): backAt
  let nBack = select(0u, backN(i), bonding);
  // each bond rests where its two cells touch (both agree on it: their roles' sizes summed)
  let rs1 = restTo(n1, g.size, role, tight); let rs2 = restTo(n2, g.size, role, tight);
  // (a bond pulls only once both ends hold it: one this cell took up in its scan just now, or one its
  // partner reads past the BACK it can, would pull this cell and not the other)
  let m1 = select(0.0, 1.0, n1 != NONE && holdsBack(n1, i));
  let m2 = select(0.0, 1.0, n2 != NONE && holdsBack(n2, i));
  if (n1 != NONE) { bondF += dn1 * ((d1 - rs1) / max(d1, 1e-4)) * m1; }
  if (n2 != NONE) { bondF += dn2 * ((d2 - rs2) / max(d2, 1e-4)) * m2; }
  // A coarse step holds a still body's bonds as they pull at its start, with the pair forces, and takes
  // their stiffness into the correction below (jB; the partners' velocities vB over nB): reckoned afresh
  // each tick toward partners carried on their velocities, stiff bodies rang and tore (each cell's
  // partners are stale within the step). A still tree's bend is held alike, its stiffness across each arm
  // (bendT over the arm's length): held explicitly over 6 ticks (~30 rad/s) it flung cells off and the
  // trees regrew them, doubling their births (docs/fast-forward.md). A beating tree is moved instead a tick at a
  // time with its partners (sub: bodyTick, from what this step hands it, handOver).
  let beating = tree && gr.beat.x > 0.0;
  let sub = coarse && beating;
  let holdB = coarse && bonding && !sub;
  let bendT = select(0.0, ${f(K.coarseBend * K.growStiff)}, holdB && tree);
  var jB = vec3f(0.0);
  var vB = vec2f(0.0);
  var nB = 0.0;
  if (holdB && n1 != NONE && m1 > 0.0) { jB += bondStiff(dn1, d1, rs1, bendT); vB += sortedFull[n1].vel; nB += 1.0; }
  if (holdB && n2 != NONE && m2 > 0.0) { jB += bondStiff(dn2, d2, rs2, bendT); vB += sortedFull[n2].vel; nB += 1.0; }
  // (and their motion and energy, for the body's below: backV over backW, backE; each partner is read once)
  var backV = vec2f(0.0);
  var backW = 0.0;
  var backE = 0.0;
  for (var k = 0u; k < nBack; k++) {
    let nb = backAt(i, k, p, n1, n2);
    if (nb == NONE) { continue; }
    let q = sortedFull[nb];
    var e = q.pos - p.pos;
    e -= world * round(e * invWorld);
    let l = length(e);
    let r = mix(LINK_R * 0.55, 0.9 * 0.085 * g.size * (2.0 - 0.12 * f32(role + roleOf(q.info))), select(tight, 1.0, orderOf(q.info) == 2u));
    bondF += e * ((l - r) / max(l, 1e-4));
    if (holdB) { jB += bondStiff(e, l, r, bendT); vB += q.vel; nB += 1.0; }
    // (a body bearing tails leaves its tails out of its motion: they move by their muscles)
    let w = select(1.0, 0.0, tails && orderOf(q.info) == 2u);
    backV += q.vel * w; backW += w;
    backE += q.energy - p.energy;
  }
  // a tree holds its angles (bendOn)
  var bendF = vec2f(0.0);
  if (tree && !sub) { bendF = bendOn(i, gr) * ${f(K.growStiff)}; bondF += bendF; }
  // a body bearing tails takes its share of the bend at each tail's base (where the base is the middle)
  else if (tails) { bendF = tailBases(i, p, n1, n2, nBack) * ${f(K.growStiff)}; bondF += bendF; }
  // a tail's base is held to its body by an ordinary bond, as the body holds it (not treeBond)
  let baseOn = tail && n1 != NONE && !treeCellAt(n1);
  let baseB = select(vec2f(0.0), dn1 * ((d1 - rs1) / max(d1, 1e-4)), baseOn);
  // the water's edge: a cell on dry ground is stranded (it cannot swim, and the film pulls it back toward the water)
  let shore = shoreDist(pond);
  let stranded = pond.x < 0.0;
  let swim = g.swim * (1.0 - g.photo) * min(th.perf, 1.0) * select(1.0, 0.0, stranded);
  let flow = flowHere * g.advect;
  // a holdfast: a cell the current hardly carries (advect below 0.35, fully below 0.1) is anchored, and
  // pushes barely move it (its velocity decays K.holdfast times as fast)
  let drag = g.drag * mix(1.0, ${f(K.holdfast)}, smoothstep(0.35, 0.1, g.advect));
  // thermotaxis: a swimmer away from its optimum steers up or down the warmth toward it
  var taxis = vec2f(0.0);
  let slope = length(heat.yz);
  if (swim > 0.0 && slope > 1e-3) {
    taxis = heat.yz * (sign(g.topt - Tc) * min(1.0, abs(th.x)) * swim * ${f(K.thermotaxis)} / slope);
  }
  // phototaxis: a cell with the gene pushes itself up the light's slope (down it, if the gene is negative),
  // by a motility of its own rather than its swimming, so a drifting producer can follow the bands
  if (g.tail.z != 0.0 && !stranded) {
    let lt = lightSlope(p.pos) * (g.tail.z * ${f(K.phototaxis)} * min(th.perf, 1.0));${W('mPhoto = lt;')}
    taxis += lt;
  }
  // the hand's ride (docs/hand.md): a ridden cell's will, a velocity the viewer steers it at (hand.more.zw, world
  // units a second: the page's willSpeed, fastest for a swimmer, slower for a cell adrift, slow for an anchored one)
  // that it takes on whatever else drives it, as firmly as hand.ids.z says (none at rest: it goes its own way), none
  // on dry ground. Its whole body takes on the same will (the cells bonded to it, and the body the page traced, H_RIDE),
  // so the body is steered as one and its bonds are not torn by the pull. Stone is a wall to it: the part of the will
  // into stone it is pressed against is lost, so a ridden cell slides along stone rather than through it.
  // (its cost is in upkeep, below)
  var will = vec2f(0.0);
  let rider = sim.hand.ids.y;
  if (!IDLE_HAND && rider != NONE && !stranded) {
    var on = p.id == rider;
    // (the two it keeps, then those that keep it; then, a cell with a bond, the rest of the body the page traced)
    for (var b = 0u; b < 2u + nBack && !on; b++) {
      var j = select(n2, n1, b == 0u);
      if (b >= 2u) { j = backAt(i, b - 2u, p, n1, n2); }
      if (j != NONE && j < sim.count && sortedFull[j].id == rider) { on = true; }
    }
    if (!on && (n1 != NONE || n2 != NONE || nBack > 0u)) { on = ridden(p.id); }
    if (on) {
      will = sim.hand.more.zw;
      let sl = length(${F('stoneF')});
      if (sl > 1e-5) {
        let sn = ${F('stoneF')} / sl;
        let into = dot(will, sn);
        if (into < 0.0) { will -= sn * (into * smoothstep(0.0, 0.25, sl) * (1.0 - g.calcify)); }
      }
    }
  }
  let willOn = !IDLE_HAND && any(will != vec2f(0.0)) && bitcast<f32>(sim.hand.ids.z) > 0.0;
  // A coarse step holds the pair and stone forces gathered at its start, and a dense clump is too stiff
  // for that: it would overshoot, heat and loosen. So they carry a correction, implicit in the stiffness.
  // The cell and its neighborhood are taken as two bodies sharing momentum: the reaction to this cell's
  // forces is spread over Mn neighbors (the participation number of the stiffness weights), their center
  // (v + Mn vNear) / (1 + Mn) keeps its velocity under drag, and only the relative velocity v - vNear
  // meets the restoring stiffness D (1 + 1/Mn), backward Euler in its end value. A clump drifting together
  // is untouched and a collision too stiff to resolve shares its momentum; stable for every mode of a
  // clump (tools/fastforward/stiff-modes.py, docs/fast-forward.md).
  var stiff = vec2f(0.0);
  // (a still body's bonds join it: their pull and stiffness by the bond strength, their partners weighted
  // by it in the neighborhood's velocity)
  var aB = vec2f(0.0);
  var dB = vec3f(0.0);
${scan ? '' : '  if (coarse) { vN = sGet2(so + 25u); wN = sGet(so + 27u); wN2 = sGet(so + 28u); }\n'}  if (nB > 0.0) {
    let kb = g.adhesion * ${f(K.bond)};
    aB = bondF * kb;
    dB = -restoring(-jB * kb);
    let wb = kb / max(g.force * heavy, 1e-3);
    vN += vB * wb; wN += nB * wb; wN2 += nB * wb * wb;
  }
  if (coarse && wN2 > 0.0) {
    let cf = g.force * heavy;
    let cw = ${f(K.stoneWall)} * (1.0 - g.calcify);
    let D = -(restoring(${F('jF')} * stride) * cf + restoring(${F('jS')} * stride) * cw) + dB;
    let a0 = ${F('force')} * cf + ${F('stoneF')} * cw + aB;
    let vNear = vN / wN;
    let Mn = wN * wN / wN2;
    let frT = pow(0.5, sim.dt / drag);
    let G = (1.0 - frT) * drag / 0.69314718;
    let kk = D * (1.0 + 1.0 / Mn);
    let rhs = (p.vel - vNear) * frT + a0 * (G * (1.0 + 1.0 / Mn));
    let m00 = 1.0 + G * sim.dt * kk.x; let m01 = G * sim.dt * kk.y; let m11 = 1.0 + G * sim.dt * kk.z;
    let vr = vec2f(m11 * rhs.x - m01 * rhs.y, m00 * rhs.y - m01 * rhs.x) / max(m00 * m11 - m01 * m01, 1e-6);
    let vEnd = (p.vel + vNear * Mn) / (1.0 + Mn) * frT + vr * (Mn / (1.0 + Mn));
    stiff = (vEnd - p.vel * frT) / G - a0;
  }
  // Motion in substeps of one tick (1/60 s), so a coarse step moves a cell as that many 1/60 s steps
  // would under its forces (a still body's bonds held, above). A 1/60 s step is a single substep.
  let h = sim.dt / f32(sim.ticks);
  let fr0 = pow(0.5, h / drag);
  // a tree's cell is drawn out along its branch: across it the water holds it sideDrag times as hard
  var across = vec2f(0.0);
  var frX = fr0;
  if (tree) {
    let arm = treeArm(i);
    if (arm != NONE) { let a = treeRel(i, arm); across = vec2f(-a.y, a.x) / max(length(a), 1e-6); frX = pow(0.5, h * ${f(K.sideDrag)} / drag); }
  }
  // a tree's muscles and tissue (beatPull)
  var beatDv = vec2f(0.0);
  if (beating && !sub) { beatDv = beatPull(i, gr, g.size, p.vel * fr0 - across * (dot(p.vel, across) * (fr0 - frX)), fr0); }
  var vB1 = vec2f(0.0);
  var vB2 = vec2f(0.0);
  if (n1 != NONE) { vB1 = sortedFull[n1].vel; }
  if (n2 != NONE) { vB2 = sortedFull[n2].vel; }
  // the body's motion around this cell: its partners' mean velocity
  // (a body bearing tails leaves its tails out: they move by their muscles)
  // and a body feeds its cells: energy flows along each bond toward the poorer partner, the same amount
  // either way (both read this step's start), so a hunter at the edge keeps the interior alive
  let shareK = min(0.2, ${f(K.bodyShare)} * sim.dt);
  var nP = select(0.0, 1.0, n1 != NONE) + select(0.0, 1.0, n2 != NONE);
  var vP = vB1 + vB2;
  var shareE = 0.0;
  if (n1 != NONE) { shareE += sortedFull[n1].energy - p.energy; }
  if (n2 != NONE) { shareE += sortedFull[n2].energy - p.energy; }
  vP += backV; nP += backW; shareE += backE;
  vP /= max(nP, 1.0);
  shareE *= shareK;
  // a tree feeds its tips instead, as a plant's sugars flow to where it grows: a cell whose daughters are
  // all grown passes them its surplus over half its division energy (mother and daughter reckon it alike)
  if (tree) {
    let keep = 0.5 * divE;
    let rate = min(0.5, ${f(K.growFeed)} * sim.dt);
    shareE = -feedOf(i, gr, keep, rate).y;
    // (a tail's base shares with the body's cell it grows from as the body's cells share)
    if (baseOn) { shareE += (sortedFull[n1].energy - p.energy) * shareK; }
    else if (n1 != NONE) { shareE += feedOf(n1, gr, keep, rate).x; }
  }
  var vel = p.vel;
  var pos = p.pos;
  // a beating tree's cells are held end to end more firmly than a body's (treeBond): its beat swings them hard
  let bondK = select(1.0, ${f(K.treeBond)}, beating);
  // (the partners' mean velocity as the tissue blends it: in a coarse step it takes on this cell's motion too)
  var vT = vP;
  // (a cell bodyTick moves is handed over, and keeps still here; the mind shows its bend and swimming as bodyTick takes them)
${w ? `  if (sub) { bondF += bendOn(i, gr) * ${f(K.growStiff)}; mSwim = select(normalize(p.vel), vec2f(0.0), dot(p.vel, p.vel) < 1e-6) * swim; }` : `  if (sub) { handOver(i, p.vel, ${F('force')} * (g.force * heavy) + stiff + ${F('stoneF')} * (${f(K.stoneWall)} * (1.0 - g.calcify)) + taxis, swim, will, willOn, flow, pond, shore, stranded); }`}
  for (var k = 0u; k < select(select(1u, sim.ticks, COARSE), 0u, sub); k++) {
    let fb = (bondF - bendF - baseB) * bondK + baseB + bendF;
    vel = vel * fr0 - across * (dot(vel, across) * (fr0 - frX)) + ${F('force')} * (g.force * heavy * h) + stiff * h;${W('if (k == 0u) { mVel = vel; }')}
    // (a tree's cells move together through their bonds: aligning would damp its beat)
    if (${F('kinN')} > 0.0 && g.align > 0.0 && !tree) {
      vel = mix(vel, ${F('kinVel')} / ${F('kinN')}, clamp(g.align * ${f(K.align)} * h, 0.0, 1.0));${W('if (k == 0u) { mAlign = vel - mVel; }')}
    }
    vel += fb * (g.adhesion * ${f(K.bond)} * h);
    // a body's cells move together: each takes on its partners' motion (a beating tree's, bond by bond, as its muscles beat)
    if (beating) { vel += beatDv; }
    else if (nP > 0.0) {
      let a = clamp(${f(K.tissue)} * h, 0.0, 1.0);
      // A coarse step: its partners take on this cell's motion as it takes on theirs (their mean held from
      // the step's start, a pair swung past each other each step: 1 - 2a a tick, compounded -0.5 at 6
      // ticks, where 1/60 s steps leave 0.05). Taken as two bodies sharing momentum, as contactMain's
      // viscosity: their center keeps its velocity and the relative velocity decays by 1 - a (1 + 1/n).
      // Its partners' motion as this tick's drag leaves it, as this cell's own is: blended with their velocity from
      // the step's start, before drag, an anchored pair (a holdfast keeps some 15% of its speed a tick) pressed together
      // took on each other's push in full while their own was all but gone, and contact's parting came out drawing them
      // together: a mother and daughter of a still tree sat on top of each other (as beatPull's blend once did a
      // beating tree's, docs/growth.md, Pairs that would not part).
      if (coarse) {
        vT *= fr0;
        let c = (vel + vT * nP) / (1.0 + nP);
        let u = (vel - vT) * max(0.0, 1.0 - a * (1.0 + 1.0 / nP));
        vel = c + u * (nP / (1.0 + nP)); vT = c - u / (1.0 + nP);
      } else { vel = mix(vel, vP * fr0, a); }
    }
    // stone is solid to everything but the calcifiers that build it, which settle on their own reef
    vel += ${F('stoneF')} * (${f(K.stoneWall)} * (1.0 - g.calcify) * h);
    if (swim > 0.0) {
      var dir = vel;
      if (dot(dir, dir) < 1e-6) {
        let a = rnd(&s) * TAU;
        dir = vec2f(cos(a), sin(a));
      }
      vel += normalize(dir) * swim * h;${W('if (k == 0u) { mSwim = normalize(dir) * swim; }')}
    }
    vel += taxis * h;
    // (the will takes the place of most of its motion, so stone pushes it out again after)
    if (willOn) { vel = mix(vel, will, clamp(${f(K.willGrip)} * bitcast<f32>(sim.hand.ids.z) * h, 0.0, 1.0)) + ${F('stoneF')} * (${f(K.stoneWall)} * (1.0 - g.calcify) * h); }
    if (stranded) {
      vel = vel * exp(-${f(K.dryDrag)} * h) - pond.yz / max(length(pond.yz), 1e-4) * (${f(K.meniscus)} * (1.0 - smoothstep(0.0, ${f(K.filmR)}, -shore)) * h);
    }
    let sp = length(vel);
    if (sp > sim.maxSpeed) { vel *= sim.maxSpeed / sp; }
    pos += (vel + flow) * h;
    // the pipette's draw carries it toward the tip, as a current would (a bond it stretches too far breaks, as any
    // bond does: a loose body tears, a tight one comes whole)
    pos += suckFlow(p.id, pos, h);
    // the needle and the rod in the water part the cells in their way (the bonds the needle's point crosses stay cut)
    let sc = handPush(pos);
    if (any(sc != vec2f(0.0))) { pos += sc; vel += normalize(sc) * max(0.0, 1.0 - dot(vel, normalize(sc))); }
    if (inIce(p.pos)) { pos = p.pos; vel = vec2f(0.0); }
  }
  pos = wrapPos(pos);

  var col = unpack4x8unorm(p.col).rgb;
  // the gut: what an eater could not assimilate, held in the color's spare byte (1: empty) until dropped as dung
  var gut = (1.0 - unpack4x8unorm(p.col).a) * ${f(K.dungE)};
${scan ? `  if (wsum > 0.0) { col = mix(col, csum / wsum, ${f(K.colorMix)}); }` : `  { let kc = ${SENSE.kinCol}; if (kc.a > 0.0) { col = mix(col, kc.rgb / kc.a, ${f(K.colorMix)}); } }`}
  col = mix(col, roleColor(*g, role), ${f(K.baseMix)});

  let light = lightAt(p.pos);
  // photosynthesis needs minerals: silt within reach. Drifters ride along with their own (depleting)
  // water; anchored cells have fresh silt carried past them by the currents.
  let photoGain = th.perf * pow(g.photo, ${f(K.photoPow)}) * light * ${f(K.photo)} / (1.0 + ${F('crowdP')} * ${f(K.shadeP)}) * (${F('nutr')} / (${F('nutr')} + ${f(K.nutrHalf)})) * (1.0 + ${f(K.nutrHalf)} / 20.0)
    * (1.0 + ${f(K.flowFeed)} * (1.0 - g.advect) * min(length(flowHere) / 0.2, 2.0))
    // Allee effect: a producer thrives among its own kind; a lone one grows slowly, so grazed-bare water stays bare a while
    * (1.0 - ${f(K.allee)} + ${f(K.allee)} * min(${F('kinN')} / 3.0, 1.0))
    // no light reaches a stranded cell's chloroplasts through a drying film
    * select(1.0, 0.0, stranded);
  let bonds = select(0.0, 1.0, n1 != NONE) + select(0.0, 1.0, n2 != NONE);
  // cells packed among their own kind sicken (species-specific disease, Janzen-Connell); a body's bond partners do not count
  let kinCost = 1.0 + ${f(K.kinCrowd)} * max(0.0, ${F('kinN')} - bonds - ${f(K.kinFree)});
  let thrift = 1.0 - ${f(K.bodyThrift)} * 0.5 * bonds;
  // thermal stress costs upkeep (relative to the cell's own optimum); torpor saves most of it; a
  // heat-maker burns extra, all of it heat
  let heatMaking = ${f(K.heat ? K.thermoCost : 0)} * thermo;
  // a ridden cell pays for its will as for swimming
  let willCost = select(0.0, bitcast<f32>(sim.hand.ids.z) * min(length(sim.hand.more.zw) / ${f(K.will)}, 1.0) * ${f(K.willCost)} * g.metab, willOn);
  let upkeep = g.metab * kinCost * thrift * (0.55 + 0.45 * clamp(p.energy / g.reproE, 0.0, 1.0))
    * (1.0 + ${f(K.stressCost)} * th.stress) * select(1.0, ${f(K.torporCost)}, th.torpid) + heatMaking + willCost${K.beatWill ? `
    // (beatWill: a beat costs as hard as it beats now, rather than in the species' upkeep)
    + ${f(K.beatCost * K.metab)} * g.beat.x * g.beat.y * willOf(p.info) * select(0.0, 1.0, (g.dev.x >= 0x80000000u || g.tail.x > 0.0) && bonding)` : ''};`;
}
// The words senseMain leaves lifeMain for each cell (sense[]): the pair forces, stone's push, its kin's motion and
// number, the crowd of producers, silt, packing, stone, plants and animals near, its kin's color, the two bonds it
// keeps, its food and a grain of silt, flags (the bonds kept before the scan, a bud blocked, a tail near, a daughter
// had, the bud's turn, bonds torn); a coarse step's gradients, neighbors' velocity, next foods and second grain;
// K.diag's counts.
export const senseWords = (K) => (K.diag ? 40 : 34);

// A beat at will (K.beatWill, docs/growth.md): the will to beat a beating body's cell holds in info's bits 24-27
// (willOf), reckoned at the end of its step; beatPull reads it next step, the bond by its two cells' mean, and the
// upkeep pays for it. A coarse step fades as many levels as the 1/60 s steps it stands for, and kicks as often.
function willWGSL(K) {
  // a partner x: take up its bout, and lead only below its id (a tree's root leads anyway)
  const take = (x) => `if (${x} != NONE) { next = max(next, (sortedFull[${x}].info >> 24u) & 15u); lead = lead && (tree || p.id < sortedFull[${x}].id); }`;
  return /* wgsl */ `  if (g.beat.x > 0.0 && bonding && (tree || tails || tail) && kind == p.kind && (info & 15u) != CYST) {
    // Bouts (docs/growth.md, A beat at will): a body beats in bouts its leader starts now and then, at random, more
    // often and harder the more it has reason to swim; its cells take up the strongest bout among their partners, and
    // every bout fades a level at a time on the species' clock, so a body rises and falls as one, each body in its time.
    let fill = E / divE;
    // what it can afford: nothing below beatRest of its division energy, all from twice that
    let afford = smoothstep(${f(K.beatRest)}, ${f(2 * K.beatRest)}, fill);
    // its reason to swim: an eater short of sated forages (less with food in reach: it stops to eat); a producer goes
    // with the light (sated or not: the light fills it), a little even in the dark (beatDim), fully where a tide band
    // lifts it beatDark over the open water's ambient light
    let need = smoothstep(${f(K.sated)}, ${f(0.5 * K.sated)}, fill);
    let drive = select(need * select(1.0, ${f(K.beatEat)}, ${SENSE.food} != NONE),
      mix(${f(K.beatDim)}, 1.0, smoothstep(sim.ambient, sim.ambient + ${f(K.beatDark)}, light)), g.photo > 0.4) * afford;
    // the strongest bout among its partners, and whether it leads: a tree's root (no mother), or in another body the
    // cell of lowest id among its partners (one or a few in a body; a body torn in two has a leader in each part)
    var next = (info >> 24u) & 15u;
    var lead = !tail && (!tree || n1 == NONE);
    ${take('n1')}
    ${take('n2')}
    for (var k = 0u; k < nBack; k++) {
      let nb = backAt(i, k, p, n1, n2);
      ${take('nb')}
    }
    // a bout fades beatFade levels a second, every cell of the species on the same beats of its clock
    let ph = f32(pcgHash(p.kind) & 1023u) / 1024.0;
    let fade = clamp(floor(sim.time * ${f(K.beatFade)} + ph) - floor((sim.time - sim.dt) * ${f(K.beatFade)} + ph), 0.0, 2.0);
    next -= min(next, u32(fade));
    // the leader starts a bout now and then (beatKick a second at full drive), as strong as its drive, by chance
    // between beatLift of that and all of it
    if (lead && rnd(&s) < ${f(K.beatKick)} * drive * sim.dt) {
      next = max(next, u32(round(15.0 * drive * mix(${f(K.beatLift)}, 1.0, rnd(&s)))));
    }
    // a hunter near: it flees as hard as it can, and its body with it; ridden (the hand's will), it works to go where
    // it is steered
    if (threat || willOn) { next = 15u; }
    // what it can afford holds it back, and a torpid or stranded cell rests
    next = select(min(next, u32(ceil(15.0 * afford))), 0u, th.torpid || stranded);
    info = (info & ~WILL_BITS) | (next << 24u);
  }
`;
}

// dp4a: the WGSL language feature packed_4x8_integer_dot_product is available; lifeWG: the workgroup size of
// the passes over the living list (contactMain, bondBackMain, senseMain, lifeMain, bodyTick), which the list is padded to
// cas: atomicCompareExchangeWeak compiles here (false on Safari versions whose Metal rejects WebKit's helper for it:
// claimed() then takes a word from 0 with atomicMax and atomicAdd; Engine._casWorks)
export function simWGSL(K, { dp4a = false, lifeWG = 128, cas = true } = {}) {
  return commonWGSL(K) + /* wgsl */ `
// Coarse steps (sim.ticks > 1) run lifeMain and mindMain as pipelines of their own (lifeMainCoarse):
// a 1/60 s step's leaves out everything only a coarse step needs, which saves it registers.
override COARSE = false;
const LIFE_WG = ${lifeWG}u;
// bodyTick's pipeline: tree functions read where its substeps have moved the cells (treePos, treeVel)
override SUBSTEP = false;
// lifeMain lean (lifeMainLean, lifeMainCoarseLean): what is idle across the whole world this step compiled out, the
// engine picking it only where the code it leaves out would do nothing (engine.js _stepLean); on a Pixel 3 code never
// run still costs (docs/performance.md, Lean step kernels). IDLE_HAND: the viewer's hand, all its words at rest;
// IDLE_DRY: no dry ground (sim.pond.x at 1 or above); IDLE_RAIN: no raindrop's ring alive; IDLE_DUCK: no duckweed.
override IDLE_HAND = false;
override IDLE_DRY = false;
override IDLE_RAIN = false;
override IDLE_DUCK = false;
struct Sim {
  world: vec2f, grid: vec2u,
  count: u32, frame: u32, dt: f32, time: f32,
  season: f32, abio: f32, seed: u32, maxSpeed: f32,
  // wph0..3: the four currents' phases (the time wrapped off the clock folded in; openFlow)
  seedKinds: u32, pSilt: f32, wph0: f32, pHusk: f32,
  ambient: f32, wph1: f32, wph2: f32, wph3: f32,
  waves: array<vec4f, 4>,
  tide: array<vec4f, 4>,
  tidePh: vec4f,
  rock: vec4f,
  // tick: 1/60 s ticks simulated up to the end of this step; ticks: how many this step covers;
  // tbg: the background water temperature (climate, season, excursion); maxScan: the neighbor budget
  tick: u32, ticks: u32, tbg: f32, maxScan: u32,
  // the pool (docs/catastrophes.md): x the water level (a relief quantile; at 1 or above nothing is dry), y rain
  // (0..1), z the sky (light ×: clouds), w how fast the water is drying (0..1)
  pond: vec4f,
  // x the currents' strength ×; y frost (the share of the pool its night freezes: heatMain); z how fast the ice
  // is growing (0..1); w how deep in a frost's night (0..1: how strongly heatMain draws the water by it)
  weather: vec4f,
  // floating duckweed: its mother frond's center, half-length, darkness (0: none); its angle, seed, width, daughters
  duck: vec4f,
  duckB: vec4f,
  // raindrops' ring waves: center, the time it fell, strength (0: none)
  drops: array<vec4f, 4>,
  hand: Hand,
  // the stretch of world the page annotates: its corner and size (world units; size 0: none), and x: which events it
  // wants there (bit EV_*), y: the share of bites it wants (of 2^32: a crowd at speed bites more than it reads).
  // Observational (note).
  watch: vec4f,
  watchEv: vec4u,
  // the water's edge's three waves' phases (EDGE_SWAY_W: the time wrapped off the clock folded in; edgeSway)
  edgePh: vec4f,
  // x: how many times the clock has wrapped (modulo 2^32; beatFold)
  wraps: vec4u,
};
// The viewer's hand (docs/hand.md): a local cause the world could have made itself, all zero (its ids NONE) in
// every headless run. Centers in world units, reaches the radius of a disc (disc).
struct Hand {
  lamp: vec4f,  // center, reach, light (+ a lamp, more sun on one place; − a shade, 0..1 of it taken)
  stage: vec4f, // center, reach, strength: + the heated stage, − the cold probe, 1 drawing the water toward STAGE_HOT or
                // STAGE_COLD, less toward a temperature that share of the way there from the open water's
  rod: vec4f,   // Touch's rod in the water: its center, and where it was when the world last stepped
  cut: vec4f,   // the needle's stroke since the world last stepped, from xy to zw
  more: vec4f,  // x the rod's radius (0: not in the water), y the cut's half-width (0: no cut), zw the ridden cell's will
                // (the velocity it is steered at, world units a second)
  ids: vec4u,   // x the cell the needle pricks, y the ridden cell (NONE: none), z the will's hold (f32 bits, 0..1),
                // w how many cells the pipette draws (their IDs in the ledger's hand region)
  suck: vec4f,  // the pipette's tip, its reach (0: none), how fast it draws what is in reach (world units a second, 0: not pressed)
  needle: vec4f, // the needle in the water: its point, and its shaft's way off toward the corner, as long as it runs (0: none)
  wake: vec4f,  // x the size of the rod's eddies (0: none)
  eddies: array<vec4f, 20>, // the rod's wake: each eddy's center and the water's velocity it carries there, as it fades
};
// kr: 0..9 kind, 10..11 role, 12 plant, 13 cyst, 14 hunter, 15 tail cell.
struct Lite { pos: vec2f, kr: u32, col: u32, vel: u32, s0: u32, s1: u32, pad: u32 };

@group(0) @binding(0) var<uniform> sim: Sim;
@group(0) @binding(1) var<storage, read_write> parts: array<Particle>;
@group(0) @binding(2) var<storage, read_write> sortedFull: array<Particle>;
@group(0) @binding(3) var<storage, read_write> sortedLite: array<Lite>;
@group(0) @binding(4) var<storage, read_write> countsA: array<atomic<u32>>;
@group(0) @binding(5) var<storage, read> countsP: array<u32>;
@group(0) @binding(6) var<storage, read_write> cellStart: array<u32>;
@group(0) @binding(7) var<storage, read_write> blockSums: array<u32>;
@group(0) @binding(8) var<storage, read_write> aux: array<vec2u>;
// cellStart[LIVE_AT + c]: how many of grid cell c's particles are living (they come first in it)
const LIVE_AT = MAX_CELLS + 1u;
// aux.y: a particle's rank among its grid cell's living (this bit set) or its matter
const LIVE_BIT = 0x80000000u;
// Lite.kr: a jelly body's cell, a wall to strangers' (K.sheath), and a hungry eater that pierces jelly
const JELLY_WALL = 1u << 16u;
const JELLY_PIERCE = 1u << 17u;
// (and a jelly body's cell torn fresh, its tear spreading and its cells spilling: its clock short of TEAR_SPILL; in
// pad's two lowest bits both, 3; and one of them pierced, a hole its body spills out of)
const JELLY_RENT = 1u << 18u;
const JELLY_HOLE = 1u << 19u;
// the same two in Lite.pad's lowest bits (JELLY_WALL >> 16, JELLY_PIERCE >> 16)
const JELLY_PAD = 3u;
// Intent: x bits 0..1 action (0 none, 1 eat, 2 birth, 3 bite),
// 2..11 child kind (birth) or observed target kind (eat/bite),
// 12..13 child role, 14..25 child generation, 26..29 its bud; y child energy, z/w bond neighbors.
@group(0) @binding(9) var<storage, read_write> intent: array<vec4u>;
@group(0) @binding(10) var<storage, read_write> genomes: array<Genome>;
@group(0) @binding(11) var<storage, read_write> ledger: array<atomic<u32>>;

// The species ledger at the ledger's end (SPL_* in shaders.js): observational counts for the chronicler.
const SPL_WORDS = ${SPL_WORDS}u;
const SPL_MAP = ${SPL_MAP}u;
const SPL_CAUSE = ${SPL_CAUSE}u;
const SPL_NC = ${SPL_CAUSES.length}u;
const SPL_PAIR = ${SPL_PAIR}u;
const SPL_RANGE = ${SPL_RANGE}u;
const SPL_WATCH = ${SPL_WATCH}u;
fn splBase() -> u32 { return arrayLength(&ledger) - SPL_WORDS - HAND_WORDS - NOTE_WORDS - HEAT_ACC_WORDS; }
// The pipette's words (PIPE_* in shaders.js), between the species ledger and the heat deposits
const HAND_WORDS = ${HAND_WORDS}u;
const PIPE_TAKE = ${PIPE_TAKE}u;
const PIPE_TAKE_W = ${PIPE_TAKE_W}u;
const PIPE_SP = ${PIPE_SP}u;
const H_TAKEN = ${H_TAKEN}u;
const H_IN = ${H_IN}u;
const H_SP = ${H_SP}u;
const H_CELLS = ${H_CELLS}u;
const H_IDS = ${H_IDS}u;
const PIPE_IDS = ${PIPE_IDS}u;
const PIPE_EARLIER = ${PIPE_EARLIER}u;
const H_LINKS = ${H_LINKS}u;
const H_OUT = ${H_OUT}u;
const H_CUTS = ${H_CUTS}u;
const PIPE_MAX = ${PIPE_MAX}u;
fn handAt() -> u32 { return arrayLength(&ledger) - HAND_WORDS - NOTE_WORDS - HEAT_ACC_WORDS; }
// The annotations' ring of events in view (NOTE_* in shaders.js), between the hand's words and the heat deposits.
// Observational: written where an event happens, read only by the page.
const NOTE_WORDS = ${NOTE_WORDS}u;
const NOTE_MAX = ${NOTE_MAX}u;
const NOTE_W = ${NOTE_W}u;
const NOTE_LITTER = ${NOTE_LITTER}u;
${NOTE_EV.map((n, i) => n && `const EV_${n.toUpperCase()} = ${i}u;`).filter(Boolean).join('\n')}
fn noteAt() -> u32 { return arrayLength(&ledger) - NOTE_WORDS - HEAT_ACC_WORDS; }
// whether a point lies in the stretch of world the page annotates
fn watched(pos: vec2f) -> bool {
  var d = pos - sim.watch.xy;
  d -= sim.world * floor(d / sim.world);
  return sim.watch.z > 0.0 && d.x < sim.watch.z && d.y < sim.watch.w;
}
// one event in view: what happened (EV_*, | NOTE_LITTER) to which cell (its kind, id and place), and who did it
// (its kind, id and place; id NONE: no one)
fn note(ev: u32, kind: u32, id: u32, pos: vec2f, ak: u32, aid: u32, apos: vec2f) {
  if (!watched(pos) || (sim.watchEv.x & (1u << (ev & 31u))) == 0u) { return; }
  if ((ev & 31u) == EV_BITE && pcg(id ^ (sim.tick * 2654435761u)) > sim.watchEv.y) { return; }
  let b = noteAt();
  let o = b + 4u + (atomicAdd(&ledger[b], 1u) % NOTE_MAX) * NOTE_W;
  atomicStore(&ledger[o], ev | ((kind & 1023u) << 5u) | ((ak & 1023u) << 15u));
  atomicStore(&ledger[o + 1u], id);
  atomicStore(&ledger[o + 2u], aid);
  atomicStore(&ledger[o + 3u], bitcast<u32>(pos.x));
  atomicStore(&ledger[o + 4u], bitcast<u32>(pos.y));
  atomicStore(&ledger[o + 5u], sim.tick);
  atomicStore(&ledger[o + 6u], bitcast<u32>(apos.x));
  atomicStore(&ledger[o + 7u], bitcast<u32>(apos.y));
}
fn noteSelf(ev: u32, kind: u32, id: u32, pos: vec2f) { note(ev, kind, id, pos, 0u, NONE, pos); }
// whether the pipette draws cell id (its IDs sorted: a binary search)
// Whether cell id is one of the ridden body's (the page's trace of it, H_RIDE)
fn ridden(id: u32) -> bool {
  let b = handAt() + ${H_RIDE}u;
  let n = min(atomicLoad(&ledger[b]), ${RIDE_MAX}u);
  var lo = 0u; var hi = n;
  while (lo < hi) { let mid = (lo + hi) / 2u; if (atomicLoad(&ledger[b + 1u + mid]) < id) { lo = mid + 1u; } else { hi = mid; } }
  return lo < n && atomicLoad(&ledger[b + 1u + lo]) == id;
}
fn drawn(id: u32) -> bool {
  let n = sim.hand.ids.w;
  let b = handAt();
  var lo = 0u; var hi = n;
  while (lo < hi) { let mid = (lo + hi) / 2u; if (atomicLoad(&ledger[b + mid]) < id) { lo = mid + 1u; } else { hi = mid; } }
  return lo < n && atomicLoad(&ledger[b + lo]) == id;
}
// After it, what a step adds up into the heat field (the step's own scratch, never saved): heat deposited this
// step per grid cell (HEAT_FIX per degree), then husks per grid cell. In the ledger, which every kernel that
// adds to them binds already, rather than a buffer of their own (the per-stage limit on storage buffers).
// (deposits and husks per cell, then the cells heatMain leaves holding ice and hot water, copied to the heat field's
// ICE_N and HOT_N, then the tiles that hold them, copied to b.heatTiles)
const HEAT_ACC_WORDS = 2u * MAX_CELLS + 4u + ${2 * TILES}u;
fn heatAccAt() -> u32 { return arrayLength(&ledger) - HEAT_ACC_WORDS; }
// one of species k's events: 0 born, 1 starved, 2 died old, 3 eaten, 4 scalded, 5 stranded (dried or frozen), 6 encysted, 7 woke
fn splCause(k: u32, c: u32) { atomicAdd(&ledger[splBase() + SPL_CAUSE + k * SPL_NC + c], 1u); }
// a cell of species h tried to eat one of species q (won: and ate it, or bit it), counted when both are watched
fn splPair(h: u32, q: u32, won: bool) {
  let b = splBase();
  let wh = atomicLoad(&ledger[b + SPL_MAP + h]);
  let wq = atomicLoad(&ledger[b + SPL_MAP + q]);
  if (wh == 0u || wq == 0u) { return; }
  let o = b + SPL_PAIR + ((wh - 1u) * SPL_WATCH + wq - 1u) * 2u;
  atomicAdd(&ledger[o], 1u);
  if (won) { atomicAdd(&ledger[o + 1u], 1u); }
}
@group(0) @binding(12) var<storage, read_write> livingList: array<u32>;
// 0 living count, 1..3 life dispatch, 4..7 line draw, 8..11 stone draw (for rendering).
@group(0) @binding(13) var<storage, read_write> frameCtr: array<atomic<u32>, 12>;
// Grains of reef stone in each grid cell (low 16 bits, in REEF_FIX parts, shared with the cells around
// each grain) and of bedrock (high 16), counted while binning (resolveCount) through stoneGrid, and read
// after it through stoneCells (binding 22, the same buffer): plain loads, where an atomic load on D3D12
// is a read-modify-write that every particle in a cell would queue on.
@group(0) @binding(14) var<storage, read_write> stoneGrid: array<atomic<u32>>;
@group(0) @binding(22) var<storage, read> stoneCells: array<u32>;
// Every grain of stone, gathered while matter moves, so rendering draws stone without scanning all.
@group(0) @binding(16) var<storage, read_write> stoneList: array<u32>;
// Each cell's bonds, BW words a cell: the two it keeps, then the cells that keep a bond to
// it (bondBackMain): a count and up to BACK of them (six: a cell packed in tissue has six neighbors)
// read plainly (binding 15); bondBackMain appends to it through bondsAt (binding 20, the same buffer)
@group(0) @binding(15) var<storage, read_write> bondsNow: array<u32>;
// what senseMain leaves lifeMain for each cell (cellWGSL), SENSE_W words a particle
@group(0) @binding(24) var<storage, read_write> sense: array<u32>;
const SENSE_W = ${senseWords(K)}u;
fn sPut(o: u32, v: f32) { sense[o] = bitcast<u32>(v); }
fn sPut2(o: u32, v: vec2f) { sense[o] = bitcast<u32>(v.x); sense[o + 1u] = bitcast<u32>(v.y); }
fn sGet(o: u32) -> f32 { return bitcast<f32>(sense[o]); }
fn sGet2(o: u32) -> vec2f { return vec2f(bitcast<f32>(sense[o]), bitcast<f32>(sense[o + 1u])); }
@group(0) @binding(20) var<storage, read_write> bondsAt: array<atomic<u32>>;
const BACK = 6u;
const BW = 9u;
fn bondsOf(i: u32) -> vec2u { return vec2u(bondsNow[i * BW], bondsNow[i * BW + 1u]); }
// After them, for a coarse step's substeps (bodyTick), SW words a cell: what lifeMain hands over (handOver),
// then its position and velocity at the tick, twice (a tick reads one and writes the other); then a word a cell,
// its mark: the step lifeMain handed it over in (the engine clears the marks wherever the step count goes back).
const SW = 18u;
fn subAt(i: u32) -> u32 { return BW * sim.count + SW * i; }
fn subMark(i: u32) -> u32 { return (BW + SW) * sim.count + i; }
// whether bodyTick moves cell x this step
fn subMoved(x: u32) -> bool { return x < sim.count && bondsNow[subMark(x)] == sim.frame + 1u; }
fn subWords(o: u32) -> vec4f { return bitcast<vec4f>(vec4u(bondsNow[o], bondsNow[o + 1u], bondsNow[o + 2u], bondsNow[o + 3u])); }
fn subSlot(x: u32, k: u32) -> u32 { return subAt(x) + 10u + 4u * (k & 1u); }
fn subState(x: u32, k: u32) -> vec4f { return subWords(subSlot(x, k)); }
fn backOf(i: u32, k: u32) -> u32 { return bondsNow[i * BW + 2u + k]; }
// how many of those that keep cell i it reads
fn backN(i: u32) -> u32 { return min(backOf(i, 0u), BACK); }
// whether cell j reads cell i (which keeps it) among the partners it holds: it keeps i too, or i is among
// the first BACK that keep it
fn holdsBack(j: u32, i: u32) -> bool {
  let o = bondsOf(j);
  let c = backN(j);
  var r = o.x == i || o.y == i;
  for (var k = 0u; k < c; k++) { r = r || backOf(j, 1u + k) == i; }
  return r;
}
// The heat field, by blocks of MAX_CELLS: the water's temperature per grid cell, the pool's floor, the order
// a frost freezes it in, the share of each cell frozen (ice); then a word, how many cells held ice after the last
// step (ICE_N, u32 bits; 0: no ice anywhere). Read only (the step writes none of it: heatMain writes the next
// temperatures and ice to heatNext, copied in after). What the step adds up goes to the ledger's end (heatAccAt).
@group(0) @binding(18) var<storage, read> thermal: array<f32>;
@group(0) @binding(19) var<storage, read_write> heatNext: array<f32>;

const EAT_R = ${f(K.eatR)};
const DIAG = ${K.diag ? 'true' : 'false'};
const LINK_R = ${f(K.linkR)};
const DIET_MIN = ${f(K.dietMin)};
const HEAT_ON = ${K.heat ? 'true' : 'false'};
const POND = ${K.pond ? 'true' : 'false'};
const TREF = ${f(K.tRef)};
const HEAT_FIX = ${f(HEAT_FIX)};
const FRAMBOID_COL = ${packCol(0.8, 0.7, 0.45)}u;

fn pcg(v: u32) -> u32 {
  let s = v * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn rnd(s: ptr<function, u32>) -> f32 { *s = pcg(*s); return f32(*s >> 8u) / 16777216.0; }
// The dot product of two signatures packed as 4x8 snorm, exactly (whole numbers over 127^2).
fn sdot(a: u32, b: u32) -> f32 { return ${dp4a ? `f32(dot4I8Packed(a, b)) * ${f(1 / 16129)}` : 'dot(unpack4x8snorm(a), unpack4x8snorm(b))'}; }
fn gauss(s: ptr<function, u32>) -> f32 { return (rnd(s) + rnd(s) + rnd(s) - 1.5) * 2.0; }
fn g4(s: ptr<function, u32>) -> vec4f { return vec4f(gauss(s), gauss(s), gauss(s), gauss(s)); }
fn r4(s: ptr<function, u32>) -> vec4f { return vec4f(rnd(s), rnd(s), rnd(s), rnd(s)) * 2.0 - 1.0; }

fn cellOf(p: vec2f) -> u32 {
  let g = vec2i(sim.grid);
  let c = clamp(vec2i(floor(p)), vec2i(0), g - vec2i(1));
  return u32(c.y) * sim.grid.x + u32(c.x);
}

// The hand's reach: p from its center c across the wrap, and a disc of reach r there (the reticle's ring), its
// edge softened over the outer quarter; discSlope its gradient.
fn handD(p: vec2f, c: vec2f) -> vec2f { var d = p - c; d -= sim.world * round(d / sim.world); return d; }
fn disc(d: vec2f, r: f32) -> f32 { return 1.0 - smoothstep(0.94 * r, r, length(d)); }
fn discSlope(d: vec2f, r: f32) -> vec2f {
  let l = length(d);
  let u = clamp((l - 0.94 * r) / (0.06 * r), 0.0, 1.0);
  return -d / max(l, 1e-6) * (6.0 * u * (1.0 - u) / max(0.06 * r, 1e-6));
}
${HAND_SHAPES}// The light l at p under the hand's lamp (added) or shade (taken away).
fn lampLight(p: vec2f, l: f32) -> f32 {
  let lp = sim.hand.lamp;
  if (IDLE_HAND || lp.w == 0.0) { return l; }
  let b = lp.w * disc(handD(p, lp.xy), lp.z);
  return select(l * (1.0 + b), l + b, b > 0.0);
}
// Whether the needle's stroke this step passes within its half-width of the bond from p to p + d: the bonds it goes
// through are cut, and no others. (Cutting every bond with a cell within 0.32 of the stroke, a finger drawn past a
// body cut its edge's bonds on each step the stroke was taken, and they joined again on each step between, a jelly's
// hull drawn along them jumping between two shapes frame by frame.)
fn cutAcross(p: vec2f, d: vec2f) -> bool {
  let w = sim.hand.more.y;
  if (IDLE_HAND || w <= 0.0) { return false; }
  let a = handD(sim.hand.cut.xy, p);
  let ab = handD(sim.hand.cut.zw, sim.hand.cut.xy);
  // (crossing: each segment's ends on either side of the other's line)
  let c0 = a.x * d.y - a.y * d.x;
  let c1 = (a.x + ab.x) * d.y - (a.y + ab.y) * d.x;
  let c2 = -a.x * ab.y + a.y * ab.x;
  let c3 = (d.x - a.x) * ab.y - (d.y - a.y) * ab.x;
  if (c0 * c1 < 0.0 && c2 * c3 < 0.0) { return true; }
  // (else the nearest of the four ends to the other segment)
  let t0 = clamp(dot(-a, ab) / max(dot(ab, ab), 1e-8), 0.0, 1.0);
  let t1 = clamp(dot(d - a, ab) / max(dot(ab, ab), 1e-8), 0.0, 1.0);
  let s0 = clamp(dot(a, d) / max(dot(d, d), 1e-8), 0.0, 1.0);
  let s1 = clamp(dot(a + ab, d) / max(dot(d, d), 1e-8), 0.0, 1.0);
  let m = min(min(length(a + ab * t0), length(a + ab * t1 - d)), min(length(a - d * s0), length(a + ab - d * s1)));
  return m < w;
}

// How far the pipette's draw carries cell id at p toward its tip in h seconds: every cell within its reach while
// it is pressed (suck.w, world units a second), and a cell bonded to one it took (drawn) at PIPE_DRAW for as long
// as the tip stays within PIPE_HOLD of the reach (pulled away faster, the tip lets it go).
const PIPE_DRAW = 6.0;
const PIPE_HOLD = 2.0;
fn suckFlow(id: u32, p: vec2f, h: f32) -> vec2f {
  let sk = sim.hand.suck;
  if (IDLE_HAND || sk.z <= 0.0) { return vec2f(0.0); }
  let d = handD(sk.xy, p);
  let l = length(d);
  var v = 0.0;
  if (sk.w > 0.0 && l < sk.z) { v = sk.w; }
  else if (sim.hand.ids.w > 0u && l < sk.z + PIPE_HOLD && drawn(id)) { v = PIPE_DRAW; }
  return d / max(l, 1e-4) * min(v * h, l);
}
// The water the rod's wake carries at p: each eddy drags the water about it at its velocity, less with distance
// (half at its size away), so a stroke leaves a current along it, a circling one a vortex, fading as they do.
fn wakeFlow(p: vec2f) -> vec2f {
  let R = sim.hand.wake.x;
  if (IDLE_HAND || R <= 0.0) { return vec2f(0.0); }
  var v = vec2f(0.0);
  for (var k = 0u; k < 20u; k++) {
    let e = sim.hand.eddies[k];
    let d = handD(p, e.xy);
    v += e.zw * (R * R / (dot(d, d) + R * R));
  }
  return v;
}
// How far the needle and Touch's rod in the water push a cell or a grain at p aside, out of their way: each moved
// from where it was when the world last stepped to where it is, it sweeps what lies between, so a fast stroke
// carries along what it passes rather than leaping over it. Nothing in a headless run, where both are out.
// Whether the needle's point is within margin of p, or its stroke since the world last stepped passed within margin of
// p: a jelly it pricks tears there, as a piercer's does (K.tearSpread). (Its shaft lies over the water, not through it:
// tearing all it lay over, every step the needle moved tore cells along it anew, holes popping all along the edge; and
// the stroke tears no wider than the point, not as wide as it cuts bonds, so the jelly opens where it was drawn.)
fn needleAt(p: vec2f, margin: f32) -> bool {
  if (IDLE_HAND) { return false; }
  if (sim.hand.more.y > 0.0 && strokeD(p) < margin) { return true; }
  return any(sim.hand.needle.zw != vec2f(0.0)) && length(handD(p, sim.hand.needle.xy)) < margin;
}
// how far p is from the needle's stroke this step (sim.hand.cut)
fn strokeD(p: vec2f) -> f32 {
  let a = handD(p, sim.hand.cut.xy);
  let ab = handD(sim.hand.cut.zw, sim.hand.cut.xy);
  return length(a - ab * clamp(dot(a, ab) / max(dot(ab, ab), 1e-8), 0.0, 1.0));
}
fn handPush(p: vec2f) -> vec2f { if (IDLE_HAND) { return vec2f(0.0); } return needlePush(p) + rodPush(p); }
// The needle: its shaft, tapering to its point, a cell's breadth wider than the steel as the cells see it. What
// lies within it is pushed out the near way; what the shaft crossed since the last step (on one side of it then,
// on the other now) is kept on its own side, at the shaft's edge.
fn needlePush(p: vec2f) -> vec2f {
  let nd = sim.hand.needle;
  let L = length(nd.zw);
  if (L <= 0.0) { return vec2f(0.0); }
  let ax = nd.zw / L;
  let pp = vec2f(-ax.y, ax.x);
  let a = handD(p, nd.xy);
  let s = dot(a, ax);
  if (s > L) { return vec2f(0.0); }
  let lat = dot(a, pp);
  if (sim.hand.more.y > 0.0) {
    let m = handD(nd.xy, sim.hand.cut.xy);
    let was = lat + dot(m, pp);
    if (was * lat < 0.0) {
      let sc = s + dot(m, ax) - was / (was - lat) * dot(m, ax);
      if (sc >= 0.0 && sc <= L && s >= 0.0) { return pp * (sign(was) * (needleW(s) + 0.06) - lat); }
    }
  }
  let q = a - ax * clamp(s, 0.0, L);
  let l = length(q);
  let w = needleW(clamp(s, 0.0, L)) + 0.06;
  if (l >= w) { return vec2f(0.0); }
  let side = select(pp * sign(lat + 1e-9), q / max(l, 1e-9), l > 1e-5);
  return side * (w - l);
}
// The rod, coming down from above: a disc of the reach. What lies in it is pushed out to its rim; what it passed
// over since the last step is pushed aside where it was, out of its path to the side it was on (as the water parts
// round a rod drawn through it), so a quick stroke leaves its cells along both edges of its path, not piled before
// it to be dropped where it turns.
fn rodPush(p: vec2f) -> vec2f {
  let R = sim.hand.more.x;
  if (R <= 0.0) { return vec2f(0.0); }
  let a = handD(p, sim.hand.rod.xy);
  let m = handD(sim.hand.rod.xy, sim.hand.rod.zw);
  let w = R + 0.04;
  let ml = dot(m, m);
  if (ml > 1e-10) {
    let b = a + m;
    let t = dot(b, m) / ml;
    let side = b - m * t;
    let sl = length(side);
    if (t > 0.0 && t < 1.0 && sl < R) {
      // (one right on its line goes either way)
      let u = select(vec2f(-m.y, m.x) * inverseSqrt(ml) * sign(fract(dot(p, vec2f(12.9898, 78.233))) - 0.5 + 1e-6), side / sl, sl > 1e-5);
      return u * (w - sl);
    }
  }
  let l = length(a);
  if (l >= w) { return vec2f(0.0); }
  return select(vec2f(w, 0.0), a / max(l, 1e-9) * (w - l), l > 1e-5);
}

// The open water's currents at p, as if no shore were near: the four waves and raindrops' rings.
fn openFlow(p: vec2f) -> vec2f {
  var v = vec2f(0.0);
  var wph = array<f32, 4>(sim.wph0, sim.wph1, sim.wph2, sim.wph3);
  for (var k = 0u; k < 4u; k++) {
    let w = sim.waves[k];
    let ph = w.x * p.x + w.y * p.y + w.z * sim.time + wph[k];
    v += vec2f(w.y, -w.x) * (cos(ph) * w.w / max(length(w.xy), 1e-4));
  }
  return v * sim.weather.x + select(dropFlow(p), vec2f(0.0), IDLE_RAIN) + wakeFlow(p);
}
${pondFlowWGSL('sim', 'sim.time', K)}fn flowAt(p: vec2f) -> vec2f {
  let open = openFlow(p);
  return flowWith(open, pondWith(p, open));
}
// The currents at a point given the open water's flow there and the pond there (pondWith): a kernel that
// needs both reads each once.
fn flowWith(open: vec2f, pd: vec3f) -> vec2f {
  var v = open;
  // the currents die away toward the water's edge and never cross it; dry ground has none
  if (pondOn()) {
    let gl = length(pd.yz);
    let dist = pd.x / max(gl, 1e-4);
    let n = pd.yz / max(gl, 1e-4);
    let calm = smoothstep(0.0, ${f(K.shoreCalm)}, dist);
    v -= n * (max(dot(v, n), 0.0) * (1.0 - calm));
    v *= select(0.0, mix(0.3, 1.0, calm), dist > 0.0);
  }
  return v;
}
// The pool's floor at p (thermal block 1, a relief quantile per grid cell, bilinear): the water's depth there (the
// level less the floor; below 0 dry) and the floor's slope (uphill, per world unit).
// Ice is the water's own phase (heatMain: thermal block 3, each grid cell's frozen share), however it came to be
// frozen (a frost's night, the cold probe) and however it thaws (the day, the warm stage): its edge is where half
// a cell is frozen. pondWith gives whichever edge, the water's or the ice's, lies nearer, in the same terms: a
// depth (below 0: dry or frozen) and the slope toward it.
fn iceOn() -> bool { return HEAT_ON && bitcast<u32>(thermal[4u * MAX_CELLS]) != 0u; }
fn pondOn() -> bool { return (!IDLE_DRY && POND && sim.pond.x < 1.0) || iceOn(); }
fn blockCell(block: u32, x: i32, y: i32) -> f32 { return thermal[block * MAX_CELLS + wrapCell(x, y)]; }
// A thermal block's field at grid cell i + t: its value read bilinearly, and its slope from central differences
// at the four corners read bilinearly too, so the slope's direction turns smoothly across cell edges (a slope
// constant within each cell sent what it pushes into lines along the grid)
fn smoothField(block: u32, i: vec2i, t: vec2f) -> vec3f {
  var v: array<f32, 16>;
  for (var y = 0; y < 4; y++) { for (var x = 0; x < 4; x++) { v[y * 4 + x] = blockCell(block, i.x - 1 + x, i.y - 1 + y); } }
  let val = mix(mix(v[5], v[6], t.x), mix(v[9], v[10], t.x), t.y);
  let gx = mix(mix(v[6] - v[4], v[7] - v[5], t.x), mix(v[10] - v[8], v[11] - v[9], t.x), t.y) * 0.5;
  let gy = mix(mix(v[9] - v[1], v[10] - v[2], t.x), mix(v[13] - v[5], v[14] - v[6], t.x), t.y) * 0.5;
  return vec3f(val, gx, gy);
}
// The pond at p given the open water's flow there (openFlow)
fn pondWith(p: vec2f, open: vec2f) -> vec3f {
  var e = vec3f(1.0, 0.0, 0.0);
  if (!pondOn()) { return e; }
  let u = p - 0.5;
  let i = vec2i(floor(u));
  let t = u - floor(u);
  if (!IDLE_DRY && sim.pond.x < 1.0) {
    let r = smoothField(1u, i, t);
    e = vec3f(sim.pond.x - r.x, r.yz);
    let gl = length(r.yz);
    if (gl > 1e-5) { e.x += edgeSway(p, r.yz / gl, open) * gl; }
  }
  if (iceOn()) {
    let o = smoothField(3u, i, t);
    let ice = vec3f(0.5 - o.x, o.yz);
    if (shoreDist(ice) < shoreDist(e)) { e = ice; }
  }
  return e;
}
// Whether p lies in the ice past its edge (its cells all but wholly frozen): what is there is frozen solid, carried
// by nothing and moving not at all. Within the edge the ice strands what it reaches, as dry ground does, and the
// film of water there pulls it back out (so an ice front pushes cells ahead of it).
fn inIce(p: vec2f) -> bool {
  if (!iceOn()) { return false; }
  let u = p - 0.5;
  let i = vec2i(floor(u));
  let t = u - floor(u);
  return mix(mix(blockCell(3u, i.x, i.y), blockCell(3u, i.x + 1, i.y), t.x),
             mix(blockCell(3u, i.x, i.y + 1), blockCell(3u, i.x + 1, i.y + 1), t.x), t.y) > 0.97;
}
// How far (world units) p lies from the water's edge, wet side positive, from pondWith's depth and slope.
fn shoreDist(pd: vec3f) -> f32 { return pd.x / max(length(pd.yz), 1e-4); }
// The light at p: the baseline and the tide's bands by the season, under the sky (clouds) and any duckweed's shade.
fn lightAt(p: vec2f) -> f32 {
  return lampLight(p, (sim.ambient + (1.0 - sim.ambient) * tideAt(p, sim.world, sim.time, sim.tide, sim.tidePh) * sim.season) * sim.pond.z * (1.0 - select(duckShade(p, sim.duck, sim.duckB, sim.world), 0.0, IDLE_DUCK)));
}

// Which way the light grows at p, for phototaxis: the slope of the tide's waves, taken before their bands are
// cut off so that it reaches into the dark and across a band's bright middle, and away from any duckweed's shade
// (under a frond the waves' slope fades, and its edge pushes outward). Its length fades with the slope below
// K.photoSoft of the steepest the waves can be, so seekers crowd about a crest rather than collapse onto its line.
fn lightSlope(p: vec2f) -> vec2f {
  let u = p / sim.world * TAU;
  var gs = vec2f(0.0);
  var gm = 0.0;
  for (var k = 0u; k < 4u; k++) {
    let w = sim.tide[k];
    gs += w.w * cos(w.x * u.x + w.y * u.y + w.z * sim.time + sim.tidePh[k]) * w.xy / sim.world;
    gm += w.w * length(w.xy / sim.world);
  }
  var dir = gs / max(length(gs), max(gm * ${f(K.photoSoft)}, 1e-9));
  if (!IDLE_DUCK && sim.duck.w > 0.0) {
    let e = vec2f(0.5, 0.0);
    let sh = duckShade(p, sim.duck, sim.duckB, sim.world);
    let ds = vec2f(duckShade(p + e.xy, sim.duck, sim.duckB, sim.world) - duckShade(p - e.xy, sim.duck, sim.duckB, sim.world),
      duckShade(p + e.yx, sim.duck, sim.duckB, sim.world) - duckShade(p - e.yx, sim.duck, sim.duckB, sim.world));
    dir = dir * (1.0 - sh) - ds * 4.0;
  }
  // (and up the slope of the hand's lamp, or out of its shade)
  let lp = sim.hand.lamp;
  if (!IDLE_HAND && lp.w != 0.0) { dir += discSlope(handD(p, lp.xy), lp.z) * (0.5 * lp.z * lp.w); }
  return dir / max(length(dir), 1.0);
}

fn wrapPos(p: vec2f) -> vec2f { return p - sim.world * floor(p / sim.world); }

fn heatCell(x: i32, y: i32) -> f32 {
  let gw = i32(sim.grid.x);
  let gh = i32(sim.grid.y);
  return thermal[u32(((y % gh) + gh) % gh) * sim.grid.x + u32(((x % gw) + gw) % gw)];
}
// Grid cell (x, y), wrapping.
fn wrapCell(x: i32, y: i32) -> u32 {
  let gw = i32(sim.grid.x);
  let gh = i32(sim.grid.y);
  return u32(((y % gh) + gh) % gh) * sim.grid.x + u32(((x % gw) + gw) % gw);
}
// Grains of reef stone in grid cell (x, y): each grain is shared among the four cells around it, in
// REEF_FIX parts (so up to 1023 grains fit the low 16 bits of stoneGrid).
const REEF_FIX = 64.0;
fn reefCell(x: i32, y: i32) -> f32 {
  return f32(stoneCells[wrapCell(x, y)] & 0xffffu) / REEF_FIX;
}
// The water's temperature at p, bilinear between cell centers, and its gradient (degrees per cell).
fn heatSample(p: vec2f) -> vec3f {
  if (!HEAT_ON) { return vec3f(TREF, 0.0, 0.0); }
  let u = p - 0.5;
  let i = vec2i(floor(u));
  let t = u - floor(u);
  let a = heatCell(i.x, i.y);
  let b = heatCell(i.x + 1, i.y);
  let c = heatCell(i.x, i.y + 1);
  let d = heatCell(i.x + 1, i.y + 1);
  return vec3f(mix(mix(a, b, t.x), mix(c, d, t.x), t.y), mix(b - a, d - c, t.y), mix(c - a, d - b, t.x));
}
fn cellThermal(g: Genome, t: f32) -> Thermal {
  if (!HEAT_ON) { return Thermal(1.0, 0.0, 0.0, false); }
  return thermalState(g, t, ${f(K.specBonus)}, ${f(K.torporAt)}, ${f(K.thermalFlat)}, ${f(K.thermalWarm)});
}
// Warm the water at p by e degrees (before its heat capacity), in eighths of a frame's worth.
fn depositHeat(p: vec2f, e: f32) {
  if (HEAT_ON && e > 0.0) { atomicAdd(&ledger[heatAccAt() + cellOf(p)], u32(e * HEAT_FIX + 0.5)); }
}

// Specialists digest their food better than generalists: value of a food given the share of the diet devoted to it.
fn spec(d: f32) -> f32 { let c = min(max(d, 0.0), 1.0); return pow(c, ${f(K.specPow)}); }
// What an eater keeps of a meal holding raw energy: skill (diet specialization) times eatEff × warmth (fit).
// Food that was alive passes on at most K.assimCap of what it held, the share growing with skill at K.assimilate, so no loop makes energy.
fn take(raw: f32, skill: f32, fit: f32) -> f32 {
  return raw * min(${f(K.assimCap)}, skill * fit * ${f(K.assimilate)});
}

// Ledger guild order: producer, grazer, predator, scavenger (a fifth slot, once omnivores, is unused).
// A producer photosynthesizes past 0.55; anyone else belongs to its strongest diet (genome.js dietGuild).
fn dietGuild(g: Genome) -> u32 {
  if (g.photo > 0.55) { return 0u; }
  let m = max(g.dFlesh, max(g.dHusk, g.dGlint));
  if (g.dFlesh >= m) { return 2u; }
  if (g.dHusk >= m) { return 3u; }
  return 1u;
}

// The guild the per-guild ledgers count a cell in: its diet's, or with K.diag 2 a producer's body form
// (0 packed, 1 tree, 2 lone) and every animal as 3 (observational)
fn ledgerGuild(g: Genome) -> u32 {
  let dg = dietGuild(g);
  if (${K.diag | 0}u != 2u) { return dg; }
  if (dg != 0u) { return 3u; }
  if (g.adhesion <= ${f(K.adhMin)}) { return 2u; }
  return select(0u, 1u, growOf(g).tree);
}
// Takes ledger word a from 0 to v (v >= 1): whether this call did, as a compare-exchange from 0 would say. Without
// a working compare-exchange (cas false: Safari's WebKit generates a helper for it that some versions of Metal reject,
// "field may not be qualified with an address space"), atomicMax(1) takes a free word and leaves a taken one as it
// is, and the taker then adds the rest of v: the same winner, the same word once it is done.
fn claimed(a: u32, v: u32) -> bool {
  ${cas ? 'return atomicCompareExchangeWeak(&ledger[a], 0u, v).exchanged;' : `let old = atomicMax(&ledger[a], 1u);
  if (old == 0u && v > 1u) { atomicAdd(&ledger[a], v - 1u); }
  return old == 0u;`}
}

fn addEnergy(guild: u32, slot: u32, e: f32) {
  if (e > 0.0) { atomicAdd(&ledger[META_ENERGY + 8u * guild + slot], u32(e * 1000.0 + 0.5)); }
}

fn deriveMetab(g: Genome) -> f32 {
  return (0.012 + 0.0032 * g.force + 0.012 * g.radius + 0.00012 * g.lifespan
        + ${f(K.anchorCost)} * (1.0 - g.advect) + 0.004 * g.size + ${f(K.swimCost)} * g.swim * (1.0 - g.photo) + 0.006 * g.align + 0.004 * g.adhesion + ${f(K.calcCost)} * g.calcify
        + ${f(K.phototaxisCost)} * abs(g.tail.z)
        + select(0.0, ${f(K.sheathCost)}, sheathOf(g)) + select(0.0, ${f(K.pierceCost)}, pierceOf(g))
        + ${f(K.beatWill ? 0 : K.beatCost)} * g.beat.x * g.beat.y * select(0.0, 1.0, (g.dev.x >= 0x80000000u || g.tail.x > 0.0) && g.adhesion > ${f(K.adhMin)})) * ${f(K.metab)};
}

// (by slot, not a pointer: a storage pointer can't be a function's argument in Firefox and Safari, which lack WGSL's
// unrestricted_pointer_parameters)
fn finalize(slot: u32) {
  let g = &genomes[slot];
  let s = max((*g).dGlint + (*g).dHusk + (*g).dFlesh, 1e-3);
  (*g).dGlint = (*g).dGlint / s;
  (*g).dHusk = (*g).dHusk / s;
  (*g).dFlesh = (*g).dFlesh / s;
  (*g).metab = deriveMetab(*g);
  (*g).col = pack4x8unorm(vec4f(roleColor(*g, 0u), 1.0));
}

// slot k taken for a new species, if free: its counts in the species ledger start afresh
fn claimSlot(k: u32) -> bool {
  if (!claimed(META_SLOT + k, 1u)) { return false; }
  let o = splBase() + SPL_CAUSE + k * SPL_NC;
  for (var c = 0u; c < SPL_NC; c++) { atomicStore(&ledger[o + c], 0u); }
  return true;
}

fn allocSlot(s: ptr<function, u32>) -> u32 {
  for (var t = 0u; t < 12u; t++) {
    *s = pcg(*s);
    let k = FIRST_LIFE + (*s % (MAXK - FIRST_LIFE));
    if (claimSlot(k)) { return k; }
  }
  return NONE;
}

fn mutSig(v: u32, m: f32, s: ptr<function, u32>) -> u32 {
  return pack4x8snorm(clamp(unpack4x8snorm(v) + g4(s) * m, vec4f(-1.0), vec4f(1.0)));
}

fn sampleRole(g: Genome, r: u32, s: ptr<function, u32>) -> u32 {
  let row = unpack4x8unorm(g.dev[r]).xyz;
  let u = rnd(s) * max(row.x + row.y + row.z, 1e-3);
  if (u < row.x) { return 0u; }
  if (u < row.x + row.y) { return 1u; }
  return 2u;
}

fn mutateInto(slot: u32, parentKind: u32, s: ptr<function, u32>) {
  // (written field by field from the parent's, not copied whole: a genome held at once costs a phone's GPU the
  // registers of the kernel it runs in, lifeMain)
  let pg = &genomes[parentKind];
  let g = &genomes[slot];
  let m = 0.04 + 0.8 * pow(rnd(s), 3.0);
  for (var r = 0u; r < 3u; r++) {
    g.sig[r] = vec4u(mutSig(pg.sig[r].x, m, s), mutSig(pg.sig[r].y, m, s), mutSig(pg.sig[r].z, m, s), mutSig(pg.sig[r].w, m, s));
  }
  // rare structural rewrites: a role reinvented, or one role copied over another
  if (rnd(s) < 0.06) {
    let r = min(u32(rnd(s) * 3.0), 2u);
    g.sig[r] = vec4u(pack4x8snorm(r4(s)), pack4x8snorm(r4(s)), pack4x8snorm(r4(s)), pack4x8snorm(r4(s)));
  } else if (rnd(s) < 0.05) {
    let a = min(u32(rnd(s) * 3.0), 2u);
    let b = (a + 1u + min(u32(rnd(s) * 2.0), 1u)) % 3u;
    g.sig[b] = g.sig[a];
  }
  for (var r = 0u; r < 3u; r++) {
    g.dev[r] = pack4x8unorm(clamp(unpack4x8unorm(pg.dev[r]) + g4(s) * m * 0.35, vec4f(0.0), vec4f(1.0)));
  }
  g.radius = clamp(pg.radius + gauss(s) * m * 0.12, 0.4, 1.0);
  g.beta = clamp(pg.beta + gauss(s) * m * 0.06, 0.12, 0.5);
  g.force = clamp(pg.force * exp(gauss(s) * m * 0.4), 1.0, 16.0);
  g.drag = clamp(pg.drag * exp(gauss(s) * m * 0.4), 0.015, 0.4);
  g.lifespan = clamp(pg.lifespan * exp(gauss(s) * m * 0.4), 20.0, 500.0);
  g.reproE = clamp(pg.reproE * exp(gauss(s) * m * 0.3), 0.6, 4.0);
  g.share = clamp(pg.share + gauss(s) * m * 0.08, 0.2, 0.7);
  g.dGlint = max(pg.dGlint + gauss(s) * m * 0.3, 0.0);
  g.dHusk = max(pg.dHusk + gauss(s) * m * 0.3, 0.0);
  g.dFlesh = max(pg.dFlesh + gauss(s) * m * 0.3, 0.0);
  g.mutRate = clamp(pg.mutRate * exp(gauss(s) * m * 0.5), 0.002, 0.08);
  g.hue = fract(pg.hue + gauss(s) * m * 0.35 + 1.0);
  g.sat = clamp(pg.sat + gauss(s) * m * 0.1, 0.4, 1.0);
  g.lum = clamp(pg.lum + gauss(s) * m * 0.08, 0.45, 0.8);
  g.size = clamp(pg.size * exp(gauss(s) * m * 0.35), 0.45, 2.6);
  g.shape = pg.shape;
  if (rnd(s) < m * 0.6) { g.shape = floor(rnd(s) * 12.0); }
  g.pulse = clamp(pg.pulse + gauss(s) * m * 0.2, 0.0, 1.0);
  g.roleHue = clamp(pg.roleHue + gauss(s) * m * 0.1, -0.35, 0.35);
  g.advect = clamp(pg.advect + gauss(s) * m * 0.15, 0.03, 1.0);
  g.swim = clamp(pg.swim + gauss(s) * m * 0.5, 0.0, 3.0);
  g.align = clamp(pg.align + gauss(s) * m * 0.3, 0.0, 1.0);
  g.photo = clamp(pg.photo + gauss(s) * m * 0.25, 0.0, 1.0);
  g.adhesion = clamp(pg.adhesion + gauss(s) * m * 0.25, 0.0, 1.0);
  g.calcify = clamp(pg.calcify + gauss(s) * m * 0.2, 0.0, 1.0);
  if (rnd(s) < m * 0.1) { g.calcify = select(0.0, mix(0.2, 0.8, rnd(s)), g.calcify < 0.05); }
  if (rnd(s) < m * 0.15) { g.adhesion = select(0.0, mix(0.3, 1.0, rnd(s)), g.adhesion < 0.15); }
  g.topt = clamp(pg.topt + gauss(s) * m * 3.0, 0.0, 45.0);
  g.tol = clamp(pg.tol * exp(gauss(s) * m * 0.3), 2.0, 15.0);
  var thermo = clamp(thermoOf(*pg) + gauss(s) * m * 0.15, 0.0, 1.0);
  if (rnd(s) < m * 0.1) { thermo = select(0.0, mix(0.3, 0.7, rnd(s)), thermo < 0.05); }
  // the growth plan's last three genes share a word with thermo: they drift like the rest of the
  // plan, and now and then one of the six is redrawn
  var gw = clamp(unpack4x8unorm(pg.dev.w) + g4(s) * m * 0.35, vec4f(0.0), vec4f(1.0));
  gw.x = thermo;
  g.dev.w = pack4x8unorm(gw);
  if (rnd(s) < m * 0.2) {
    let k = min(u32(rnd(s) * 6.0), 5u);
    let v = u32(rnd(s) * 255.0 + 0.5);
    if (k < 3u) { g.dev[k] = (g.dev[k] & 0x00ffffffu) | (v << 24u); }
    else { let sh = 8u * (k - 2u); g.dev.w = (g.dev.w & ~(255u << sh)) | (v << sh); }
  }
  // the beat: amplitude (0 still, up to 0.6), frequency (Hz), wavelength (radians of phase per cell)
  g.beat.x = clamp(pg.beat.x + gauss(s) * m * 0.1, 0.0, 0.6);
  if (rnd(s) < m * 0.1) { g.beat.x = select(0.0, mix(0.15, 0.5, rnd(s)), g.beat.x < 0.05); }
  g.beat.y = clamp(pg.beat.y * exp(gauss(s) * m * 0.3), 0.3, 3.0);
  g.beat.z = clamp(pg.beat.z + gauss(s) * m * 0.2, 0.2, 1.6);
  // an animal colony grows from its tips like a plant (beat.w past 0.5), so it can grow long: now and then it flips
  g.beat.w = pg.beat.w;
  if (rnd(s) < m * 0.1) { g.beat.w = 1.0 - g.beat.w; }
  // tails (a packed body's): how readily its edge buds one drifts, and now and then the habit is gained or
  // lost; how long they grow drifts
  g.tail.x = clamp(pg.tail.x + gauss(s) * m * 0.15, 0.0, 1.0);
  if (rnd(s) < m * 0.1) { g.tail.x = select(0.0, mix(0.3, 1.0, rnd(s)), g.tail.x < 0.05); }
  g.tail.y = clamp(pg.tail.y + gauss(s) * m * 0.2, 0.0, 1.0);
  // phototaxis drifts, and now and then the habit is gained (mostly toward the light) or lost
  g.tail.z = clamp(pg.tail.z + gauss(s) * m * 0.15, -1.0, 1.0);
  if (rnd(s) < m * 0.1) { g.tail.z = select(0.0, mix(-0.6, 1.0, rnd(s)), abs(g.tail.z) < 0.05); }
  // the jelly gene (sheathOf, pierceOf) drifts, and now and then the habit is gained or lost
  g.tail.w = clamp(pg.tail.w + gauss(s) * m * 0.1, 0.0, 1.0);
  if (rnd(s) < m * 0.1) { g.tail.w = select(0.0, mix(0.5, 1.0, rnd(s)), g.tail.w < 0.5); }
  g.parent = pg.serial;
  g.serial = atomicAdd(&ledger[1], 1u) + 1u;
  g.born = sim.time;
  g.depth = pg.depth + 1u;
  finalize(slot);
}

// A spark of life founds a species suited to the water it sparked in (t).
fn randomInto(slot: u32, s: ptr<function, u32>, t: f32) {
  var g: Genome;
  for (var r = 0u; r < 3u; r++) {
    g.sig[r] = vec4u(pack4x8snorm(r4(s)), pack4x8snorm(r4(s)), pack4x8snorm(r4(s)), pack4x8snorm(r4(s)));
    g.dev[r] = pack4x8unorm(vec4f(rnd(s), rnd(s), rnd(s), rnd(s)));
  }
  g.dev.w = pack4x8unorm(vec4f(0.0, rnd(s), rnd(s), rnd(s)));
  g.radius = mix(0.5, 0.95, rnd(s));
  g.beta = mix(0.2, 0.4, rnd(s));
  g.force = mix(2.0, 10.0, rnd(s));
  g.drag = mix(0.03, 0.15, rnd(s));
  g.lifespan = mix(50.0, 220.0, rnd(s));
  g.reproE = mix(0.9, 2.2, rnd(s));
  g.share = mix(0.35, 0.55, rnd(s));
  g.dGlint = rnd(s);
  g.dHusk = rnd(s) * 0.6;
  let fl = rnd(s);
  g.dFlesh = fl * fl;
  g.mutRate = mix(0.005, 0.025, rnd(s));
  g.hue = rnd(s);
  g.sat = mix(0.6, 1.0, rnd(s));
  g.lum = mix(0.5, 0.72, rnd(s));
  g.size = mix(0.6, 1.6, rnd(s));
  g.shape = floor(rnd(s) * 12.0);
  let pu = rnd(s);
  g.pulse = pu * pu;
  g.roleHue = (rnd(s) - 0.5) * 0.3;
  g.advect = mix(0.1, 0.9, rnd(s));
  let sw = rnd(s);
  g.swim = sw * sw * 1.6;
  g.align = rnd(s) * 0.8;
  let ph = rnd(s);
  g.photo = select(0.0, ph, ph > 0.5);
  let ad = rnd(s);
  g.adhesion = select(0.0, ad, ad > 0.5);
  let ca = rnd(s);
  g.calcify = select(0.0, ca, ca > 0.7);
  g.topt = clamp(t + gauss(s) * 3.0, 0.0, 45.0);
  g.tol = mix(3.0, 10.0, rnd(s));
  g.beat = vec4f(select(0.0, mix(0.15, 0.5, rnd(s)), rnd(s) < 0.25), mix(0.5, 2.5, rnd(s)), mix(0.3, 1.2, rnd(s)), select(0.0, 1.0, rnd(s) < 0.25));
  g.tail = vec4f(select(0.0, mix(0.3, 1.0, rnd(s)), rnd(s) < 0.2), rnd(s), select(0.0, mix(-0.6, 1.0, rnd(s)), rnd(s) < 0.3), 0.0);
  // a third with the jelly gene (a producer's jelly, an eater's piercing; drawn last)
  let jl = rnd(s);
  g.tail.w = select(0.0, mix(0.5, 1.0, rnd(s)), jl < ${f(0.3 * K.foundJelly)});
  g.parent = 0u;
  g.serial = atomicAdd(&ledger[1], 1u) + 1u;
  g.born = sim.time;
  g.depth = 0u;
  genomes[slot] = g;
  finalize(slot);
}

// A new particle's id. The counter is a u32 and wraps after 2^32 births (days at Max in a big world);
// NONE (the page's "no particle") is skipped.
fn newId() -> u32 {
  var id = atomicAdd(&ledger[0], 1u);
  if (id == NONE) { id = atomicAdd(&ledger[0], 1u); }
  return id;
}
// Smooth noise over the world, 0..1, its lattice about size across and a whole number of cells across each side (so it
// wraps with the world), drawn from the world's seed and salt.
fn rockGrad(c: vec2f, f: vec2f, cells: vec2f, seed: u32, salt: u32) -> f32 {
  let m = vec2u(c - cells * floor(c / cells));
  let h = f32(pcg(seed ^ pcg(m.x * 7919u + m.y * 104729u + salt)) >> 8u) / 16777216.0;
  return dot(vec2f(h, fract(h * 37.17)) * 2.0 - 1.0, f) * 1.3;
}
fn rockNoise(p: vec2f, size: f32, seed: u32, salt: u32) -> f32 {
  let cells = max(vec2f(1.0), round(sim.world / size));
  let q = p / sim.world * cells;
  let c = floor(q);
  let f = q - c;
  let w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  let n = mix(mix(rockGrad(c, f, cells, seed, salt), rockGrad(c + vec2f(1.0, 0.0), f - vec2f(1.0, 0.0), cells, seed, salt), w.x),
    mix(rockGrad(c + vec2f(0.0, 1.0), f - vec2f(0.0, 1.0), cells, seed, salt), rockGrad(c + vec2f(1.0, 1.0), f - vec2f(1.0, 1.0), cells, seed, salt), w.x), w.y);
  return clamp(0.5 + 0.9 * n, 0.0, 1.0);
}
// How well the ground at p takes a reef, -1 to 1 (K.reefGround): lobes of warped noise about reefGround cells
// across, frayed by a finer octave, drawn from the world's own seed (sim.rock.z: sim.seed changes every step).
fn reefGround(p: vec2f) -> f32 {
  let L = ${f(K.reefGround)};
  let seed = u32(sim.rock.z);
  let w = p + (vec2f(rockNoise(p, 0.7 * L, seed, 21u), rockNoise(p, 0.7 * L, seed, 22u)) - 0.5) * 1.2 * L;
  return 2.0 * smoothstep(0.25, 0.75, 0.7 * rockNoise(w, L, seed, 23u) + 0.3 * rockNoise(w, 0.35 * L, seed, 24u)) - 1.0;
}
// Bedrock: the chance a grain of the founding mud at p is bedrock. sim.rock.x outcrops, each about a wandering chain of
// five discs of radius about sim.rock.y, as it was laid down rather than cut out: the chain's outline warped and
// frayed by noise into lobes, inlets and islands, thinning toward its edge with strays beyond it, and denser and
// sparser in patches within.
fn rockChance(p: vec2f) -> f32 {
  let R = sim.rock.y;
  let w = p + (vec2f(rockNoise(p, 1.6 * R, sim.seed, 1u), rockNoise(p, 1.6 * R, sim.seed, 2u)) - 0.5) * 2.2 * R;
  var field = -9.0; // 1 at a disc's middle, 0 at its edge
  for (var b = 0u; b < u32(sim.rock.x); b++) {
    var s = pcg(sim.seed ^ pcg(b * 7919u + 17u));
    var c = vec2f(rnd(&s), rnd(&s)) * sim.world;
    var a = rnd(&s) * TAU;
    let r0 = R * (0.5 + rnd(&s));
    for (var k = 0u; k < 5u; k++) {
      let r = r0 * (0.6 + 0.6 * rnd(&s));
      var d = w - c;
      d -= sim.world * round(d / sim.world);
      field = max(field, 1.0 - length(d) / r);
      a += (rnd(&s) - 0.5) * 1.6;
      c += vec2f(cos(a), sin(a)) * r * 1.3;
    }
  }
  return smoothstep(-0.4, 0.15, field + 0.65 * (rockNoise(p, 0.6 * R, sim.seed, 3u) - 0.5)) * (0.55 + 0.45 * smoothstep(0.3, 0.7, rockNoise(p, 0.45 * R, sim.seed, 4u)));
}

// ---------------------------------------------------------------- seeding
@compute @workgroup_size(256)
fn seedMain(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= sim.count) { return; }
  var s = pcg(i ^ pcg(sim.seed));
  var pos = vec2f(rnd(&s), rnd(&s)) * sim.world;
  let u = rnd(&s);
  var kind = SILT;
  var e = 0.0;
  var col = 0u;
  var age = 0.0;
  var info = 0u;
  if (u < sim.pSilt) {
  } else if (u < sim.pSilt + sim.pHusk) {
    kind = HUSK; e = 0.2 + 0.3 * rnd(&s); col = pack4x8unorm(vec4f(0.5, 0.35, 0.25, 1.0));
  } else {
    // one of the founding colonies, and one of its community of founders
    let c = min(u32(rnd(&s) * ${f(K.foundColonies)}), ${Math.max(1, Math.round(K.foundColonies)) - 1}u);
    let m = min(u32(rnd(&s) * ${f(K.foundMixed)}), ${Math.max(1, Math.round(K.foundMixed)) - 1}u);
    kind = FIRST_LIFE + pcg(sim.seed ^ pcg(c * 7919u + m * 104729u + 3u)) % sim.seedKinds;
    let h = pcg(sim.seed ^ pcg(c * 977u + 5u));
    pos = wrapPos(vec2f(f32(h & 0xffffu), f32(h >> 16u)) / 65536.0 * sim.world + vec2f(gauss(&s), gauss(&s)) * ${f(K.foundPatch)});
    let g = genomes[kind];
    e = 0.4 + 0.6 * rnd(&s);
    let r = sampleRole(g, sampleRole(g, 0u, &s), &s);
    col = pack4x8unorm(vec4f(roleColor(g, r), 1.0));
    age = rnd(&s) * g.lifespan * 0.6;
    info = r << 4u;
    // flesh-eaters arrive after their prey, as in a recovery: they start as cysts that cannot wake before
    // a time drawn over the first foundHuntSleep seconds (a negative age), with the energy to last it
    if (dietGuild(g) == 2u) {
      let wait = rnd(&s) * ${f(K.foundHuntSleep)};
      info |= CYST; age = -wait; e += ${f(K.cystLeak)} * wait;
    }
  }
  if (kind == SILT && sim.rock.x > 0.0 && rnd(&s) < rockChance(pos)) {
    kind = STONE; e = ${f(K.rockLife)} * (0.5 + rnd(&s)); col = pack4x8unorm(vec4f(0.46, 0.42, 0.38, 1.0));
  } else if (kind == SILT && HEAT_ON && rnd(&s) < ${f(K.framboids)}
             && f32(pcg(sim.seed ^ pcg(u32(pos.x / 5.0) * 7919u + u32(pos.y / 5.0) * 104729u)) >> 8u) / 16777216.0 < 0.25) {
    // framboids lie in patches of the mud, part burnt already, so they do not all burn out together
    kind = FRAMBOID; e = ${f(K.framboidLife)} * (0.2 + rnd(&s)); col = FRAMBOID_COL;
    atomicAdd(&ledger[META_ENERGY + 58u], 1u);
  }
  parts[i] = Particle(pos, vec2f(0.0), kind, e, age, i, col, info);
  intent[i] = vec4u(0u, 0u, NONE, NONE);
}

// ------------------------------------------------- resolve claims + count
// an event resolveCount sees in view, to cell p, done by the claimant at index a (NONE: unnamed)
fn noteBy(ev: u32, p: Particle, a: u32) {
  if (!watched(p.pos)) { return; }
  if (a < sim.count) { let q = parts[a]; note(ev, p.kind, p.id, p.pos, q.kind, q.id, q.pos); }
  else { noteSelf(ev, p.kind, p.id, p.pos); }
}
var<workgroup> hist: array<atomic<u32>, MAXK>;
var<workgroup> roleHist: array<atomic<u32>, 3>;
// the matter kinds' counts, each spread over 32 copies by thread: nearly every particle is matter (silt most), and
// a workgroup's threads adding to one word queued for it (a Pixel 11 Pro's resolveCount 1.8 → 1.3 ms in a grown 16k world)
const MATTER_COPIES = 32u;
var<workgroup> matterHist: array<atomic<u32>, FIRST_LIFE * MATTER_COPIES>;

// Whether cell i (p) is a jelly body's, its wall whole or torn (sortMain's JELLY_WALL, or a tear's cell): the needle
// tears it rather than killing it
fn jellyBody(p: Particle, i: u32) -> bool {
  if (${f(K.sheath)} <= 0.0) { return false; }
  let g = &genomes[p.kind];
  let adh = (*g).adhesion;
  if ((*g).tail.w < 0.5 || (*g).photo <= 0.55 || (*g).dev.x >= 0x80000000u || adh <= ${f(K.adhMin)} || (adh - ${f(K.tightFrom)}) / ${f(K.tightSpan)} > 0.9) { return false; }
  return (p.info & JELLY_TORN) != 0u || intent[i].z != NONE || intent[i].w != NONE;
}
@compute @workgroup_size(256)
fn resolveCount(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_index) l: u32) {
  for (var k = l; k < MAXK; k += 256u) { atomicStore(&hist[k], 0u); }
  if (l < FIRST_LIFE * MATTER_COPIES) { atomicStore(&matterHist[l], 0u); }
  if (l < 3u) { atomicStore(&roleHist[l], 0u); }
  workgroupBarrier();
  let i = gid.x;
  if (i < sim.count) {
    var p = parts[i];
    // Matter has no bonds, even if this index held a living cell before the last sort.
    if (p.kind < FIRST_LIFE) { intent[i].z = NONE; intent[i].w = NONE; }
    // the needle: the cell its point touches bursts as a hunter's kill does, its carcass left for the scavengers (but a
    // jelly body's cell it tears, needleAt, its contents spilling out alive: jellyBody)
    else if ((p.id == sim.hand.ids.x || (any(sim.hand.needle.zw != vec2f(0.0)) && length(handD(p.pos, sim.hand.needle.xy)) < ${f(NEEDLE.kill)})) && !jellyBody(p, i)) {
      atomicAdd(&ledger[META_DEATH + 4u * ledgerGuild(genomes[p.kind]) + 3u], 1u);
      splCause(p.kind, 3u);
      noteSelf(EV_NEEDLE, p.kind, p.id, p.pos);
      p.energy = ${bodyOf(K, 'genomes[p.kind]')} * ${f(K.carcassKeep)}; p.kind = HUSK; p.age = 0.0; p.vel *= 0.2;
      p.info = (p.info & 0xffff7ff0u) | 3u;
      atomicAdd(&ledger[META_ENERGY + 61u], 1u);
      parts[i] = p;
    }
    // the pipette's tip: a cell it draws taken in (copied out for the page, its partners by ID); the grain it was
    // built of goes back to the world's silt somewhere at random (as setting down takes silt from anywhere), so the
    // pipette moves cells and the silt about the world stays as it was
    else if (sim.hand.suck.z > 0.0 && length(handD(p.pos, sim.hand.suck.xy)) < 0.3 && (sim.hand.suck.w > 0.0 || drawn(p.id))) {
      let b = handAt();
      let k = atomicAdd(&ledger[b + H_TAKEN], 1u);
      if (k < PIPE_TAKE) {
        let o = b + H_TAKEN + 1u + k * PIPE_TAKE_W;
        let w = array<u32, 6>(p.kind, bitcast<u32>(p.energy), bitcast<u32>(p.age), p.id, p.col, p.info);
        for (var q = 0u; q < 6u; q++) { atomicStore(&ledger[o + q], w[q]); }
        for (var q = 0u; q < 2u; q++) { let j = intent[i][q + 2u]; atomicStore(&ledger[o + 6u + q], select(NONE, parts[min(j, sim.count - 1u)].id, j < sim.count)); }
        var s = pcg(p.id ^ sim.seed);
        p.pos = vec2f(rnd(&s), rnd(&s)) * sim.world;
        p.kind = SILT; p.energy = 0.0; p.vel = vec2f(0.0); p.age = 0.0; p.info = p.info & 0xffffffc0u;
        intent[i].z = NONE; intent[i].w = NONE;
        parts[i] = p;
      }
    }
    let c = atomicLoad(&ledger[META_CLAIM + i]);
    if (c != 0u) {
      atomicStore(&ledger[META_CLAIM + i], 0u);
      var action = 0u;
      var act = 0u;
      var ck = 0u;
      var bites = 1.0;
      // the claimant's index (NONE: a coarse step's grazing, which counts its bites but names no grazer)
      var by = c - 1u;
      if ((c & MEAL_CLAIM) != 0u) {
        // a coarse step's meal: the target's kind follows from its class; bites at most one a tick
        let cls = (c >> 29u) & 3u;
        by = select((c & 0x1fffffffu) - 1u, NONE, cls == 3u);
        act = select(1u, 3u, cls == 3u);
        ck = select(HUSK, select(NONE, p.kind, p.kind >= FIRST_LIFE), cls == 0u || cls == 3u);
        if (cls == 3u) { bites = f32(min(c & 0xffffu, sim.ticks)); }
      } else {
        // Only x/y are read here; other invocations may reset their own bond slots.
        action = intent[c - 1u].x;
        act = action & 3u;
        ck = (action >> 2u) & 1023u;
      }
      if (act == 1u && p.kind == ck) {
        if (p.kind >= FIRST_LIFE) {
          // a kill leaves a carcass for the scavengers (its body from the prey's genome, read before its kind becomes HUSK)
          atomicAdd(&ledger[META_DEATH + 4u * ledgerGuild(genomes[p.kind]) + 3u], 1u);
          splCause(p.kind, 3u);
          noteBy(EV_KILL, p, by);
          p.energy = ${bodyOf(K, 'genomes[p.kind]')} * ${f(K.carcassKeep)}; p.kind = HUSK; p.age = 0.0; p.vel *= 0.2;
          p.info = (p.info & 0xffff7ff0u) | 3u;
          atomicAdd(&ledger[META_ENERGY + 61u], 1u);
        } else {
          // eaten matter returns to the water as silt (the nutrient): litter by grazers, carcasses by scavengers
          if (p.kind == HUSK) {
            atomicAdd(&ledger[META_ENERGY + select(63u, 62u, (p.info & LITTER) != 0u)], 1u);
            noteBy(EV_SCAVENGE | select(0u, NOTE_LITTER, (p.info & LITTER) != 0u), p, by);
          }
          p.kind = SILT; p.energy = 0.0; p.vel = vec2f(0.0); p.age = 0.0;
          p.info = (p.info & 0xffffffc0u) | 3u;
        }
      } else if (act == 3u && p.kind == ck) {
        if (p.kind >= FIRST_LIFE) {
          p.energy -= ${f(K.bite)} * bites;
          noteBy(select(EV_BITE, EV_GRAZED, p.energy <= 0.0), p, by);
          if (p.energy <= 0.0) {
            atomicAdd(&ledger[META_DEATH + 4u * ledgerGuild(genomes[p.kind]) + 3u], 1u);
            splCause(p.kind, 3u);
            p.energy = ${bodyOf(K, 'genomes[p.kind]')}; p.kind = HUSK; p.age = 0.0;
            p.info = (p.info & 0xffff7ff0u) | 3u | LITTER;
            atomicAdd(&ledger[META_ENERGY + 60u], 1u);
          }
        }
      } else if (act == 2u && ck == HUSK && p.kind == SILT) {
        // dung: the grain beside an eater becomes a husk of what its gut held
        p.kind = HUSK; p.energy = bitcast<f32>(intent[c - 1u].y); p.age = 0.0; p.vel *= 0.2;
        p.info = (p.info & 0xffff7fc0u) | 11u | LITTER;
        p.col = pack4x8unorm(vec4f(0.36, 0.30, 0.14, 1.0));
      } else if (act == 2u && ck >= FIRST_LIFE && p.kind == SILT) {
        let cr = (action >> 12u) & 3u;
        let gen = (action >> 14u) & 4095u;
        let bud = (action >> 26u) & 15u;
        p.kind = ck;
        p.energy = bitcast<f32>(intent[c - 1u].y);
        p.age = 0.0;
        p.vel = vec2f(0.0);
        // budding: the daughter is built from the grain but grows out of its mother, beside her on the
        // grain's side (not wherever the grain lay, often inside another cell), and moves with her
        {
          let mother = parts[c - 1u];
          var toward = p.pos - mother.pos;
          toward -= sim.world * round(toward / sim.world);
          var dir = select(vec2f(1.0, 0.0), normalize(toward), dot(toward, toward) > 1e-10);
          // a tree's daughter grows at her turn from her mother's heading (from the grandmother; a root
          // buds toward the grain)
          let gr = growOf(genomes[ck]);
          let gm = intent[c - 1u].z;
          // (a tail grows straight on, its base straight out from the partner its body's cell holds first)
          if ((gr.tree || (bud >> 2u) == 2u) && genomes[ck].adhesion > ${f(K.adhMin)} && ck == mother.kind && gm < sim.count && parts[gm].kind == ck) {
            var hd = mother.pos - parts[gm].pos;
            hd -= sim.world * round(hd / sim.world);
            if (dot(hd, hd) > 1e-10) { dir = rot2(normalize(hd), select(0.0, turnAngle(gr, bud & 3u, gen), gr.tree)); }
          }
          let gap = 0.085 * genomes[ck].size * (2.0 - 0.12 * f32(roleOf(mother.info) + cr)) * 0.95;
          p.pos = wrapPos(mother.pos + dir * gap);
          p.vel = mother.vel;
        }
        p.id = newId();
        p.col = pack4x8unorm(vec4f(roleColor(genomes[ck], cr), 1.0));
        // (her will to beat her mother's: beatWill)
        p.info = ((gen & 255u) << 16u) | (parts[c - 1u].info & WILL_BITS) | (bud << 28u) | (cr << 4u) | 9u;
        noteBy(EV_BIRTH, p, c - 1u);
        intent[i].z = select(NONE, c - 1u, genomes[ck].adhesion > ${f(K.adhMin)});
        intent[i].w = NONE;
        atomicAdd(&ledger[2], 1u);
        atomicAdd(&ledger[META_DEATH + 4u * ledgerGuild(genomes[ck])], 1u);
        splCause(ck, 0u);
      }
      parts[i] = p;
    }
    let cell = cellOf(p.pos);
    // the living and the matter are ranked apart: the living sort first in their grid cell
    let alive = p.kind >= FIRST_LIFE;
    let r = atomicAdd(&countsA[select(cell, MAX_CELLS + cell, alive)], 1u);
    aux[i] = vec2u(cell, select(r, r | LIVE_BIT, alive));
    if (p.kind == STONE) {
      if ((p.info & 15u) != 0u) {
        // a grain of reef counts in the four cells around it, by distance (REEF_FIX parts in all), so
        // a reef counts the same wherever it sits across the grid
        let u = p.pos - 0.5;
        let i0 = vec2i(floor(u));
        let t = u - floor(u);
        let w00 = u32(round(REEF_FIX * (1.0 - t.x) * (1.0 - t.y)));
        let w10 = u32(round(REEF_FIX * t.x * (1.0 - t.y)));
        let w01 = u32(round(REEF_FIX * (1.0 - t.x) * t.y));
        atomicAdd(&stoneGrid[wrapCell(i0.x, i0.y)], w00);
        atomicAdd(&stoneGrid[wrapCell(i0.x + 1, i0.y)], w10);
        atomicAdd(&stoneGrid[wrapCell(i0.x, i0.y + 1)], w01);
        atomicAdd(&stoneGrid[wrapCell(i0.x + 1, i0.y + 1)], u32(REEF_FIX) - w00 - w10 - w01);
      } else {
        atomicAdd(&stoneGrid[cell], 0x10000u);
      }
    }
    // husks per grid cell: where they pile up and rot, framboids form (matterMain)
    if (p.kind == HUSK && HEAT_ON) { atomicAdd(&ledger[heatAccAt() + MAX_CELLS + cell], 1u); }
    if (p.kind == HUSK && (p.info & LITTER) != 0u) { atomicAdd(&ledger[META_DEATH + 60u], 1u); }
    if (p.kind >= FIRST_LIFE) { atomicAdd(&hist[p.kind % MAXK], 1u); atomicAdd(&roleHist[roleOf(p.info)], 1u); }
    else { atomicAdd(&matterHist[p.kind * MATTER_COPIES + l % MATTER_COPIES], 1u); }
  }
  workgroupBarrier();
  for (var k = l; k < MAXK; k += 256u) {
    var v = atomicLoad(&hist[k]);
    if (k < FIRST_LIFE) { for (var c = 0u; c < MATTER_COPIES; c++) { v += atomicLoad(&matterHist[k * MATTER_COPIES + c]); } }
    if (v > 0u) { atomicAdd(&ledger[META_POP + k], v); }
  }
  if (l < 3u) {
    let v = atomicLoad(&roleHist[l]);
    if (v > 0u) { atomicAdd(&ledger[12u + l], v); }
  }
}

// --------------------------------------------------------------- prefix scan
var<workgroup> sh: array<u32, 256>;

@compute @workgroup_size(256)
fn scanBlocks(@builtin(local_invocation_index) l: u32, @builtin(workgroup_id) wg: vec3u) {
  let g = wg.x * 256u + l;
  let v = countsP[g] + countsP[MAX_CELLS + g];
  cellStart[LIVE_AT + g] = countsP[MAX_CELLS + g];
  sh[l] = v;
  workgroupBarrier();
  for (var o = 1u; o < 256u; o = o << 1u) {
    var t = 0u;
    if (l >= o) { t = sh[l - o]; }
    workgroupBarrier();
    sh[l] = sh[l] + t;
    workgroupBarrier();
  }
  cellStart[g] = sh[l] - v;
  if (l == 255u) { blockSums[wg.x] = sh[l]; }
}

@compute @workgroup_size(256)
fn scanSums(@builtin(local_invocation_index) l: u32) {
  // MAX_CELLS / 256 block sums, SUMS_PER of them a thread
  let b = l * SUMS_PER;
  var s = 0u;
  for (var k = 0u; k < SUMS_PER; k++) { s += blockSums[b + k]; }
  sh[l] = s;
  workgroupBarrier();
  for (var o = 1u; o < 256u; o = o << 1u) {
    var t = 0u;
    if (l >= o) { t = sh[l - o]; }
    workgroupBarrier();
    sh[l] = sh[l] + t;
    workgroupBarrier();
  }
  var ex = sh[l] - s;
  for (var k = 0u; k < SUMS_PER; k++) { let a = blockSums[b + k]; blockSums[b + k] = ex; ex += a; }
  if (l == 255u) { cellStart[MAX_CELLS] = sh[255]; }
}

@compute @workgroup_size(256)
fn scanAdd(@builtin(global_invocation_id) gid: vec3u, @builtin(workgroup_id) wg: vec3u) {
  cellStart[gid.x] = cellStart[gid.x] + blockSums[wg.x];
}

// ------------------------------------------------------------------ scatter
${SORTED_AT}var<workgroup> wgCount: atomic<u32>;
var<workgroup> wgBase: u32;

@compute @workgroup_size(256)
fn scatterMain(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_index) l: u32) {
  if (l == 0u) { atomicStore(&wgCount, 0u); }
  workgroupBarrier();
  let i = gid.x;
  var dst = NONE;
  var slot = NONE;
  if (i < sim.count) {
    let a = aux[i];
    dst = sortedAt(a);
    let p = parts[i];
    sortedFull[dst] = p;
    // Bonds use last frame's sorted indices; move each endpoint through the same sort.
    var partners = vec2u(NONE);
    if (p.kind >= FIRST_LIFE) {
      for (var k = 0u; k < 2u; k++) {
        let j = intent[i][k + 2u];
        if (j < sim.count && j != i) {
          partners[k] = sortedAt(aux[j]);
        }
      }
    }
    bondsNow[dst * BW] = partners.x;
    bondsNow[dst * BW + 1u] = partners.y;
    bondsNow[dst * BW + 2u] = 0u;
    let role = roleOf(p.info);
    let sig = genomes[p.kind].sig[role].xy;
    let plant = select(0u, 1u << 12u, (p.kind >= FIRST_LIFE && genomes[p.kind].photo > 0.4));
    // pad: with K.bodyPush, the cell's drawn radius (0.085 world units per unit of size, smaller in its later roles)
    let hunter = select(0u, 1u << 14u, p.kind >= FIRST_LIFE && genomes[p.kind].dFlesh > 0.5 && genomes[p.kind].photo <= 0.4);
    let tailBit = select(0u, 1u << 15u, p.kind >= FIRST_LIFE && tailCell(genomes[p.kind], p.info));
    let cyst = p.kind >= FIRST_LIFE && (p.info & 15u) == CYST;
    // a cell of a jelly body, a wall to strangers (bit 16: a sheathed producer's, of a loose body that is no tree,
    // bonded, not a tail's), and a hungry eater able to pierce one (bit 17) (docs/ecosystem.md, Jelly)
    var jelly = 0u;
    // (the genome's fields read one by one, as sheathOf and pierceOf have them: held whole it costs a phone registers)
    if (${f(K.sheath)} > 0.0 && p.kind >= FIRST_LIFE && !cyst && genomes[p.kind].tail.w >= 0.5) {
      let g = &genomes[p.kind];
      let photo = g.photo;
      let adh = g.adhesion;
      let bonded = partners.x != NONE || partners.y != NONE;
      // (bonded, a wall; torn, bonded or not: its body comes apart in the burst, its cells spilling on alone)
      if (photo > 0.55 && (bonded || (p.info & JELLY_TORN) != 0u) && adh > ${f(K.adhMin)} && g.dev.x < 0x80000000u && tailBit == 0u
          && (adh - ${f(K.tightFrom)}) / ${f(K.tightSpan)} <= 0.9) {
        // (a torn cell no wall: a fresh tear marked, to spread)
        jelly = select(select(0u, JELLY_RENT | select(0u, JELLY_HOLE, (p.info & JELLY_PIERCED) != 0u), genOf(p.info) < TEAR_SPILL), JELLY_WALL, (p.info & JELLY_TORN) == 0u);
      }
      // (hungry as senseMain has it, short of sated × the energy it divides at: so it seeks food it can reach)
      if (photo <= 0.4 && p.energy < (g.reproE + ${bodyOf(K, 'g')} + max(0.0, ${f(K.provision)} * g.metab / g.share - g.reproE)) * ${f(K.sated)}) { jelly = JELLY_PIERCE; }
    }
    // (and in pad's two lowest bits, the radius barely changed, which contactMain reads already: JELLY_PAD)
    sortedLite[dst] = Lite(p.pos, p.kind | (role << 10u) | plant | hunter | tailBit | jelly | select(0u, 1u << 13u, cyst), p.col, pack2x16float(p.vel), sig.x, sig.y,
      (bitcast<u32>(0.085 * genomes[p.kind].size * (1.0 - 0.12 * f32(role))) & ~JELLY_PAD) | select((jelly >> 16u) & JELLY_PAD, JELLY_PAD, (jelly & JELLY_RENT) != 0u));
    if (p.kind >= FIRST_LIFE) { slot = atomicAdd(&wgCount, 1u); }
  }
  workgroupBarrier();
  if (l == 0u) { wgBase = atomicAdd(&frameCtr[0], atomicLoad(&wgCount)); }
  let base = workgroupUniformLoad(&wgBase);
  if (slot != NONE) { livingList[base + slot] = dst; }
}

// ------------------------------------------------------------------- species ranges (observational)
// Where each species lives, for the chronicler: every stride-th particle from a rotating start adds the
// cosine and sine of its x and y around the torus (a circular mean: where its cells gather, and how
// tightly) to its slot. At most SPL_RANGE_SAMPLES particles; run only before a census that reads it.
@compute @workgroup_size(256)
fn rangeMain(@builtin(global_invocation_id) gid: vec3u) {
  let stride = max(1u, (sim.count + ${SPL_RANGE_SAMPLES - 1}u) / ${SPL_RANGE_SAMPLES}u);
  let i = gid.x * stride + sim.frame % stride;
  if (i >= sim.count) { return; }
  let p = parts[i];
  if (p.kind < FIRST_LIFE) { return; }
  let a = p.pos / sim.world * TAU;
  let o = splBase() + SPL_RANGE + p.kind * 5u;
  atomicAdd(&ledger[o], u32((cos(a.x) + 1.0) * 127.0 + 0.5));
  atomicAdd(&ledger[o + 1u], u32((sin(a.x) + 1.0) * 127.0 + 0.5));
  atomicAdd(&ledger[o + 2u], u32((cos(a.y) + 1.0) * 127.0 + 0.5));
  atomicAdd(&ledger[o + 3u], u32((sin(a.y) + 1.0) * 127.0 + 0.5));
  atomicAdd(&ledger[o + 4u], 1u);
}

// ------------------------------------------------------------------- census
@compute @workgroup_size(256)
fn censusMain(@builtin(global_invocation_id) gid: vec3u) {
  let s = gid.x;
  let n = atomicLoad(&frameCtr[0]);
  if (s >= FIRST_LIFE && s < MAXK) {
    if (atomicLoad(&ledger[META_SLOT + s]) == 1u && atomicLoad(&ledger[META_POP + s]) == 0u) {
      atomicStore(&ledger[META_SLOT + s], 0u);
      atomicAdd(&ledger[8], 1u);
    }
  }
  let padded = (n + LIFE_WG - 1u) / LIFE_WG * LIFE_WG;
  if (s < LIFE_WG && n + s < padded) { livingList[n + s] = NONE; }
  if (s == 0u) {
    atomicStore(&frameCtr[1], (n + LIFE_WG - 1u) / LIFE_WG);
    atomicStore(&frameCtr[2], 1u);
    atomicStore(&frameCtr[3], 1u);
    atomicStore(&frameCtr[4], 4u);
    atomicStore(&frameCtr[5], n);
    atomicStore(&frameCtr[6], 0u);
    atomicStore(&frameCtr[7], 0u);
    atomicStore(&frameCtr[8], 4u);
    atomicStore(&frameCtr[10], 0u);
    atomicStore(&frameCtr[11], 0u);
  }
}

// ------------------------------------------------------------------- matter
var<workgroup> stoneN: atomic<u32>;
var<workgroup> stoneBase: u32;

@compute @workgroup_size(256)
fn matterMain(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_index) l: u32) {
  let i = gid.x;
  // list this step's stone for rendering, one global atomic per workgroup
  if (l == 0u) { atomicStore(&stoneN, 0u); }
  workgroupBarrier();
  var slot = NONE;
  if (i < sim.count && (sortedFull[i].kind == STONE || sortedFull[i].kind == FRAMBOID)) { slot = atomicAdd(&stoneN, 1u); }
  workgroupBarrier();
  if (l == 0u) { stoneBase = atomicAdd(&frameCtr[9], atomicLoad(&stoneN)); }
  let base = workgroupUniformLoad(&stoneBase);
  if (slot != NONE) { stoneList[base + slot] = i; }
  if (i >= sim.count) { return; }
  var p = sortedFull[i];
  if (p.kind >= FIRST_LIFE) { return; }
  if (p.kind == STONE || p.kind == FRAMBOID) {
    // stone stays put and wears away; its energy is the time it has left. Reef stone (bedrock has cause 0)
    // wears by its surroundings: loose grains fast and grains packed into a reef slowly, so rubble clears
    // and reefs stay solid, and grains beyond what the ground holds wear fast, so reefs take the shape of the
    // ground that takes them (reefGround).
    var wear = 1.0;
    let framboid = p.kind == FRAMBOID;
    if (framboid) {
      // a framboid oxidizes: it warms its water while it lasts (every eighth frame, eight frames' worth)
      if (((sim.frame + p.id) & 7u) == 0u) { depositHeat(p.pos, ${f(K.framboidHeat)} * sim.dt * 8.0); }
      // and oxidizes faster the warmer its water, so a crowded, hot cluster burns itself out
      wear = pow(2.0, (heatSample(p.pos).x - TREF) / 10.0);
    } else if ((p.info & 15u) != 0u) {
      // the grid read smoothly around the grain itself (bilinear between cell centers), not by the grid cell it
      // sits in: counted cell by cell, a reef lasted only when it fit inside one cell
      let u = p.pos - 0.5;
      let i0 = vec2i(floor(u));
      let t = u - floor(u);
      let here = mix(mix(reefCell(i0.x, i0.y), reefCell(i0.x + 1, i0.y), t.x),
        mix(reefCell(i0.x, i0.y + 1), reefCell(i0.x + 1, i0.y + 1), t.x), t.y);
      wear = mix(${f(K.wearLoose)}, ${f(K.wearPacked)}, smoothstep(2.0, ${f(K.packedAt)}, here));
      // what the ground here holds (reefGround): grains beyond it wear fast, dense where the ground is best and thinning
      // to rubble. Every eighth frame, eight frames' worth, by runs of 64 particles so whole warps skip it together
      if (((sim.frame + (i >> 6u)) & 7u) == 0u) {
        let holds = ${f(K.reefDense)} * mix(${f(K.reefFloor)}, 1.0, smoothstep(${f(K.reefGood)}, 1.0, reefGround(p.pos)));
        wear += 8.0 * ${f(K.reefOver)} * max(0.0, here - holds);
      }
    }
    p.energy -= sim.dt * wear;
    p.age += sim.dt;
    p.vel = vec2f(0.0);
    if (p.energy <= 0.0) {
      // worn away (7), or a spent framboid crumbling (13); a grain of reef keeps that in the role's bit (CRUMB_REEF), which
      // silt has no use for, so its crumbs are drawn in its colors (spriteOf)
      let reefGrain = !framboid && (p.info & 15u) != 0u;
      p.kind = SILT; p.energy = 0.0; p.age = 0.0;
      p.info = (p.info & 0xffffffc0u) | select(7u, 13u, framboid) | select(0u, 16u, reefGrain);
    }
    parts[i] = p;
    return;
  }
  var s = pcg((p.id * 1664525u) ^ pcg(sim.frame * 2654435761u + sim.seed));
  // the water's warmth here: warm water wears husks faster and shakes grains harder
  // (read smoothly between grid cells: grains shaken harder cell by cell drifted into grid lines)
  let heatHere = heatSample(p.pos);
  let T = heatHere.x;
  let warm = (T - TREF) / 10.0;
  let hot = T - sim.tbg;
  // Brownian drift as a smooth random velocity that persists ~0.5 s (Ornstein-Uhlenbeck), scaled so
  // grains spread as far as independent per-frame kicks would, without visibly shaking up close
  let keep = exp(-sim.dt / 0.5);
  let kick = vec2f(rnd(&s) - 0.5, rnd(&s) - 0.5) * (${f(K.jitter)} * sqrt((1.0 - keep * keep) * sim.dt / (2.0 * 0.5))
    * select(1.0, sqrt(max(T, 0.0) + 10.0) / ${f(Math.sqrt(K.tRef + 10))}, HEAT_ON));
  // a fresh husk still carries its cell's velocity; cap it to the jitter's own scale so it doesn't coast
  let open = openFlow(p.pos);
  let pd = pondWith(p.pos, open);
  let flow = flowWith(open, pd);
  let w = p.vel - flow;
  let jit = w * (keep * min(1.0, 0.05 / max(length(w), 1e-6))) + kick;
  var vel = flow + jit;
  // on dry ground grains and husks lie where the water left them; near a receding edge the water flowing out to
  // replace what evaporates there carries them to it, and strands them in a line (a coffee ring)
  let dryHere = pd.x < 0.0;
  if (pondOn()) {
    let sd = shoreDist(pd);
    // (the receding water only: an ice front freezes grains where it finds them; carried to it along the slope of
    // its growth order, they gathered in strings down that field's valleys)
    let pull = sim.pond.w;
    if (dryHere) { vel = vec2f(0.0); }
    else if (pull > 0.0 && sd < ${f(K.filmR)}) { vel += pd.yz / max(length(pd.yz), 1e-4) * (${f(K.ringPull)} * pull * (1.0 - sd / ${f(K.filmR)})); }
  }${K.heat && K.marangoni > 0 ? `
  // surface flow: warm water's surface pulls toward cooler water, carrying matter with it
  vel -= heatHere.yz * ${f(K.marangoni)};` : ''}
  // (the needle and the rod push grains out of their way as they do cells; in the ice nothing moves)
  let frozen = inIce(p.pos);
  if (frozen) { vel = vec2f(0.0); }
  let moved = p.pos + vel * sim.dt;
  let pos = select(wrapPos(moved + handPush(moved)), p.pos, frozen);
  p.age += sim.dt;
  if (p.kind == SILT) {
    // life sparks from silt (about one spark per 30 s in the world, sim.abio per grain), in the light, and
    // more in hot water (around framboids); a spark founds a species suited to the water here, so a world
    // whose life died begins again. (The draw first, the same one: the light is reckoned only for the rare grain
    // whose draw falls under the chance in full light and the hottest water, a little over, which bounds it.)
    var spark = false;
    if (sim.abio > 0.0 && !dryHere) {
      let r = rnd(&s);
      if (r < sim.abio * ${f(2.02 * (1 + Math.max(0, K.abioHeat)))}) {
        let tide = lampLight(pos, (tideAt(pos, sim.world, sim.time, sim.tide, sim.tidePh) * sim.season + 0.2 * sim.ambient) * sim.pond.z * (1.0 - duckShade(pos, sim.duck, sim.duckB, sim.world)));
        spark = r < sim.abio * 2.0 * clamp(tide, 0.0, 1.0) * (1.0 + ${f(K.abioHeat)} * smoothstep(4.0, 20.0, hot));
      }
    }
    if (spark) {
      let k = allocSlot(&s);
      if (k != NONE) {
        randomInto(k, &s, T);
        p.kind = k; p.energy = 0.9; p.age = 0.0;
        p.id = newId();
        p.col = genomes[k].col;
        p.info = 8u;
        noteSelf(EV_SPARK, k, p.id, pos);
        intent[i] = vec4u(0u, 0u, NONE, NONE);
        vel = vec2f(0.0);
        atomicAdd(&ledger[4], 1u);
      }
    }
  } else if (p.kind == HUSK) {
    // rot is faster in warm water, and a carcass pile steams; a husk gives off no more than it holds,
    // or hot water would rot husks into heat from nothing and run away
    let rot = min(${f(K.decay)} * pow(${f(K.rotQ10)}, warm) * select(1.0, ${f(K.dryRot)}, dryHere) * sim.dt, max(p.energy, 0.0));
    p.energy -= rot;
    if (((sim.frame + p.id) & 7u) == 0u) { depositHeat(p.pos, rot * 8.0 * ${f(K.rotHeat)}); }
    if (p.energy < ${f(K.huskMin)}) {
      noteSelf(EV_ROT, HUSK, p.id, pos);
      p.kind = SILT; p.energy = 0.0; p.age = 0.0;
      p.info = (p.info & 0xffffffc0u) | 4u;
      // in a pile of rotting husks the sulfide they release may crystallize as a framboid
      let pile = f32(atomicLoad(&ledger[heatAccAt() + MAX_CELLS + cellOf(p.pos)]));
      if (HEAT_ON && rnd(&s) < ${f(K.framboidForm)} * smoothstep(3.0, ${f(K.framboidPile)}, pile) * (1.0 - smoothstep(0.0, 6.0, hot))) {
        p.kind = FRAMBOID; p.energy = ${f(K.framboidLife)} * (0.5 + rnd(&s)); p.col = FRAMBOID_COL;
        p.info = (p.info & 0xffffffc0u) | ${FRAMBOID_GROWN}u;
        vel = vec2f(0.0);
        atomicAdd(&ledger[META_ENERGY + 58u], 1u);
      }
    }
  }
  p.pos = pos;
  p.vel = vel;
  parts[i] = p;
}

// --------------------------------------------------------------------- heat
// One thread per grid cell: the water is carried by the currents (semi-Lagrangian), spreads, takes
// the heat deposited this step by life, rot and framboids, plus sunlight, and relaxes toward the
// climate's background. Stone in a cell gives it thermal mass: it warms and cools slowly. Below 0° the water
// freezes (thermal block 3, docs/catastrophes.md).
var<workgroup> iceCells: atomic<u32>;
var<workgroup> hotCells: atomic<u32>;
var<workgroup> heatTileBits: array<atomic<u32>, ${2 * TILES}>;
@compute @workgroup_size(${HEAT_WG})
fn heatMain(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_index) li: u32) {
  if (gid.x < sim.grid.x * sim.grid.y) {
    let h = heatStep(gid.x);
    // (and the tile it lies in: compPick asks only of the tiles in view)
    let t = min(vec2u((vec2f(f32(gid.x % sim.grid.x), f32(gid.x / sim.grid.x)) + 0.5) * ${f(TILES)} / vec2f(sim.grid)), vec2u(${TILES - 1}u));
    if (h.x) { atomicAdd(&iceCells, 1u); atomicOr(&heatTileBits[t.y], 1u << t.x); }
    if (h.y) { atomicAdd(&hotCells, 1u); atomicOr(&heatTileBits[${TILES}u + t.y], 1u << t.x); }
  }
  // how many cells hold ice, and how many water warm enough that bubbles may show near them, for the next step to read
  // (ICE_N, HOT_N): none of either, and the composite draws without them (compPick)
  workgroupBarrier();
  let n = atomicLoad(&iceCells);
  if (li == 0u && n > 0u) { atomicAdd(&ledger[heatAccAt() + 2u * MAX_CELLS], n); }
  let hot = atomicLoad(&hotCells);
  if (li == 0u && hot > 0u) { atomicAdd(&ledger[heatAccAt() + 2u * MAX_CELLS + 1u], hot); }
  let bits = atomicLoad(&heatTileBits[li]);
  if (bits != 0u) { atomicOr(&ledger[heatAccAt() + 2u * MAX_CELLS + 4u + li], bits); }
}
// One grid cell's next temperature and ice (heatNext's two blocks); whether it holds any ice, and whether bubbles may
// show near it (bubblesNear: air from GAS_FROM and 5° over the open water)
fn heatStep(c: u32) -> vec2<bool> {
  let x = i32(c % sim.grid.x);
  let y = i32(c / sim.grid.x);
  let center = vec2f(f32(x), f32(y)) + 0.5;
  let here = heatCell(x, y);
  let carried = heatSample(center - flowAt(center) * sim.dt).x;
  let hr = heatCell(x + 1, y); let hl = heatCell(x - 1, y); let hu = heatCell(x, y + 1); let hd = heatCell(x, y - 1);
  let lap = hr + hl + hu + hd - 4.0 * here;
  let stones = stoneCells[c];
  let mass = 1.0 + ${f(K.stoneMass)} * (f32(stones & 0xffffu) / REEF_FIX + f32(stones >> 16u));
  let light = lightAt(center);
  // (the hand's stage or probe: the water under it drawn toward its temperature)
  let st = sim.hand.stage;
  let stage = select(0.0, ${f(STAGE.rate)} * disc(handD(center, st.xy), st.z) * (mix(sim.tbg, select(STAGE_COLD, STAGE_HOT, st.w > 0.0), abs(st.w)) - carried), st.w != 0.0);
  // (a frost's night, as deep as weather.w: where the order the pool freezes in (block 2, 0 first) lies under the
  // frost's share it draws the water below freezing, the colder the sooner the place freezes; ice where the order
  // lies over the share it draws above freezing, the warmer the later the place froze. So the ice grows and thaws in
  // that order, as heat leaves and returns; the open water it leaves to the night's background.)
  var ice = thermal[3u * MAX_CELLS + c];
  var night = 0.0;
  if (sim.weather.w > 0.0) {
    let o = thermal[2u * MAX_CELLS + c] - sim.weather.y;
    if (o < 0.0 || ice > 0.0) {
      night = ${f(K.frostRate)} * sim.weather.w * (${f(K.frostSpan)} * o + select(${f(K.frostEdge)}, -${f(K.frostEdge)}, o < 0.0) - carried);
    }
  }
  let q = f32(atomicExchange(&ledger[heatAccAt() + c], 0u)) / HEAT_FIX + (${f(K.sunHeat)} * light + stage + night) * sim.dt;
  var t = carried + ${f(K.heatD)} * lap * sim.dt + (q - ${f(K.heatLoss)} * (carried - sim.tbg) * sim.dt) / mass;
  // the latent heat: water below 0° freezes and ice above it melts, the cell held at 0° until the heat it gives up
  // or takes in is spent (the ice does not drift: it is the cell's, and frozen water has no current to carry it).
  // Ice needs a nucleus to begin: open water supercools, down to iceSupercool° (patches of the world's own noise
  // supercool more or less, so freezing starts in places), unless something seeds it: ice already in the cell or
  // iceSeed of it beside it (a crystal grows into supercooled water and the water there gives up its cold at once,
  // so the ice spreads from where it began), or stone (grains nucleate it, so reefs and bedrock ice first)
  var seeded = ice > 0.0 || stones != 0u;
  if (t < 0.0 && !seeded) {
    seeded = max(max(thermal[3u * MAX_CELLS + wrapCell(x + 1, y)], thermal[3u * MAX_CELLS + wrapCell(x - 1, y)]),
                 max(thermal[3u * MAX_CELLS + wrapCell(x, y + 1)], thermal[3u * MAX_CELLS + wrapCell(x, y - 1)])) >= ${f(K.iceSeed)}
      || t < -mix(${f(K.iceSupercool[0])}, ${f(K.iceSupercool[1])}, rockNoise(center, 7.0, u32(sim.rock.z), 31u));
  }
  if (t < 0.0 && ice < 1.0 && seeded) {
    let d = min(1.0 - ice, -t * mass / ${f(K.iceLatent)});
    ice = select(ice + d, 1.0, d >= 1.0 - ice);
    t += d * ${f(K.iceLatent)} / mass;
  } else if (t > 0.0 && ice > 0.0) {
    let d = min(ice, t * mass / ${f(K.iceLatent)});
    ice = select(ice - d, 0.0, d >= ice);
    t -= d * ${f(K.iceLatent)} / mass;
  }
  heatNext[c] = min(t, ${f(BOIL)});
  heatNext[MAX_CELLS + c] = ice;
  // (bubbles show where a nucleus sits on water past GAS_FROM and 5° over the open water: the warmest a nucleus near
  // this cell can sit on is its water with its slope carried as far as bubblesNear looks, and a degree for the cells'
  // blend. Not bubblesNear's own 3° to spare, which is for its search: a colony warming its water to 38-40° would
  // have kept the full composite drawn)
  let slope = 0.5 * length(vec2f(hr - hl, hu - hd));
  return vec2<bool>(ice > 0.0, t + 1.75 * slope + 1.0 > max(${f(GAS_FROM)}, sim.tbg + 5.0));
}

// --------------------------------------------------------------------- life
fn keepBond(i: u32, j: u32, p: Particle) -> u32 {
  if (j >= sim.count || j == i) { return NONE; }
  let q = sortedFull[j];
  if (q.kind != p.kind) { return NONE; }
  // a cell that goes dormant leaves its body: its partners let go
  if ((q.info & 15u) == CYST) { return NONE; }
  // and one in its jelly's burst's surge, its body come apart (TEAR_SURGE: no tree's, whose bits these are its order's)
  if ((q.info & JELLY_TORN) != 0u && genOf(q.info) < ${tearCount(TEAR_CLOCK.surge)}u && genomes[q.kind].dev.x < 0x80000000u) { return NONE; }

  var d = q.pos - p.pos;
  d -= sim.world * round(d / sim.world);
  if (dot(d, d) > LINK_R * LINK_R * ${f(K.bondBreak * K.bondBreak)}) { return NONE; }
  if (cutAcross(p.pos, d)) { return NONE; }
  return j;
}


// Whether a cell of this one's species may take up a free bond slot to j: j is bonded to one of its
// partners (mine: those it keeps, then those that keep it), closing a triangle in the tissue, or
// neither has a partner yet (two free cells start a body). Strangers' bodies do not fuse.
fn joinable(i: u32, j: u32, k1: u32, k2: u32) -> bool {
  // (a cell kept by BACK already could not hold another bond back)
  let o = bondsOf(j);
  if (backOf(j, 0u) >= BACK && o.x != i && o.y != i) { return false; }
  // this cell's partners: those it keeps, then those that keep it (one of them is no new partner)
  let ci = backN(i);
  for (var k = 0u; k < ci; k++) { if (backOf(i, 1u + k) == j) { return false; } }
  let alone = k1 == NONE && k2 == NONE && ci == 0u;
  let cj = backN(j);
  var free = true;
  var linked = false;
  for (var k = 0u; k < 2u + cj; k++) {
    var q = backOf(j, max(k, 2u) - 1u);
    if (k < 2u) { q = o[k]; }
    if (q < sim.count && q != j) {
      free = false;
      var mine = q == k1 || q == k2;
      for (var m = 0u; m < ci; m++) { mine = mine || backOf(i, 1u + m) == q; }
      linked = linked || mine;
    }
  }
  return select(linked, free, alone);
}

// A bond's stiffness over its strength (the gradient of its pull, (l - r) e / l, in this cell's position,
// negated): 1 along it, 1 - r / l across it; bendT / l more across it for a still tree's bend
fn bondStiff(e: vec2f, l: f32, r: f32, bendT: f32) -> vec3f {
  let u = e / max(l, 1e-4);
  let a = (r - bendT) / max(l, 1e-4);
  return vec3f(1.0 - a + a * u.x * u.x, a * u.x * u.y, 1.0 - a + a * u.y * u.y);
}
// A tissue bond's rest length: open (0.55 linkR) in loose bodies, where the two cells touch in tight ones.
// (a bond to a tail rests where its cells touch, reckoned alike from both ends)
fn restTo(j: u32, size: f32, role: u32, tight: f32) -> f32 {
  if (j == NONE) { return 0.0; }
  let info = sortedFull[j].info;
  return mix(LINK_R * 0.55, 0.9 * 0.085 * size * (2.0 - 0.12 * f32(role + roleOf(info))), select(tight, 1.0, orderOf(info) == 2u));
}


// A tree's cell's heading: from its mother to it; a root's, from where its first daughter (by id) grew,
// turned back by her turn (by: that daughter, who holds no angle to it). ok false: neither.
struct Heading { dir: vec2f, ok: bool, by: u32 };
fn headingOf(m: u32, gr: Grow) -> Heading {
  let pm = sortedFull[m];
  let gm = bondsOf(m).x;
  if (gm < sim.count && gm != m && sortedFull[gm].kind == pm.kind) {
    var d = pm.pos - sortedFull[gm].pos;
    d -= sim.world * round(d / sim.world);
    let l = length(d);
    if (l > 1e-4 && l < LINK_R * ${f(K.bondBreak)}) { return Heading(d / l, true, NONE); }
  }
  var best = NONE; var bestId = NONE;
  for (var k = 0u; k < backN(m); k++) {
    let c = backOf(m, 1u + k);
    if (c < sim.count && sortedFull[c].kind == pm.kind && sortedFull[c].id < bestId) { best = c; bestId = sortedFull[c].id; }
  }
  if (best == NONE) { return Heading(vec2f(1.0, 0.0), false, NONE); }
  let q = sortedFull[best];
  var d = q.pos - pm.pos;
  d -= sim.world * round(d / sim.world);
  return Heading(rot2(d / max(length(d), 1e-4), -turnAngle(gr, turnOf(q.info), genOf(q.info))), true, best);
}


// What a tree's cell m passes each daughter this step (x) and in all (y): once the daughters its plan
// wants are all grown, rate of its surplus over keep, split among them (those keepBond would keep).
fn feedOf(m: u32, gr: Grow, keep: f32, rate: f32) -> vec2f {
  let q = sortedFull[m];
  var have = 0u; var n = 0.0;
  for (var k = 0u; k < backN(m); k++) {
    let c = backOf(m, 1u + k);
    if (c >= sim.count || c == m) { continue; }
    let o = sortedFull[c];
    var d = o.pos - q.pos;
    d -= sim.world * round(d / sim.world);
    if (o.kind == q.kind && (o.info & 15u) != CYST && dot(d, d) <= LINK_R * LINK_R * ${f(K.bondBreak * K.bondBreak)}) { have |= 1u << turnOf(o.info); if (o.energy < 2.0 * keep) { n += 1.0; } }
  }
  // (only daughters short of a division's energy take any: a tip that cannot bud yet hoards none)
  if (n == 0.0 || (growWants(gr, genOf(q.info), orderOf(q.info)) & ~have) != 0u) { return vec2f(0.0); }
  let all = rate * max(q.energy - keep, 0.0);
  return vec2f(all / n, all);
}


// A tree bends like a stem: at each cell (the bend's middle) the angle from its arm (its mother, or a
// root's first daughter by id) to each other daughter is held at the plan's. Each bend pushes its three
// cells so that the pushes sum to nothing and turn nothing (a held angle's gradient): a tree cannot drive
// itself, where pulling only the daughter toward her angle made long trees thrash. Every cell gathers
// its share of each bend it is in: as the middle, as a daughter, and as the arm.
// whether sorted cell x grows as a tree (a tree species', or a tail's)
fn treeCellAt(x: u32) -> bool {
  let q = sortedFull[x];
  let g = genomes[q.kind];
  return g.adhesion > ${f(K.adhMin)} && (g.dev.x >= 0x80000000u || tailCell(g, q.info));
}
// how many cells a tail grows to
fn tailLen(g: Genome) -> u32 { return 3u + u32(g.tail.y * ${f(K.tailMax - 3)}); }
fn treeMom(x: u32) -> u32 {
  let m = bondsOf(x).x;
  if (m >= sim.count || m == x || sortedFull[m].kind != sortedFull[x].kind) { return NONE; }
  // (where the step starts: a substep keeps the step's tree, as keepBond its bonds)
  var d = sortedFull[m].pos - sortedFull[x].pos;
  d -= sim.world * round(d / sim.world);
  if (dot(d, d) > LINK_R * LINK_R * ${f(K.bondBreak * K.bondBreak)}) { return NONE; }
  return m;
}
fn treeKid(x: u32, k: u32) -> u32 {
  if (k >= backN(x)) { return NONE; }
  let c = backOf(x, 1u + k);
  if (c >= sim.count || c == x || treeMom(c) != x) { return NONE; }
  return c;
}
// A tree's cells where they are (at a coarse step's substep subK, bodyTick: where that tick has moved them,
// and a cell it does not move where its velocity carries it)
var<private> subK: u32;
fn treePos(x: u32) -> vec2f {
  if (SUBSTEP && subK > 0u) {
    if (subMoved(x)) { return subState(x, subK).xy; }
    return sortedFull[x].pos + sortedFull[x].vel * (f32(subK) * sim.dt / f32(sim.ticks));
  }
  return sortedFull[x].pos;
}
fn treeVel(x: u32) -> vec2f {
  if (SUBSTEP && subK > 0u && subMoved(x)) { return subState(x, subK).zw; }
  return sortedFull[x].vel;
}
fn treeRel(a: u32, b: u32) -> vec2f {
  var d = treePos(b) - treePos(a);
  d -= sim.world * round(d / sim.world);
  return d;
}
fn treeArm(x: u32) -> u32 {
  let m = treeMom(x);
  if (m != NONE) { return m; }
  var best = NONE; var bestId = NONE;
  for (var k = 0u; k < 3u; k++) {
    let c = treeKid(x, k);
    if (c != NONE && sortedFull[c].id < bestId) { best = c; bestId = sortedFull[c].id; }
  }
  return best;
}
fn turnOfCell(gr: Grow, x: u32) -> f32 { let q = sortedFull[x]; return turnAngle(gr, turnOf(q.info), genOf(q.info)); }
// The pushes on the arm's end (xy) and the daughter (zw) of the bend at m; m takes minus both.
fn bendAt(gr: Grow, m: u32, a: u32, b: u32) -> vec4f {
  let A = treeRel(m, a); let B = treeRel(m, b);
  let want = select(turnOfCell(gr, b) - turnOfCell(gr, a), 3.14159265 + turnOfCell(gr, b), a == treeMom(m));
  // (atan2z: two cells exactly together are NaN on Metal, a NaN push that would spread through the body)
  var e = atan2z(A.x * B.y - A.y * B.x, dot(A, B)) - want;
  e -= TAU * round(e / TAU);
  let s = e * length(A) * length(B);
  return vec4f(vec2f(-A.y, A.x) * (s / max(dot(A, A), 1e-8)), vec2f(B.y, -B.x) * (s / max(dot(B, B), 1e-8)));
}
fn bendOn(i: u32, gr: Grow) -> vec2f {
  var F = vec2f(0.0);
  let arm = treeArm(i);
  let mom = treeMom(i);
  for (var k = 0u; k < 3u; k++) {
    let c = treeKid(i, k);
    if (c == NONE) { continue; }
    // the middle of my own bends
    if (arm != NONE && c != arm) { let f = bendAt(gr, i, arm, c); F -= f.xy + f.zw; }
    // the arm of my daughters' bends
    for (var k2 = 0u; k2 < 3u; k2++) {
      let cc = treeKid(c, k2);
      if (cc != NONE) { F += bendAt(gr, c, i, cc).xy; }
    }
  }
  // (a tail's base: the body's cell it grows from is no tree and holds no angle of its own)
  if (mom != NONE && treeCellAt(mom)) {
    let am = treeArm(mom);
    // a daughter of my mother's bend, or (a root's first daughter) the arm of my sisters'
    if (am != i) { F += bendAt(gr, mom, am, i).zw; }
    else {
      for (var k = 0u; k < 3u; k++) {
        let s = treeKid(mom, k);
        if (s != NONE && s != i) { F += bendAt(gr, mom, i, s).xy; }
      }
    }
  }
  return F;
}

// A tree's muscles. A beat is a wave run out from the root along every branch: each cell's lateral speed,
// across its branch, is a cosine of the time less its generation's phase (beat.z per cell), as large as a
// swing of beatGain x the amplitude gene in heading. The muscles carry it bond by bond: each bond's two
// cells move toward the relative velocity across it that their two speeds ask (and otherwise toward each
// other's motion, as tissue), a share beatMix of the difference each step. Both reckon it alike and take
// opposite halves, so the body cannot push itself; it swims only as the water holds its cells harder
// across their branches than along them (sideDrag). Pulling bonds one by one, rather than bending the
// stem, carries a long wave down it as fast as a short one: a bend's push reaches the cells beside it only.
fn beatSpeed(gr: Grow, size: f32, gen: u32, t: f32, ph: f32) -> f32 {
  return min(gr.beat.x * ${f(K.beatGain * 0.16)} * gr.beat.y / max(gr.beat.z, 0.05), ${f(K.beatTop)}) * size * cos((gr.beat.y * t + ph) - gr.beat.z * f32(gen));
}
// The phase a beat of w radians a second has run through in the time wrapped off the clock (sim.wraps.x × SIM_CLOCK),
// so it runs on across a wrap: the frequency f (w / TAU, a float M × 2^(E − 150)) times SIM_CLOCK (2^15) times the
// wraps n is M × n × 2^(E − 135), its fraction of a cycle the low 135 − E bits of M × n, exact in u32 at any n. A
// whole number of cycles (135 − E <= 0) adds nothing; so slow a beat (f under 2^-23 Hz) that a wrap moves it by
// under 0.03 radians is left as it is.
fn beatFold(w: f32) -> f32 {
  let b = bitcast<u32>(abs(w) / TAU);
  let k = 135 - i32(b >> 23u);
  if (k <= 0 || k >= 32) { return 0.0; }
  let m = (b & 0x7fffffu) | 0x800000u;
  return sign(w) * TAU * ldexp(f32((m * sim.wraps.x) & ((1u << u32(k)) - 1u)), -k);
}
// how many tree bonds a cell has (its mother and daughters), at least two: a bond's share is split by the busier end
fn treeDeg(x: u32) -> f32 {
  let m = bondsOf(x).x;
  return max(2.0, f32(backN(x)) + select(0.0, 1.0, m < sim.count && m != x));
}
// One pull a tick, the beat reckoned at the tick's middle (a coarse step's substeps, bodyTick, one each).
// vD: this cell's velocity after the tick's drag fr0. Along each bond it blends with its partner's velocity after
// drag too: blended with it in full, an anchored mother and daughter pressed together were held overlapped
// (docs/growth.md, Pairs that would not part).
fn beatPull(i: u32, gr: Grow, size: f32, vD: vec2f, fr0: f32) -> vec2f {
  let info = sortedFull[i].info;
  let tm = select(sim.time - 0.5 * sim.dt, sim.time - sim.dt + (f32(subK) + 0.5) * sim.dt / f32(sim.ticks), SUBSTEP);
  // (a tail drives a whole body: it swings tailGain harder)
  let tg = select(1.0, ${f(K.tailGain)}, orderOf(info) == 2u);
  let ph = beatFold(gr.beat.y);
  let si = beatSpeed(gr, size, genOf(info), tm, ph) * tg;
  let di = treeDeg(i);
  let vi = treeVel(i);
  var dv = vec2f(0.0);
  for (var k = 0u; k < 4u; k++) {
    // the mother, then the daughters
    let j = select(treeKid(i, k - 1u), treeMom(i), k == 0u);
    // (a tail's base is held to its body by the bond alone)
    if (j == NONE || (k == 0u && !treeCellAt(j))) { continue; }
    // the bond's normal, from mother to daughter
    let a = select(treeRel(i, j), treeRel(j, i), k == 0u);
    let n = vec2f(-a.y, a.x) / max(length(a), 1e-6);
    let sj = beatSpeed(gr, size, genOf(sortedFull[j].info), tm, ph) * tg;
    // a joint pulled well past its rest goes slack: its muscle lets go
    var slack = smoothstep(1.6, 1.3, length(a) / (${f(0.153)} * size));
    // (beatWill: the bond beats with its two cells' mean will, as both of them reckon it)
    ${K.beatWill ? 'slack *= 0.5 * (willOf(info) + willOf(sortedFull[j].info));' : ''}
    // (a mother's drag along the bond taken as fr0, a daughter's)
    let vj = treeVel(j);
    let u = vec2f(n.y, -n.x);
    dv += (n * (dot(vj - vi, n) + (si - sj) * slack) + u * dot(vj * fr0 - vD, u)) * (2.0 / max(di, treeDeg(j)));
  }
  return dv * ${f(K.beatMix)};
}

// A body bearing tails: its share, as the arm, of the bend at each tail's base that grows from it (the base
// reckons the same bend, bendOn).
fn tailBases(i: u32, p: Particle, n1: u32, n2: u32, nBack: u32) -> vec2f {
  var F = vec2f(0.0);
  for (var k = 0u; k < nBack; k++) {
    let c = backAt(i, k, p, n1, n2);
    if (c == NONE || orderOf(sortedFull[c].info) != 2u || treeMom(c) != i) { continue; }
    let gc = growAt(genomes[sortedFull[c].kind], sortedFull[c].info);
    for (var k2 = 0u; k2 < 3u; k2++) {
      let cc = treeKid(c, k2);
      if (cc != NONE) { F += bendAt(gc, c, i, cc).xy; }
    }
  }
  return F;
}

// The k-th of the cells that keep cell i, if it still holds (keepBond) and the scan did not just take it up
// as one of i's own (n1, n2: already held).
fn backAt(i: u32, k: u32, p: Particle, n1: u32, n2: u32) -> u32 {
  let c = keepBond(i, backOf(i, 1u + k), p);
  return select(c, NONE, c == n1 || c == n2);
}


@compute @workgroup_size(LIFE_WG)
fn bondBackMain(@builtin(global_invocation_id) gid: vec3u) {
  let i = livingList[gid.x];
  if (i == NONE) { return; }
  let k = sortedFull[i].kind;
  let b = vec2u(atomicLoad(&bondsAt[i * BW]), atomicLoad(&bondsAt[i * BW + 1u]));
  for (var s = 0u; s < 2u; s++) {
    let j = b[s];
    // a bond both keep is counted once, by each as its own
    if (j < sim.count && j != i && sortedFull[j].kind == k && atomicLoad(&bondsAt[j * BW]) != i && atomicLoad(&bondsAt[j * BW + 1u]) != i) {
      let c = atomicAdd(&bondsAt[j * BW + 2u], 1u);
      if (c < BACK) { atomicStore(&bondsAt[j * BW + 3u + c], i); }
    }
  }
}


// Contact, before lifeMain, in a pass of its own (its loop in lifeMain cost the whole kernel registers):
// each living cell walks every living cell it could touch (in the grid cells within reach of it, up to
// contactCap of them, every so many past that, each standing for those skipped) and changes its own
// velocity. Bodies do not pass into each other, whatever either wants of the other: overlapping ones part
// by velocity, far enough to undo bodyHold of the overlap a tick, averaged over the contacts (so many
// pressing at once cannot overshoot), and are pushed apart by bodyPush besides. And cells that touch drag
// on each other (crowdVisc): a crowd moves as a thick fluid.
// the nearest point to the origin on the segment from u to v (a jelly cell's triangle's edge, from the cell testing it)
fn wallNear(u: vec2f, v: vec2f) -> vec2f {
  let e = v - u;
  return u + e * clamp(-dot(u, e) / max(dot(e, e), 1e-12), 0.0, 1.0);
}
@compute @workgroup_size(LIFE_WG)
fn contactMain(@builtin(global_invocation_id) gid: vec3u) {
  let i = livingList[gid.x];
  if (i == NONE) { return; }
  let p = sortedFull[i];
  let myPad = sortedLite[i].pad;
  let myR = bitcast<f32>(myPad);
  // a jelly body's cell holds strangers off at its hull (a plain cell off its triangle, below; a wall of another species
  // sheathGap past its edge), and a hungry piercer passes
  // any jelly (JELLY_WALL, JELLY_PIERCE, read from pad's lowest bits: JELLY_PAD; docs/ecosystem.md, Jelly)
  // (a fresh tear's cell, JELLY_PAD 3, no wall: it spills, pushed out from its kind's middle as a wall's is drawn in)
  let spill = (myPad & JELLY_PAD) == JELLY_PAD;
  let myJ = select((myPad & JELLY_PAD) << 16u, 0u, spill);
  let pulls = myJ == JELLY_WALL || spill;
  // (how far off its kind's cells count toward their middle: a spilling cell looks as far as the spill reaches, its
  // body's cells loosened)
  let pullR = select(${f(K.sheathPullReach)}, ${f(K.tearSpillReach)}, spill);
  let myHull = select(myR, myR + ${f(K.sheathGap)}, myJ == JELLY_WALL);
  // (how far off a wall's cell this cell looks for one: a plain cell, for the two nearest, whose triangles hold it off)
  let wallFar = select(select(select(${f(K.sheathGap)}, ${f(K.sheathPullReach)}, myJ == JELLY_WALL), ${f(K.sheathGap + K.sheathReach)}, myJ == 0u), ${f(K.tearSpillReach)}, spill);
  // the two nearest wall cells of another species to a plain cell, tried after the walk: each one word, its distance²
  // in thousandths in the top 9 bits and its sorted index in the 23 below (8M cells), so the nearer is the smaller
  var wallA = NONE;
  var wallB = NONE;
  // a wall cell's kind's wall cells near it: their offsets summed and their number
  var pullAt = vec3f(0.0);
  // a spilling cell's holes of its kind near it (JELLY_HOLE): their offsets and velocities summed, and their number
  var holeAt = vec4f(0.0);
  var holeN = 0.0;
  let gw = i32(sim.grid.x);
  let gh = i32(sim.grid.y);
  let world = sim.world;
  let cc = clamp(vec2i(floor(p.pos)), vec2i(0), vec2i(gw - 1, gh - 1));
  let inCell = p.pos - vec2f(cc);
  // as far as this cell can touch another (its radius and a large cell's, with viscosity's margin)
  let reach = ${f(K.crowdVisc > 0 ? 1.25 : 1)} * (myHull + ${f(K.contactReach)});
  var mask = 0u;
  // the living crowd here, varying smoothly over the water (the grid cells' counts interpolated between
  // their centers): the walk's step follows it, not the count in the grid cells it walks, which jumps
  // as cells cross grid lines and drew them into grid-cell middles
  var dens = 0.0;
  var total = 0u;
  let mid = p.pos - vec2f(cc) - 0.5;
  for (var c9 = 0; c9 < 9; c9++) {
    let tent = max(vec2f(0.0), 1.0 - abs(vec2f(f32(c9 % 3 - 1), f32(c9 / 3 - 1)) - mid));
    let cd = u32(((cc.y + c9 / 3 - 1 + gh) % gh) * gw + (cc.x + c9 % 3 - 1 + gw) % gw);
    dens += f32(cellStart[LIVE_AT + cd]) * tent.x * tent.y;
    // how far this cell sits outside that grid cell, along each axis
    let o = vec2f(f32(c9 % 3 - 1), f32(c9 / 3 - 1));
    let gap = max(vec2f(0.0), select(vec2f(0.0), select(inCell, 1.0 - inCell, o > vec2f(0.0)), o != vec2f(0.0)));
    if (dot(gap, gap) < reach * reach) {
      let c = u32(((cc.y + c9 / 3 - 1 + gh) % gh) * gw + (cc.x + c9 % 3 - 1 + gw) % gw);
      mask |= 1u << u32(c9);
      total += cellStart[LIVE_AT + c];
    }
  }
  // (about 2.5 grid cells are within reach, on average; and beside a heap, never under a third of the
  // step the walked cells' own count asks)
  // (Settings → Neighbors scales the cap with the neighbor budget: contactCap at the default maxScan)
  let cs = max(1.0, max(dens * 2.5, f32(total) / 3.0) / (${f(K.contactCap)} * f32(sim.maxScan) / ${f(K.maxScan)}));
  var s = pcg(p.id ^ pcg(sim.frame * 2246822519u + sim.seed));
  var push = vec2f(0.0);
  // (bodyHold is a share per 1/60 s: a step of any length undoes as much as that time would)
  var holdShare = 1.0 - pow(1.0 - ${f(K.bodyHold)}, sim.dt * 60.0);
  // A coarse step sets the separating speed once, and drag takes it before the step is out: an anchored
  // cell (a holdfast) keeps half its speed some 0.02 s, so it undid a quarter of the overlap 1/60 s steps
  // do and mats crowded together. So an anchored cell asks the speed that moves it, through its drag over
  // the ticks, as far as they would (bodyHold of the overlap a tick, less the tick's decay, compounded).
  // A drifting cell's is left as it was: asked more, a beating body's cells part and it swims too fast.
  if (sim.ticks > 1u) {
    let g = genomes[p.kind];
    let anchored = smoothstep(0.35, 0.1, g.advect);
    if (anchored > 0.0) {
      let fr = pow(0.5, (1.0 / 60.0) / (g.drag * mix(1.0, ${f(K.holdfast)}, anchored)));
      let m = f32(sim.ticks);
      let decay = fr * (1.0 - pow(fr, m)) / max(1.0 - fr, 1e-6);
      holdShare = mix(holdShare, (1.0 - pow(1.0 - ${f(K.bodyHold)} * fr, m)) * m / max(decay, 1e-3), anchored);
    }
  }
  var hold = vec2f(0.0);
  var holdN = 0.0;
  var touchV = vec2f(0.0);
  var touchN = 0.0;
  // the push's stiffness (its gradient in this cell's position, summed over the overlaps)
  var pushK = 0.0;
  for (var c9 = 0; c9 < 9; c9++) {
    if ((mask & (1u << u32(c9))) == 0u) { continue; }
    let c = u32(((cc.y + c9 / 3 - 1 + gh) % gh) * gw + (cc.x + c9 % 3 - 1 + gw) % gw);
    let start = cellStart[c];
    let lv = f32(cellStart[LIVE_AT + c]);
    for (var e = select(0.0, rnd(&s) * cs, cs > 1.0); e < lv; e += cs) {
      let j = start + u32(e);
      if (j == i) { continue; }
      let q = sortedLite[j];
      let qpos = q.pos;
      var d = qpos - p.pos;
      d -= world * round(d / world);
      let r2 = dot(d, d);
      let qR = bitcast<f32>(q.pad);
      // (first against the farthest a jelly could hold it, its hull only if it is a wall's cell, so the walk's many cells
      // out of reach cost hardly more than before; for a plain cell, as far as it looks for the nearest walls)
      // (a wall's cell or a spilling one: JELLY_PAD 1 or 3)
      let far = myHull + qR + select(0.0, wallFar, (q.pad & 1u) != 0u);
      if (r2 >= ${f(K.crowdVisc > 0 ? 1.5625 : 1)} * far * far || r2 < 1e-12) { continue; }
      // a jelly between cells of two species: each wall not pierced from the other side holds the other off at its
      // hull (a mutant bud of a jelly species is mostly a wall too, held hull to hull, nearer than their bonds rest;
      // its kind read only beside a jelly)
      let qJ = (q.pad & JELLY_PAD) << 16u;
      let strange = (myJ | qJ) != 0u && (q.kr & 1023u) != p.kind;
      let touchQ = select(myR, myHull, strange && qJ != JELLY_PIERCE)
        + qR + select(0.0, ${f(K.sheathGap)}, strange && qJ == JELLY_WALL && myJ != JELLY_PIERCE);
      // a plain cell (no wall, not piercing) only notes the nearest walls of another species here (below)
      if (strange && myJ == 0u && qJ == JELLY_WALL) {
        let w = (min(u32(r2 * 1000.0), 511u) << 23u) | j;
        wallB = min(wallB, max(wallA, w));
        wallA = min(wallA, w);
        continue;
      }
      // (jelly's pull, below: its kind's wall cells within sheathPullReach of touching)
      if (pulls && (qJ & JELLY_WALL) != 0u && !strange && r2 < sqr(myR + qR + pullR)) {
        pullAt += vec3f(d, 1.0);
      }
      if (spill && (q.kr & JELLY_HOLE) != 0u && (q.kr & 1023u) == p.kind) { holeAt += vec4f(d, unpack2x16float(q.vel)); holeN += 1.0; }
      if (r2 >= ${f(K.crowdVisc > 0 ? 1.5625 : 1)} * touchQ * touchQ) { continue; }
      let qvel = unpack2x16float(q.vel);
      let r = sqrt(r2);
      let n = d / r;
      let touch = ${f(K.bodyGive)} * touchQ;
      if (r < touch) {
        push -= n * (cs * (touch - r) / touch);
        // the separating speed that would undo bodyHold of the overlap a tick (over a coarse step, as
        // much as its ticks would), half each
        let apartV = dot(qvel - p.vel, n);
        let want = holdShare * (touch - r) / sim.dt - apartV;
        // A step of 2 or 3 ticks cancels only half its share of the pair's closing speed: every cell cancels its
        // share of each closing speed from the step's start, so a crowd's cells take on each other's motion at
        // once and motions alternating cell to cell swap sign each step. 1/60 s steps swap them every tick, which
        // a screen at 30 fps never shows; 2-tick steps it shows (docs/fast-forward.md, How the page runs a speed).
        hold -= n * (0.5 * cs * select(0.0, want + select(0.0, 0.5 * apartV, sim.ticks > 1u && sim.ticks < 4u), want > 0.0));
        holdN += cs;
        pushK += cs / touch;
      }
      if (r < 1.25 * touchQ) { touchV += qvel * cs; touchN += cs; }
    }
  }
  // A plain cell beside a wall of another species is held off where the hull is drawn: sheathGap past the edge of the
  // wall cell's radius out from the
  // triangle each of its two nearest wall cells makes with its kept partners of the body (vsJellyField's), and from
  // the line between those two if a third cell keeps both (the edge of its triangle, which the draw fills between
  // them; bondBackMain lists the keepers first), its whole body outside the line; from inside a triangle, away from its
  // middle. The deepest of these pushes, and any from the other side against it, so a cell wedged between two walls
  // is held between them rather than thrown from one to the other each step. The push is sheathPush times as stiff
  // as cells push each other but no stronger than at sheathCap of the margin in (a crowd pressing on a softer wall
  // squeezed cells in, and a fed piercer deep in a body was thrown out), and its hold only stops the cell closing on
  // the wall, so a cell inside drifts out. A cell bonded to that one (a mutant bud of its body) is held off its center
  // only. (Tried after the walk, the two found by a word each: tried in the walk, the partners' dependent reads held
  // the whole wave beside any wall, and kept as two pairs of words the walk held more registers.)
  // Jelly draws its cells together, as a gel contracting: a wall's cell is pulled toward the middle of its kind's wall
  // cells near it, sheathPull (of a full overlap's push) as that middle is sheathPullReach off, however many there
  // are. A cell on a body's edge is drawn in, one within it hardly at all, so a loose body's sprawl gathers into a
  // fuller shape without its cells pressed together (pulled toward each, the crowd's pulls summed and packed them).
  // (Any of its kind's walls: two bodies of one species that near draw together.)
  // A fresh tear's cell spills instead of drawing in. How far its kind's middle near it is off (edge: 0 within its body,
  // 1 on its edge) says where it is. Where it was pierced on the edge it goes out from that middle, leading; an inner
  // cell goes after a hole of its kind near it as it moves, to where the hole will be in a second, as fast as the hole
  // goes (a hole within its body still, none follow it), so the inside streams out behind it; the edge stays.
  if (spill) {
    let mid = select(vec2f(0.0), pullAt.xy / max(pullAt.z, 1.0), pullAt.z > 0.0);
    // (eased off as it nears tearSpillSpeed: a steady ooze; pushed at full strength whatever its speed, every new tear
    // a held needle made shot cells out about it)
    // (the burst's surge, K.tearSurge: its body come apart, its cells harder and faster in its first moments, by the
    // tear's clock: a hole within the body goes out too, and every cell near a hole makes for it and out through it,
    // the hole moving or not)
    let sk = 1.0 - smoothstep(0.3, ${f(TEAR_CLOCK.surge)}, tearSecs(genOf(p.info), 0.0));
    let surge = 1.0 + ${f(K.tearSurge)} * sk;
    let ease = clamp(1.0 - length(p.vel) / (${f(K.tearSpillSpeed)} + ${f(K.tearSurgeSpeed - K.tearSpillSpeed)} * sk), 0.0, 1.0);
    let edge = clamp(length(mid) * ${f(1 / (0.35 * K.tearSpillReach))} - 0.25, 0.0, 1.0);
    // (a pierced cell is the opening: it stays, the rest pour out past it, and the fluid pours from it, not after
    // cells thrown off)
    if ((sortedLite[i].kr & JELLY_HOLE) == 0u && holeN > 0.0) {
      let h = holeAt.xy / holeN;
      let hv = holeAt.zw / holeN;
      // (at the opening, out through it, away from its kind's middle; else after it)
      let dir = select(dirz(h + hv), -dirz(mid), sk > 0.0 && length(h) < ${f(TEAR_CLOCK.out)});
      push += dir * (${f(K.tearSpill)} * surge * max(1.0 - edge, sk) * max(min(1.0, length(hv) * 10.0), sk) * ease);
    }
  } else if (pullAt.z > 0.0) {
    let mid = pullAt.xy / pullAt.z;
    push += mid * (${f(K.sheathPull / K.sheathPullReach)} * min(1.0, ${f(K.sheathPullReach)} / max(length(mid), 1e-6)));
  }
  if (wallA != NONE) {
    // (the deepest push, n × over, and the sum of those against it)
    var top = vec3f(0.0);
    var against = vec2f(0.0);
    var wTouch = 1.0;
    // (the line's margin, as the nearer cell's)
    var segTouch = 1.0;
    var wVel = vec2f(0.0);
    var endA = vec2f(0.0);
    var endB = vec2f(0.0);
    // (the two's kinds, a bonded one's never matching: in registers, not arrays, which a phone's GPU keeps in memory)
    var kinds = vec2u(NONE - 1u, NONE - 2u);
    for (var k = 0u; k < 3u; k++) {
      var nr = vec2f(0.0);
      var r = 0.0;
      var touchQ = segTouch;
      var qvel = wVel;
      if (k < 2u) {
        let wj = select(wallB, wallA, k == 0u);
        if (wj == NONE) { break; }
        let j = wj & 0x7fffffu;
        let q = sortedLite[j];
        var d = q.pos - p.pos;
        d -= world * round(d / world);
        if (k == 0u) { endA = d; kinds.x = q.kr & 1023u; } else { endB = d; kinds.y = q.kr & 1023u; }
        qvel = unpack2x16float(q.vel);
        touchQ = bitcast<f32>(q.pad) + ${f(K.sheathGap)} + myR;
        if (k == 0u) { segTouch = touchQ; }
        let pb = bondsNow[j * BW];
        let pc = bondsNow[j * BW + 1u];
        nr = d;
        if (pb == i || pc == i || bondsNow[i * BW] == j || bondsNow[i * BW + 1u] == j) {
          r = length(d);
          touchQ *= ${f(K.bodyGive)};
          kinds = select(vec2u(kinds.x, NONE - 2u), vec2u(NONE - 1u, kinds.y), k == 0u);
        } else {
          var b = d;
          var c = d;
          if (pb != NONE) { let w = sortedLite[pb]; if ((w.pad & JELLY_PAD) == 1u) { b = w.pos - p.pos; b -= world * round(b / world); } }
          if (pc != NONE) { let w = sortedLite[pc]; if ((w.pad & JELLY_PAD) == 1u) { c = w.pos - p.pos; c -= world * round(c / world); } }
          nr = wallNear(d, b);
          let n1 = wallNear(b, c);
          let n2 = wallNear(c, d);
          if (dot(n1, n1) < dot(nr, nr)) { nr = n1; }
          if (dot(n2, n2) < dot(nr, nr)) { nr = n2; }
          let s0 = (b.x - d.x) * d.y - (b.y - d.y) * d.x;
          let s1 = (c.x - b.x) * b.y - (c.y - b.y) * b.x;
          let s2 = (d.x - c.x) * c.y - (d.y - c.y) * c.x;
          let within = (s0 > 0.0 && s1 > 0.0 && s2 > 0.0) || (s0 < 0.0 && s1 < 0.0 && s2 < 0.0);
          r = select(length(nr), 0.0, within);
          nr = select(nr, (d + b + c) / 3.0, within);
        }
      } else {
        // (the line between the two, of one body, if a cell keeps both: among the first keepers of each)
        let ab = endB - endA;
        if (kinds.x != kinds.y || dot(ab, ab) >= ${f((K.bondBreak * K.linkR) ** 2)}) { break; }
        let ja = wallA & 0x7fffffu;
        let jb = wallB & 0x7fffffu;
        var kept = false;
        for (var x = 0u; x < min(bondsNow[ja * BW + 2u], 2u); x++) {
          let c = bondsNow[ja * BW + 3u + x];
          kept = kept || c == bondsNow[jb * BW + 3u] || (bondsNow[jb * BW + 2u] > 1u && c == bondsNow[jb * BW + 4u]);
        }
        if (!kept) { break; }
        nr = wallNear(endA, endB);
        r = length(nr);
      }
      let over = min((touchQ - r) / touchQ, ${f(K.sheathCap)});
      if (over <= 0.0) { continue; }
      let n = dirz(nr);
      // (a deeper one takes the top, and the old top counts against it if it is on the other side)
      if (over > top.z) {
        if (dot(n, top.xy) < 0.0) { against += top.xy * top.z; }
        top = vec3f(n, over);
        wTouch = touchQ;
        wVel = qvel;
      } else if (dot(n, top.xy) < 0.0) { against += n * over; }
    }
    if (top.z > 0.0) {
      // (wedged, the pushes from either side cancel; the hold stops it closing on the side that wins)
      let net = top.xy * top.z + against;
      push -= net * ${f(K.sheathPush)};
      let n = dirz(net);
      let apartV = dot(wVel - p.vel, n);
      hold -= n * (0.5 * select(0.0, max(0.0, -apartV), dot(net, net) > 1e-4));
      holdN += 1.0;
      pushK += ${f(K.sheathPush)} / wTouch;
      touchV += wVel;
      touchN += 1.0;
    }
  }
  var vel = p.vel;
  // (compounded per 1/60 s, so a coarse step blends as far as its ticks would, not past it)
  if (touchN > 0.0) {
    let vT = touchV / touchN;
    let a = clamp(${f(K.crowdVisc / 60)} * min(1.0, touchN / 4.0), 0.0, 1.0);
    if (sim.ticks > 1u) {
      // A coarse step: those it touches blend toward it as it blends toward them, so blending toward
      // their velocities held from the step's start would swing a pair moving apart past each other
      // (1 - 2a per tick, compounded: -0.6 at 4 ticks) and the crowd would lose its friction. Taken as
      // two bodies sharing momentum (as the stiffness correction in lifeMain): their center keeps its
      // velocity and only the relative velocity decays, by 1 - a (1 + 1/n) a tick (exactly the 1/60 s rule
      // at one tick).
      let n = max(touchN, 1.0);
      let c = (vel + vT * n) / (1.0 + n);
      vel = c + (vel - vT) * (n / (1.0 + n) * pow(max(0.0, 1.0 - a * (1.0 + 1.0 / n)), sim.dt * 60.0));
    } else { vel = mix(vel, vT, 1.0 - pow(1.0 - a, sim.dt * 60.0)); }
  }
  if (sim.ticks > 1u && holdN > 0.0 && touchN > 0.0) {
    // A coarse step holds the push for its ticks, and summed over a crowded cell's overlaps it is stiff
    // (some 20-35 rad/s): held explicitly it overshoots, and crowds ring and loosen and bodies tear. So it
    // is implicit, as the pair forces' correction in lifeMain: the cell and those it overlaps (holdN)
    // share momentum, their center keeps its velocity, and the relative velocity meets the push's
    // stiffness (1 + 1/n times this cell's), damped by pushTheta of backward Euler's 1 + kk dt² (all of it
    // overpacks crowds; docs/fast-forward.md).
    let vT = touchV / touchN;
    let n = max(holdN, 1.0);
    let kk = ${f(K.bodyPush)} * pushK * (1.0 + 1.0 / n);
    let c = (vel + vT * n) / (1.0 + n);
    let u = (vel - vT + push * (${f(K.bodyPush)} * sim.dt * (1.0 + 1.0 / n))) / (1.0 + ${f(K.pushTheta)} * kk * sim.dt * sim.dt);
    vel = c + u * (n / (1.0 + n));
  } else { vel += push * (${f(K.bodyPush)} * sim.dt); }
  if (holdN > 0.0) { vel += hold / max(1.0, 0.5 * holdN); }
  sortedFull[i].vel = vel;
}

// Handling time: matter is eaten at every meal opportunity, living prey only at every Nth.
fn mealDue(fk: u32, meal: u32) -> bool {
  return fk < FIRST_LIFE || meal % select(${K.killEvery | 0}u, ${K.biteEvery | 0}u, genomes[fk].photo > 0.4) == 0u;
}

// Whether an attack on food of kind fk misses: armour, an unfamiliar quarry, too little skill, or prey
// hiding among stone. Every roll is drawn whatever the outcome, so the random stream stays the same.
fn mealMissed(fk: u32, info: u32, g: Genome, eatEff: f32, stoneN: f32, plantN: f32, animN: f32, rivals: f32, sg: vec4u, full: f32, s: ptr<function, u32>) -> bool {
  let armored = fk >= FIRST_LIFE && rnd(s) * (1.0 + ${f(K.armor)} * max(0.0, genomes[fk].adhesion - ${f(K.adhMin)})) > 1.0;
  let image = (info >> 6u) & 1023u;
  let unfamiliar = ${f(K.searchImage)} > 0.0 && fk >= FIRST_LIFE && image != 0u && image != fk && rnd(s) < ${f(K.searchImage)};
  let unskilled = ${f(K.catchSkill)} > 0.0 && fk >= FIRST_LIFE && rnd(s) >= min(1.0, eatEff * select(g.dFlesh, ${f(K.grazePref)} * g.dGlint + ${f(K.plantPref)} * g.dFlesh, genomes[fk].photo > 0.4) / ${f(K.catchSkill)});
  // an attack made from among stone often misses: prey hides in the crevices
  let sheltered = fk >= FIRST_LIFE && rnd(s) < min(${f(K.refugeMax)}, stoneN * ${f(K.refuge)});
  // an animal among dense producers hides in them (a grazer in its meadow)
  let hidden = ${f(K.plantRefuge)} > 0.0 && fk >= FIRST_LIFE && genomes[fk].photo <= 0.4 && rnd(s) < min(${f(K.refugeMax)}, plantN * ${f(K.plantRefuge)});
  // hunters of one species crowding the same quarry get in each other's way
  // matter too takes being built for it: a husk is often lost to a cell that only dabbles in it
  let fumbled = ${f(K.matterSkill)} > 0.0 && fk == HUSK
    && rnd(s) >= min(1.0, eatEff * g.dHusk / ${f(K.matterSkill)});
  let jostled = ${f(K.interfere)} > 0.0 && fk >= FIRST_LIFE && rnd(s) * (1.0 + ${f(K.interfere)} * rivals) > 1.0;
  // recognition: living prey is caught as well as the eater's receptors match its surface (coevolution: prey
  // evolve away from the receptors hunting them, hunters toward the commonest prey)
  var unrecognized = false;
  if (${f(K.recognize)} > 0.0 && fk >= FIRST_LIFE) {
    let ps = genomes[fk].sig[0];
    let fit = clamp((sdot(sg.z, ps.x) + sdot(sg.w, ps.y)) * ${f(K.affScale)}, -1.0, 1.0);
    unrecognized = rnd(s) < ${f(K.recognize)} * (0.5 - 0.5 * fit);
  }
  // a fed hunter rests: it attacks living animals as often as it is short of the energy to divide
  // (full: E / divE), at every chance only once below 1 - K.satiety of it
  let rested = ${f(K.satiety)} > 0.0 && fk >= FIRST_LIFE && genomes[fk].photo <= 0.4 && rnd(s) >= clamp((1.0 - full) / ${f(K.satiety)}, 0.0, 1.0);
  return armored || unfamiliar || unskilled || sheltered || hidden || jostled || fumbled || unrecognized || rested;
}

// K.diag: count v into a guild's slot k
fn diagAdd(dg: u32, k: u32, v: u32) { atomicAdd(&ledger[META_DIAG + DIAG_STRIDE * dg + k], v); }
fn isAnimal(j: u32) -> bool { return j != NONE && sortedFull[j].kind >= FIRST_LIFE && genomes[sortedFull[j].kind].photo <= 0.4; }

// The four best food targets kept best first (in registers: kept in arrays they cost a phone's GPU the kernel's speed):
// v with x put in at the first place gt holds (where the new score beats the one there), those after it moved down.
fn pushedF(v: vec4f, x: vec4f, gt: vec4<bool>) -> vec4f {
  return select(v, select(x, v.xxyz, vec4<bool>(false, gt.x, gt.y, gt.z)), gt);
}
fn pushedU(v: vec4u, x: vec4u, gt: vec4<bool>) -> vec4u {
  return select(v, select(x, v.xxyz, vec4<bool>(false, gt.x, gt.y, gt.z)), gt);
}

// The restoring part of a symmetric 2x2 gradient (xx, xy, yy): its eigenvalues clamped to <= 0.
fn restoring(j: vec3f) -> vec3f {
  let m = 0.5 * (j.x + j.z);
  let q = sqrt(0.25 * (j.x - j.z) * (j.x - j.z) + j.y * j.y);
  // isotropic (or empty): no direction to pick, and atan2(0, 0) is undefined
  if (q < 1e-9) { return vec3f(min(m, 0.0), 0.0, min(m, 0.0)); }
  let l1 = min(m + q, 0.0);
  let l2 = min(m - q, 0.0);
  let th = 0.5 * atan2(2.0 * j.y, j.x - j.z);
  let c = cos(th); let sn = sin(th);
  return vec3f(l1 * c * c + l2 * sn * sn, (l1 - l2) * c * sn, l1 * sn * sn + l2 * c * c);
}

// A cyst: a dormant cell. It drifts with the water, cannot eat, divide or be eaten, keeps its energy
// but for a slow leak (dying as a husk when it runs out), and wakes at random to try its luck again.
fn cystStep(i: u32) {
  var p = sortedFull[i];
  let g = genomes[p.kind];
  var s = pcg(p.id ^ pcg(sim.frame * 2654435761u + sim.seed));
  p.energy -= ${f(K.cystLeak)} * sim.dt;
  p.age += sim.dt;
  // asleep, it neither swims nor feels other cells' pull: it moves only as the current carries it and as
  // neighbors jostle it (contactMain's push, already in its velocity), and soon comes to rest
  p.vel *= pow(0.5, sim.dt / 0.15);
  let open = openFlow(p.pos);
  let pd = pondWith(p.pos, open);
  let dry = pd.x < 0.0;
  if (dry) { p.vel = vec2f(0.0); }
  let moved = p.pos + (p.vel + flowWith(open, pd) * g.advect) * sim.dt;
  if (inIce(p.pos)) { p.vel = vec2f(0.0); } else { p.pos = wrapPos(moved + handPush(moved)); }
  atomicAdd(&ledger[cystSlot(ledgerGuild(g))], 1u);
  if (p.energy <= 0.0) {
    splCause(p.kind, select(1u, 5u, dry));
    noteSelf(select(select(EV_STARVED, EV_DRIED, dry), EV_FROZE, inIce(p.pos) || (dry && sim.pond.x >= 1.0)), p.kind, p.id, p.pos);
    p.kind = HUSK; p.energy = ${bodyOf(K, 'g')}; p.age = 0.0;
    p.info = (p.info & 0xffff7fc0u) | 1u${litterOf('g')};
    atomicAdd(&ledger[5], 1u);
    atomicAdd(&ledger[META_DEATH + 4u * ledgerGuild(g) + 1u], 1u);
  } else if (p.age > 0.0 && !dry && rnd(&s) < ${f(K.cystWake)} * (1.0 + ${f(K.rainWake)} * sim.pond.y) * sim.dt) {
    p.info = (p.info & 0xfffffff0u) | WOKE; p.age = 0.0;
    splCause(p.kind, 7u);
    noteSelf(EV_WOKE, p.kind, p.id, p.pos);
  }
  intent[i] = vec4u(0u, 0u, NONE, NONE);
  parts[i] = p;
}

// The bonds cell i keeps with a cell within HEAR_CUT of the needle's stroke this step, counted for the page to hear
// (the needle rougher where it goes through a body: more than it cuts, cutAcross, which a drag through a body seldom
// meets, its point having killed or pushed aside the cells in its way)
const HEAR_CUT = 0.32;
fn handCut(i: u32, kept: vec2u, at: vec2f) {
  var n = 0u;
  for (var k = 0u; k < 2u; k++) {
    let j = kept[k];
    if (j < sim.count && j != i && (k == 0u || j != kept.x) && (strokeD(at) < HEAR_CUT || strokeD(sortedFull[j].pos) < HEAR_CUT)) { n++; }
  }
  if (n > 0u) { atomicAdd(&ledger[handAt() + H_CUTS], n); }
}

@compute @workgroup_size(LIFE_WG)
fn lifeMain(@builtin(global_invocation_id) gid: vec3u) {
  let i = livingList[gid.x];
  if (i == NONE) { return; }
  if ((sortedFull[i].info & 15u) == CYST) { cystStep(i); return; }
${cellWGSL(K, false, 'act')}
  var E = p.energy + shareE + (photoGain - upkeep) * sim.dt;
  let dg = ledgerGuild(*g);
  if (DIAG && torn > 0u) { diagAdd(dg, 24u, torn); }
  // all the energy a cell spends warms its water (every eighth frame, eight frames' worth)
  if (((sim.frame + p.id) & 7u) == 0u) { depositHeat(p.pos, upkeep * sim.dt * 8.0 * ${f(K.metabHeat)}); }
  // light and upkeep flow every frame; the ledger samples them once a second per cell
  if (((sim.frame + p.id) % 60u) == 0u) {
    addEnergy(dg, 0u, photoGain * sim.dt * 60.0);
    addEnergy(dg, 5u, (upkeep - heatMaking) * sim.dt * 60.0);
    addEnergy(dg, 7u, heatMaking * sim.dt * 60.0);
    if (HEAT_ON) {
      atomicAdd(&ledger[META_ENERGY + 40u + u32(clamp(Tc / ${f(HEAT_BIN)}, 0.0, ${f(HEAT_BINS - 1)}))], 1u);
      if (th.torpid) { atomicAdd(&ledger[META_ENERGY + 56u], 1u); }
      if (thermo > 0.2) { atomicAdd(&ledger[META_ENERGY + 57u], 1u); }
    }
  }
  // a tree's cell that has grown a daughter ages treeAge times as fast: a filament's cells live on in it
  // (its tips grow up as any cell does), so trees grow long without growing faster than single cells
  let ageRate = select(1.0, ${f(K.treeAge)}, tree && hasKid);
  var age = p.age + sim.dt * ageRate;
  var act = 0u;
  var ck = 0u;
  var cr = 0u;
  var ce = 0.0;
  var info = p.info;
  if (DIAG && (sim.tick + p.id) / 60u != (sim.tick - sim.ticks + p.id) / 60u) {
    diagAdd(dg, 0u, 1u);
    diagAdd(dg, 1u, u32(crowd * 16.0));
    diagAdd(dg, 2u, u32(${SENSE.nutr} * 16.0));
    diagAdd(dg, 3u, u32(${SENSE.pack} * 16.0));
    diagAdd(dg, 4u, u32(${SENSE.kinN} * 16.0));
    diagAdd(dg, 5u, u32(length(vel) * 1000.0));
    diagAdd(dg, 6u, u32(max(photoGain, 0.0) * 1000.0));
    diagAdd(dg, 7u, u32(light * 1000.0));
    if (hungry) { diagAdd(dg, 8u, 1u); if (${SENSE.food} != NONE) { diagAdd(dg, 9u, 1u); } }
    diagAdd(dg, 10u, u32(length(${SENSE.force}) * 100.0));
    diagAdd(dg, 11u, u32(clamp(E / g.reproE, 0.0, 4.0) * 1000.0));
    diagAdd(dg, 12u, u32(overlap * 16.0));
    diagAdd(dg, 25u, u32(deepOther * 16.0));
    // thermal performance, and how far it sits from its optimum (warmer or cooler, offset so it stays positive)
    diagAdd(dg, 22u, u32(th.perf * 1000.0));
    diagAdd(dg, 23u, u32(clamp(Tc - g.topt + 64.0, 0.0, 128.0) * 8.0));
    if (canHunt) { diagAdd(dg, 19u, u32(preyNear.x * 16.0)); diagAdd(dg, 20u, u32(preyNear.y * 16.0)); diagAdd(dg, 21u, 1u); }
  }
  if (!coarse) {
    if (DIAG && canHunt && (sim.tick + p.id) % ${K.eatEvery | 0}u == 0u && ((sim.tick + p.id) / ${K.eatEvery | 0}u) % ${K.killEvery | 0}u == 0u) {
      diagAdd(dg, 13u, 1u);
      if (isAnimal(${SENSE.food})) { diagAdd(dg, 14u, 1u); }
    }
    if (E > divE && ${SENSE.silt} != NONE && !th.torpid && age > select(${f(K.mature)} * g.lifespan, select(${f(K.growTipA)}, ${f(K.mature)} * g.lifespan, g.photo > 0.4), tree && (g.photo > 0.4 || g.beat.w > 0.5 || tail)) && (!tree || (budTurn < 3u && !budBlocked))) {
      if (claimed(META_CLAIM + ${SENSE.silt}, i + 1u)) {
        ck = p.kind;
        cr = sampleRole(*g, role, &s);
        if (rnd(&s) < g.mutRate * ${f(K.mutScale)}) {
          let slot = allocSlot(&s);
          if (slot != NONE) {
            mutateInto(slot, p.kind, &s);
            ck = slot;
            atomicAdd(&ledger[3], 1u);
          }
        }
        ce = max(E - bodyCost, 0.0) * g.share;
        E -= ce + bodyCost;
        addEnergy(dg, 6u, ce + bodyCost);
        act = 2u;
      }
    // a meal opportunity every K.eatEvery ticks, in the cell's own phase
    } else if (${SENSE.food} != NONE && (sim.tick + p.id) % ${K.eatEvery | 0}u == 0u && mealDue(sortedFull[${SENSE.food}].kind, (sim.tick + p.id) / ${K.eatEvery | 0}u)) {
      let fk = sortedFull[${SENSE.food}].kind;
      let missed = mealMissed(fk, info, *g, eatEff, ${SENSE.stoneN}, ${SENSE.plantN}, ${SENSE.animN}, max(0.0, ${SENSE.kinN} - bonds), sg, E / (divE * ${f(K.satietyAt)}), &s);
      let won = !missed && claimed(META_CLAIM + ${SENSE.food}, i + 1u);
      if (DIAG && canHunt && isAnimal(${SENSE.food})) { diagAdd(dg, 15u, 1u); diagAdd(dg, select(select(17u, 18u, won), 16u, missed), 1u); }
      if (fk >= FIRST_LIFE) { splPair(p.kind, fk, won); }
      if (won) {
        let fp = sortedFull[${SENSE.food}];
        if (fp.kind >= FIRST_LIFE) {
          atomicAdd(&ledger[META_DEATH + 32u + 5u * ledgerGuild(*g) + ledgerGuild(genomes[fp.kind])], 1u);
        }
        ck = fp.kind;
        var gain = 0.0;
        act = 1u;
        if (fp.kind == HUSK) {
          gain = fp.energy * min(1.0, spec(g.dHusk) * eatEff * th.perf * ${f(K.assimilate)}); atomicAdd(&ledger[10], 1u);
        } else if (genomes[fp.kind].photo > 0.4) {
          gain = take(min(max(fp.energy, 0.0), ${f(K.bite)}), spec(${f(K.grazePref)} * g.dGlint + ${f(K.plantPref)} * g.dFlesh), eatEff * th.perf); gut = min(gut + max(0.0, min(max(fp.energy, 0.0), ${f(K.bite)}) - gain), ${f(K.dungE)}); act = 3u; atomicAdd(&ledger[11], 1u);
        } else {
          gain = (${bodyOf(K, 'genomes[fp.kind]')} * ${f(1 - K.carcassKeep)}) * min(1.0, spec(g.dFlesh) * eatEff * th.perf * ${f(K.assimilate)}) + take(max(fp.energy, 0.0), spec(g.dFlesh), eatEff * th.perf); atomicAdd(&ledger[7], 1u); gut = min(gut + max(0.0, (${bodyOf(K, 'genomes[fp.kind]')} * ${f(1 - K.carcassKeep)} + max(fp.energy, 0.0)) - gain), ${f(K.dungE)});
        }
        if (fk >= FIRST_LIFE) { info = (info & 0xffff003fu) | (fk << 6u); }
        E += gain;
        addEnergy(dg, select(select(4u, 2u, act == 3u), 3u, fp.kind == HUSK), gain);
      }
    }
  } else {
    // A coarse step walks its ticks in order, as that many 1/60 s steps would: energy flows tick by tick
    // (upkeep following it), the cell divides once its energy crosses the mark (one birth a step), eats
    // at each of its own meal opportunities while still hungry then (the next-best target after a meal or
    // a target lost to another eater), and stops at the tick it starves or ages out.
    E = p.energy + shareE;
    age = p.age;
    var next = 0u;
    var born = false;
    for (var k = 1u; k <= sim.ticks; k++) {
      E += (photoGain - g.metab * kinCost * thrift * (0.55 + 0.45 * clamp(E / g.reproE, 0.0, 1.0))
        * (1.0 + ${f(K.stressCost)} * th.stress) * select(1.0, ${f(K.torporCost)}, th.torpid) - heatMaking - willCost) * h;
      age += h * ageRate;
      let tk = sim.tick - sim.ticks + k;
      if (!born && E > divE && ${SENSE.silt} != NONE && !th.torpid && age > select(${f(K.mature)} * g.lifespan, select(${f(K.growTipA)}, ${f(K.mature)} * g.lifespan, g.photo > 0.4), tree && (g.photo > 0.4 || g.beat.w > 0.5 || tail)) && (!tree || (budTurn < 3u && !budBlocked))) {
        born = true;
        var won = claimed(META_CLAIM + ${SENSE.silt}, i + 1u);
        if (!won && ${SENSE.silt2} != NONE) { won = claimed(META_CLAIM + ${SENSE.silt2}, i + 1u); }
        if (won) {
          ck = p.kind;
          cr = sampleRole(*g, role, &s);
          if (rnd(&s) < g.mutRate * ${f(K.mutScale)}) {
            let slot = allocSlot(&s);
            if (slot != NONE) {
              mutateInto(slot, p.kind, &s);
              ck = slot;
              atomicAdd(&ledger[3], 1u);
            }
          }
          ce = max(E - bodyCost, 0.0) * g.share;
          E -= ce + bodyCost;
          addEnergy(dg, 6u, ce + bodyCost);
          act = 2u;
          continue;
        }
      } else if ((tk + p.id) % ${K.eatEvery | 0}u == 0u && next < 4u && E < divE * ${f(K.sated)} && eatEff > 0.1 && !th.torpid) {
        let mi = (tk + p.id) / ${K.eatEvery | 0}u;
        let hunt = DIAG && mi % ${K.killEvery | 0}u == 0u && (g.dFlesh > DIET_MIN || g.dGlint > DIET_MIN);
        if (hunt) {
          diagAdd(dg, 13u, 1u);
          if (isAnimal(${SENSE.fc('next')})) { diagAdd(dg, 14u, 1u); diagAdd(dg, 15u, 1u); }
        }
        while (next < 4u) {
          let fd = ${SENSE.fc('next')};
          if (fd == NONE) { next = 4u; break; }
          let fp = sortedFull[fd];
          // handling time, or a miss (armour, an unfamiliar quarry, skill, shelter), ends this opportunity
          if (!mealDue(fp.kind, mi)) { break; }
          if (mealMissed(fp.kind, info, *g, eatEff, ${SENSE.stoneN}, ${SENSE.plantN}, ${SENSE.animN}, max(0.0, ${SENSE.kinN} - bonds), sg, E / (divE * ${f(K.satietyAt)}), &s)) {
            if (hunt && isAnimal(fd)) { diagAdd(dg, 16u, 1u); }
            if (fp.kind >= FIRST_LIFE) { splPair(p.kind, fp.kind, false); }
            break;
          }
          let plant = fp.kind >= FIRST_LIFE && genomes[fp.kind].photo > 0.4;
          var got = true;
          if (plant) {
            // bites don't exclude each other: in 1/60 s steps several grazers would each have had a turn
            atomicOr(&ledger[META_CLAIM + fd], MEAL_CLAIM | (3u << 29u));
            atomicAdd(&ledger[META_CLAIM + fd], 1u);
          } else {
            let cls = select(2u, 0u, fp.kind >= FIRST_LIFE);
            got = claimed(META_CLAIM + fd, MEAL_CLAIM | (cls << 29u) | (i + 1u));
          }
          if (hunt && isAnimal(fd)) { diagAdd(dg, select(17u, 18u, got), 1u); }
          if (fp.kind >= FIRST_LIFE) { splPair(p.kind, fp.kind, got); }
          next++;
          if (!got) { continue; }
          var gain = 0.0;
          var slot = 4u;
          if (fp.kind == HUSK) {
            gain = fp.energy * min(1.0, spec(g.dHusk) * eatEff * th.perf * ${f(K.assimilate)}); atomicAdd(&ledger[10], 1u); slot = 3u;
          } else if (plant) {
            gain = take(min(max(fp.energy, 0.0), ${f(K.bite)}), spec(${f(K.grazePref)} * g.dGlint + ${f(K.plantPref)} * g.dFlesh), eatEff * th.perf); gut = min(gut + max(0.0, min(max(fp.energy, 0.0), ${f(K.bite)}) - gain), ${f(K.dungE)}); atomicAdd(&ledger[11], 1u); slot = 2u;
          } else {
            gain = (${bodyOf(K, 'genomes[fp.kind]')} * ${f(1 - K.carcassKeep)}) * min(1.0, spec(g.dFlesh) * eatEff * th.perf * ${f(K.assimilate)}) + take(max(fp.energy, 0.0), spec(g.dFlesh), eatEff * th.perf); atomicAdd(&ledger[7], 1u); gut = min(gut + max(0.0, (${bodyOf(K, 'genomes[fp.kind]')} * ${f(1 - K.carcassKeep)} + max(fp.energy, 0.0)) - gain), ${f(K.dungE)});
          }
          if (fp.kind >= FIRST_LIFE) {
            atomicAdd(&ledger[META_DEATH + 32u + 5u * ledgerGuild(*g) + ledgerGuild(genomes[fp.kind])], 1u);
            info = (info & 0xffff003fu) | (fp.kind << 6u);
          }
          E += gain;
          addEnergy(dg, slot, gain);
          break;
        }
      }
      if (E <= 0.0 || age > g.lifespan) { break; }
    }
  }

  // a full gut is dropped as dung: the grain beside the eater becomes a husk of what it held
  if (act == 0u && ${SENSE.silt} != NONE && gut >= ${f(0.98 * K.dungE)}) {
    if (claimed(META_CLAIM + ${SENSE.silt}, i + 1u)) {
      act = 2u; ck = HUSK; ce = gut; gut = 0.0;
    }
  }
  // a cell running out with nothing to eat in reach may go dormant (after a while awake)
  if (act == 0u && E > 0.0 && E < ${f(K.cystAt)} * divE && ${SENSE.food} == NONE && age > 10.0 && g.photo <= 0.4 && rnd(&s) < ${f(K.cystRate)} * sim.dt) {
    info = (info & 0xffff003fu & 0xfffffff0u) | CYST;
    age = 0.0;
    splCause(p.kind, 6u);
    noteSelf(EV_CYST, p.kind, p.id, pos);
  }
  // stranded on dry ground a cell dries out, unless it rests as a cyst (or a spore) first (one that went dormant
  // just above is a cyst already: it neither encysts twice nor dries)
  if (stranded && E > 0.0 && (info & 15u) != CYST) {
    if (act == 0u && rnd(&s) < ${f(K.dryCyst)} * smoothstep(0.5, 1.0, -shore / ${f(K.filmR)}) * sim.dt) { info = (info & 0xffff003fu & 0xfffffff0u) | CYST; age = 0.0; act = 0u; splCause(p.kind, 6u); noteSelf(EV_CYST, p.kind, p.id, pos); }
    else { E -= ${f(K.dryCost)} * sim.dt; }
  }
  var kind = p.kind;
  if (E <= 0.0) {
    kind = HUSK; E = bodyCost; age = 0.0; vel *= 0.3;
    info = (info & 0xffff7fc0u) | 1u${litterOf('g')};
    atomicAdd(&ledger[5], 1u);
    atomicAdd(&ledger[META_DEATH + 4u * ledgerGuild(*g) + 1u], 1u);
    splCause(p.kind, select(1u, 5u, stranded));
    // (the cold: starved torpid, in the ice, or stranded where nothing is dry ground but the ice's edge)
    noteSelf(select(select(EV_STARVED, EV_DRIED, stranded), EV_FROZE, th.torpid || inIce(pos) || (stranded && sim.pond.x >= 1.0)), p.kind, p.id, pos);
  } else if (age > g.lifespan) {
    kind = HUSK; E = bodyCost + ${f(K.huskFrac)} * E; age = 0.0; vel *= 0.3;
    info = (info & 0xffff7fc0u) | 2u${litterOf('g')};
    atomicAdd(&ledger[6], 1u);
    atomicAdd(&ledger[META_DEATH + 4u * ledgerGuild(*g) + 2u], 1u);
    splCause(p.kind, 2u);
    noteSelf(EV_OLD, p.kind, p.id, pos);
  } else if (th.x > 0.8 && rnd(&s) < ${f(K.scald)} * smoothstep(0.8, 1.4, th.x) * sim.dt) {
    // scalded: far above its optimum, a cell's proteins come apart
    kind = HUSK; E = bodyCost; age = 0.0; vel *= 0.3;
    info = (info & 0xffff7fc0u) | 10u${litterOf('g')};
    atomicAdd(&ledger[META_DEATH + 20u + dg], 1u);
    splCause(p.kind, 4u);
    noteSelf(EV_SCALDED, p.kind, p.id, pos);
  }
  if (kind == HUSK) { atomicAdd(&ledger[META_ENERGY + select(61u, 60u, g.photo > 0.4)], 1u); }
  // calcifying cells that settled leave their skeleton as stone, in their own color, mostly where
  // stone already is, so reefs grow outward from rock and from the rare place one starts
  if (kind == HUSK && g.calcify > 0.0 && rnd(&s) < ${f(K.reefs)} * g.calcify * (1.0 - g.advect) * select(${f(K.nucleate)}, 1.0, ${SENSE.stoneN} >= 1.0)) {
    kind = STONE; E = ${f(K.stoneLife)} * (0.5 + rnd(&s)); vel = vec2f(0.0); age = 0.0;
    info = (info & 0xfffffff0u) | CALCIFIED;
  }
  // the child's generation, and in a tree her turn and branch order
  var childGen = ((genOf(p.info) + 1u) & 255u) << 14u;
  if (tree && budTurn < 3u) { childGen |= (budTurn | (min(orderOf(p.info) + select(1u, 0u, budTurn == 0u), 3u) << 2u)) << 26u; }
  // a tail's base: generation 0, branch order 2 (a tail grows on as a tree's straight daughters do, order kept)
  else if (sprout) { childGen = (2u << 2u) << 26u; }
  // (a torn jelly's daughter torn with her, her clock going on: JELLY_TORN, branch order 1 in a cell of no tree)
  else if ((p.info & JELLY_TORN) != 0u && ck == p.kind) { childGen |= (1u << 2u) << 26u; }
${K.beatWill ? willWGSL(K) : ''}  // y: the child's energy on a birth; otherwise how closely packed this cell is, read only by rendering
  intent[i] = vec4u(act | (ck << 2u) | (cr << 12u) | childGen, bitcast<u32>(select(${SENSE.pack}, ce, act == 2u)), n1, n2);
  // (a cell that died this step is not bodyTick's to move)
  if (sub && kind != p.kind) { bondsNow[subMark(i)] = 0u; }
  // its jelly torn, its clock from 0; a torn jelly's clock runs (tearRate: a count each time the simulation's clock passes
  // one of its ticks), held at TEAR_HEAL till the cell is bonded to its kind, and at TEAR_HEALED it is a wall again
  if (rend) { info = (info & 0x7f00ffffu) | JELLY_TORN | select(0u, JELLY_PIERCED, pierced); }
  else if ((info & JELLY_TORN) != 0u && (*g).dev.x < 0x80000000u && (*g).tail.w >= 0.5) {
    let tc = genOf(info);
    let kin = keep1 || keep2;
    let tk = tearRate(tc);
    let ticks = u32(clamp(floor(sim.time * tk) - floor((sim.time - sim.dt) * tk), 0.0, 1.0));
    if (tc < 255u && (tc < ${Math.min(234, tearCount(K.tearHeal))}u || kin)) { info += ticks << 16u; }
    if (tc >= ${Math.min(254, tearCount(K.tearHeal + 10))}u && kin) { info &= ~(JELLY_TORN | JELLY_PIERCED); }
  }
  parts[i] = Particle(pos, vel, kind, E, age, p.id, pack4x8unorm(vec4f(clamp(col, vec3f(0.0), vec3f(1.0)), 1.0 - gut / ${f(K.dungE)})), info);
}

// What a living cell's neighborhood holds, before lifeMain (cellWGSL): the bonds it keeps, the scan, left in sense[].
@compute @workgroup_size(LIFE_WG)
fn senseMain(@builtin(global_invocation_id) gid: vec3u) {
  let i = livingList[gid.x];
  if (i == NONE) { return; }
  if ((sortedFull[i].info & 15u) == CYST) { return; }
${cellWGSL(K, false, 'sense')}}

// What a coarse step hands bodyTick for a cell it moves (sub), at subAt: the push held for the step (forces and
// their stiffness correction, stone, taxis, swimming along its motion) and the flow; the stranded film's pull;
// the will a ridden body is drawn to and the share of its motion it keeps a tick for it; whether it is
// stranded. Then its mark.
fn handOver(i: u32, v0: vec2f, push0: vec2f, swim: f32, will: vec2f, willOn: bool, flow: vec2f, pond: vec3f, shore: f32, stranded: bool) {
  let push = push0 + select(normalize(v0), vec2f(0.0), dot(v0, v0) < 1e-6) * swim;
  let wg = select(0.0, clamp(${f(K.willGrip)} * bitcast<f32>(sim.hand.ids.z) * sim.dt / f32(sim.ticks), 0.0, 1.0), willOn);
  let film = select(vec2f(0.0), -pond.yz / max(length(pond.yz), 1e-4) * (${f(K.meniscus)} * (1.0 - smoothstep(0.0, ${f(K.filmR)}, -shore))), stranded);
  let o = subAt(i);
  let w = bitcast<vec4u>(vec4f(push, flow)); let w2 = bitcast<vec4u>(vec4f(film, will * wg));
  for (var k = 0u; k < 4u; k++) { bondsNow[o + k] = w[k]; bondsNow[o + 4u + k] = w2[k]; }
  bondsNow[o + 8u] = bitcast<u32>(1.0 - wg);
  bondsNow[o + 9u] = select(0u, 1u, stranded);
  bondsNow[subMark(i)] = sim.frame + 1u;
}

// A coarse step's beating trees, moved a tick at a time (subTick): each cell lifeMain handed over (handOver) as a
// 1/60 s step moves it, from where it and its partners are at that tick (treePos, treeVel): drag across its arm
// sideDrag times as hard, the push held for the step, its bonds and bend, its muscles (beatPull), the water's
// flow and the viewer's hand (the crowd's viscosity stays contactMain's, once a step). Reckoned alone over
// six ticks against its partners' start, a cell swung its beat a third wrong and tore its body (docs/fast-forward.md).
// The first tick lists the cells (subL: how many, then them); the rest run over the list (subArgs).
@group(0) @binding(25) var<uniform> subTick: u32;
@group(0) @binding(26) var<storage, read_write> subL: array<atomic<u32>>;
@group(0) @binding(27) var<storage, read_write> subArgs: array<u32, 3>;
@compute @workgroup_size(1)
fn bodyArgs() { subArgs = array<u32, 3>((atomicLoad(&subL[0]) + LIFE_WG - 1u) / LIFE_WG, 1u, 1u); }
@compute @workgroup_size(LIFE_WG)
fn bodyTick(@builtin(global_invocation_id) gid: vec3u) {
  var i = NONE;
  if (subTick == 0u) {
    i = livingList[gid.x];
    if (i == NONE || !subMoved(i)) { return; }
    atomicStore(&subL[1u + atomicAdd(&subL[0], 1u)], i);
  } else {
    if (gid.x >= atomicLoad(&subL[0])) { return; }
    i = atomicLoad(&subL[1u + gid.x]);
  }
  subK = subTick;
  let h = sim.dt / f32(sim.ticks);
  let p = sortedFull[i];
  let g = genomes[p.kind];
  let gr = growAt(g, p.info);
  let o = subAt(i);
  let pf = subWords(o);
  let fw = subWords(o + 4u);
  var pos = treePos(i);
  var vel = treeVel(i);
  let drag = g.drag * mix(1.0, ${f(K.holdfast)}, smoothstep(0.35, 0.1, g.advect));
  let fr0 = pow(0.5, h / drag);
  let frX = pow(0.5, h * ${f(K.sideDrag)} / drag);
  var across = vec2f(0.0);
  let arm = treeArm(i);
  if (arm != NONE) { let a = treeRel(i, arm); across = vec2f(-a.y, a.x) / max(length(a), 1e-6); }
  let vD = vel * fr0 - across * (dot(vel, across) * (fr0 - frX));
  vel = (vD + pf.xy * h) * bitcast<f32>(bondsNow[o + 8u]) + fw.zw;
  // bonds (treeBond times as firm as a body's; a tail's base held by an ordinary bond) and bend
  let role = roleOf(p.info);
  let kept = bondsOf(i);
  let n1 = keepBond(i, kept.x, p);
  var n2 = keepBond(i, kept.y, p);
  if (n2 == n1) { n2 = NONE; }
  var bondF = vec2f(0.0);
  var baseB = vec2f(0.0);
  for (var k = 0u; k < 2u; k++) {
    let j = select(n2, n1, k == 0u);
    if (j == NONE) { continue; }
    let e = treeRel(i, j); let l = length(e);
    let f1 = e * ((l - restTo(j, g.size, role, 1.0)) / max(l, 1e-4));
    bondF += f1 * select(0.0, 1.0, holdsBack(j, i));
    if (k == 0u && tailCell(g, p.info) && !treeCellAt(j)) { baseB = f1; }
  }
  for (var k = 0u; k < backN(i); k++) {
    let nb = backAt(i, k, p, n1, n2);
    if (nb == NONE) { continue; }
    let e = treeRel(i, nb); let l = length(e);
    bondF += e * ((l - restTo(nb, g.size, role, 1.0)) / max(l, 1e-4));
  }
  vel += ((bondF - baseB) * ${f(K.treeBond)} + baseB + bendOn(i, gr) * ${f(K.growStiff)}) * (g.adhesion * ${f(K.bond)} * h);
  vel += beatPull(i, gr, g.size, vD, fr0);
  if (bondsNow[o + 9u] != 0u) { vel = vel * exp(-${f(K.dryDrag)} * h) + fw.xy * h; }
  let sp = length(vel);
  if (sp > sim.maxSpeed) { vel *= sim.maxSpeed / sp; }
  pos += (vel + pf.zw) * h;
  pos += suckFlow(p.id, pos, h);
  let sc = handPush(pos);
  if (any(sc != vec2f(0.0))) { pos += sc; vel += normalize(sc) * max(0.0, 1.0 - dot(vel, normalize(sc))); }
  if (inIce(p.pos)) { pos = p.pos; vel = vec2f(0.0); }
  if (subK + 1u < sim.ticks) {
    let w = bitcast<vec4u>(vec4f(pos, vel)); let st = subSlot(i, subK + 1u);
    for (var k = 0u; k < 4u; k++) { bondsNow[st + k] = w[k]; }
  } else { parts[i].pos = wrapPos(pos); parts[i].vel = vel; }
}

// --------------------------------------------------------------------- the pipette sets down
// What the pipette sets down (the ledger's hand region: a header of how many cells, species, earlier cells and
// bonds, the reach and center to set them in; each species' genome words with the slot it had and whether it is a
// stranger here; each cell's species, offset, velocity, energy, age, color and info; the bonds) becomes cells made
// at the tip: each species takes back its own slot if it still has it, or a free one (a stranger a serial of this
// world); then grains of silt from anywhere in the world, each taking part with the chance the page gives (about
// as many as are needed, and a few over), in turn become the next cells (and the cells set down before that they
// bond to are found); then the bonds. The particles are a fixed number: the cells the pipette took went back to
// the silt, and its cells are made of silt again, so the world's silt is as it was.
// Between steps, only when there is something to set down.
@group(0) @binding(23) var<storage, read_write> genomeWords: array<u32>;
const G_WORDS = ${G_WORDS}u;
@compute @workgroup_size(64)
fn injectSlots(@builtin(global_invocation_id) gid: vec3u) {
  let j = gid.x;
  let b = handAt();
  if (j >= atomicLoad(&ledger[b + H_IN + 1u])) { return; }
  let o = b + H_SP + j * 58u;
  let want = atomicLoad(&ledger[o + 56u]);
  let stranger = atomicLoad(&ledger[o + 57u]) != 0u;
  let serial = atomicLoad(&ledger[o + 41u]);
  var slot = NONE;
  // its own slot, if it still holds it (living there, or freed and not yet taken)
  if (!stranger && want >= FIRST_LIFE && want < MAXK && genomeWords[want * G_WORDS + 41u] == serial) {
    ${cas ? `let r = atomicCompareExchangeWeak(&ledger[META_SLOT + want], 0u, 1u);
    if (r.exchanged || r.old_value == 1u) { slot = want; }` : `if (claimed(META_SLOT + want, 1u) || atomicLoad(&ledger[META_SLOT + want]) == 1u) { slot = want; }`}
  }
  if (slot == NONE) {
    var s = pcg(serial ^ sim.seed ^ (j * 7919u));
    slot = allocSlot(&s);
    // (a crowded table: its few random tries missed; every slot in turn, so the cells wait only when none is free)
    for (var k = FIRST_LIFE; slot == NONE && k < MAXK; k++) {
      if (claimSlot(k)) { slot = k; }
    }
    if (slot != NONE) {
      for (var w = 0u; w < G_WORDS; w++) { genomeWords[slot * G_WORDS + w] = atomicLoad(&ledger[o + w]); }
      // a stranger founds a lineage here, as a spark does
      if (stranger) {
        genomeWords[slot * G_WORDS + 40u] = 0u;
        genomeWords[slot * G_WORDS + 41u] = atomicAdd(&ledger[1], 1u) + 1u;
        genomeWords[slot * G_WORDS + 42u] = bitcast<u32>(sim.time);
        genomeWords[slot * G_WORDS + 43u] = 0u;
      }
    }
  }
  atomicStore(&ledger[b + H_OUT + 1u + j], slot);
}
@compute @workgroup_size(256)
fn injectCells(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= sim.count) { return; }
  var p = parts[i];
  let b = handAt();
  // (the cells set down before that this set-down's cells bond to, found by their IDs)
  let ni = atomicLoad(&ledger[b + H_IN + 5u]);
  for (var q = 0u; q < ni; q++) { if (p.id == atomicLoad(&ledger[b + H_IDS + q]) && p.kind >= FIRST_LIFE) { atomicStore(&ledger[b + H_IDS + PIPE_IDS + q], i); } }
  if (p.kind != SILT) { return; }
  let n = atomicLoad(&ledger[b + H_IN]);
  let at = vec2f(bitcast<f32>(atomicLoad(&ledger[b + H_IN + 3u])), bitcast<f32>(atomicLoad(&ledger[b + H_IN + 4u])));
  let take = bitcast<f32>(atomicLoad(&ledger[b + H_IN + 2u]));
  var s = pcg(p.id ^ pcg(sim.frame * 2654435761u + sim.seed));
  if (rnd(&s) >= take) { return; }
  let k = atomicAdd(&ledger[b + H_OUT], 1u);
  if (k >= n) { return; }
  let c = b + H_CELLS + k * 9u;
  let slot = atomicLoad(&ledger[b + H_OUT + 1u + atomicLoad(&ledger[c])]);
  atomicStore(&ledger[b + H_OUT + 1u + PIPE_SP + k], select(i, NONE, slot == NONE));
  if (slot == NONE) { return; }
  let w = array<f32, 6>(bitcast<f32>(atomicLoad(&ledger[c + 1u])), bitcast<f32>(atomicLoad(&ledger[c + 2u])), bitcast<f32>(atomicLoad(&ledger[c + 3u])),
    bitcast<f32>(atomicLoad(&ledger[c + 4u])), bitcast<f32>(atomicLoad(&ledger[c + 5u])), bitcast<f32>(atomicLoad(&ledger[c + 6u])));
  p.pos = wrapPos(at + vec2f(w[0], w[1]));
  p.vel = vec2f(w[2], w[3]);
  p.kind = slot;
  p.energy = w[4];
  p.age = w[5];
  p.col = atomicLoad(&ledger[c + 7u]);
  p.info = atomicLoad(&ledger[c + 8u]);
  p.id = newId();
  intent[i].z = NONE; intent[i].w = NONE;
  atomicStore(&ledger[b + H_OUT + 1u + PIPE_SP + PIPE_MAX + k], p.id);
  parts[i] = p;
}
// a bond's end: a cell of this set-down (its index, if it was made), or one set down before (where it was found)
fn injectEnd(b: u32, r: u32, n: u32) -> u32 {
  if (r < PIPE_EARLIER) { return select(NONE, atomicLoad(&ledger[b + H_OUT + 1u + PIPE_SP + r]), r < n); }
  let q = r - PIPE_EARLIER;
  return select(NONE, atomicLoad(&ledger[b + H_IDS + PIPE_IDS + q]), q < atomicLoad(&ledger[b + H_IN + 5u]));
}
// each bond (bits 0..14 the keeper, 15..29 its partner, 30 the keeper's slot): the keeper keeps its partner again
@compute @workgroup_size(64)
fn injectBonds(@builtin(global_invocation_id) gid: vec3u) {
  let k = gid.x;
  let b = handAt();
  if (k >= atomicLoad(&ledger[b + H_IN + 6u])) { return; }
  let n = min(atomicLoad(&ledger[b + H_IN]), atomicLoad(&ledger[b + H_OUT]));
  let l = atomicLoad(&ledger[b + H_LINKS + k]);
  let a = injectEnd(b, l & 0x7fffu, n);
  let o = injectEnd(b, (l >> 15u) & 0x7fffu, n);
  if (a == NONE || o == NONE || a == o) { return; }
  intent[a][2u + ((l >> 30u) & 1u)] = o;
}

// --------------------------------------------------------------------- mind
// Observational: after the last step, replays the watched cell's lifeMain decision with the same
// inputs (sorted particles, bonds, uniforms and random stream) and records every term of it.
// Writes only to the mind buffer, which nothing in the simulation reads.
@group(0) @binding(17) var<storage, read_write> mind: array<u32>;
const MIND_HEAD = ${MIND_HEAD}u;
const MIND_NBR = ${MIND_NBR}u;
var<private> mFr0: f32;
var<private> mVel: vec2f;
var<private> mAlign: vec2f;
var<private> mSwim: vec2f;
var<private> mSpace: vec2f;
var<private> mKin: vec2f;
var<private> mOther: vec2f;
var<private> mDiet: vec2f;
var<private> mMatter: vec2f;
var<private> mForage: vec2f;
var<private> mFlee: vec2f;
var<private> mPhoto: vec2f;
var<private> mFl: f32;
var<private> mMatterN: vec4f;
var<private> mN: u32;

fn mPut(o: u32, v: f32) { mind[o] = bitcast<u32>(v); }
fn mPut2(o: u32, v: vec2f) { mind[o] = bitcast<u32>(v.x); mind[o + 1u] = bitcast<u32>(v.y); }

// One sampled neighbor's pull: fr0 its signature (or personal-space) term, fr with the diet's added
// and flight from a hunter (mFl) taken away.
fn mPair(j: u32, q: Lite, d: vec2f, r: f32, inside: bool, kin: bool, fr0: f32, fr: f32) {
  let u = d / r;
  let qk = q.kr & 1023u;
  if (qk < FIRST_LIFE) {
    mMatter += u * fr0;
    mForage += u * (fr - fr0);
    mMatterN[min(qk, STONE)] += 1.0; // (a framboid counts with stone)
    return;
  }
  if (inside) { mSpace += u * fr0; } else if (kin) { mKin += u * fr0; } else { mOther += u * fr0; }
  mDiet += u * (fr - fr0 + mFl);
  mFlee -= u * mFl;
  if (mN < MIND_NBR) {
    let o = MIND_HEAD + mN * ${MIND_NBR_WORDS}u;
    mind[o] = qk;
    mind[o + 1u] = select(0u, 1u, inside);
    mPut2(o + 2u, d);
    mPut(o + 4u, fr0);
    mPut(o + 5u, fr - fr0 + mFl);
    mind[o + 6u] = j;
    mPut(o + 7u, -mFl);
  }
  mN++;
}

@compute @workgroup_size(256)
fn mindMain(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= sim.count || sortedFull[i].id != mind[0] || sortedFull[i].kind < FIRST_LIFE) { return; }
${cellWGSL(K, true)}
  let acc = stride * g.force * heavy;
  mind[1] = 1u;
  mind[2] = select(0u, 1u, hungry) | select(0u, 2u, silt != NONE) | select(0u, 4u, food != NONE);
  mind[3] = NONE;
  mPut(4, 0.0);
  mind[5] = food;
  if (food != NONE) {
    var df = sortedFull[food].pos - p.pos;
    df -= world * round(df * invWorld);
    mind[3] = sortedFull[food].kind;
    mPut(4, length(df));
    mPut2(56, df);
  }
  mind[6] = (p.info >> 6u) & 1023u;
  mind[7] = mN;
  mPut(8, photoGain);
  mPut(9, upkeep);
  mPut(10, light);
  mPut(11, nutr);
  mPut(12, kinN);
  mPut(13, bonds);
  mPut(14, kinCost);
  mPut(15, stoneN);
  mPut(16, eatEff);
  mPut(17, stride);
  mPut(18, sim.dt);
  mPut(19, p.energy);
  mPut(20, acc);
  mPut2(22, vel);
  mPut2(24, mSpace * acc);
  mPut2(26, mKin * acc);
  mPut2(28, mOther * acc);
  mPut2(30, mDiet * acc);
  mPut2(32, mMatter * acc);
  mPut2(34, mForage * acc);
  mPut2(36, mAlign / h);
  mPut2(38, bondF * (g.adhesion * ${f(K.bond)}));
  mPut2(40, stoneF * (${f(K.stoneWall)} * (1.0 - g.calcify)));
  mPut2(42, mSwim);
  mPut2(44, flow);
  for (var k = 0u; k < 4u; k++) { mPut(46u + k, mMatterN[k] * stride); }
  // warmth: its own temperature, the steer toward its optimum, the water, how well it works there
  mPut(21, Tc);
  mPut2(50, taxis - mPhoto);
  mPut(52, heat.x);
  mPut(53, th.perf);
  mPut(54, th.x);
  mind[55] = select(0u, 1u, th.torpid);
  // the energy it divides at, whether it is dormant (a cyst: lifeMain does not run this decision for
  // it) and old enough to divide, the push away from hunters, its gut's fill, producers around it
  mPut(58, divE);
  mind[59] = select(0u, 1u, (p.info & 15u) == CYST) | select(0u, 2u, p.age + sim.dt > ${f(K.mature)} * g.lifespan);
  mPut2(60, mFlee * acc);
  mPut(62, gut / ${f(K.dungE)});
  mPut(63, plantN);
  // phototaxis: its push up (or down) the light's slope; a ridden cell's will
  mPut2(64, mPhoto);
  mPut2(66, will);
}
`;
}

export const PICK_WGSL = COMMON + /* wgsl */ `
struct PickU { center: vec2f, radius: f32, selId: u32, maxOut: u32, count: u32, world: vec2f, kindFilter: u32, p0: u32, p1: u32, p2: u32 };
struct PickEntry { particle: Particle, partners: vec2u };
struct PickOut { count: atomic<u32>, found: u32, pad0: u32, pad1: u32, tracked: Particle, entries: array<PickEntry> };
@group(0) @binding(0) var<uniform> pu: PickU;
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
@group(0) @binding(2) var<storage, read_write> pout: PickOut;
@group(0) @binding(3) var<storage, read> intent: array<vec4u>;

@compute @workgroup_size(256)
fn pickMain(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= pu.count) { return; }
  let p = parts[i];
  if (p.id == pu.selId) { pout.tracked = p; pout.found = 1u; }
  var d = p.pos - pu.center;
  d -= pu.world * round(d / pu.world);
  if (dot(d, d) < pu.radius * pu.radius && (pu.kindFilter == NONE || p.kind == pu.kindFilter)) {
    let k = atomicAdd(&pout.count, 1u);
    if (k < pu.maxOut) {
      var partners = vec2u(NONE);
      if (p.kind >= FIRST_LIFE) {
        for (var b = 0u; b < 2u; b++) {
          let j = intent[i][b + 2u];
          if (j < pu.count) {
            let partner = parts[j];
            if (partner.kind == p.kind) { partners[b] = partner.id; }
          }
        }
      }
      pout.entries[k] = PickEntry(p, partners);
    }
  }
}

// Tracking a cell by id: first only the 5×5 grid cells around where it is expected (pu.center), each
// workgroup one grid cell's range of the sorted particles; then trackArgs sizes the full pickMain
// scan to nothing if that found it, else to every particle. Particles are sorted by where they were
// before the last step, at most 7 · 6/60 units from where they are, so the 2 units around suffice.
@group(0) @binding(4) var<storage, read> cellStart: array<u32>;
@group(0) @binding(5) var<storage, read_write> fallback: array<u32, 3>;

@compute @workgroup_size(256)
fn trackNear(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) l: u32) {
  let g = vec2i(pu.world);
  let at = (vec2i(floor(pu.center)) + vec2i(i32(wg.x % 5u), i32(wg.x / 5u)) - 2 + g) % g;
  let cell = u32(at.y * g.x + at.x);
  for (var i = cellStart[cell] + l; i < cellStart[cell + 1u]; i += 256u) {
    if (parts[i].id == pu.selId) { pout.tracked = parts[i]; pout.found = 1u; }
  }
}

@compute @workgroup_size(1)
fn trackArgs() {
  fallback = array<u32, 3>(select((pu.count + 255u) / 256u, 0u, pout.found == 1u), 1u, 1u);
}
`;

// Where a few particles are right now, found by id (observational): the page marks the cells
// that sing their species' note exactly where they are, as it does the followed cell.
export const WATCH_MAX = 32;
export const WATCH_WGSL = COMMON + /* wgsl */ `
struct WatchU { count: u32, n: u32, grid: vec2u, ids: array<vec4u, ${WATCH_MAX / 4}>, near: array<vec4f, ${WATCH_MAX}> };
struct WatchOut { at: array<vec4f, ${WATCH_MAX}>, found: array<u32, ${WATCH_MAX}> };
@group(0) @binding(0) var<uniform> wu: WatchU;
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
@group(0) @binding(2) var<storage, read_write> wout: WatchOut;

@compute @workgroup_size(256)
fn watchMain(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= wu.count) { return; }
  let p = parts[i];
  if (p.kind < FIRST_LIFE) { return; }
  for (var k = 0u; k < wu.n; k++) {
    if (wu.ids[k / 4u][k % 4u] == p.id) { wout.at[k] = vec4f(p.pos, p.vel); wout.found[k] = 1u; }
  }
}

// First only near where each is expected (as trackNear: wu.near[k].xy, 5×5 grid cells, a
// workgroup each); watchArgs then sizes the full watchMain scan to nothing if all were found.
@group(0) @binding(3) var<storage, read> cellStart: array<u32>;
@group(0) @binding(4) var<storage, read_write> fallback: array<u32, 3>;

@compute @workgroup_size(256)
fn watchNear(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) l: u32) {
  let k = wg.y;
  let g = vec2i(wu.grid);
  let at = (vec2i(floor(wu.near[k].xy)) + vec2i(i32(wg.x % 5u), i32(wg.x / 5u)) - 2 + g) % g;
  let cell = u32(at.y * g.x + at.x);
  let id = wu.ids[k / 4u][k % 4u];
  for (var i = cellStart[cell] + l; i < cellStart[cell + 1u]; i += 256u) {
    let p = parts[i];
    if (p.id == id && p.kind >= FIRST_LIFE) { wout.at[k] = vec4f(p.pos, p.vel); wout.found[k] = 1u; }
  }
}

@compute @workgroup_size(1)
fn watchArgs() {
  var all = true;
  for (var k = 0u; k < wu.n; k++) { all = all && wout.found[k] == 1u; }
  fallback = array<u32, 3>(select((wu.count + 255u) / 256u, 0u, all), 1u, 1u);
}
`;

// The soundtrack's ears: a read-only scan for what happened since the last scan. A particle's
// age restarts at every change of state and the low bits of info say why, so every event in the
// window is found with its exact time. The window is the simulated time since the last scan, and an
// event's age at the scan is what it should be measured against: one made in resolveCount (a birth, a
// kill, a grain eaten) is aged by its own step's lifeMain or matterMain, so a scan finds it a step old
// (ages (0, window]), while one made in or after them (a spark, a death in lifeMain, a wake) is found at
// age 0 (ages [0, window)). Each is tested half a step (slack) to the safe side of the window's edge
// (see eventIn): tested against the window itself, a birth in the window's first step was exactly as old
// as the window, and missed (a sixth of all births at 1x, where a scan takes six steps). Counts are
// exact, in and out of the view; in-view events are kept with a per-type probability (set from the
// previous scan's counts) so the sample is unbiased when there are more than the audio can play.
// Nothing here is written back to the simulation.
// 'alive' is not an event: a fair sample of the living cells in view, so each one can sing. 'woke' is a cell
// woken from a cyst (cystStep: cause WOKE, its age restarted).
export const LISTEN_TYPES = ['birth', 'mutation', 'spark', 'starved', 'old', 'killed', 'eaten', 'woke', 'jelly', 'grazed', 'scalded', 'froze', 'dried', 'calcified', 'cyst', 'alive'];
export const LISTEN_CAP = 512;
export const LISTEN_HEAD = 64; // u32 words before the records
export const LISTEN_REC = 6; // u32 words per record

// How cells are drawn through the moments that change them (observational: contactGather keeps each
// cell's record, vsPoint and pointColor read it). Durations are in sim seconds: paused they hold, at
// fast speeds they hurry along with the world.
const ANIM_WGSL = /* wgsl */ `
// A contact kept in touch: its particle's index; in the top four bits how far it is let in (0..15): a new one rises a
// gathering at a time, so a neighbor gained presses in rather than appearing at once, and one no longer among the six
// nearest is kept where a slot is free, marked leaving (TOUCH_LEAVING), falling a gathering at a time till it is gone,
// so a neighbor lost lets go rather than vanishing (vsPoint draws each wall that far in)
const TOUCH_IDX = 0x07ffffffu;
const TOUCH_LEAVING = 0x08000000u;
const TOUCH_AGE_MAX = 15u;
// a newborn buds out of its mother and grows to full size; the neck between them pinches off
const BIRTH_T = 0.9;
// a cell curling up into a cyst, or waking from one
const SLEEP_T = 1.2;
// a bite's wound in a producer heals in this long (and bites again and again keep it open); an eater
// swells with a meal
const BITE_T = 1.4;
// a meal's food vacuole drifts in from the front and is digested
const DIGEST_T = 1.6;
const GULP_T = 0.4;
// a cell that starved, aged or scalded withers into its husk; one killed bursts
const WITHER_T = 1.6;
// A calcifying cell's skeleton left as stone (lifeMain, K.reefs) is marked CALCIFIED in its cause bits (COMMON; any
// reef grain's are nonzero), and for CALCIFY_T sim seconds it is drawn as the cell morphing smoothly into its stone
// grain (vsCalcify / fsCalcify): settling into the grain's exact outline, shifting from darkfield cytoplasm and
// membrane into the lit mineral surface; vsStone leaves the grain out till then, and the overlay holds its final
// stone look until the stone cache shows the grain beneath it (calcShown), then fades over CALCIFY_FADE to reveal it.
const CALCIFY_T = 1.6;
const CALCIFY_FADE = 0.45;
// how long a carcass eaten (a grain of silt now) is drawn going into its eater (eatenOf), sim seconds
const EATEN_GHOST_T = 0.4;
const BURST_T = 0.9;
// a husk eaten (or rotted) away shrinks into the silt it leaves
const EATEN_T = 0.6;
// a grain of stone worn away (or a spent framboid) cracks, falls apart and crumbles into the silt it leaves
const CRUMBLE_T = 1.8;
// sim time is kept modulo this (f32 holds it to a millisecond), and real time (View.time) too
const SIM_WRAP = 4096.0;
// a new species sparkles for a while: a mutant newborn, or life sparked from silt
const NOVEL_T = 2.5;
// look: the living kind (bits 0-9), its role (10-11), whether it was seen born (12), a bite's world angle
// (13-20), whether it was seen born a new species (21)
const LOOK_BORN = 0x1000u;
const LOOK_NOVEL = 0x200000u;
// Each living cell in view bends along the curve of its path, through a soft spring so it lags and
// sways back as it straightens, and a knock (a sudden change of velocity) squashes it along the
// knock through a quicker spring, so it jiggles and settles. Kept by ID (unique serials), so it needs
// nothing from the sort; another ID in the slot starts afresh. Half-float pairs: velocity smoothed
// over about 0.08 s, so jitter neither turns nor knocks it; bend
// and its rate; the squash (a nematic: amount times (cos, sin) of twice its axis) and its rate; and
// how closely packed it is (lifeMain's intent.y, sampled afresh each tick: in a crowd its estimate
// jumps tick to tick), smoothed over about 0.3 s, so a cell in a mat keeps a steady size (packFit).
// Then what it was and what has just happened to it: look; the sim time it was last seen (simT, modulo
// SIM_WRAP); its fullness (energy / reproE) eased, and its energy when last seen; a newborn's offset
// toward its mother (world units); sim seconds since it was bitten and since it ate; how far it has
// curled up into a cyst (0..1) and how deep its wound is (0..1).
// (anchor: a torn jelly's cell's place when first seen torn, its jelly's remnant drawn there, jellyAnchor; x below 0
// none)
struct Sway { id: u32, vel: u32, bend: u32, time: f32, squash: u32, rate: u32, face: u32, pack: f32,
  look: u32, simT: f32, fed: u32, shift: u32, ev: u32, sleep: u32, anchor: vec2f,
  rawVel: u32, faceW: u32, bend2: u32, pear: u32, pearV: u32, visOff: u32, visVel: u32, mealCol: u32,
  actInfo: u32, actTime: u32, actTarget: vec2f,
  // x: how far it is drawn as tissue among its kin (the share of a kin contact it touches, eased: tightEased), y spare
  ease: u32 };
// a newborn and its mother: one species, or a mutant daughter and the species she came from
fn budKin(a: Genome, b: Genome) -> bool { return a.serial == b.serial || a.parent == b.serial || b.parent == a.serial; }
// Per-cell biological tempo multiplier (0.72..1.56, skewed so some cells and interactions linger noticeably slower)
fn cellTempo(id: u32) -> f32 {
  let h = renderHash(id ^ 0x517cc1b7u);
  return 0.72 + 0.84 * (0.50 * h + 0.50 * h * h);
}
fn birthDur(id: u32) -> f32 {
  let h = renderHash(id ^ 0x9e3779b9u);
  return BIRTH_T * (0.78 + 0.66 * (0.55 * h + 0.45 * h * h));
}
// a newborn's growth, 0 at birth to 1 (overshooting a little, then settling)
fn budGrowth(age: f32, dur: f32) -> f32 { let t = clamp(age / dur, 0.0, 1.0) - 1.0; return 1.0 + 2.0 * t * t * t + t * t; }
// Shared physical contact-apposition offset for active living interactions (modes 1-4), used by drawnPos and flagellaStep
// how far along its way a lunge of mode 1-4 is drawn at u (0..1 of its time): 0 at its start and its end
fn actEnv(mode: u32, u: f32) -> f32 {
  // Grazer glides flush into membrane-to-membrane apposition against the producer, holds, eases back
  if (mode == 1u) { return sin(3.14159265 * smoothstep(0.0, 0.84, u)); }
  // Whole-body fluid phagocytosis: predator flows smoothly over and around the immobilized prey
  if (mode == 2u) { return sin(3.14159265 * smoothstep(0.0, 0.90, u)); }
  // Contact paralysis / extrusome strike: crisp collision tap into contact, elastic snap-back
  if (mode == 3u) { return smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.18, 0.56, u)); }
  // Scavenger presses its pliable body flush against the dissolving husk
  return sin(3.14159265 * u) * (0.90 + 0.10 * sin(u * TAU * 2.0));
}
fn actLungeStep(mode: u32, u: f32, dLive: vec2f, myR: f32, partR: f32) -> vec2f {
  let dist = length(dLive);
  // (beyond reach of its target none, let go as it nears the reach rather than at it: drifted past mid-lunge, the cell
  // snapped back to where it lies)
  let reach = 4.2 * (myR + partR) + 0.15;
  if (dist < 1e-4 || dist > reach) { return vec2f(0.0); }
  var gap = 0.0;
  if (mode == 1u) { gap = clamp(dist - (myR + partR) * 0.80, 0.0, myR * 1.45); }
  else if (mode == 2u) { gap = clamp(dist - myR * 0.10, 0.0, myR * 1.55); }
  else if (mode == 3u) { gap = clamp(dist - (myR + partR) * 0.82, 0.0, myR * 1.35); }
  else { gap = clamp(dist - (myR + partR) * 0.54, 0.0, myR * 1.40); }
  return (dLive / dist) * (gap * actEnv(mode, u) * (1.0 - smoothstep(0.75 * reach, reach, dist)));
}
// Whether a cell's lunge (Sway.actInfo, actTime) is so far along its way that starting another now would snap it back:
// a bite or a kill while it lunges lets the lunge it is in run on (its knock and squash still felt) rather than drawing
// it home in a frame, a jump its trails left behind as a ghost of it (a cell seemingly born and dying at once)
fn actBusy(st: Sway) -> bool {
  let m = st.actInfo & 15u;
  let aT = unpack2x16float(st.actTime);
  if (m < 1u || m > 4u || aT.y <= 0.01 || aT.x >= aT.y) { return false; }
  return actEnv(m, clamp(aT.x / aT.y, 0.0, 1.0)) > 0.15;
}
`;

// Whether a particle's last change of state (code: info & 15) falls in a scan's window (LISTEN_WGSL, SURVEY_WGSL).
const SCAN_WGSL = /* wgsl */ `
fn eventIn(p: Particle, code: u32, window: f32, slack: f32) -> bool {
  // made in resolveCount, before its step aged it: a birth (9), a kill's carcass or a grain eaten (3)
  let early = select(code == 3u && (p.kind == HUSK || p.kind == SILT), code == 9u, p.kind >= FIRST_LIFE);
  return p.age < window + select(-slack, slack, early);
}
`;

export const LISTEN_WGSL = COMMON + SCAN_WGSL + /* wgsl */ `
struct ListenU {
  center: vec2f, half: vec2f, world: vec2f, count: u32, seed: u32,
  now: f32, window: f32, vscale: f32, selKind: u32,
  keep: array<vec4f, 4>,
  // half the shortest step since the step before the window, and water level (drought)
  slack: f32, level: f32, p0: f32, p1: f32,
};
@group(0) @binding(0) var<uniform> lu: ListenU;
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
@group(0) @binding(2) var<storage, read> genomes: array<Genome>;
@group(0) @binding(3) var<storage, read_write> lout: array<atomic<u32>>;
// the water's temperature per grid cell (heatMain): torpid cells are still and silent
@group(0) @binding(4) var<storage, read> heatField: array<f32>;
// (the bonds each cell keeps, which keep a heat-maker warm)
@group(0) @binding(5) var<storage, read> intent: array<vec4u>;
${shownWater('lu.world')}// layout: [0,15) in-view events per type, [15,30) out of view, 30 living in view, 31 their summed
// speed (x1000), 32 living everywhere, 33 their summed speed (x1000), 34 particles in view,
// 35 records written, 36..47 view-state counters (cysts, torpid, hot, basking, bonded,
// stone, jelly, ice, fullSum, husks, silt, framboids), then records of ${LISTEN_REC} words from word ${LISTEN_HEAD}.
var<workgroup> wc: array<atomic<u32>, 48>;


@compute @workgroup_size(256)
fn listenMain(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_index) l: u32) {
  if (l < 48u) { atomicStore(&wc[l], 0u); }
  workgroupBarrier();
  let i = gid.x;
  if (i < lu.count) {
    let p = parts[i];
    var d = p.pos - lu.center;
    d -= lu.world * round(d / lu.world);
    let inView = abs(d.x) <= lu.half.x && abs(d.y) <= lu.half.y;
    let life = p.kind >= FIRST_LIFE;
    let speed = length(p.vel);
    let code = p.info & 15u;
    if (life) {
      atomicAdd(&wc[32], 1u);
      atomicAdd(&wc[33], u32(min(speed, 50.0) * 1000.0));
    }
    if (inView) {
      atomicAdd(&wc[34], 1u);
      if (life) { atomicAdd(&wc[30], 1u); atomicAdd(&wc[31], u32(min(speed, 50.0) * 1000.0)); }
      else if (p.kind == STONE) { atomicAdd(&wc[41], 1u); }
      else if (p.kind == HUSK) { atomicAdd(&wc[45], 1u); }
      else if (p.kind == SILT) { atomicAdd(&wc[46], 1u); }
      else if (p.kind == FRAMBOID) { atomicAdd(&wc[47], 1u); }
      if (iceAt(p.pos) > 0.3) { atomicAdd(&wc[43], 1u); }
    }
    var t = NONE;
    var isJellyPop = false;
    if (life) {
      let g = genomes[p.kind];
      let isJelly = sheathOf(g) && g.dev.x < 0x80000000u;
      if (inView) {
        if (code == CYST) {
          atomicAdd(&wc[36], 1u);
        } else {
          let it = intent[i];
          let warmth = ${shownWarmth('waterTempAt(p.pos)', 'g', 'it')};
          let th = ${shownThermal('g', 'warmth')};
          if (th.torpid) {
            atomicAdd(&wc[37], 1u);
          } else {
            t = 15u;
            if (th.x > 0.6) { atomicAdd(&wc[38], 1u); }
            if (g.photo > 0.4) {
              atomicAdd(&wc[39], 1u);
              atomicAdd(&wc[44], u32(clamp(p.energy / max(g.reproE, 1e-4), 0.0, 1.5) * 100.0));
            }
          }
          if (it.z != NONE || it.w != NONE) { atomicAdd(&wc[40], 1u); }
          if (isJelly && (p.info & JELLY_TORN) == 0u) { atomicAdd(&wc[42], 1u); }
        }
      }
      // a jelly membrane pierced in this window (JELLY_TORN | JELLY_PIERCED, clock near 0):
      // detected outside eventIn because a mature jelly cell keeps its cell age when pierced
      if (isJelly && (p.info & (JELLY_TORN | JELLY_PIERCED)) == (JELLY_TORN | JELLY_PIERCED)) {
        let tc = genOf(p.info);
        let dtTicks = u32(max(0.0, floor(lu.now * JELLY_FAST) - floor((lu.now - lu.window) * JELLY_FAST)));
        if (tc < TEAR_FAST && tc <= dtTicks) { isJellyPop = true; }
      }
    }
    if (eventIn(p, code, lu.window, lu.slack)) {
      if (life) {
        // (a cell woken from a cyst is no birth: it wakes as itself, WOKE; curling into a cyst is CYST)
        if (code == 9u) {
          t = 0u;
          let g = genomes[p.kind];
          if (g.depth > 0u && abs(clockDiff(g.born, lu.now - p.age)) < 0.05) { t = 1u; }
        } else if (code == 8u) { t = 2u; }
        else if (code == WOKE) { t = 7u; }
        else if (code == CYST) { t = 14u; }
      } else if (p.kind == HUSK) {
        if (code == 10u) { t = 10u; }
        else if (code == 2u) { t = 4u; }
        else if (code == 3u) { t = select(5u, 9u, (p.info & LITTER) != 0u); }
        else if (code == 1u) {
          let cold = iceAt(p.pos) > 0.1 || waterTempAt(p.pos) <= 1.5;
          t = select(select(3u, 12u, lu.level < 0.99 && speed < 0.015), 11u, cold);
        }
      } else if (p.kind == SILT) {
        if (code == 3u) { t = 6u; }
        // stone grain worn away (7) or spent pyrite framboid crumbling (13) into silt
        else if (code == 7u || code == 13u) { t = 13u; }
      } else if (p.kind == STONE && code == CALCIFIED) { t = 13u; }
    }
    if (isJellyPop) { t = 8u; }
    if (t != NONE) {
      if (t < 15u) { atomicAdd(&wc[select(15u + t, t, inView)], 1u); }
      var keep = lu.keep[t / 4u][t % 4u];
      if (t == 15u && p.kind == lu.selKind) { keep = 1.0; }
      if (inView && f32(pcgHash(p.id ^ pcgHash(lu.seed + t)) >> 8u) / 16777216.0 < keep) {
        let r = atomicAdd(&lout[35], 1u);
        if (r < ${LISTEN_CAP}u) {
          let o = ${LISTEN_HEAD}u + r * ${LISTEN_REC}u;
          let uv = clamp(d / lu.half * 0.5 + 0.5, vec2f(0.0), vec2f(1.0));
          // for crumbling stone/framboids (t == 13 && SILT), role bit 0 distinguishes framboid (1) from stone (0)
          let roleBits = select((p.info >> 4u) & 3u, select(0u, 1u, code == 13u), t == 13u && p.kind == SILT);
          atomicStore(&lout[o], t | ((p.kind & 1023u) << 4u) | (roleBits << 14u) | ((p.id & 255u) << 16u)
            | (u32(clamp(speed / lu.vscale, 0.0, 1.0) * 255.0) << 24u));
          atomicStore(&lout[o + 1u], pack2x16unorm(uv));
          // events: their age (when they happened); jelly pops: tear clock age; living cells: energy toward division
          let reproE = max(genomes[p.kind].reproE, 1e-4);
          let val = select(select(p.age, clamp(p.energy / reproE, 0.0, 1.5), t == 15u), tearSecs(genOf(p.info), fract(lu.now * JELLY_FAST)), t == 8u);
          atomicStore(&lout[o + 2u], bitcast<u32>(val));
          atomicStore(&lout[o + 3u], p.col);
          // where it is going and which particle it is (the page marks the cells that sing)
          atomicStore(&lout[o + 4u], pack2x16float(p.vel));
          atomicStore(&lout[o + 5u], p.id);
        }
      }
    }
  }
  workgroupBarrier();
  if (l < 48u && l != 35u) {
    let v = atomicLoad(&wc[l]);
    if (v > 0u) { atomicAdd(&lout[l], v); }
  }
}
`;

// The annotations' view (observational; docs/annotations.md): every living cell and husk in the stretch of world the
// page annotates (its corner and size), at most `cap` of them; past that, a steady sample of them (those whose id
// hashes under `keep`, which the page sets from the last count). Words: 0 how many lie in it, 1 how many were kept,
// 2 how many written; from NOTE_TEMPS the water's temperature at the middle of NOTE_TG × NOTE_TG squares of the world
// (from the grid's corner, each its side: fixed in the world, so they hold still as the view moves), then how much
// is ice there; from NOTE_HEAD records of NOTE_REC words: id; x, y; kind | cause << 10 | role << 14 | the search
// image << 16 | litter << 26 | torpid << 27 | stranded on dry ground << 28; velocity (half floats); fullness (energy over its division mark) and
// how many tolerances its water lies from its optimum (half floats; a husk: its energy, 0); its two bonded partners'
// ids (NONE: none).
export const NOTE_TG = 16;
export const NOTE_TEMPS = 4;
// (then how many stone grains lie in each square, from NOTE_STONE)
export const NOTE_STONE = NOTE_TEMPS + 2 * NOTE_TG * NOTE_TG;
export const NOTE_HEAD = NOTE_TEMPS + 3 * NOTE_TG * NOTE_TG;
export const NOTE_REC = 8;
export const NOTE_WGSL = COMMON + /* wgsl */ `
struct NoteU { corner: vec2f, size: vec2f, world: vec2f, count: u32, cap: u32, keep: f32, p0: u32, level: f32, p2: u32, grid: vec4f };
@group(0) @binding(0) var<uniform> nu: NoteU;
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
@group(0) @binding(2) var<storage, read> genomes: array<Genome>;
@group(0) @binding(3) var<storage, read_write> nout: array<atomic<u32>>;
@group(0) @binding(4) var<storage, read> heatField: array<f32>;
@group(0) @binding(5) var<storage, read> intent: array<vec4u>;
${shownWater('nu.world')}

@compute @workgroup_size(256)
fn noteMain(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  // the water across the view, square by square
  if (i < ${NOTE_TG * NOTE_TG}u) {
    var at = nu.grid.xy + nu.grid.z * (vec2f(f32(i % ${NOTE_TG}u), f32(i / ${NOTE_TG}u)) + 0.5);
    at -= nu.world * floor(at / nu.world);
    atomicStore(&nout[${NOTE_TEMPS}u + i], bitcast<u32>(waterTempAt(at)));
    atomicStore(&nout[${NOTE_TEMPS + NOTE_TG * NOTE_TG}u + i], bitcast<u32>(iceAt(at)));
  }
  if (i >= nu.count) { return; }
  let p = parts[i];
  // stone, counted by the squares of water (where cells may shelter among it)
  if (p.kind == 3u) {
    var q = (p.pos - nu.grid.xy) / nu.grid.z;
    q -= (nu.world / nu.grid.z) * floor(q / (nu.world / nu.grid.z));
    if (q.x < ${NOTE_TG}.0 && q.y < ${NOTE_TG}.0) { atomicAdd(&nout[${NOTE_STONE}u + u32(q.y) * ${NOTE_TG}u + u32(q.x)], 1u); }
    return;
  }
  if (p.kind < FIRST_LIFE && p.kind != HUSK) { return; }
  var d = p.pos - nu.corner;
  d -= nu.world * floor(d / nu.world);
  if (d.x >= nu.size.x || d.y >= nu.size.y) { return; }
  atomicAdd(&nout[0], 1u);
  if (f32(pcgHash(p.id) >> 8u) / 16777216.0 >= nu.keep) { return; }
  let k = atomicAdd(&nout[1], 1u);
  if (k >= nu.cap) { return; }
  atomicAdd(&nout[2], 1u);
  let life = p.kind >= FIRST_LIFE;
  var fed = max(p.energy, 0.0);
  var x = 0.0;
  var torpid = false;
  var partners = vec2u(NONE);
  if (life) {
    let g = genomes[p.kind];
    let it = intent[i];
    let th = ${shownThermal('g', shownWarmth('waterTempAt(p.pos)', 'g', 'it'))};
    fed = fed / max(g.reproE, 0.01);
    x = th.x;
    torpid = th.torpid;
    for (var b = 0u; b < 2u; b++) {
      let j = intent[i][b + 2u];
      if (j < nu.count && parts[j].kind == p.kind) { partners[b] = parts[j].id; }
    }
  }
  let o = ${NOTE_HEAD}u + k * ${NOTE_REC}u;
  atomicStore(&nout[o], p.id);
  atomicStore(&nout[o + 1u], bitcast<u32>(p.pos.x));
  atomicStore(&nout[o + 2u], bitcast<u32>(p.pos.y));
  // stranded: on dry ground, the water's level below the floor there (pondWith's depth, without its edge's sway)
  let dry = nu.level < 1.0 && nu.level - blockAt(${MAX_CELLS}u, p.pos) < 0.0;
  atomicStore(&nout[o + 3u], (p.kind & 1023u) | ((p.info & 15u) << 10u) | (((p.info >> 4u) & 3u) << 14u) | (((p.info >> 6u) & 1023u) << 16u)
    | select(0u, 1u << 26u, (p.info & LITTER) != 0u) | select(0u, 1u << 27u, torpid) | select(0u, 1u << 28u, dry)
    // (its will to beat in eighths: the will's bits, docs/growth.md, A beat at will)
    | (((p.info >> 25u) & 7u) << 29u));
  atomicStore(&nout[o + 4u], pack2x16float(p.vel));
  atomicStore(&nout[o + 5u], pack2x16float(vec2f(min(fed, 60000.0), clamp(x, -60000.0, 60000.0))));
  atomicStore(&nout[o + 6u], partners.x);
  atomicStore(&nout[o + 7u], partners.y);
}
`;

// The auto camera's survey (observational): the world in coarse tiles of `tile` grid cells, with
// what happened in each since the last survey. One thread per grid cell walks that cell's
// particles (they are sorted by cell) and adds its sums to the tile's counters.
export const SURVEY_WORDS = 10;
export const SURVEY = { living: 0, bonded: 1, births: 2, mutations: 3, sparks: 4, deaths: 5, kills: 6, species: 7, speed: 8, glint: 9 }; // glint: no longer counted (always 0)
export const SURVEY_MAX_TILES = 4096;
export const SURVEY_WGSL = COMMON + SCAN_WGSL + /* wgsl */ `
struct SurveyU { grid: vec2u, tiles: vec2u, tile: u32, now: f32, window: f32, adhMin: f32, slack: f32 };
@group(0) @binding(0) var<uniform> su: SurveyU;
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
@group(0) @binding(2) var<storage, read> genomes: array<Genome>;
@group(0) @binding(3) var<storage, read> cellStart: array<u32>;
@group(0) @binding(4) var<storage, read_write> sout: array<atomic<u32>>;

@compute @workgroup_size(64)
fn surveyMain(@builtin(global_invocation_id) gid: vec3u) {
  let c = gid.x;
  if (c >= su.grid.x * su.grid.y) { return; }
  var n = array<u32, ${SURVEY_WORDS}>();
  var mask = 0u;
  for (var i = cellStart[c]; i < cellStart[c + 1u]; i++) {
    let p = parts[i];
    let code = p.info & 15u;
    let recent = eventIn(p, code, su.window, su.slack);
    if (p.kind >= FIRST_LIFE) {
      let g = genomes[p.kind];
      n[0] += 1u;
      if (g.adhesion > su.adhMin) { n[1] += 1u; }
      n[8] += u32(min(length(p.vel), 50.0) * 100.0);
      mask |= 1u << (p.kind & 31u);
      if (recent && code == 9u) {
        n[2] += 1u;
        if (g.depth > 0u && abs(clockDiff(g.born, su.now - p.age)) < 0.05) { n[3] += 1u; }
      } else if (recent && code == 8u) { n[4] += 1u; }
    } else if (p.kind == HUSK && recent) {
      if (code == 1u || code == 2u) { n[5] += 1u; } else if (code == 3u) { n[6] += 1u; }
    } else if (p.kind == SILT && recent && code == 3u) { n[6] += 1u; }
  }
  let t = min(vec2u(c % su.grid.x, c / su.grid.x) / su.tile, su.tiles - 1u);
  let o = (t.y * su.tiles.x + t.x) * ${SURVEY_WORDS}u;
  for (var k = 0u; k < ${SURVEY_WORDS}u; k++) {
    if (k == 7u) { if (mask != 0u) { atomicOr(&sout[o + 7u], mask); } }
    else if (n[k] != 0u) { atomicAdd(&sout[o + k], n[k]); }
  }
}
`;

// A view that sees little of the world draws only the particles in the grid rows it covers. Particles
// are sorted by grid cell, so each row's cells in view are one range of indices (two where the view
// wraps): cullRows lists them as segments (first index, how many come before) with the draws' indirect
// arguments, and the vertex shaders map an instance to its particle (cullIndex).
export const CULL_SEGS = 2048;
export const CULL_WGSL = /* wgsl */ `
// the view's grid cells (first, count; count.x <= grid width) and the grid
struct Cull { first: vec2u, count: vec2u, grid: vec2u, pad: vec2u };
@group(0) @binding(0) var<uniform> cull: Cull;
@group(0) @binding(1) var<storage, read> cellStart: array<u32>;
// [0]: (segments, particles), then (first index, particles before) per segment
@group(0) @binding(2) var<storage, read_write> segs: array<vec2u>;
// points (4 vertices), lines (4), bridges (30), as drawIndirect arguments; then listMain's workgroups over the
// points, as dispatchWorkgroupsIndirect's
@group(0) @binding(3) var<storage, read_write> args: array<u32, 15>;
var<workgroup> sums: array<u32, 256>;

@compute @workgroup_size(256)
fn cullRows(@builtin(local_invocation_index) l: u32) {
  let wraps = cull.first.x + cull.count.x > cull.grid.x;
  let per = select(1u, 2u, wraps);
  let n = min(cull.count.y * per, ${CULL_SEGS - 1}u);
  var at: array<u32, 8>;
  var len: array<u32, 8>;
  var sum = 0u;
  for (var k = 0u; k < 8u; k++) {
    let s = l * 8u + k;
    var a = 0u; var b = 0u;
    if (s < n) {
      let row = ((cull.first.y + s / per) % cull.grid.y) * cull.grid.x;
      var x0 = cull.first.x; var x1 = min(cull.first.x + cull.count.x, cull.grid.x);
      if (wraps && s % per == 1u) { x0 = 0u; x1 = cull.first.x + cull.count.x - cull.grid.x; }
      a = cellStart[row + x0]; b = cellStart[row + x1];
    }
    at[k] = a; len[k] = b - a; sum += b - a;
  }
  sums[l] = sum;
  workgroupBarrier();
  for (var o = 1u; o < 256u; o = o << 1u) {
    var t = 0u;
    if (l >= o) { t = sums[l - o]; }
    workgroupBarrier();
    sums[l] = sums[l] + t;
    workgroupBarrier();
  }
  var before = sums[l] - sum;
  for (var k = 0u; k < 8u; k++) {
    let s = l * 8u + k;
    if (s < n) { segs[1u + s] = vec2u(at[k], before); }
    before += len[k];
  }
  if (l == 255u) {
    let total = sums[255];
    segs[0] = vec2u(n, total);
    args = array<u32, 15>(4u, total, 0u, 0u, 4u, total, 0u, 0u, 30u, total, 0u, 0u, (total + 255u) / 256u, 1u, 1u);
  }
}
`;

// Rendering only: each living cell's incoming bonds, so a body's cells fuse with every partner,
// not only the (up to two) they keep themselves. Bonds are one-sided in the sim.
export const INBOND_WGSL = COMMON + ANIM_WGSL + /* wgsl */ `
@group(0) @binding(1) var<storage, read> intent: array<vec4u>;
@group(0) @binding(2) var<storage, read> parts: array<Particle>;
@group(0) @binding(3) var<storage, read_write> bondsIn: array<atomic<u32>>;
// The grid cells of up to two drawn views (main, specimen): first cell, cell count; the grid, and
// in grid.z the animation time's bits.
// Particles are sorted by grid cell, so cellStart gives each cell's range: work scales with the view.
struct Views { first: array<vec4i, 2>, count: array<vec4u, 2>, grid: vec4u };
@group(0) @binding(4) var<uniform> views: Views;
@group(0) @binding(5) var<storage, read> cellStart: array<u32>;

fn cellRange(wg: vec3u) -> vec2u {
  let v = wg.z;
  if (any(wg.xy >= views.count[v].xy)) { return vec2u(0u); }
  let g = vec2i(views.grid.xy);
  let at = views.first[v].xy + vec2i(wg.xy);
  // the specimen view leaves cells the main view already covers to it
  if (v == 1u) {
    let o = (at - views.first[0].xy) - g * vec2i(floor(vec2f(at - views.first[0].xy) / vec2f(g)));
    if (all(vec2u(o) < views.count[0].xy)) { return vec2u(0u); }
  }
  let c = (at % g + g) % g;
  let cell = u32(c.y) * views.grid.x + u32(c.x);
  return vec2u(cellStart[cell], cellStart[cell + 1u]);
}

fn liveRange(wg: vec3u) -> vec2u {
  let v = wg.z;
  if (any(wg.xy >= views.count[v].xy)) { return vec2u(0u); }
  let g = vec2i(views.grid.xy);
  let at = views.first[v].xy + vec2i(wg.xy);
  if (v == 1u) {
    let o = (at - views.first[0].xy) - g * vec2i(floor(vec2f(at - views.first[0].xy) / vec2f(g)));
    if (all(vec2u(o) < views.count[0].xy)) { return vec2u(0u); }
  }
  let c = (at % g + g) % g;
  let cell = u32(c.y) * views.grid.x + u32(c.x);
  let s0 = cellStart[cell];
  return vec2u(s0, min(s0 + cellStart[LIVE_AT + cell], cellStart[cell + 1u]));
}

@compute @workgroup_size(64)
fn inbondReset(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) l: u32) {
  let r = liveRange(wg);
  if (r.x >= r.y) { return; }
  let n = arrayLength(&parts);
  for (var i = r.x + l; i < r.y; i += 64u) {
    if (i < n) { atomicStore(&bondsIn[i * 5u], 0u); }
  }
}

@compute @workgroup_size(64)
fn inbondGather(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) l: u32) {
  let r = liveRange(wg);
  if (r.x >= r.y) { return; }
  for (var i = r.x + l; i < r.y; i += 64u) {
    let k = parts[i].kind;
    if (k < FIRST_LIFE) { continue; }
    let it = intent[i];
    for (var b = 0u; b < 2u; b++) {
      let j = select(it.z, it.w, b == 1u);
      if (j == NONE || j == i || j >= arrayLength(&parts) || parts[j].kind != k) { continue; }
      let c = atomicAdd(&bondsIn[j * 5u], 1u);
      if (c < 4u) { atomicStore(&bondsIn[j * 5u + 1u + c], i); }
    }
  }
}

// The six living cells each cell in view presses against hardest, nearest first, so vsPoint can
// flatten the two membranes against each other (fused partners too: they share a wall), kept beside its record
// (row for row with the sway table, by id, so they need nothing from the sort to be found again).
// Observational: only drawing reads it.
const TOUCH_N = 6u;
@group(0) @binding(6) var<storage, read_write> touch: array<u32>;
@group(0) @binding(7) var<storage, read> genomes: array<Genome>;
@group(0) @binding(8) var<storage, read_write> sway: array<Sway>;
// where the last step sorted each particle (resolveCount: its grid cell and rank), for touchCarry
@group(0) @binding(10) var<storage, read> aux: array<vec2u>;
${SWAY_SLOTS}
const LIVE_BIT = 0x80000000u;
const LIVE_AT = ${MAX_CELLS + 1}u;
${SORTED_AT}// the slot of a cell's record written by the last gathering (views.count[0].w its time), or NONE: its contacts
// kept there are its own, carried through every step since (touchCarry)
fn keptSlot(id: u32) -> u32 {
  let n = arrayLength(&sway);
  let a = id % n;
  let last = bitcast<f32>(views.count[0].w);
  if (sway[a].id == id && sway[a].time == last) { return a; }
  let b = swaySlot2(id, n);
  if (sway[b].id == id && sway[b].time == last) { return b; }
  return NONE;
}
// the slot holding a cell's record, whenever it was written, or NONE
fn heldSlot(id: u32) -> u32 {
  let n = arrayLength(&sway);
  if (sway[id % n].id == id) { return id % n; }
  let b = swaySlot2(id, n);
  return select(NONE, b, sway[b].id == id);
}
var<workgroup> stale: atomic<u32>;
// A cell's slot: the one holding its record; else the first, unless another cell holds that one (seen within half a
// second of real time or two of sim time: a dead cell's record is read for its last moments, 1.6 s at most), then the
// second
fn recordSlot(id: u32, now: f32) -> u32 {
  let n = arrayLength(&sway);
  let a = id % n;
  if (sway[a].id == id) { return a; }
  var real = now - sway[a].time;
  if (real < 0.0) { real += SIM_WRAP; }
  var simAge = bitcast<f32>(views.grid.w) - sway[a].simT;
  if (simAge < 0.0) { simAge += SIM_WRAP; }
  let b = swaySlot2(id, n);
  return select(a, b, sway[b].id == id || real < 0.5 || simAge < 2.0);
}

// After each step, the contacts the last gathering kept for the cells in view carried through its sort (aux), as
// scatterMain carries bonds: a grid cell that does not search reads its cells' own, wherever the sort put them and their
// contacts (Engine._step, while contacts are kept; the grid cells gathered last, and count[0].w their records' time)
@compute @workgroup_size(64)
fn touchCarry(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) l: u32) {
  let r = cellRange(wg);
  for (var i = r.x + l; i < r.y; i += 64u) {
    let q = parts[i];
    // (a dead cell's record too while its ghost is drawn, whenever it was last gathered: its ghost reads its contacts,
    // which without following the sorts would name whatever particles came to lie at their old places)
    let ghost = (q.kind == HUSK && q.age < WITHER_T * 1.6) || (q.kind == SILT && (q.info & 15u) == 3u && q.age < EATEN_GHOST_T);
    if (q.kind < FIRST_LIFE && !ghost) { continue; }
    let slot = select(keptSlot(q.id), heldSlot(q.id), ghost);
    if (slot == NONE) { continue; }
    for (var c = 0u; c < TOUCH_N; c++) {
      let t = touch[slot * TOUCH_N + c];
      if (t == NONE) { break; }
      let j = t & TOUCH_IDX;
      touch[slot * TOUCH_N + c] = select(NONE, sortedAt(aux[j]) | (t & ~TOUCH_IDX), j < arrayLength(&aux));
    }
  }
}

fn drawnSize(p: Particle) -> f32 { return genomes[p.kind].size * (1.0 - 0.12 * f32(roleOf(p.info))); }
fn obstacleSize(p: Particle) -> f32 {
  if (p.kind >= FIRST_LIFE) { return drawnSize(p); }
  return (0.2 * select(0.8 + 0.4 * renderHash(p.id + 77u), 0.5, p.kind == FRAMBOID)) * 0.88 / 0.085;
}

// The living cells a grid cell's cells could touch, gathered once for the workgroup: its own first,
// then those within reach in the eight around it (the largest cells reach 0.085 · 1.3 · 2 · 2.6 < 0.6).
// Matter heaps pile ten thousand grains into one grid cell, so scanning every particle around each
// cell cost 190–690 ms a frame with a heap in view; here each cell searches only living neighbors, at most
// NEAR_N of them (past that, cells overlap dozens deep and which few it flattens against can't be seen).
// Positions are packed relative to the grid cell's center (snorm over ±2 units: 6e-5 apart), and
// each one's index (23 bits: at most 8M particles) with its drawn size (9 bits, to 1/128).
// Past NEAR_FEW they are sorted into bins of NEAR_BIN units, and each cell searches outward from its
// own bin, skipping bins farther than its sixth contact so far: compared with every one gathered,
// colonies of a few hundred to a grid cell took 1-7 ms a frame (all within 16 KB of workgroup memory).
const NEAR_N = 1024u;
const NEAR_REACH = 0.6;
const NEAR_BIN = 0.125;
const NEAR_BINS = 18; // per side: ±1.125 units around the grid cell's center
const NEAR_FEW = 64u; // compared directly, unbinned
var<workgroup> nearPos: array<u32, NEAR_N>;
var<workgroup> nearKey: array<u32, NEAR_N>;
var<workgroup> nearSorted: array<u32, NEAR_N>;
// each bin's start, and one past the last bin's end
const NEAR_EDGES = 325u;
var<workgroup> binAt: array<atomic<u32>, NEAR_EDGES>;
var<workgroup> nearCount: atomic<u32>;
var<workgroup> nearMaxSize: atomic<u32>;
var<workgroup> nearUniform: u32;

// a grid cell's own living cells past NEAR_N (a colony can crowd 1500 into one), so each still has a thread
const OWN_MORE = 512u;
var<workgroup> ownMore: array<u32, OWN_MORE>;

// (returning c to its callers instead, FXC fails to compile the kernel)
fn nearAdd(j: u32, d: vec2f, size: f32, own: bool) {
  let q = u32(round(clamp(size, 0.0, 3.99) * 128.0));
  atomicMax(&nearMaxSize, q);
  let c = atomicAdd(&nearCount, 1u);
  if (c < NEAR_N) { nearPos[c] = pack2x16snorm(d * 0.5); nearKey[c] = (j << 9u) | q; }
  else if (own && c < NEAR_N + OWN_MORE) { ownMore[c - NEAR_N] = j; }
}
fn nearBin(d: vec2f) -> vec2i { return clamp(vec2i(floor((d + 1.125) / NEAR_BIN)), vec2i(0), vec2i(NEAR_BINS - 1)); }
fn nearBinOf(e: u32) -> u32 { let b = nearBin(unpack2x16snorm(nearPos[e]) * 2.0); return u32(b.y * NEAR_BINS + b.x); }

// 64 threads (2 Apple/AMD warps): grid cells average ~5-15 living cells in view, avoiding idle warps and register pressure
@compute @workgroup_size(64)
fn contactGather(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) l: u32) {
  // no early returns: FXC (Dawn on D3D12) refuses barriers it can't prove every thread reaches, and an
  // empty grid cell's loops simply run no rounds
  let r = liveRange(wg);
  let g = vec2i(views.grid.xy);
  let world = vec2f(g);
  // this grid cell (its particles were sorted into it before this step moved them)
  let at = ((views.first[wg.z].xy + vec2i(wg.xy)) % g + g) % g;
  let center = vec2f(at) + 0.5;
  // Half the grid cells search for their cells' contacts each frame, by a checkerboard that alternates (first[0].w 2,
  // first[0].z the frame's count; 4: a quarter, by 2 × 2 tiles; 0: all of them), the rest taking back last frame's
  // (touch, kept by id beside the record and carried through the steps between by touchCarry): which cells a cell
  // touches changes over frames, not within one, and vsPoint places each contact where it is now. The gathering and
  // sorting it takes was most of this pass (an M1, a 32k world at 40 pixels a unit: 2.7 ms of 4.6). A grid cell
  // holding a living cell with no contacts kept from the last gathering (a newborn, one come into the gathered cells)
  // searches anyway, and the engine has every cell search when the grid cells gathered change (Engine._render).
  let every = u32(views.first[0].w);
  let tile = select(u32(at.x + at.y) & 1u, u32(at.x & 1) + 2u * u32(at.y & 1), every == 4u);
  let turn = every <= 1u || (tile + u32(views.first[0].z)) % every == 0u;
  if (l == 0u) { atomicStore(&nearCount, 0u); atomicStore(&nearMaxSize, 0u); atomicStore(&stale, select(0u, 1u, turn)); }
  workgroupBarrier();
  for (var j = r.x + l; j < select(r.y, r.x, turn); j += 64u) {
    let q = parts[j];
    if (q.kind >= FIRST_LIFE && keptSlot(q.id) == NONE) { atomicStore(&stale, 1u); }
  }
  workgroupBarrier();
  if (l == 0u) { nearUniform = atomicLoad(&stale); }
  let search = workgroupUniformLoad(&nearUniform) != 0u;
  for (var j = r.x + l; j < select(r.x, r.y, search); j += 64u) {
    let q = parts[j];
    if (q.kind < FIRST_LIFE) { continue; }
    var d = q.pos - center;
    d -= world * round(d / world);
    nearAdd(j, d, drawnSize(q), true);
  }
  workgroupBarrier();
  if (l == 0u) { nearUniform = atomicLoad(&nearCount); }
  // no living cell here: nothing to touch, nor to gather
  let own = workgroupUniformLoad(&nearUniform);
  // the eight around plus home-cell stones (k == 4u), as one loop (FXC fails to compile the nested one)
  for (var k = select(9u, 0u, own > 0u); k < 9u; k++) {
    let c = ((at + vec2i(i32(k % 3u) - 1, i32(k / 3u) - 1)) % g + g) % g;
    let cell = u32(c.y) * views.grid.x + u32(c.x);
    let end = cellStart[cell + 1u];
    let start = cellStart[cell] + select(0u, min(cellStart[LIVE_AT + cell], end - cellStart[cell]), k == 4u);
    for (var j = start + l; j < end; j += 64u) {
      let kind = parts[j].kind;
      let isStone = kind == STONE || kind == FRAMBOID;
      let isHusk = kind == HUSK;
      if (!select(kind >= FIRST_LIFE || isStone || isHusk, isStone || isHusk, k == 4u)) { continue; }
      if (isHusk && (parts[j].age >= WITHER_T * 1.6 || (parts[j].info & 15u) == 11u)) { continue; }
      var d = parts[j].pos - center;
      d -= world * round(d / world);
      if (all(abs(d) <= vec2f(0.5 + NEAR_REACH))) {
        var sz: f32;
        if (kind >= FIRST_LIFE) {
          sz = genomes[kind].size * (1.0 - 0.12 * f32(roleOf(parts[j].info)));
        } else if (kind == FRAMBOID) {
          sz = (0.2 * 0.5) * 0.88 / 0.085;
        } else {
          sz = (0.2 * (0.8 + 0.4 * renderHash(parts[j].id + 77u))) * 0.88 / 0.085;
        }
        nearAdd(j, d, sz, false);
      }
    }
  }
  workgroupBarrier();
  if (l == 0u) { nearUniform = min(atomicLoad(&nearCount), NEAR_N); }
  let n = workgroupUniformLoad(&nearUniform);
  // the counting sort: each one's place in its bin, the bins' starts, then the order (a few gathered
  // are compared with each other directly: all in bin 0)
  let binned = n > NEAR_FEW;
  let binClearN = select(0u, select(2u, NEAR_EDGES, binned), n > 0u);
  for (var b = l; b < binClearN; b += 64u) { atomicStore(&binAt[b], 0u); }
  workgroupBarrier();
  var rank: array<u32, NEAR_N / 64u>;
  for (var t = 0u; t < NEAR_N / 64u; t++) {
    let e = l + t * 64u;
    if (e < n) { rank[t] = atomicAdd(&binAt[select(0u, nearBinOf(e), binned)], 1u); }
  }
  workgroupBarrier();
  if (l == 0u) {
    var at = 0u;
    for (var b = 0u; b < binClearN; b++) { let c = atomicLoad(&binAt[b]); atomicStore(&binAt[b], at); at += c; }
  }
  workgroupBarrier();
  for (var t = 0u; t < NEAR_N / 64u; t++) {
    let e = l + t * 64u;
    if (e < n) { nearSorted[atomicLoad(&binAt[select(0u, nearBinOf(e), binned)]) + rank[t]] = e; }
  }
  workgroupBarrier();
  let maxSize = f32(atomicLoad(&nearMaxSize)) / 128.0;
  // This grid cell's own living cells, listed first, one a thread. A heap's few hundred are scattered
  // through its ten thousand grains: a thread a particle left one thread in 32 searching while the
  // rest waited, round after round (2.6 ms of one heap's view). Past NEAR_N + OWN_MORE, every particle.
  // (not searching, none were gathered: liveRange covers only living cells)
  let listed = search && own <= NEAR_N + OWN_MORE;
  for (var o = l; o < select(r.y - r.x, own, listed); o += 64u) {
    var i = r.x + o;
    if (listed) { i = select(ownMore[min(o - NEAR_N, OWN_MORE - 1u)], nearKey[min(o, NEAR_N - 1u)] >> 9u, o < NEAR_N); }
    let p = parts[i];
    if (p.kind < FIRST_LIFE) { continue; }
    let si = drawnSize(p);
    var pd = p.pos - center;
    pd -= world * round(pd / world);
    var best: array<u32, TOUCH_N>;
    var key: array<f32, TOUCH_N>;
    for (var c = 0u; c < TOUCH_N; c++) { best[c] = NONE; key[c] = 1.0; }
    // 0.085 world units per unit of size at full detail (pointSize); beyond 1.3 radii, no contact
    let reach = 0.085 * 1.3 * (si + maxSize);
    let now = bitcast<f32>(views.grid.z);
    let slot = recordSlot(p.id, now);
    let was = &sway[slot];
    let mine = was.id == p.id;
    // (seen already this frame, by the other view)
    if (mine && was.time == now) { continue; }
    let home = select(vec2i(0), nearBin(pd), binned);
    // (not searching, every cell's own from the last gathering, keptSlot found them all, carried through the sorts since
    // by touchCarry)
    // Its contacts as last kept (its own record's row): a search prefers them (each counted 15% nearer), so a cell between
    // two neighbors at about one distance does not trade one for the other with each jostle, a wall coming and going; and
    // each keeps its age (TOUCH_IDX)
    var prevT: array<u32, TOUCH_N>;
    var steady = !search && mine;
    var sawNone = false;
    for (var c = 0u; c < TOUCH_N; c++) {
      let t = select(NONE, touch[slot * TOUCH_N + c], mine);
      prevT[c] = t;
      if (t == NONE) { sawNone = true; }
      else if (sawNone || (t & TOUCH_LEAVING) != 0u || (t >> 28u) < TOUCH_AGE_MAX) { steady = false; }
    }
    // (not searching, the same contacts, the leaving ones among them)
    if (!search) {
      for (var c = 0u; c < TOUCH_N; c++) {
        let t = prevT[c];
        best[c] = select(t & TOUCH_IDX, NONE, t == NONE || (t & TOUCH_LEAVING) != 0u);
      }
    }
    for (var ring = 0; ring < select(0, select(1, NEAR_BINS, binned), search); ring++) {
      // every bin in this ring is at least ring - 1 bins away (a contact kept may win from up to 1/0.85 of the sixth's)
      if (f32(ring - 1) * NEAR_BIN >= min(key[TOUCH_N - 1u] / 0.85, 1.0) * reach) { break; }
      for (var dy = -ring; dy <= ring; dy++) {
        let y = home.y + dy;
        if (y < 0 || y >= NEAR_BINS) { continue; }
        // the ring's top and bottom rows whole, its sides only at their ends
        let step = select(2 * ring, 1, abs(dy) == ring);
        for (var dx = -ring; dx <= ring; dx += step) {
          let x = home.x + dx;
          if (x < 0 || x >= NEAR_BINS) { continue; }
          // nothing in a bin farther than its sixth contact can replace it
          let lo = vec2f(f32(x), f32(y)) * NEAR_BIN - 1.125;
          if (binned && length(pd - clamp(pd, lo, lo + NEAR_BIN)) >= min(key[TOUCH_N - 1u] / 0.85, 1.0) * reach) { continue; }
          let b = u32(y * NEAR_BINS + x);
          for (var s = atomicLoad(&binAt[b]); s < atomicLoad(&binAt[b + 1u]); s++) {
            let e = nearSorted[s];
            let j = nearKey[e] >> 9u;
            if (j == i) { continue; }
            let d = unpack2x16snorm(nearPos[e]) * 2.0 - pd;
            var k = length(d) / (0.085 * 1.3 * (si + f32(nearKey[e] & 511u) / 128.0));
            if (k >= 1.0) { continue; }
            if (any((vec3u(prevT[0], prevT[1], prevT[2]) & vec3u(TOUCH_IDX)) == vec3u(j))
              || any((vec3u(prevT[3], prevT[4], prevT[5]) & vec3u(TOUCH_IDX)) == vec3u(j))) { k *= 0.85; }
            if (k >= key[TOUCH_N - 1u]) { continue; }
            var c = TOUCH_N - 1u;
            for (; c > 0u && key[c - 1u] > k; c--) { key[c] = key[c - 1u]; best[c] = best[c - 1u]; }
            key[c] = k;
            best[c] = j;
          }
        }
      }
    }
    // The contacts kept: the nearest, each rising a step (a cell first seen has no history to ease from: whole at once),
    // and those no longer among them, falling a step (gone at 0). Six are kept, those furthest let in first (a new one
    // before a leaving one alike): where all six are full a leaving wall keeps its place over a new one not yet shown,
    // which waits for it to let go; one wall gives way to the other over the gatherings rather than in a frame.
    if (!steady) {
      var cand: array<u32, 12>;
      var candA: array<u32, 12>;
      var nc = 0u;
      for (var c = 0u; c < TOUCH_N; c++) {
        if (best[c] == NONE) { continue; }
        var age = select(TOUCH_AGE_MAX, 0u, mine);
        for (var q = 0u; q < TOUCH_N; q++) {
          let pt = prevT[q];
          if (pt != NONE && (pt & TOUCH_IDX) == best[c]) { age = min((pt >> 28u) + 1u, TOUCH_AGE_MAX); }
        }
        cand[nc] = best[c]; candA[nc] = age * 2u + 1u; nc++;
      }
      for (var q = 0u; q < TOUCH_N; q++) {
        let pt = prevT[q];
        let pi = pt & TOUCH_IDX;
        let pa = pt >> 28u;
        if (pt == NONE || pa <= 1u || pi >= arrayLength(&parts)) { continue; }
        var kept = false;
        for (var c = 0u; c < TOUCH_N; c++) { kept = kept || best[c] == pi; }
        if (kept) { continue; }
        cand[nc] = pi | TOUCH_LEAVING; candA[nc] = (pa - 1u) * 2u; nc++;
      }
      for (var c = 0u; c < TOUCH_N; c++) {
        // the one let in furthest of those left (its rank: age, a new one ahead of a leaving one of the same age)
        var bi = 12u;
        var ba = 0u;
        for (var e = 0u; e < nc; e++) { if (cand[e] != NONE && (bi == 12u || candA[e] > ba)) { bi = e; ba = candA[e]; } }
        var t = NONE;
        if (bi < 12u) { t = cand[bi] | ((candA[bi] >> 1u) << 28u); cand[bi] = NONE; }
        touch[slot * TOUCH_N + c] = t;
      }
    }

    let simNow = bitcast<f32>(views.grid.w);
    // (the genome and the record read through pointers, field by field where used: copied whole, their 86 words were
    // held through the whole of what follows, most of this kernel's registers on a phone)
    let g = &genomes[p.kind];
    let radius = 0.085 * si;
    var dt = now - was.time;
    if (dt < 0.0) { dt += SIM_WRAP; } // real time reaches the GPU modulo SIM_WRAP too

    var bend = vec2f(0.0);
    var bend2 = vec2f(0.0);
    var squash = vec2f(0.0);
    var rate = vec2f(0.0);
    var pear = vec2f(0.0);
    var pearV = vec2f(0.0);
    var visOff = vec2f(0.0);
    var visVel = vec2f(0.0);
    var vel = p.vel;
    var rawVel = p.vel;
    var face = vel / max(length(vel), 1e-6);
    if (dot(vel, vel) < 1e-12) { let a = renderHash(p.id) * TAU; face = vec2f(cos(a), sin(a)); }
    var faceOmega = 0.0;
    var paceEased = 1.0 - exp(-(length(vel) / max(radius, 1e-4)) * 0.25);
    var mealCol = 0u;
    var actInfo = 0u;
    var actAge = 0.0;
    var actDur = 0.0;
    var actTarget = vec2f(0.0);
    // (on a birth tick y holds the child's energy instead)
    let it = intent[i];
    let birth = (it.x & 3u) == 2u;
    var pack = select(bitcast<f32>(it.y), 0.0, birth);
    let bonded = it.z != NONE || it.w != NONE;
    // Species viscoelastic compliance: soft naked cells deform richly; calcified shells and plant walls are tauter
    let compliance = clamp(1.0 - 0.72 * min(g.calcify, 1.0) - 0.22 * clamp(g.photo, 0.0, 1.0), 0.18, 1.15);
    // (a record half a second old or more is from when it was last in view; a slow frame rate, a big
    // world at 1x at 10 fps or less, still carries it: started afresh each frame, every cell would face
    // its raw velocity, flicking every way)
    if (was.id == p.id && dt < 0.5) {
      mealCol = was.mealCol;
      actInfo = was.actInfo;
      let aT = unpack2x16float(was.actTime);
      actAge = aT.x;
      actDur = aT.y;
      actTarget = was.actTarget;
      bend = unpack2x16float(was.bend);
      bend2 = unpack2x16float(was.bend2);
      squash = unpack2x16float(was.squash);
      rate = unpack2x16float(was.rate);
      pear = unpack2x16float(was.pear);
      pearV = unpack2x16float(was.pearV);
      visOff = unpack2x16float(was.visOff);
      visVel = unpack2x16float(was.visVel);
      face = unpack2x16float(was.face);
      let fw = unpack2x16float(was.faceW);
      faceOmega = fw.x;
      paceEased = fw.y;
      // the springs of its shape keep the world's pace (dtA: real time at the cells' motion's rate, Engine._animTick:
      // none while paused, so a paused cell holds its pose); whether a record is fresh stays in real time (dt)
      // (no faster than real time: sped up with the world, the springs ring 2-4x as fast, a crowd's cells quivering; at
      // most 0.5 s, fifteen substeps of 1/30)
      let dtA = min(dt * min(bitcast<f32>(views.count[0].z), 1.0), 0.5);
      if (dtA > 0.0) {
        pack = select(mix(was.pack, pack, 1.0 - exp(-dtA / 0.3)), was.pack, birth);
        let prev = unpack2x16float(was.vel);
        let prevRaw = unpack2x16float(was.rawVel);
        // (eased over 0.065 s of the world's time, and at least 0.15 s of real time: a crowd's pushes swap a
        // cell's velocity every tick, which at 2x and faster the frames show each one of; the heading, bends and knocks
        // below follow this, so a jostled cell no longer wags)
        vel = mix(prev, p.vel, 1.0 - exp(-min(dtA / 0.065, dt / 0.15)));
        let speed = length(vel);
        let speedR = speed / max(radius, 1e-4);
        let targetPace = 1.0 - exp(-speedR * 0.25);
        paceEased = mix(paceEased, targetPace, 1.0 - exp(-dtA / 0.11));

        // Second-order angular spring for heading: smooth rotational inertia with organic follow-through
        let faceAng0 = atan2z(face.y, face.x);
        var aimAng = atan2z(vel.y, vel.x);
        var turnDrive = smoothstep(0.15, 1.4, speedR);
        // Active feeding/predation/scavenging physically orients the cell's body toward its target
        let aMode = actInfo & 15u;
        if (aMode >= 1u && aMode <= 4u && actDur > 0.01 && actAge < actDur * 0.72) {
          var dAct = actTarget - p.pos;
          dAct -= world * round(dAct / world);
          let dLen = length(dAct);
          if (dLen > 1e-4 && dLen < 4.5 * radius + 0.5) {
            aimAng = atan2z(dAct.y, dAct.x);
            turnDrive = max(turnDrive, 0.92);
          }
        }
        // Natural angular stiffness scales smoothly with swimming pace so resting cells don't spin from jitter
        let angK = mix(18.0, 140.0, turnDrive);
        let angC = 2.0 * 0.78 * sqrt(angK);
        // Unsmoothed velocity impulse catches crisp bounces, knocks and sudden target reversals
        let dvRaw = (p.vel - prevRaw) / max(radius, 1e-4);
        let dvSmooth = (vel - prev) / (dtA * max(radius, 1e-4));
        // (a raw knock counts only where the cell is not crowded: among others its velocity rattles every tick)
        let rawShare = 0.45 * (1.0 - smoothstep(0.15, 0.45, pack));
        let dv = dvSmooth * (1.0 - rawShare) + (dvRaw / max(dtA, 0.012)) * rawShare;
        let knock = length(dv);
        let axis2 = 2.0 * atan2z(dv.y, dv.x);
        let push = (0.28 * compliance) * (1.0 - exp(-knock / 48.0)) * vec2f(cos(axis2), sin(axis2));
        // Polar n=3 pear/snout mode: flattening against forward impact or stretching on acceleration
        let dvLocal = vec2f(dot(dv, face), dot(dv, vec2f(-face.y, face.x)));
        let pearPush = (0.24 * compliance) * (1.0 - exp(-knock / 55.0)) * (dvLocal / max(knock, 1e-4));

        // Visual position spring follow-through: absorbs sharp 1-tick steering flips into smooth curved arcs
        // (zero lag during steady swimming; disabled for bonded cells so tissue walls never separate)
        let dvWorld = mix(prev - vel, prevRaw - p.vel, rawShare / 0.45);
        let freeK = select(1.0, 0.15, bonded);
        let kick = clamp(length(dvWorld), 0.0, 3.0 * radius / max(dtA, 0.016));
        if (kick > 1e-4 && freeK > 0.0) {
          visVel += (dvWorld / max(length(dvWorld), 1e-6)) * (kick * 0.24 * freeK);
        }

        // Sub-stepped semi-implicit Euler (<= 1/30 s) keeps all second-order springs unconditionally stable
        let subs = min(ceil(dtA * 30.0), 15.0);
        let hs = dtA / subs;
        var ang = faceAng0;
        let velAng = aimAng;
        // (a cell barely moving keeps its heading: a jostled one's velocity points every way, and steered by it, it wagged)
        let angDriveK = angK * (0.04 + 0.96 * turnDrive);
        let followScale = 0.45 / max(speedR, 0.4) * smoothstep(0.35, 1.8, speedR);
        let vMax = 0.28 * radius * freeK;
        // Per-cell viscoelastic tempo: some cells flex/rebound more languidly while others snap back briskly
        let spFreq = 1.0 / mix(0.78, 1.32, renderHash(p.id ^ g.serial));
        let spFreq2 = spFreq * spFreq;
        let bendStiff = mix(72.0, 115.0, 1.0 - clamp(compliance, 0.0, 1.0)) * spFreq2;
        let squashStiff = mix(185.0, 320.0, 1.0 - clamp(compliance, 0.0, 1.0)) * spFreq2;
        let squashDamp = mix(5.8, 11.5, 1.0 - clamp(compliance, 0.0, 1.0)) * spFreq;
        let pearStiff = mix(150.0, 260.0, 1.0 - clamp(compliance, 0.0, 1.0)) * spFreq2;
        let pearDamp = mix(6.8, 12.0, 1.0 - clamp(compliance, 0.0, 1.0)) * spFreq;
        for (var ks = 0.0; ks < subs; ks += 1.0) {
          var sw = velAng - ang;
          sw -= TAU * round(sw / TAU);
          faceOmega += (sw * angDriveK * spFreq2 - faceOmega * angC * spFreq) * hs;
          faceOmega = clamp(faceOmega, -14.0, 14.0);
          ang += faceOmega * hs;

          // Anterior bend driven by angular turn rate / speed; posterior bend lags on a softer spring -> S-wave!
          let follow = clamp(faceOmega * followScale, -0.55, 0.55);
          bend.y += ((follow - bend.x) * bendStiff - bend.y * (5.2 * spFreq)) * hs;
          bend.x = clamp(bend.x + bend.y * hs, -0.68, 0.68);
          bend2.y += ((bend.x * 0.92 - bend2.x) * (64.0 * spFreq2) - bend2.y * (4.8 * spFreq)) * hs;
          bend2.x = clamp(bend2.x + bend2.y * hs, -0.68, 0.68);

          // Viscoelastic n=2 squash/stretch oscillator
          rate += ((push - squash) * squashStiff - rate * squashDamp) * hs;
          squash += rate * hs;
          let amount = length(squash);
          if (amount > 0.38) { squash *= 0.38 / amount; }

          // Viscoelastic n=3 pear/asymmetry oscillator
          pearV += ((pearPush - pear) * pearStiff - pearV * pearDamp) * hs;
          pear += pearV * hs;
          let pAmt = length(pear);
          if (pAmt > 0.32) { pear *= 0.32 / pAmt; }

          // Critically-damped visual position follow-through spring (omega0 = 24, zeta = 0.94)
          visVel += (-576.0 * visOff - 45.0 * visVel) * hs;
          visOff += visVel * hs;
          let vLen = length(visOff);
          if (vLen > vMax && vLen > 1e-6) { visOff *= vMax / vLen; }
        }
        face = vec2f(cos(ang), sin(ang));
      } else {
        pack = was.pack;
        vel = unpack2x16float(was.vel);
        rawVel = unpack2x16float(was.rawVel);
      }
    }

    // What has just happened to it, read from how it changed since it was last seen (in sim time).
    let same = was.id == p.id;
    var sdt = 1e3;
    // (the moment drawn may step back a little, where drawing in between begins or ends: none, not a wrap's whole clock)
    if (same) { sdt = simNow - was.simT; if (sdt < -0.5 * SIM_WRAP) { sdt += SIM_WRAP; } sdt = max(sdt, 0.0); }
    // seen a moment ago (not a record from when it was last in view)
    let recent = same && dt < 0.5;
    let full = p.energy / max(g.reproE, 0.01);
    let cause = p.info & 15u;
    // a newborn is one seen since its birth (a cell woken from a cyst has a cause of its own, WOKE)
    // (life sparked from silt is born too, of a species new to the world)
    let bDur = birthDur(p.id);
    let cTempo = cellTempo(p.id);
    var born = (cause == 9u || cause == 8u) && p.age < bDur;
    var novel = cause == 8u && p.age < NOVEL_T;
    if (same) { born = born && (was.look & LOOK_BORN) != 0u; novel = (was.look & LOOK_NOVEL) != 0u && p.age < NOVEL_T; }
    var fed = full;
    var sleep = select(0.0, 1.0, cause == CYST);
    var ev = vec2f(99.0);
    var markSize = 0.0;
    var biteAt = 0u;
    var shift = vec2f(0.0);
    // the energy kept as last seen: a drop a bite or a birth makes, seen without searching, is left for the next
    // frame, which searches, to judge with contacts of its own (a newborn is never among the frame before's)
    var seenE = p.energy;
    // the nearest newborn of its kind it touches (perhaps its own daughter), the nearest stranger, and tissue kin weight
    var young = NONE;
    var stranger = NONE;
    var kinW = 0.0;
    for (var c = 0u; c < TOUCH_N; c++) {
      let j = best[c];
      if (j == NONE) { break; }
      let q = parts[j];
      if (q.kind < FIRST_LIFE) { continue; }
      if (q.kind == p.kind) {
        if (young == NONE && (q.info & 15u) == 9u && q.age < 0.25) { young = j; }
        var d = q.pos - p.pos;
        d -= world * round(d / world);
        let sq = g.size * (1.0 - 0.12 * f32(roleOf(q.info)));
        kinW += 1.0 - smoothstep(0.85, 1.2, length(d) / (0.085 * (si + sq)));
      } else {
        let qg = &genomes[q.kind];
        if (g.serial == qg.serial || g.parent == qg.serial || qg.parent == g.serial) {
          if (young == NONE && (q.info & 15u) == 9u && q.age < 0.25) { young = j; }
        } else if (stranger == NONE) {
          stranger = j;
        }
      }
    }
    if (same) {
      let e = unpack2x16float(was.ev);
      ev = min(e + vec2f(sdt), vec2f(99.0));
      let sl = unpack2x16float(was.sleep);
      markSize = sl.y;
      biteAt = (was.look >> 13u) & 255u;
      if (recent) {
        let f0 = unpack2x16float(was.fed);
        fed = mix(f0.x, full, 1.0 - exp(-sdt / 0.4));
        // curling up or waking takes SLEEP_T * cTempo
        sleep = clamp(sl.x + clamp(sleep - sl.x, -1.0, 1.0) * sdt / (SLEEP_T * cTempo), 0.0, 1.0);
        let dE = p.energy - f0.y;
        let judge = search || dE >= -min(${f(0.6 * DEFAULT_K.bite)}, 0.2 * g.reproE);
        if (!judge) { seenE = f0.y; }
        // its wound heals steadily (slower or brisker per cell)
        markSize = max(0.0, markSize - sdt / (BITE_T * cTempo));
        // a producer that lost a bite's worth at once was bitten (not by giving birth): the wound in its
        // side, toward whoever bit it, deepens at once. A grazer biting again and again keeps it open
        // (and turns it toward where it now bites from) rather than starting it afresh, and only a fresh
        // wound makes it flinch.
        if (judge && dE < -${f(0.6 * DEFAULT_K.bite)} && g.photo > 0.4 && young == NONE) {
          let was = f32(biteAt) / 256.0 * TAU;
          var toward = select(renderHash(p.id) * TAU, was, markSize > 0.0);
          if (stranger != NONE) { var d = parts[stranger].pos - p.pos; d -= world * round(d / world); toward = atan2z(d.y, d.x); }
          let bitten = clamp(-dE / ${f(DEFAULT_K.bite)}, 0.5, 1.0);
          let v = vec2f(cos(was), sin(was)) * markSize + vec2f(cos(toward), sin(toward)) * 0.6 * bitten;
          toward = atan2z(v.y, v.x);
          biteAt = u32(fract(toward / TAU) * 256.0) & 255u;
          rate += 5.0 * (1.0 - markSize) * vec2f(cos(2.0 * toward), sin(2.0 * toward));
          markSize = min(1.0, markSize + 0.6 * bitten);
          ev.x = 0.0;
        }
        // an animal that gained a meal's worth at once: a gulp, lunging forward
        if (dE > max(0.2, 0.1 * g.reproE) && g.photo <= 0.4) {
          ev.y = 0.0;
          let a = atan2z(face.y, face.x);
          rate -= 6.0 * vec2f(cos(2.0 * a), sin(2.0 * a));
        }
        // a mother whose daughter has just budded off is drawn out toward her
        if (judge && dE < -0.2 * g.reproE && young != NONE && !born) {
          var d = parts[young].pos - p.pos;
          d -= world * round(d / world);
          let a = atan2z(d.y, d.x);
          rate -= 4.0 * vec2f(cos(2.0 * a), sin(2.0 * a));
        }
      }
    }
    // A newborn is drawn budding from its mother (the nearest of its kind it touches; a mutant's, the
    // nearest of the species she came from): it starts small, just within her rim, and moves out to
    // where it is as it grows. A mutant, first seen beside a cell of her mother's species and none of
    // her own, is a new species.
    if (born) {
      var mother = NONE;
      var kinFound = false;
      // (seen budding a moment ago, its mother is the one of its kind it touches that its shift points to, not whichever
      // is nearest this frame: a newborn among several of its kind was drawn budding from one, then another)
      let wasBud = same && recent && (was.look & LOOK_BORN) != 0u;
      let wasShift = unpack2x16float(was.shift);
      var fit = 1e9;
      for (var c = 0u; c < TOUCH_N; c++) {
        let j = best[c];
        if (j == NONE) { break; }
        let m = parts[j];
        if (m.kind < FIRST_LIFE || ((m.info & 15u) == 9u && m.age < p.age)) { continue; }
        if (m.kind == p.kind) {
          var dm = m.pos - p.pos;
          dm -= world * round(dm / world);
          let e = select(f32(c), 1.0 - dot(dirz(dm), dirz(wasShift)) + f32(c) * 1e-4, wasBud && dot(wasShift, wasShift) > 1e-8);
          if (!kinFound || e < fit) { mother = j; fit = e; }
          kinFound = true;
          if (!wasBud) { break; }
          continue;
        }
        if (!kinFound && mother == NONE && genomes[m.kind].serial == g.parent) { mother = j; }
      }
      // and first among its contacts, so vsPoint's neck (the first of its kind it finds) joins it to the same cell
      if (mother != NONE) {
        let base = slot * TOUCH_N;
        for (var c = 1u; c < TOUCH_N; c++) {
          let t = touch[base + c];
          if (t != NONE && (t & TOUCH_IDX) == mother) { touch[base + c] = touch[base]; touch[base] = t; break; }
        }
      }
      var shiftT = vec2f(0.0);
      var haveT = false;
      if (mother != NONE) {
        let m = parts[mother];
        var d = m.pos - p.pos;
        d -= world * round(d / world);
        let dist = length(d);
        let inner = 0.7 * 0.085 * drawnSize(m);
        if (dist > inner && dist < 4.0 * radius + 2.0 * inner) { shiftT = d / dist * (dist - inner) * (1.0 - budGrowth(p.age, bDur)); haveT = true; }
        if (!same && !kinFound && cause == 9u) { novel = true; }
      }
      shift = shiftT;
      // Seen budding a moment ago: its shift carries on rather than jumping. A frame that finds no mother keeps the shift
      // it had, shrinking as the bud grows (it was set to nothing, and the newborn snapped out to where it lies and back);
      // a mother found anew (the nearest of its kind it touches is another) is eased to over 0.06 s of the motion's clock
      if (same && recent && (was.look & LOOK_BORN) != 0u) {
        let grown = 1.0 - budGrowth(p.age, bDur);
        let before = 1.0 - budGrowth(max(p.age - sdt, 0.0), bDur);
        let held = unpack2x16float(was.shift) * clamp(grown / max(before, 1e-3), 0.0, 1.0);
        let dtS = min(dt * bitcast<f32>(views.count[0].z), 0.5);
        shift = mix(held, select(held, shiftT, haveT), 1.0 - exp(-dtS / 0.06));
      }
    }
    let look = p.kind | (roleOf(p.info) << 10u) | select(0u, LOOK_BORN, born) | (biteAt << 13u) | select(0u, LOOK_NOVEL, novel);
    // a torn jelly's cell (not a tree's, whose bits these are its order's), till it grows jelly again: where it was when
    // first seen torn, kept, so its jelly's remnant stays where the jelly burst while its cells spill (jellyAnchor).
    // For intact jelly cells, store their Lagrangian material anchor encoded <= -2.0 so jelly texture & debris move
    // with the organism (and newly-seen kin inherit the colony's exact reference frame) without colliding with torn >= 0.
    var anchor = vec2f(-1.0);
    let isJellySp = g.dev.x < 0x80000000u && g.tail.w >= 0.5 && g.photo > 0.55;
    if (isJellySp && (p.info & JELLY_TORN) != 0u && genOf(p.info) < TEAR_HEAL) {
      // (held where it was through the burst's surge, while cells are thrown out; then carried as its cell goes, with
      // the water, so the remnant is not left behind)
      let surging = genOf(p.info) < ${tearCount(TEAR_CLOCK.surge)}u;
      let carried = was.anchor + select(p.vel * clamp(simNow - was.simT, 0.0, 0.5), vec2f(0.0), surging);
      anchor = select(p.pos, carried - world * floor(carried / world), same && was.anchor.x >= 0.0);
    } else if (isJellySp && g.adhesion > ${f(DEFAULT_K.adhMin)}) {
      if (same && was.anchor.x <= -1.5) {
        anchor = was.anchor;
      } else {
        var p0 = p.pos - world * floor(p.pos / world);
        // Inherit reference displacement from any bonded or nearby kin already tracked in sway
        let it = intent[i];
        for (var k = 0u; k < 2u + TOUCH_N; k++) {
          let pj = select(best[k - 2u], select(it.w, it.z, k == 0u), k < 2u);
          if (pj == NONE) { if (k >= 2u) { break; } continue; }
          if (pj >= arrayLength(&parts)) { continue; }
          let qp = parts[pj];
          if (qp.kind != p.kind) { continue; }
          let qs = heldSlot(qp.id);
          if (qs == NONE) { continue; }
          let qAnchor = sway[qs].anchor;
          if (qAnchor.x <= -1.5) {
            let qp0 = -qAnchor - vec2f(2.0);
            var qd = qp.pos - qp0;
            qd -= world * round(qd / world);
            p0 = p.pos - qd;
            p0 -= world * floor(p0 / world);
            break;
          }
        }
        anchor = -(p0 + vec2f(2.0));
      }
    }
    if (same && actInfo != 0u) {
      actAge = min(actAge + max(sdt, 0.0), 10.0);
      if (actDur <= 0.01 || actAge >= actDur) { actInfo = 0u; actAge = 0.0; actDur = 0.0; }
    } else if (!same) {
      actInfo = 0u; actAge = 0.0; actDur = 0.0; actTarget = vec2f(0.0);
    }
    // How far it is drawn as tissue (vsPoint's tile.x, times its species' tightness): kinW computed in the contact loop above.
    let tightT = min(kinW, 1.0);
    let dtE = min(dt * bitcast<f32>(views.count[0].z), 0.5);
    let tight = select(tightT, mix(unpack2x16float(was.ease).x, tightT, 1.0 - exp(-dtE / 0.2)), same && recent && !born);
    sway[slot] = Sway(p.id, pack2x16float(vel), pack2x16float(bend), now,
      pack2x16float(squash), pack2x16float(rate), pack2x16float(face), pack,
      look, simNow, pack2x16float(vec2f(fed, seenE)), pack2x16float(shift),
      pack2x16float(ev), pack2x16float(vec2f(sleep, markSize)), anchor,
      pack2x16float(rawVel), pack2x16float(vec2f(faceOmega, paceEased)), pack2x16float(bend2),
      pack2x16float(pear), pack2x16float(pearV), pack2x16float(visOff), pack2x16float(visVel), mealCol,
      actInfo, pack2x16float(vec2f(actAge, actDur)), actTarget, pack2x16float(vec2f(tight, 0.0)));
  }
}

`;

// Coarse steps and sub-tick frames drawn in between (docs/fast-forward.md). A step leaves each particle's start in
// sortedFull[i] and its end in parts[i] (lifeMain writes one from the other, slot for slot), so a frame between steps
// can draw the world part way along using flow-compensated quadratic/Hermite velocity tangents: lerpApply keeps each
// end in endPos and moves parts to P(alpha); lerpRestore puts the ends back before anything steps or reads the world.
export const LERP_WGSL = /* wgsl */ `
struct Particle { pos: vec2f, vel: vec2f, kind: u32, energy: f32, age: f32, id: u32, col: u32, info: u32 };
// (views: the main view's and the close-up's, each its center and half-extent in world units with a margin; a particle
// outside both is left at its step's end, its endPos marked unmoved (x below 0), so lerpRestore leaves it be: a world of
// 4M moved whole, to show a few thousand of it, cost 1.6 ms a frame on an RTX 4070 Ti)
struct LerpU { n: u32, alpha: f32, w: f32, h: f32, nBack: u32, dt: f32, p1: u32, p2: u32, views: array<vec4f, 2> };
@group(0) @binding(0) var<uniform> u: LerpU;
@group(0) @binding(1) var<storage, read_write> parts: array<Particle>;
@group(0) @binding(2) var<storage, read> start: array<Particle>;
@group(0) @binding(3) var<storage, read_write> endPos: array<vec2f>;
@compute @workgroup_size(256)
fn lerpApply(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= u.n) { return; }
  let end = parts[i].pos;
  let world = vec2f(u.w, u.h);
  var seen = false;
  for (var k = 0u; k < 2u; k++) {
    var o = end - u.views[k].xy;
    o -= world * round(o / world);
    seen = seen || all(abs(o) <= u.views[k].zw);
  }
  if (!seen) { endPos[i] = vec2f(-1.0); return; }
  endPos[i] = end;
  let p = parts[i];
  let q = start[i];
  if (q.id != p.id) { return; }
  var disp = p.pos - q.pos;
  disp -= world * round(disp / world);
  // (a jump of a whole cell or more is a birth or a wrap, not motion)
  let d2 = dot(disp, disp);
  if (d2 > 0.25) { return; }
  let a = u.alpha;
  // Flow-compensated Hermite curve: P(a) = P0 + a*disp + 0.5*a*(1-a)*(V0 - V1)*dt.
  // Exact for constant acceleration + steady water current, C1 across step boundaries, clamped against collision snaps.
  var dv = (q.vel - p.vel) * u.dt;
  let dvLen = length(dv);
  let maxArc = 0.65 * sqrt(d2);
  if (dvLen > maxArc && dvLen > 1e-6) { dv *= maxArc / dvLen; }
  let x = q.pos + disp * a + dv * (0.5 * a * (1.0 - a));
  parts[i].pos = x - world * floor(x / world);
}
@compute @workgroup_size(256)
fn lerpRestore(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= u.nBack) { return; }
  let e = endPos[i];
  if (e.x >= 0.0) { parts[i].pos = e; }
}
`;

// The focus buffer (binding 5 of the draws, Engine.setFocus): the focused species' bits (MAXK / 32 words), then up to
// FOCUS_MAX members' ids; then, from BOND_SP_AT, each species' bonds' kind (bondSp in DRAW_WGSL), kept there because a
// binding of its own would take vsPoint past the ten storage buffers a stage gets
export const FOCUS_MAX = 65536;
export const BOND_SP_AT = MAXK / 32 + FOCUS_MAX;

// the pixels a world unit from which a jelly envelope's hull shows (fsJellyRim; Engine._jellyField draws no field nearer)
export const JELLY_FROM = 20;

export const DRAW_WGSL = 'diagnostic(off, derivative_uniformity);\n' + COMMON + ANIM_WGSL + /* wgsl */ `
// Unresolved views use the cheap sprite profile; resolved cells share one outline path.
struct View {
  cam: vec2f, world: vec2f, res: vec2f,
  ppu: f32, pointSize: f32, pointGain: f32, lineGain: f32,
  linkR: f32, time: f32, selId: u32, matterGain: f32,
  focusOn: u32, roleMask: u32, stateMode: u32, mute: f32,
  memberKind: u32, memberN: u32,
  // 0: draw every cell as its distant sprite at any zoom (no resolved anatomy, bonds stay lines)
  detail: u32,
  // 1: the draw covers only the grid rows in view (segs, CULL_WGSL); instances map through cullIndex
  culled: u32,
  // sprites no larger than this radius in pixels are splatted (splatMain), not drawn as quads; 0: none; below 0:
  // none, the sprites sized once and listed (listMain)
  splat: f32,
  // the adhesion where bodies start to close into tissue (K.tightFrom; with tightSpan, the run's tunables, as the
  // simulation's tissue has them, where whether a species bonds at all is the defaults' adhMin, as in COMMON)
  tightFrom: f32,
  // the pool (docs/catastrophes.md): its water level, to show cells stranded
  // flags: 1 where the world's light shows (the main view, the loupe; not in views shown unlit, the close-up and the stone
  // cache); 2 where the main view's cells are listed for two pipelines only, the others not compiled yet (pointPrep);
  // the high 16 bits where the scene keeps trails (the main view's), a frame's share of them, 1 - trails, in
  // 65535ths (fsPointLive)
  level: f32, flags: u32,
  // the radius in pixels from which listMain gives a cell a pipeline that draws its insides (12; past any cell's when
  // the tuner leaves insides out, Engine.fx.interiors, a new species' sparkle still drawn full); below 0, a view
  // whose cells are drawn twice without listMain (the loupe's and the live close-up's with insides left out: vsPoint)
  interiorFrom: f32,
  // how much more adhesion than tightFrom makes tissue through and through (K.tightSpan)
  tightSpan: f32,
  // the world's light as the composite shows it (sceneLit), for silt's sparkle: the Tide's waves and phases, x the
  // season, y the open water's light, z the sky's, w the light's clock; the hand's lamp
  tide: array<vec4f, 4>,
  tidePh: vec4f,
  sun: vec4f,
  lamp: vec4f,
  // grains crumbling (crumbleAt): the stone cache's last eight lightings, newest first, a pair each: how long ago in
  // sim time it was drawn (a grain worn away since is still shown whole in it) and lit; unused ones 1e9; the first
  // below 0 where stone is drawn every frame
  crumble: array<vec4f, 4>,
  // bonds (docs/look.md, Bonds): the kind every bond is drawn as (K.bondLook: 0..7, BOND_*; below 0 each species'
  // own, bondKind); a jelly envelope's field's frame stamp (never 0) and its tiles across (Engine._jellyField, which
  // writes them)
  bond: f32,
  jellyStamp: u32,
  jellyCols: u32,
  // the simulation clock's wraps (SIM_CLOCK) so far, as the simulation's sim.wraps.x (stalkFold)
  wraps: u32,
  // the needle pressed into the water (the hand's Hand.needle: its point, its shaft in the water; zero when not pressed),
  // where a jelly opens about it (vsJellyField)
  needle: vec4f,
  // the simulation's clock (sim.time) at the last step's end, and the moment drawn against it (0 or less: drawn between
  // steps), for a jelly's burst drawn smoothly between its clock's counts (tearDrawn)
  simT: f32, shownLag: f32,
  // the cells' own motion's clock (Engine._animTick): their shapes' flow, insides, cilia and bonds' streaming keep the
  // world's pace on it (still while paused, up to 4x); view.time stays the real time (pulses, freshness, dither)
  anim: f32,
  // the moment drawn on the records' clock (contactGather's simNow: simTime + shownLag, modulo SIM_WRAP), so a record's
  // simT can be read against it (eatenOf)
  simRec: f32,
};
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
@group(0) @binding(2) var<storage, read> genomes: array<Genome>;
@group(0) @binding(3) var<storage, read> intent: array<vec4u>;
@group(0) @binding(4) var<storage, read> livingList: array<u32>;
@group(0) @binding(5) var<storage, read> focus: array<u32>;
// Bonds other cells keep to each cell: a count, then up to four of their indices (INBOND_WGSL).
@group(0) @binding(6) var<storage, read> bondsIn: array<u32>;
@group(0) @binding(7) var<storage, read> stoneList: array<u32>;
// The living cells each cell presses against (INBOND_WGSL contactGather).
@group(0) @binding(8) var<storage, read> touch: array<u32>;
// Each cell's bend along its path and squash from knocks (INBOND_WGSL contactGather), by ID.
@group(0) @binding(9) var<storage, read> sway: array<Sway>;
${SWAY_SLOTS}
// The slot holding this cell's record, if either does (else NONE).
fn swaySlotOf(id: u32) -> u32 {
  let n = arrayLength(&sway);
  let a = id % n;
  if (sway[a].id == id) { return a; }
  let b = swaySlot2(id, n);
  if (sway[b].id == id) { return b; }
  return NONE;
}
// The slot holding this cell's record, if either does (else the first).
fn swayAt(id: u32) -> Sway {
  let n = arrayLength(&sway);
  let st = sway[id % n];
  if (st.id == id) { return st; }
  return sway[swaySlot2(id, n)];
}
fn swayFresh(st: Sway, id: u32) -> bool {
  return st.id == id && abs(fract((view.time - st.time) / SIM_WRAP + 0.5) - 0.5) * SIM_WRAP <= 0.2;
}
// The water's temperature per grid cell (heatMain), for how heat shows on a cell.
@group(0) @binding(11) var<storage, read> heatField: array<f32>;
${shownWater('view.world')}@group(0) @binding(12) var<storage, read> segs: array<vec2u>;
// the splatted sprites' light and coverage per pixel (r, g, b, SPRITE_COVER a, then the living's light alone), in
// 1/SPLAT_FIX units
@group(0) @binding(13) var<storage, read_write> splatW: array<atomic<u32>>;
@group(0) @binding(14) var<storage, read> splatR: array<u32>;
// the particles in view too large to splat, for the points' draw: indirect arguments, then indices
@group(0) @binding(15) var<storage, read_write> quadW: array<atomic<u32>>;
@group(0) @binding(16) var<storage, read> quadR: array<u32>;
// the band of depth (cobbleZ, or a framboid's or the selected grain's) a stone draw takes: the grains are drawn a band
// at a time from the top of the pile down (engine _drawStone), so what lies under a grain already drawn is rejected
// by its depth before it is shaded
@group(0) @binding(17) var<uniform> stoneBand: vec4f;
const SPLAT_FIX = 4096.0;
// A distant sprite's coverage per unit of its profile, written to alpha like a resolved cell's, so
// where sprites pile up (a packed mat, a small view far out, trails) their light averages instead of
// summing to white. A lone sprite's peak (the compact profile's 1/0.7225) stays just under 1.
const SPRITE_COVER = 0.7;
// how much brighter a newborn (or a cell waking from a cyst) flashes when seen from afar, at its first moment, fading
// over 0.4 s (spriteOf; up close it is seen budding instead). Kept low: at 2.5 every bud in a mat flared toward an
// HDR display's peak, louder than the light's own highlights (tools/anim/farfilm.mjs films builds side by side).
const BIRTH_FLASH = 1.2;
var<workgroup> quadN: atomic<u32>;
var<workgroup> quadBase: u32;

// The particle a culled draw's instance ii stands for: the last segment that starts at or before it.
fn cullIndex(ii: u32) -> u32 {
  var lo = 1u;
  var hi = segs[0].x + 1u;
  while (hi - lo > 1u) {
    let mid = (lo + hi) / 2u;
    if (segs[mid].y <= ii) { lo = mid; } else { hi = mid; }
  }
  return segs[lo].x + ii - segs[lo].y;
}
// the particle a point's instance draws, and the cell a bond's instance draws (living, unless culled)
// false: the point pipelines for cells drawn too small for their insides (under interiorLOD's 12 pixels) and not
// sparkling as a new species (listMain's plain list), and for every cell with insides left out (the lean one): without
// the code for either, its registers leave more pixels in flight (an M1, cells about 10 pixels across: 0.5 ms of the
// scene's 4.9)
override INTERIOR: bool = true;
// false: the point pipelines without the fused necks to bond partners and buds (vsPoint gathers none). On an M1 the
// partners' code alone held the scene's fragments to 12.6% occupancy, whether or not a cell had partners: a 32k world
// at 80 pixels a unit drew its cells in about 15 ms with it, 9.5 without (docs/performance.md, 2026-11-13). listMain
// gives them the cells that draw no neck, or none wider than a pixel: those under 12 pixels (a bond's neck changes the
// outline by at most a quarter of its blend, 0.03 of the radius), and tissue's (fill, tile.x over a half, meets its
// partners at shared walls, never a neck); never a newborn budding (a bud's neck is drawn whole from its side).
override NECKS: bool = true;
// Which precomputed point-record draw list vsPointRec reads (0 big, 1 tiny, 2..4 S-arch, 5..7 L-arch, 8..10 Neck-arch).
override REC_LIST: u32 = 0u;
// Lossless compile-time detail tier matching cellColor's existing radius gates (3 full, 2 <= 22 px, 0 < 7.5 px).
override DETAIL_TIER: u32 = 3u;
// false when pointPrep confirmed the cell has no ghost, active interaction, bite wound, novel sparkle, fresh meal or newborn glow.
override SPECIAL_FX: bool = true;
// true when the cell may have a living producer bite wound (without ghost, active interaction, meal, or neck overhead).
override BITE_FX: bool = true;
// Lossless compile-time interior architecture specialization (0: granular/jewel 0,1; 1: lobes/lipid/hyaline 2,3,5; 2: flow/foam 4,6; 3: all).
override ARCH_MODE: u32 = 3u;
// the plain pipeline (neither insides nor necks), whose cells listMain keeps under PLAIN_UNTIL: what a cell shows only
// larger (fineLOD's hairs, tail and teeth) is left out of it. (A function, not an override initialized from the
// other two: Safari cannot evaluate an override's initializer that names other overrides, "Failed to evaluate
// override value"; both are pipeline constants, so the compiler folds it all the same.)
fn small() -> bool { return (!INTERIOR && !NECKS) || DETAIL_TIER < 3u; }
fn allowMatter() -> bool { return DETAIL_TIER == 0u || SPECIAL_FX; }
// the quad list header (QUAD_HEAD words): 13 indirect draw arg slots (overflow, 11 rec lists, calc)
// plus listMain's prep counters [prepFullN, prepBareN, recTotal, 0].
const QUAD_HEAD = ${QUAD_HEAD}u;
const POINT_REC_MAX = ${POINT_REC_MAX}u;
// listMain's slim sprites up to this radius in pixels, past vsPoint's 2.8: to 3.1 a cell's shape is under 3% of how it
// is drawn (detailLOD) and the step unseen, while the resolved path's pixels for it cost the view of the whole world a
// tenth of its scene pass (most of its quads are cells just past 2.8; docs/performance.md)
const SPRITE_UNTIL = 3.1;
// listMain's plain pipeline up to this radius in pixels (not budding or sparkling): it draws the granules as the
// insides' pipelines would (only their kinds, vesicles and blobs, ease in past it), and a bond's neck changes the
// outline by under a pixel (0.03 of the radius)
const PLAIN_UNTIL = 24.0;
fn pointAt(ii: u32) -> u32 {
  if (view.splat < 0.0) { return quadR[QUAD_HEAD + ii]; }
  if (view.splat != 0.0) { return quadR[8u + ii]; }
  if (view.culled == 1u) { return cullIndex(ii); }
  return ii;
}
fn calcAt(ii: u32) -> u32 {
  if (view.splat < 0.0) { return quadR[QUAD_HEAD + arrayLength(&parts) - 1u - ii]; }
  if (view.splat != 0.0) { return quadR[8u + ii]; }
  if (view.culled == 1u) { return cullIndex(ii); }
  return ii;
}
fn livingAt(ii: u32) -> u32 { if (view.culled == 1u) { return cullIndex(ii); } return livingList[ii]; }

${focusWGSL}fn isMember(id: u32) -> bool {
  var lo = 0u;
  var hi = view.memberN;
  for (var it = 0u; it < 20u; it++) {
    if (lo >= hi) { break; }
    let mid = (lo + hi) / 2u;
    let v = focus[MAXK / 32u + mid];
    if (v == id) { return true; }
    if (v < id) { lo = mid + 1u; } else { hi = mid; }
  }
  return false;
}
// matter (stone, silt, husks) passes the focus by its kind alone
fn focusMatter(p: Particle) -> bool { return view.focusOn == 0u || kindOn(p.kind); }

fn wrapd(d: vec2f) -> vec2f { return d - view.world * round(d / view.world); }
fn toClip(px: vec2f) -> vec4f { return vec4f(px.x / (view.res.x * 0.5), -px.y / (view.res.y * 0.5), 0.0, 1.0); }

// Radii are in framebuffer pixels: the same LOD works in the main, loupe and specimen views.
fn detailLOD(radius: f32) -> f32 { return smoothstep(2.8, 6.0, radius) * f32(view.detail); }
fn bondLOD(radius: f32) -> f32 { return smoothstep(6.0, 30.0, radius) * f32(view.detail); }
fn interiorLOD(radius: f32) -> f32 { return smoothstep(5.5, 16.0, radius); }
fn fineLOD(radius: f32) -> f32 { return smoothstep(30.0, 65.0, radius); }
fn cellGrain(v: vec2f, id: u32) -> f32 {
  let c = vec2i(floor(v));
  let t = fract(v);
  let w = t * t * (vec2f(3.0) - 2.0 * t);
  let x = bitcast<u32>(c.x) * 1597334677u;
  let y = bitcast<u32>(c.y) * 3812015801u;
  let a = mix(renderHash(x ^ y ^ id), renderHash((x + 1597334677u) ^ y ^ id), w.x);
  let b = mix(renderHash(x ^ (y + 3812015801u) ^ id), renderHash((x + 1597334677u) ^ (y + 3812015801u) ^ id), w.x);
  return mix(a, b, w.y) * 2.0 - 1.0;
}
// Unresolved living cells share a cheap soft profile; matter keeps its old light.
fn spriteFalloff(uv: vec2f, shape: u32) -> f32 {
  let d2 = dot(uv, uv);
  if (d2 >= 1.0) { return 0.0; }
  // A compact unresolved footprint saves fill; the 1/radius² gain keeps its integral.
  if (shape < 12u) {
    let t = max(0.0, 1.0 - d2 / 0.7225);
    return t * t / 0.7225;
  }
  switch (shape) {
    case 12u: { let t = (sqrt(d2) - 0.62) / 0.2; return exp(-t * t); }
    case 13u: {
      let a = abs(uv);
      let t = max(0.0, 1.0 - a.x * a.y * 40.0 - d2 * 0.7);
      return t * t * (1.0 - d2);
    }
    default: { let t = 1.0 - d2; return t * t; }
  }
}
// Integrated distant profiles / pi.
// (a living cell's plan is under 12: its mean is the default's)
const LIVING_MEAN = 0.33333;
fn spriteMean(shape: u32) -> f32 {
  switch (shape) {
    case 12u: { return 0.4369; }
    case 13u: { return 0.0391; }
    default: { return 0.33333; }
  }
}
fn polygonRadius(a: f32, sides: f32, roundness: f32) -> f32 {
  let sector = TAU / sides;
  let th = a - sector * floor(a / sector + 0.5);
  return mix(cos(sector * 0.5) / cos(th), 1.0, roundness);
}
fn localPoint(v: vec2f, dir: vec2f) -> vec2f {
  return vec2f(dot(v, dir), dot(v, vec2f(-dir.y, dir.x)));
}
fn choosePlan(g: Genome, role: u32) -> u32 {
  let gene = (u32(g.shape) + role * 5u) % 12u;
  // Only a minority are trait-biased; every plan remains available to every guild.
  if (renderHash(g.serial ^ g.sig[0].x) > 0.28) { return gene; }
  if (g.calcify > 0.55) { return select(7u, 4u, gene % 2u == 0u); }
  if (g.adhesion > 0.7) { return select(10u, 3u, gene % 2u == 0u); }
  if (g.advect < 0.18 && g.swim < 0.25) { return 9u; }
  if (g.photo > 0.6) { return select(3u, 11u, gene % 2u == 0u); }
  if (g.dFlesh > 0.6) { return select(1u, 2u, gene % 2u == 0u); }
  if (g.swim > 0.6) { return select(5u, 6u, gene % 2u == 0u); }
  return gene;
}
fn choosePlanAt(k: u32, role: u32) -> u32 {
  let g = &genomes[k];
  let gene = (u32(g.shape) + role * 5u) % 12u;
  if (renderHash(g.serial ^ g.sig[0].x) > 0.28) { return gene; }
  if (g.calcify > 0.55) { return select(7u, 4u, gene % 2u == 0u); }
  if (g.adhesion > 0.7) { return select(10u, 3u, gene % 2u == 0u); }
  if (g.advect < 0.18 && g.swim < 0.25) { return 9u; }
  if (g.photo > 0.6) { return select(3u, 11u, gene % 2u == 0u); }
  if (g.dFlesh > 0.6) { return select(1u, 2u, gene % 2u == 0u); }
  if (g.swim > 0.6) { return select(5u, 6u, gene % 2u == 0u); }
  return gene;
}
fn smin(a: f32, b: f32, k: f32) -> f32 {
  let h = max(k - abs(a - b), 0.0) / max(k, 1e-5);
  return min(a, b) - h * h * k * 0.25;
}
fn smax(a: f32, b: f32, k: f32) -> f32 { return -smin(-a, -b, k); }
fn sdSeg(p: vec2f, a: vec2f, b: vec2f) -> f32 {
  let pa = p - a; let ba = b - a;
  let h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
fn facetSD(q: vec2f, radius: f32, sides: f32, rounding: f32, calcify: f32) -> f32 {
  // Soft lipid-bilayer organisms stay lush and smooth; crisp mineral faceting appears only on calcified tests,
  // area-normalized so calcified and soft cells of the same plan preserve identical light.
  let c = smoothstep(0.35, 0.92, calcify);
  if (c < 0.01) { return length(q) - radius; }
  let a = atan2z(q.y, q.x);
  let meanR = mix(0.5 + 0.5 * cos(TAU / (2.0 * sides)), 1.0, rounding);
  let r = mix(1.0, polygonRadius(a + 0.14 * sin(a * 3.0 + 1.7), sides, rounding) / max(meanR, 0.6), c);
  return length(q) - radius * r;
}
// 0: Lobose amoeba — plump wandering pseudopods smoothly bulging from a soft central soma
fn loboseSD(q: vec2f, s: vec2f, time: f32, calcify: f32) -> f32 {
  let a = atan2z(q.y, q.x);
  let lobes = 3.0 + floor(s.x * 3.0);
  let ph = s.y * TAU + time * 0.23;
  // Asymmetric organic pseudopods with smooth harmonic shoulders (no polygonal faceting)
  let w1 = 0.13 * sin(a * lobes + ph);
  let w2 = 0.065 * cos(a * (lobes - 1.0) - ph * 0.7 + 0.8);
  let w3 = 0.032 * sin(a * (lobes + 2.0) + s.x * 5.0);
  let edge = 0.72 + w1 + w2 + w3;
  return facetSD(q, edge, 8.0 + floor(s.y * 3.0), 0.55, calcify);
}
// 1 & 2: Filose (slender radiating axopodia) & Radiate (plump curved organic arms)
fn radiateSD(q: vec2f, s: vec2f, filose: bool, calcify: f32) -> f32 {
  let a = atan2z(q.y, q.x);
  let r = length(q);
  let arms = select(3.0 + floor(s.x * 2.0), 5.0 + floor(s.x * 3.0), filose);
  // Subtle organic spiral sweep along the arms
  let bend = 0.28 * sin(r * 3.8 + s.y * 5.0) + 0.14 * sin(a * 2.0 + s.y);
  let c = max(0.0, cos(a * arms + bend));
  let lobe = select(pow(c, 1.9), pow(c, 3.2), filose);
  let core = select(0.39, 0.36, filose);
  let reach = select(0.47, 0.50, filose) + 0.055 * sin(a * 3.0 + s.x * TAU);
  let armSD = (r - (core + reach * lobe)) * select(0.76, 0.68, filose);
  let somaSD = facetSD(q, core + 0.06, 9.0, 0.55, calcify);
  return smin(somaSD, armSD, select(0.16, 0.12, filose));
}
// 3: Desmid alga — twin softly scalloped semicells smoothly constricted at a narrow isthmus
fn desmidSD(q: vec2f, s: vec2f, calcify: f32) -> f32 {
  let side = select(-1.0, 1.0, q.x > 0.0);
  let v = q - vec2f(side * 0.40, 0.025 * side);
  let a = atan2z(v.y, v.x);
  let nScallop = 4.0 + floor(s.x * 3.0);
  let edge = 0.41 + 0.055 * cos(a * nScallop + side * s.y * 1.5);
  let semicell = facetSD(v * vec2f(1.08, 0.90), edge, 8.0, 0.45, calcify);
  let isthmus = sdSeg(q, vec2f(-0.34, 0.0), vec2f(0.34, 0.0)) - 0.15;
  return smin(semicell, isthmus, 0.12);
}
// 4: Ceratium-like horned dinoflagellate — plump organic soma sweeping smoothly into curved apical & antapical horns
fn hornSD(q: vec2f, s: vec2f, calcify: f32) -> f32 {
  let soma = facetSD(q * vec2f(1.22, 0.92), 0.59, 6.0, 0.48, calcify);
  // Apical horn sweeping gracefully forward/upward
  let h1 = (sdSeg(q - vec2f(0.0, 0.05 * q.x * q.x), vec2f(0.08, 0.18), vec2f(0.20 + s.y * 0.10, 0.70))
    - mix(0.14, 0.042, clamp((q.y - 0.16) / 0.56, 0.0, 1.0))) * 2.2;
  // Antapical horn sweeping back/downward
  let h2 = (sdSeg(q + vec2f(0.04 * q.y * q.y, 0.0), vec2f(-0.08, -0.16), vec2f(-0.30 - s.x * 0.08, -0.68))
    - mix(0.13, 0.040, clamp((-q.y - 0.14) / 0.56, 0.0, 1.0))) * 2.2;
  return smin(soma, smin(h1, h2, 0.12), 0.14);
}
// 5: Euglenoid / Closterium fusiform spindle — gracefully arched smooth teardrop/crescent with rounded tapering poles
fn spindleSD(q: vec2f, s: vec2f, calcify: f32) -> f32 {
  let curve = 0.14 * sin(q.x * 3.0 + s.y * 3.0) + (s.x - 0.5) * 0.14 * (1.0 - q.x * q.x);
  let v = vec2f(q.x, q.y + curve);
  let u = clamp(v.x / 0.90, -1.0, 1.0);
  // Smooth fusiform profile: fuller slightly ahead of center, gently rounded poles
  let r = 0.37 * pow(max(0.0, 1.0 - u * u), 0.58) * (1.0 + 0.12 * u) + 0.03;
  let d = sdSeg(v, vec2f(-0.86, 0.0), vec2f(0.86, 0.0)) - r;
  return d * 0.85;
}
// 6: Paramecium slipper ciliate — plump asymmetric body with a smoothly filleted oral groove
fn slipperSD(q: vec2f, s: vec2f, calcify: f32) -> f32 {
  let v = vec2f(q.x, q.y + 0.11 * q.x + 0.055 * sin(q.x * 4.5 + s.y));
  let body = facetSD(v * vec2f(0.82, 1.36), 0.72 - 0.065 * q.x, 10.0, 0.60, calcify);
  // Smooth organic cytostome / oral vestibule carved gently into the flank
  let mouth = length((v - vec2f(0.08, 0.44)) * vec2f(0.95, 1.55)) - 0.24;
  return smax(body, -mouth, 0.11);
}
// 7: Foraminiferan logarithmic whorl — smooth globular chambers growing along a spiral with soft suture fillets
fn spiralSD(q: vec2f, s: vec2f, calcify: f32) -> f32 {
  var sd = 10.0;
  for (var j = 0u; j < 6u; j++) {
    let t = f32(j) / 5.0;
    let a = t * 5.2 + s.y * 0.7;
    let c = vec2f(cos(a), sin(a)) * (0.11 + t * 0.36);
    let ch = facetSD(q - c, 0.20 + t * 0.23, 8.0, 0.50, calcify);
    sd = smin(sd, ch, 0.075);
  }
  return sd;
}
// 8: Vacuolate / fenestrated protist — plump organic soma with a softly filleted internal contractile lumen
fn vacuolateSD(q: vec2f, s: vec2f, calcify: f32) -> f32 {
  let a = atan2z(q.y, q.x);
  let outer = facetSD(q, 0.79 + 0.05 * sin(a * 4.0 + s.y * 5.0) + 0.03 * cos(a * 3.0 - 0.7), 9.0, 0.50, calcify);
  let center = vec2f(0.15 + s.x * 0.26, 0.08);
  let hole = length((q - center) * vec2f(1.0, 1.10)) - (0.33 + s.x * 0.09);
  return smax(outer, -hole, 0.085);
}
// 9: Vorticella stalked bell — flared tulip peristome cup flowing smoothly into a sinuous contractile stalk
fn bellSD(q: vec2f, s: vec2f, calcify: f32) -> f32 {
  // Flared rounded peristome bell oriented forward (+x)
  let v = q - vec2f(0.22, 0.02);
  let u = clamp((v.x + 0.42) / 0.80, 0.0, 1.0);
  // Smooth trumpet flare: narrow base -> plump tulip cup -> softly curled peristome lip
  let cupW = 0.14 + 0.34 * smoothstep(0.0, 0.82, u) + 0.06 * smoothstep(0.75, 1.0, u);
  let cup = sdSeg(v, vec2f(-0.36, 0.0), vec2f(0.32, 0.0)) - cupW;
  // Softly concave oral disc indentation at the front rim of the bell
  let disc = length((v - vec2f(0.56, 0.0)) * vec2f(1.2, 0.95)) - 0.26;
  let bell = smax(cup, -disc, 0.10);
  // Sinuous contractile stalk trailing rearward (-x)
  let sv = vec2f(q.x, q.y - 0.11 * sin(q.x * 6.5 + s.y * TAU));
  let stalk = sdSeg(sv, vec2f(-0.92, 0.0), vec2f(-0.14, 0.0)) - 0.052;
  return smin(bell, stalk, 0.13);
}
// 10: Anabaena bead chain — plump ovoid cells linked by smooth organic necks along a gentle S-curve
fn chainSD(q: vec2f, s: vec2f, calcify: f32) -> f32 {
  var sd = 10.0;
  for (var j = 0u; j < 4u; j++) {
    let x = (f32(j) - 1.5) * 0.41;
    let v = q - vec2f(x, 0.13 * sin(x * 4.8 + s.y * 5.0));
    // Slightly larger central heterocyst for biological authenticity
    let r = 0.27 + 0.04 * select(0.0, 1.0, j == 1u || j == 2u) + 0.025 * sin(f32(j) * 2.1 + s.x * 5.0);
    let bead = facetSD(v * vec2f(0.95, 1.06), r, 7.0, 0.55, calcify);
    sd = smin(sd, bead, 0.085);
  }
  return sd;
}
// 11: Navicula / Triceratium diatom lens — pillowed organic naviculoid hull (crisply siliceous when calcified)
fn latticeSD(q: vec2f, s: vec2f, calcify: f32) -> f32 {
  let v = vec2f(q.x, q.y + 0.09 * sin(q.x * 3.6 + s.y * 3.0));
  let c = smoothstep(0.3, 0.85, calcify);
  // Smooth superellipse / naviculoid diatom lens with softly pinched poles
  let p = mix(1.42, 1.10, c);
  let ax = pow(abs(v.x) * 1.02 + 1e-4, p);
  let ay = pow(abs(v.y) * 1.78 + 1e-4, p);
  let lens = (pow(ax + ay, 1.0 / p) - mix(0.92, 1.02, c)) * 0.65;
  return lens;
}
// a species' variation within its plans (PO.morph, bodySD's s)
fn morphOf(g: Genome) -> vec2f { return vec2f(renderHash(g.serial ^ g.sig[0].y), renderHash(g.serial ^ g.sig[1].x ^ 917u)); }
fn morphOfAt(k: u32) -> vec2f { let g = &genomes[k]; return vec2f(renderHash(g.serial ^ g.sig[0].y), renderHash(g.serial ^ g.sig[1].x ^ 917u)); }
fn bodySD(q: vec2f, shape: u32, s: vec2f, time: f32, calcify: f32) -> f32 {
  switch (shape) {
    case 1u: { return radiateSD(q, s, true, calcify); }
    case 2u: { return radiateSD(q, s, false, calcify); }
    case 3u: { return desmidSD(q, s, calcify); }
    case 4u: { return hornSD(q, s, calcify); }
    case 5u: { return spindleSD(q, s, calcify); }
    case 6u: { return slipperSD(q, s, calcify); }
    case 7u: { return spiralSD(q, s, calcify); }
    case 8u: { return vacuolateSD(q, s, calcify); }
    case 9u: { return bellSD(q, s, calcify); }
    case 10u: { return chainSD(q, s, calcify); }
    case 11u: { return latticeSD(q, s, calcify); }
    default: { return loboseSD(q, s, time, calcify); }
  }
}
// The shape atlas: every species' bodies (bodySD of its plan for each of the four roles, choosePlan) baked once into a
// tile of a distance field, SHAPE_TILE texels across q's ±SHAPE_R, one role a channel (rgba8snorm, the distance in
// radii), and read back with one filtered sample (shapeAt) in place of bodySD's twelve plans: on an M1 a view of cells
// spent most of its fragments on the outline, and cells of different plans beside each other ran every plan's code
// (docs/performance.md, 2026-11-13). shapeDirty finds the species slots whose serial differs from the one baked
// (shapeBaked) and lists them (at most cap a frame; the rest wait), shapeBake bakes them, and shapePlans keeps each
// tile's four plans (a byte each) for shapeAt to find the channel of a plan. A lobose cell's pseudopods creep round
// it by turning the lookup (loboseSD's lobes at time 0, turned on by the time). The studio's and the bore's cells,
// of genomes of their own, keep bodySD (SHAPE_ATLAS false).
override SHAPE_ATLAS: bool = true;
const SHAPE_TILE = 64u;
const SHAPE_COLS = 32u;
const SHAPE_R = 1.25;
@group(0) @binding(21) var shapeTex: texture_2d<f32>;
@group(0) @binding(22) var shapeSamp: sampler;
@group(0) @binding(23) var shapePlans: texture_2d<u32>;
@group(0) @binding(29) var noiseTex: texture_2d<f32>;
@group(0) @binding(30) var noiseSamp: sampler;
@group(0) @binding(24) var shapeOut: texture_storage_2d<rgba8snorm, write>;
@group(0) @binding(25) var shapePlanOut: texture_storage_2d<r32uint, write>;
// [cap, then the slots listed]; shapeArgs: shapeBake's dispatch, its third word how many are listed (so a frame
// with nothing to bake runs no workgroup of it: sixty-five thousand invocations returning at once cost a Pixel 3 0.6 ms)
@group(0) @binding(26) var<storage, read_write> shapeList: array<atomic<u32>>;
@group(0) @binding(28) var<storage, read_write> shapeArgs: array<atomic<u32>, 3>;
@group(0) @binding(27) var<storage, read_write> shapeBaked: array<u32>;
@compute @workgroup_size(64)
fn shapeDirty(@builtin(global_invocation_id) gid: vec3u) {
  let k = gid.x;
  if (k >= arrayLength(&genomes) || k >= arrayLength(&shapeBaked)) { return; }
  let serial = genomes[k].serial;
  if (serial == shapeBaked[k]) { return; }
  // (its bonds' kind too: bondSp, written until its shape is listed for baking)
  bondKinds(k);
  let n = atomicAdd(&shapeArgs[2], 1u);
  if (n < atomicLoad(&shapeList[0])) { atomicStore(&shapeList[1u + n], k); shapeBaked[k] = serial; }
  else { atomicSub(&shapeArgs[2], 1u); }
}
@compute @workgroup_size(8, 8)
fn shapeBake(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_id) lid: vec3u) {
  let k = atomicLoad(&shapeList[1u + wg.z]);
  let g = genomes[k];
  let s = morphOf(g);
  let x = wg.xy * 8u + lid.xy;
  let q = ((vec2f(x) + 0.5) / f32(SHAPE_TILE) * 2.0 - 1.0) * SHAPE_R;
  var sd = vec4f(0.0);
  var plans = 0u;
  for (var r = 0u; r < 4u; r++) {
    let plan = choosePlan(g, r);
    sd[r] = bodySD(q, plan, s, 0.0, g.calcify);
    plans |= plan << (8u * r);
  }
  let tile = vec2u(k % SHAPE_COLS, k / SHAPE_COLS);
  textureStore(shapeOut, tile * SHAPE_TILE + x, clamp(sd, vec4f(-1.0), vec4f(1.0)));
  if (all(x == vec2u(0u))) { textureStore(shapePlanOut, tile, vec4u(plans, 0u, 0u, 0u)); }
}
// bodySD(q, plan, s, view.anim) of a cell of kind, from its tile: past the tile's edge, the edge's plus the way out
fn shapeAt(q: vec2f, kind: u32, plan: u32, s: vec2f) -> f32 {
  var p = q;
  if (plan == 0u || plan > 11u) {
    let turn = view.anim * 0.23 / (3.0 + floor(s.x * 3.0));
    let cs = vec2f(cos(turn), sin(turn));
    p = vec2f(q.x * cs.x - q.y * cs.y, q.x * cs.y + q.y * cs.x);
  }
  let edge = SHAPE_R * (1.0 - 1.0 / f32(SHAPE_TILE));
  let inTile = clamp(p, vec2f(-edge), vec2f(edge));
  let tile = vec2u(kind % SHAPE_COLS, kind / SHAPE_COLS);
  let at = (vec2f(tile * SHAPE_TILE) + (inTile / SHAPE_R * 0.5 + 0.5) * f32(SHAPE_TILE)) / f32(SHAPE_TILE * SHAPE_COLS);
  let v = textureSampleLevel(shapeTex, shapeSamp, at, 0.0);
  let plans = textureLoad(shapePlans, tile, 0).x;
  var sd = v.x;
  if (((plans >> 8u) & 255u) == plan) { sd = v.y; }
  if (((plans >> 16u) & 255u) == plan) { sd = v.z; }
  if (((plans >> 24u) & 255u) == plan) { sd = v.w; }
  return sd + length(p - inTile);
}
// The same local frame and warp are used for a cell and its bond partners.
// sd is in units of that cell's radius; only q survives into the interior.
struct CellOutline { sd: f32, q: vec2f };
// Elongation along the heading: the species' own, drawn out further the faster the cell moves
// through the water (pace, 0..1), keeping its area.
fn bodyAspect(s: vec2f, swim: f32, pace: f32) -> f32 {
  return (0.82 + s.x * 0.38 + min(swim, 1.5) * 0.10) * (1.0 + 0.3 * pace);
}
// Turning, the body curves along its path with two coupled bend modes (front & delayed rear -> organic S-wave
// undulation during reversals); past the body, the curve runs on straight.
fn bendShift2(x: f32, b1: f32, b2: f32) -> f32 {
  let b = select(b1, mix(b1, b2, smoothstep(0.0, 0.85, -x)), x < 0.0);
  return b * abs(x) * min(abs(x), 1.0);
}
// rest: how still it lies (a cyst, or a dead cell: its outline stops flowing) and how far it has curled
// up into a cyst (rounding into a disc of the same area).
fn cellOutline(uv: vec2f, dir: vec2f, radius: f32, seed: f32,
    shape: u32, kind: u32, traits: vec4f, s: vec2f, pace: f32, bend: vec2f, pear: vec2f, rest: vec2f) -> CellOutline {
  let pc = max(pace, 0.0);
  let aspect = bodyAspect(s, traits.x, pc);
  var motion = localPoint(uv, dir) * vec2f(1.0 / aspect, aspect);
  motion.y -= bendShift2(motion.x, bend.x, bend.y);
  // Dragged through the water a cell is blunt in front and drawn out thin behind, by as much,
  // so its area holds (to second order in pace), plus n=3 viscoelastic pear/impact asymmetry.
  let taperX = clamp(motion.x, -1.0, 1.0);
  let taperScale = pc * 0.35 * (smoothstep(0.0, -0.9, motion.x) - smoothstep(0.0, 0.9, motion.x)) - pear.x * 0.55 * taperX;
  if (taperScale != 0.0) { motion.y *= exp(taperScale); }
  motion.x += pear.y * 0.24 * (motion.y * motion.y - 0.25);
  // Area-preserving shears, with each cell's own phase (held where it lies still).
  let give = 1.0 - traits.z * 0.7;
  let flowing = seed * TAU + view.anim * (0.20 + traits.y * 0.18) * give;
  let held = seed * TAU;
  var q = motion;
  let shearA = mix(0.055, 0.088, give);
  var sx = sin(q.y * 3.8 + flowing);
  if (rest.x > 0.0) { sx = mix(sx, sin(q.y * 3.8 + held), rest.x); }
  q.x += shearA * sx + (s.y - 0.5) * 0.18 * q.y;
  var sy = sin(q.x * 4.2 + flowing * 1.3);
  if (rest.x > 0.0) { sy = mix(sy, sin(q.x * 4.2 + held * 1.3), rest.x); }
  q.y += (shearA * 0.88) * sy;
  // and a moving one ripples, a wave running back along its body and growing toward the rear
  if (pc > 0.0) { q.y += pc * 0.085 * give * sin(q.x * 4.2 + seed * 40.0 + view.anim * 5.0) * (0.3 + 0.7 * smoothstep(0.5, -0.8, q.x)); }
  let a = atan2z(q.y, q.x);
  let ripple = 0.016 * sin(a * 5.0 + seed * 23.0 + view.anim * 0.6 * give * (1.0 - rest.x)) * smoothstep(0.1, 0.4, length(q));
  // (teeth only where fine detail shows: elsewhere their pow was taken to be multiplied by 0)
  let fl = select(fineLOD(radius), 0.0, small());
  var teeth = 0.0;
  if (fl > 0.0) { teeth = traits.w * fl * 0.018 * pow(max(0.0, cos(a * 17.0 + seed * 11.0)), 6.0); }
  var sd = 0.0;
  if (SHAPE_ATLAS) { sd = shapeAt(q, kind, shape, s); } else { sd = bodySD(q, shape, s, view.anim, traits.z); }
  if (rest.y > 0.0) { sd = mix(sd, length(q) - sqrt(bodyArea(shape, s)), 0.9 * smoothstep(0.0, 1.0, rest.y)); }
  return CellOutline(sd - ripple - teeth * (1.0 - rest.y), q);
}
// This cell's sway, if contactGather kept it just now (the slot may hold another cell, or this one
// from when it was last in view).
fn swayOf(p: Particle) -> Sway {
  let st = swayAt(p.id);
  if (st.id != p.id || abs(fract((view.time - st.time) / SIM_WRAP + 0.5) - 0.5) * SIM_WRAP > 0.2) { var none: Sway; none.id = ~p.id; return none; }
  return st;
}
// Where this cell's contacts begin in touch (kept row for row with its record, contactGather), or NONE without a
// record of just now.
fn touchRow(p: Particle) -> u32 {
  // (a living cell's only as gathered this frame, whose indices are this frame's; a ghost's as touchCarry follows them)
  let st = swayAt(p.id);
  if (st.id != p.id || (p.kind >= FIRST_LIFE && st.time != view.time)) { return NONE; }
  if (p.kind < FIRST_LIFE && ghostOf(p).kind == 0u) { return NONE; }
  let n = arrayLength(&sway);
  return select(swaySlot2(p.id, n), p.id % n, sway[p.id % n].id == p.id) * 6u;
}
// Heading as contactGather keeps it (turning only as the cell travels), so jostling doesn't spin the cell.
fn cellDirectionWith(p: Particle, st: Sway, hasSt: bool) -> vec2f {
  let v = select(p.vel, unpack2x16float(st.face), hasSt);
  let a = select(renderHash(p.id) * TAU, atan2z(v.y, v.x), dot(v, v) > 0.000001);
  return vec2f(cos(a), sin(a));
}
fn cellDirection(p: Particle) -> vec2f {
  let st = swayOf(p);
  return cellDirectionWith(p, st, st.id == p.id);
}
// A tree's cell (or a tail's) faces along its branch, away from its mother; any other faces where it swims.
fn bodyDirectionWith(ii: u32, p: Particle, st: Sway, hasSt: bool) -> vec2f {
  let g = &genomes[p.kind];
  let m = intent[ii].z;
  if ((g.dev.x >= 0x80000000u || tailCell(*g, p.info)) && g.adhesion > ${f(DEFAULT_K.adhMin)} && m < arrayLength(&parts) && m != ii && parts[m].kind == p.kind) {
    let d = wrapd(p.pos - parts[m].pos);
    if (dot(d, d) > 1e-10) { return normalize(d); }
  }
  return cellDirectionWith(p, st, hasSt);
}
fn bodyDirection(ii: u32, p: Particle) -> vec2f {
  let st = swayOf(p);
  return bodyDirectionWith(ii, p, st, st.id == p.id);
}
// A resolved cell is drawn no larger than the room its living neighbors leave it, so a dense body
// reads as packed tissue rather than a stack of overlapping cells. The sim records a kernel density
// of living neighbors within LINK_R (sum of (1 - r/L)^2, i.e. pi L^2 rho / 6), smoothed by contactGather
// (Sway.pack); a hexagonal packing of that density has spacing L * sqrt(0.6046 / pack). Distant sprites
// keep their size.
fn packFitWith(p: Particle, index: u32, size: f32, st: Sway, hasSt: bool) -> f32 {
  if (detailLOD(view.pointSize * size) <= 0.0) { return 1.0; }
  if (hasSt) { return packRoom(st.pack, size); }
  let it = intent[index];
  if ((it.x & 3u) == 2u) { return 1.0; }
  return packRoom(bitcast<f32>(it.y), size);
}
fn packFit(p: Particle, index: u32, size: f32) -> f32 {
  if (detailLOD(view.pointSize * size) <= 0.0) { return 1.0; }
  let st = swayOf(p);
  return packFitWith(p, index, size, st, st.id == p.id);
}
fn packRoom(pack: f32, size: f32) -> f32 {
  let lod = detailLOD(view.pointSize * size);
  if (lod <= 0.0 || !(pack > 0.01)) { return 1.0; }
  let room = 0.75 * view.linkR * sqrt(0.6046 / pack);
  return mix(1.0, min(1.0, room / (0.085 * size)), lod);
}
// What has just happened to a living cell, from its record (contactGather), or as it is with none: how
// far a newborn has grown and its offset toward its mother, how far it has curled up into a cyst, its
// fullness (eased, so giving birth or being bitten dims it smoothly), a bite out of its side (its size
// and world angle) and the swell of a meal.
struct Anim { grow: f32, sleep: f32, fed: f32, mark: f32, markAt: f32, gulp: f32, ate: f32, novel: f32, born: bool, seen: bool };
fn animOfWith(p: Particle, reproE: f32, st: Sway, hasSt: bool) -> Anim {
  var a = Anim(1.0, select(0.0, 1.0, (p.info & 15u) == CYST), p.energy / max(reproE, 0.01), 0.0, 0.0, 0.0, 99.0, 0.0, false, false);
  if (!hasSt) { return a; }
  a.seen = true;
  let bDur = birthDur(p.id);
  a.born = (st.look & LOOK_BORN) != 0u && p.age < bDur;
  if (a.born) { a.grow = budGrowth(p.age, bDur); }
  let sl = unpack2x16float(st.sleep);
  a.sleep = sl.x;
  a.fed = unpack2x16float(st.fed).x;
  let ev = unpack2x16float(st.ev);
  // a wound: deepened at once by each bite, healing steadily (contactGather)
  a.mark = sl.y;
  a.markAt = f32((st.look >> 13u) & 255u) / 256.0 * TAU;
  let gulpT = GULP_T * cellTempo(p.id);
  a.gulp = select(0.0, sin(3.14159265 * ev.y / gulpT), ev.y < gulpT);
  a.ate = ev.y;
  if ((st.look & LOOK_NOVEL) != 0u) { a.novel = max(0.0, 1.0 - p.age / NOVEL_T); }
  return a;
}
fn animOf(p: Particle, g: Genome) -> Anim {
  let st = swayOf(p);
  return animOfWith(p, g.reproE, st, st.id == p.id);
}
// a newborn starts at 0.3 of its size; a gulp swells a cell a tenth
fn animScale(a: Anim) -> f32 { return mix(0.3, 1.0, a.grow) * (1.0 + 0.1 * a.gulp); }
// Physical lunge/pull displacement during active biological interactions (grazer bite, predator engulf/jab,
// scavenger press, or prey being pulled into a predator's phagocytic mouth). Strictly observational.
fn actLungeOffset(p: Particle, st: Sway) -> vec2f {
  let mode = st.actInfo & 15u;
  if (mode == 0u) { return vec2f(0.0); }
  let aT = unpack2x16float(st.actTime);
  if (p.kind >= FIRST_LIFE) {
    if (mode > 4u || aT.y <= 0.01 || aT.x >= aT.y) { return vec2f(0.0); }
    let g = genomes[p.kind];
    let myR = 0.085 * g.size * (1.0 - 0.12 * f32(roleOf(p.info)));
    let partR = f32((st.actInfo >> 12u) & 255u) / 255.0 * 0.4;
    return actLungeStep(mode, clamp(aT.x / aT.y, 0.0, 1.0), wrapd(st.actTarget - p.pos), myR, partR);
  }
  // Dying ghost pulled into predator's body (mode 5) or tugged gently toward grazer (mode 7)
  if (p.kind == HUSK && (mode == 5u || mode == 7u)) {
    let dur = select(0.72 * WITHER_T, BURST_T, mode == 5u) * cellTempo(p.id);
    let u = clamp(p.age / dur, 0.0, 1.0);
    let dTo = wrapd(st.actTarget - p.pos);
    let dist = length(dTo);
    if (dist < 1e-4 || dist > 0.75) { return vec2f(0.0); }
    // (let go as its predator nears the reach, 0.75, rather than at it)
    let reachK = 1.0 - smoothstep(0.6, 0.75, dist);
    if (mode == 5u) {
      let s = smoothstep(0.05, 0.68, u);
      return dTo * (s * s * (3.0 - 2.0 * s) * 0.92 * reachK);
    }
    return dTo * (0.20 * smoothstep(0.0, 0.62, u) * reachK);
  }
  return vec2f(0.0);
}
// A dead cell's ghost starts where the living cell was drawn (its follow-through, a lunge it was in, a bud's shift, all
// held in its record as they were when it died, which no gathering writes after) and eases to where it lies over
// DEATH_EASE sim seconds: drawn at its place at once, it jumped as it died (a cell killed mid-lunge by up to 1.5 radii)
const DEATH_EASE = 0.35;
fn deathOffset(p: Particle, st: Sway) -> vec2f {
  let ease = 1.0 - smoothstep(0.0, DEATH_EASE, p.age);
  if (ease <= 0.0) { return vec2f(0.0); }
  var off = unpack2x16float(st.visOff);
  let m = st.actInfo & 15u;
  let aT = unpack2x16float(st.actTime);
  let k = st.look & 1023u;
  if (m >= 1u && m <= 4u && aT.y > 0.01 && aT.x < aT.y) {
    let myR = 0.085 * genomes[k].size * (1.0 - 0.12 * f32((st.look >> 10u) & 3u));
    off += actLungeStep(m, clamp(aT.x / aT.y, 0.0, 1.0), wrapd(st.actTarget - p.pos), myR, f32((st.actInfo >> 12u) & 255u) / 255.0 * 0.4);
  }
  if ((st.look & LOOK_BORN) != 0u) { off += unpack2x16float(st.shift); }
  return off * ease;
}
// where a cell is drawn: a newborn buds from its mother's side, plus smooth visual follow-through & interaction lunge
fn drawnPosWith(p: Particle, st: Sway, hasSt: bool) -> vec2f {
  if (p.kind >= FIRST_LIFE) {
    if (hasSt) {
      var pos = p.pos + unpack2x16float(st.visOff) + actLungeOffset(p, st);
      // (a bud's shift, let go over the last of its budding rather than at its end)
      let bd = birthDur(p.id);
      if ((p.info & 15u) == 9u && p.age < bd && (st.look & LOOK_BORN) != 0u) { pos += unpack2x16float(st.shift) * (1.0 - smoothstep(0.85, 1.0, p.age / bd)); }
      return pos;
    }
  } else if (p.kind == HUSK && p.age < WITHER_T * 1.6 && (p.info & 15u) != 11u) {
    if (st.id == p.id && (st.look & 1023u) >= FIRST_LIFE) { return p.pos + deathOffset(p, st) + actLungeOffset(p, st); }
  } else if (p.kind == SILT && (p.info & 15u) == 3u && p.age < EATEN_GHOST_T) {
    // a carcass eaten, drawn into its eater (its place kept in the record by eventSync, actInfo 8), as far as it is eaten
    if (st.id == p.id && (st.actInfo & 15u) == 8u) {
      let d = wrapd(st.actTarget - p.pos);
      let dist = length(d);
      if (dist < 0.75) { return p.pos + d * (0.85 * smoothstep(0.0, 1.0, p.age / EATEN_GHOST_T) * (1.0 - smoothstep(0.6, 0.75, dist))); }
    }
  }
  return p.pos;
}
fn drawnPos(p: Particle) -> vec2f {
  if (p.kind >= FIRST_LIFE) {
    let st = swayOf(p);
    return drawnPosWith(p, st, st.id == p.id);
  }
  if ((p.kind == HUSK && p.age < WITHER_T * 1.6 && (p.info & 15u) != 11u) || (p.kind == SILT && (p.info & 15u) == 3u && p.age < EATEN_GHOST_T)) {
    let st = swayAt(p.id);
    return drawnPosWith(p, st, false);
  }
  return p.pos;
}
// A dead cell's last moments, drawn from its record while its husk is fresh: what it was (kind, role),
// how it died (0 withered: starved, aged, scalded or frozen; 1 burst/engulfed: killed by a hunter; 2 grazed away),
// how far along it is (0..1), the strike/bite world angle, the exact death cause (EV_*), and engulf flag.
// (eat: how far an eaten carcass is gone into its eater, 0..1; 0 for one not eaten)
struct Ghost { kind: u32, role: u32, how: u32, t: f32, face: vec2f, pack: f32, fed: f32, strikeAt: f32, cause: u32, engulfed: bool, eat: f32 };
// A carcass eaten by a scavenger or a grazer is a grain of silt at once (cause 3, its age started again): one whose
// record is kept (it was seen dying) is drawn going into its eater over EATEN_GHOST_T, as it was when eaten (its ghost
// carrying on where it was, or its husk), shrinking as it is drawn in (drawnPos, its eater's place from eventSync); x how
// far eaten (0..1, below 0: not such a grain), y how long it had been dead when eaten (sim seconds)
fn eatenOf(p: Particle) -> vec2f {
  if (p.kind != SILT || (p.info & 15u) != 3u || p.age >= EATEN_GHOST_T) { return vec2f(-1.0, 0.0); }
  let st = swayAt(p.id);
  if (st.id != p.id || (st.look & 1023u) < FIRST_LIFE) { return vec2f(-1.0, 0.0); }
  var dd = view.simRec - st.simT;
  dd -= SIM_WRAP * floor(dd / SIM_WRAP);
  return vec2f(p.age / EATEN_GHOST_T, max(dd - p.age, 0.0));
}
fn ghostOf(p: Particle) -> Ghost {
  var gh = Ghost(0u, 0u, 0u, 1.0, vec2f(1.0, 0.0), 0.0, 0.0, 0.0, 0u, false, 0.0);
  let ea = eatenOf(p);
  let eaten = ea.x >= 0.0;
  let calc = stoneGhost(p);
  if ((p.kind != HUSK && !eaten && !calc) || (p.age >= WITHER_T * 1.6 && !calc && !eaten) || (p.info & 15u) == 11u) { return gh; }
  // (calcifying: the ghost until the stone cache shows the grain beneath it, then fading over CALCIFY_FADE to reveal it)
  var shownAgo = -1.0;
  if (calc) { shownAgo = calcShown(p.age); if (shownAgo >= CALCIFY_FADE) { return gh; } }
  let st = swayAt(p.id);
  let k = st.look & 1023u;
  if (st.id != p.id || k < FIRST_LIFE) { return gh; }
  gh.how = select(0u, select(1u, 2u, (p.info & LITTER) != 0u), (p.info & 15u) == 3u);
  // (eaten, its ghost goes on as it would have from its death; one already its husk when eaten is drawn as a husk, spriteOf)
  gh.t = (p.age + select(0.0, ea.y, eaten)) / (select(select(WITHER_T, 0.72 * WITHER_T, gh.how == 2u), BURST_T, gh.how == 1u) * cellTempo(p.id));
  gh.eat = max(ea.x, 0.0);
  // (its t: the first half turning to stone, the second fading once the grain shows: calcStage)
  if (calc) { gh.how = 3u; gh.t = min(0.5 * min(p.age / CALCIFY_T, 1.0) + 0.5 * max(shownAgo, 0.0) / CALCIFY_FADE, 0.999); }
  if (gh.t >= 1.0) { return gh; }
  gh.kind = k;
  gh.role = (st.look >> 10u) & 3u;
  gh.face = unpack2x16float(st.face);
  gh.pack = st.pack;
  gh.fed = unpack2x16float(st.fed).x;
  gh.strikeAt = f32((st.look >> 13u) & 255u) / 256.0 * TAU;
  gh.cause = (st.look >> 22u) & 15u;
  gh.engulfed = (st.actInfo & 15u) == 5u;
  return gh;
}
// how far a ghost has given way to its husk
fn ghostFade(how: u32, t: f32) -> f32 {
  // (a calcifying cell becomes its grain of stone, not a husk)
  if (how == 3u) { return 0.0; }
  return select(smoothstep(0.5, 1.0, t), smoothstep(0.25, 0.85, t), how == 1u);
}
// a grain of stone that may be drawn as its cell calcifying (ghostOf decides)
fn stoneGhost(p: Particle) -> bool { return p.kind == STONE && (p.info & 15u) == CALCIFIED && p.age < CALCIFY_T + 4.0; }
// How long ago (sim seconds) the stone cache first showed a calcified grain of age a (vsStone draws it from CALCIFY_T), or
// -1 while it does not: the oldest of its last lightings (view.crumble, newest first) drawn once the grain was that old;
// a view with no cache (the loupe, the close-up) draws it live
fn calcShown(a: f32) -> f32 {
  if (view.crumble[0].x < 0.0) { return select(-1.0, a - CALCIFY_T, a >= CALCIFY_T); }
  var shown = -1.0;
  var last = -1.0;
  for (var k = 0u; k < 8u; k++) {
    let c = view.crumble[k >> 1u];
    let r = select(c.xy, c.zw, (k & 1u) == 1u);
    if (r.x < last || a - r.x < CALCIFY_T) { break; }
    shown = r.y;
    last = r.x;
  }
  return shown;
}
// a calcifying ghost's t as its stages: x how far turned to stone, y how far faded away (ghostOf)
fn calcStage(t: f32) -> vec2f { return vec2f(min(2.0 * t, 1.0), max(2.0 * t - 1.0, 0.0)); }
// How far a cell stranded on the drying mud has dried out (0..1): it shrivels, browns and darkens (spriteOf)
fn dryShown(p: Particle) -> f32 {
  if (view.level >= 1.0) { return 0.0; }
  return smoothstep(0.0, 0.012, blockAt(${MAX_CELLS}u, p.pos) - view.level);
}
// Match vsPoint's living-cell radius, including a stranded cell's shrivelling, focus and unresolved highlights.
fn cellRadiusWith(p: Particle, gSize: f32, gReproE: f32, index: u32, st: Sway, hasSt: bool) -> f32 {
  var size = gSize * (1.0 - 0.12 * f32(roleOf(p.info)));
  let close = detailLOD(view.pointSize * size);
  size *= packFitWith(p, index, size, st, hasSt);
  if (close > 0.0) { size *= animScale(animOfWith(p, gReproE, st, hasSt)); }
  size *= 1.0 - 0.22 * dryShown(p);
  let grow = 1.0 - detailLOD(view.pointSize * size);
  if (!focusPass(p, index)) { size *= 0.7; }
  else if (view.focusOn == 1u) { size *= 1.0 + 0.12 * grow; }
  if (view.memberN > 0u && p.kind == view.memberKind && isMember(p.id)) { size *= 1.0 + 0.15 * grow; }
  if (p.id == view.selId) { size = mix(size, max(size, 1.2) * 1.5, grow); }
  return max(view.pointSize * size, 0.9);
}
fn cellRadius(p: Particle, g: Genome, index: u32) -> f32 {
  let st = swayOf(p);
  return cellRadiusWith(p, g.size, g.reproE, index, st, st.id == p.id);
}
fn smoothUnion(a: f32, b: f32, k: f32) -> f32 {
  let h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
// Occupied area / pi, before the shared, nearly area-preserving domain warp.
// Calibrated against raster integrals; avoids SDF sampling loops in the vertex shader.
// How long a plan's outline is for its area, against a disc's (the membrane's line is drawn along it, the haze pays
// for it over the area), at 8 px a radius and from 18 (where its finer turns resolve), in 25ths, packed as 64 a
// unit of the first and one of the second; calibrated against raster integrals (render.test). vsPoint adds it to
// the area it hands the fragment (geom.y: the area its fraction, these its whole part), so no fragment switches on
// the plan for it.
fn bodyEdge(shape: u32) -> f32 {
  switch (shape) {
    case 1u: { return 1564.0; }
    case 2u: { return 1689.0; }
    case 3u: { return 2151.0; }
    case 4u: { return 1563.0; }
    case 5u: { return 1824.0; }
    case 6u: { return 1627.0; }
    case 7u: { return 2792.0; }
    case 8u: { return 2537.0; }
    case 9u: { return 1644.0; }
    case 10u: { return 2351.0; }
    case 11u: { return 1825.0; }
    default: { return 1500.0; }
  }
}
fn bodyArea(shape: u32, s: vec2f) -> f32 {
  switch (shape) {
    case 1u: { return 0.312; }
    case 2u: { return 0.382; }
    case 3u: { return 0.340; }
    case 4u: { return 0.355; }
    case 5u: { return 0.365; }
    case 6u: { return 0.460; }
    case 7u: { return 0.405; }
    case 8u: { return 0.618 - sqr(0.33 + s.x * 0.09) / 1.10; }
    case 9u: { return 0.212; }
    case 10u: { return 0.315; }
    case 11u: { return 0.365; }
    default: { return 0.505; }
  }
}

// A particle as its distant sprite: its color, profile and radius in pixels (and how much a resolved
// cell swims, which sets its reach). vsPoint uses it, and splatMain for sprites too small for quads (never for stone or framboids, drawn as one field of boulders: vsStone).
// A dead cell's ghost (ghostOf) is drawn as the cell it was (kind) fading into its husk; live is its own
// color before that fade, for the resolved ghost, which fades into its husk pixel by pixel.
struct Sprite { col: vec3f, shape: u32, px: f32, swim: f32, kind: u32, live: vec3f, anim: Anim, ghost: Ghost };
// a husk's color: its cell's, browned, as bright as the energy it holds
fn siltCol() -> vec3f { return vec3f(0.30, 0.34, 0.46) * view.matterGain; }
fn huskCol(p: Particle) -> vec3f {
  let h = unpack4x8unorm(p.col).rgb;
  return mix(h * 0.6, vec3f(0.42, 0.28, 0.16), 0.55) * (0.25 + p.energy * 0.6) * view.matterGain * 1.4;
}
fn spriteOfWith(p: Particle, ii: u32, st: Sway, hasSt: bool) -> Sprite {
  let k = p.kind;
  var size = 1.0;
  var col: vec3f;
  var live = vec3f(0.0);
  var shape = 0u;
  var swim = 0.0;
  var kind = k;
  var a = Anim(1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 99.0, 0.0, false, false);
  let gh = ghostOf(p);
  let cause = p.info & 15u;
  // a grain of stone just worn away (or a spent framboid) crumbling into this grain of silt; none while the main view's
  // stone cache still shows it whole
  var ct = 99.0;
  if (k == SILT && (cause == 7u || cause == 13u)) { ct = crumbleAt(p); }
  if (ct < 0.0 || (k == STONE && gh.kind == 0u)) { return Sprite(vec3f(0.0), 14u, 0.0, 0.0, k, live, a, gh); }
  if (k >= FIRST_LIFE || gh.kind != 0u) {
    let dead = gh.kind != 0u;
    kind = select(k, gh.kind, dead);
    let g = genomes[kind];
    size = g.size * (1.0 - 0.12 * f32(select(roleOf(p.info), gh.role, dead)));
    // what has just happened to it (only cells drawn in detail keep a record)
    let close = detailLOD(view.pointSize * size);
    a.sleep = select(0.0, 1.0, !dead && cause == CYST);
    a.fed = p.energy / max(g.reproE, 0.01);
    if (dead) {
      size *= packRoom(gh.pack, size);
      // (eaten, it shrinks as it goes into its eater)
      size *= 1.0 - smoothstep(0.0, 1.0, gh.eat);
      a.fed = gh.fed;
    } else {
      size *= packFitWith(p, ii, size, st, hasSt);
      if (close > 0.0) { a = animOfWith(p, g.reproE, st, hasSt); }
      size *= animScale(a);
    }
    // a dormant cell (a cyst) sleeps: no swimming or pulse, dimmed and grayed (curling up and waking by degrees)
    let sleep = a.sleep;
    swim = min(g.swim, 1.0) * (1.0 - sleep);
    let e = clamp(a.fed, 0.0, 1.4);
    var b = mix(0.35 + 0.65 * e, 0.62, sleep);
    let thermo = thermoOf(g);
    // (a ghost's husk keeps no bonds)
    let it = select(intent[ii], vec4u(NONE), dead);
    let warmth = ${shownWarmth('waterTempAt(p.pos)', 'g', 'it')};
    let th = ${shownThermal('g', 'warmth')};
    // a torpid cell's pulse stops and it dims, cold blue
    if (!th.torpid) { b *= 1.0 + (1.0 - sleep) * (1.0 - select(0.0, gh.t, dead)) * g.pulse * 0.6 * sin(view.anim * (0.8 + g.pulse * 4.0) + f32(p.id % 1024u) * 0.37); }
    // a birth (or a waking) flashes, seen from afar; up close a newborn is seen budding and growing
    // instead, with a soft glow, and a cell waking from a cyst does not flash
    if (!dead && (cause == 9u || cause == WOKE)) { b *= 1.0 + max(0.0, 1.0 - p.age * 2.5) * mix(BIRTH_FLASH, select(0.0, 0.35, a.born), select(0.0, close, a.seen)); }
    // life sparked from silt glows as it grows
    if (!dead && cause == 8u) { b *= 1.0 + 2.0 * max(0.0, 1.0 - p.age / birthDur(p.id)); }
    col = unpack4x8unorm(p.col).rgb;
    col = mix(col, vec3f(0.62, 0.66, 0.74) * dot(col, vec3f(0.3, 0.5, 0.2)) * 1.6, 0.5 * sleep);
    // stranded on the drying mud a cell desiccates: it shrivels, its color drains to a dull brown and it darkens;
    // caught in the ice it is frozen: still, its color drained toward a pale frosted blue-white, a little rimed
    let iced = iceShownAny();
    if (view.level < 1.0 || iced) {
      let dryN = dryShown(p);
      var iceN = 0.0;
      if (iced) { iceN = smoothstep(0.35, 0.65, iceShownAt(p.pos)); }
      let l = dot(col, vec3f(0.3, 0.5, 0.2));
      col = mix(col, vec3f(0.55, 0.38, 0.22) * (0.45 + 0.6 * l), 0.85 * dryN);
      b *= 1.0 - 0.5 * dryN;
      size *= 1.0 - 0.22 * dryN;
      col = mix(col, vec3f(0.8, 0.9, 1.0) * (0.85 + 0.5 * l), 0.8 * iceN);
      b *= 1.0 + 0.15 * iceN;
    }
    if (th.torpid) { col = mix(col, vec3f(0.55, 0.7, 0.95) * dot(col, vec3f(0.33)), 0.5); b *= 0.6; }
    // heat stress bleaches a cell toward pale bone; a heat-maker glows faintly warm
    col = mix(col, vec3f(1.0, 0.96, 0.9) * max(0.45, dot(col, vec3f(0.3, 0.5, 0.2))), 0.6 * smoothstep(0.3, 1.0, th.x));
    col = mix(col, col * vec3f(1.25, 0.92, 0.72) + vec3f(0.12, 0.04, 0.0), 0.7 * thermo);
    col *= b * view.pointGain;
    if (dead) {
      let t = gh.t;
      if (gh.how == 1u) {
        // burst: it swells and flares, then spills
        let flare = sin(3.14159265 * min(t / 0.3, 1.0));
        size *= 1.0 + 0.15 * flare;
        col *= 1.0 + 0.9 * flare;
      } else if (gh.how == 3u) {
        // calcifying (unresolved sprite): shift smoothly to the stone grain's color and size, then fade to reveal it
        let stg = calcStage(t);
        let stoneRgb = grainColor(p.id, true, false, unpack4x8unorm(p.col).rgb) * 0.9;
        col = mix(col, stoneRgb, smoothstep(0.08, 0.92, stg.x)) * (1.0 - smoothstep(0.0, 1.0, stg.y));
        size = mix(size, grainRadius(p.id, false) * 0.65 / 0.085, smoothstep(0.08, 0.92, stg.x));
      } else {
        // withered (or grazed away): the color drains, it darkens and shrinks
        let l = dot(col, vec3f(0.3, 0.5, 0.2));
        col = mix(col, vec3f(l) * vec3f(1.05, 0.92, 0.75), 0.65 * smoothstep(0.0, 0.8, t)) * mix(1.0, 0.55, t);
        size *= mix(1.0, select(0.85, 0.6, gh.how == 2u), smoothstep(0.0, 1.0, t));
      }
      live = col;
      let w = ghostFade(gh.how, t);
      col = mix(col, huskCol(p), w);
      size = mix(size, 0.62, w);
    }
  } else if (k == SILT && (cause == 3u || cause == 4u) && p.age < EATEN_T * cellTempo(p.id)) {
    // a husk just eaten or rotted away shrinks into the grain of silt it leaves
    let t = p.age / (EATEN_T * cellTempo(p.id));
    shape = 12u;
    size = mix(0.62, 0.32, t);
    col = mix(huskCol(p), siltCol(), t);
  } else if (ct < CRUMBLE_T) {
    // its shards (crumbleColor) in the grain's colors, going to silt's; seen from afar, the grain shrinking into silt
    let u = ct / CRUMBLE_T;
    shape = 14u;
    size = mix(crumbleR(p) / view.pointSize, 0.4, smoothstep(0.35, 1.0, u));
    col = mix(grainColor(p.id, (p.info & CRUMB_REEF) != 0u, cause == 13u, unpack4x8unorm(p.col).rgb), siltCol(), smoothstep(0.3, 1.0, u));
  } else if (k == SILT && eatenOf(p).x >= 0.0) {
    // a husk eaten, going into its eater: drawn as the husk it was, shrinking (eatenOf; its ghost, if it had one still,
    // is drawn above)
    let ex = eatenOf(p).x;
    size = 0.62 * (1.0 - smoothstep(0.0, 1.0, ex));
    shape = 12u;
    let h = unpack4x8unorm(p.col).rgb;
    col = mix(h * 0.6, vec3f(0.42, 0.28, 0.16), 0.55) * 0.55 * view.matterGain * 1.4;
  } else if (k == SILT) {
    size = 0.4;
    // seen from afar, grains smaller than a pixel are drawn a pixel wide, so silt covers more than it should and
    // stands out where currents sweep it into streaks: a little dimmer there
    col = siltCol() * mix(0.85, 1.0, smoothstep(0.5, 2.0, view.pointSize * size));
    // in the light it sparkles; seen as a chip, its facets do (matterColor)
    col *= 1.0 + sparkle(p) * (1.0 - smoothstep(1.5, 4.0, view.pointSize * size));
  } else {
    // a husk; dung (state 11) is a smaller pellet. One that appears with no cell seen dying there
    // (dung, or a death out of sight a moment ago) swells into view.
    let fresh = smoothstep(0.0, 0.3, p.age);
    size = select(0.62, 0.42, cause == 11u) * mix(0.4, 1.0, fresh);
    shape = 12u;
    col = huskCol(p) * fresh;
  }
  // highlights enlarge only sprites too small to show detail; resolved cells keep their true size,
  // so resolving anatomy preserves the organism's world size
  let grow = 1.0 - detailLOD(view.pointSize * size);
  if (!focusPass(p, ii)) {
    let l = dot(col, vec3f(0.3, 0.5, 0.2));
    col = mix(vec3f(l), col, 0.1) * view.mute;
    live = mix(vec3f(dot(live, vec3f(0.3, 0.5, 0.2))), live, 0.1) * view.mute;
    size *= 0.7;
  } else if (view.focusOn == 1u) {
    col *= 1.6;
    live *= 1.6;
    size *= 1.0 + 0.12 * grow;
  }
  if (view.memberN > 0u && k == view.memberKind && isMember(p.id)) {
    col = mix(col, vec3f(1.0, 0.97, 0.9) * max(1.0, dot(col, vec3f(0.33))), 0.35) * (1.25 + 0.2 * sin(view.time * 4.0));
    size *= 1.0 + 0.15 * grow;
  }
  if (p.id == view.selId) { col = col * 1.5 + vec3f(0.5); live = live * 1.5 + vec3f(0.5); size = mix(size, max(size, 1.2) * 1.5, grow); }
  return Sprite(col, shape, max(view.pointSize * size, 0.9), swim, kind, live, a, gh);
}
fn spriteOf(p: Particle, ii: u32) -> Sprite {
  var st: Sway;
  var hasSt = false;
  if (p.kind >= FIRST_LIFE) {
    st = swayAt(p.id);
    hasSt = swayFresh(st, p.id);
  }
  return spriteOfWith(p, ii, st, hasSt);
}

// Sprites of a pixel or so (the main view from afar) are added straight into the image, as their light
// spread over the four nearest pixels, rather than drawn as quads: millions of near-pixel quads cost
// the vertex and raster stages far more than a thread each. Each brings the light its quad would
// (pi px^2 times its profile's mean) and the coverage it would write (SPRITE_COVER); fsSplat adds the sums
// into the scene.
// The rest, too large to splat, are listed for the points' draw (quadW: its indirect arguments, then
// the particles), so vsPoint runs only for them.
@compute @workgroup_size(256)
fn splatMain(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_index) l: u32) {
  if (l == 0u) { atomicStore(&quadN, 0u); }
  workgroupBarrier();
  // (every particle, or a culled view's: those of the grid rows in view, as listMain takes them)
  let culled = view.culled == 1u;
  var i = gid.x;
  var slot = NONE;
  if (i < select(arrayLength(&parts), segs[0].y, culled)) {
    if (culled) { i = cullIndex(i); }
    slot = splatOne(i);
  }
  workgroupBarrier();
  if (l == 0u) { quadBase = atomicAdd(&quadW[1], atomicLoad(&quadN)); }
  let base = workgroupUniformLoad(&quadBase);
  if (slot != NONE) { atomicStore(&quadW[8u + base + slot], i); }
}
// one particle: splatted, or a slot in this workgroup's share of the quad list (NONE: neither)
fn splatOne(i: u32) -> u32 {
  let p = parts[i];
  if ((p.kind == STONE && !stoneGhost(p)) || p.kind == FRAMBOID) { return NONE; }
  let d = wrapd(p.pos - view.cam) * view.ppu;
  // as vsPoint culls an unresolved sprite
  if (view.pointSize <= 6.0 && any(abs(d) > view.res * 0.5 + vec2f(60.0))) { return NONE; }
  let sp = spriteOf(p, i);
  if (sp.px <= 0.0) { return NONE; }
  if (sp.px > view.splat) { return atomicAdd(&quadN, 1u); }
  // Its profile (spriteFalloff) at each pixel center its quad would cover, as fsPointSmall shades it (the quad sp.px
  // times its footprint each way, the profile at the pixel's offset over sp.px): the same light and coverage in the
  // same pixels, so a view drawn either way is the same. (Its integral laid on four pixels by bilinear weights lit
  // more of them, each less: where the coverage piles past 1, as a crowd's does under trails, the composite averages
  // it, and the view jumped a few percent, 4-8% on Exposure, as a zoom crossed between splatting and drawing.)
  let hw = sp.px * select(1.0, 0.85, sp.kind >= FIRST_LIFE);
  if (any(abs(d) > view.res * 0.5 + vec2f(hw + 1.0))) { return NONE; }
  let at0 = view.res * 0.5 + d;
  let lo = vec2i(ceil(at0 - hw - 0.5));
  let hi = vec2i(floor(at0 + hw - 0.5));
  let living = p.kind >= FIRST_LIFE;
  let size = vec2i(view.res);
  for (var y = max(lo.y, 0); y <= min(hi.y, size.y - 1); y++) {
    for (var x = max(lo.x, 0); x <= min(hi.x, size.x - 1); x++) {
      let far = spriteFalloff((vec2f(f32(x), f32(y)) + 0.5 - at0) / sp.px, sp.shape & 255u);
      if (far <= 0.0) { continue; }
      let e = vec4f(sp.col * far, far * SPRITE_COVER) * SPLAT_FIX;
      let q = u32(y * size.x + x) * 5u;
      atomicAdd(&splatW[q], u32(e.r + 0.5));
      atomicAdd(&splatW[q + 1u], u32(e.g + 0.5));
      atomicAdd(&splatW[q + 2u], u32(e.b + 0.5));
      atomicAdd(&splatW[q + 3u], u32(e.a + 0.5));
      // (the living's coverage: their share of the pixel, for the living's layer)
      if (living) { atomicAdd(&splatW[q + 4u], u32(e.a + 0.5)); }
    }
  }
  return NONE;
}
// Without splatting (the main view), each sprite is sized and colored once (spriteOf) rather than at each
// of its quad's four corners: those vsPoint would draw unresolved (a few pixels across, or no detail) are written as
// records (smallW: where, how large, its color and profile) for vsPointSmall, a slim pipeline that only places them,
// and the rest are listed for vsPoint (quadW, as splatMain lists them). On an M1 a mature 139k world at fit spent
// 2.1 ms in vsPoint, nearly all on sprites a pixel or two across, each corner reading its cell's genome, motion
// and water. The record holds what vsPoint's unresolved path gives fsPointLive's, so they are drawn the same.
@group(0) @binding(18) var<storage, read_write> smallArgs: array<atomic<u32>>;
@group(0) @binding(19) var<storage, read_write> smallW: array<vec4u>;
@group(0) @binding(20) var<storage, read> smallR: array<vec4u>;
// Precomputed per-cell vertex record (13 vec4 = 208 bytes), computed once per resolved cell in pointPrep
// instead of four times per quad corner in vsPoint, and read lazily by vsPointRec/fsPointRec.
struct PointRec {
  quad: vec4f,      // xy: center d (px), z: px * extent (half-size), w: extent (<= 0: culled)
  colPad: vec4f,    // xyz: col, w: unused
  geom: vec4f,      // px, area+edge, dir.x, dir.y
  morph: vec4f,     // species.xy, pear.zw
  squash: vec4f,    // squash.xy, mealCol, act/ghost bits
  jelly: vec4f,     // swell, pace, bend.x, bend.y
  tile: vec4f,      // tileFill, ate, torp, sunV
  neck: vec4f,      // neck0, neck1, neck2, fed
  fx: vec4f,        // sleep/-novel, ghostHow+t, bite, biteAt/strikeAt
  bonds0: vec4u,    // bondOffset.xyz, shape
  bonds1: vec4u,    // bondFrame.xyz, index
  contacts0: vec4u, // contact.xyz, bondSeeds.x
  contacts1: vec4u, // contact2.xyz, bondSeeds.y
};
struct PointCellOut {
  rec: PointRec,
  // bit 0: specialFx, bit 1: alive, bit 2: hasNecks, bits 3..4: archMode (0 gran, 1 lobe, 2 flow)
  flags: u32,
};
@group(0) @binding(38) var<storage, read_write> pointRecW: array<PointRec>;
@group(0) @binding(39) var<storage, read> pointRecR: array<PointRec>;
@group(0) @binding(40) var<storage, read_write> prepArgsW: array<u32, 8>;

var<workgroup> smallN: atomic<u32>;
var<workgroup> smallBase: u32;
var<workgroup> recOvf: u32;
var<workgroup> bareN: atomic<u32>;
var<workgroup> bareBase: u32;
var<workgroup> calcN: atomic<u32>;
var<workgroup> calcBase: u32;
@compute @workgroup_size(256)
fn listMain(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_index) l: u32) {
  if (l == 0u) { atomicStore(&quadN, 0u); atomicStore(&smallN, 0u); atomicStore(&bareN, 0u); atomicStore(&calcN, 0u); }
  workgroupBarrier();
  // (every particle, or a culled view's: those of the grid rows in view)
  let culled = view.culled == 1u;
  // (few: every resolved cell on the full list, until pointPrep's bare form has compiled)
  let few = (view.flags & 2u) != 0u;
  var i = gid.x;
  var big = NONE;
  var bare = NONE;
  var calc = NONE;
  var small = NONE;
  var ra = vec4f(0.0);
  var rb = vec4u(0u);
  if (i < select(arrayLength(&parts), segs[0].y, culled)) {
    if (culled) { i = cullIndex(i); }
    let p = parts[i];
    if ((p.kind != STONE || stoneGhost(p)) && p.kind != FRAMBOID) {
      let dRaw = wrapd(p.pos - view.cam) * view.ppu;
      if (all(abs(dRaw) <= view.res * 0.5 + vec2f(max(view.ppu * 4.5, 160.0)))) {
        if (p.kind >= FIRST_LIFE && view.detail != 0u) {
          // Fast living-cell sizing: single sway probe, skipping thermal/color/pulse unless drawn as a small sprite.
          let st = swayAt(p.id);
          let hasSt = swayFresh(st, p.id);
          let g = &genomes[p.kind];
          var size = g.size * (1.0 - 0.12 * f32(roleOf(p.info)));
          let close = detailLOD(view.pointSize * size);
          size *= packFitWith(p, i, size, st, hasSt);
          var born = false;
          var novel = 0.0;
          if (close > 0.0) {
            let an = animOfWith(p, g.reproE, st, hasSt);
            born = an.born;
            novel = an.novel;
            size *= animScale(an);
          }
          if (view.level < 1.0) { size *= 1.0 - 0.22 * dryShown(p); }
          let grow = 1.0 - detailLOD(view.pointSize * size);
          if (!focusPass(p, i)) { size *= 0.7; }
          else if (view.focusOn == 1u) { size *= 1.0 + 0.12 * grow; }
          if (view.memberN > 0u && p.kind == view.memberKind && isMember(p.id)) { size *= 1.0 + 0.15 * grow; }
          if (p.id == view.selId) { size = mix(size, max(size, 1.2) * 1.5, grow); }
          let px = max(view.pointSize * size, 0.9);
          if (px <= SPRITE_UNTIL) {
            let d = wrapd(drawnPosWith(p, st, hasSt) - view.cam) * view.ppu;
            if (view.pointSize > 6.0 || all(abs(d) <= view.res * 0.5 + vec2f(60.0))) {
              let sp = spriteOfWith(p, i, st, hasSt);
              if (sp.px > 0.0) {
                ra = vec4f(d, sp.px * 0.85, 0.85);
                rb = vec4u(bitcast<vec3u>(sp.col), (sp.shape & 255u) | 256u);
                small = atomicAdd(&smallN, 1u);
              }
            }
          } else {
            let neckless = g.adhesion > ${f(DEFAULT_K.adhMin)} && (g.adhesion - view.tightFrom) / view.tightSpan > 0.5;
            if (few || born || novel > 0.0 || (px >= PLAIN_UNTIL && !neckless)) {
              big = atomicAdd(&quadN, 1u);
            } else {
              bare = atomicAdd(&bareN, 1u);
            }
          }
        } else {
          let d = wrapd(drawnPos(p) - view.cam) * view.ppu;
          // (as vsPoint culls an unresolved sprite)
          if (view.pointSize > 6.0 || all(abs(d) <= view.res * 0.5 + vec2f(60.0))) {
            let sp = spriteOf(p, i);
            if (sp.px <= 0.0) {
              // (not drawn: a grain crumbling that the stone cache still shows whole)
            } else if (sp.px <= SPRITE_UNTIL || view.detail == 0u) {
              let footprint = select(1.0, 0.85, sp.kind >= FIRST_LIFE);
              ra = vec4f(d, sp.px * footprint, footprint);
              rb = vec4u(bitcast<vec3u>(sp.col), (sp.shape & 255u) | select(0u, 256u, p.kind >= FIRST_LIFE));
              small = atomicAdd(&smallN, 1u);
            } else if (p.kind == STONE) {
              // resolved calcifying cells draw in their own dedicated morph pipeline (vsCalcify / fsCalcify)
              calc = atomicAdd(&calcN, 1u);
            } else if (few) {
              big = atomicAdd(&quadN, 1u);
            } else {
              bare = atomicAdd(&bareN, 1u);
            }
          }
        }
      }
    }
  }
  workgroupBarrier();
  let n = arrayLength(&parts);
  let recCap = min(n, POINT_REC_MAX);
  let fn0 = atomicLoad(&quadN);
  if (l == 0u) {
    let bn0 = atomicLoad(&bareN);
    let want = fn0 + bn0;
    let r0 = atomicAdd(&quadW[54], want);
    if (r0 + want <= recCap) {
      quadBase = atomicAdd(&quadW[52], fn0);
      bareBase = atomicAdd(&quadW[53], bn0);
      recOvf = 0u;
    } else {
      quadBase = atomicAdd(&quadW[1], want);
      recOvf = 1u;
    }
    calcBase = atomicAdd(&quadW[49], atomicLoad(&calcN));
    smallBase = atomicAdd(&smallArgs[1], atomicLoad(&smallN));
  }
  let qb = workgroupUniformLoad(&quadBase);
  let bb = workgroupUniformLoad(&bareBase);
  let ovf = workgroupUniformLoad(&recOvf);
  let cb = workgroupUniformLoad(&calcBase);
  let sb = workgroupUniformLoad(&smallBase);
  if (ovf == 0u) {
    if (big != NONE) { atomicStore(&quadW[QUAD_HEAD + n + qb + big], i); }
    if (bare != NONE) { atomicStore(&quadW[QUAD_HEAD + n + recCap - 1u - (bb + bare)], i); }
  } else {
    if (big != NONE) { atomicStore(&quadW[QUAD_HEAD + qb + big], i); }
    if (bare != NONE) { atomicStore(&quadW[QUAD_HEAD + qb + fn0 + bare], i); }
  }
  if (calc != NONE) { atomicStore(&quadW[QUAD_HEAD + n - 1u - (cb + calc)], i); }
  if (small != NONE) { smallW[2u * (sb + small)] = bitcast<vec4u>(ra); smallW[2u * (sb + small) + 1u] = rb; }
}
@compute @workgroup_size(1)
fn pointPrepArgs() {
  let nFull = quadR[52];
  let nBare = quadR[53];
  prepArgsW[0] = (nFull + 63u) / 64u;
  prepArgsW[1] = 1u;
  prepArgsW[2] = 1u;
  prepArgsW[3] = 0u;
  prepArgsW[4] = (nBare + 63u) / 64u;
  prepArgsW[5] = 1u;
  prepArgsW[6] = 1u;
  prepArgsW[7] = 0u;
}
struct SmallPO { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) col: vec3f, @location(2) @interpolate(flat) shape: u32 };
@vertex fn vsPointSmall(@builtin(vertex_index) vi: u32, @builtin(instance_index) inst: u32) -> SmallPO {
  let a = bitcast<vec4f>(smallR[2u * inst]);
  let b = smallR[2u * inst + 1u];
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  var o: SmallPO;
  o.pos = toClip(a.xy + corner * a.z);
  o.uv = corner * a.w;
  o.col = bitcast<vec3f>(b.xyz);
  o.shape = b.w;
  return o;
}
// (pointColor and liveShare for a sprite drawn unresolved)
@fragment fn fsPointSmall(i: SmallPO) -> PointOut {
  let far = spriteFalloff(i.uv, i.shape & 255u);
  let c = vec4f(i.col * far, far * SPRITE_COVER);
  return PointOut(c, c * select(0.0, 1.0, (i.shape & 256u) != 0u));
}
// (the living's share of the pixel, by coverage, goes to the living's layer too, light and coverage, as fsPointSmall's
// living sprites write theirs: the composite reads the living's coverage there (cellShare, their shadows, the specks
// they hide), which, left out, differed from a drawn view's too)
@fragment fn fsSplat(@builtin(position) at: vec4f) -> PointOut {
  let q = (u32(at.y) * u32(view.res.x) + u32(at.x)) * 5u;
  let c = vec4f(f32(splatR[q]), f32(splatR[q + 1u]), f32(splatR[q + 2u]), f32(splatR[q + 3u])) / SPLAT_FIX;
  let share = clamp(f32(splatR[q + 4u]) / max(f32(splatR[q + 3u]), 1.0), 0.0, 1.0);
  return PointOut(c, c * share);
}

struct PO {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) col: vec3f,
  @location(2) @interpolate(flat) shape: u32,
  @location(3) @interpolate(flat) index: u32,
  @location(4) @interpolate(flat) geom: vec4f, // radius, occupied area, motion direction
  @location(5) @interpolate(flat) morph: vec4f, // .xy: species variation, .zw: viscoelastic n=3 pear/asymmetry
  // up to three fused partners, packed as half floats: offset / own radius; radius ratio and heading;
  // ID seeds as 16-bit fractions, the third sharing a word with the plans (5 bits each, 31 = absent)
  @location(6) @interpolate(flat) bondOffset: vec3u,
  @location(7) @interpolate(flat) bondFrame: vec3u,
  @location(8) @interpolate(flat) bondSeeds: vec2u,
  // up to six planes the cell is pressed flat against, each its point nearest the center in
  // units of own radius, packed as half floats (zero: none), pushed 4 further out for another
  // species or stone: it cups/dents the cell softly, where kin share a crisp wall
  @location(9) @interpolate(flat) contact: vec3u,
  @location(11) @interpolate(flat) contact2: vec3u,
  // .xy: squashed along this axis by its length; .z: bitcast packed prey RGB color for phagosome; .w: extra event intensity
  @location(12) @interpolate(flat) squash: vec4f,
  // .x: area-restoring swell; .y: pace through the water (negative: hung/no flagellum); .z: bendFront; .w: bendRear (S-wave)
  @location(10) @interpolate(flat) jelly: vec4f,
  // .x: tissue tile fill (0..1); .y: sim seconds since last meal; .z: torpid flag (0/1); .w: sunAt(p.pos)
  @location(13) @interpolate(flat) tile: vec4f,
  // how wide the neck to each fused partner is (its blend, in units of the smaller radius: a bond's
  // 0.12, wider while a newborn buds off); and the cell's fullness, eased
  @location(14) @interpolate(flat) neck: vec4f,
  // what is happening to it: how far it has curled up into a cyst; dying (0: alive, else 1 + how it
  // died + how far along, as in ghostOf); a bite out of it (size, and angle from its heading)
  @location(15) @interpolate(flat) fx: vec4f,
};

// Five diet-guild blending weights (tpProd, tpPred, tpTest, tpScav; tpGraz = 1 - sum), shared by pointCell and cellColor.
fn dietWeights(photo: f32, dFlesh: f32, dHusk: f32, calcify: f32, tileX: f32) -> vec4f {
  let wProd = clamp(photo * 1.45, 0.0, 1.0);
  let wPred = clamp(dFlesh * 1.65, 0.0, 1.0) * (1.0 - 0.7 * wProd);
  let wTest = clamp(max(calcify * 1.35, tileX * 0.90), 0.0, 1.0);
  let wScav = clamp(dHusk * 1.45, 0.0, 1.0) * (1.0 - 0.6 * wProd) * (1.0 - 0.5 * wPred);
  let wGraz = max(0.0, 1.0 - max(max(wProd, wPred), max(wScav, wTest)));
  let wSum = max(wProd + wPred + wTest + wScav + wGraz, 1e-4);
  return vec4f(wProd, wPred, wTest, wScav) / wSum;
}
fn unpackPO(rec: PointRec, pos: vec4f, uv: vec2f) -> PO {
  var o: PO;
  o.pos = pos;
  o.uv = uv;
  o.col = rec.colPad.xyz;
  o.shape = rec.bonds0.w;
  o.index = rec.bonds1.w;
  o.geom = rec.geom;
  o.morph = rec.morph;
  o.bondOffset = rec.bonds0.xyz;
  o.bondFrame = rec.bonds1.xyz;
  o.bondSeeds = vec2u(rec.contacts0.w, rec.contacts1.w);
  o.contact = rec.contacts0.xyz;
  o.contact2 = rec.contacts1.xyz;
  o.squash = rec.squash;
  o.jelly = rec.jelly;
  o.tile = rec.tile;
  o.neck = rec.neck;
  o.fx = rec.fx;
  return o;
}

fn pointCell(ii: u32) -> PointCellOut {
  var rec: PointRec;
  rec.quad = vec4f(0.0, 0.0, 0.0, -1.0);
  rec.contacts0 = vec4u(0u, 0u, 0u, 0u);
  rec.contacts1 = vec4u(0u, 0u, 0u, 0x7fffu);
  rec.jelly = vec4f(1.0, 0.0, 0.0, 0.0);
  rec.squash = vec4f(0.0);
  rec.morph = vec4f(0.0);
  rec.tile = vec4f(0.0);
  rec.fx = vec4f(0.0);
  let p = parts[ii];
  // stone is drawn as one field of boulders (vsStone), not grain by grain
  if ((p.kind == STONE && !stoneGhost(p)) || p.kind == FRAMBOID) { return PointCellOut(rec, 0u); }
  let alive = p.kind >= FIRST_LIFE;
  var stSlot = NONE;
  var st: Sway;
  var hasSt = false;
  if (alive) {
    stSlot = swaySlotOf(p.id);
    if (stSlot != NONE) {
      st = sway[stSlot];
      hasSt = swayFresh(st, p.id);
    }
  } else if ((p.kind == HUSK && p.age < WITHER_T * 1.6 && (p.info & 15u) != 11u) || (p.kind == SILT && (p.info & 15u) == 3u && p.age < EATEN_GHOST_T)) {
    stSlot = swaySlotOf(p.id);
    if (stSlot != NONE) { st = sway[stSlot]; }
  }
  // (a newborn is drawn budding from its mother's side)
  let at = drawnPosWith(p, st, hasSt);
  let d = wrapd(at - view.cam) * view.ppu;
  // Avoid genome/partner reads for offscreen distant sprites.
  if (view.pointSize <= 6.0 && any(abs(d) > view.res * 0.5 + vec2f(60.0))) { return PointCellOut(rec, 0u); }
  let sp = spriteOfWith(p, ii, st, hasSt);
  if (sp.px <= 0.0) { return PointCellOut(rec, 0u); }
  // (a view drawing its cells twice, Engine._drawScene's split: the lean pipeline each but a new species' sparkling
  // cells, the full one those alone, as listMain sorts the main view's)
  if (view.interiorFrom < 0.0 && (sp.anim.novel > 0.0) != INTERIOR) { return PointCellOut(rec, 0u); }
  // the kind drawn: a dead cell's ghost is drawn as the cell it was
  let k = sp.kind;
  let gh = sp.ghost;
  let ghost = gh.kind != 0u;
  let col = sp.col;
  var shape = sp.shape;
  let swim = sp.swim;
  let px = sp.px;
  rec.colPad = vec4f(col, 0.0);
  rec.bonds0.w = shape;
  rec.bonds1.w = ii;
  rec.geom = vec4f(px, 1.0, 1.0, 0.0);
  // Keep the whole unresolved view cheap, including its few oversized cells.
  if (px <= 2.8 || view.detail == 0u) {
    let footprint = select(1.0, 0.85, k >= FIRST_LIFE);
    rec.quad = vec4f(d, px * footprint, footprint);
    rec.geom.x = min(px, 2.8);
    return PointCellOut(rec, select(0u, 2u, alive));
  }
  // Resolved calcifying cells draw in their own dedicated morph pipeline (vsCalcify / fsCalcify).
  if (p.kind == STONE) { return PointCellOut(rec, 0u); }
  let fine = fineLOD(px);
  // Physics flagella draw in their own slim ribbon pass (FLAGELLA_WGSL), so swimmer quads no longer need tail padding
  var extent = 1.35 + select(fine * swim * 0.65, 0.0, SHAPE_ATLAS);
  var pace = 0.0;
  let an = sp.anim;
  var actMode = 0u;
  var actU = 0.0;
  var actWorldAng = 0.0;
  if (alive) {
    // radii per second through the water (vel excludes the flow, smoothed once contactGather keeps it);
    // shells barely give; a cyst holds still
    let radii = length(select(p.vel, unpack2x16float(st.vel), hasSt)) * view.ppu / px;
    let give = 1.0 - 0.72 * min(genomes[k].calcify, 1.0);
    let rawPace = select(1.0 - exp(-radii * 0.25), unpack2x16float(st.faceW).y, hasSt);
    pace = clamp(rawPace, 0.0, 1.0) * give * (1.0 - an.sleep);
    if (hasSt) {
      let bScale = give * (1.0 - an.sleep);
      rec.jelly.z = unpack2x16float(st.bend).x * bScale;
      rec.jelly.w = unpack2x16float(st.bend2).x * bScale;
      // the squash's axis, its length the amount
      let q = unpack2x16float(st.squash) * give;
      let axis = 0.5 * atan2z(q.y, q.x);
      rec.squash = vec4f(vec2f(cos(axis), sin(axis)) * length(q), bitcast<f32>(st.mealCol), 0.0);
      rec.morph = vec4f(0.0, 0.0, unpack2x16float(st.pear) * bScale);
      let m = st.actInfo & 15u;
      let aT = unpack2x16float(st.actTime);
      if (m >= 1u && m <= 4u && aT.y > 0.01 && aT.x < aT.y) {
        let dLive = wrapd(st.actTarget - at);
        let dist = length(dLive);
        let rWorld = max(px / max(view.ppu, 1e-4), 1e-4);
        let reachR = dist / rWorld;
        if (reachR < 5.0) {
          actMode = m;
          actU = clamp(aT.x / aT.y, 0.0, 1.0);
          actWorldAng = select(f32((st.actInfo >> 4u) & 255u) / 256.0 * TAU, atan2z(dLive.y, dLive.x), dist > 1e-4);
          extent = max(extent, 1.35 + select(0.24, 0.42, m == 2u));
        }
      }
    }
    extent *= (1.0 + 0.3 * pace) * (1.0 + 0.52 * max(abs(rec.jelly.z), abs(rec.jelly.w))) * exp(length(rec.squash.xy) + 0.35 * length(rec.morph.zw));
  }
  if (ghost) {
    // room for the husk it becomes, scalded membrane blebs, and lytic cytoplasmic rupture
    extent = max(extent, 1.35 * max(view.pointSize * 0.62, 0.9) / px);
    if (gh.how == 1u) { extent = max(extent, 1.55); }
    if (gh.cause == 8u) { extent = max(extent, 1.75); }
    rec.fx.y = 1.0 + f32(gh.how) + min(gh.t, 0.999);
  }
  // room for a crumbling grain's shards as they slump apart, and their dust
  if (shape == 14u) { extent = max(extent, 2.2 * crumbleR(p) / px); }
  if (any(abs(d) > view.res * 0.5 + vec2f(px * extent))) { return PointCellOut(rec, 0u); }
  var qExtent = extent;
  let seed = renderHash(p.id);
  // cells face where they swim (a ghost as it last did); matter keeps its own orientation (its motion
  // is mostly Brownian)
  var dir = vec2f(cos(seed * TAU), sin(seed * TAU));
  if (alive) { dir = bodyDirectionWith(ii, p, st, hasSt); }
  else if (ghost && dot(gh.face, gh.face) > 1e-6) { dir = normalize(gh.face); }
  rec.geom = vec4f(px, extent, dir);
  rec.neck = vec4f(0.12, 0.12, 0.12, an.fed);
  var hasNecks = false;
  var archMode = 0u;
  if (k >= FIRST_LIFE) {
    let g = &genomes[k];
    shape = choosePlanAt(k, select(roleOf(p.info), gh.role, ghost));
    // the plan, and in the bits above it the kind it is drawn as
    rec.bonds0.w = shape | (k << 8u);
    let species = morphOfAt(k);
    rec.morph = vec4f(species, rec.morph.zw);
    // (a tree's cell hanging from its mother, or a tail's, trails no flagellum: it would run down the stalk or strand
    // beside it, docs/look.md, Hypha and stalk; its cilia stay. Said by a negative pace, which every other use takes as
    // 0: an anchored cell does not stretch as a swimmer does)
    var hung = false;
    if (alive && (g.dev.x >= 0x80000000u || tailCell(*g, p.info))) {
      let mom = intent[ii].z;
      hung = mom < arrayLength(&parts) && mom != ii && parts[mom].kind == k;
    }
    rec.jelly.y = select(pace, -pace - 1e-6, hung);
    rec.geom.y = bodyArea(shape, species) + bodyEdge(shape);
    // (a new species' sparkle, in place of sleep, which a newborn never is: negative)
    rec.fx.x = select(an.sleep, -an.novel, an.novel > 0.0);
    if (an.novel > 0.0) { extent = max(extent, 1.5); }
    rec.tile.y = an.ate;
    // Hoist per-cell heatField & sunlight reads from fragment to vertex (runs once per cell instead of per pixel)
    if ((view.flags & 1u) != 0u && px >= 4.0) {
      let thV = ${shownThermal('*g', 'waterTempAt(p.pos)')};
      rec.tile.z = select(0.0, 1.0, thV.torpid);
      rec.tile.w = select(0.0, sunAt(p.pos), g.photo > 0.15);
    }
    if (ghost) {
      rec.neck.w = gh.fed;
      rec.fx.w = gh.strikeAt - atan2z(dir.y, dir.x);
      rec.squash.w = bitcast<f32>((gh.cause & 15u) | select(0u, 16u, gh.engulfed));
    } else if (actMode != 0u) {
      let localAng = actWorldAng - atan2z(dir.y, dir.x);
      let uByte = u32(clamp(actU * 255.0, 0.0, 255.0));
      let aByte = u32(fract(localAng / TAU) * 256.0) & 255u;
      // Bits 20..31 stay zero so float exponent never hits 0xFF (NaN/Inf)
      rec.squash.w = bitcast<f32>((actMode & 15u) | (uByte << 4u) | (aByte << 12u));
    }
    if (!ghost && an.mark > 0.0) { rec.fx.z = an.mark; rec.fx.w = an.markAt - atan2z(dir.y, dir.x); }
    // All partner storage reads and frame setup happen once per cell, never per pixel.
    var plans = 0x7fffu;
    var seeds = vec3f(0.0);
    if (alive && detailLOD(min(px, view.pointSize)) > 0.0) {
      var used = 0u;
      var picked = vec2u(NONE);
      if (NECKS && px >= 6.0) {
        let it = intent[ii];
        let inN = min(bondsIn[ii * 5u], 4u);
        let own = bondKind(p, p);
        for (var c = 0u; c < 6u && used < 3u; c++) {
          var index = NONE;
          if (c < 2u) { index = select(it.z, it.w, c == 1u); }
          else if (c - 2u < inN) { index = bondsIn[ii * 5u + c - 1u]; }
          if (index == NONE || index == ii || index == picked.x || index == picked.y) { continue; }
          let partner = parts[index];
          if (partner.kind != k || !neckKind(own, k, partner)) { continue; }
          let pst = swayAt(partner.id);
          let hasPst = swayFresh(pst, partner.id);
          let ratio = cellRadiusWith(partner, g.size, g.reproE, index, pst, hasPst) / px;
          let offset = wrapd(drawnPosWith(partner, pst, hasPst) - at) * view.ppu / px;
          let reach = 1.65 * (1.0 + ratio) + 0.12 * min(1.0, ratio);
          if (dot(offset, offset) > reach * reach) { continue; }
          let pdir = bodyDirectionWith(index, partner, pst, hasPst);
          plans = (plans & ~(31u << (5u * used))) | (choosePlanAt(k, roleOf(partner.info)) << (5u * used));
          rec.bonds0[used] = pack2x16float(offset);
          rec.bonds1[used] = pack2x16float(vec2f(ratio, atan2z(pdir.y, pdir.x)));
          seeds[used] = renderHash(partner.id);
          if (used == 0u) { picked.x = index; } else if (used == 1u) { picked.y = index; }
          used++;
        }
      }
      var buds = vec3u(NONE);
      var budN = 0u;
      // (its contacts, kept beside its record: already found via stSlot!)
      let row = select(NONE, stSlot * 6u, stSlot != NONE && st.time == view.time);
      if (NECKS && px >= 6.0 && row != NONE) {
        for (var c = 0u; c < 6u && used < 3u; c++) {
          let tRaw = touch[row + c];
          if (tRaw == NONE) { break; }
          let index = tRaw & TOUCH_IDX;
          if (index >= arrayLength(&parts) || index == picked.x || index == picked.y) { continue; }
          let q = parts[index];
          if (q.kind < FIRST_LIFE) { continue; }
          let qg = &genomes[q.kind];
          if (!(g.serial == qg.serial || g.parent == qg.serial || qg.parent == g.serial)) { continue; }
          let qst = swayAt(q.id);
          let hasQst = swayFresh(qst, q.id);
          let qa = animOfWith(q, qg.reproE, qst, hasQst);
          if (an.born == qa.born) { continue; }
          let childId = select(q.id, p.id, an.born);
          let t = select(q.age, p.age, an.born) / birthDur(childId);
          let neck = 0.55 * (1.0 - smoothstep(0.2, 0.95, t));
          if (neck > 0.01) {
            let ratio = cellRadiusWith(q, qg.size, qg.reproE, index, qst, hasQst) / px;
            let offset = wrapd(drawnPosWith(q, qst, hasQst) - at) * view.ppu / px;
            let qdir = bodyDirectionWith(index, q, qst, hasQst);
            plans = (plans & ~(31u << (5u * used))) | (choosePlanAt(q.kind, roleOf(q.info)) << (5u * used));
            rec.bonds0[used] = pack2x16float(offset);
            rec.bonds1[used] = pack2x16float(vec2f(ratio, atan2z(qdir.y, qdir.x)));
            seeds[used] = renderHash(q.id);
            rec.neck[used] = 0.12 + neck;
            extent = max(extent, 1.2 + neck);
            used++;
            buds[budN] = index;
            budN++;
          }
          if (an.born) { break; }
        }
      }
      var lost = 0.0;
      var n = 0u;
      var kinTouch = 0.0;
      let ownAspect = bodyAspect(species, g.swim, max(pace, 0.0));
      if (row != NONE) {
        for (var c = 0u; c < 6u; c++) {
          let tRaw = touch[row + c];
          if (tRaw == NONE) { break; }
          let index = tRaw & TOUCH_IDX;
          let gain = smoothstep(0.0, 1.0, f32(tRaw >> 28u) / f32(TOUCH_AGE_MAX));
          if (index >= arrayLength(&parts)) { continue; }
          let other = parts[index];
          let calcG = other.kind == STONE && stoneGhost(other) && ghostOf(other).kind != 0u;
          let isStone = (other.kind == STONE || other.kind == FRAMBOID) && !calcG;
          if (any(buds == vec3u(index))) { continue; }
          var otherKind = other.kind;
          var ratio = 0.0;
          var ost: Sway;
          var hasOst = false;
          var ogh: Ghost;
          if (isStone) {
            ratio = grainRadius(other.id, other.kind == FRAMBOID) * 0.88 * view.ppu / px;
          } else if (other.kind >= FIRST_LIFE) {
            ost = swayAt(other.id);
            hasOst = swayFresh(ost, other.id);
            let og = &genomes[other.kind];
            ratio = cellRadiusWith(other, og.size, og.reproE, index, ost, hasOst) / px;
          } else {
            ogh = ghostOf(other);
            if (ogh.kind == 0u) { continue; }
            let keep = 1.0 - ghostFade(ogh.how, ogh.t);
            if (keep <= 0.02) { continue; }
            otherKind = ogh.kind;
            let gs = genomes[ogh.kind].size * (1.0 - 0.12 * f32(ogh.role));
            var gr = gs * packRoom(ogh.pack, gs);
            if (ogh.how == 3u) { gr = mix(gr, grainRadius(other.id, false) * 0.88 / 0.085, smoothstep(0.0, 1.0, calcStage(ogh.t).x)); }
            ratio = view.pointSize * gr * keep / px;
            ost = swayAt(other.id);
          }
          let oPos = select(drawnPosWith(other, ost, hasOst), other.pos, isStone);
          let offset = wrapd(oPos - at) * view.ppu / px;
          let dist = length(offset);
          if (dist > 2.6 * (1.0 + ratio) || dist < 1e-3) { continue; }
          let kin = !isStone && otherKind == k;
          if (dist <= 1.25 * (1.0 + ratio)) { kinTouch += select(0.0, 1.0 - smoothstep(0.85, 1.2, dist / (1.0 + ratio)), kin) * gain; }
          let u = offset / dist;
          let e1 = outlineReach(k, shape, species, ownAspect, dir, u, g.calcify);
          var e2 = 0.8 * ratio;
          if (!isStone) {
            var h2 = vec2f(1.0, 0.0);
            var pace2 = 0.0;
            var role2 = roleOf(other.info);
            let g2 = &genomes[otherKind];
            if (other.kind >= FIRST_LIFE) {
              h2 = bodyDirectionWith(index, other, ost, hasOst);
              pace2 = select(0.0, unpack2x16float(ost.faceW).y, hasOst) * (1.0 - 0.72 * min(g2.calcify, 1.0));
            } else {
              h2 = dirz(ogh.face);
              role2 = ogh.role;
            }
            let s2 = morphOfAt(otherKind);
            e2 = outlineReach(otherKind, choosePlanAt(otherKind, role2), s2, bodyAspect(s2, g2.swim, max(pace2, 0.0)), h2, -u, g2.calcify) * ratio;
          }
          if (dist >= 1.05 * (e1 + e2)) { continue; }
          let tFull = max(select(0.5, 0.44, kin) * e1, (dist * dist + e1 * e1 - e2 * e2) / (2.0 * dist) - 0.012);
          let t = mix(max(tFull, e1 + 0.4), tFull, gain);
          let foot = contactWord(u, t, max(e1 - t, 0.0), kin);
          if (n < 3u) { rec.contacts0[n] = foot; } else { rec.contacts1[n - 3u] = foot; }
          n++;
          let x = min(t / max(e1, 0.15), 1.0);
          lost += (acos(x) - x * sqrt(1.0 - x * x)) * (2.0 / TAU);
        }
      }
      if (g.adhesion > ${f(DEFAULT_K.adhMin)}) {
        let tightK = select(min(1.0, kinTouch), unpack2x16float(st.ease).x, hasSt);
        rec.tile.x = clamp((g.adhesion - view.tightFrom) / view.tightSpan, 0.0, 1.0) * tightK;
      }
      hasNecks = used > 0u && (rec.tile.x < 0.65 || max(rec.neck.x, max(rec.neck.y, rec.neck.z)) > 0.12);
      rec.jelly.x = 1.0 / sqrt(1.0 - 0.7 * min(lost, 0.45));
      extent *= rec.jelly.x;
      qExtent = extent;
    }
    rec.contacts0.w = pack2x16unorm(seeds.xy);
    rec.contacts1.w = (plans & 0xffffu) | (u32(seeds.z * 65535.0 + 0.5) << 16u);
    if (ghost) { rec.colPad = vec4f(sp.live, 0.0); }
    if (px >= 7.5) {
      let photoC = clamp(g.photo, 0.0, 1.0);
      let spHashC = pcgHash(g.serial ^ 0x2c1b3c6du);
      var archC = spHashC % 7u;
      if (photoC > 0.45) {
        let pPick = spHashC % 5u;
        archC = select(select(select(select(0u, 1u, pPick == 1u), 2u, pPick == 2u), 3u, pPick == 3u), 6u, pPick == 4u);
      } else if (g.dFlesh > 0.35) {
        let hPick = spHashC % 5u;
        archC = select(select(select(select(0u, 1u, hPick == 1u), 3u, hPick == 2u), 4u, hPick == 3u), 5u, hPick == 4u);
      }
      archMode = select(select(0u, 1u, archC == 2u || archC == 3u || archC == 5u), 2u, archC == 4u || archC == 6u);
    }
  }
  let hasMeal = alive && px >= 7.5 && an.ate > 0.0 && an.ate < DIGEST_T * cellTempo(p.id);
  let isNewborn = alive && px >= 7.5 && p.age < 0.10;
  let hasBite = !ghost && an.mark > 0.0;
  let biteFx = hasBite && px >= 7.5;
  let specialFx = ghost || actMode != 0u || (hasBite && px < 7.5) || an.novel > 0.0 || hasMeal || isNewborn || hasNecks;
  let flags = select(0u, 1u, specialFx) | select(0u, 2u, alive) | select(0u, 4u, biteFx) | (archMode << 3u);
  rec.quad = vec4f(d, px * qExtent, qExtent);
  return PointCellOut(rec, flags);
}

@compute @workgroup_size(64)
fn pointPrep(@builtin(global_invocation_id) gid: vec3u) {
  let idx = gid.x;
  let count = atomicLoad(&quadW[select(53u, 52u, NECKS)]);
  if (idx >= count) { return; }
  let n = arrayLength(&parts);
  let recCap = arrayLength(&pointRecW);
  let recSlot = select(recCap - 1u - idx, idx, NECKS);
  let ii = atomicLoad(&quadW[QUAD_HEAD + n + recSlot]);
  let out = pointCell(ii);
  if (out.rec.quad.w <= 0.0) { return; }
  pointRecW[recSlot] = out.rec;
  let specialFx = (out.flags & 1u) != 0u;
  let alive = (out.flags & 2u) != 0u;
  let biteFx = (out.flags & 4u) != 0u;
  let archMode = (out.flags >> 3u) & 3u;
  let px = out.rec.geom.x;
  var listId = 0u;
  if (specialFx) { listId = 0u; }
  else if (biteFx) { listId = 8u + archMode; }
  else if (!alive || px < 7.5 || (view.interiorFrom >= 1e8 && px < 30.0)) { listId = 1u; }
  else if (px <= select(22.0, 30.0, archMode == 0u)) { listId = 2u + archMode; }
  else { listId = 5u + archMode; }
  // (until the pipelines of lists 2 to 10 have compiled, list 0's, which leaves nothing out, draws their cells)
  if (listId > 1u && (view.flags & 2u) != 0u) { listId = 0u; }
  let pos = atomicAdd(&quadW[5u + listId * 4u], 1u);
  atomicStore(&quadW[QUAD_HEAD + n + recCap + listId * recCap + pos], recSlot);
}

struct RecPO {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) rec: u32,
};

@vertex fn vsPointRec(@builtin(vertex_index) vi: u32, @builtin(instance_index) inst: u32) -> RecPO {
  let n = arrayLength(&parts);
  let recCap = arrayLength(&pointRecR);
  let recSlot = quadR[QUAD_HEAD + n + recCap + REC_LIST * recCap + inst];
  let q = pointRecR[recSlot].quad;
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  var o: RecPO;
  o.pos = toClip(q.xy + corner * q.z);
  o.uv = corner * q.w;
  o.rec = recSlot;
  return o;
}

@fragment fn fsPointRec(r: RecPO) -> PointOut {
  let rec = &pointRecR[r.rec];
  var o: PO;
  o.pos = r.pos;
  o.uv = r.uv;
  o.col = rec.colPad.xyz;
  o.shape = rec.bonds0.w;
  o.index = rec.bonds1.w;
  o.geom = rec.geom;
  o.morph = rec.morph;
  if (NECKS) {
    o.bondOffset = rec.bonds0.xyz;
    o.bondFrame = rec.bonds1.xyz;
    o.bondSeeds = vec2u(rec.contacts0.w, rec.contacts1.w);
    o.neck = rec.neck;
  } else {
    o.bondOffset = vec3u(0u);
    o.bondFrame = vec3u(0u);
    o.bondSeeds = vec2u(0u, 0x7fffu);
    o.neck = vec4f(0.12, 0.12, 0.12, rec.neck.w);
  }
  o.contact = rec.contacts0.xyz;
  o.contact2 = rec.contacts1.xyz;
  if (SPECIAL_FX) {
    o.squash = rec.squash;
    o.fx = rec.fx;
  } else {
    o.squash = vec4f(rec.squash.xy, 0.0, 0.0);
    o.fx = select(vec4f(rec.fx.x, 0.0, 0.0, 0.0), vec4f(rec.fx.x, 0.0, rec.fx.z, rec.fx.w), BITE_FX);
  }
  o.jelly = rec.jelly;
  o.tile = rec.tile;
  return pointLiveOut(o);
}

@vertex fn vsPoint(@builtin(vertex_index) vi: u32, @builtin(instance_index) inst: u32) -> PO {
  let rec = pointCell(pointAt(inst)).rec;
  var o: PO;
  if (rec.quad.w <= 0.0) { o.pos = vec4f(2.0, 2.0, 0.0, 1.0); return o; }
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  return unpackPO(rec, toClip(rec.quad.xy + corner * rec.quad.z), corner * rec.quad.w);
}

@fragment fn fsPoint(i: PO) -> @location(0) vec4f { return pointColor(i); }
// Every particle as pointCell and pointColor draw one too small to resolve, whatever its size: what a world opens on,
// seen whole, at a fraction of vsPoint's compile. The page's main view draws it, by fsPointSmall, until vsPoint's lands.
@vertex fn vsPointFar(@builtin(vertex_index) vi: u32, @builtin(instance_index) inst: u32) -> SmallPO {
  let ii = pointAt(inst);
  let p = parts[ii];
  var o: SmallPO;
  o.pos = vec4f(2.0, 2.0, 0.0, 1.0);
  if ((p.kind == STONE && !stoneGhost(p)) || p.kind == FRAMBOID) { return o; }
  let d = wrapd(drawnPos(p) - view.cam) * view.ppu;
  if (any(abs(d) > view.res * 0.5 + vec2f(max(60.0, 2.0 * view.pointSize)))) { return o; }
  let sp = spriteOf(p, ii);
  if (sp.px <= 0.0) { return o; }
  let footprint = select(1.0, 0.85, sp.kind >= FIRST_LIFE);
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  o.pos = toClip(d + corner * sp.px * footprint);
  o.uv = corner * footprint;
  o.col = sp.col;
  o.shape = (sp.shape & 255u) | select(0u, 256u, p.kind >= FIRST_LIFE);
  return o;
}
// Every view also gathers the living alone (location 1), so its scene lays cells over the matter and stone
// beneath them rather than averaging them in (overCells).
struct PointOut { @location(0) all: vec4f, @location(1) live: vec4f };
fn pointLiveOut(i: PO) -> PointOut {
  let c = pointColor(i);
  // With trails (view.flags' high half: a frame's share of the history, 1 - trails) the scene keeps a living cell drawn
  // resolved whole (from 6 px) as its even fill, its line and insides only in the living alone, which the composite
  // lays over the scene wherever the cell is (overCells): a cell in place shows them as sharp as ever, and a moving one
  // leaves a smooth smear of its light, not a copy of its hairline and granules at each frame's place (a comb of
  // outlines and a trail of dots). Its coverage is weighted by that share, so where a cell has stayed the history holds
  // it once, and where it has moved on the composite does not divide its fading light back up: the wake is a long
  // exposure's, each pixel as bright as the time the cell lay over it, never brighter than the cell's mean. Its hairs
  // and tail, outside the body (no coverage, so the composite shows the scene there), keep their own light in the
  // scene at the same weight: as bright as without trails where they stay, a faint smear where they beat.
  let share = liveShare(i);
  let ts = f32(view.flags >> 16u) * (1.0 / 65535.0);
  let smear = ts > 0.0 && share >= 1.0 && min(i.geom.x, view.pointSize) >= 6.0;
  if (smear) { return PointOut(vec4f(i.col * (LIVING_MEAN / fract(i.geom.y)) * c.a + cellWhite(i.col) * cellHairs, c.a) * ts, c); }
  return PointOut(c, c * share);
}
@fragment fn fsPointLive(i: PO) -> PointOut { return pointLiveOut(i); }
// A resolved cell's even fill where cellColor drew it with coverage a (its alpha, the sprite's eased into the cell's:
// how much of the pixel the cell covers is worked back out of it), and that coverage
fn evenFill(i: PO, a: f32) -> vec4f {
  let far = spriteFalloff(i.uv, i.shape & 255u);
  let lod = detailLOD(min(i.geom.x, view.pointSize));
  let body = clamp((a - (1.0 - lod) * far * SPRITE_COVER) / max(lod, 1e-3), 0.0, 1.0);
  return vec4f(i.col * mix(far, body * LIVING_MEAN / fract(i.geom.y), lod), body);
}
// How much of a point is drawn with the living (over the matter): a ghost passes to the matter's layer
// as it becomes its husk.
fn liveShare(i: PO) -> f32 {
  if (i.geom.x <= 2.8) { return select(0.0, 1.0, parts[i.index].kind >= FIRST_LIFE); }
  if (allowMatter() && (i.shape >> 8u) < FIRST_LIFE) { return 0.0; }
  if (!SPECIAL_FX || i.fx.y <= 0.0) { return 1.0; }
  return 1.0 - ghostFade(u32(i.fx.y - 1.0), fract(i.fx.y));
}
// The pipette's bore (the page's drawBore): what it holds drawn as the cells they are, inside its glass over the
// water. The view's parts and genomes are the bore's own here (the engine's setTube): each cell where it lies in
// the glass, its genome at its kind, its heading in vel, and vel's length how out of focus it is there (world
// units, as the glass about it: the pipette comes in aslant, so the farther up it, the more); nothing about it is
// read from the world. Out of focus, each pixel is the mean of the cell seen over a disc that wide about it, the
// disc's points turned and spread a different way at every pixel and frame (so its samples blend to a fine grain,
// which the trails smooth, not to copies of the cell).
const TUBE_TAPS = 16u;
const TUBE_MAX_BLUR = 2.5; // of its radius
// A cell of the bore's or the studio's, alone: its size (px), as vsPoint sizes one close up
fn soloPx(g: Genome, info: u32) -> f32 { return max(view.pointSize * g.size * (1.0 - 0.12 * f32(roleOf(info))), 0.9); }
// and its look, its place and its bonds left to the caller (geom.x its size)
fn soloCell(p: Particle, ii: u32) -> PO {
  var o: PO;
  let g = genomes[p.kind];
  let plan = choosePlan(g, roleOf(p.info));
  o.col = unpack4x8unorm(p.col).rgb * (0.35 + 0.65 * clamp(p.energy / max(g.reproE, 0.01), 0.0, 1.4)) * view.pointGain;
  o.shape = plan | (p.kind << 8u);
  o.index = ii;
  let species = morphOf(g);
  o.morph = vec4f(species, 0.0, 0.0);
  o.geom = vec4f(soloPx(g, p.info), bodyArea(plan, species) + bodyEdge(plan), dirz(p.vel));
  o.jelly = vec4f(1.0, 0.0, 0.0, 0.0);
  o.squash = vec4f(0.0);
  o.bondSeeds = vec2u(0u, 0x7fffu);
  o.neck = vec4f(0.12, 0.12, 0.12, p.energy / max(g.reproE, 0.01));
  return o;
}
@vertex fn vsTube(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> PO {
  let p = parts[ii];
  var o = soloCell(p, ii);
  let px = o.geom.x;
  let blur = min(length(p.vel) * view.ppu / px, TUBE_MAX_BLUR);
  let extent = 1.35 + blur;
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  o.pos = toClip(wrapd(p.pos - view.cam) * view.ppu + corner * px * extent);
  o.uv = corner * extent;
  o.jelly.z = blur;
  return o;
}
// A mini-card's portrait drawn alone (setStudio, the studio): its own cells, laid out as the page placed a body
// (still, its heading in vel), and drawn as vsPoint draws a body in the water, from the studio's own cells alone:
// each fused to its bonded partners (up to three, their indices packed 10 bits each in id, 1023 none), pressed flat
// against the cells it touches, and a tight species' cells filling out to their shared walls as tissue.
@vertex fn vsStudio(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> PO {
  let p = parts[ii];
  let g = genomes[p.kind];
  var o = soloCell(p, ii);
  let px = o.geom.x;
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  var plans = 0x7fffu;
  var seeds = vec3f(0.0);
  var used = 0u;
  let own = select(bondKindOf(p.kind, p.kind, p.info, p.info), min(u32(view.bond), 7u), view.bond >= 0.0);
  for (var c = 0u; c < 3u && px >= 6.0; c++) {
    let index = (p.id >> (10u * c)) & 1023u;
    if (index == 1023u || index == ii || index >= arrayLength(&parts)) { continue; }
    let q = parts[index];
    if (q.kind != p.kind || !neckKindOf(own, p.kind, q)) { continue; }
    let ratio = soloPx(g, q.info) / px;
    let offset = (q.pos - p.pos) * view.ppu / px;
    let reach = 1.65 * (1.0 + ratio) + 0.12 * min(1.0, ratio);
    if (dot(offset, offset) > reach * reach) { continue; }
    let dir = dirz(q.vel);
    plans = (plans & ~(31u << (5u * used))) | (choosePlan(g, roleOf(q.info)) << (5u * used));
    o.bondOffset[used] = pack2x16float(offset);
    o.bondFrame[used] = pack2x16float(vec2f(ratio, atan2z(dir.y, dir.x)));
    seeds[used] = renderHash(index + 1u);
    used++;
  }
  // pressed against the cells it touches, as vsPoint's foam (all here are kin)
  var lost = 0.0;
  var n = 0u;
  for (var j = 0u; j < arrayLength(&parts) && n < 6u; j++) {
    let q = parts[j];
    if (j == ii || q.kind != p.kind) { continue; }
    let ratio = soloPx(g, q.info) / px;
    let offset = (q.pos - p.pos) * view.ppu / px;
    let dist = length(offset);
    if (dist > 1.25 * (1.0 + ratio) || dist < 1e-3) { continue; }
    let t = max(0.35, (dist * dist + 0.64 - 0.64 * ratio * ratio) / (2.0 * dist) - 0.012);
    let foot = contactWord(offset / dist, t, max(0.8 - t, 0.0), true);
    if (n < 3u) { o.contact[n] = foot; } else { o.contact2[n - 3u] = foot; }
    n++;
    let x = min(t / 0.8, 1.0);
    lost += (acos(x) - x * sqrt(1.0 - x * x)) * (2.0 / TAU);
  }
  if (g.adhesion > ${f(DEFAULT_K.adhMin)}) {
    o.tile.x = clamp((g.adhesion - view.tightFrom) / view.tightSpan, 0.0, 1.0) * min(1.0, f32(n));
  }
  o.jelly.x = 1.0 / sqrt(1.0 - 0.7 * min(lost, 0.45));
  let extent = 1.35 * o.jelly.x;
  o.pos = toClip((p.pos - view.cam) * view.ppu + corner * px * extent);
  o.uv = corner * extent;
  o.bondSeeds = vec2u(pack2x16unorm(seeds.xy), (plans & 0xffffu) | (u32(seeds.z * 65535.0 + 0.5) << 16u));
  return o;
}
@fragment fn fsTubeLive(i: PO) -> PointOut {
  var c: vec4f;
  let blur = i.jelly.z;
  var j = i;
  j.jelly.z = 0.0;
  if (i.geom.x <= 2.8 || blur < 0.02) { c = pointColor(j); }
  else {
    // (points spread evenly over the disc, a sunflower's, turned and shifted out at each pixel and frame)
    let p = parts[i.index];
    let px = vec2u(i.pos.xy);
    let seed = px.x * 1973u + px.y * 9277u + u32(view.time * 60.0) * 26699u;
    let turn = TAU * renderHash(seed);
    let shift = renderHash(seed ^ 0x9e3779b9u);
    c = vec4f(0.0);
    for (var k = 0u; k < TUBE_TAPS; k++) {
      let a = f32(k) * 2.39996 + turn;
      j.uv = i.uv + vec2f(cos(a), sin(a)) * blur * sqrt((f32(k) + shift) / f32(TUBE_TAPS));
      var tap = cellColor(j, p, p.kind, spriteFalloff(j.uv, j.shape & 255u));
      // (a cell's hairline and granules, a few bright points, glittered through so few taps: its even fill, all of it
      // by a third of its radius out of focus, as the disc's mean has it)
      tap = vec4f(mix(tap.rgb, evenFill(j, tap.a).rgb, smoothstep(0.05, 0.33, blur)), tap.a);
      c += select(tap, vec4f(0.0), dot(j.uv, j.uv) > 4.0);
    }
    c /= f32(TUBE_TAPS);
  }
  return PointOut(c, c);
}
fn pointColor(i: PO) -> vec4f {
  let far = spriteFalloff(i.uv, i.shape & 255u);
  if (i.geom.x <= 2.8) { return vec4f(i.col * far, far * SPRITE_COVER); }
  let p = parts[i.index];
  let kind = i.shape >> 8u;
  if (allowMatter() && kind < FIRST_LIFE) { return matterColor(i, p, far); }
  var c = cellColor(i, p, kind, far);
  if (SPECIAL_FX && i.fx.y > 0.0) { return ghostFinish(c, i, p); }
  // a new species: a few fine sparks twinkle about its rim, one after another, drifting out as they fade
  if (INTERIOR && SPECIAL_FX && i.fx.x < 0.0) {
    let t = 1.0 + i.fx.x;
    let lod = detailLOD(min(i.geom.x, view.pointSize));
    let w = max(0.065, 1.4 / i.geom.x);
    var light = 0.0;
    for (var j = 0u; j < 9u; j++) {
      let h = renderHash(p.id * 9u + j + 311u);
      let h2 = renderHash(p.id * 9u + j + 733u);
      // each spark lives a third of the while, the first at once, the last two thirds in
      let life = (t - 0.6 * (f32(j) + h) / 9.0) / 0.33;
      if (life <= 0.0 || life >= 1.0) { continue; }
      let ang = h2 * TAU + 0.4 * life;
      let at = vec2f(cos(ang), sin(ang)) * (0.65 + 0.2 * h + 0.35 * life);
      let d = i.uv - at;
      // a point of light with four fine rays, twinkling
      let core = exp(-dot(d, d) / (w * w * 0.25));
      let ax = d.x * d.x / (w * w);
      let ay = d.y * d.y / (w * w);
      let rays = exp(-ax * 16.0 - ay * 0.6) + exp(-ay * 16.0 - ax * 0.6);
      let twinkle = 0.65 + 0.35 * sin(view.time * (9.0 + 6.0 * h) + h2 * 40.0);
      light += (core + 0.4 * rays) * sin(3.14159265 * life) * twinkle;
    }
    let glint = min(light, 1.5) * lod;
    c += vec4f((i.col * 0.35 + vec3f(0.65) * view.pointGain) * glint * 1.2, min(glint, 1.0) * 0.4);
  }
  return c;
}
// A dead cell's last moments: the cell it was (cellColor, withering or flaring), what a burst one
// spills, and its husk fading in, in the husk's own frame, as it is drawn once the ghost is gone.
fn ghostFinish(cIn: vec4f, i: PO, p: Particle) -> vec4f {
  let how = u32(i.fx.y - 1.0);
  let t = fract(i.fx.y);
  let lod = detailLOD(min(i.geom.x, view.pointSize));
  let aa = max(0.003, 0.75 / i.geom.x);
  let ghBits = bitcast<u32>(i.squash.w);
  let dc = ghBits & 15u;
  let engulfed = (ghBits & 16u) != 0u;
  var c = cIn;
  let v = localPoint(i.uv, i.geom.zw);
  let strikeDir = vec2f(cos(i.fx.w), sin(i.fx.w));
  if (how == 1u) {
    if (engulfed) {
      // Whole-body fluid engulfment: prey halts, condenses into a rounded vacuole bolus, and recedes beneath predator membrane
      let swallow = 1.0 - smoothstep(0.18, 0.72, t);
      c *= swallow;
    } else {
      // Contact paralysis & osmotic cytolysis: brief taut turgor sheen (t < 0.22), then clean plasma-membrane split & clearing
      let taut = smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.20, 0.32, t)) * lod;
      let rimBand = smoothstep(0.60, 0.94, length(v)) * c.a;
      c = vec4f(c.rgb + cellWhite(c.rgb) * (0.28 * taut * rimBand), c.a);
      let breach = smoothstep(0.20, 0.78, t);
      let side = dot(dirz(v), strikeDir);
      let breachCone = smoothstep(0.88 - breach * 1.45, 1.06 - breach * 1.15, side);
      let shred = 0.44 * (cellGrain(v * 5.2, p.id + 5u) * 0.5 + 0.5)
        + 0.34 * (1.0 - min(length(v), 1.0)) + 0.22 * (1.0 - max(side, 0.0));
      let hole = max(breachCone * smoothstep(0.20, 0.42, t) * 0.90, smoothstep(shred - 0.08, shred + 0.08, breach * 1.16));
      c *= 1.0 - hole;
    }
  } else if (how == 2u) {
    // Grazed to death (myzocytosis): progressive cytoplasmic clearing & pigment emptying from the contact flank inward
    let biteSide = smoothstep(-0.30, 0.85, dot(v, strikeDir));
    let clearWave = smoothstep(0.02, 0.72, t) * (0.30 + 0.92 * biteSide);
    let ragged = 0.50 * (cellGrain(v * 5.0, p.id + 13u) * 0.5 + 0.5) + 0.50 * (1.0 - min(length(v), 1.0));
    let mask = 1.0 - smoothstep(ragged - 0.10, ragged + 0.10, clearWave);
    // Ahead of membrane collapse, cytoplasm pales & empties (chloroplast withdrawal)
    let emptied = smoothstep(-0.22, 0.24, clearWave - ragged + 0.22);
    let lumG = dot(c.rgb, vec3f(0.2126, 0.7152, 0.0722));
    let paleCol = mix(c.rgb, vec3f(lumG) * vec3f(0.92, 0.96, 1.02) * 0.58, 0.68 * emptied * lod);
    c = vec4f(paleCol * mask, c.a * mask);
  } else {
    // Scalded (8): warm pale heat coagulation; Frozen (10): brittle icy cyan arrest
    if (dc == 8u) {
      let heat = smoothstep(0.0, 0.35, t) * (1.0 - smoothstep(0.65, 1.0, t)) * lod;
      let coag = 0.5 + 0.5 * cellGrain(v * 8.5, p.id + 31u);
      c = vec4f(mix(c.rgb, c.rgb * vec3f(1.18, 1.04, 0.86) + vec3f(0.12, 0.09, 0.05) * coag * c.a, 0.52 * heat), c.a);
    } else if (dc == 10u) {
      let frost = (1.0 - smoothstep(0.55, 1.0, t)) * lod;
      let glint = smoothstep(0.65, 0.96, cellGrain(v * 14.0, p.id + 47u) * 0.5 + 0.5);
      c = vec4f(mix(c.rgb, vec3f(0.72, 0.90, 1.0) * (dot(c.rgb, vec3f(0.33)) + 0.10 * c.a) + vec3f(0.18, 0.24, 0.30) * glint * c.a, 0.55 * frost), c.a);
    }
  }
  let w = select(ghostFade(how, t), smoothstep(0.52, 0.95, t), how == 1u && engulfed);
  if (w <= 0.0) { return c; }
  let hpx = max(view.pointSize * 0.62, 0.9);
  let huv = i.uv * i.geom.x / hpx;
  let hseed = renderHash(p.id);
  let hdir = vec2f(cos(hseed * TAU), sin(hseed * TAU));
  let hcol = huskCol(p);
  var husk = vec4f(0.0);
  if (hpx <= 2.8) {
    let hfar = spriteFalloff(huv, 12u);
    husk = vec4f(hcol * hfar, hfar * SPRITE_COVER);
  } else {
    let hlod = detailLOD(min(hpx, view.pointSize));
    let hf = huskLight(localPoint(huv, hdir), hseed, max(0.003, 0.75 / hpx), hdir);
    husk = vec4f(hcol * mix(spriteFalloff(huv, 12u), max(0.0, hf.x), hlod), hlod * hf.y);
  }
  return mix(c, husk, w);
}
// A living cell (or a dead one's ghost, fx.y > 0) resolved: its outline fused with its partners and
// pressed flat against its neighbors, its interior and its hairs and tail.
// a soft bump for the insides' gaussians, exp(-x²) as near as a cheap polynomial gets (1 at 0, gone past 1.5)
fn insideBump(x: f32) -> f32 { let t = max(0.0, 1.0 - x * x * 0.4444); return t * t; }
// The insides' light, as shares of the even fill: the membrane's line at its peak and a doubled wall's second line (a
// cyst's, a calcified cell's)
const CELL_RIM = 2.0;
const CELL_RIM2 = 1.0;
// what the membrane's line takes from the haze for each unit of its strength and width, for a plan whose outline is
// a circle's for its area (bodyEdge: the plan's outline against that), so its light comes out of the cell's own
const RIM_TAKE = 3.5;
// the haze left under the granules once they resolve, in a pigmented cell (0.12 in an unpigmented one)
const CELL_FLOOR = 0.25;
// a small cell's body, as the ring takes its light (unpigmented, pigmented: their pigment glows)
const SMALL_BODY = 0.2;
const SMALL_BODY_PHOTO = 0.3;
// hairs and a tail
const CELL_HAIR = 0.18;
const CELL_TAIL = 0.25;
// (their light as cellColor added it to the cell's, for fsPointLive's trails: they lie outside the body, where the even
// fill it keeps in the scene has none)
var<private> cellHairs: f32;
// the pale, cool white of a cell's line, hairs and tail: as bright as its color
fn cellWhite(col: vec3f) -> vec3f { return mix(col, vec3f(dot(col, vec3f(0.2126, 0.7152, 0.0722))) * vec3f(0.89, 1.0, 1.26), 0.6); }
// a granule's tints, warm (golden) and cool (bluish), luminance 1
const GRAIN_WARM = vec3f(1.15, 0.98, 0.75);
const GRAIN_COOL = vec3f(0.86, 1.01, 1.22);
// Darkfield interior helpers: O(1) hardware-bilinear noise+gradient, world-unit Poisson scatterers, organic vacuoles & lobes.
fn dfMixU(v: u32) -> u32 {
  var x = v * 747796405u + 2891336453u;
  x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u;
  return (x >> 22u) ^ x;
}
fn dfNoise4(p: vec2f, su: u32) -> vec4f {
  let off = vec2f(f32(su & 0xffffu), f32(su >> 16u)) * (1.0 / 65536.0);
  return textureSampleLevel(noiseTex, noiseSamp, p * 0.125 + off, 0.0);
}
fn dfValNoise(p: vec2f, su: u32) -> f32 { return dfNoise4(p, su).r; }
fn dfTri(x: f32) -> f32 { return 1.0 - 2.0 * abs(fract(x) * 2.0 - 1.0); }
// O(1) organic domain-warped dark vacuole pockets: returns vec2f(vacHole: 0 inside .. 1 outside, rimCrowd).
fn dfVacuoles(q: vec2f, vScale: f32, rLo: f32, rHi: f32, su: u32, swell: f32) -> vec2f {
  let sp = clamp(0.44 / max(sqrt(vScale), 0.5), 0.20, 0.46);
  let u = q / sp;
  let ci = vec2i(floor(u));
  let h0 = dfMixU((bitcast<u32>(ci.x) * 374761393u) ^ (bitcast<u32>(ci.y) * 668265263u) ^ su);
  if (f32(h0 & 0xffffu) * (1.0 / 65536.0) > clamp(0.46 + 0.16 * vScale, 0.25, 0.76)) { return vec2f(1.0, 0.0); }
  let h1 = dfMixU(h0 ^ 0x9e3779b9u);
  let hx = f32(h0 >> 16u) * (1.0 / 65536.0);
  let hy = f32(h1 & 0xffffu) * (1.0 / 65536.0);
  let hw = f32(h1 >> 16u) * (1.0 / 65536.0);
  let ctr = vec2f(ci) + vec2f(0.25 + 0.50 * hx, 0.25 + 0.50 * hy);
  let dv = (u - ctr) * sp;
  let sx = 0.78 + 0.44 * hw;
  let sk = (hx - 0.5) * 0.38;
  let wv = vec2f(dv.x * sx + dv.y * sk, dv.y / sx);
  let rv = mix(rLo, rHi, hw * hw) * swell;
  let rn = length(wv) / max(min(rv, sp * 0.35), 1e-4);
  let hole = smoothstep(0.60, 1.04, rn);
  let crowd = smoothstep(0.78, 1.02, rn) * (1.0 - smoothstep(1.02, 1.48, rn));
  return vec2f(hole, crowd);
}
// Single-cell lattice grain evaluation (O(1), 1-hash early reject, zero-trig Brownian simmer + jewel twinkle).
fn dfGrainCell(u: vec2f, hSp: f32, zEff: f32, vis: f32, keepLam: f32, energyGain: f32, tailGain: f32, tSec: f32, su: u32, spread: f32, sparklePow: f32, still: f32) -> vec2f {
  let ci = vec2i(floor(u));
  let h0 = dfMixU((bitcast<u32>(ci.x) * 374761393u) ^ (bitcast<u32>(ci.y) * 668265263u) ^ su);
  if (f32(h0 & 0xffffu) * (1.0 / 65536.0) > keepLam) { return vec2f(0.0); }
  let h1 = dfMixU(h0 ^ 0x9e3779b9u);
  let rx = f32(h0 >> 16u) * (1.0 / 65536.0);
  let ry = f32(h1 & 0xffffu) * (1.0 / 65536.0);
  let v = f32(h1 >> 16u) * (1.0 / 65536.0);
  let ph = (0.28 + 0.54 * rx) * tSec + ry;
  // (a granule too small to resolve holds still: its simmer and twinkle, a pixel or less, read as glitter: still)
  let jit = 0.11 * (1.0 - still) * vec2f(dfTri(ph), dfTri(ph * 1.13 + 0.25));
  let ctr = vec2f(ci) + vec2f(0.5) + (vec2f(rx, ry) - 0.5) * spread + jit;
  let dv = (u - ctr) * hSp;
  let maxR = min(zEff * 2.10, hSp * 0.34);
  let u2 = dot(dv, dv) / max(maxR * maxR, 1e-6);
  if (u2 >= 1.0) { return vec2f(0.0); }
  let w = 1.0 - u2;
  let v2 = v * v; let v4 = v2 * v2; let v10 = v4 * v4 * v2;
  let tw = 1.0 + (1.0 - still) * sparklePow * v4 * 0.42 * dfTri(tSec * (0.45 + 0.85 * rx) + v * 3.7);
  let bell = w * w * w * vis * energyGain * tw;
  let bAmp = 0.56 + 0.82 * v + (6.8 * tailGain + 8.5 * sparklePow) * v10;
  let isBig = smoothstep(0.76, 0.94, v);
  return vec2f(bell * bAmp * (1.0 - isBig), bell * bAmp * isBig);
}
// O(1) world-unit Poisson darkfield micro-scatterers (2 independent rotated 1-cell lattices).
fn dfScatterCell(q: vec2f, hWorld: f32, zWorld: f32, rPx: f32, rWorld: f32, lam: f32, tailGain: f32, tSec: f32, su: u32, twoLayer: bool, spread: f32, sparklePow: f32) -> vec2f {
  let hBase = hWorld / rWorld;
  let zBase = zWorld / rWorld;
  let hPx0 = hBase * rPx;
  // The lattice coarsens by octaves as the cell shrinks on screen. It once kept its spacing 0.8-1.5 px, each granule a
  // quarter of that at most: points under a pixel, which a cell drifting a fraction of a pixel lit now on one pixel,
  // now on the next, and twinkled and simmered besides: a harsh glitter at middle zooms. Now spaced 2-4 px (the
  // fewer granules each as much brighter, gainLod, so the light they give holds), each drawn at least a pixel's
  // footprint wide (its brightness spread over that, energy kept: pxK), still while it is too small to resolve.
  let lodOld = floor(max(0.0, log2(1.55 / max(hPx0, 1e-4))));
  let lod = floor(max(0.0, log2(4.0 / max(hPx0, 1e-4))));
  if (lodOld > 4.0) { return vec2f(0.0); }
  let lodSc = exp2(lod);
  let lodOldSc = exp2(lodOld);
  let hSp = hBase * lodSc;
  let gainLod = sqr(lodSc / lodOldSc);
  let zTrue = max(zBase * (1.0 + 0.30 * lodOld), 0.54 / max(rPx, 1.0));
  let zEff = max(zTrue, 0.75 / max(rPx, 1.0));
  // (a granule's light goes as its drawn radius squared, dfGrainCell's maxR: as it was drawn, against as it is now)
  let rOld = min(zTrue * 2.10, hBase * lodOldSc * 0.25);
  let pxK = (rOld * rOld) / max(sqr(min(zEff * 2.10, hSp * 0.34)), 1e-12);
  let still = 1.0 - smoothstep(1.2, 3.5, zEff * rPx * 2.1);
  let vis = clamp((zBase * rPx * (1.0 + 0.28 * lodOld) - 0.12) / 0.34, 0.0, 1.0);
  if (vis <= 0.0) { return vec2f(0.0); }
  let rawLam = lam * (1.0 + 0.65 * lodOld);
  let keepLam = min(rawLam * 0.62, 0.92);
  let energyGain = (rawLam * 0.62) / max(keepLam, 1e-4) * gainLod * pxK;
  // Granules too small to draw cleanly (a radius under about a pixel) are drawn as the even glow they average to, so
  // they do not glitter: points of a pixel, many times as bright as what lies about them, lit and unlit as the cell
  // drifts across the pixel grid; they come in, sharp, as they grow to two pixels and more. Their mean: each granule's
  // light (its bell over its disc, pi R^2 / 4, by its mean amplitude) by how many there are a spacing squared.
  let rG = min(zEff * 2.10, hSp * 0.34);
  let sharp = smoothstep(0.9, 2.2, rG * rPx);
  let meanAmp = 0.97 + (6.8 * tailGain + 8.5 * sparklePow) / 11.0;
  let meanScale = vis * energyGain * meanAmp * 0.7854 * rG * rG / (hSp * hSp);
  var meanL = meanScale * keepLam;
  var out = vec2f(0.0);
  if (sharp > 0.0) {
    out = dfGrainCell(q / hSp, hSp, zEff, vis, keepLam, energyGain, tailGain, tSec, su, spread, sparklePow, still);
  }
  if (twoLayer) {
    let keepLam2 = min(rawLam * 0.50, 0.88);
    meanL += meanScale * keepLam2;
    if (sharp > 0.0) {
      let q2 = vec2f(q.x * 0.7986355 - q.y * 0.6018150, q.x * 0.6018150 + q.y * 0.7986355);
      out += dfGrainCell(q2 / hSp + vec2f(0.37, 0.61), hSp, zEff, vis, keepLam2, energyGain, tailGain, tSec * 1.07, su ^ 0x85ebca6bu, spread, sparklePow, still);
    }
  }
  return out * sharp + vec2f(meanL * (1.0 - sharp), 0.0);
}
// Continuous two-layer curl-warped protoplasmic flow & alveolar foam: returns vec4f(strand, pocket, node, foamSepta).
fn dfOrganicFlow(qDeep: vec2f, qCort: vec2f, sc: f32, su: u32, wXY: vec2f) -> vec4f {
  let qw1 = qDeep * sc + wXY * 0.85;
  let qw2 = vec2f(qCort.x * 0.7986355 - qCort.y * 0.6018150, qCort.x * 0.6018150 + qCort.y * 0.7986355) * (sc * 1.65) - wXY * 0.55 + vec2f(3.7, -2.3);
  let n1 = dfValNoise(qw1, su);
  let n2 = dfValNoise(qw2, su ^ 0x9e3779b9u);
  let r1 = 1.0 - abs(2.0 * n1 - 1.0);
  let r2 = 1.0 - abs(2.0 * n2 - 1.0);
  let strand = (r1 * r1 * r1) * 0.72 + pow(r2, 3.4) * 0.42;
  let node = pow(r1 * r2, 1.9);
  let nMix = 0.64 * n1 + 0.36 * n2;
  let pocket = smoothstep(0.58, 0.22, nMix);
  let foamSepta = smoothstep(0.45, 0.74, nMix) * (1.0 - 0.28 * smoothstep(0.76, 0.96, nMix));
  return vec4f(strand, pocket, node, foamSepta);
}
// Organic warped plastid lobes / translucent lipid droplets: returns vec4f(softLobe, litCrescent, glint, darkBelly).
fn dfOrgLobeLayer(u: vec2f, lightV: vec2f, su: u32, keepP: f32, isLipid: bool, tSec: f32) -> vec4f {
  let ci = vec2i(floor(u));
  let h0 = dfMixU((bitcast<u32>(ci.x) * 374761393u) ^ (bitcast<u32>(ci.y) * 668265263u) ^ su);
  if (f32(h0 & 0xffffu) * (1.0 / 65536.0) > keepP) { return vec4f(0.0); }
  let h1 = dfMixU(h0 ^ 0x9e3779b9u);
  let hx = f32(h0 >> 16u) * (1.0 / 65536.0);
  let hy = f32(h1 & 0xffffu) * (1.0 / 65536.0);
  let hw = f32(h1 >> 16u) * (1.0 / 65536.0);
  let ctr = vec2f(ci) + vec2f(0.24 + 0.52 * hx, 0.24 + 0.52 * hy);
  let dv = u - ctr;
  let sx = 0.70 + 0.56 * hw;
  let sk = (hx - 0.5) * 0.44;
  let wv = vec2f(dv.x * sx + dv.y * sk, dv.y / sx);
  let r = select(0.18 + 0.20 * hw, 0.12 + 0.16 * hw * hw, isLipid);
  let rn = length(wv) / r;
  if (rn >= 1.05) { return vec4f(0.0); }
  let t = max(0.0, 1.0 - rn * rn);
  let lobe = pow(t, select(1.40, 1.20, isLipid)) * (0.68 + 0.55 * hy);
  let nDir = wv / max(length(wv), 1e-4);
  let litArc = sqr(clamp(dot(nDir, lightV), 0.0, 1.0));
  let crescent = smoothstep(0.42, 0.82, rn) * (1.0 - smoothstep(0.82, 1.05, rn)) * litArc * (0.60 + 0.45 * hw);
  let sd = (wv - lightV * (r * 0.30)) / (r * 0.27);
  let s2 = dot(sd, sd);
  let tw = 0.78 + 0.35 * dfTri(tSec * (0.35 + 0.55 * hx) + hw * 2.9);
  let glintMask = smoothstep(0.40, 0.90, hw) * tw;
  let glint = select(0.0, (1.0 - s2) * (1.0 - s2) * glintMask, s2 < 1.0);
  let belly = smoothstep(0.92, 0.22, rn) * (0.58 + 0.42 * hw);
  return vec4f(lobe, crescent, glint, belly);
}
fn dfOrgLobes(qDeep: vec2f, qCort: vec2f, sc: f32, lightV: vec2f, su: u32, keepP: f32, isLipid: bool, wXY: vec2f, tSec: f32) -> vec4f {
  let r1 = dfOrgLobeLayer(qDeep * sc + wXY * 0.34, lightV, su, keepP, isLipid, tSec);
  let q2 = vec2f(qCort.x * 0.7986355 - qCort.y * 0.6018150, qCort.x * 0.6018150 + qCort.y * 0.7986355);
  let r2 = dfOrgLobeLayer(q2 * (sc * 1.18) - wXY * 0.24 + vec2f(0.41, 0.67), lightV, su ^ 0x6c8e9cf5u, keepP * 0.82, isLipid, tSec * 1.09);
  return max(r1, r2);
}
// How far out in the nucleus a point of the cell's frame q lies (1 its edge), its edge wavering by the cell's seed,
// pinched in two while a bud is still joined to the cell (its widest neck, vsPoint's 0.12 and up to 0.55 more)
fn nucleusAt(q: vec2f, s: vec2f, seed: f32, plan: u32, neckMax: f32) -> f32 {
  let division = smoothstep(0.0, 0.25, neckMax - 0.12);
  var center = vec2f((s.x - 0.5) * 0.22, (seed - 0.5) * 0.26);
  if (plan == 8u) { center = vec2f(-0.43, -0.06); }
  if (plan == 3u) { center = vec2f(-0.35, 0.02); }
  if (plan == 9u) { center = vec2f(0.2, 0.0); }
  let nq = q - center;
  let wob = abs(fract(nq.yx * vec2f(5.3, 4.1) + seed * vec2f(7.0, 3.0)) * 2.0 - 1.0);
  return length(vec2f(abs(nq.x) - division * 0.17, nq.y) / vec2f(0.17 + division * 0.04, 0.21 - division * 0.055))
    + 0.1 * (wob.x + wob.y - 1.0);
}
fn cellColor(i: PO, p: Particle, kind: u32, far: f32) -> vec4f {
  let lod = detailLOD(min(i.geom.x, view.pointSize));
  let seed = renderHash(p.id);
  let aa = max(0.003, 0.75 / i.geom.x);
  let myPlan = i.shape & 255u;
  // coverage of a resolved cell or grain, written to alpha: the composite divides overlapping light
  // by it, so stacked cells and matter average into one translucent layer instead of summing
  var cover = 0.0;
  {
    let g = &genomes[kind];
    // curled up into a cyst (0..1); dead and withering (0..1); a bite out of it
    let sleep = max(i.fx.x, 0.0);
    // a new species, just born
    let novel = select(0.0, max(-i.fx.x, 0.0), SPECIAL_FX);
    let dying = select(0.0, fract(i.fx.y), SPECIAL_FX && i.fx.y > 0.0);
    let burst = SPECIAL_FX && i.fx.y >= 2.0 && i.fx.y < 3.0;
    let sqBits = select(0u, bitcast<u32>(i.squash.w), SPECIAL_FX);
    let ghHow = select(0u, u32(i.fx.y - 1.0), SPECIAL_FX && i.fx.y > 0.0);
    let ghCause = select(0u, sqBits & 15u, SPECIAL_FX && i.fx.y > 0.0);
    let ghEngulf = SPECIAL_FX && i.fx.y > 0.0 && (sqBits & 16u) != 0u;
    let actMode = select(0u, select(sqBits & 15u, 0u, i.fx.y > 0.0), SPECIAL_FX);
    let still = max(sleep, min(1.0, dying * 4.0));
    let s = i.morph.xy;
    let pear = i.morph.zw;
    let inside = interiorLOD(i.geom.x);
    let fine = select(fineLOD(i.geom.x), 0.0, small());
    var membraneSD = 0.0;
    var q = vec2f(0.0);
    var sd = 0.0;
    // One outline call site for self and its partners keeps the twelve-plan
    // switch out of duplicated inline code. Partner frames die before the interior.
    // A swollen cell's own frame is shrunk to match; partners keep the shared one.
    let swell = i.jelly.x;
    let pace = i.jelly.y;
    let bend = i.jelly.zw;
    // the widest neck to a partner: the outline reaches no farther past the membrane
    let neckMax = max(0.12, max(i.neck.x, max(i.neck.y, i.neck.z)));
    var own = i.uv / swell;
    if (SPECIAL_FX && burst && ghEngulf) {
      // Prey being swallowed whole: squeezes narrow & stretches down the predator's gullet along strikeDir
      let sAng = i.fx.w + atan2z(i.geom.w, i.geom.z);
      let sAx = vec2f(cos(sAng), sin(sAng));
      let swT = smoothstep(0.05, 0.72, dying);
      let al = dot(own, sAx);
      let shrink = 1.0 + 1.35 * swT;
      own = ((own - sAx * al) * (1.0 + 0.85 * swT) + sAx * al * (1.0 - 0.25 * swT)) * shrink;
    }
    let squashed = length(i.squash.xy);
    if (squashed > 0.0) {
      let axis = i.squash.xy / squashed;
      let along = dot(own, axis);
      own = (own - axis * along) * exp(-squashed) + axis * along * exp(squashed);
    }
    // Its contacts, read once: the nearest contact plane at this pixel (kin share crisp Voronoi walls;
    // non-kin cells & stone boulders softly cup/indent the lipid membrane with parabolic cushion falloff).
    var fill = 0.0;
    var plane = -1e9;
    var planeSoft = 0.05;
    var cuts = 0.0;
    var squeezed = vec2f(0.0);
    let toward = own / max(length(own), 1e-4);
    for (var c = 0u; c < 6u; c++) {
      let word = select(i.contact2[c % 3u], i.contact[c % 3u], c < 3u);
      if ((word >> 31u) == 0u) { break; }
      let kin = (word & 0x40000000u) != 0u;
      let ang = f32(word & 4095u) * (TAU / 4096.0);
      let t = f32((word >> 12u) & 1023u) * (2.5 / 1023.0);
      let normal = vec2f(cos(ang), sin(ang));
      // Squeezed back where it presses on a neighbor (push: how far its outline reaches past where the two meet), within
      // the overlap's breadth, so its shape and what lies in it (a vacuole's rim) are compressed against the neighbor
      // rather than cut; only a tissue's cells are cut, flat at their shared wall, as far as they are tissue, and where
      // the squeeze falls short the rest overlap rather than lose a piece
      let push = f32((word >> 22u) & 255u) * (1.2 / 255.0);
      let x = dot(i.uv, normal);
      // (only where it pushes, and on its side toward the neighbor)
      if (push > 0.0 && x > 0.0) {
        let y = dot(i.uv, vec2f(-normal.y, normal.x));
        let breadth = sqrt(1.6 * push) + 0.12;
        squeezed += normal * (push * smoothstep(0.0, max(t, 0.05), x) * (1.0 - smoothstep(breadth, 1.8 * breadth + 0.1, abs(y))));
      }
      let level = select(-1e3, x - t - (1.0 - i.tile.x) * 4.0, kin && i.tile.x > 0.0);
      if (level > plane) { plane = level; planeSoft = select(0.18, 0.05, kin); }
      cuts += 1.0;
      // (a tissue's cell fills out toward a kin it presses on as far as it presses: by its push, which is nothing as the two
      // part, so the fill eases away as they drift apart; by its wall's distance, it was whole up to the contact's last
      // frame and gone the next)
      if (kin && i.tile.x > 0.0) { fill = max(fill, smoothstep(0.15, 0.75, dot(toward, normal)) * smoothstep(0.0, 0.18, push)); }
    }
    own += squeezed * ((1.0 - i.tile.x) / swell);
    // Without the interior (INTERIOR false) a pixel's light is its coverage alone, and a pixel deep enough inside its
    // own outline is covered whatever its partners and contact planes make of it: the partners only widen the outline
    // (a smooth union) and the plane (a cut, a max, then a soft bump of at most a quarter of its softness, 0.04) only
    // as far as it reaches (the seam's wander at most 0.09): such a pixel skips its partners' outlines and the seam.
    let reach = plane + 0.09;
    var whole = false;
    for (var j = 0u; j < 4u; j++) {
      var uv = own;
      var dir = i.geom.zw;
      var radius = i.geom.x;
      var cellSeed = seed;
      var plan = myPlan;
      var ratio = 1.0;
      var flags = 0u;
      if (j > 0u) {
        if (!NECKS) { break; }
        if (!INTERIOR && j == 1u) { whole = max(membraneSD, reach) + 0.04 * cuts < -aa; }
        if (whole) { break; }
        // a tile of tissue meets its partners at a shared wall, not a neck (the neck thinning away as the cell becomes
        // tissue, 0.35 to 0.65, rather than gone at once at a half)
        if (i.tile.x >= 0.65) { break; }
        // The partner draws itself beyond our narrow union band. Owned pixels
        // need no further outlines or interior work.
        // Deep inside, the union only darkens sd further where rim, wall and relief are all spent;
        // below 6 px (vsPoint gathers no partners) the fused neck would be under a pixel wide.
        if (lod <= 0.0 || i.geom.x < 6.0 || membraneSD > neckMax + aa || membraneSD < -0.45) { break; }
        flags = (i.bondSeeds.y >> (5u * (j - 1u))) & 31u;
        if (flags == 31u) { break; }
        let offset = unpack2x16float(i.bondOffset[j - 1u]);
        let shape = unpack2x16float(i.bondFrame[j - 1u]);
        ratio = shape.x;
        let blend = i.neck[j - 1u] * min(1.0, ratio) * (1.0 - smoothstep(0.35, 0.65, i.tile.x));
        if (membraneSD > blend + aa) { continue; }
        let delta = i.uv - offset;
        let bound = ratio * 1.65 + blend + 0.75 / i.geom.x;
        if (dot(delta, delta) > bound * bound) { continue; }
        uv = delta / ratio;
        dir = vec2f(cos(shape.y), sin(shape.y));
        radius *= ratio;
        cellSeed = select(unpack2x16unorm(i.bondSeeds.x)[min(j - 1u, 1u)], f32(i.bondSeeds.y >> 16u) / 65535.0, j == 3u);
        plan = flags;
      }
      let outline = cellOutline(uv, dir, radius, cellSeed, plan, kind,
        vec4f(g.swim, g.pulse, g.calcify, g.dFlesh), s, pace, select(vec2f(0.0), bend, j == 0u), select(vec2f(0.0), pear, j == 0u), vec2f(still, sleep));
      if (j == 0u) {
        var osd = outline.sd;
        let qL = outline.q;
        let a = atan2z(qL.y, qL.x);
        // Microscope-authentic whole-body membrane mechanics during biological interactions (NO cartoon protruding mouths/arms!)
        if (SPECIAL_FX && actMode != 0u) {
          let actU = f32((sqBits >> 4u) & 255u) / 255.0;
          let actAng = f32((sqBits >> 12u) & 255u) / 256.0 * TAU;
          let cA = cos(actAng); let sA = sin(actAng);
          let pA = vec2f(qL.x * cA + qL.y * sA, -qL.x * sA + qL.y * cA);
          if (actMode == 1u) {
            // Grazer flush myzocytosis: anterior membrane flattens/molds softly against producer's curve (zero poking snout!)
            let env = sin(3.14159265 * clamp(actU / 0.88, 0.0, 1.0));
            let amoeboid = myPlan <= 2u || myPlan == 7u;
            let front = smoothstep(0.18, 0.85, pA.x);
            let sideSpread = exp(-sqr((pA.x - 0.42) / 0.36)) * smoothstep(0.18, 0.72, abs(pA.y));
            if (amoeboid) {
              // Soft amoeboid spreading/wetting flush along the target's membrane curve
              osd += env * (0.14 * front * exp(-pA.y * pA.y * 2.6) - 0.11 * sideSpread);
            } else {
              // Ciliate/streamlined anterior contact flattening + subtle peristaltic ingestion ripple
              let peri = 0.052 * sin(pA.x * 5.2 + actU * TAU * 2.4) * smoothstep(-0.6, 0.6, pA.x);
              osd += env * (0.12 * front * exp(-pA.y * pA.y * 3.0) - 0.055 * sideSpread + peri);
            }
          } else if (actMode == 2u) {
            // Whole-body fluid phagocytosis: cell flows broadly over the prey, swelling & rounding smoothly around it (zero crab claws!)
            let wrapEnv = sin(3.14159265 * clamp(actU / 0.92, 0.0, 1.0));
            let fullSwell = smoothstep(0.18, 0.65, actU) * (1.0 - smoothstep(0.75, 1.0, actU));
            let frontWrap = smoothstep(0.05, 0.75, pA.x) * (1.0 - smoothstep(0.35, 0.72, actU));
            // Broad fluid broadening around the prey + subtle soft anterior embrace fold during initial contact, then plump rounding
            let lateralWrap = exp(-sqr((pA.x - 0.22) / 0.55)) * smoothstep(0.15, 0.85, abs(pA.y));
            let softCup = frontWrap * exp(-pA.y * pA.y * 3.8) * 0.14;
            osd += softCup - wrapEnv * (0.14 * lateralWrap + 0.06 * smoothstep(-0.3, 0.5, pA.x)) - fullSwell * 0.11;
          } else if (actMode == 3u) {
            // Contact paralysis / extrusome tap: brief viscoelastic anterior flattening on collision (zero protruding spear!)
            let tap = smoothstep(0.0, 0.14, actU) * (1.0 - smoothstep(0.18, 0.52, actU));
            let front = smoothstep(0.32, 0.90, pA.x) * exp(-pA.y * pA.y * 3.2);
            osd += tap * 0.13 * front;
          } else {
            // Scavenger flush detrital molding + gentle peristaltic settling wave against the husk
            let env = sin(3.14159265 * actU);
            let front = smoothstep(0.20, 0.86, pA.x);
            let sideSpread = exp(-sqr((pA.x - 0.36) / 0.40)) * smoothstep(0.18, 0.78, abs(pA.y));
            let peri = 0.048 * sin(pA.x * 4.5 + actU * TAU * 2.5);
            osd += env * (0.15 * front * exp(-pA.y * pA.y * 2.4) - 0.09 * sideSpread + peri);
          }
        }
        // Death membrane mechanics sculpted directly into the cell's own outline (O(1), zero loops)
        if (SPECIAL_FX && dying > 0.0) {
          if (SPECIAL_FX && burst && ghEngulf) {
            // Engulfed prey rounds up and condenses smoothly into a compact spherical food vacuole inside the predator
            let cond = smoothstep(0.05, 0.55, dying);
            osd = mix(osd, length(qL) - 0.66, cond);
          } else if (burst && !ghEngulf) {
            // Contact paralysis -> taut osmotic turgor swell + brief shudder -> sudden cytolysis deflation!
            let swellT = smoothstep(0.0, 0.16, dying) * (1.0 - smoothstep(0.22, 0.36, dying));
            let shud = smoothstep(0.0, 0.05, dying) * (1.0 - smoothstep(0.18, 0.34, dying));
            let deflate = smoothstep(0.22, 0.78, dying);
            let flank = smoothstep(0.05, 0.88, dot(dirz(qL), vec2f(cos(i.fx.w), sin(i.fx.w))));
            osd += -0.095 * swellT + shud * 0.026 * sin(a * 11.0 + dying * 54.0 + seed * 19.0)
              + deflate * (0.13 * flank + 0.036 * sin(a * 9.0 + seed * 23.0));
          } else if (ghHow == 2u) {
            // Grazed to death: asymmetric turgor deflation & wrinkling from the depleted contact flank
            let biteSide = smoothstep(-0.20, 0.85, dot(dirz(qL), vec2f(cos(i.fx.w), sin(i.fx.w))));
            osd += smoothstep(0.04, 0.80, dying) * (0.22 * biteSide + 0.042 * sin(a * 11.0 + seed * 31.0) + 0.022 * sin(a * 19.0 + seed * 7.0));
          } else if (!burst) {
            osd += smoothstep(0.0, 0.7, dying) * (0.04 * sin(a * 9.0 + seed * 31.0) + 0.025 * sin(a * 19.0 + seed * 7.0));
            if (ghCause == 8u) {
              // O(1) polar-sector plasma-membrane blebbing (5 staggered hyaline blisters around the rim)
              let sec = floor((a - seed * TAU) * (5.0 / TAU) + 0.5);
              let bh = fract(sin(sec * 127.1 + seed * 311.7) * 43758.5453);
              let ba = (sec + 0.25 * (bh - 0.5)) * (TAU / 5.0) + seed * TAU;
              let bLocal = sin(3.14159265 * clamp(smoothstep(0.04, 0.88, dying) * (1.20 - 0.28 * bh), 0.0, 1.0));
              let bPos = vec2f(cos(ba), sin(ba)) * (0.64 + 0.20 * bLocal);
              osd = smoothUnion(osd, length(qL - bPos) - (0.18 + 0.10 * bh) * bLocal, 0.08);
            } else if (ghCause == 10u) {
              osd += 0.018 * (1.0 - dying) * abs(sin(a * 6.0 + seed * 17.0));
            }
          }
        }
        // Living producer turgor depression: subtle soft membrane sag where cytoplasm was drained (no Pac-Man apple-bite!)
        if ((SPECIAL_FX || BITE_FX) && i.fx.z > 0.0) {
          let at = vec2f(cos(i.fx.w), sin(i.fx.w)) * 0.96;
          let r = 0.17 * i.fx.z + 0.016 * i.fx.z * i.fx.z * sin(a * 13.0 + seed * 41.0);
          osd = -smoothUnion(-osd, length(qL - at) - r, 0.18);
        }
        membraneSD = mix(osd, length(own) - 0.97, i.tile.x * fill) * swell;
        sd = membraneSD;
        q = qL;
      } else {
        let partnerSD = outline.sd * ratio;
        let blend = i.neck[j - 1u] * min(1.0, ratio) * (1.0 - smoothstep(0.35, 0.65, i.tile.x));
        sd = smoothUnion(sd, partnerSD, blend);
      }
    }
    let resolved = smoothstep(0.7, 1.5, i.geom.x * 0.018) * fine;
    let swimmer = resolved > 0.0 && g.swim > 0.05 && still < 0.99;
    let hairRange = membraneSD < 0.035 + 4.0 * (0.018 + aa);
    // Well clear of the membrane (contacts only cut the body back, and the partners were skipped out
    // here) and of any hairs or tail, the pixel is empty: leave before the rest (with a
    // margin for the outline's antialiasing).
    if (membraneSD > max(neckMax, 0.035 + 4.0 * (0.018 + aa)) + 3.0 * aa) {
      var tail = false;
      if (!SHAPE_ATLAS && swimmer) {
        var motion = localPoint(i.uv / swell, i.geom.zw) * vec2f(1.0 / bodyAspect(s, g.swim, max(pace, 0.0)), bodyAspect(s, g.swim, max(pace, 0.0)));
        motion.y -= bendShift2(motion.x, bend.x, bend.y);
        tail = motion.x > -1.9 && motion.x < -0.6 && abs(motion.y) < 0.148 + aa;
      }
      if (!tail) { return vec4f(i.col * far * (1.0 - lod), far * SPRITE_COVER * (1.0 - lod)); }
    }
    // Flattened against the cells it presses on: a soft intersection with each contact plane. The
    // seam wanders a little, as pressed membranes do; the wander is taken in the world, so the two
    // cells on either side of a seam agree on it. It is found only where the nearest plane can reach the
    // pixel (the wander is at most 0.09). It fades in from 12 pixels, where it is under a pixel.
    var pressed = -1.0;
    let wanders = select(0.0, smoothstep(12.0, 24.0, i.geom.x), DETAIL_TIER >= 2u);
    if (!whole && plane + 0.09 >= min(sd - planeSoft, -0.15)) {
      var wander = 0.0;
      if (DETAIL_TIER >= 2u && wanders > 0.0) {
        let seamAt = (p.pos + i.uv * i.geom.x / view.ppu) * (6.0 / view.linkR);
        wander = (0.06 * cellGrain(seamAt, 0u) + 0.03 * cellGrain(seamAt * 2.7, 1u)) * wanders;
      }
      let cutAt = plane + wander;
      pressed = max(pressed, cutAt);
      let h = max(planeSoft - abs(sd - cutAt), 0.0) / planeSoft;
      sd = max(sd, cutAt) + h * h * planeSoft * 0.25;
    }
    let body = 1.0 - smoothstep(-aa, aa, sd);
    // Reconstruct motion only after the partner loop; no partner structs or
    // unneeded hair coordinates stay live across the organelle loop.
    let aspect = bodyAspect(s, g.swim, max(pace, 0.0));
    var tailRange = false;
    if (!SHAPE_ATLAS && body <= 0.0 && swimmer && !hairRange) {
      var motion = localPoint(i.uv / swell, i.geom.zw) * vec2f(1.0 / aspect, aspect);
      motion.y -= bendShift2(motion.x, bend.x, bend.y);
      tailRange = motion.x > -1.9 && motion.x < -0.6 && abs(motion.y) < 0.148 + aa;
    }
    let appendages = swimmer && (body > 0.0 || hairRange || tailRange);
    if (body <= 0.0 && !appendages) { return vec4f(i.col * far * (1.0 - lod), far * SPRITE_COVER * (1.0 - lod)); }
    // The cell's light in parts, each a share of its even fill (1): lc in the species' color, lw in a pale, cool
    // white of the same brightness, lt a granule's warm (+) or cool (-) tint. Flat cytoplasm is cheap at silhouette
    // LOD; the membrane and the insides only move that light about.
    var lc = 1.0;
    var lw = 0.0;
    var lt = 0.0;
    // The membrane, in both pipelines from 4 px a radius (so a small cell is a bright outline about a dim middle, as
    // darkfield shows one): a hairline just inside the outline (1.2% of the radius, never under a pixel), bright on
    // the side toward the light (TO_LIGHT, every cell's: the square of how far toward it) and fading to almost nothing
    // on the far one, and brighter and dimmer in stretches along it (a triangle wave of the cell's own frame); a
    // cyst's or a calcified cell's wall doubled (with the insides). What it takes, the haze gives up: its share of the
    // whole by the plan's outline against its area (bodyEdge), so a cell's light holds as it resolves (render.test).
    // (Cheap on purpose: a normalized flank and a second wave along it cost 4% of the scene pass on an RTX 2080.)
    let dim = 1.0 - 0.55 * dying;
    let photo = clamp(g.photo, 0.0, 1.0);
    let insides = select(0.0, 1.0, (INTERIOR && SPECIAL_FX && (view.interiorFrom < 0.0 || novel > 0.0)) || (view.interiorFrom > 0.0 && view.interiorFrom < 1e8));
    let shown = smoothstep(10.0, 28.0, i.geom.x) * inside;
    let nucleus = smoothstep(6.0, 13.0, i.geom.x) * insides;
    let given = max(shown, 0.36 * smoothstep(5.0, 13.0, i.geom.x)) * insides;
    let base = mix(0.12, CELL_FLOOR, photo);
    let bodyFloor = mix(mix(SMALL_BODY, SMALL_BODY_PHOTO, photo), base, shown);
    var haze = 1.0;
    var rimPrism = 0.0;
    var ectoFade = 0.0;
    let lightDot = clamp(dot(i.uv, TO_LIGHT) * 1.5, -1.0, 1.0);
    if (i.geom.x > 2.8) {
      let side = lightDot;
      let calmRim = 1.0 - still;
      var along = 0.62;
      var microBead = 0.5;
      var memWob = 0.0;
      if (abs(sd) < 0.13) {
        if (insides > 0.5 && i.geom.x > 6.0) {
          let suRim = pcgHash(p.id ^ 0x517cc1b7u);
          let rip = vec2f(sin(view.anim * 0.42 + seed * TAU), cos(view.anim * 0.37 - seed * TAU)) * (0.08 * calmRim);
          let mn = dfNoise4(q * 3.8 + rip, suRim);
          along = clamp(0.24 + 0.98 * mn.r + 0.24 * (mn.a - 0.5), 0.10, 1.38);
          microBead = mn.a;
          memWob = select(0.0, (mn.r - 0.5) * 0.0085 * smoothstep(14.0, 42.0, i.geom.x) * (1.0 - 0.55 * g.calcify), DETAIL_TIER >= 2u);
        } else {
          along = abs(fract(dot(q, vec2f(1.9, 2.3)) + seed * 3.1) * 2.0 - 1.0);
        }
      }
      let wallStiff = clamp(photo * 0.72 + g.calcify * 0.85 + i.tile.x * 0.45, 0.0, 1.0);
      let baseW = mix(0.0096, 0.0128, wallStiff);
      let w = max(baseW * (0.68 + 0.62 * along), 1.05 * aa);
      let wm = max(baseW, 1.05 * aa);
      // Oblique darkfield condenser grazing calibrated to preserve integrated rim light across LOD transitions
      let litFlank = sqr(0.95 + 0.95 * side) * (0.48 + 0.86 * along);
      let rimType = select(1.0, mix(0.94, 1.12, wallStiff) * (1.0 + 0.10 * clamp(g.calcify, 0.0, 1.0)), insides > 0.5);
      let rimK = 0.715 * litFlank * rimType;
      let code = floor(i.geom.y);
      let e8 = floor(code * (1.0 / 64.0));
      let edge = mix(e8, code - 64.0 * e8, smoothstep(8.0, 18.0, i.geom.x)) * 0.04;
      let closeMem = select(0.0, smoothstep(14.0, 38.0, i.geom.x) * insides, DETAIL_TIER >= 2u);
      let take = RIM_TAKE * edge * wm * rimType * (1.0 + closeMem * (0.14 + 0.18 * wallStiff));
      // (a cell a few pixels across, just resolved from its sprite, is mostly its ring of light, as a darkfield shows it; the
      // ring hands its light back to the fill by 7 px, where the cell is seen whole, so a mat at a middle zoom keeps its
      // color rather than going dark inside bright rims between the sprites' look and the insides')
      let ring = (1.0 - bodyFloor) * smoothstep(2.8, 3.5, i.geom.x) * (1.0 - smoothstep(3.5, 7.0, i.geom.x)) * (1.0 - given);
      let wall = max(CELL_RIM * smoothstep(2.8, 12.0, i.geom.x), ring / take) * (1.0 + 0.5 * novel) * dim;
      let wall2 = CELL_RIM2 * max(clamp(g.calcify, 0.0, 1.0), sleep) * inside * dim;
      let flat = smoothstep(-w, w, pressed - membraneSD);
      let sEdge = sd + memWob * (1.0 - flat);
      let outerLine = wall * insideBump((sEdge + w * (1.0 - flat)) / w);
      let innerWall = closeMem * (1.0 - flat) * wall * (0.18 + 0.22 * wallStiff) * insideBump((sEdge + w * 3.1) / (w * 1.35)) * (0.65 + 0.70 * microBead);
      let cystLine = wall2 * (1.0 - flat) * insideBump((sEdge + (microBead - 0.5) * 0.016 + 4.6 * w) / w);
      let line = (outerLine + innerWall + cystLine) * rimK;
      let ectoBand = smoothstep(-0.11, -0.012, sd) * (1.0 - smoothstep(-0.014, 0.002, sd));
      let ectoVeil = ectoBand * closeMem * (1.0 - flat) * (0.14 + 0.22 * microBead) * (0.55 + 0.65 * max(side, 0.0)) * dim;
      let trough = closeMem * (1.0 - flat) * exp(-sqr((sEdge + w * 2.05) / max(w * 0.78, 1e-4))) * (0.30 + 0.20 * wallStiff);
      ectoFade = trough;
      haze = max(0.05, 1.0 - take * (wall + wall2) + RIM_TAKE * edge * given * (1.0 - bodyFloor) * (0.045 + 0.018 * photo));
      let pw = 0.18 + 0.42 * shown;
      let rimWhite = outerLine * rimK * (0.24 + 0.40 * shown) + (innerWall + cystLine) * rimK * pw * 0.55;
      lc = haze * (1.0 - trough) + max(0.0, line - rimWhite) + ectoVeil * 0.75;
      lw = rimWhite + ectoVeil * 0.28;
      rimPrism = (outerLine * 1.15 - innerWall * 0.7) * rimK * side * select(0.0, 0.22 * smoothstep(4.0, 14.0, i.geom.x), insides > 0.5);
    }
    let calm = 1.0 - still;
    var extraRgb = vec3f(0.0);
    var typeTint = vec3f(1.0);
    var typeTintK = 0.0;
    if (body > 0.0 && (given > 0.0 || nucleus > 0.0)) {
      let a0 = bodyAspect(s, g.swim, 0.0);
      let gq = q * vec2f(a0, 1.0 / a0);
      let rpx = i.geom.x;
      let rho = clamp(length(gq), 0.0, 1.0);
      let rho2 = rho * rho;
      let edgeD = clamp(-sd, 0.0, 1.0);
      let su = pcgHash(p.id ^ (g.serial * 0x9e3779b9u));

      if (DETAIL_TIER == 0u || rpx < 7.5) {
        let shareS = max(haze - bodyFloor, 0.0) * given;
        let cphS = seed * TAU;
        let qS = gq * 2.6 + vec2f(sin(view.anim * 0.55 + cphS), cos(view.anim * 0.48 - cphS)) * (0.18 * calm);
        let nS = dfValNoise(qS + vec2f(seed * 9.0, seed * 17.0), su);
        let hollow = mix(0.72, 1.34, rho2 * 0.55 + 0.45 * nS);
        let hznS = dim * (haze - shareS) * hollow;
        let spkS = (0.52 + 1.85 * pow(max(nS - 0.32, 0.0) / 0.68, 1.7)) * shareS * dim;
        lc += hznS - dim * haze + spkS * 0.78;
        lw += spkS * 0.28;
        lt += (spkS * 0.22 - (1.0 - hollow) * 0.12);
      } else {
        let full = clamp(i.neck.w, 0.0, 1.2);
        let isNewborn = select(0.0, 1.0 - smoothstep(0.0, 0.10, p.age), SPECIAL_FX);
        let ageOld = clamp(p.age * 0.025, 0.0, 1.0);
        let torp = i.tile.z;
        let coldSlow = (1.0 - 0.90 * torp) * (1.0 - 0.95 * sleep) * (1.0 - 0.85 * dying);
        let digT = select(1.0, DIGEST_T * cellTempo(p.id), SPECIAL_FX);
        let mealAmt = select(0.0, select(0.0, smoothstep(0.0, 0.08, i.tile.y) * (1.0 - smoothstep(0.45, 1.0, i.tile.y / digT)), i.tile.y < digT), SPECIAL_FX);
        let bite = select(0.0, clamp(i.fx.z, 0.0, 1.0), SPECIAL_FX || BITE_FX);
        let metab = (0.48 + 0.52 * full + 0.48 * clamp(pace, 0.0, 1.0) + 0.55 * mealAmt) * coldSlow;

        let cph = seed * TAU;
        let crA = cos(cph); let srA = sin(cph);
        let qRot = vec2f(gq.x * crA - gq.y * srA, gq.x * srA + gq.y * crA);
        let lightRot = vec2f(TO_LIGHT.x * crA - TO_LIGHT.y * srA, TO_LIGHT.x * srA + TO_LIGHT.y * crA);
        let tSim = view.anim * (0.10 + 0.90 * coldSlow);
        let s8 = sin(tSim * 0.58 + cph);
        let swAng = (0.42 * metab * s8 + 0.30 * mealAmt * cos(tSim * 2.1 + cph)) * (1.0 - rho);
        let csW = cos(swAng); let snW = sin(swAng);
        let scLive = (1.0 + 0.35 * isNewborn) / (1.0 + 0.28 * dying) * (1.0 + 0.05 * bite * sin(tSim * 14.0 + cph));
        let qSwirl = vec2f(qRot.x * csW - qRot.y * snW, qRot.x * snW + qRot.y * csW) * scLive;
        let flow1 = vec2f(sin(qSwirl.y * 3.1 + tSim * 0.72 + cph), cos(qSwirl.x * 3.1 - tSim * 0.64 + cph)) * (0.068 * metab);
        let flow2 = vec2f(cos(qRot.y * 4.4 - tSim * 0.92 - cph * 1.3), sin(qRot.x * 4.4 + tSim * 0.85 + cph * 1.3)) * (0.084 * metab + 0.035 * mealAmt);
        let qDeep = qSwirl + lightRot * (0.032 * edgeD) + flow1;
        let qCort = qRot - lightRot * (0.022 * edgeD) + flow2;
        let seamFade = smoothstep(0.006, 0.048, edgeD);

        let tp = dietWeights(photo, g.dFlesh, g.dHusk, g.calcify, i.tile.x);
        let tpProd = tp.x; let tpPred = tp.y; let tpTest = tp.z; let tpScav = tp.w;
        let tpGraz = max(0.0, 1.0 - (tpProd + tpPred + tpTest + tpScav));
        {
          let cMax = max(i.col.r, max(i.col.g, i.col.b));
          let cMin = min(i.col.r, min(i.col.g, i.col.b));
          let colSat = (cMax - cMin) / max(cMax, 1e-4);
          typeTint = tpGraz * vec3f(1.0, 0.96, 0.88) + tpProd * vec3f(0.88, 1.0, 0.68)
                   + tpPred * vec3f(0.92, 0.97, 1.0) + tpScav * vec3f(0.98, 0.82, 0.66)
                   + tpTest * vec3f(1.0, 0.86, 0.62);
          typeTintK = clamp((tpGraz * 0.16 + tpProd * 0.35 + tpPred * 0.20 + tpScav * 0.32 + tpTest * 0.35) * colSat, 0.0, 0.38);
        }
        let cFreq = 4.5 * (tpGraz + tpProd + tpPred + tpScav * 0.52 + tpTest);
        let cExp = (tpGraz * 2.0 + tpProd * 0.25 + tpPred + tpScav * 1.8 + tpTest) * (1.0 + 2.0 * dying);
        let interiorType = tpGraz + tpProd + tpPred * 0.68 + tpScav * 0.92 + tpTest * 0.82;
        let spHash = pcgHash(g.serial ^ 0x2c1b3c6du);
        let spRnd = f32(spHash & 0xffffu) * (1.0 / 65536.0);
        let cellScale = 0.86 + 0.30 * fract(seed * 17.31);
        let breath = 1.0 + 0.14 * cos(tSim * 0.58 + cph) * coldSlow;
        let cellRich = (0.86 + 0.30 * fract(seed * 31.73)) * (1.0 - 0.28 * ageOld) * breath;
        let spScale = (0.78 + 0.44 * f32((spHash >> 16u) & 0xffffu) * (1.0 / 65536.0)) * cellScale;
        var arch = spHash % 7u;
        if (photo > 0.45) {
          let pPick = spHash % 5u;
          arch = select(select(select(select(0u, 1u, pPick == 1u), 2u, pPick == 2u), 3u, pPick == 3u), 6u, pPick == 4u);
        } else if (g.dFlesh > 0.35) {
          let hPick = spHash % 5u;
          arch = select(select(select(select(0u, 1u, hPick == 1u), 3u, hPick == 2u), 4u, hPick == 3u), 5u, hPick == 4u);
        }
        let densType = tpGraz * 1.15 + tpProd * 0.95 + tpPred * 0.42 + tpScav * 0.86 + tpTest * 0.95;
        let tailType = tpGraz + tpProd * 0.85 + tpPred * 4.2 + tpScav * 0.65 + tpTest * 0.90;
        let coarseCntX = tpGraz * 0.85 + tpProd * 2.8 + tpPred * 0.65 + tpScav * 1.60 + tpTest * 1.40;
        let coarseSzX = tpGraz * 0.90 + tpProd * 2.1 + tpPred * 1.35 + tpScav * 1.45 + tpTest * 1.20;
        let fineAmpX = tpGraz * 1.20 + tpProd * 0.42 + tpPred * 0.48 + tpScav * 0.85 + tpTest;
        let spK = 0.76 + 0.48 * spRnd;
        let stateDens = (0.55 + 0.95 * full) * (1.0 - 0.55 * isNewborn);
        let densBase = densType * spK * stateDens;

        let nD = dfNoise4(qDeep * cFreq, su);
        let fCort = dfNoise4(qCort * (cFreq * 1.35), su ^ 0x2468ace1u).a;
        let gradD = nD.gb * 2.0 - 1.0;
        let relief3D = select(0.0, clamp(-dot(gradD, lightRot) * 0.85, -0.55, 0.65) * smoothstep(14.0, 26.0, rpx), DETAIL_TIER >= 2u && rpx > 14.0);
        let nClump = 0.64 * nD.r + 0.36 * fCort;
        let wXY = vec2f(nD.r - 0.5, fCort - 0.5);

        let clump = pow(clamp(0.18 + 2.05 * nClump, 0.12, 2.25), cExp);

        let rWorld = max(rpx / max(view.ppu, 1e-4), 0.004);
        var vac = vec2f(1.0, 0.0);
        if (DETAIL_TIER >= 2u && rpx > 12.0 && sleep < 0.7) {
          let vScale = clamp(rWorld / 0.08, 0.60, 2.2) * (tpGraz * 1.45 + tpProd * 0.52 + tpPred * 0.85 + tpScav * 1.25 + tpTest * 0.45) * (0.65 + 0.45 * full);
          let rVacLo = tpGraz * 0.045 + tpProd * 0.055 + tpPred * 0.10 + tpScav * 0.055 + tpTest * 0.045;
          let rVacHi = tpGraz * 0.11 + tpProd * 0.095 + tpPred * 0.19 + tpScav * 0.13 + tpTest * 0.09;
          let vacSwell = clamp(1.55 - 0.55 * full, 0.85, 1.60) * (1.0 + 1.5 * dying);
          vac = dfVacuoles(qDeep, vScale, rVacLo, rVacHi, su ^ 0x5a5a5a5au, vacSwell);
        }
        let vacVis = select(0.0, smoothstep(12.0, 22.0, rpx), DETAIL_TIER >= 2u);
        let vacHole = mix(1.0, vac.x, vacVis);
        let vacRim = vac.y * vacVis;

        // Energy-balanced Beer-Lambert glass floor: preserves integrated cell light from 8..60+ px while keeping velvety dark cavities!
        let share = max(haze - bodyFloor, 0.0) * given;
        let stateBody = mix(1.0, (0.84 + 0.22 * full) * (1.0 - 0.30 * isNewborn) * interiorType, shown) * (1.0 - 0.45 * dying);
        let glassDepth = select(1.0, 1.0 - 0.38 * smoothstep(16.0, 90.0, rpx) * (1.0 - 0.30 * rho2), DETAIL_TIER >= 2u);
        let hz = (haze - share) * glassDepth * clamp(stateBody, 0.35, 1.20);
        let pale = (1.0 - photo) * 0.52 * shown;

        var hole = 0.0;
        if (nucleus > 0.0) {
          let nr = nucleusAt(q, s, seed, i.shape & 255u, neckMax);
          hole = nucleus * (1.0 - smoothstep(0.65, 1.10 + aa * 3.0, nr)) * (0.36 + 0.24 * tpProd);
        }

        let vacDark = mix(0.45, 1.0, vacHole);
        let bodyMod = clamp(0.84 + 0.36 * (nClump - 0.5) + relief3D * 0.34, 0.55, 1.38);
        // Fresh bite wound on a producer: locally empties/pales plastids behind the notch with a faint crisp rim
        var woundPale = 0.0;
        if ((SPECIAL_FX || BITE_FX) && bite > 0.02) {
          let wAt = vec2f(cos(i.fx.w), sin(i.fx.w)) * 0.78;
          woundPale = exp(-dot(q - wAt, q - wAt) / 0.16) * bite;
        }
        var hzn = dim * hz * vacDark * bodyMod * (1.0 - 0.36 * hole) * (1.0 - 0.62 * ectoFade) * (1.0 - 0.35 * sleep * clamp(1.0 - rho / 0.7, 0.0, 1.0)) * (1.0 - 0.42 * woundPale);
        let vitSc = dim * (1.0 - 0.72 * sleep) * (1.0 - 0.42 * dying) * mix(1.0, 0.78 + 0.36 * full, shown);
        let gk = vitSc * share * seamFade * (1.0 - 0.32 * hole);
        let heroVis = smoothstep(7.0, 18.0, rpx);

        // Luminous cytoplasm cloud carry ensures smooth, jump-free light conservation as organelles & granules resolve!
        let cloudCarry = (0.34 + 0.88 * pow(nClump, 1.35)) * (1.0 - 0.70 * shown) * gk * vacDark;
        lc += cloudCarry * (1.0 - pale * 0.5);
        lw += cloudCarry * pale * 0.5;

        var scWeight = 1.0;
        var sparkleBoost = 0.28;
        if (gk > 0.001) {
          let gGain = gk * (0.72 + 0.48 * shown) * heroVis * cellRich;
          if (ARCH_MODE == 0u) {
            if (arch == 1u) {
              hzn *= (0.62 + 0.34 * (1.0 - rho2) + 0.25 * relief3D);
              lc += max(relief3D, 0.0) * 0.42 * gGain;
              lw += max(relief3D, 0.0) * 0.20 * gGain;
              scWeight = 1.65; sparkleBoost = 1.55;
            } else {
              hzn *= (0.90 + 0.26 * relief3D);
              scWeight = 1.48; sparkleBoost = 0.45;
            }
          } else if (ARCH_MODE == 1u) {
            var veil = 0.0;
            if (arch == 5u) { veil = smoothstep(0.24, 0.78, 0.62 * (wXY.x + 0.5) + 0.38 * (wXY.y + 0.5)) * (1.0 - 0.26 * rho2); }
            let lSc = select(select(2.75, 4.25, arch == 3u), 6.0, arch == 5u) * spScale;
            let lSalt = select(select(0x41c64e6du, 0x5deece6du, arch == 3u), 0x94d049bbu, arch == 5u);
            let lKeep = select(
              select(clamp(0.50 + 0.24 * full, 0.32, 0.82), clamp(0.22 + 0.68 * smoothstep(0.30, 0.78, nClump) * (0.65 + 0.45 * full), 0.14, 0.86), arch == 3u),
              clamp(0.18 + 0.40 * veil, 0.12, 0.56),
              arch == 5u
            );
            let lb = dfOrgLobes(qDeep, qCort, lSc, lightRot, su ^ lSalt, lKeep, arch != 2u, wXY, tSim);
            if (arch == 2u) {
              let lobeMask = lb.x * (0.76 + 0.48 * nClump);
              hzn *= (0.66 + 0.56 * lobeMask);
              lc += (lobeMask * 1.15 + lb.y * 0.88 + lb.z * 0.42) * gGain;
              lw += (lb.y * 0.42 + lb.z * 0.75) * gGain;
              lt += (lb.z * 0.62 - lb.y * 0.18 + relief3D * 0.22) * gGain;
              scWeight = 0.72; sparkleBoost = 0.45;
            } else if (arch == 3u) {
              hzn *= mix(1.0, 0.48, lb.w * 0.72) * (0.84 + 0.28 * (1.0 - rho2));
              lc += (lb.x * 0.58 + lb.y * 0.92) * gGain;
              lw += (lb.y * 0.38 + lb.z * 1.35) * gGain;
              lt += (lb.z * 1.10 + lb.y * 0.36) * gGain;
              scWeight = 0.88; sparkleBoost = 0.68;
            } else {
              hzn *= (0.50 + 0.74 * veil);
              lc += (veil * 0.98 + lb.y * 0.62 + lb.z * 0.45 + max(relief3D, 0.0) * 0.35) * gGain;
              lw += (veil * 0.32 + lb.z * 1.10 + lb.y * 0.30) * gGain;
              lt += (lb.z * 0.68 - veil * 0.36 + relief3D * 0.28) * gGain;
              scWeight = 0.68; sparkleBoost = 0.88;
            }
          } else if (ARCH_MODE == 2u) {
            let fSc = select(3.20, 3.80, arch == 6u) * spScale;
            let fSalt = select(0x6b43a9b5u, 0x3c6ef35fu, arch == 6u);
            let fl = dfOrganicFlow(qDeep, qCort, fSc, su ^ fSalt, wXY);
            if (arch == 4u) {
              let ribbon = fl.x * (0.76 + 0.52 * nClump);
              hzn *= (0.62 + 0.54 * (1.0 - fl.y * 0.60));
              lc += (ribbon * 0.95 + fl.z * 0.72 + max(relief3D, 0.0) * 0.30) * gGain;
              lw += (ribbon * 0.34 + fl.z * 0.58) * gGain;
              lt += (fl.z * 0.44 - ribbon * 0.24 + relief3D * 0.25) * gGain;
              scWeight = 0.85; sparkleBoost = 0.52;
            } else {
              let septa = fl.w * (0.78 + 0.48 * nClump);
              hzn *= mix(0.46, 1.14, 1.0 - fl.y * 0.70);
              lc += (septa * 0.96 + fl.x * 0.36 + max(relief3D, 0.0) * 0.28) * gGain;
              lw += (septa * 0.32 + fl.z * 0.42) * gGain;
              lt += (fl.z * 0.36 - fl.y * 0.24) * gGain;
              scWeight = 0.92; sparkleBoost = 0.48;
            }
          } else {
            switch (arch) {
              case 1u: {
                hzn *= (0.62 + 0.34 * (1.0 - rho2) + 0.25 * relief3D);
                lc += max(relief3D, 0.0) * 0.42 * gGain;
                lw += max(relief3D, 0.0) * 0.20 * gGain;
                scWeight = 1.65; sparkleBoost = 1.55;
              }
              case 2u: {
                let lb = dfOrgLobes(qDeep, qCort, 2.75 * spScale, lightRot, su ^ 0x41c64e6du, clamp(0.50 + 0.24 * full, 0.32, 0.82), false, wXY, tSim);
                let lobeMask = lb.x * (0.76 + 0.48 * nClump);
                hzn *= (0.66 + 0.56 * lobeMask);
                lc += (lobeMask * 1.15 + lb.y * 0.88 + lb.z * 0.42) * gGain;
                lw += (lb.y * 0.42 + lb.z * 0.75) * gGain;
                lt += (lb.z * 0.62 - lb.y * 0.18 + relief3D * 0.22) * gGain;
                scWeight = 0.72; sparkleBoost = 0.45;
              }
              case 3u: {
                let keepL = clamp(0.22 + 0.68 * smoothstep(0.30, 0.78, nClump) * (0.65 + 0.45 * full), 0.14, 0.86);
                let dr = dfOrgLobes(qDeep, qCort, 4.25 * spScale, lightRot, su ^ 0x5deece6du, keepL, true, wXY, tSim);
                hzn *= mix(1.0, 0.48, dr.w * 0.72) * (0.84 + 0.28 * (1.0 - rho2));
                lc += (dr.x * 0.58 + dr.y * 0.92) * gGain;
                lw += (dr.y * 0.38 + dr.z * 1.35) * gGain;
                lt += (dr.z * 1.10 + dr.y * 0.36) * gGain;
                scWeight = 0.88; sparkleBoost = 0.68;
              }
              case 4u: {
                let fl = dfOrganicFlow(qDeep, qCort, 3.20 * spScale, su ^ 0x6b43a9b5u, wXY);
                let ribbon = fl.x * (0.76 + 0.52 * nClump);
                hzn *= (0.62 + 0.54 * (1.0 - fl.y * 0.60));
                lc += (ribbon * 0.95 + fl.z * 0.72 + max(relief3D, 0.0) * 0.30) * gGain;
                lw += (ribbon * 0.34 + fl.z * 0.58) * gGain;
                lt += (fl.z * 0.44 - ribbon * 0.24 + relief3D * 0.25) * gGain;
                scWeight = 0.85; sparkleBoost = 0.52;
              }
              case 5u: {
                let veil = smoothstep(0.24, 0.78, 0.62 * (wXY.x + 0.5) + 0.38 * (wXY.y + 0.5)) * (1.0 - 0.26 * rho2);
                let dr = dfOrgLobes(qDeep, qCort, 6.0 * spScale, lightRot, su ^ 0x94d049bbu, clamp(0.18 + 0.40 * veil, 0.12, 0.56), true, wXY, tSim);
                hzn *= (0.50 + 0.74 * veil);
                lc += (veil * 0.98 + dr.y * 0.62 + dr.z * 0.45 + max(relief3D, 0.0) * 0.35) * gGain;
                lw += (veil * 0.32 + dr.z * 1.10 + dr.y * 0.30) * gGain;
                lt += (dr.z * 0.68 - veil * 0.36 + relief3D * 0.28) * gGain;
                scWeight = 0.68; sparkleBoost = 0.88;
              }
              case 6u: {
                let fm = dfOrganicFlow(qDeep, qCort, 3.80 * spScale, su ^ 0x3c6ef35fu, wXY);
                let septa = fm.w * (0.78 + 0.48 * nClump);
                hzn *= mix(0.46, 1.14, 1.0 - fm.y * 0.70);
                lc += (septa * 0.96 + fm.x * 0.36 + max(relief3D, 0.0) * 0.28) * gGain;
                lw += (septa * 0.32 + fm.z * 0.42) * gGain;
                lt += (fm.z * 0.36 - fm.y * 0.24) * gGain;
                scWeight = 0.92; sparkleBoost = 0.48;
              }
              default: {
                hzn *= (0.90 + 0.26 * relief3D);
                scWeight = 1.48; sparkleBoost = 0.45;
              }
            }
          }
        }

        lc += hzn * (1.0 - pale) - dim * haze;
        lw += hzn * pale;

        if (gk > 0.001 && scWeight > 0.01) {
          let spreadType = clamp(0.68 * (1.0 - 0.65 * tpProd), 0.22, 0.72);
          let rho3 = rho2 * rho;
          let radialLaw = mix(0.78 + 0.36 * rho3, 0.28 + 4.45 * rho3, clamp(tpTest * 1.25, 0.0, 1.0));
          let lamBase = densBase * radialLaw * clump * (1.0 + 0.65 * vacRim);
          let lamCoarse = clamp(0.22 * coarseCntX * lamBase, 0.04, 1.48);
          let lamFine = clamp(1.02 * lamBase, 0.08, 1.65);

          let wantTwo = DETAIL_TIER >= 2u && (ARCH_MODE == 0u || (ARCH_MODE == 3u && (arch == 0u || arch == 1u))) && rpx > 14.0;
          let oCoarse = dfScatterCell(qDeep, 0.0068, 0.00155 * coarseSzX, rpx, rWorld, lamCoarse * 1.45, tailType * (1.0 + 0.35 * ageOld), tSim, su ^ 0x13579bdfu, wantTwo, spreadType, sparkleBoost);
          var oFine = vec2f(0.0);
          let allowFine = DETAIL_TIER >= 3u || (DETAIL_TIER == 2u && (ARCH_MODE == 0u || ARCH_MODE == 3u));
          if (allowFine && rpx > select(22.0, 15.0, wantTwo)) {
            oFine = dfScatterCell(qCort, 0.0027, 0.00074, rpx, rWorld, lamFine * 1.35, tailType * 0.65, tSim * 1.15, su ^ 0x2468ace1u, wantTwo, spreadType, sparkleBoost * 0.85);
          }
          let sFine = (oFine.x * fineAmpX * 1.05 + oCoarse.x * 0.82) * vacHole;
          let sBig = (oCoarse.y * 1.25 + oFine.y * 0.58) * vacHole;
          let gGain = gk * (0.72 + 0.68 * shown) * scWeight * cellRich;
          let pigShare = clamp(0.46 + 0.34 * photo, 0.34, 0.84);
          let isJewel = select(0.0, select(0.0, 1.0, arch == 1u), ARCH_MODE == 0u || ARCH_MODE == 3u);
          lc += (sFine * 1.05 * pigShare + sBig * 0.92 * pigShare) * gGain;
          lw += (sFine * (0.88 + 0.55 * isJewel) * (1.0 - pigShare) + sBig * (0.52 + 0.85 * isJewel) * (1.0 - pigShare)) * gGain;
          lt += (sBig * (1.05 + 0.35 * isJewel) - sFine * 0.46) * gGain * (0.50 + 0.50 * shown);
        }

        if (DETAIL_TIER >= 2u && inside > 0.0 && rpx > 10.0) {
          let evK = inside * seamFade;
          if (SPECIAL_FX && mealAmt > 0.01) {
            let uM = i.tile.y / digT;
            let driftP = 1.0 - (1.0 - uM) * (1.0 - uM);
            let vcPos = mix(vec2f(0.54, 0.04 * (seed - 0.5)), vec2f(-0.04, 0.14 * (seed - 0.5)), driftP);
            let vOff = q - vcPos + wXY * 0.12 + wXY.yx * 0.06;
            let vDist = length(vOff);
            let phagPhase = (1.0 - smoothstep(0.32, 0.78, uM)) * smoothstep(0.0, 0.06, i.tile.y);
            let dispPhase = smoothstep(0.24, 0.56, uM) * (1.0 - smoothstep(0.70, 1.0, uM));
            let vRad = max(0.22 * (0.42 + 0.58 * phagPhase), 0.04);
            let phagHole = (1.0 - smoothstep(0.40, 1.02, vDist / vRad)) * phagPhase * evK;
            // Distinct translucent darkfield food-vacuole membrane ring encapsulating the ingested bolus
            let vacRing = exp(-sqr((vDist - vRad * 0.92) / max(vRad * 0.16, 0.018))) * phagPhase * evK;
            lc *= (1.0 - 0.48 * phagHole);
            let dispEnv = (1.0 - smoothstep(0.20, 1.0, vDist / (0.26 + 0.40 * uM))) * smoothstep(0.30, 0.78, nClump) * dispPhase;
            let lysoMask = clamp(phagHole * 1.18 + dispEnv * 0.85, 0.0, 1.0);
            if (lysoMask > 0.02 || vacRing > 0.02) {
              let qChurn = qCort * 1.15 + vec2f(sin(tSim * 2.6 + cph), cos(tSim * 2.3 - cph)) * 0.06;
              let mGlob = dfScatterCell(qChurn, 0.0038, 0.00082, rpx, rWorld, 1.40 * lysoMask, 1.4, tSim * 2.1, su ^ 0x71359bdu, false, 0.70, 0.9);
              let mcU = bitcast<u32>(i.squash.z);
              let mealRgb = select(i.col * 1.18 + vec3f(0.10, 0.07, 0.03), unpack4x8unorm(mcU).rgb * 1.65, mcU != 0u);
              let digestTint = mix(mealRgb, cellWhite(mealRgb), 0.28);
              let bolus = phagHole * (0.38 + 0.42 * nClump) + (mGlob.x * 0.55 + mGlob.y * 0.95) * lysoMask;
              lc += bolus * select(0.40, 0.12, mcU != 0u) * evK;
              lw += ((mGlob.x * 0.30 + mGlob.y * 0.48) * lysoMask * 0.48 + vacRing * 0.38) * evK;
              extraRgb += (digestTint * bolus * select(0.36, 0.88, mcU != 0u) + cellWhite(mealRgb) * vacRing * 0.28) * evK;
            }
          }
          let sunV = i.tile.w;
          if (photo > 0.15 && sunV > 0.05) {
            let caustS = 0.5 + 0.5 * sin(view.anim * 2.2 + cph + qRot.x * 6.0 - qRot.y * 5.0);
            let pGlow = photo * sunV * (0.16 * nClump + 0.16 * caustS) * evK;
            lc += pGlow * 0.68;
            extraRgb += vec3f(1.00, 0.95, 0.72) * pGlow * 0.24;
          }
          if (torp > 0.5) {
            extraRgb += vec3f(0.48, 0.84, 1.00) * (0.35 + 0.75 * nClump) * (0.35 + 0.65 * rho2) * inside * 0.20;
          }
          if (SPECIAL_FX && dying > 0.02) {
            extraRgb += vec3f(0.86, 0.92, 1.00) * smoothstep(0.52, 0.90, nClump) * dying * inside * 0.28;
          }
          if ((SPECIAL_FX || BITE_FX) && bite > 0.02) {
            // Localized cytoplasmic clearing/paling (chloroplast withdrawal) right behind the contact zone + subtle rim sheen
            let bAt = vec2f(cos(i.fx.w), sin(i.fx.w)) * 0.74;
            let bNear = exp(-dot(q - bAt, q - bAt) / 0.24);
            let drain = bite * bNear * inside;
            lc *= (1.0 - 0.56 * drain);
            lw += 0.14 * drain * (0.45 + 0.55 * nClump);
            let rimStress = pow(bite, 2.2) * smoothstep(0.68, 0.96, rho) * bNear * 0.42;
            extraRgb += vec3f(0.96, 0.95, 0.88) * rimStress * inside;
          }
          if (SPECIAL_FX && (novel > 0.02 || isNewborn > 0.05)) {
            let br = 0.14 + 0.18 * (1.0 - isNewborn);
            let nucG = isNewborn * smoothstep(br * 1.4, br * 0.45, rho) * 0.38;
            extraRgb += vec3f(0.84, 0.95, 1.00) * (max(novel, isNewborn * 0.55) * exp(-rho2 * 3.0) * (0.45 + 0.75 * nClump) * 0.32 + nucG) * inside;
          }
          if (i.tile.x > 0.15 && pressed > -0.18) {
            let kinBand = smoothstep(-0.18, -0.01, pressed) * (0.55 + 0.45 * sin(view.anim * 0.9 + cph));
            extraRgb += vec3f(1.00, 0.93, 0.72) * i.tile.x * kinBand * nClump * inside * 0.24;
          }
        }
      }
    }
    let even = body * LIVING_MEAN / fract(i.geom.y);
    var fw = even * lw;
    if (appendages && body < 1.0) {
      let a = atan2z(q.y, q.x);
      let pcCilia = max(pace, 0.0);
      let ciliaTempo = mix(0.72, 1.38, fract(seed * 7.31));
      let ciliaSpeed = (0.55 + 4.8 * pcCilia) * ciliaTempo * (1.0 - 0.82 * i.tile.z);
      let beat = view.anim * ciliaSpeed + seed * TAU;
      let flank = select(-1.0, 1.0, sin(a) >= 0.0);
      // Metachronal ciliary waves sweep rearward along both flanks, faster on the outer edge of turns
      let mWave = a * 23.0 + sin(a * 5.0 - beat * flank) + bend.x * 2.2 * sin(a);
      let hairs = exp(-sqr((membraneSD - 0.036) / (0.019 + aa)))
        * pow(max(0.0, cos(mWave)), 7.0)
        * (0.55 + 0.55 * pcCilia)
        * (1.0 - smoothstep(-0.15, 0.0, pressed));
      var tail = 0.0;
      if (!SHAPE_ATLAS) {
        var motion = localPoint(i.uv / swell, i.geom.zw) * vec2f(1.0 / aspect, aspect);
        motion.y -= bendShift2(motion.x, bend.x, bend.y);
        let tailY = 0.13 * sin(motion.x * 7.0 + beat) * smoothstep(0.65, 1.6, -motion.x);
        tail = (1.0 - smoothstep(0.009, 0.018 + aa, abs(motion.y - tailY)))
          * smoothstep(0.60, 0.9, -motion.x) * (1.0 - smoothstep(1.55, 1.9, -motion.x));
      }
      let effSwim = g.swim * (1.0 - photo);
      let anchored = g.advect < 0.32;
      let spH = pcgHash(g.serial ^ 0x9e3779b9u);
      // Ciliates (active free swimmers that opt out of flagella) show richer shimmering metachronal cilia
      let ciliateBoost = select(1.0, 1.38, !anchored && effSwim > 0.22 && (spH % 10u) < 3u);
      let ciliaGain = select(smoothstep(0.10, 0.55, effSwim) * ciliateBoost, 0.0, anchored);
      let ap = resolved * (1.0 - body) * (CELL_HAIR * 1.18 * hairs * ciliaGain + select(CELL_TAIL * 1.18, 0.0, pace < 0.0) * min(effSwim, 1.0) * tail) * (1.0 - still);
      fw += ap;
      cellHairs = ap * lod;
    }
    cover = body;
    let lum = dot(i.col, vec3f(0.2126, 0.7152, 0.0722));
    let white = mix(cellWhite(i.col), cellWhite(i.col) * typeTint, typeTintK);
    let ltAll = lt + rimPrism;
    let tint = lum * even * select(GRAIN_COOL, GRAIN_WARM, ltAll > 0.0) * abs(ltAll);
    let evCol = extraRgb * max(lum, 0.05) * even;
    var finalRgb = i.col * max(0.0, even * lc) + white * max(0.0, fw) + tint + evCol;
    if (SPECIAL_FX && dying > 0.02) {
      let gLum = dot(finalRgb, vec3f(0.2126, 0.7152, 0.0722));
      finalRgb = mix(finalRgb, vec3f(gLum), 0.45 * dying * inside);
    }
    return vec4f(mix(i.col * far, finalRgb, lod), mix(far * SPRITE_COVER, cover, lod));
  }
}
// A husk: a folded membrane, with missing arcs and torn ends, that retains the dead particle's color.
// The torn rim is a tube of membrane, crisp and lit across its section from the upper left; inside it
// the collapsed skin is a faint film whose wrinkles catch the light. Its light and coverage at v (its
// own frame, facing dir).
fn huskLight(v: vec2f, seed: f32, aa: f32, dir: vec2f) -> vec2f {
  let a = atan2z(v.y, v.x) + seed * TAU;
  let fold = length(v * vec2f(0.86, 1.55));
  let wall = 0.64 + 0.10 * sin(a * 3.0 + seed * 21.0) + 0.06 * sin(a * 7.0);
  let breaks = smoothstep(-0.85, -0.55, sin(a * 3.0 + seed * 37.0));
  let lightV = localPoint(TO_LIGHT, dir);
  let w = 0.075;
  let t = (fold - wall) / w;
  let tube = 1.0 - smoothstep(0.8, 1.0 + aa / w, abs(t));
  let outward = normalize(v * vec2f(0.74, 2.4) + vec2f(1e-5));
  let n = normalize(vec3f(outward * t, sqrt(max(1.0 - t * t, 0.05))));
  let toLight = normalize(vec3f(lightV, 0.7));
  let nDotL = max(dot(n, toLight), 0.0);
  let rimDiff = exp(-sqr((abs(t) - 0.72) / 0.24)) * breaks * (0.28 + 0.85 * nDotL * nDotL);
  let membrane = tube * breaks * (0.30 + 0.88 * nDotL) + 0.42 * rimDiff;
  let wave = v.x * 9.0 + seed * 5.0 + 1.5 * sin(v.y * 6.0 + seed * 3.0);
  let slope = cos(wave) * normalize(vec2f(1.0, cos(v.y * 6.0 + seed * 3.0)));
  let inFilm = 1.0 - smoothstep(wall - 0.14, wall - 0.04, fold);
  let crinkle = sin(v.x * 23.0 + v.y * 17.0 + seed * 19.0) * cos(v.y * 29.0 - v.x * 13.0 + seed * 31.0);
  let residue = pow(max(dfValNoise(v * 9.5 + vec2f(seed * 17.0, seed * 23.0), u32(seed * 65535.0)), 0.0), 4.0) * 0.45;
  let film = inFilm * (0.13 + 0.16 * dot(slope, lightV) + 0.07 * crinkle + residue);
  return vec2f(max(membrane + film, 0.0) * spriteMean(12u) / 0.30,
    clamp(tube * breaks + 0.96 * inFilm, 0.0, 1.0));
}
// How far into the light wp lies as the composite shows it (sceneLit's r, without the duckweed's shade): 0 in the open
// water's light, 1 in a summer band, more under the lamp; 0 in views shown unlit (the close-up, the stone cache).
fn sunAt(wp: vec2f) -> f32 {
  if ((view.flags & 1u) == 0u) { return 0.0; }
  let base = (view.sun.y + (1.0 - view.sun.y) * tideAt(wp, view.world, view.sun.w, view.tide, view.tidePh) * view.sun.x) * view.sun.z;
  return clamp(litR(withLamp(base, lampOf(wp, view.lamp, view.world)), view.sun.y), 0.0, 1.2);
}
// Silt in the light sparkles, as fine mineral grains do in a darkfield: jostled in the water, a grain's facets now and
// then turn to the light and flash. SPARK_SHARE of the grains, each flashing briefly every few seconds on the real clock
// (rates whole turns in its wrap), as bright as SPARK times the light there: a grain seen as a point flashes whole
// (sparkle), one seen as a chip from a facet rocking to the light (matterColor).
const SPARK = 6.0;
const SPARK_SHARE = 0.3;
fn sparkRock(id: u32) -> vec2f {
  let h = vec4f(renderHash(id + 101u), renderHash(id + 131u), renderHash(id + 151u), renderHash(id + 171u));
  let a = TAU / 4096.0 * view.time * floor(vec2f(700.0, 900.0) + 1100.0 * h.xy) + TAU * h.zw;
  return vec2f(sin(a.x), cos(a.y));
}
// the light on a grain that sparkles (0 for the rest)
fn sparkSun(p: Particle) -> f32 { return select(0.0, sunAt(p.pos), renderHash(p.id + 89u) <= SPARK_SHARE); }
fn sparkle(p: Particle) -> f32 {
  let sun = sparkSun(p);
  if (sun <= 0.02) { return 0.0; }
  let r = sparkRock(p.id);
  return SPARK * sun * pow(max(r.x, 0.0), 24.0) * (0.6 + 0.4 * r.y);
}
// A grain of matter resolved: a silt chip, a husk (or a husk just eaten, shrinking into silt: plan 12).
fn matterColor(i: PO, p: Particle, far: f32) -> vec4f {
  if ((i.shape & 255u) == 14u) { return crumbleColor(i, p, far); }
  let lod = detailLOD(min(i.geom.x, view.pointSize));
  let seed = renderHash(p.id);
  let v = localPoint(i.uv, i.geom.zw);
  let aa = max(0.003, 0.75 / i.geom.x);
  var f = 0.0;
  var cover = 0.0;
  {
    let a = atan2z(v.y, v.x) + seed * TAU;
    var r = length(v);
    let sides = 4.0 + floor(seed * 4.0);
    // a broken grain: silt chips' edges wander, so no two are regular polygons
    let edge = polygonRadius(a, sides, 0.08) * select(1.0, 1.0 + 0.12 * sin(a * 2.0 + seed * 9.0) + 0.06 * sin(a * 5.0 + seed * 17.0), p.kind == SILT);
    let body = 1.0 - smoothstep(edge - aa, edge + aa, r);
    if ((i.shape & 255u) == 12u) {
      let husk = huskLight(v, seed, aa, i.geom.zw);
      f = husk.x;
      cover = husk.y;
    } else {
      // one lit face and a faint grain, so grains read as solid chips rather than sectors
      var facets = 0.70 + 0.16 * (v.x - v.y) + 0.06 * sin(v.x * 17.0 + v.y * 11.0 + seed * 23.0);
      if (p.kind == SILT) {
        // a mineral chip: a flat top and bevelled sides, each facet lit by its own angle, one may glint
        let sector = TAU / sides;
        // one bevel per polygon edge (edges are centered on multiples of the sector); a tilted top
        let k = floor(a / sector + 0.5);
        let facing = k * sector - seed * TAU;
        let side = smoothstep(0.5 - aa, 0.5 + aa, r / edge);
        let tilt = vec2f(renderHash(p.id + 11u), renderHash(p.id + 23u)) - 0.5;
        let n = normalize(vec3f(mix(tilt * 0.6, vec2f(cos(facing), sin(facing)) * 0.9, side), 1.0));
        let toLight = normalize(vec3f(localPoint(TO_LIGHT, i.geom.zw), 0.7));
        let tone = 0.85 + 0.3 * renderHash(p.id + u32(k) * 7u);
        let half = normalize(toLight + vec3f(0.0, 0.0, 1.0));
        let glint = pow(max(dot(n, half), 0.0), 40.0);
        let seams = 1.0 - 0.25 * exp(-sqr(fract(a / sector + 0.5) - 0.5) * 1600.0) * side;
        let mGrain = 0.84 + 0.32 * dfValNoise(v * 11.0 + vec2f(seed * 13.0, seed * 27.0), p.id);
        let rimBand = smoothstep(0.74, 0.96, r / max(edge, 1e-4));
        let edgeLit = rimBand * (0.20 + 0.80 * sqr(max(dot(vec2f(cos(facing), sin(facing)), localPoint(TO_LIGHT, i.geom.zw)), 0.0)));
        facets = ((0.24 + 0.58 * max(dot(n, toLight), 0.0)) * tone * seams * mGrain + 0.85 * glint + 0.52 * edgeLit) * 1.28;
        // in the light, the grain rocking: a facet now and then turns to it and flashes
        let sun = sparkSun(p);
        if (sun > 0.02) {
          let nr = normalize(vec3f(mix(tilt * 0.6 + 0.35 * sparkRock(p.id), vec2f(cos(facing), sin(facing)) * 0.9, side), 1.0));
          facets += SPARK * sun * pow(max(dot(nr, half), 0.0), 80.0) * 1.3;
        }
      }
      f = body * facets * spriteMean(i.shape) / 0.56;
      cover = body;
    }
  }
  var mCol = i.col;
  if (p.kind == SILT && lod > 0.1) {
    let eR = smoothstep(0.75, 0.98, length(v) / max(0.75, 1e-4));
    mCol = mix(i.col, cellWhite(i.col) * vec3f(0.95, 1.0, 1.08), 0.35 * eR * lod);
  }
  return vec4f(mCol * mix(far, max(0.0, f), lod), mix(far * SPRITE_COVER, cover, lod));
}

// ---- Bonds (docs/look.md, Bonds). Each species' bonds are drawn as one of eight kinds, after what holds real colonies
// together (the micrographs and what to aim for in each: ~/.cache/tidemote-refs/bonds/README.md). In darkfield whatever
// joins two cells is flush with them (a shared wall) or far fainter than they are, and colorless (glass glows a cool
// blue-white); only the streaming net glows in the cells' own color. A visual choice alone: the bonds' physics is the
// same whatever they are drawn as. Each kind keeps its own functions (bondFarX for the far line, bondAnchorX for where
// it leaves each cell, bondVtxX for a strip's width and light, bondFragX for its shading), so the kinds are worked on
// apart; vsLine and vsBridge keep what they share (the partner, culling, the cubic centerline).
const BOND_WALL = 0u;   // tissue: the cells share a wall, which is the bond; nothing drawn between them (cellColor's flattened membranes)
const BOND_BRIDGE = 1u; // Volvox's cytoplasmic bridge: a neck between cells within about a cell width
const BOND_THREAD = 2u; // a secreted glassy thread or silica spine (Thalassiosira, Skeletonema, Chaetoceros)
const BOND_PAD = 3u;    // a mucilage pad gluing cell ends (Tabellaria, Asterionella): a joint, nothing between
const BOND_HYPHA = 4u;  // a still tree's mother-to-daughter strand (Hyphomicrobium's hypha, Dictyosphaerium's old wall)
const BOND_STALK = 5u;  // a beating tree's contractile stalk (Zoothamnium, Vorticella)
const BOND_NET = 6u;    // a streaming pseudopodial net (Reticulomyxa, foraminifera)
const BOND_JELLY = 7u;  // a shared jelly envelope (Eudorina, Gloeocapsa, Nostoc): no line, a hull round the body
// The kind a bond kept by p (to its partner q) is drawn as, from both species' genomes; or the one K.bondLook forces
// (view.bond, 0..7). By how far the lesser adhesion has closed its bodies toward tissue (tight, as the simulation
// reckons it: 0 at tightFrom, 1 at tightFrom + tightSpan): tissue (past BOND_WALL_FROM) shares walls; a tree's bonds
// (mother to daughter; a tail's too) are stalks when it beats, else hyphae; any other body's bonds are one of the kinds
// its species qualifies for, picked by a hash of the species so a world shows a mix: a bridge where its cells sit
// close (past BOND_BRIDGE_FROM), a pad for a long cell (desmid, spindle, slipper), a jelly envelope for a producer, and
// where its cells hang apart (to BOND_LOOSE_UNTIL) a thread for a calcifier (a mineral user) and a net for an eater
// (grazer, hunter or scavenger: Reticulomyxa's eats algae and bacteria alike). Mirrored on the CPU by bondKindLike
// (src/genome.js) for tools/bondlab.mjs: change both together.
const BOND_WALL_FROM = 0.9;
const BOND_BRIDGE_FROM = 0.25;
const BOND_LOOSE_UNTIL = 0.5;
// (the genes read one by one from the table, each only once it is needed: most bonds are tissue's, decided by the
// adhesions alone)
fn bondTail(k: u32, info: u32) -> bool {
  return genomes[k].dev.x < 0x80000000u && genomes[k].adhesion > ${f(DEFAULT_K.adhMin)} && genomes[k].tail.x > 0.0 && orderOf(info) == 2u;
}
// bondKind reckoned from the genomes, for a bond kept by a cell of species kp (info word infoP) to one of kq (infoQ)
fn bondKindOf(kp: u32, kq: u32, infoP: u32, infoQ: u32) -> u32 {
  let tight = (min(genomes[kp].adhesion, genomes[kq].adhesion) - view.tightFrom) / view.tightSpan;
  if (tight > BOND_WALL_FROM) { return BOND_WALL; }
  if (genomes[kp].dev.x >= 0x80000000u || bondTail(kp, infoP) || bondTail(kq, infoQ)) {
    return select(BOND_HYPHA, BOND_STALK, genomes[kp].beat.x > 0.0);
  }
  var m = select(0u, 1u << BOND_BRIDGE, tight > BOND_BRIDGE_FROM);
  let plan = choosePlan(genomes[kp], 0u);
  if (plan == 3u || plan == 5u || plan == 6u) { m |= 1u << BOND_PAD; }
  let producer = genomes[kp].photo > 0.55;
  // a producer with the jelly gene lives in its jelly (sheathOf: the simulation's wall, K.sheath)
  if (sheathOf(genomes[kp])) { return BOND_JELLY; }
  if (tight <= BOND_LOOSE_UNTIL) {
    if (genomes[kp].calcify > 0.3) { m |= 1u << BOND_THREAD; }
    if (!producer) { m |= 1u << BOND_NET; }
  }
  // (the pick-th of the kinds it qualifies for; a closing body of an eater of round cells has only the bridge, and a
  // body that qualifies for none, a loose producer without jelly that neither calcifies nor has long cells, the bridge)
  if (m == 0u) { return BOND_BRIDGE; }
  for (var k = pcgHash(genomes[kp].serial ^ 0x5bd1e995u) % countOneBits(m); k > 0u; k--) { m &= m - 1u; }
  return firstTrailingBit(m);
}
// Each species' bonds within itself as bondKinds reckons them, before the views are drawn, whenever its slot's
// genome changes, as its shape is baked again (shapeDirty, in Engine._shapes' pass, which bakes every slot afresh
// when the tight tunables change): the kind of a bond between two of its cells neither of which is a tail's (bits
// 0-7, BOND_*), whether its cells may be a tail's (bit 8: a tail's cell, bondTail, by its order) and the kind its
// strands are then (bits 9-11, a hypha or a stalk); a slot no species has held keeps 0, and no cell is of it. So a
// bond within a species, as nearly all are, reads one word for its kind rather than the genome's genes and two hashes
// (vsBridge runs bondKind at each of a strip's 30 vertices, vsPoint for each cell's necks). In the focus buffer from
// BOND_SP_AT (read by the views' draws as focus, written here as 34).
fn bondSp(k: u32) -> u32 { return focus[${BOND_SP_AT}u + k]; }
// (bit 12: the species may pierce a jelly, pierceOf: jellyHole)
const JELLY_SP_PIERCE = 1u << 12u;
@group(0) @binding(34) var<storage, read_write> bondSpW: array<u32>;
fn bondKinds(k: u32) {
  if (k >= MAXK || ${BOND_SP_AT}u + k >= arrayLength(&bondSpW)) { return; }
  if (k < FIRST_LIFE || k >= arrayLength(&genomes)) { bondSpW[${BOND_SP_AT}u + k] = 0xffu; return; }
  let g = genomes[k];
  let tail = g.dev.x < 0x80000000u && g.adhesion > ${f(DEFAULT_K.adhMin)} && g.tail.x > 0.0;
  bondSpW[${BOND_SP_AT}u + k] = bondKindOf(k, k, 0u, 0u) | select(0u, 1u << 8u, tail) | (select(BOND_HYPHA, BOND_STALK, g.beat.x > 0.0) << 9u)
    | select(0u, JELLY_SP_PIERCE, pierceOf(g));
}
// The kind a bond kept by p (to its partner q) is drawn as (above)
fn bondKind(p: Particle, q: Particle) -> u32 {
  if (view.bond >= 0.0) { return min(u32(view.bond), 7u); }
  if (p.kind != q.kind) { return bondKindOf(p.kind, q.kind, p.info, q.info); }
  let e = bondSp(p.kind);
  let own = e & 0xffu;
  // (a tail's cell's bonds are its strand's, but tissue's walls, which come first)
  if (own != BOND_WALL && (e & (1u << 8u)) != 0u && (orderOf(p.info) == 2u || orderOf(q.info) == 2u)) { return (e >> 9u) & 7u; }
  return own;
}
// Which bonds fuse a neck in vsPoint (their cells' outlines joined by a smooth union where they nearly touch): a bit
// per kind (BOND_*). Bridges, whose neck it is; walls, for tissue's cells not yet pressed flat (pressed, a tile meets
// its kin at a shared wall instead); a net's pseudopods at their base. Not threads (glass holds its cells apart), pads
// (a joint at the cells' ends, bondFragPad; a union would fuse long cells side to side), jelly (nothing joins cell to
// cell) or trees' strands (hypha, stalk: Dictyosphaerium's, Dinobryon's and Zoothamnium's cells are each a cell of
// their own, joined by a strand or set in a cup; fused, a tree read as a lumpy tube; a budding daughter still pinches
// off her mother).
const NECK_KINDS = (1u << BOND_WALL) | (1u << BOND_BRIDGE) | (1u << BOND_NET);
// own: bondKind(p, p) for a cell p of species k; a bond to its kin q is drawn as that, but a tail's (bondKind)
// (neckKindOf reckons it from the genomes, for the studio, whose genomes are its own: bondSp is the world's)
fn neckKind(own: u32, k: u32, q: Particle) -> bool {
  let tail = view.bond < 0.0 && own != BOND_WALL && (bondSp(k) & (1u << 8u)) != 0u && orderOf(q.info) == 2u;
  return !tail && ((NECK_KINDS >> own) & 1u) != 0u;
}
fn neckKindOf(own: u32, k: u32, q: Particle) -> bool {
  let tail = view.bond < 0.0 && own != BOND_WALL && bondTail(k, q.info);
  return ((NECK_KINDS >> select(own, select(BOND_HYPHA, BOND_STALK, genomes[k].beat.x > 0.0), tail)) & 1u) != 0u;
}
// A colorless bond's light from the cells' color: glass (silica, chitin, an old wall) scatters a cool blue-white, as
// bright as the tint it replaces.
fn bondGlass(c: vec3f) -> vec3f { return vec3f(0.90, 1.01, 1.19) * dot(c, vec3f(0.2126, 0.7152, 0.0722)); }

// -- The far line (vsLine: a native line, a pixel wide, below bondLOD's 30 px cells; crossfaded with the strip from 6).
// bondFarX: the line's color at one end from the cells' there (col: the keeper's at its start, the partner's at its
// end), strength the bond's hold (1 - length / linkR); the shared code scales it by the line's gain and the focus.
fn bondFar(kind: u32, col: vec3f, strength: f32) -> vec3f {
  switch (kind) {
    case BOND_THREAD: { return bondFarThread(col, strength); }
    case BOND_PAD: { return bondFarPad(col, strength); }
    case BOND_HYPHA: { return bondFarHypha(col, strength); }
    case BOND_STALK: { return bondFarStalk(col, strength); }
    case BOND_NET: { return bondFarNet(col, strength); }
    default: { return bondFarBridge(col, strength); }
  }
}
// A thread from afar: glass, far under a pixel wide, so a faint cool hair whatever its pull (the shared ramp by
// strength divided out); the cells read as a chain of beads with gaps. As bright as the strip's floor width
// (THREAD_MIN_PX) at the strip's light, so the crossfade holds.
fn bondFarThread(col: vec3f, strength: f32) -> vec3f { return bondGlass(col) * (THREAD_GAIN * THREAD_MIN_PX / (0.35 + 0.65 * strength)); }
// A bridge from afar: a faint web between bright cells (Volvox's lattice), a little paler than they are. (Walls take
// it too, until their cells resolve: a beaded string.)
fn bondFarBridge(col: vec3f, strength: f32) -> vec3f { return bridgeTint(col) * BRIDGE_FAR; }
// A pad from afar: next to nothing between the cells (the joint is a point; the cells' angles draw the colony).
fn bondFarPad(col: vec3f, strength: f32) -> vec3f { return padGel(col) * PAD_STRAND; }
// A tree's strand from afar: a faint pale hair, a little of the cells' tint (a living hypha's; a wall strand is clear,
// but a pixel-wide line cannot tell the two apart), well under the cells' light.
fn bondFarHypha(col: vec3f, strength: f32) -> vec3f { return mix(bondGlass(col), col, 0.2) * HYPHA_FAR; }
// A stalk from afar: a colorless hair barely brighter than the field (darkfield Vorticella's)
fn bondFarStalk(col: vec3f, strength: f32) -> vec3f { return bondGlass(col) * STALK_FAR; }
// A net from afar: whiter and brighter than the cells (its many fine edges scatter), a hint of their tint kept.
// (faded as its strip comes in, netLOD, sooner than the shared bondLOD fade vsLine applies, which this divides out)
fn bondFarNet(col: vec3f, strength: f32) -> vec3f {
  var hand = 1.0;
  if (view.pointSize > 6.0) { hand = (1.0 - netLOD()) / max(1.0 - bondLOD(view.pointSize), 0.001); }
  return netWhite(col) * (NET_FAR * hand);
}

struct LO { @builtin(position) pos: vec4f, @location(0) col: vec3f };

@vertex fn vsLine(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> LO {
  var o: LO;
  o.pos = vec4f(2.0, 2.0, 0.0, 1.0);
  o.col = vec3f(0.0);
  // a culled draw covers every particle in view; matter keeps no bonds (NONE below)
  let i = livingAt(ii);
  if (i == 0xffffffffu) { return o; }
  let it = intent[i];
  let n = select(it.z, it.w, (vi >> 1u) == 1u);
  if (n == 0xffffffffu) { return o; }
  let p = parts[i];
  let base = wrapd(p.pos - view.cam);
  let bp = base * view.ppu;
  if (abs(bp.x) > view.res.x * 0.5 + 60.0 || abs(bp.y) > view.res.y * 0.5 + 60.0) { return o; }
  let q = parts[n];
  if (p.kind < FIRST_LIFE || q.kind < FIRST_LIFE) { return o; }
  let kind = bondKind(p, q);
  // a jelly envelope draws no line: its hull holds the body
  if (kind == BOND_JELLY) { return o; }
  let dq = wrapd(q.pos - p.pos);
  let t = clamp(1.0 - length(dq) / view.linkR, 0.0, 1.0);
  let isEnd = (vi & 1u) == 1u;
  o.pos = toClip((base + select(vec2f(0.0), dq, isEnd)) * view.ppu);
  let fade = select(view.mute, 1.0, focusPass(p, i));
  o.col = bondFar(kind, unpack4x8unorm(select(p.col, q.col, isEnd)).rgb, t) * ((0.35 + 0.65 * t) * view.lineGain * fade);
  if (view.pointSize > 6.0) { o.col *= 1.0 - bondLOD(view.pointSize); }
  // tissue shows no bond once its cells take shape (vsBridge): its line goes as they resolve
  if (kind == BOND_WALL) { o.col *= 1.0 - detailLOD(view.pointSize); }
  return o;
}

@fragment fn fsLine(i: LO) -> @location(0) vec4f { return vec4f(i.col, 0.0); }

// -- The strip (vsBridge, from 6 px cells): one strip per partner, joined by two degenerate vertices, six segments a
// bond along a cubic from p to q (bodyTangent bends it along the body up close). Walls and jelly draw none.
struct BO {
  @builtin(position) pos: vec4f,
  @location(0) col: vec3f,
  @location(1) side: f32,
  @location(2) cover: f32,
  @location(3) across: vec2f, // the neck's sideways direction on screen
  @location(4) along: vec2f, // fraction of the way from p to q, and world distance from p
  @location(5) @interpolate(flat) kind: u32, // BOND_*
  @location(6) aux: vec4f, // the kind's own, from its bondVtxX (BondLook.aux) to its bondFragX
  @location(7) @interpolate(flat) flow: vec3f, // (signed energy flux p->q, vitality, pair seed)
};
fn bodyTangent(index: u32, exclude: u32, chord: vec2f, outgoing: bool) -> vec2f {
  let len = length(chord);
  let reach = min(len, view.linkR * 0.55) / 3.0;
  let straight = chord * (reach / len);
  let it = intent[index];
  let other = select(it.z, it.w, it.z == exclude || it.z == NONE);
  if (other == NONE || other == exclude) { return straight; }
  let p = parts[index];
  if (parts[other].kind != p.kind) { return straight; }
  let offset = wrapd(parts[other].pos - p.pos) * select(1.0, -1.0, outgoing);
  let tangent = chord + offset;
  // Sharp turnbacks stay straight, and the bend gives way to straight gradually as the turn sharpens (from about 95° to
  // 120°: TURN_BEND), so a cell's partners jostling about the turn ease its curve rather than snap it; all controls
  // remain within the rest length. (Straight at once past 120°, a packed body's cells, whose two partners so often sit
  // at 60° to each other, flipped their necks between the two shapes some 1,800 times a second across a world.)
  let bend = smoothstep(TURN_BEND.x, TURN_BEND.y, dot(offset, chord) / max(length(offset) * len, 1e-9));
  if (bend <= 0.0) { return straight; }
  return mix(straight, dirz(tangent) * reach, bend);
}
// the cosine of the turn (the cell's other partner's way on, against the chord) where its bend is gone, and whole
const TURN_BEND = vec2f(-0.5, -0.1);
// What a bond's two cells are, for where it leaves them (bondAnchorX): the keeper p (at index) and its partner q (at
// n) as drawn, their radii in pixels as drawn (cellRadius), and the chord from p to q (world units).
struct BondEnds { p: Particle, q: Particle, index: u32, n: u32, rp: f32, rq: f32, dq: vec2f };
// Where a bond leaves each cell, as offsets from the cells' centers in world units (xy at p, zw at q); none for a
// bond drawn center to center. (A cell's heading: bodyDirection, which for a tree's cell points away from its
// mother, intent.z; its plan: choosePlan(genomes[p.kind], roleOf(p.info)); outlines are along the heading.)
// Threads, nets and trees' strands leave each cell where its outline lies along the way out (bondReach, found once
// for every such kind, so vsBridge holds one copy of bodySD): each kind gives the ways, then places its ends.
fn bondAnchor(kind: u32, e: BondEnds) -> vec4f {
  bondPair = renderHash((min(e.p.id, e.q.id) * 0x9e3779b9u) ^ max(e.p.id, e.q.id));
  var ways = vec4f(0.0);
  switch (kind) {
    case BOND_THREAD, BOND_NET: {
      if (select(bondLOD(view.pointSize), netLOD(), kind == BOND_NET) <= 0.0) { return vec4f(0.0); }
      ways = threadNetWays(e, kind == BOND_NET);
    }
    case BOND_HYPHA, BOND_STALK: { ways = treeWays(e); }
    case BOND_PAD: { return bondAnchorPad(e); }
    // (a bridge from the cells' middles; its neck's own shape by the pair's hash, bondVtxBridge)
    default: { return vec4f(0.0); }
  }
  let reach = bondReach(e, ways);
  switch (kind) {
    case BOND_THREAD, BOND_NET: { return threadNetAt(e, ways, reach, kind == BOND_NET); }
    case BOND_HYPHA: { return treeAt(e, reach, true); }
    default: { return bondAnchorStalk(e, treeAt(e, reach, false)); }
  }
}
// What bondAnchor leaves the kinds' vertex functions about the bond (vsBridge calls it before bondVtx, per vertex,
// and BondSeg carries no ids): a hash of the pair, the same either way round.
var<private> bondPair: f32;
// Where a thread or a net leaves each cell (one function for both, so vsBridge holds one copy of bodySD):
// - a thread from the middle of a valve face, as Thalassiosira's chitin thread does: the pole of the cell's long axis
//   (its heading, along which its outline is laid) on the side toward its partner, not aimed through the center;
// - a net's strand from the membrane straight toward its partner, where its pseudopod leaves the cell.
// Either at the membrane: the outline (bodySD of its plan, as cellOutline lays it along the heading and draws it out
// by the cell's pace; its small shears, a squash and a turn's bend left out) found from inside by two Newton steps
// on the ray. Eased in with the strip (bondLOD; a net's netLOD), so where the strip starts it lies on the far line.
// Several threads leaving one cell spread over a small arc round its pole (THREAD_ARC either side, by a hash of the
// pair and the end), as a valve's processes ring its middle, rather than all from one point.
// the ways out of each cell (xy from p, zw from q): a thread's along the heading, a net's along the chord
fn threadNetWays(e: BondEnds, net: bool) -> vec4f {
  let u = e.dq / max(length(e.dq), 0.00001);
  var ways = vec4f(0.0);
  for (var j = 0u; j < 2u; j++) {
    let index = select(e.index, e.n, j == 1u);
    let h = bodyDirection(index, parts[index]);
    let out = select(u, -u, j == 1u);
    // (the pole on the partner's side; with the partner near square to the heading, swinging through the way toward it,
    // POLE_SWING either side, so the thread slides round the cell rather than leaping from one pole to the other)
    let ps = clamp(dot(h, out) / POLE_SWING, -1.0, 1.0);
    let pole = dirz(h * ps + out * (1.0 - abs(ps)));
    let arc = THREAD_ARC * (2.0 * fract(bondPair * (5.17 + 3.71 * f32(j))) - 1.0);
    let way = select(vec2f(pole.x * cos(arc) - pole.y * sin(arc), pole.x * sin(arc) + pole.y * cos(arc)), out, net);
    if (j == 0u) { ways = vec4f(way, ways.zw); } else { ways = vec4f(ways.xy, way); }
  }
  return ways;
}
// A contact as vsPoint hands it to fsPoint, in one word: bit 31 there is one, bit 30 kin; the way to it in 12 bits of
// angle, where the two cells meet, t (10 bits, 0..2.5 radii from the middle), and how far this cell's outline reaches
// past that, push (8 bits, 0..1.2 radii): fsPoint squeezes the cell back by that much where the neighbor is, so it is
// compressed against it rather than cut (a tissue's cells are cut flat at t, their shared wall)
fn contactWord(way: vec2f, t: f32, push: f32, kin: bool) -> u32 {
  let a = u32(fract(atan2z(way.y, way.x) / TAU) * 4096.0) & 4095u;
  return 0x80000000u | select(0u, 0x40000000u, kin) | a | (u32(clamp(t / 2.5, 0.0, 1.0) * 1023.0 + 0.5) << 12u) | (u32(clamp(push / 1.2, 0.0, 1.0) * 255.0 + 0.5) << 22u);
}
// How far a cell's outline reaches from its middle along way (a unit vector in the view's frame), in its radius: its plan
// (shapeAt from the atlas, bodySD without it) laid along its heading h and drawn out by its aspect, as cellOutline lays it
// (its shears, ripple, bend, squash and pear left out), found from inside by two Newton steps on the ray as bondReach does.
// The contacts' walls (vsPoint) stand where two cells' outlines meet, not where circles of 0.8 of their radii would.
fn outlineReach(kind: u32, plan: u32, s: vec2f, aspect: f32, h: vec2f, way: vec2f, calcify: f32) -> f32 {
  let m = localPoint(way, h) * vec2f(1.0 / aspect, aspect);
  let mm = max(length(m), 0.05);
  // (from outside inward, each step as far as the outline's distance allows, so it stops at the outer edge, never at a
  // vacuole's or a notch's that a ray from the middle crosses first: found from the middle out, an eye-holed cell's
  // reach landed now on its hole, now on its rim, its wall leaping in and out and cutting its ring open)
  var r = clamp(1.3 / mm, 0.3, 3.0);
  if (SHAPE_ATLAS) {
    var mr = m;
    if (plan == 0u || plan > 11u) {
      let turn = view.anim * 0.23 / (3.0 + floor(s.x * 3.0));
      let cs = vec2f(cos(turn), sin(turn));
      mr = vec2f(m.x * cs.x - m.y * cs.y, m.x * cs.y + m.y * cs.x);
    }
    let edge = SHAPE_R * (1.0 - 1.0 / f32(SHAPE_TILE));
    let tile = vec2u(kind % SHAPE_COLS, kind / SHAPE_COLS);
    let tileBase = vec2f(tile * SHAPE_TILE);
    let invAtlas = 1.0 / f32(SHAPE_TILE * SHAPE_COLS);
    let plans = textureLoad(shapePlans, tile, 0).x;
    var ch = 0u;
    if (((plans >> 8u) & 255u) == plan) { ch = 1u; }
    if (((plans >> 16u) & 255u) == plan) { ch = 2u; }
    if (((plans >> 24u) & 255u) == plan) { ch = 3u; }
    for (var k = 0u; k < 3u; k++) {
      let p = mr * r;
      let inTile = clamp(p, vec2f(-edge), vec2f(edge));
      let at = (tileBase + (inTile / SHAPE_R * 0.5 + 0.5) * f32(SHAPE_TILE)) * invAtlas;
      let v = textureSampleLevel(shapeTex, shapeSamp, at, 0.0);
      let sd = v[ch] + length(p - inTile);
      r = clamp(r - max(sd, 0.0) / mm, 0.15, 3.0);
    }
  } else {
    for (var k = 0u; k < 3u; k++) {
      let sd = bodySD(m * r, plan, s, view.anim, calcify);
      r = clamp(r - max(sd, 0.0) / mm, 0.15, 3.0);
    }
  }
  return r;
}
// How far each cell's outline lies from its middle along its way out (ways: xy from p, zw from q), in world units:
// its shape (bodySD) stretched by its aspect at its pace, found from inside by two Newton steps on the ray
fn bondReach(e: BondEnds, ways: vec4f) -> vec2f {
  var reach = vec2f(0.0);
  for (var j = 0u; j < 2u; j++) {
    let index = select(e.index, e.n, j == 1u);
    // (e.p and e.q as read: parts at index and n)
    let c = parts[index];
    let rpx = select(e.rp, e.rq, j == 1u);
    let g = genomes[c.kind];
    let h = bodyDirection(index, c);
    let way = select(ways.xy, ways.zw, j == 1u);
    let st = swayOf(c);
    let radii = length(select(c.vel, unpack2x16float(st.vel), st.id == c.id)) * view.ppu / rpx;
    let pace = (1.0 - exp(-radii * 0.25)) * (1.0 - 0.75 * min(g.calcify, 1.0)) * select(1.0, 0.0, (c.info & 15u) == CYST);
    let s = morphOf(g);
    let aspect = bodyAspect(s, g.swim, pace);
    let m = localPoint(way, h) * vec2f(1.0 / aspect, aspect);
    let mm = max(length(m), 0.05);
    let plan = choosePlan(g, roleOf(c.info));
    var r = 0.6;
    for (var k = 0u; k < 2u; k++) { r = clamp(r - bodySD(m * r, plan, s, view.anim, g.calcify) / mm, 0.15, 1.6); }
    if (j == 0u) { reach.x = r * rpx / view.ppu; } else { reach.y = r * rpx / view.ppu; }
  }
  return reach;
}
fn threadNetAt(e: BondEnds, ways: vec4f, reach: vec2f, net: bool) -> vec4f {
  // (a net's strand from a little inside, NET_INSET of the smaller radius, so its foot grows out of the cell)
  let inset = select(0.0, NET_INSET * min(e.rp, e.rq) / view.ppu, net);
  return vec4f(ways.xy * (reach.x - inset), ways.zw * (reach.y - inset)) * select(bondLOD(view.pointSize), netLOD(), net);
}
// A pad sits on each cell's end toward its partner: a long cell's pole (along its heading), a round one's edge.
fn bondAnchorPad(e: BondEnds) -> vec4f { return vec4f(padPole(e.index, e.p, e.rp, e.dq), padPole(e.n, e.q, e.rq, -e.dq)); }
fn padPole(index: u32, p: Particle, r: f32, toward: vec2f) -> vec2f {
  let g = genomes[p.kind];
  let rw = r / view.ppu;
  let pole = padPoleOf(choosePlan(g, roleOf(p.info)));
  let edge = dirz(toward) * (rw * 0.75);
  if (pole > 0.0) {
    let dir = bodyDirection(index, p);
    // (the pole on the partner's side; with the partner near square to the heading, sliding over to the edge facing it,
    // so the pad never leaps from one end of the cell to the other: POLE_SWING)
    let ps = clamp(dot(dir, dirz(toward)) / POLE_SWING, -1.0, 1.0);
    return mix(edge, dir * (rw * pole * bodyAspect(morphOf(g), g.swim, 0.0) * select(-1.0, 1.0, ps >= 0.0)), abs(ps));
  }
  return edge;
}
// how near square to its heading (the cosine) a long cell's partner turns a thread's or a pad's end from its pole
const POLE_SWING = 0.3;
// How far along its heading a long plan's outline reaches, of the radius before bodyAspect stretches it (bodySD:
// desmid, spindle, slipper, bead chain, lattice), the gel centered on the tip; 0 for a plan that is not long.
fn padPoleOf(plan: u32) -> f32 {
  switch (plan) {
    case 3u: { return 0.8; }
    case 5u: { return 0.92; }
    case 6u: { return 0.88; }
    case 10u: { return 0.88; }
    case 11u: { return 1.0; }
    default: { return 0.0; }
  }
}
// -- Trees' strands (hypha and stalk): mother to daughter only. A tree's cell keeps one bond, to its mother (intent.z;
// a tail's base keeps the body's cell it grew from, which may keep it too), and faces away from her (bodyDirection), so
// a strand leaves the daughter at her back pole, the one she keeps for her mother, and the mother where the chord
// leaves her, drawn partway toward her front pole for a daughter grown at a turn (turnOf), so a mother's daughters
// leave her from points near one another, like twigs (Dictyosphaerium's forks, Dinobryon's cups set in the mouth of the
// one below). Where the cells touch, as a tree's mostly do (its bonds rest where its cells touch), the strand shrinks
// to nothing between them. Each end lies where the cell's outline does along its way (bondReach), a little inside
// it (TREE_INSET), so a strand always grows from the cell: a long cell's outline lies far nearer its middle across it
// than a fixed share of its radius, and strands left across one ended in the water short of it. treeWays and treeAt
// reckon it for both kinds and leave what their vertices need in treeBond (each strip vertex runs bondAnchor first).
// treeBond: x the end the mother is at (1: q, t = 1; 0: p), y the strand's length between the outlines in pixels, z the
// daughter's radius in pixels (a stalk's: its contraction, bondAnchorStalk), w 1 for a producer's (a clear wall strand
// and cups), 0 a living hypha
var<private> treeBond: vec4f;
const TREE_TWIG = 0.5;
// (what treeWays leaves treeAt: the mother's end (1: q), and her way out (zw))
var<private> treeWay: vec4f;
// a strand's end lies this share of its cell's radius inside its outline, so it grows from the cell, never short of it
const TREE_INSET = 0.08;
// the ways out (xy from p, zw from q): the mother's where the chord leaves her (toward her front pole for a daughter
// grown at a turn), the daughter's back along the chord to her mother
fn treeWays(e: BondEnds) -> vec4f {
  // the mother: a tree's cell (the keeper) keeps her; else the keeper is the mother of a partner keeping it (a body's
  // cell keeping its tail's base), or of nothing (a body forced to a tree's kind: the strand runs along the chord)
  let qMom = intent[e.index].z == e.n;
  let related = qMom || intent[e.n].z == e.index;
  var m = e.p;
  var d = e.q;
  if (qMom) { m = e.q; d = e.p; }
  let mi = select(e.index, e.n, qMom);
  let md = select(e.dq, -e.dq, qMom);
  let dist = max(length(md), 1e-6);
  let hD = md / dist;
  // the mother's heading, if she is a tree's cell (a tail's base grows from a body's cell, which holds no heading)
  let gm = genomes[m.kind];
  var hM = hD;
  if (related && (gm.dev.x >= 0x80000000u || tailCell(gm, m.info))) { hM = bodyDirection(mi, m); }
  // where the chord leaves her; for a daughter grown at a turn, drawn partway back toward her front pole (twigs leave
  // near it, by at most TREE_TWIG radians, so a bending beat never pulls a strand across her)
  let side = atan2z(hM.x * hD.y - hM.y * hD.x, dot(hM, hD));
  let a = select(0.0, -clamp(0.4 * side, -TREE_TWIG, TREE_TWIG), turnOf(d.info) != 0u);
  let dirM = vec2f(hD.x * cos(a) - hD.y * sin(a), hD.x * sin(a) + hD.y * cos(a));
  treeWay = vec4f(select(0.0, 1.0, qMom), 0.0, dirM);
  return select(vec4f(dirM, -hD), vec4f(-hD, dirM), qMom);
}
// the ends, from the outlines' reach along the ways (bondReach: xy p's, zw q's)
fn treeAt(e: BondEnds, reach: vec2f, cup: bool) -> vec4f {
  let qMom = treeWay.x > 0.5;
  let dirM = treeWay.zw;
  let dist = max(length(e.dq), 1e-6);
  let hD = select(e.dq, -e.dq, qMom) / dist;
  let rM = select(reach.x, reach.y, qMom);
  let rD = select(reach.y, reach.x, qMom);
  // (the radii as drawn, world units)
  let wM = select(e.rp, e.rq, qMom) / view.ppu;
  let wD = select(e.rq, e.rp, qMom) / view.ppu;
  // (cells pressed closer than their outlines: the ends meet between them, a strand of nothing)
  let k = min(1.0, dist / max(rM + rD, 1e-6));
  let atM = dirM * (max(rM - TREE_INSET * wM, 0.0) * k);
  // (a producer's cup reaches past the daughter's middle to its mouth: CUP_AHEAD of her radius)
  let clear = genomes[select(e.q.kind, e.p.kind, qMom)].photo > 0.55;
  let atD = select(-hD * (max(rD - TREE_INSET * wD, 0.0) * k), hD * (wD * CUP_AHEAD), cup && clear);
  treeBond = vec4f(select(0.0, 1.0, qMom), max(0.0, dist - rM - rD) * view.ppu, wD * view.ppu, select(0.0, 1.0, clear));
  return select(vec4f(atM, atD), vec4f(atD, atM), qMom);
}
// A stalk leaves the bell at its base, as a hypha does, and contracts with the beat the simulation drives (beatPull):
// each cell's lateral speed is a cosine of the beat's clock less beat.z a generation, so a bond's muscle pulls hardest
// as that wave passes between its two cells (half a generation behind the daughter). It fires quickly and lets go
// more slowly and rests straight half the beat, as Vorticella's spasmoneme does, as hard as its two cells' will to beat (willOf) and the species' amplitude:
// a resting body's stalks hang straight. (view.sun.w is the simulation's clock as the GPU has it, folded across its
// wraps as the simulation's beat is: stalkFold)
// The cycles a beat of f a second has run through in the time wrapped off the clock (view.wraps wraps of SIM_CLOCK),
// as a fraction: beatFold's exact reckoning (f a float M × 2^(E − 150), times 2^15 times the wraps n, its fraction
// the low 135 − E bits of M × n)
fn stalkFold(f: f32) -> f32 {
  // (reckoned from the very float beatFold folds, growOf's beat.y * TAU over TAU, so the two agree bit for bit)
  let b = bitcast<u32>(abs(f * TAU) / TAU);
  let k = 135 - i32(b >> 23u);
  if (k <= 0 || k >= 32) { return 0.0; }
  return ldexp(f32((((b & 0x7fffffu) | 0x800000u) * view.wraps) & ((1u << u32(k)) - 1u)), -k);
}
fn bondAnchorStalk(e: BondEnds, at: vec4f) -> vec4f {
  var d = e.q;
  if (treeBond.x > 0.5) { d = e.p; }
  let g = genomes[d.kind];
  let cyc = fract(g.beat.y * view.sun.w + stalkFold(g.beat.y) - g.beat.z * (f32(genOf(d.info)) - 0.5) * (1.0 / TAU));
  let fire = smoothstep(0.0, 0.08, cyc) * (1.0 - smoothstep(0.15, 0.55, cyc));
  treeBond.z = fire * 0.5 * (willOf(e.p.info) + willOf(e.q.info)) * clamp(g.beat.x * 2.5, 0.0, 1.0);
  // (z's sign: a coil for an unbranched stalk or a tail, Vorticella's and Carchesium's; positive, a zig-zag fold for a
  // branching tree's shared stalk, Zoothamnium's)
  if (growAt(g, d.info).every == 0u) { treeBond.z = -treeBond.z; }
  return at;
}
// One vertex of a bond's strip, as every kind sees it.
struct BondSeg {
  t: f32,         // the station: the fraction of the way from p to q (0, 1/6, ... 1)
  side: f32,      // which edge of the strip (-1, 1)
  len: f32,       // the bond's length in world units, anchor to anchor
  rest: f32,      // the length a bond rests at (world units)
  lod: f32,       // bondLOD: 0 where the strip starts (6 px cells, the far line's look), 1 resolved (30 px)
  ends: f32,      // the smaller of the two cells' radii as drawn, in pixels
  strength: f32,  // how hard the bond holds: 1 - its length / linkR, 0..1
  fade: f32,      // 1, or less where the focus passes p by (view.mute)
  colP: vec3f,    // the cells' colors, p's and q's
  colQ: vec3f,
  normal: vec2f,  // the centerline's sideways direction (unit)
  tangent: vec2f, // and its direction along (world units per unit of t)
};
// What a kind makes of a vertex: the strip's half width in pixels, the light it adds (col), the coverage it writes
// (alpha: 0 adds light only), a shift in pixels beyond the centerline (a kink, a wobble) and its own payload (BO.aux).
struct BondLook { halfWidth: f32, col: vec3f, cover: f32, shift: vec2f, aux: vec4f };
fn bondVtx(kind: u32, s: BondSeg) -> BondLook {
  switch (kind) {
    case BOND_THREAD: { return bondVtxThread(s); }
    case BOND_PAD: { return bondVtxPad(s); }
    case BOND_HYPHA: { return bondVtxHypha(s); }
    case BOND_STALK: { return bondVtxStalk(s); }
    case BOND_NET: { return bondVtxNet(s); }
    default: { return bondVtxBridge(s); }
  }
}
// A cytoplasmic bridge (Volvox). Real ones are short and finer than the microscope resolves at the power a world is
// viewed at: a bridged sheet reads as evenly spaced bright cells joined by a faint fine web. So a bridge is a strand a
// pixel wide, much fainter than the cells and a little paler (the far line's light, bondFarBridge, which it carries on
// as the cells resolve), and only where its cells nearly touch (a gap up to about a radius, gone before a cell width) a
// fine neck: flared where it leaves each membrane, pinched between, its edges the membranes running on, granules
// streaming along it. The neck's outline is drawn per pixel (bondFragBridge), so the strip is only as wide as its flare.
const BRIDGE_FAR = 0.3;       // the strand's light against a full far line's
const BRIDGE_TINT = 0.6;      // how much of the cells' color it keeps (the rest their brightness, grey)
const BRIDGE_FLARE = 0.2;     // the neck's half width where it leaves a membrane, of the smaller cell's radius
const BRIDGE_PINCH = 0.022;   // and at its waist (never under half a pixel): a fine strand of cytoplasm, not a tube
const BRIDGE_REACH = 0.2;     // how far from the membrane the flare narrows to the waist (e-folding), of the radius
const BRIDGE_SPREAD = 1.6;    // how far its uneven, flowing edge reaches past the even flare (the strip holds it)
const BRIDGE_WAVE = 0.03;     // its slow sway across itself, of its length, pinned at the cells (netWave)
const BRIDGE_MEMBRANE = 0.7;  // where a membrane is reckoned to lie, of the radius (outlines reach about 0.5 to 1)
fn bridgeTint(col: vec3f) -> vec3f { return mix(vec3f(dot(col, vec3f(0.2126, 0.7152, 0.0722))), col, BRIDGE_TINT); }
// aux: the bond's length in pixels, center to center; the smaller cell's radius in pixels; how much of a neck it has
// (0..1) plus twice the pair's hash in 1024ths (bridgeNeck); the strand's light (per pixel, of its color)
fn bondVtxBridge(s: BondSeg) -> BondLook {
  let lenPx = s.len * view.ppu;
  let neck = s.lod * (1.0 - smoothstep(2.8, 3.6, lenPx / max(s.ends, 0.5)));
  var l: BondLook;
  l.halfWidth = bridgeHalfWidth(s.ends, neck, lenPx);
  l.col = mix(s.colP, s.colQ, s.t) * (s.fade * s.lod);
  l.cover = 0.0;
  l.aux = vec4f(lenPx, s.ends, neck + 2.0 * floor(bondPair * 1023.0), BRIDGE_FAR * (0.35 + 0.65 * s.strength) * view.lineGain);
  return l;
}
// the neck (0..1) and the pair's hash from aux.z
fn bridgeNeck(z: f32) -> vec2f { let k = floor(z * 0.5); return vec2f(z - 2.0 * k, k / 1023.0); }
fn bridgeHalfWidth(ends: f32, neck: f32, lenPx: f32) -> f32 {
  return select(1.0, max(1.0, BRIDGE_FLARE * BRIDGE_SPREAD * ends + 1.0) + BRIDGE_WAVE * lenPx, neck > 0.0);
}
// A glassy thread (silica, chitin): secreted, not alive, so colorless, a cool blue-white far fainter than the cells,
// and a hair of one width all along (THREAD_W world units, never under THREAD_MIN_PX: under a pixel it is drawn a
// pixel and a half wide and faded by its coverage, bondFragThread), with no taper, neck or streaming. Straight when
// taut; slack, it bows a little to one side (the pair's hash picks which), as a fine fibre does in still water. A
// tiny bright point where it meets each cell (THREAD_DOT). Adds light only (glass is seen by what it scatters).
const THREAD_W = 0.0009;
const THREAD_MIN_PX = 0.35;
const THREAD_GAIN = 0.42;
const THREAD_DOT = 0.05;
const THREAD_ARC = 0.45;
fn bondVtxThread(s: BondSeg) -> BondLook {
  let w = max(view.ppu * THREAD_W, THREAD_MIN_PX);
  let dot = min(THREAD_DOT * s.ends, 2.5) * s.lod;
  let atEnd = s.t < 0.01 || s.t > 0.99;
  var l: BondLook;
  l.halfWidth = select(0.5 * w + 1.0, max(0.5 * w + 1.0, dot * 1.8), atEnd);
  l.col = bondGlass(mix(s.colP, s.colQ, s.t)) * (THREAD_GAIN * view.lineGain * s.fade * s.lod);
  l.cover = 0.0;
  let slack = smoothstep(0.0, 0.5, (s.rest - s.len) / s.rest);
  l.shift = s.normal * (select(-1.0, 1.0, bondPair > 0.5) * 0.09 * s.len * view.ppu * slack * 4.0 * s.t * (1.0 - s.t) * s.lod);
  l.aux = vec4f(s.side * l.halfWidth, s.len * view.ppu, dot, w);
  return l;
}
// A mucilage pad (Tabellaria's zig-zags, Asterionella's stars): a joint, not a line. Where the cells' ends
// (bondAnchorPad) meet, a small, soft, slightly brighter knot of clear gel between them, reaching each; as they part it
// thins away (gone once they are PAD_PART blobs apart), and between ends held apart there is at most a barely visible
// strand, which runs on into each cell (PAD_INSET of the smaller radius, under it), so it leaves the cell's outline
// rather than ending at a point. (A blob on each end, kept as the cells parted, sat astride each outline as a white
// smudge at a strand's end.) The strip runs end to end, pushed into each cell (shift), and the knot is drawn per pixel
// (bondFragPad). aux: pixels along from p's end, across from the centerline, the length end to end, and a blob's radius.
const PAD_BLOB = 0.15;     // a blob's radius, of the smaller cell's (never under a pixel)
const PAD_LIGHT = 0.3;     // its light, of the cells' (pointGain)
const PAD_STRAND = 0.08;   // the strand's, of a full far line's
const PAD_PART = 3.0;      // the ends this many blobs apart, the knot is gone
const PAD_INSET = 0.5;     // how far the strand runs into each cell, of the smaller radius (more than a blob)
// mucilage is clear: its light is the cells' brightness, a faint warm grey, none of their color
fn padGel(col: vec3f) -> vec3f { return vec3f(1.0, 0.97, 0.92) * dot(col, vec3f(0.2126, 0.7152, 0.0722)); }
fn bondVtxPad(s: BondSeg) -> BondLook {
  let lenPx = s.len * view.ppu;
  let blob = max(1.0, PAD_BLOB * s.ends) * s.lod;
  let out = max(blob + 1.0, PAD_INSET * s.ends) * (step(0.999, s.t) - step(s.t, 0.001));
  var l: BondLook;
  // (wide enough for the knot while the ends are near: blob plus half the gap; else the strand's pixel)
  l.halfWidth = select(1.5, blob + 0.5 * PAD_PART * blob + 1.0, lenPx < PAD_PART * blob);
  l.shift = dirz(s.tangent) * out;
  l.col = padGel(mix(s.colP, s.colQ, s.t)) * (s.fade * s.lod);
  l.cover = 0.0;
  l.aux = vec4f(s.t * lenPx + out, s.side * l.halfWidth, lenPx, blob);
  return l;
}
// A hypha or a mother's old wall: an even strand a tenth of the cell's width or so (HYPHA_WIDTH of the smaller radius
// each side), a little wider where it leaves the mother, paler than the cells: a living hypha (an eater's,
// Hyphomicrobium's) keeps a faint tint, a producer's wall strand is clear glass. A pixel's line from afar, as bright as
// the far line (HYPHA_FAR); resolved (HYPHA_LIGHT, a share of a cell's light) a tube lit at its edges, as darkfield
// shows one. Gone where the cells touch (treeBond.y, the strand's length between the poles), as a tree's mostly do,
// so a producer's daughter sits in a clear cup too, Dinobryon's lorica, set in her mother's mouth (on the strand's tip
// where they hang apart): from her back it widens round her to CUP_R of her radius and reaches CUP_AHEAD of it past
// her middle, drawn only as its rim, which glows faintly as phase contrast shows Dinobryon's (CUP_LIGHT), and only
// once a cell is large enough on screen to hold one (CUP_FROM pixels).
const HYPHA_FAR = 0.4;
const HYPHA_WIDTH = 0.09;
const HYPHA_LIGHT = 0.07;
const CUP_R = 0.8;
const CUP_AHEAD = 0.45;
const CUP_LIGHT = 0.06;
const CUP_FROM = vec2f(10.0, 22.0);
// a cup's half width at sm pixels from the mother (sB its foot, rD the daughter's radius): a vase closed at its foot in
// a blunt point (Dinobryon's lorica), widening to its full width by her middle; and its slope there (d half / d sm)
fn cupHalf(sm: f32, sB: f32, rD: f32) -> f32 {
  let x = clamp((sm - sB) / rD, 0.0, 1.0);
  return CUP_R * rD * pow(x * (2.0 - x), 0.75);
}
fn cupSlope(sm: f32, sB: f32, rD: f32) -> f32 {
  let x = clamp((sm - sB) / rD, 0.0, 1.0);
  return CUP_R * 1.5 * (1.0 - x) * pow(max(x * (2.0 - x), 1e-4), -0.25);
}
// A strand's distance across from a capsule along it (x pixels of len from its start, across pixels from its middle,
// r its radius): its ends rounded, and a strand shorter than its width only a bead as wide as it is long, not a
// square block of strand
fn strandCapsule(x: f32, len: f32, across: f32, r: f32) -> vec2f {
  let rr = min(r, 0.5 * max(len, 0.0));
  return vec2f(length(vec2f(across, x - clamp(x, rr, len - rr))), rr);
}
// A living strand's shape (x pixels along it from the mother, len long, across pixels from its middle, r its radius):
// a capsule (strandCapsule) a little wider at the mother than at the daughter, its width wandering gently along it as
// a fibril's does, its edge soft; its cover, and how far across it the pixel lies (0 its middle, 1 its edge). The
// strip holds STRAND_SWELL of r each side.
const STRAND_SWELL = 1.35;
fn strandShape(x: f32, len: f32, across: f32, r: f32) -> vec2f {
  let u = clamp(x / max(len, 1e-3), 0.0, 1.0);
  let k = x / max(r, 0.5);
  let rw = r * mix(1.12, 0.82, u) * (1.0 + 0.09 * sin(0.7 * k + 0.4) + 0.05 * sin(1.9 * k + 2.1));
  let c = strandCapsule(x, len, across, rw);
  let soft = max(0.5, 0.3 * c.y);
  return vec2f(1.0 - smoothstep(c.y - soft, c.y + 0.5, c.x), c.x / max(c.y, 1e-3));
}
fn bondVtxHypha(s: BondSeg) -> BondLook {
  let atMom = select(1.0 - s.t, s.t, treeBond.x > 0.5);
  let w = max(0.5, HYPHA_WIDTH * s.ends) * (1.0 + 0.35 * smoothstep(0.7, 1.0, atMom));
  var l: BondLook;
  let stem = mix(0.5, w, s.lod);
  let tube = smoothstep(1.5, 4.0, stem);
  let c = mix(s.colP, s.colQ, s.t);
  let line = HYPHA_FAR * (0.35 + 0.65 * s.strength) * view.lineGain / (stem * 1.6);
  let light = mix(line, HYPHA_LIGHT * view.pointGain, tube);
  let seen = smoothstep(0.5, 3.0, treeBond.y) * s.fade * s.lod;
  l.halfWidth = stem * STRAND_SWELL + 0.5;
  l.col = mix(bondGlass(c), c, select(0.25, 0.0, treeBond.w > 0.5)) * seen * light;
  l.cover = seen * tube * 0.5;
  // (z below 0 marks a strand, not a cup: -1 the mother at p, -2 at q)
  l.aux = vec4f(stem, tube, select(-1.0, -2.0, treeBond.x > 0.5), s.len * view.ppu);
  if (treeBond.w > 0.5) {
    // (a producer's: the strand to the cup's base, then the cup; the strip runs on to the cup's mouth and is as wide
    // as the cup is a sixth further on, so it holds the cup's curve between its stations)
    let rD = treeBond.z;
    let L = s.len * view.ppu;
    let sm = (1.0 - atMom) * L;
    let sB = max(0.0, L - rD * (CUP_AHEAD + 1.0));
    let cup = smoothstep(CUP_FROM.x, CUP_FROM.y, rD) * s.lod;
    l.halfWidth = select(stem, max(stem * STRAND_SWELL, cupHalf(min(L, sm + L / 6.0), sB, rD)) + 1.5, cup > 0.0);
    l.col = bondGlass(c) * (s.fade * s.lod) * light;
    l.cover = s.fade * s.lod * tube * 0.4;
    l.aux = vec4f(s.side * l.halfWidth, sm, sB, rD * cup);
  }
  return l;
}
// A contractile stalk: a hair (STALK_WIDTH of the smaller radius each side, a pixel from afar), glassy and far fainter
// than the bell at its end (STALK_FAR, STALK_LIGHT); up close a clear sheath, lit at its edges, round a darker core
// (the spasmoneme). As it contracts (treeBond.z, bondAnchorStalk) it thickens a little and kinks: a zig-zag fold for a
// branching tree, a coil (seen side on, a sinusoid that tightens) for an unbranched stalk, as wide as STALK_KINK of the
// radius at full contraction, folds STALK_FOLD of the radius long. The kink is drawn by bondFragStalk inside a strip
// widened to hold it (a strip has six segments a bond, too few for a fold, so BondLook.shift would draw it coarse).
const STALK_FAR = 0.45;
const STALK_WIDTH = 0.035;
const STALK_LIGHT = 0.05;
const STALK_KINK = 0.18;
const STALK_FOLD = 0.3;
fn bondVtxStalk(s: BondSeg) -> BondLook {
  let c = abs(treeBond.z);
  let coil = treeBond.z < 0.0;
  let hair = mix(0.5, max(0.5, STALK_WIDTH * s.ends) * (1.0 + 0.3 * c), s.lod);
  let kink = STALK_KINK * s.ends * c * s.lod;
  let fold = max(4.0, STALK_FOLD * s.ends * select(1.0, 1.0 - 0.3 * c, coil));
  var l: BondLook;
  l.halfWidth = hair + kink + 1.0;
  let sheath = smoothstep(1.5, 4.0, hair);
  let seen = smoothstep(0.5, 3.0, treeBond.y) * s.fade * s.lod;
  let line = STALK_FAR * (0.35 + 0.65 * s.strength) * view.lineGain / (hair * 1.6);
  l.col = bondGlass(mix(s.colP, s.colQ, s.t)) * seen * mix(line, STALK_LIGHT * view.pointGain, sheath);
  l.cover = seen * sheath * 0.3;
  // (the hair's half width, the kink's, the folds along the strand and a fold's length, negative for a coil)
  l.aux = vec4f(hair, kink, s.len * view.ppu / fold, select(fold, -fold, coil));
  return l;
}
// A strand of a streaming net (Reticulomyxa's reticulopodia): living, so the cells' color, but whitened (in darkfield
// the web's many fine edges scatter, netWhite) and bright. Uneven: the pair's hash sets each strand's width, most
// hair-thin (NET_W at the thinnest a fifth of a trunk's, under a pixel faded by coverage), a few trunks; each leaves
// its cell as a pseudopod, wide at the membrane and thinning fast (NET_FOOT of the smaller cell's radius, falling off
// over NET_FALL of it), a small webbed sheet where strands meet a cell. Granules (bondFragNet) ride it both ways.
const NET_W = 0.0025;
const NET_MIN_PX = 0.45;
const NET_GAIN = 0.7;
const NET_FAR = 0.5;
const NET_FOOT = 0.16;
const NET_FALL = 0.13;
const NET_GRAIN = 0.0011;
const NET_BOW = 0.07;
// A net's strip takes over from its far line sooner than other kinds' (from 6 px cells to 14, not 30), so from mid
// zooms its strands are already the faint, slightly bowed hairs they are up close, a haze rather than a ruled graph.
fn netLOD() -> f32 { return smoothstep(6.0, 14.0, view.pointSize) * f32(view.detail); }
fn netWhite(c: vec3f) -> vec3f { let l = dot(c, vec3f(0.2126, 0.7152, 0.0722)); return mix(vec3f(l * 1.1), c, 0.3); }
const NET_INSET = 0.15;
// the pseudopod's half width beyond the strand's at d pixels from the strip's end (which lies NET_INSET of the radius
// inside the cell, threadNetAt), and how far it has come out of the cell (faded in from the end to the membrane)
fn netFoot(d: f32, ends: f32) -> f32 { return NET_FOOT * ends * exp(-max(d - NET_INSET * ends, 0.0) / (NET_FALL * ends + 0.5)); }
fn netEmerge(d: f32, ends: f32) -> f32 { return smoothstep(0.0, NET_INSET * ends + 0.5, d); }
fn bondVtxNet(s: BondSeg) -> BondLook {
  let h = bondPair;
  let w = max(view.ppu * NET_W * mix(0.2, 1.0, h * h * h), NET_MIN_PX);
  let lenPx = s.len * view.ppu;
  let lod = netLOD();
  let ends = s.ends * lod;
  let d = min(s.t, 1.0 - s.t) * lenPx;
  let grain = max(view.ppu * NET_GRAIN, 0.5) * 1.3;
  var l: BondLook;
  l.halfWidth = max(0.5 * w + netFoot(d, ends), grain) + 1.0;
  l.col = netWhite(mix(s.colP, s.colQ, s.t)) * (NET_GAIN * view.lineGain * s.fade * lod);
  l.cover = 0.5 * lod;
  // (a slight bow, its way and depth by the pair's hash: strands are never ruler-straight)
  l.shift = s.normal * ((fract(h * 13.7) * 2.0 - 1.0) * NET_BOW * lenPx * 4.0 * s.t * (1.0 - s.t));
  // (aux: the offset across in pixels, the length in pixels, the ends' radius in eighths of a pixel and the pair's
  // hash below 1, the strand's width in pixels)
  l.aux = vec4f(s.side * l.halfWidth, lenPx, floor(ends * 8.0) + 0.02 + 0.96 * h, w);
  return l;
}
// a strand's slow wave across itself (-1..1 times its amplitude), pinned at its ends: t the way along, h a hash
fn netWave(t: f32, h: f32) -> f32 {
  return sin(3.14159265 * t) * (0.65 * sin(TAU * t * (1.0 + 1.5 * h) + h * 30.0 + view.anim * 0.3)
    + 0.35 * sin(TAU * t * (2.3 + h) + h * 11.0 - view.anim * 0.21));
}
@vertex fn vsBridge(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> BO {
  var o: BO;
  o.pos = vec4f(2.0, 2.0, 0.0, 1.0);
  let index = livingAt(ii);
  if (index == NONE) { return o; }
  let it = intent[index];
  let second = vi >= 15u;
  let n = select(it.z, it.w, second);
  if (n == NONE) { return o; }
  let p = parts[index];
  let q = parts[n];
  if (p.kind < FIRST_LIFE || q.kind < FIRST_LIFE) { return o; }
  // (a newborn buds from its mother's side, vsPoint)
  var at = drawnPos(p);
  var dq = wrapd(drawnPos(q) - at);
  var len = length(dq);
  if (len < 0.00001) { return o; }
  let margin = view.res * 0.5 + vec2f((len + 0.1) * view.ppu);
  if (any(abs(wrapd(at - view.cam) * view.ppu) > margin)) { return o; }
  let kind = bondKind(p, q);
  // tissue: its cells share a wall, which is the bond, so no tube shows through them; a jelly envelope's hull is
  // drawn about the body, nothing between its cells
  if (kind == BOND_WALL || kind == BOND_JELLY) { return o; }
  let strength = clamp(1.0 - len / view.linkR, 0.0, 1.0);
  let g = genomes[p.kind];
  let h = genomes[q.kind];
  let rp = cellRadius(p, g, index);
  let rq = cellRadius(q, h, n);
  let anchor = bondAnchor(kind, BondEnds(p, q, index, n, rp, rq, dq));
  at += anchor.xy;
  dq += anchor.zw - anchor.xy;
  len = max(length(dq), 0.00001);
  let base = wrapd(at - view.cam);
  // vi 14 repeats A's last vertex; vi 15 repeats B's first vertex.
  let v = select(min(vi, 13u), select(vi - 16u, 0u, vi == 15u), second);
  let t = f32(v / 2u) / 6.0;
  let side = f32(v & 1u) * 2.0 - 1.0;
  let lod = bondLOD(view.pointSize);
  let rest = view.linkR * 0.55;
  let straight = dq * (min(len, rest) / (len * 3.0));
  // (how far up close the centerline bends along the body: not at all for glass, a thread runs straight)
  let bend = select(lod, 0.0, kind == BOND_THREAD);
  let t0 = mix(straight, bodyTangent(index, n, dq, true), bend);
  let t1 = mix(straight, bodyTangent(n, index, dq, false), bend);
  let c1 = t0;
  let c2 = dq - t1;
  let u = 1.0 - t;
  let center = 3.0 * u * u * t * c1 + 3.0 * u * t * t * c2 + t * t * t * dq;
  let tangent = 3.0 * u * u * c1 + 6.0 * u * t * (c2 - c1) + 3.0 * t * t * (dq - c2);
  let normal = vec2f(-tangent.y, tangent.x) / max(length(tangent), 0.00001);
  let s = BondSeg(t, side, len, rest, lod, min(rp, rq), strength,
    select(view.mute, 1.0, focusPass(p, index)), unpack4x8unorm(p.col).rgb, unpack4x8unorm(q.col).rgb, normal, tangent);
  let l = bondVtx(kind, s);
  o.pos = toClip((base + center) * view.ppu + normal * side * l.halfWidth + l.shift);
  o.col = l.col;
  o.cover = l.cover;
  o.side = side;
  o.across = normal;
  o.along = vec2f(t, t * len);
  o.kind = kind;
  o.aux = l.aux;
  let fedA = clamp(p.energy / max(g.reproE, 0.01), 0.0, 1.2);
  let fedB = clamp(q.energy / max(h.reproE, 0.01), 0.0, 1.2);
  o.flow = vec3f(clamp((fedA - fedB) * 1.35, -1.0, 1.0), clamp(0.5 * (fedA + fedB), 0.0, 1.0), renderHash(p.id ^ (q.id * 2654435761u)));
  return o;
}
@fragment fn fsBridge(i: BO) -> @location(0) vec4f {
  var bc: vec4f;
  switch (i.kind) {
    case BOND_THREAD: { bc = bondFragThread(i); }
    case BOND_PAD: { bc = bondFragPad(i); }
    case BOND_HYPHA: { bc = bondFragHypha(i); }
    case BOND_STALK: { bc = bondFragStalk(i); }
    case BOND_NET: { bc = bondFragNet(i); }
    default: { bc = bondFragBridge(i); }
  }
  let vis = max(max(bc.r, bc.g), bc.b);
  if (vis > 0.002 && view.interiorFrom < 1e8 && i.kind != BOND_PAD) {
    let alongT = clamp(i.along.x, 0.0, 1.0);
    let endF = smoothstep(0.0, 0.08, alongT) * smoothstep(1.0, 0.92, alongT);
    let fl = i.flow.x;
    let absF = abs(fl);
    let dirF = select(-1.0, 1.0, fl >= 0.0);
    let spd = 0.45 + 2.5 * absF;
    let wA = i.along.y;
    let ph1 = wA * 23.0 - dirF * spd * view.anim + i.flow.z * TAU;
    let ph2 = wA * 37.3 - dirF * (spd * 1.18) * view.anim + i.flow.z * 19.3;
    let ph3 = wA * 61.7 - dirF * (spd * 0.87) * view.anim + i.flow.z * 41.1;
    let s1 = sin(ph1); let c1 = cos(ph1);
    let s2 = sin(ph2); let c2 = cos(ph2);
    let s3 = sin(ph3);
    let ma0 = max(c1 - 0.14, 0.0) * (1.0 / 0.86) * max(s2 + 0.08, 0.0) * (1.0 / 1.08) * (0.35 + 0.65 * max(s3 + 0.20, 0.0) * (1.0 / 1.20));
    let mb0 = max(-s1 - 0.16, 0.0) * (1.0 / 0.84) * max(c2 - 0.06, 0.0) * (1.0 / 0.94) * (0.30 + 0.70 * max(-s3 + 0.24, 0.0) * (1.0 / 1.24));
    let flowAct = (0.24 + 0.76 * min(absF * 1.45, 1.0)) * (0.35 + 0.65 * i.flow.y) * endF;
    bc = vec4f(bc.rgb * (0.90 + 0.10 * (0.5 + 0.5 * c1) + flowAct * (1.15 * ma0 * sqrt(ma0) * vec3f(1.00, 0.95, 0.84) + 0.85 * mb0 * mb0 * vec3f(0.84, 0.96, 1.04))), bc.a);
  }
  return bc;
}
// A thread's hair: the share of each pixel its width covers (a box of w pixels seen through a pixel's box), so under
// a pixel it fades rather than thinning, and never steps into dashes along the pixel grid; and the bright point where
// it meets each cell. No coverage written: glass adds light only.
fn bondFragThread(i: BO) -> vec4f {
  let x = abs(i.aux.x);
  let w = i.aux.w;
  let line = max(0.0, min(x + 0.5, 0.5 * w) - max(x - 0.5, -0.5 * w));
  let r = i.aux.z;
  var dot = 0.0;
  if (r > 0.05) {
    let d = min(i.along.x, 1.0 - i.along.x) * i.aux.y;
    dot = exp(-(d * d + x * x) / (r * r)) * 0.9;
  }
  return vec4f(i.col * (line + dot), 0.0);
}
// A bridge's light (bondVtxBridge): the strand, a pixel wide, ending at the membranes once the cells resolve; and the
// neck where there is one, its outline from the membranes' flare to its waist, its edges lit as membrane (brighter on
// the flank toward the light), its inside dim, granules streaming along it.
fn bondFragBridge(i: BO) -> vec4f {
  let lenPx = i.aux.x;
  let ends = i.aux.y;
  let nh = bridgeNeck(i.aux.z);
  let neck = nh.x;
  let h = nh.y;
  let lod = bondLOD(view.pointSize);
  let x = i.along.x * lenPx;
  // (a neck sways in a slow wave pinned at its cells, netWave; across it from its wandering middle)
  let ys = i.side * bridgeHalfWidth(ends, neck, lenPx) - select(0.0, BRIDGE_WAVE * lenPx * netWave(i.along.x, h), neck > 0.0);
  let y = abs(ys);
  // pixels past the nearer membrane (negative inside a cell)
  let d = min(x, lenPx - x) - BRIDGE_MEMBRANE * ends;
  let strand = i.aux.w * (1.0 - smoothstep(0.0, 1.0, y)) * mix(1.0, smoothstep(-0.15 * ends, 0.1 * ends, d), lod);
  var c = bridgeTint(i.col) * strand;
  var cover = 0.0;
  if (neck > 0.0) {
    let pinch = max(0.5, BRIDGE_PINCH * ends);
    // (a neck fading out as its cells part narrows into the strand, rather than thinning to a ghost)
    let flare = mix(pinch, BRIDGE_FLARE * ends, neck);
    // (living, so never even: each side its own flare by the pair's hash, its edge flowing slowly along it)
    let way = sign(ys);
    let flow = 1.0 + 0.25 * sin(x / max(0.22 * ends, 1.0) + h * 40.0 + way * 1.9 - view.anim * 0.35)
      + 0.1 * sin(x / max(0.08 * ends, 1.0) + h * 13.0 - way * 0.7 + view.anim * 0.2);
    let w = (pinch + (flare - pinch) * exp(-max(d, 0.0) / (BRIDGE_REACH * ends))) * (1.0 + 0.3 * (fract(h * 7.3) * 2.0 - 1.0) * way) * flow;
    let soft = max(0.5, 0.25 * w);
    let inside = (1.0 - smoothstep(w - soft, w + 0.5, y)) * smoothstep(-0.4 * ends, -0.1 * ends, d) * neck;
    let rim = smoothstep(w - 2.0 * soft, w - 0.3, y);
    let lit = 0.35 + 0.65 * sqr(max(dot(i.across * sign(i.side), TO_LIGHT), 0.0));
    let stream = 1.0 + 0.5 * cellGrain(vec2f((x - view.anim * 0.4 * ends) / max(0.12 * ends, 1.0), y / max(0.12 * ends, 1.0)), 7u);
    c += (bridgeTint(i.col) * (BRIDGE_RIM * rim * lit) + i.col * (BRIDGE_BODY * stream * (1.0 - rim))) * (view.pointGain * inside);
    cover = 0.22 * inside * lod;
  }
  return vec4f(c, cover);
}
const BRIDGE_RIM = 0.32;  // the neck's edge light, of the cells' (pointGain): a soft glow, translucent
const BRIDGE_BODY = 0.045; // and its inside's
// A pad's light (bondVtxPad): where the ends meet a soft knot of gel between them, brighter toward its middle, thinning
// away as they part; and the faint strand, end to end and on under each cell.
fn bondFragPad(i: BO) -> vec4f {
  let blob = i.aux.w;
  let y = abs(i.aux.y);
  let len = i.aux.z;
  // (centered between the ends, reaching past each by a blob)
  let rj = blob + 0.5 * len;
  let knot = (1.0 - smoothstep(blob, PAD_PART * blob, len)) * step(0.01, blob);
  let gel = knot * (1.0 - smoothstep(0.2 * rj, rj + 0.5, length(vec2f(i.aux.x - 0.5 * len, y))));
  let strand = 1.0 - smoothstep(0.0, 1.0, y);
  let light = PAD_LIGHT * view.pointGain * gel + PAD_STRAND * view.lineGain * strand * (1.0 - gel);
  return vec4f(i.col * light, 0.5 * gel * bondLOD(view.pointSize));
}
// A strand's light across it: a soft pixel's line, or resolved (tube) one pale strand, its flanks only a little
// brighter than its core (a thin clear cylinder scatters most at its edges in darkfield; drawn as two bright lines
// about a dark middle it read as a pipe or a pair of rails), softening to its edges; nothing streams along it.
// a (0 the middle, 1 the edge) of a resolved strand (about as bright on the whole as the pixel's line it was)
fn hyphaAcross(a: f32) -> f32 { return (0.72 + 0.22 * exp(-sqr((a - 0.7) / 0.25))) * (1.0 - smoothstep(0.5, 1.0, a)) * 1.25; }
fn bondFragHypha(i: BO) -> vec4f {
  if (i.aux.z >= 0.0) { return bondFragCup(i); }
  let hw = i.aux.x;
  // (aux.w the strand's length in pixels, measured here from the mother: strandShape)
  let len = i.aux.w;
  let x = select(i.along.x, 1.0 - i.along.x, i.aux.z < -1.5) * len;
  let c = strandShape(x, len, abs(i.side) * (hw * STRAND_SWELL + 0.5), hw);
  let light = mix(1.0, hyphaAcross(c.y), i.aux.y);
  return vec4f(i.col * light * c.x, i.cover * c.x);
}
// A producer's: its wall strand up to the cup's foot (rounded at both ends, none where the cells touch), then the
// cup's rim, a hairline on either side closing round the foot, fading in with the cell's size on screen (aux.w, the
// daughter's radius by then).
fn bondFragCup(i: BO) -> vec4f {
  let across = abs(i.aux.x);
  let sm = i.aux.y;
  let sB = i.aux.z;
  let rD = max(i.aux.w, 1e-3);
  let stem = max(0.5, HYPHA_WIDTH * rD);
  let c = strandShape(sm, sB, across, stem);
  let stemCover = select(0.0, c.x, sB > 0.0);
  var col = stemCover * mix(1.0, hyphaAcross(c.y), smoothstep(1.5, 4.0, stem));
  var cover = stemCover;
  if (i.aux.w > 0.0) {
    // (the rim's distance: from the foot's point below it, else across from the vase's side, measured square to it)
    let th = max(0.6, 0.02 * rD);
    let slope = min(cupSlope(sm, sB, rD), 40.0);
    let d = select(abs(across - cupHalf(sm, sB, rD)) * inverseSqrt(1.0 + slope * slope), length(vec2f(across, sB - sm)), sm < sB);
    let rim = 1.0 - smoothstep(th - 0.5, th + 0.5, d);
    col = max(col, rim * CUP_LIGHT * view.pointGain / max(HYPHA_LIGHT * view.pointGain, 1e-4));
    cover = max(cover, rim);
  }
  return vec4f(i.col * col, i.cover * cover);
}
// The stalk's hair along its kinked centerline (the fold's offset across the strip, pinned at both ends), measured
// square to the kink's slope so a steep zig-zag keeps its width; resolved, a clear sheath lit at its edges round a
// darker core.
fn bondFragStalk(i: BO) -> vec4f {
  let hw = i.aux.x;
  let kink = i.aux.y;
  let fold = abs(i.aux.w);
  let x = i.along.x * i.aux.z;
  var wave = sin(TAU * x);
  var slope = TAU * cos(TAU * x);
  if (i.aux.w > 0.0) {
    let f = fract(x + 0.25);
    wave = 1.0 - 4.0 * abs(f - 0.5);
    slope = select(4.0, -4.0, f > 0.5);
  }
  let pin = smoothstep(0.0, 0.18, i.along.x) * smoothstep(1.0, 0.82, i.along.x);
  let off = kink * pin * wave;
  let dist = abs(i.side * (hw + kink + 1.0) - off) / sqrt(1.0 + sqr(kink * pin * slope / fold));
  let cover = 1.0 - smoothstep(hw - 0.5, hw + 0.5, dist);
  let a = dist / hw;
  let sheath = 0.3 * (1.0 - 0.8 * exp(-sqr(a / 0.3))) + exp(-sqr((a - 0.8) / 0.16));
  let light = mix(1.0, sheath, smoothstep(1.5, 4.0, hw));
  return vec4f(i.col * light * cover, i.cover * cover);
}
// A net's strand: its width (and the pseudopod's flare at each end, netFoot) as the share of each pixel it covers, the
// flare's sheet a little dimmer inside than at its edges (thin cytoplasm scatters at its rims), and granules
// streaming along it both ways, saltatory: four trains, two each way, each moving in bursts and stopping on its own
// clock (a step of NET_STEP world units, then a rest), their specks fine, faint and closely, irregularly spaced and
// sized, the strand's own grain sliding both ways up close; from 800 px a unit down they sink into its texture.
const NET_STEP = 0.02;
const NET_SPACING = 0.0065;
fn bondFragNet(i: BO) -> vec4f {
  let x = abs(i.aux.x);
  let w = i.aux.w;
  let ends = floor(i.aux.z) / 8.0;
  let h = fract(i.aux.z);
  let d = min(i.along.x, 1.0 - i.along.x) * i.aux.y;
  let foot = netFoot(d, ends);
  let hw = 0.5 * w + foot;
  let cov = max(0.0, min(x + 0.5, hw) - max(x - 0.5, -hw));
  // (the flare's sheet: dimmer inside, its edges bright)
  let sheet = mix(1.0, 0.45 + 0.55 * smoothstep(hw - 1.5, hw - 0.3, x), smoothstep(1.0, 3.0, foot));
  let grain = max(view.ppu * NET_GRAIN, 0.5);
  var beads = 0.0;
  for (var k = 0u; k < 4u; k++) {
    let kh = renderHash(u32(h * 8388608.0) ^ (k * 0x85ebca6bu));
    let way = select(-1.0, 1.0, (k & 1u) == 0u);
    // the train's clock: a burst (under half of each beat), then a rest
    let beat = view.anim * (0.35 + 0.4 * kh) + kh * 7.0;
    let moved = (floor(beat) + smoothstep(0.0, 0.45, fract(beat))) * NET_STEP * way;
    let u = (i.along.y - moved) / NET_SPACING;
    let cell = floor(u);
    let ch = renderHash((bitcast<u32>(i32(cell)) * 0x27d4eb2du) ^ u32(kh * 16777216.0));
    if (ch < 0.4) {
      let at = (u - cell - 0.5 - 0.9 * (fract(ch * 97.0) - 0.5)) * NET_SPACING * view.ppu;
      let r = grain * (0.45 + 0.85 * fract(ch * 57.0));
      beads += (0.3 + 0.7 * fract(ch * 31.0)) * exp(-(at * at + x * x) / (r * r));
    }
  }
  // (from 800 px a unit down the specks sink into the strand's texture)
  beads *= mix(0.3, 1.0, smoothstep(700.0, 1500.0, view.ppu));
  let out = netEmerge(d, ends);
  return vec4f(i.col * ((cov * sheet + beads) * out), i.cover * max(cov, beads * 0.5) * out);
}

// -- The jelly envelope (BOND_JELLY): no line and no strip, one faint hull round the whole body, as Eudorina's ball
// shows in darkfield: from afar a faint pale cloud about the cells, brightest toward its edge (the gel's limb), and
// close up a thin, cool, refractive rim, lit on the side toward the light, with next to nothing inside it.
// The draw shaders know no bodies, so the hull is a level line of a field built from the bonds themselves: each cell
// of a jelly body adds a kernel (1 - d²/ρ²)², d its distance to the triangle it makes with its two kept partners (a
// segment with one), and its gradient, into a target a quarter of the view's size each way (vsJellyField,
// fsJellyField; Engine._jellyField, ahead of the view's scene pass). A body's triangles fan over all of it, so its hull
// is whole and filled however long its bonds, and lies only about 0.45 ρ out from the triangles; a neighbor that
// shares no bond adds nothing between them but its own falloff, so bodies a little apart keep hulls of their own (a
// disc about each cell, sized to reach its partners, fused neighboring bodies into continents). Where two falloffs
// barely meet the field is flat, and there the level is raised (JELLY_NECK), so the thin necks between bodies open.
// The scene pass draws the hull from it (fsJellyRim: the distance to the level line in pixels from the field and its
// gradient) over the tiles of the view the field reaches (vsJellyTile: each fragment of the field stamps its tile,
// jellyTiles, and a tile is drawn if it or a neighbor was stamped this frame, as the rim's bilinear reads reach a
// texel past its tile; elsewhere the field is clear and the rim draws nothing), so the scene, the trails, the look,
// the bloom and the loupe and close-up (each with its field) take it as they take the bonds.
// ρ, the kernel's reach beyond a cell's triangle: its drawn radius and sheathGap over JELLY_FRAC, the share of ρ the
// line lies at where two kernels overlap (0.67 under one, toward 0.9 under many), so the hull hugs its cells, large or
// small, as the wall holds strangers off it (contactMain; a fixed 0.45 linkR left small cells in a wide moat)
const JELLY_FRAC = 0.78;
const JELLY_LEVEL = 0.3;  // the field's level the hull's edge lies on: about 0.45 ρ out from the triangles
const JELLY_NECK = vec2f(1.2, 0.5); // the level raised by up to y where the field's slope (per linkR) is under x
const JELLY_FULL = ${f(JELLY_FROM * 2)}; // px a unit where the hull has faded in (from JELLY_FROM; none nearer than that)
const JELLY_RIM = vec2f(150.0, 350.0); // px a unit over which the cloud gives way to the rim
const JELLY_TINT = vec3f(0.80, 0.93, 1.12); // cool refractive glass-blue edge scatter
const JELLY_MILK = vec3f(0.92, 0.96, 1.03); // translucent opalescent milky mucopolysaccharide scatter
@group(0) @binding(29) var jellyField: texture_2d<f32>;
@group(0) @binding(30) var jellySamp: sampler;
// the frame each tile of JELLY_TILE field texels a side was last reached by the field (view.jellyStamp), a row
// view.jellyCols tiles across: written by the field (31), read by the rim (32)
@group(0) @binding(31) var<storage, read_write> jellyTiles: array<u32>;
@group(0) @binding(32) var<storage, read> jellyTilesR: array<u32>;
// the field pass's second target: x a burst's fluid (the gel poured out, thinning), y its flash (a kernel × how bright)
@group(0) @binding(33) var jellyFx: texture_2d<f32>;
// seamless 64x64 tileable noise+gradient texture shared with cell interiors for organic gelatinous detail & milkiness
@group(0) @binding(35) var jellyNoiseTex: texture_2d<f32>;
@group(0) @binding(36) var jellyNoiseSamp: sampler;
// organism-anchored Lagrangian displacement & positive kernel weight (xy = sum w*disp, z = sum w)
@group(0) @binding(37) var jellyMat: texture_2d<f32>;
// the field pass drawn again for the fluid (Engine._jellyField: one more pipeline, this true)
override JELLY_FX = false;
// seconds since cell info's tear, drawn: between its clock's counts by how far the simulation's clock is into the
// next, and at the moment drawn (tearSecs; the counts are the simulation's own ticks, so this runs on smoothly)
fn tearDrawn(info: u32) -> f32 {
  let c = genOf(info);
  return tearSecs(c, fract(view.simT * tearRate(c))) + view.shownLag;
}
// The burst (K.tearSpread): a torn cell's jelly flashes as its tear reaches it (TEAR_FLASH s), so a bright ripple runs
// through the body from where it was pierced; the gel pours out of it as a translucent fluid over FLUID_T s, each torn
// cell's spreading and thinning (a pierced cell's, at the opening, more and carried out the way it goes); and where it
// was pierced the gap opens over TEAR_OPEN s, its edges drawn back
const TEAR_FLASH = 0.6;
const FLUID_T = 3.0;
const TEAR_OPEN = 1.2;
// the fluid's light (of the cells', pointGain): its haze, and its edge where it thins; the flash's
const FLUID_FILL = 0.02;
const FLUID_EDGE = 0.045;
const TEAR_FLASH_GAIN = 3.0;
const TEAR_FLASH_FILL = 0.06;
const JELLY_TILE = 8u;
// off: the fragment from the cell (world units); tri: its partners from it (the second the first again with one)
// (hole: a piercer's hole's radius, or less than zero, a triangle's kernel's reach ρ, negated)
struct JF { @builtin(position) pos: vec4f, @location(0) off: vec2f, @location(1) @interpolate(flat) tri: vec4f,
  @location(2) @interpolate(flat) fade: f32, @location(3) @interpolate(flat) hole: f32, @location(4) @interpolate(flat) amp: f32,
  // x: a fluid's strength (its quad's radius in hole), y: a kernel's flash
  @location(5) @interpolate(flat) fx: vec2f,
  // organism displacement from its Lagrangian reference anchor (for organism-locked jelly texture & debris)
  @location(6) @interpolate(flat) disp: vec2f };
struct JFOut { @location(0) field: vec4f, @location(1) fx: vec4f, @location(2) mat: vec4f };
// A hungry eater that pierces jelly (pierceOf, JELLY_SP_PIERCE) bursts into it: where it is, its own kernel, of
// JELLY_HOLE times its radius, takes JELLY_HOLE_W from the field, so a hull it presses on tears open about it and,
// once it is in, closes round it as a cavity in the jelly, a rim of its own (none in open water: the field is below
// the level there already, and the hole stamps no tile)
const JELLY_HOLE = 3.0;
const JELLY_HOLE_W = 2.0;
// The needle pressed into a jelly opens it about its point, NEEDLE_HOLE across, as long as it is in: drawn as one more
// instance of the field's pass (Engine._jellyField), so the jelly is cut exactly where the finger or the cursor is,
// and the cells it pierced (JELLY_PIERCED) keep their holes after it is lifted
const NEEDLE_II = 0x7fffffffu;
const NEEDLE_HOLE = ${f(NEEDLE.kill + 0.04)};
const NEEDLE_HOLE_W = 4.0; // times JELLY_HOLE_W
fn jellyHole(i: u32, vi: u32) -> JF {
  var o: JF;
  o.pos = vec4f(2.0, 2.0, 0.0, 1.0);
  let k = parts[i].kind;
  if (k < FIRST_LIFE || k >= MAXK || (bondSp(k) & JELLY_SP_PIERCE) == 0u) { return o; }
  let p = parts[i];
  let g = genomes[k];
  // (hungry as the simulation's JELLY_PIERCE has it, by the defaults)
  if (p.energy >= (g.reproE + ${bodyOf(DEFAULT_K, 'g')} + max(0.0, ${f(DEFAULT_K.provision)} * g.metab / g.share - g.reproE)) * ${f(DEFAULT_K.sated)} || (p.info & 15u) == CYST) { return o; }
  return jellyHoleQuad(p.pos, p, i, vi, JELLY_HOLE * 0.085 * g.size);
}
// a hole of radius r in the field about cell i (p): a piercer's, or a tear's
fn jellyHoleQuad(at: vec2f, p: Particle, i: u32, vi: u32, r: f32) -> JF {
  var o: JF;
  o.pos = vec4f(2.0, 2.0, 0.0, 1.0);
  let base = wrapd(at - view.cam);
  if (any(abs(base) - r > view.res * 0.5 / view.ppu)) { return o; }
  o.off = select(vec2f(-r), vec2f(r), vec2u(vi & 1u, vi >> 1u) == vec2u(1u));
  o.pos = toClip((base + o.off) * view.ppu);
  o.fade = select(view.mute, 1.0, focusPass(p, i));
  o.hole = r;
  return o;
}
// where a jelly was pierced (K.tearSpread, JELLY_PIERCED) a hole of TEAR_HOLE times the cell's radius, whole at once
// (opened over the clock's first counts, it grew in steps a quarter of it apart, the edge jumping) and kept while its
// jelly withers
const TEAR_HOLE = 2.4;
// (and at least this, world units: a small cell's jelly reaches far past it, and a hole its size did not show; more,
// and the jelly opened wide of where the needle pressed)
const TEAR_HOLE_MIN = 0.2;
const TEAR_HOLE_W = 2.0; // times JELLY_HOLE_W
// a remnant's disc, times a cell's kernel's reach, and how far it wavers (world units)
const REMNANT = 1.4;
const REMNANT_WAVER = 0.012;
// A cell's partners for its kernel: the two it keeps (intent.zw), or for a cell that keeps none, the two of lowest
// index among those keeping it (bondsIn). The keepers are listed by atomics in whatever order the GPU runs them,
// different each frame even with the world paused, so taking the first listed made the hull jump between shapes.
fn jellyPartners(i: u32) -> vec2u {
  let it = intent[i];
  if (it.z != NONE || it.w != NONE) { return select(it.zw, it.wz, it.z == NONE); }
  var m = vec2u(NONE);
  for (var c = 0u; c < min(bondsIn[i * 5u], 4u); c++) {
    let n = bondsIn[i * 5u + 1u + c];
    if (n >= arrayLength(&parts) || n >= m.y) { continue; }
    let back = intent[n];
    if (back.z != i && back.w != i) { continue; }
    m = select(vec2u(m.x, n), vec2u(n, m.x), n < m.x);
  }
  return m;
}
@vertex fn vsJellyField(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> JF {
  var o: JF;
  o.pos = vec4f(2.0, 2.0, 0.0, 1.0);
  if (JELLY_FX) { return jellyFluid(vi, ii); }
  if (ii == NEEDLE_II) {
    if (all(view.needle.zw == vec2f(0.0))) { return o; }
    let base = wrapd(view.needle.xy - view.cam);
    o.off = select(vec2f(-NEEDLE_HOLE), vec2f(NEEDLE_HOLE), vec2u(vi & 1u, vi >> 1u) == vec2u(1u));
    o.pos = toClip((base + o.off) * view.ppu);
    o.fade = 1.0;
    o.hole = NEEDLE_HOLE;
    // (deeper than a cell's hole: where a crowd's kernels pile up, the jelly closed over the point again)
    o.amp = NEEDLE_HOLE_W;
    return o;
  }
  let i = livingAt(ii);
  if (i == NONE) { return o; }
  // (a cell that keeps no bond and is kept by none first, as most are, read from its bonds alone)
  let pn = jellyPartners(i);
  let n = pn.x;
  let pi = parts[i].info;
  // A torn jelly's remnant, till it grows again (TEAR_HEAL): no longer a membrane but what is left of one, drawn where it
  // burst and withering (jellyAmp), each cell's gel a disc at its anchor (jellyAnchor: held through the burst, then
  // carried with the water), whatever partners it takes or cells it is thrown out with: drawn after its partners and
  // where its cells are, a remnant wrapped each cell thrown out and then all of them as they bonded again. Where it was
  // pierced, its hole there instead, opening (TEAR_OPEN). (Both bits a pierced one: a tail's cell holds branch order 2,
  // bit 31 alone; a tree's, its order, so no tree's.)
  if (view.bond < 0.0 && (pi & JELLY_TORN) != 0u && genOf(pi) < TEAR_HEAL && parts[i].kind >= FIRST_LIFE && parts[i].kind < MAXK) {
    let p = parts[i];
    let g = &genomes[p.kind];
    if ((*g).dev.x < 0x80000000u && (*g).tail.w >= 0.5 && (*g).photo > 0.55) {
      let at = jellyAnchor(p);
      let secs = tearDrawn(pi);
      if ((pi & JELLY_PIERCED) != 0u) {
        if (genOf(pi) >= TEAR_GONE) { return o; }
        let open = 0.6 + 0.9 * smoothstep(0.0, TEAR_OPEN, secs);
        var h = jellyHoleQuad(at, p, i, vi, max(TEAR_HOLE * 0.085 * (*g).size, TEAR_HOLE_MIN) * open);
        // (deeper than a piercer's: where the body's kernels pile up its gap closed over again)
        h.amp = TEAR_HOLE_W;
        return h;
      }
      let amp = jellyAmp(pi, secs);
      if (amp <= 0.0) { return o; }
      // (wider than a cell's kernel, so the discs of a body's cells, packed as they were, run together as its hull did)
      let r = REMNANT * jellyRho((*g).size, pi);
      let base = wrapd(at - view.cam);
      if (any(abs(base) - r > view.res * 0.5 / view.ppu)) { return o; }
      o.off = select(vec2f(-r), vec2f(r), vec2u(vi & 1u, vi >> 1u) == vec2u(1u));
      o.pos = toClip((base + o.off) * view.ppu);
      o.tri = vec4f(0.0);
      o.fade = select(view.mute, 1.0, focusPass(p, i));
      o.hole = -r;
      o.amp = amp;
      o.fx = vec2f(0.0, 1.0 - smoothstep(0.0, TEAR_FLASH, secs));
      o.disp = wrapd(at - p.pos);
      return o;
    }
  }
  if (n == NONE) { return jellyHole(i, vi); }
  let p = parts[i];
  if (p.kind < FIRST_LIFE) { return o; }
  // (only a producer's bodies are jelly, unless K.bondLook forces the kind; an eater's may pierce one)
  if (view.bond < 0.0 && genomes[p.kind].photo <= 0.55) { return jellyHole(i, vi); }
  let q = parts[n];
  if (q.kind < FIRST_LIFE || bondKind(p, q) != BOND_JELLY) { return o; }
  // a torn jelly's as much as is left (jellyAmp), and as its tear reaches it, its flash
  let torn = view.bond < 0.0 && (p.info & JELLY_TORN) != 0u;
  let secs = select(1e3, tearDrawn(p.info), torn);
  let amp = select(1.0, jellyAmp(p.info, secs), view.bond < 0.0);
  if (amp <= 0.0) { return o; }
  o.fx = vec2f(0.0, 1.0 - smoothstep(0.0, TEAR_FLASH, secs));
  // (the cells' own positions, not drawnPos: a newborn's bud offset needs the animation records, which this pass's
  // bind group leaves out; a hull is soft enough not to show it)
  let at = p.pos;
  // (toward each partner no farther than a bond forms: a bond stretched past that, a cell shoved by the needle's shaft
  // or pulled away as it spills, about to break, threw the hull out over the water between them for a step or two)
  let a = jellyReach(wrapd(q.pos - at));
  var b = a;
  // the second partner only if it is a living cell this cell's bond to is jelly too (else the hull would reach for it)
  if (pn.y != NONE && pn.y != n) {
    let w = parts[pn.y];
    if (w.kind >= FIRST_LIFE && bondKind(p, w) == BOND_JELLY) { b = jellyReach(wrapd(w.pos - at)); }
  }
  let r = jellyRho(genomes[p.kind].size, p.info);
  let lo = min(min(a, b), vec2f(0.0)) - r;
  let hi = max(max(a, b), vec2f(0.0)) + r;
  let base = wrapd(at - view.cam);
  if (any(base + hi < -view.res * 0.5 / view.ppu) || any(base + lo > view.res * 0.5 / view.ppu)) { return o; }
  o.off = select(lo, hi, vec2u(vi & 1u, vi >> 1u) == vec2u(1u));
  o.pos = toClip((base + o.off) * view.ppu);
  o.tri = vec4f(a, b);
  o.fade = select(view.mute, 1.0, focusPass(p, i));
  o.hole = -r;
  o.amp = amp;
  // Organism-anchored Lagrangian displacement from initial reference anchor (contactGather encodes intact <= -2.0)
  let stJ = swayAt(p.id);
  if (stJ.id == p.id && stJ.anchor.x <= -1.5) {
    let p0 = -stJ.anchor - vec2f(2.0);
    o.disp = wrapd(p.pos - p0);
  }
  return o;
}
// The opening's fluid (JELLY_FX's pass): about each pierced cell a soft disc, from 1.8 times its radius growing to 3.5
// times that over FLUID_T s as it thins
fn jellyFluid(vi: u32, ii: u32) -> JF {
  var o: JF;
  o.pos = vec4f(2.0, 2.0, 0.0, 1.0);
  if (view.bond >= 0.0) { return o; }
  let i = livingAt(ii);
  if (i == NONE) { return o; }
  let p = parts[i];
  // (the opening's alone: a pierced cell, which stays where it was pierced, the gel welling out about it and thinning;
  // torn and pierced both, as a tear marks it: a tail's cell holds branch order 2 in these bits, the pierced one alone,
  // and with a stalled clock its fluid hung about it for good, a white haze about each cell of a jelly body's tails)
  if ((p.info & (JELLY_TORN | JELLY_PIERCED)) != (JELLY_TORN | JELLY_PIERCED) || p.kind < FIRST_LIFE || p.kind >= MAXK || genOf(p.info) >= TEAR_FAST) { return o; }
  let g = &genomes[p.kind];
  if ((*g).dev.x >= 0x80000000u || (*g).tail.w < 0.5 || (*g).photo <= 0.55) { return o; }
  let secs = tearDrawn(p.info);
  let k = 1.0 - smoothstep(0.15, FLUID_T, secs);
  if (k <= 0.0) { return o; }
  let r = 0.085 * (*g).size * 1.8 * (1.0 + 2.5 * smoothstep(0.0, FLUID_T, secs));
  // (rising from nothing over its first tenth of a second, so the burst comes on rather than appears)
  let s = k * smoothstep(0.0, 0.12, secs) * 1.6;
  let base = wrapd(jellyAnchor(p) - view.cam);
  if (any(abs(base) - r > view.res * 0.5 / view.ppu)) { return o; }
  o.off = select(vec2f(-r), vec2f(r), vec2u(vi & 1u, vi >> 1u) == vec2u(1u));
  o.pos = toClip((base + o.off) * view.ppu);
  o.fade = select(view.mute, 1.0, focusPass(p, i));
  o.hole = r;
  o.fx = vec2f(s, 0.0);
  return o;
}
// where a torn jelly's cell's remnant is drawn: its record's anchor (contactGather), or where it is, without one, and a
// little wavering, so the remnant stirs in the water rather than sitting fixed
fn jellyAnchor(p: Particle) -> vec2f {
  let st = swayAt(p.id);
  let at = select(p.pos, st.anchor, st.id == p.id && st.anchor.x >= 0.0);
  let h = renderHash(p.id) * TAU;
  return at + REMNANT_WAVER * vec2f(sin(view.simT * 0.9 + h), cos(view.simT * 0.7 + 1.3 * h));
}
// ρ, a cell's kernel's reach beyond its triangle, by its genome's size and its info word (JELLY_FRAC)
fn jellyRho(size: f32, info: u32) -> f32 { return (0.085 * size * (1.0 - 0.12 * f32(roleOf(info))) + ${f(DEFAULT_K.sheathGap)}) / JELLY_FRAC; }
fn jellyReach(d: vec2f) -> vec2f { return d * min(1.0, view.linkR / max(length(d), 1e-6)); }
// the nearest point to x on the segment from u to v
fn jellyNearest(x: vec2f, u: vec2f, v: vec2f) -> vec2f {
  let e = v - u;
  return u + e * clamp(dot(x - u, e) / max(dot(e, e), 1e-12), 0.0, 1.0);
}
// the kernel, its gradient (per world unit) and the kernel weighted by the focus's fade
@fragment fn fsJellyField(i: JF) -> JFOut {
  let x = i.off;
  // a fluid's soft disc, in the second target alone (its tile stamped, so the rim is drawn over it)
  if (JELLY_FX) {
    let kf = 1.0 - dot(x, x) / (i.hole * i.hole);
    if (kf <= 0.0) { discard; }
    let tile = vec2u(i.pos.xy) / JELLY_TILE;
    jellyTiles[tile.y * view.jellyCols + tile.x] = view.jellyStamp;
    return JFOut(vec4f(0.0), vec4f(kf * kf * i.fx.x * i.fade, 0.0, 0.0, 0.0), vec4f(0.0));
  }
  if (i.hole > 0.0) {
    let kh = 1.0 - dot(x, x) / (i.hole * i.hole);
    if (kh <= 0.0) { discard; }
    // (amp: the needle's, deeper; a cell's hole leaves it 0)
    return JFOut(vec4f(kh * kh, x * (-4.0 * kh / (i.hole * i.hole)), kh * kh * i.fade) * (-JELLY_HOLE_W * max(i.amp, 1.0)), vec4f(0.0), vec4f(0.0));
  }
  let a = i.tri.xy;
  let b = i.tri.zw;
  // (the nearest point of the triangle 0, a, b: x itself inside it)
  let n0 = jellyNearest(x, vec2f(0.0), a);
  let n1 = jellyNearest(x, a, b);
  let n2 = jellyNearest(x, b, vec2f(0.0));
  var e = x - n0;
  if (dot(x - n1, x - n1) < dot(e, e)) { e = x - n1; }
  if (dot(x - n2, x - n2) < dot(e, e)) { e = x - n2; }
  let s0 = a.x * x.y - a.y * x.x;
  let s1 = (b.x - a.x) * (x.y - a.y) - (b.y - a.y) * (x.x - a.x);
  let s2 = -b.x * (x.y - b.y) + b.y * (x.x - b.x);
  if ((s0 > 0.0 && s1 > 0.0 && s2 > 0.0) || (s0 < 0.0 && s1 < 0.0 && s2 < 0.0)) { e = vec2f(0.0); }
  let r = -i.hole;
  let k = 1.0 - dot(e, e) / (r * r);
  if (k <= 0.0) { discard; }
  let tile = vec2u(i.pos.xy) / JELLY_TILE;
  jellyTiles[tile.y * view.jellyCols + tile.x] = view.jellyStamp;
  let w = k * k * i.amp;
  return JFOut(
    vec4f(k * k, e * (-4.0 * k / (r * r)), k * k * i.fade) * i.amp,
    vec4f(0.0, w * i.fx.y * i.fade, 0.0, 0.0),
    vec4f(i.disp, 1.0, 0.0) * w
  );
}
// A tile of the rim (instance ii, a row view.jellyCols across, over the field's texels): a quad over its texels where
// it or a neighbor was reached by the field this frame, else nothing. The tiles partition the view, so each pixel the
// full view's rim would have drawn is drawn once.
@vertex fn vsJellyTile(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> @builtin(position) vec4f {
  let cols = view.jellyCols;
  // the field's size as Engine._jellyField makes it (a step of 4 pixels, 8 from close up), not textureDimensions: a
  // texture the vertex stage only measures and the fragment stage samples is two kinds of binding to wgpu's derived
  // layout, and Firefox refused the pipeline (2026-12)
  let dims = vec2u(ceil(view.res / select(4.0, 8.0, view.ppu >= 400.0)));
  let rows = (dims.y + JELLY_TILE - 1u) / JELLY_TILE;
  let t = vec2u(ii % cols, ii / cols);
  var hit = false;
  for (var y = max(t.y, 1u) - 1u; y <= min(t.y + 1u, rows - 1u); y++) {
    for (var x = max(t.x, 1u) - 1u; x <= min(t.x + 1u, cols - 1u); x++) {
      hit = hit || jellyTilesR[y * cols + x] == view.jellyStamp;
    }
  }
  if (!hit) { return vec4f(2.0, 2.0, 0.0, 1.0); }
  let uv = vec2f((t + vec2u(vi & 1u, vi >> 1u)) * JELLY_TILE) / vec2f(dims);
  return vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 0.0, 1.0);
}
// Non-repeating organism-anchored colloidal debris (2x2 hash-cell scatter with gentle organism-relative drift)
fn jellySpeckLayer(mp: vec2f, freq: f32, time: f32, salt: u32, occ: f32, sizePx: f32, ppu: f32) -> f32 {
  let p = mp * freq;
  let base = vec2i(floor(p - 0.5));
  var acc = 0.0;
  for (var dy = 0; dy <= 1; dy++) {
    for (var dx = 0; dx <= 1; dx++) {
      let cell = base + vec2i(dx, dy);
      let h = pcgHash((bitcast<u32>(cell.x) * 374761393u) ^ (bitcast<u32>(cell.y) * 668265263u) ^ salt);
      let h1 = f32(h & 0xffffu) * (1.0 / 65536.0);
      if (h1 > occ) { continue; }
      let h2 = f32(h >> 16u) * (1.0 / 65536.0);
      let h3 = renderHash(h ^ 0x9e3779b9u);
      let h4 = renderHash(h ^ 0x517cc1b7u);
      // Gentle organism-relative Brownian / mucilage drift inside its local pocket
      let driftSpd = 0.28 + 0.48 * h3;
      let ph = h4 * TAU;
      let jitter = vec2f(0.18 + 0.64 * h2, 0.18 + 0.64 * h3)
        + vec2f(sin(time * driftSpd + ph), cos(time * driftSpd * 0.83 + ph * 1.37)) * 0.11;
      let dPx = length(p - (vec2f(cell) + jitter)) * (ppu / freq);
      let rPx = sizePx * (0.55 + 0.90 * h4);
      let bright = 0.22 + 0.78 * h4 * h4;
      acc += exp(-(dPx * dPx) / max(rPx * rPx, 0.35)) * bright;
    }
  }
  return min(acc, 1.35);
}
// The hull, over the view: how far the pixel lies inside the level line, in pixels, from the field and its gradient
// (read between the field's texels). From afar a faint cloud with a soft edge, brightest toward it (the limb) and
// lighter toward the light; close up an organic undulating membrane with marbled milkiness & organism-locked debris.
@fragment fn fsJellyRim(@builtin(position) pos: vec4f) -> PointOut {
  let uv = pos.xy / view.res;
  let f = textureSampleLevel(jellyField, jellySamp, uv, 0.0);
  let fx = textureSampleLevel(jellyFx, jellySamp, uv, 0.0);
  // (a burst's fluid, the gel poured out: a milky haze, brightest where it thins out into the water, so it reads as a
  // cloud spreading with an edge, from afar too)
  let fluid = 1.0 - exp(-max(fx.x, 0.0) * 1.5);
  let hull = f.x >= JELLY_LEVEL * 0.22;
  if (!hull && fluid < 0.003) { discard; }
  let shown = smoothstep(${f(JELLY_FROM)}, JELLY_FULL, view.ppu);
  // Organism-anchored Lagrangian material coordinates: texture, rim undulation & debris ride with the moving colony!
  let wp = view.cam + (pos.xy - 0.5 * view.res) / view.ppu;
  let mat = textureSampleLevel(jellyMat, jellySamp, uv, 0.0);
  let disp = select(vec2f(0.0), mat.xy / mat.z, mat.z > 1e-4);
  let mp = wp - disp;
  // Rotated non-commensurate second octave breaks any tile periodicity in milkiness, fibrils, and rim undulation
  let rotM = mat2x2f(0.80, -0.60, 0.60, 0.80);
  let drift = vec2f(sin(view.anim * 0.14), cos(view.anim * 0.11)) * 0.012;
  let n0 = textureSampleLevel(jellyNoiseTex, jellyNoiseSamp, mp * 0.85 + drift, 0.0);
  let warp = (n0.gb - 0.5) * 0.095;
  let n1 = textureSampleLevel(jellyNoiseTex, jellyNoiseSamp, (rotM * mp) * 2.13 + warp - drift * 0.6, 0.0);
  let fluidMottle = 0.62 + 0.72 * n0.r * (0.65 + 0.35 * n1.a);
  var light = mix(JELLY_TINT, JELLY_MILK, 0.55) * (view.pointGain * shown * fluidMottle * (FLUID_FILL * 1.35 * fluid + FLUID_EDGE * fluid * (1.0 - fluid) * 4.0));
  var hairOut = vec3f(0.0);
  if (hull) {
    let gradLen = length(f.yz);
    let slope = max(gradLen, 1e-3);
    // JELLY_NECK only pinches open thin low-field saddle necks between separate bodies (f.x near JELLY_LEVEL);
    // fade it out smoothly before bond-triangle plateaus (f.x >= 0.92) so flat triangle interiors never jump!
    let neck = JELLY_NECK.y * sqr(clamp(1.0 - gradLen * view.linkR / JELLY_NECK.x, 0.0, 1.0)) * smoothstep(0.92, 0.50, f.x);
    let level = JELLY_LEVEL + neck;
    let s = (f.x - level) / slope * view.ppu;
    let toRim = smoothstep(JELLY_RIM.x, JELLY_RIM.y, view.ppu);
    // Organic contour irregularity & smooth surface normal (attenuated where gradLen -> 0 to avoid interior ridge creases)
    let rimWob = ((n0.r - 0.5) * 0.022 + (n1.r - 0.5) * 0.011 + (n1.a - 0.5) * 0.005) * (0.45 + 0.55 * toRim);
    let sOrg = s + rimWob * view.ppu;
    let outRaw = (-f.yz / max(gradLen, 0.45)) + ((n0.gb - 0.5) * 0.48 + (n1.gb - 0.5) * 0.30) * (0.35 + 0.65 * toRim);
    let outLen = length(outRaw);
    let outOrg = select(vec2f(0.0), outRaw / outLen, outLen > 1e-4);
    let lit = mix(0.62, 0.34 + 0.66 * sqr(0.5 + 0.5 * dot(outOrg, TO_LIGHT)), smoothstep(0.05, 0.45, gradLen));

    // Translucent milky mucopolysaccharide scattering inside the envelope:
    // Use the C1-smooth field (f.x - JELLY_LEVEL) directly — never perturbed by JELLY_NECK or 1/slope —
    // so bond-triangle plateaus inside colonies stay completely smooth with zero polygonal patches!
    let softEdge = max(2.2, 0.016 * view.ppu);
    let inside = 1.0 / (1.0 + exp(-clamp(2.2 * sOrg / softEdge, -30.0, 30.0)));
    let depth = max(f.x - JELLY_LEVEL + rimWob * min(gradLen, 2.5), 0.0);
    let mottle = clamp(0.28 + 0.92 * n0.r + 0.42 * (n1.r - 0.5) + 0.28 * (n1.a - 0.5), 0.16, 1.52);
    let swirl = clamp(0.38 + 0.74 * n1.r + 0.34 * n0.a, 0.18, 1.44);
    let rimShelf = exp(-depth / 0.42);
    // Uneven milky colloidal body (denser near the outer gelatinous cortex, softly marbled & cloudy throughout)
    let milkBody = inside * (0.021 + 0.032 * rimShelf) * mottle * swirl;

    var cloudTint = 0.0;
    var cloudMilk = 0.0;
    if (toRim < 1.0) {
      let limb = inside * exp(-depth / 0.35) * (0.72 + 0.52 * n0.r);
      cloudMilk = milkBody * 0.85;
      cloudTint = 0.030 * limb * (0.55 + 0.45 * lit);
    }

    var rimTint = 0.0;
    var rimMilk = 0.0;
    var hairline = 0.0;
    if (toRim > 0.0) {
      let hairBase = clamp(view.ppu * 0.0020, 0.85, 2.8);
      // Variable-thickness organic outer membrane with micro-beaded intensity variation along the contour
      let hairVar = hairBase * (0.68 + 0.68 * n1.a);
      let along = clamp(0.46 + 0.74 * n1.r + 0.30 * (n0.a - 0.5), 0.22, 1.42);
      let line = exp(-(sOrg * sOrg) / (hairVar * hairVar)) * along;
      // Hydrated loose mucilage outer halo + faint concentric inner lamellar wall (confined near outer hull)
      let fringe = exp(-(sOrg * sOrg) / (hairBase * hairBase * 9.0)) * (0.45 + 0.55 * n0.a) * (0.55 + 0.45 * lit);
      let lamOff = clamp(view.ppu * 0.014, 3.5, 16.0) * (0.76 + 0.48 * n0.r);
      let sLam = sOrg - lamOff;
      let lamina = inside * smoothstep(0.45, 0.12, depth) * exp(-(sLam * sLam) / (hairBase * hairBase * 5.2)) * (0.35 + 0.65 * n1.a) * (0.55 + 0.45 * lit);
      // Delicate contour-hugging mucilage fibrils driven by smooth depth (never 1/slope!)
      let fibril = pow(0.5 + 0.5 * sin(depth * 22.0 + (n0.r - 0.5) * 9.5 + (n1.r - 0.5) * 4.5), 2.4)
        * inside * exp(-depth / 0.32) * (0.35 + 0.65 * n1.a);
      // Non-repeating suspended darkfield colloidal micro-debris: strictly inside the membrane, moving relative to organism
      var speckFine = 0.0;
      var speckSoft = 0.0;
      let speckMask = smoothstep(3.5, 13.0, sOrg) * smoothstep(210.0, 480.0, view.ppu);
      if (speckMask > 0.005) {
        let mpW = mp + warp * 0.28;
        speckFine = jellySpeckLayer(mpW, 26.0, view.anim, 0x9e3779b9u, 0.30, 1.05, view.ppu) * speckMask;
        speckSoft = jellySpeckLayer(rotM * mpW, 12.5, view.anim * 0.65, 0x517cc1b7u, 0.16, 2.5, view.ppu) * speckMask;
      }

      hairline = (0.19 * line + 0.042 * lamina) * lit;
      rimTint = hairline + 0.034 * fringe + 0.068 * speckFine;
      rimMilk = milkBody + 0.030 * fibril + 0.036 * speckSoft + 0.020 * inside * exp(-depth / 0.26) * (0.50 + 0.50 * n1.r);
    }

    // (a burst's flash, as its tear reaches each cell: the rim and the jelly's glow brighter, TEAR_FLASH_GAIN at most)
    let flash = clamp(fx.y / max(f.x, 1e-3), 0.0, 1.0);
    let boost = 1.0 + TEAR_FLASH_GAIN * flash;
    let fade = clamp(f.w / f.x, 0.0, 1.0) * shown;
    let tintGain = JELLY_TINT * (view.pointGain * fade);
    let milkGain = JELLY_MILK * (view.pointGain * fade);
    light += tintGain * (mix(cloudTint, rimTint, toRim) * boost + TEAR_FLASH_FILL * flash * inside)
           + milkGain * (mix(cloudMilk, rimMilk, toRim) * boost);
    hairOut = tintGain * (hairline * toRim * boost);
  }
  return PointOut(vec4f(light, 0.0), vec4f(hairOut, 0.0));
}

// Reef stone and bedrock. Each grain is a cobble, an irregular dome; where cobbles overlap the higher
// lies over its neighbors, so a seam runs exactly where grains meet and a rock is the union of its
// cobbles. The cobble on top writes its color and its own (analytic) slope; the composite (boulder)
// lights it.
const STONE_R = 0.2; // a grain's radius in world units (uv 1); cobbles span ~0.12-0.17
const STONE_QUAD = 1.35; // the farthest a grain's quad reaches in uv (grainReach sizes each to its own shape)
fn grainSeed(id: u32) -> vec2f { return vec2f(f32(pcgHash(id) & 0xffffu), f32(pcgHash(id) >> 16u)) / 65536.0; }
// Sediment seen under a microscope: each grain is one of a few kinds (its own outline, detail and material,
// mineralSurf and boulder), colored as that kind is. Bedrock is mostly mineral grains; reef stone, laid down by
// calcifiers, mostly the skeletons of small organisms, and keeps a little of its builder's tint (tint). A framboid is
// brassy pyrite. (vsStone; and the crumbs of a grain worn away, spriteOf)
fn grainKind(id: u32, reef: bool, framboid: bool) -> u32 {
  if (framboid) { return 0u; }
  let h = renderHash(id ^ 0x9e3779b9u);
  return select(${mixWGSL(BEDROCK_MIX)}, ${mixWGSL(REEF_MIX)}, reef);
}
fn grainColor(id: u32, reef: bool, framboid: bool, tint: vec3f) -> vec3f {
  var base = tint;
  if (!framboid) {
    let h2 = renderHash(id ^ 0x85ebca6bu);
    var mc = vec3f(0.0);
    switch grainKind(id, reef, framboid) {
${STONE_COL_WGSL}
      default: {}
    }
    base = mix(mc, base, select(0.0, 0.3, reef));
  }
  var col = base * view.matterGain * 1.1;
  if (!framboid) { col = max(mix(vec3f(dot(col, vec3f(0.3, 0.5, 0.2))), col, 1.5), vec3f(0.0)); }
  let sx = grainSeed(id).x;
  return col * select(0.75 + 0.5 * sx, 0.85 + 0.3 * sx, !framboid);
}
// a grain's radius in world units (vsStone draws it at least 1.5 pixels)
fn grainRadius(id: u32, framboid: bool) -> f32 { return STONE_R * select(0.8 + 0.4 * renderHash(id + 77u), 0.5, framboid); }

// A grain of stone worn away, or a spent framboid, crumbling into the grain of silt it leaves (docs/animation.md):
// drawn on that silt, which keeps the grain's color, its id (so its kind, size and turn) and whether it was reef
// (CRUMB_REEF, set in matterMain), and is the grain's age since. It cracks into a handful of shards (cells about points
// spread over its outline) that slump apart, tip and turn, then crumble from their rims into dust that settles and
// fades, the middle shard shrinking into the chip of silt left.
const CRUMB_REEF = 16u;
const CRUMB_N = 6u;
// Sim seconds it has been crumbling; below 0 while the view's stone cache (Engine._stoneStale) still shows it whole,
// and once the cache has let it go, from when the first cache drawn after it was worn away was lit: the grain and its
// shards are never both drawn, nor neither.
fn crumbleAt(p: Particle) -> f32 {
  let a = p.age;
  // (long since: silt keeps its cause; the cache is lit again far more often than this at any speed it can be seen)
  if (view.crumble[0].x < 0.0 || a > CRUMBLE_T + 8.0) { return a; }
  if (a < view.crumble[0].x) { return -1.0; }
  var t = view.crumble[0].y;
  var drawn = view.crumble[0].x;
  for (var k = 1u; k < 8u; k++) {
    let c = view.crumble[k >> 1u];
    let r = select(c.xy, c.zw, (k & 1u) == 1u);
    if (r.x >= a) { return t; }
    t = r.y;
    drawn = r.x;
  }
  // older than the lightings kept: from about one lighting after
  return max(t, a - (drawn - view.crumble[0].x) / 7.0);
}
// the grain's radius in pixels, as vsStone drew it
fn crumbleR(p: Particle) -> f32 { return max(grainRadius(p.id, (p.info & 15u) == 13u) * view.ppu, 1.5); }
// where shard j's cell lies in the grain's unit disc: one near the middle, the rest about it
fn crumbSite(j: u32, id: u32) -> vec2f {
  let h = renderHash(id * 7u + j * 131u + 5u);
  let h2 = renderHash(id * 7u + j * 131u + 9u);
  if (j == 0u) { return (vec2f(h, h2) - 0.5) * 0.25; }
  let a = (f32(j - 1u) + 0.2 + 0.6 * h) / f32(CRUMB_N - 1u) * TAU + renderHash(id + 3u) * TAU;
  return vec2f(cos(a), sin(a)) * (0.52 + 0.22 * h2);
}
fn crumbleColor(i: PO, p: Particle, far: f32) -> vec4f {
  let lod = detailLOD(min(i.geom.x, view.pointSize));
  let framboid = (p.info & 15u) == 13u;
  let u = clamp(crumbleAt(p) / CRUMBLE_T, 0.0, 1.0);
  let rg = crumbleR(p);
  let H = grainSeed(p.id);
  let E = grainReach(grainKind(p.id, (p.info & CRUMB_REEF) != 0u, framboid), H, framboid) * 0.8;
  let rm = 0.5 * (E.x + E.y);
  // in the grain's own frame, in its radii
  let ax = vec2f(cos(H.x * TAU), sin(H.x * TAU));
  let q = i.uv * (i.geom.x / rg);
  let w = vec2f(dot(q, ax), dot(q, vec2f(-ax.y, ax.x)));
  let aa = 1.0 / rg;
  let L = normalize(vec3f(dot(TO_LIGHT, ax), dot(TO_LIGHT, vec2f(-ax.y, ax.x)), 0.7));
  let silt = siltCol();
  // the cracks run through it at once and darken; the shards slump apart, eased out, tipping and turning as they go
  let crack = smoothstep(0.0, 0.1, u);
  let apart = 1.0 - pow(1.0 - smoothstep(0.05, 0.5, u), 3.0);
  // the middle shard ends the size of the silt chip (spriteOf's 0.4 of a point; its cell is about a third of the grain)
  let chip = min(1.0, 0.4 * view.pointSize / rg / (0.36 * rm));
  var S: array<vec2f, CRUMB_N>;
  for (var j = 0u; j < CRUMB_N; j++) { S[j] = crumbSite(j, p.id) * E; }
  var col = vec3f(0.0);
  var cover = 0.0;
  for (var j = 0u; j < CRUMB_N; j++) {
    let h = renderHash(p.id * 13u + j * 71u + 1u);
    let h2 = renderHash(p.id * 13u + j * 71u + 2u);
    let s = S[j];
    let mid = j == 0u;
    let out = select(s / max(length(s), 1e-4), vec2f(h, h2) - 0.5, mid);
    let off = out * rm * (0.22 + 0.3 * h) * apart * select(1.0, 0.25, mid);
    let rot = (h2 - 0.5) * 1.1 * apart;
    // each outer shard crumbles from its rim, one after another; the middle one shrinks to the chip
    let crumb = select(smoothstep(0.3 + 0.25 * h, 0.82 + 0.12 * h, u), 0.0, mid);
    let keep = select(1.0 - 0.3 * crumb, mix(1.0, chip, smoothstep(0.35, 1.0, u)), mid);
    let d = w - s - off;
    let cr = cos(rot);
    let sr = sin(rot);
    let wr = s + vec2f(cr * d.x + sr * d.y, cr * d.y - sr * d.x) / keep;
    // the grain's outline, roughened, and the crack to the nearest other shard (grain radii inside them)
    let ang = atan2z(wr.y, wr.x);
    let rough = 1.0 + 0.05 * sin(ang * 5.0 + H.y * 40.0) + 0.035 * sin(ang * 9.0 + H.x * 23.0);
    let ell = (rough - length(wr / E)) * min(E.x, E.y);
    var edge = 9.0;
    for (var k = 0u; k < CRUMB_N; k++) {
      if (k == j) { continue; }
      let dk = S[k] - s;
      edge = min(edge, (dot(dk, dk) - 2.0 * dot(wr - s, dk)) / (2.0 * max(length(dk), 1e-4)));
    }
    let px = aa / keep;
    var c = smoothstep(-px, px, edge - 0.025 * apart) * smoothstep(-px, px, ell);
    // crumbling: from the rims and the cracks inward, ragged
    let n = grainNoise(wr * 7.0 + vec2f(h, h2) * 17.0);
    let inner = clamp(min(edge, ell) / (0.3 * rm), 0.0, 1.0);
    c *= 1.0 - smoothstep(-0.1, 0.1, crumb * 1.3 - (0.5 * n + 0.5 * inner));
    if (c <= 0.0) { continue; }
    // lit as a tipped facet, darker toward its broken rims (at once a dark line where it cracks)
    let tip = (vec2f(h2, h) - 0.5) * (0.25 + 0.9 * apart);
    let lit = 0.6 + 0.7 * max(dot(normalize(vec3f(tip, 1.0)), L), 0.0);
    let rim = mix(mix(1.0, 0.45, crack), 1.0, smoothstep(0.0, 0.04 + 2.0 * px, edge)) * mix(0.7, 1.0, smoothstep(0.0, 0.03 + 2.0 * px, ell));
    let face = (0.9 + 0.2 * h) * (0.88 + 0.24 * grainNoise(wr * 9.0 + H * 31.0)) * rim * lit;
    let sc = mix(i.col, silt, max(crumb, select(0.0, smoothstep(0.3, 1.0, u), mid)) * 0.7);
    col = col * (1.0 - c) + sc * face * c;
    cover = cover + c * (1.0 - cover);
  }
  // the dust: specks shed from the outer shards as they crumble, drifting out and down as they settle and fade
  for (var m = 0u; m < 14u; m++) {
    let h = renderHash(p.id * 17u + m * 37u + 3u);
    let h2 = renderHash(p.id * 17u + m * 37u + 4u);
    let h3 = renderHash(p.id * 17u + m * 37u + 5u);
    let life = (u - 0.32 - 0.45 * h) / 0.3;
    if (life <= 0.0 || life >= 1.0) { continue; }
    let s = S[1u + m % (CRUMB_N - 1u)];
    let shed = s * (1.0 + 0.45 * apart) + (vec2f(h2, h3) - 0.5) * 0.5 * rm;
    let at = shed + (s / max(length(s), 1e-4) * 0.25 + (vec2f(h3, h) - 0.5) * 0.35) * rm * sqrt(life);
    let r = max(0.035 * rm, 0.9 * aa);
    let dd = w - at;
    let g = exp(-dot(dd, dd) / (r * r)) * sin(3.14159265 * life) * 0.8;
    col = col * (1.0 - g) + silt * 1.2 * g;
    cover = cover + g * (1.0 - cover);
  }
  return vec4f(mix(i.col * far, col * 1.15, lod), mix(far * SPRITE_COVER, cover, lod));
}
struct SO {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) col: vec3f,
  @location(2) @interpolate(flat) seed: vec2f,
  @location(3) @interpolate(flat) flags: u32, // 1: reef (built by calcifiers), 2: the selected grain, 4: a framboid; bits 3-5 the kind of grain
  @location(4) @interpolate(flat) px: f32, // quad radius in pixels
  @location(5) @interpolate(flat) fuel: f32, // a framboid's fuel left, 0..1
};
// how high a cobble lies (0..1): the higher over its neighbors, its depth and the base of its height (mineralSurf)
fn cobbleZ(seed: vec2f) -> f32 { return (0.45 + 0.55 * seed.x) * (0.62 + 0.18 * seed.y) * 0.95; }
@vertex fn vsStone(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> SO {
  var o: SO;
  o.pos = vec4f(2.0, 2.0, 0.0, 1.0);
  let p = parts[stoneList[ii]];
  if (p.kind != STONE && p.kind != FRAMBOID) { return o; }
  // (a skeleton just left as stone is drawn as its cell calcifying till CALCIFY_T: ghostOf)
  if (p.kind == STONE && (p.info & 15u) == CALCIFIED && p.age < CALCIFY_T) { return o; }
  let d = wrapd(p.pos - view.cam) * view.ppu;
  let framboid = p.kind == FRAMBOID;
  // a framboid is smaller than a cobble: a few microns of crystals
  let r = max(grainRadius(p.id, framboid) * view.ppu, 1.5);
  if (any(abs(d) > view.res * 0.5 + vec2f(r * STONE_QUAD))) { return o; }
  o.seed = grainSeed(p.id);
  // the cobble's peak height orders it: the higher lies over its neighbors, and depth is per cobble,
  // not per pixel, so the GPU can reject hidden cobbles before shading them; a grain of another band is left before
  // its look is worked out (each of _drawStone's five draws meets every grain: it cost an M1 2-5 ms of vertex work
  // each time the cache was lit)
  let z = select(select(cobbleZ(o.seed), 0.97, framboid), 0.99, p.id == view.selId); // a selected grain sits on top
  if (z < stoneBand.x || z >= stoneBand.y) { return o; }
  let reef = (p.info & 15u) != 0u && !framboid;
  let ty = grainKind(p.id, reef, framboid);
  var col = grainColor(p.id, reef, framboid, unpack4x8unorm(p.col).rgb);
  if (!focusMatter(p)) { col = vec3f(dot(col, vec3f(0.3, 0.5, 0.2))) * view.mute; }
  o.flags = select(0u, 1u, reef) | select(0u, 2u, p.id == view.selId) | select(0u, 4u, framboid) | (ty << 3u);
  o.fuel = select(0.0, clamp(p.energy / ${f(DEFAULT_K.framboidLife)}, 0.0, 1.0), framboid);
  // the quad: about the grain as it lies, turned with it (mineralSurf, framboidSurf), a little past its edge
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  let ax = vec2f(cos(o.seed.x * TAU), sin(o.seed.x * TAU));
  let e = (grainReach(ty, o.seed, framboid) + 2.5 / r) * corner;
  o.uv = ax * e.x + vec2f(-ax.y, ax.x) * e.y;
  o.pos = toClip(d + o.uv * r);
  o.pos.z = z;
  o.col = col;
  o.px = r;
  return o;
}
struct StoneOut { @location(0) col: vec4f, @location(1) surf: vec4f };
// Stone is drawn twice (engine pStone, pStoneEdge): first each grain where it covers a pixel whole, writing depth,
// then its antialiased edge, a pixel and a half just outside its outline, blended over whatever grain or water lies
// beneath. A partly covered pixel written alone, over nothing, would leave a dark seam round every grain.
override STONE_EDGE: bool = false;
// whether this pass leaves the pixel at signed distance sd from the outline (aa: the edge's width)
fn stoneClip(sd: f32, aa: f32) -> bool { return select(sd > 0.0, sd <= 0.0 || sd >= aa, STONE_EDGE); }
// A line on a grain (a ridge, a crack, a suture) d from its middle, nat wide in uv, drawn at least k pixels (pxw: a
// pixel in uv) wide: at full strength while that is up to four times its width, as the eye takes a fine line in a
// micrograph, then the fainter the wider, so on a grain a few pixels across it averages into the grain's tone
// rather than growing to cover it (and flickering as the view moves).
fn grainLine(d: f32, nat: f32, k: f32, pxw: f32) -> f32 { let w = max(nat, k * pxw); return (1.0 - smoothstep(0.0, w, d)) * min(4.0 * nat / w, 1.0); }
// how near its outline a point at sd lies, across a rim nat wide, for the light an edge scatters (boulder, by its
// cube): widened to a pixel at least and dimmed for it, so a rim finer than a pixel adds what it would, spread over
// the pixel, instead of lighting it whole or not at all
fn grainRim(sd: f32, nat: f32, pxw: f32) -> f32 { let w = max(nat, pxw); return (1.0 - smoothstep(0.0, w, -sd)) * pow(nat / w, 1.0 / 3.0); }
// A grain's k-th random draw, 0..1, hashed as integers (the seed is grainSeed's two 16-bit halves, every k whole): a
// sin-hash rounded differently in each pipeline Metal's fast math compiled, so the fill and edge passes (STONE_EDGE)
// drew different shapes for one grain (a foraminifer's edge another spiral than its fill).
fn grainHash(seed: vec2f, k: f32) -> f32 {
  let s = vec2u(seed * 65536.0 + 0.5);
  return renderHash((s.x | (s.y << 16u)) ^ pcgHash(u32(k + 0.5) * 0x9e3779b9u));
}

// A pyrite framboid: a cluster of tiny crystals packed on a rough sphere, seen from above. The
// cluster is a little squashed and lumpy; the crystals are laid on it (the lattice taken in arc
// length), so they crowd toward its limb; each sits a little off the lattice, has its own size and
// is partly faceted (a cube or octahedron seen at its own angle), the odd one is missing, those on the
// rim break the outline, and the gaps between them are dark. Its fuel rides in the surface's flags.
fn framboidSurf(i: SO) -> StoneOut {
  let rot = i.seed.x * TAU;
  let ax = vec2f(cos(rot), sin(rot));
  let squash = 1.0 + 0.22 * grainHash(i.seed, 1.0);
  let u0 = i.uv / 0.85;
  let u = vec2f(dot(u0, ax) * squash, dot(u0, vec2f(-ax.y, ax.x)));
  let ang = atan2z(u.y, u.x);
  let lumps = 1.0 + 0.04 * sin(ang * 3.0 + i.seed.y * 20.0) + 0.04 * sin(ang * 5.0 + i.seed.x * 31.0) + 0.025 * sin(ang * 7.0 + i.seed.y * 9.0);
  let env = length(u) * lumps;
  if (env >= 1.12) { discard; }
  let e = min(env, 0.999);
  let dome = sqrt(1.0 - e * e);
  let g = u * (asin(e) / max(length(u), 1e-3)) * 4.2 + i.seed * 9.0;
  let cell = vec2f(1.0, 1.7320508);
  let a = g - cell * floor(g / cell) - cell * 0.5;
  let b = (g - cell * 0.5) - cell * floor((g - cell * 0.5) / cell) - cell * 0.5;
  let nb = select(b, a, dot(a, a) < dot(b, b));
  let id = g - nb;
  let h = fract(sin(vec3f(dot(id, vec2f(127.1, 311.7)), dot(id, vec2f(269.5, 183.3)), dot(id, vec2f(419.2, 371.9)))) * 43758.5453);
  let off = nb - (h.xy - 0.5) * 0.2;
  let cr = vec2f(cos(h.z * TAU), sin(h.z * TAU));
  let lo = vec2f(dot(off, cr), dot(off, vec2f(-cr.y, cr.x)));
  // round to faceted: a cube's square, or an octahedron's diamond, blended with a sphere
  let facet = select(abs(lo.x) + abs(lo.y), max(abs(lo.x), abs(lo.y)) * 1.15, h.x > 0.5);
  let rr = mix(length(off), facet, 0.45 + 0.4 * h.y) / (0.45 + 0.27 * h.y) + select(0.0, 2.0, h.x > 0.94);
  // A crystal's size here in pixels (the lattice crowds toward the limb, by the dome's slope): crystals under several
  // pixels across are drawn as their average, a rounded cluster, and the gaps between them never sharper than a couple
  // of pixels; finer, each crystal's edge and gap fell between pixels differently at every step of a pan or zoom, and
  // the pattern swam.
  let cpx = 0.85 * i.px * max(dome, 0.05) / 4.2;
  let seen = smoothstep(4.0, 9.0, cpx);
  let sph = sqrt(max(1.0 - rr * rr, 0.0)) * seen;
  if (env - 0.09 * sph >= 1.0) { discard; }
  var o: StoneOut;
  let sl = -1.1 * u / max(dome, 0.2) - 1.6 * off / max(sph, 0.3) * (0.4 + 0.6 * dome) * seen;
  let slope = (sl.x / squash) * ax + sl.y * vec2f(-ax.y, ax.x);
  let gw = max(0.15, 3.0 / max(cpx, 1e-3));
  let gap = mix(0.2, smoothstep(0.925 - 0.5 * gw, 0.925 + 0.5 * gw, rr), seen);
  // tarnish and grime, as on the grains (mineralSurf): a dull film in patches, much on some and little on others,
  // and a fleck of detritus caught between the crystals
  let det = smoothstep(18.0, 70.0, i.px);
  let dirt = grainHash(i.seed, 101.0);
  let blot = mix(0.45, smoothstep(0.3, 0.8, grainNoise(u * 3.5 + i.seed * 11.0)), seen);
  var grime = mix(vec3f(1.0), vec3f(0.62, 0.56, 0.42), clamp(dirt * dirt * 1.6 * blot, 0.0, 1.0) * 0.7);
  grime *= 1.0 - 0.5 * grainDots(u * 6.0 + i.seed * 5.0, 0.25, 0.05 + 0.12 * dirt) * det;
  o.col = vec4f(i.col * (1.0 - 0.6 * gap) * mix(1.0, 0.75 + 0.5 * h.y, seen) * grime, 1.0 - smoothstep(0.92, 1.0, env - 0.09 * sph));
  o.surf = vec4f(slope, gap, f32(i.flags) + i.fuel * 0.45);
  return o;
}

// The kinds of sediment grain (vsStone picks one per grain; boulder lights each as its material):
// 0 quartz, glassy, angular, with curved fracture ripples, a hairline crack and specks of inclusions;
// 1 feldspar, blocky, stepped along its cleavage and faintly banded; 2 a mafic prism, long, dark and
// glossy, striated along its length; 3 worn sand, a rounded frosted pebble; 4 a foraminifer's test,
// chambers coiled in a growing spiral, sutured and pored; 5 a diatom, a glass disc with a raised rim
// and rows of pores (or a slim boat with cross ribs and a central slit); 6 a shell fragment, a broken
// shard with growth lines and ribs; 7 a sponge spicule, a slim glass needle with its axial canal.
// Fine detail fades in as the grain grows on screen. Height and slope in uv units (uv is world over
// the quad's radius).
struct Poly { sd: f32, sd2: f32, nrm: vec2f, nrm2: vec2f, face: f32 };
// A crystal's or shard's outline (kinds 0, 1, 2, 6): how many facets, their reach (r0), how unevenly they are turned
// (jit) and set out (spread), and how long it is drawn out along its axis.
struct PolyForm { n: u32, r0: f32, jit: f32, spread: f32, stretch: f32 };
fn polyForm(ty: u32, H: vec2f) -> PolyForm {
  var F = PolyForm(6u + u32(grainHash(H, 3.0) * 4.99), 0.48 + 0.2 * H.y, 0.8, 0.55, 1.0 + 0.5 * grainHash(H, 1.0));
  if (ty == 1u) { F = PolyForm(select(4u, 5u, grainHash(H, 3.0) > 0.6), 0.42 + 0.14 * H.y, 0.2, 0.35, 1.2 + 0.5 * grainHash(H, 1.0)); }
  if (ty == 2u) { F = PolyForm(6u, 0.3 + 0.08 * H.y, 0.25, 0.2, 1.8 + 0.6 * grainHash(H, 1.0)); }
  if (ty == 6u) { F = PolyForm(6u + u32(grainHash(H, 3.0) * 2.99), F.r0, 0.7, 0.5, 1.1 + 0.4 * grainHash(H, 1.0)); }
  // keep its farthest corner inside the quad (a polygon's corners lie up to ~1.5 times its faces' reach)
  F.r0 = min(F.r0, 0.86 / (F.stretch * (1.0 + 0.5 * F.spread)));
  return F;
}
// How far a grain of kind ty reaches from its middle along its own axis and across it, in uv (at most STONE_QUAD),
// so its quad covers it and little else (vsStone): the pixels outside it cost both stone passes their shading.
fn grainReach(ty: u32, H: vec2f, framboid: bool) -> vec2f {
  var e = vec2f(0.96); // a framboid
  if (!framboid) {
    switch ty {
      case 0u, 1u, 2u, 6u: {
        // a corner lies where two facets' lines meet, farther the wider the angle between them
        let F = polyForm(ty, H);
        let c = F.r0 * (1.0 + 0.5 * F.spread) / cos(min(0.5 * (1.0 + F.jit) * TAU / f32(F.n), 1.2));
        e = vec2f(c * F.stretch, c);
      }
      case 3u: { e = vec2f(1.0 + 0.45 * grainHash(H, 1.0), 1.0) * (0.55 + 0.15 * H.y) * 1.15; }
      case 4u: { e = vec2f(0.84, 0.73); }
      case 5u: { e = select(vec2f(0.75, 0.23), vec2f(0.67), grainHash(H, 9.0) < 0.6); }
      default: { e = vec2f(0.88, 0.31); }
    }
  }
  return min(e, vec2f(STONE_QUAD));
}
// An irregular convex polygon of n facets at uneven angles (jit) and distances (spread), sometimes
// with a wedge chipped out of its edge.
fn grainPoly(w: vec2f, seed: vec2f, n: u32, r0: f32, jit: f32, spread: f32, chip: bool) -> Poly {
  var p: Poly;
  p.sd = -1e9; p.sd2 = -1e9; p.nrm = vec2f(1.0, 0.0); p.nrm2 = p.nrm; p.face = 0.0;
  for (var k = 0u; k < n; k++) {
    let at = (f32(k) + jit * (grainHash(seed, f32(k) + 2.0) - 0.5)) * TAU / f32(n);
    let dir = vec2f(cos(at), sin(at));
    let dk = dot(w, dir) - r0 * (1.0 - 0.5 * spread + spread * grainHash(seed, f32(k) + 11.0));
    if (dk > p.sd) { p.sd2 = p.sd; p.nrm2 = p.nrm; p.sd = dk; p.nrm = dir; p.face = f32(k); } else if (dk > p.sd2) { p.sd2 = dk; p.nrm2 = dir; }
  }
  if (chip && grainHash(seed, 19.0) > 0.5) {
    let ca = grainHash(seed, 23.0) * TAU;
    let c = vec2f(cos(ca), sin(ca)) * r0 * (0.55 + 0.2 * grainHash(seed, 29.0));
    let sp = 0.5 + 0.5 * grainHash(seed, 31.0);
    let n1 = vec2f(cos(ca + 1.5708 + sp), sin(ca + 1.5708 + sp));
    let n2 = vec2f(cos(ca - 1.5708 - sp * 0.7), sin(ca - 1.5708 - sp * 0.7));
    let d1 = dot(w - c, n1);
    let d2 = dot(w - c, n2);
    let cut = -max(d1, d2);
    if (cut > p.sd) { p.sd2 = p.sd; p.nrm2 = p.nrm; p.sd = cut; p.nrm = select(-n2, -n1, d1 > d2); p.face = 9.0; }
  }
  return p;
}
// Scattered round dots on a jittered grid: 1 inside a dot. dens is the share of cells with one.
// (each dot kept whole within its cell: one cut off by the cell's edge would show the grid as a straight side)
fn grainDots(q: vec2f, size: f32, dens: f32) -> f32 {
  let c = floor(q);
  let h = fract(sin(vec2f(dot(c, vec2f(127.1, 311.7)), dot(c, vec2f(269.5, 183.3)))) * 43758.5453);
  let d = length(fract(q) - 0.5 - (h - 0.5) * max(1.0 - 2.0 * size, 0.0));
  return select(0.0, 1.0 - smoothstep(size * 0.6, size, d), fract(h.x * 7.13 + h.y * 3.1) < dens);
}

// smooth noise over a grain, in its own uv (so it turns and travels with the grain, never sliding over it)
fn grainCell(c: vec2f) -> f32 { return fract(sin(dot(c, vec2f(127.1, 311.7))) * 43758.5453); }
${gradNoiseWGSL('grainNoise', 'grainCell')}
// A grain's outline chipped and pitted rather than cut clean: pushed inward (so it never leaves its quad) by up to
// amp (uv) of noise along it, and on some grains a chip broken out of one side; each finer octave only where it is
// wider than a pixel (finer, it would flicker)
fn grainRough(sd: f32, u: vec2f, H: vec2f, amp: f32, pxw: f32) -> f32 {
  let o = H * 37.0;
  var n = 0.65 * grainNoise(u * 9.0 + o) * (1.0 - smoothstep(0.03, 0.07, pxw));
  let fine = 1.0 - smoothstep(0.008, 0.02, pxw);
  if (fine > 0.0) { n += 0.35 * grainNoise(u * 31.0 + o.yx) * fine; }
  var r = sd + amp * n;
  if (grainHash(H, 103.0) > 0.55) {
    let ca = grainHash(H, 104.0) * TAU;
    r = max(r, 0.08 + 0.08 * grainHash(H, 105.0) - length(u - vec2f(cos(ca), sin(ca)) * 0.72));
  }
  return r;
}

fn mineralSurf(i: SO) -> StoneOut {
  let ty = (i.flags >> 3u) & 7u;
  let rot = i.seed.x * TAU;
  let ax = vec2f(cos(rot), sin(rot));
  let ay = vec2f(-ax.y, ax.x);
  let u = vec2f(dot(i.uv, ax), dot(i.uv, ay));
  let aa = 1.5 / max(i.px, 1.0);
  let pxw = 1.0 / max(i.px, 1.0); // a pixel, in uv: no line is drawn finer
  let det = smoothstep(18.0, 70.0, i.px);
  let det2 = smoothstep(70.0, 260.0, i.px); // the finest detail, only right up close
  let facets = smoothstep(4.0, 14.0, i.px); // each facet its own shade, once facets span a few pixels (finer, they'd flicker)
  let H = i.seed;
  var stretch = 1.0;
  var sd = 0.0;
  var ls = vec2f(0.0);
  var alb = 1.0;
  var edge = 0.0;
  var hz = 0.0; // height above its own base, in uv
  if (ty <= 2u || ty == 6u) {
    // crystals and shell shards: a table with bevelled sides, each bevel lit as its own facet, a crisp
    // ridge where two meet, and a top tilted a little its own way
    let shell = ty == 6u;
    let F = polyForm(ty, H);
    let n = F.n;
    let r0 = F.r0;
    let jit = F.jit;
    let spread = F.spread;
    stretch = F.stretch;
    let w = vec2f(u.x / stretch, u.y);
    let P = grainPoly(w, H, n, r0, jit, spread, ty != 2u);
    sd = grainRough(P.sd, u, H, select(0.03, 0.02, shell), pxw);
    if (stoneClip(sd, aa)) { discard; }
    let steep = select(1.3 + 1.6 * grainHash(H, 7.0), 2.2, shell);
    let bevel = r0 * select(select(0.28 + 0.25 * grainHash(H, 5.0), 0.12 + 0.08 * grainHash(H, 5.0), ty == 1u || ty == 2u), 0.07, shell);
    let t = smoothstep(0.0, bevel, -sd);
    let faceted = ty == 0u || ty == 2u;
    var form = vec2f(0.0); // the grain's own slope; its markings add to tilt below
    var tilt = vec2f(0.0);
    if (faceted) {
      // a faceted crystal: its surface is the lowest of a set of planes, the steep outer facets (one
      // per edge of its outline, meeting the floor there), a ring of gentler crown facets turned
      // between them, and a top face (on a prism, two long faces meeting in a ridge instead); each
      // facet reflects a little differently, with a crisp line where two meet
      var h1 = 1e9;
      var h2 = 1e9;
      var fid = 0.0;
      var form2 = vec2f(0.0); // the next facet's slope, so where two meet the light turns across a pixel or two
      for (var k = 0u; k < n; k++) {
        let at = (f32(k) + jit * (grainHash(H, f32(k) + 2.0) - 0.5)) * TAU / f32(n);
        let dir = vec2f(cos(at), sin(at));
        let sk = steep * (0.8 + 0.6 * grainHash(H, f32(k) + 81.0));
        let hk = -sk * (dot(w, dir) - r0 * (1.0 - 0.5 * spread + spread * grainHash(H, f32(k) + 11.0)));
        if (hk < h1) { h2 = h1; form2 = form; h1 = hk; form = -sk * dir; fid = f32(k); } else if (hk < h2) { h2 = hk; form2 = -sk * dir; }
      }
      let ns = select(3u + u32(grainHash(H, 90.0) * 3.99), 2u, ty == 2u);
      for (var k = 0u; k < ns; k++) {
        let at = select((f32(k) + grainHash(H, f32(k) + 91.0) - 0.5) * TAU / f32(ns) + H.y * TAU, (f32(k) + 0.25) * TAU / 2.0 + 0.1 * (grainHash(H, 92.0) - 0.5), ty == 2u);
        let dir = vec2f(cos(at), sin(at));
        let sk = select(0.35, 0.9, ty == 2u) + 0.5 * grainHash(H, f32(k) + 93.0);
        let hk = r0 * (0.45 + 0.4 * grainHash(H, f32(k) + 95.0)) + sk * (r0 * select(0.2 + 0.4 * grainHash(H, f32(k) + 96.0), 0.0, ty == 2u) - dot(w, dir));
        if (hk < h1) { h2 = h1; form2 = form; h1 = hk; form = -sk * dir; fid = f32(k) + 20.0; } else if (hk < h2) { h2 = hk; form2 = -sk * dir; }
      }
      let tv = (vec2f(grainHash(H, 13.0), grainHash(H, 17.0)) - 0.5) * 0.5;
      let htop = select(r0 * (0.75 + 0.2 * grainHash(H, 97.0)) + dot(w, tv), 1e9, ty == 2u);
      if (htop < h1) { h2 = h1; form2 = form; h1 = htop; form = tv; fid = 40.0; } else if (htop < h2) { h2 = htop; form2 = tv; }
      let fline = 1.0 - smoothstep(0.0, max(0.012, 2.0 * pxw), h2 - h1);
      form = mix(form, form2, 0.5 * fline);
      let fdark = grainLine(h2 - h1, 0.012, 2.0, pxw); // (the line itself, fading where it would be finer than a pixel)
      // milky clouds inside the glass
      let milk = smoothstep(0.5, 0.8, grainNoise(w * 3.5 + H * 13.0)) * smoothstep(0.35, 0.7, grainNoise(w * 6.0 + H * 3.0));
      // higher on the grain is brighter, so each facet shades across its width
      alb = mix(1.0, 0.95 + 0.1 * grainHash(H, fid + 41.0), facets) * (1.0 - 0.2 * fdark) * (0.72 + 0.3 * clamp(h1 / (r0 * 0.8), 0.0, 1.0)) * (1.0 - 0.22 * milk * det);
      edge = max(grainRim(sd, 0.06, pxw), 0.35 * fdark);
      hz = max(h1, 0.0);
    } else {
      // a table with bevelled sides, each bevel lit as its own facet, a crisp ridge where two meet, and
      // a top tilted a little its own way and gently domed
      let top = (vec2f(grainHash(H, 13.0), grainHash(H, 17.0)) - 0.5) * 0.9 - w / r0 * select(0.8, 1.6, shell);
      let ridge = 1.0 - smoothstep(0.0, max(0.025, 1.5 * pxw), P.sd - P.sd2);
      let rdark = grainLine(P.sd - P.sd2, 0.025, 1.5, pxw);
      alb = mix(mix(1.0, 0.95 + 0.1 * grainHash(H, P.face + 41.0), facets), 1.0, t) * (1.0 - 0.25 * rdark * (1.0 - t));
      edge = max(grainRim(sd, bevel * 1.3, pxw), 0.5 * rdark * (1.0 - t));
      form = -mix(P.nrm, P.nrm2, 0.5 * ridge) * (steep * (1.0 - t)) + top * t;
      hz = steep * bevel * 0.8 * t;
    }
    if (ty == 0u) {
      // conchoidal fracture: curved ripples spreading from a point where it broke
      let fa = grainHash(H, 47.0) * TAU;
      let fc = vec2f(cos(fa), sin(fa)) * r0 * 0.95;
      let fv = w - fc;
      let fd = length(fv);
      let conch = smoothstep(r0 * 0.9, r0 * 0.2, fd) * step(0.65, grainHash(H, 49.0));
      tilt += fv / max(fd, 1e-3) * 0.1 * sin(fd * (34.0 + 20.0 * grainHash(H, 50.0)) + 1.5 * sin(atan2z(fv.y, fv.x) * 3.0)) * conch * conch * det;
      // a hairline crack that catches the light
      let cn = vec2f(cos(grainHash(H, 51.0) * TAU), sin(grainHash(H, 51.0) * TAU));
      let cdist = dot(w, cn) - (grainHash(H, 52.0) - 0.5) * r0;
      let crack = grainLine(abs(cdist + 0.04 * sin(dot(w, vec2f(-cn.y, cn.x)) * 17.0)), 0.008, 1.0, pxw) * step(0.4, grainHash(H, 53.0)) * det * t;
      alb *= 1.0 - 0.25 * crack;
      tilt += cn * sign(cdist) * crack * 0.5;
      // a healed fracture: a trail of tiny fluid inclusions across it
      let ia = grainHash(H, 57.0) * TAU;
      let iq = mat2x2f(cos(ia), sin(ia), -sin(ia), cos(ia)) * w;
      let iy = iq.y - (grainHash(H, 58.0) - 0.5) * r0 + 0.03 * sin(iq.x * 9.0);
      alb *= 1.0 - 0.45 * grainDots(vec2f(iq.x, iy) * 70.0 + vec2f(0.0, 0.5), 0.25, 0.75) * (1.0 - smoothstep(0.004, 0.012, abs(iy))) * det2;
      // specks of other minerals and fluid trapped as it grew
      alb *= 1.0 - 0.35 * grainDots(w * 13.0 + H * 9.0, 0.1 + 0.12 * grainHash(H, 55.0), 0.12) * det - 0.25 * grainDots(w * 37.0 + H * 4.0, 0.12, 0.08) * det;
    }
    if (ty == 1u) {
      // perthite: fine wavy streaks of a second feldspar grown through it
      alb *= 1.0 + 0.1 * det2 * smoothstep(0.55, 0.9, sin(w.x * 140.0 + 5.0 * sin(w.y * 17.0 + H.x * 20.0) + 3.0 * sin(w.x * 11.0)));
      // cleavage: the top steps down in terraces across its length, each riser a thin lit line (a pixel wide at least
      // and the fainter for it: finer, it came and went as the view zoomed)
      let cf = 5.0 + 4.0 * grainHash(H, 61.0);
      let cy = w.y * cf + grainHash(H, 63.0) * 9.0;
      let ck = floor(cy);
      let cd = abs(fract(cy) - 0.5 - 0.3 * (fract(sin(ck * 12.9898) * 437.585) - 0.5)) / cf; // from its riser, in uv
      let riser = grainLine(cd, 0.05 / cf, 1.5, pxw) * step(0.35, fract(sin(ck * 78.233) * 437.585));
      tilt += vec2f(0.0, 1.8) * riser * det * t;
      alb *= 1.0 - 0.15 * riser * det * t;
      // faint bands of twinned crystal along it, and cloudy alteration
      alb *= 1.0 + 0.1 * det * (smoothstep(-0.25, 0.25, sin(w.x * (10.0 + 8.0 * grainHash(H, 65.0)) + 2.0 * sin(w.y * 3.0))) * 2.0 - 1.0);
    }
    if (ty == 2u) {
      // striations along the prism's length
      let st = sin(w.y * (150.0 + 60.0 * grainHash(H, 67.0)) + 2.5 * sin(w.x * 5.0 + H.y * 9.0)) * (0.5 + 0.5 * sin(w.y * 23.0 + H.x * 7.0));
      tilt.y += 0.08 * st * det;
      // two cleavages crossing at an angle, as fine cracks
      let c1 = abs(fract(dot(w, vec2f(0.83, 0.56)) * 18.0 + H.x * 5.0) - 0.5);
      let c2 = abs(fract(dot(w, vec2f(0.83, -0.56)) * 15.0 + H.y * 5.0) - 0.5);
      alb *= 1.0 + 0.5 * det2 * (1.0 - smoothstep(0.0, 0.04, min(c1, c2))) * step(0.5, fract(sin(dot(floor(w * 9.0), vec2f(12.9, 78.2))) * 437.5));
      alb *= 1.0 + 0.06 * st * det;
    }
    if (shell) {
      // growth lines curving about the hinge (beyond the shard), radial ribs, and broad color bands
      let ha = grainHash(H, 71.0) * TAU;
      let hc = vec2f(cos(ha), sin(ha)) * r0 * (1.5 + grainHash(H, 72.0));
      let hv = w - hc;
      let hd = length(hv);
      let hr = hv / hd;
      let hp = vec2f(-hr.y, hr.x);
      let gk = hd * (26.0 + 16.0 * grainHash(H, 73.0));
      tilt += hr * 0.5 * pow(abs(cos(gk + 1.7 * sin(gk * 0.37))), 6.0) * sign(cos(gk + 1.7 * sin(gk * 0.37))) * det;
      let rib = dot(hr, vec2f(-hc.y, hc.x) / length(hc));
      tilt += hp * 0.35 * cos(rib * (30.0 + 20.0 * grainHash(H, 74.0))) * det * step(0.4, grainHash(H, 75.0));
      alb *= 1.0 + 0.14 * sin(hd * (8.0 + 6.0 * grainHash(H, 76.0)) + H.x * 20.0) + 0.08 * det2 * sin(hd * 160.0 + 2.0 * sin(hd * 31.0));
    }
    ls = form + tilt * select(t, 1.0, faceted);
    // (a grain only a few pixels across is lit as a rounded one: its facets and bevels would each be a pixel or less,
    // a bright or dark speck that comes and goes as the view moves)
    ls = mix(-1.4 * w / r0, ls, mix(0.25, 1.0, facets));
  } else if (ty == 3u) {
    // worn sand: a rounded pebble, its outline gently wobbling, its surface frosted by pits
    stretch = 1.0 + 0.45 * grainHash(H, 1.0);
    let w = vec2f(u.x / stretch, u.y);
    let rho = length(w);
    let c = w / max(rho, 1e-4);
    let wob = 1.0 + 0.06 * (c.x * c.x - c.y * c.y) * sin(H.x * 30.0) + 0.05 * dot(c, vec2f(cos(H.y * 40.0), sin(H.y * 40.0))) * (4.0 * c.x * c.x * c.x - 3.0 * c.x) + 0.04 * c.y * (3.0 * c.x * c.x - c.y * c.y);
    let r0 = (0.55 + 0.15 * H.y) * wob;
    sd = grainRough(rho - r0, u, H, 0.012, pxw);
    if (stoneClip(sd, aa)) { discard; }
    let q = min(rho / r0, 0.995);
    let hgt = sqrt(1.0 - q * q);
    ls = -2.2 * w / (r0 * max(hgt, 0.22));
    hz = 0.7 * r0 * hgt;
    alb = 1.0 - 0.18 * grainDots(w * 26.0 + H * 5.0, 0.3, 0.6) * det - 0.15 * grainDots(w * 75.0 + H * 2.0, 0.35, 0.5) * det2 + 0.12 * (grainDots(w * 9.0 + H * 3.0, 0.45, 0.5) - 0.3) * det;
    edge = grainRim(sd, 0.15 * r0, pxw);
  } else if (ty == 4u) {
    // a foraminifer: chambers, each larger than the last, coiled in a log spiral; the newest lies
    // over the older; sutures sink where two meet, and the chalk is finely pored
    let N = 7u + u32(grainHash(H, 3.0) * 4.99);
    let gr = 0.22 + 0.1 * grainHash(H, 1.0);
    let dth = (0.8 + 0.3 * grainHash(H, 5.0)) * select(-1.0, 1.0, grainHash(H, 7.0) > 0.5);
    let rN = exp(gr * f32(N - 1u));
    let sc = 0.7 / (1.55 * rN);
    let w = u + vec2f(rN * sc * 0.25, 0.0);
    var h1 = -1.0;
    var h2 = -1.0;
    var sdm = 1e9;
    var top = vec2f(0.0);
    for (var k = 0u; k < N; k++) {
      let rk = exp(gr * f32(k)) * sc;
      let th = f32(k) * dth;
      let rad = rk * 0.6;
      let dv = w - vec2f(cos(th), sin(th)) * rk;
      let dd = length(dv);
      sdm = min(sdm, dd - rad);
      let hk = sqrt(max(rad * rad - dd * dd, 0.0)) * select(0.0, 1.0, dd < rad) + f32(k) * 1e-4;
      if (hk > h1) { h2 = h1; h1 = hk; top = -dv / max(hk, rad * 0.3); } else if (hk > h2) { h2 = hk; }
    }
    sd = grainRough(sdm, u, H, 0.01, pxw);
    if (stoneClip(sd, aa)) { discard; }
    ls = top * 1.4;
    hz = h1;
    let suture = grainLine(h1 - h2, 0.035, 2.0, pxw) * step(1e-3, h2);
    alb = (1.0 - 0.4 * suture) * (1.0 - 0.3 * grainDots(w * 50.0 + H * 7.0, 0.3, 0.7) * det);
    edge = max(grainRim(sd, 0.035, pxw), 0.5 * suture);
  } else if (ty == 5u) {
    if (grainHash(H, 9.0) < 0.6) {
      // a centric diatom: a flat glass valve with a raised rim, pores in rows radiating out
      let r0 = 0.52 + 0.15 * H.y;
      let rho = length(u);
      sd = rho - r0;
      if (stoneClip(sd, aa)) { discard; }
      let q = rho / r0;
      let dr = -0.2 * q - 4.4 * (q - 0.9) * exp(-sqr((q - 0.9) / 0.06));
      ls = u / max(rho, 1e-4) * dr * 2.5;
      hz = r0 * 0.08 * smoothstep(0.0, 0.04, -sd);
      let rows = f32(18u + u32(grainHash(H, 11.0) * 18.0));
      let ac = vec2f(fract(atan2z(u.y, u.x) / TAU * rows) - 0.5, fract(q * (8.0 + 5.0 * grainHash(H, 13.0))) - 0.5);
      let pore = (1.0 - smoothstep(0.18, 0.32, length(ac))) * smoothstep(0.15, 0.25, q) * (1.0 - smoothstep(0.82, 0.86, q));
      alb = 1.0 - 0.45 * pore * det;
      edge = grainRim(sd, 0.1, pxw);
    } else {
      // a pennate diatom: a slim boat, ribbed across, a slit (the raphe) down its middle
      let L = 0.75;
      let Wd = 0.17 + 0.06 * H.y;
      let e = u / vec2f(L, Wd);
      let rho = length(e);
      sd = (rho - 1.0) * Wd;
      if (stoneClip(sd, aa)) { discard; }
      let hgt = sqrt(max(1.0 - rho * rho, 0.04));
      ls = -0.8 * vec2f(e.x / L, e.y / Wd) / hgt;
      hz = 0.6 * Wd * hgt;
      let rib = 1.0 - smoothstep(0.12, 0.3, abs(fract(u.x * (26.0 + 10.0 * grainHash(H, 11.0))) - 0.5));
      let raphe = (1.0 - smoothstep(0.0, 0.012, abs(u.y))) * smoothstep(0.05, 0.08, abs(u.x)) * (1.0 - smoothstep(0.8, 0.9, abs(e.x)));
      alb = (1.0 - 0.3 * rib * det * smoothstep(0.25, 0.4, abs(e.y))) * (1.0 - 0.5 * raphe * det);
      edge = grainRim(sd, 0.06, pxw);
    }
  } else {
    // a sponge spicule: a slim glass needle, tapered at both ends, a little bent, its canal inside
    let L = 0.68 + 0.15 * H.y;
    let rr = 0.08 + 0.05 * grainHash(H, 3.0);
    let w = vec2f(u.x, u.y - (grainHash(H, 5.0) - 0.5) * 0.5 * u.x * u.x);
    let cx = clamp(w.x, -L, L);
    let rad = rr * (1.0 - 0.7 * pow(abs(cx) / L, 3.0));
    let dv = vec2f(w.x - cx, w.y);
    let dd = length(dv);
    sd = dd - rad;
    if (stoneClip(sd, aa)) { discard; }
    let q = min(dd / rad, 0.995);
    ls = -1.5 * dv / max(dd, 1e-4) * q / max(sqrt(1.0 - q * q), 0.2);
    hz = rad * sqrt(1.0 - q * q);
    alb = 1.0 - 0.4 * (1.0 - smoothstep(0.0, 0.2 * rad, abs(w.y))) * step(abs(w.x), L * 0.85) * det;
    edge = grainRim(sd, 0.5 * rad, pxw);
  }
  // silt and clay stuck to it: dark and pale specks
  alb *= 1.0 - 0.3 * grainDots(u * 55.0 + H * 17.0, 0.35, 0.16) * det2 + 0.25 * grainDots(u * 85.0 + H * 23.0, 0.3, 0.1) * det2;
  // what clings to a grain on the bed: a film of slime and fine mud, thickest low on it toward its outline and in
  // patches, much on some grains and hardly any on others, olive-brown, greener on reef stone (where it grows on
  // what calcifiers built) and thinner on glass skeletons; a fleck of detritus here and there, and a dusting of
  // silt, paler. Grains too few pixels across take its average, not its patches.
  let dirt = grainHash(H, 101.0);
  let low = 1.0 - smoothstep(0.0, 0.25, -sd);
  var blot = 0.45;
  if (facets > 0.0) { blot = mix(0.45, smoothstep(0.3, 0.8, 0.7 * grainNoise(u * 4.0 + H * 11.0) + 0.3 * grainNoise(u * 11.0 + H * 29.0)), facets); }
  let film = clamp(dirt * dirt * 1.8 * (0.35 * low * facets + 0.65 * blot * (0.5 + 0.5 * low)), 0.0, 1.0) * select(0.75, 0.4, ty == 5u || ty == 7u);
  var grime = mix(vec3f(1.0), select(vec3f(0.68, 0.58, 0.4), vec3f(0.6, 0.76, 0.48), (i.flags & 1u) != 0u), film);
  // (a fleck: a speck smeared by noise into no particular shape, and few)
  if (det > 0.0) {
    let fk = grainNoise(u * 21.0 + H * 3.0);
    grime *= 1.0 - 0.45 * grainDots(u * 9.0 + H * 5.0 + vec2f(0.35 * fk, 0.35 - 0.35 * fk), 0.18 + 0.12 * fk, 0.04 + 0.1 * dirt) * det;
  }
  grime += vec3f(0.22, 0.2, 0.16) * grainDots(u * 38.0 + H * 31.0, 0.3, 0.3 * dirt) * det;
  var o: StoneOut;
  let slope = (ls.x / stretch) * ax + ls.y * ay;
  // covered whole within the outline (alpha 1, and past it how high the cobble lies, for stoneShade), fading out
  // just beyond it
  o.col = vec4f(i.col * alb * grime, select(1.0 - smoothstep(0.0, aa, sd), 1.0 + cobbleZ(i.seed), sd <= 0.0));
  // .z: its height in pixels, from the floor (the cobble's base, how high it lies among its neighbors, and its own
  // form), which shades what lies under its edge (boulder); .w its flags, how near its own edge in the fraction
  o.surf = vec4f(slope, (0.35 * cobbleZ(i.seed) + hz) * i.px, f32(i.flags) + 0.45 * edge);
  return o;
}

@fragment fn fsStone(i: SO) -> StoneOut {
  var o: StoneOut;
  if ((i.flags & 4u) != 0u) { o = framboidSurf(i); } else { o = mineralSurf(i); }
  // (a framboid's limb fades within its outline: the same split, by coverage)
  if (select((o.col.a < 1.0), (o.col.a >= 1.0 || o.col.a <= 0.0), STONE_EDGE)) { discard; }
  // (a framboid and the selected grain lie on top, as their depth has it, vsStone)
  if (o.col.a >= 1.0) { o.col.a = select(select(o.col.a, 1.97, (i.flags & 4u) != 0u), 1.99, (i.flags & 2u) != 0u); }
  // (the edge's surface is blended by its coverage, keeping the flags beneath: boulder finds its own)
  if (STONE_EDGE) { o.surf.w = o.col.a; }
  return o;
}

// Calcifying cells (vsCalcify / fsCalcify): dedicated render pipeline for resolved cells turning into reef stone
// grains (CALCIFIED in cause bits; listMain's fourth list, or culled/all in loupe/close-up). Morphs the cell's exact
// organic SDF smoothly into the target grain's exact mineralSurf SDF across all five reef kinds (foraminifer, shell,
// sand, centric/pennate diatom, curved sponge spicule), shifting from darkfield cytoplasm and plasma membrane into the
// grain's boulder-lit mineral surface before crossfading seamlessly into the stone cache beneath it.
struct CalcPO {
  @builtin(position) pos: vec4f,
  @location(0) pxPos: vec2f,
  @location(1) @interpolate(flat) cellCol: vec3f,
  @location(2) @interpolate(flat) stoneCol: vec3f,
  @location(3) @interpolate(flat) geom: vec4f,   // cellPx, grainPx, cellDir.x, cellDir.y
  @location(4) @interpolate(flat) cinfo: vec4f,  // stage.x, stage.y, fed, bodyArea + bodyEdge
  @location(5) @interpolate(flat) morph: vec4f,  // species.x, species.y, cellSeed, gx
  @location(6) @interpolate(flat) gExt: vec4f,   // gy, spiculeBend, H.x, H.y
  @location(7) @interpolate(flat) gOff: vec2f,   // grain centroid offset in grain u space (for foraminifer spiral)
  @location(8) @interpolate(flat) flags: u32,    // plan (0..7) | kind (8..19) | ty (20..23)
  @location(9) @interpolate(flat) index: u32,
};
fn calcGlint(hv: f32, p: f32, gloss: f32) -> f32 {
  let q = p * mix(0.12, 1.0, gloss);
  return pow(max(hv, 0.0), q) * (q + 2.0) / (p + 2.0);
}
@vertex fn vsCalcify(@builtin(vertex_index) vi: u32, @builtin(instance_index) inst: u32) -> CalcPO {
  var o: CalcPO;
  o.pos = vec4f(2.0, 2.0, 0.0, 1.0);
  if (view.detail == 0u) { return o; }
  let ii = calcAt(inst);
  if (ii >= arrayLength(&parts)) { return o; }
  let p = parts[ii];
  if (!stoneGhost(p)) { return o; }
  let gh = ghostOf(p);
  if (gh.kind == 0u || gh.how != 3u) { return o; }
  let g = genomes[gh.kind];
  let dryN = dryShown(p);
  var cellSize = g.size * (1.0 - 0.12 * f32(gh.role));
  cellSize *= packRoom(gh.pack, cellSize);
  cellSize *= 1.0 - 0.22 * dryN;
  let cellPx = max(view.pointSize * cellSize, 0.9);
  if (cellPx <= 2.8) { return o; }
  let grainPx = max(grainRadius(p.id, false) * view.ppu, 1.5);
  let d = wrapd(p.pos - view.cam) * view.ppu;
  let halfPx = max(cellPx * 1.45, grainPx * STONE_QUAD + 4.0);
  if (any(abs(d) > view.res * 0.5 + vec2f(halfPx))) { return o; }
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  o.pxPos = corner * halfPx;
  o.pos = toClip(d + o.pxPos);

  // Exact living cell color right before calcification (matching spriteOf without cyst/wither artifacts)
  let e = clamp(gh.fed, 0.0, 1.4);
  var b = 0.35 + 0.65 * e;
  let thermo = thermoOf(g);
  let warmth = ${shownWarmth('waterTempAt(p.pos)', 'g', 'vec4u(NONE)')};
  let th = ${shownThermal('g', 'warmth')};
  var col = unpack4x8unorm(p.col).rgb;
  let iced = iceShownAny();
  if (view.level < 1.0 || iced) {
    var iceN = 0.0;
    if (iced) { iceN = smoothstep(0.35, 0.65, iceShownAt(p.pos)); }
    let l = dot(col, vec3f(0.3, 0.5, 0.2));
    col = mix(col, vec3f(0.55, 0.38, 0.22) * (0.45 + 0.6 * l), 0.85 * dryN);
    b *= 1.0 - 0.5 * dryN;
    col = mix(col, vec3f(0.8, 0.9, 1.0) * (0.85 + 0.5 * l), 0.8 * iceN);
    b *= 1.0 + 0.15 * iceN;
  }
  if (th.torpid) { col = mix(col, vec3f(0.55, 0.7, 0.95) * dot(col, vec3f(0.33)), 0.5); b *= 0.6; }
  col = mix(col, vec3f(1.0, 0.96, 0.9) * max(0.45, dot(col, vec3f(0.3, 0.5, 0.2))), 0.6 * smoothstep(0.3, 1.0, th.x));
  col = mix(col, col * vec3f(1.25, 0.92, 0.72) + vec3f(0.12, 0.04, 0.0), 0.7 * thermo);
  col *= b * view.pointGain;
  if (view.focusOn != 0u && !kindOn(gh.kind)) { col = vec3f(dot(col, vec3f(0.3, 0.5, 0.2))) * view.mute; }

  // Exact target reef stone grain color and characteristic half-extents (matching vsStone / mineralSurf)
  let H = grainSeed(p.id);
  let ty = grainKind(p.id, true, false);
  var sCol = grainColor(p.id, true, false, unpack4x8unorm(p.col).rgb);
  if (!focusMatter(p)) { sCol = vec3f(dot(sCol, vec3f(0.3, 0.5, 0.2))) * view.mute; }
  var gx = 0.6;
  var gy = 0.6;
  var bendK = 0.0;
  var gOff = vec2f(0.0);
  if (ty == 3u) {
    let r0 = 0.55 + 0.15 * H.y;
    gx = r0 * (1.0 + 0.45 * grainHash(H, 1.0));
    gy = r0;
  } else if (ty == 4u) {
    // Center the morph smoothly onto the foraminifer's largest chambers so they swell organically from the cell
    let N = 7u + u32(grainHash(H, 3.0) * 4.99);
    let gr = 0.22 + 0.1 * grainHash(H, 1.0);
    let dth = (0.8 + 0.3 * grainHash(H, 5.0)) * select(-1.0, 1.0, grainHash(H, 7.0) > 0.5);
    let rN = exp(gr * f32(N - 1u));
    let sc = 0.7 / (1.55 * rN);
    let shift = vec2f(rN * sc * 0.25, 0.0);
    var cSum = vec2f(0.0);
    var wSum = 0.0;
    for (var k = N - 3u; k < N; k++) {
      let rk = exp(gr * f32(k)) * sc;
      let th = f32(k) * dth;
      let wt = rk * rk;
      cSum += (vec2f(cos(th), sin(th)) * rk - shift) * wt;
      wSum += wt;
    }
    gOff = cSum / max(wSum, 1e-4);
    gx = 0.60; gy = 0.56;
  } else if (ty == 5u) {
    if (grainHash(H, 9.0) < 0.6) { let r0 = 0.52 + 0.15 * H.y; gx = r0; gy = r0; }
    else { gx = 0.75; gy = 0.17 + 0.06 * H.y; }
  } else if (ty == 6u) {
    let F = polyForm(6u, H);
    gx = F.r0 * F.stretch; gy = F.r0;
  } else {
    gx = 0.68 + 0.15 * H.y;
    gy = (0.08 + 0.05 * grainHash(H, 3.0)) * 1.15;
    bendK = (grainHash(H, 5.0) - 0.5) * 0.5;
  }

  let plan = choosePlan(g, gh.role);
  let species = morphOf(g);
  let seed = renderHash(p.id);
  var dir = vec2f(cos(seed * TAU), sin(seed * TAU));
  if (dot(gh.face, gh.face) > 1e-6) { dir = normalize(gh.face); }
  let stg = calcStage(gh.t);

  o.cellCol = col;
  o.stoneCol = sCol;
  o.geom = vec4f(cellPx, grainPx, dir);
  o.cinfo = vec4f(stg.x, stg.y, gh.fed, bodyArea(plan, species) + bodyEdge(plan));
  o.morph = vec4f(species, seed, gx);
  o.gExt = vec4f(gy, bendK, H);
  o.gOff = gOff;
  o.flags = (plan & 255u) | ((gh.kind & 4095u) << 8u) | ((ty & 15u) << 20u);
  o.index = ii;
  return o;
}
struct ReefGrain { sd: f32, slope: vec2f, alb: f32, edge: f32, stretch: f32, grime: vec3f };
// Exact mineralSurf geometry and surface properties for all five reef grain kinds (3 sand, 4 foraminifer,
// 5 centric/pennate diatom, 6 shell fragment, 7 sponge spicule), without discarding so fsCalcify can morph into sd.
fn reefGrainSurf(u: vec2f, ax: vec2f, ay: vec2f, H: vec2f, ty: u32, gpx: f32, fillet: f32) -> ReefGrain {
  let pxw = 1.0 / max(gpx, 1.0);
  let det = smoothstep(18.0, 70.0, gpx);
  let det2 = smoothstep(70.0, 260.0, gpx);
  let facets = smoothstep(4.0, 14.0, gpx);
  var stretch = 1.0;
  var sd = 0.0;
  var ls = vec2f(0.0);
  var alb = 1.0;
  var edge = 0.0;
  if (ty == 6u) {
    let F = polyForm(6u, H);
    stretch = F.stretch;
    let w = vec2f(u.x / stretch, u.y);
    let P = grainPoly(w, H, F.n, F.r0, F.jit, F.spread, true);
    sd = grainRough(P.sd, u, H, 0.02, pxw);
    let bevel = F.r0 * 0.07;
    let t = smoothstep(0.0, bevel, -sd);
    let top = (vec2f(grainHash(H, 13.0), grainHash(H, 17.0)) - 0.5) * 0.9 - w / F.r0 * 1.6;
    let ridge = 1.0 - smoothstep(0.0, max(0.025, 1.5 * pxw), P.sd - P.sd2);
    let rdark = grainLine(P.sd - P.sd2, 0.025, 1.5, pxw);
    alb = mix(mix(1.0, 0.95 + 0.1 * grainHash(H, P.face + 41.0), facets), 1.0, t) * (1.0 - 0.25 * rdark * (1.0 - t));
    edge = max(grainRim(sd, bevel * 1.3, pxw), 0.5 * rdark * (1.0 - t));
    let form = -mix(P.nrm, P.nrm2, 0.5 * ridge) * (2.2 * (1.0 - t)) + top * t;
    let ha = grainHash(H, 71.0) * TAU;
    let hc = vec2f(cos(ha), sin(ha)) * F.r0 * (1.5 + grainHash(H, 72.0));
    let hv = w - hc;
    let hd = max(length(hv), 1e-4);
    let hr = hv / hd;
    let hp = vec2f(-hr.y, hr.x);
    let gk = hd * (26.0 + 16.0 * grainHash(H, 73.0));
    let cg = cos(gk + 1.7 * sin(gk * 0.37));
    var tilt = hr * 0.5 * pow(abs(cg), 6.0) * sign(cg) * det;
    let rib = dot(hr, vec2f(-hc.y, hc.x) / max(length(hc), 1e-4));
    tilt += hp * 0.35 * cos(rib * (30.0 + 20.0 * grainHash(H, 74.0))) * det * step(0.4, grainHash(H, 75.0));
    alb *= 1.0 + 0.14 * sin(hd * (8.0 + 6.0 * grainHash(H, 76.0)) + H.x * 20.0) + 0.08 * det2 * sin(hd * 160.0 + 2.0 * sin(hd * 31.0));
    ls = mix(-1.4 * w / F.r0, form + tilt * t, mix(0.25, 1.0, facets));
  } else if (ty == 3u) {
    stretch = 1.0 + 0.45 * grainHash(H, 1.0);
    let w = vec2f(u.x / stretch, u.y);
    let rho = length(w);
    let c = w / max(rho, 1e-4);
    let wob = 1.0 + 0.06 * (c.x * c.x - c.y * c.y) * sin(H.x * 30.0) + 0.05 * dot(c, vec2f(cos(H.y * 40.0), sin(H.y * 40.0))) * (4.0 * c.x * c.x * c.x - 3.0 * c.x) + 0.04 * c.y * (3.0 * c.x * c.x - c.y * c.y);
    let r0 = (0.55 + 0.15 * H.y) * wob;
    sd = grainRough(rho - r0, u, H, 0.012, pxw);
    let q = min(rho / max(r0, 1e-4), 0.995);
    let hgt = sqrt(max(1.0 - q * q, 0.0));
    ls = -2.2 * w / (r0 * max(hgt, 0.22));
    alb = 1.0 - 0.18 * grainDots(w * 26.0 + H * 5.0, 0.3, 0.6) * det - 0.15 * grainDots(w * 75.0 + H * 2.0, 0.35, 0.5) * det2 + 0.12 * (grainDots(w * 9.0 + H * 3.0, 0.45, 0.5) - 0.3) * det;
    edge = grainRim(sd, 0.15 * r0, pxw);
  } else if (ty == 4u) {
    let N = 7u + u32(grainHash(H, 3.0) * 4.99);
    let gr = 0.22 + 0.1 * grainHash(H, 1.0);
    let dth = (0.8 + 0.3 * grainHash(H, 5.0)) * select(-1.0, 1.0, grainHash(H, 7.0) > 0.5);
    let rN = exp(gr * f32(N - 1u));
    let sc = 0.7 / (1.55 * rN);
    let w = u + vec2f(rN * sc * 0.25, 0.0);
    var h1 = -1.0;
    var h2 = -1.0;
    var sdm = 1e9;
    var top = vec2f(0.0);
    for (var k = 0u; k < N; k++) {
      let rk = exp(gr * f32(k)) * sc;
      let th = f32(k) * dth;
      let rad = rk * 0.6;
      let dv = w - vec2f(cos(th), sin(th)) * rk;
      let dd = length(dv);
      sdm = select(min(sdm, dd - rad), smin(sdm, dd - rad, fillet), fillet > 0.002);
      let hk = sqrt(max(rad * rad - dd * dd, 0.0)) * select(0.0, 1.0, dd < rad) + f32(k) * 1e-4;
      if (hk > h1) { h2 = h1; h1 = hk; top = -dv / max(hk, rad * 0.3); } else if (hk > h2) { h2 = hk; }
    }
    sd = grainRough(sdm, u, H, 0.01, pxw);
    ls = top * 1.4;
    let suture = grainLine(h1 - h2, 0.035, 2.0, pxw) * step(1e-3, h2);
    alb = (1.0 - 0.4 * suture) * (1.0 - 0.3 * grainDots(w * 50.0 + H * 7.0, 0.3, 0.7) * det);
    edge = max(grainRim(sd, 0.035, pxw), 0.5 * suture);
  } else if (ty == 5u) {
    if (grainHash(H, 9.0) < 0.6) {
      let r0 = 0.52 + 0.15 * H.y;
      let rho = length(u);
      sd = rho - r0;
      let q = min(rho / r0, 1.05);
      let dr = -0.2 * q - 4.4 * (q - 0.9) * exp(-sqr((q - 0.9) / 0.06));
      ls = u / max(rho, 1e-4) * dr * 2.5;
      let rows = f32(18u + u32(grainHash(H, 11.0) * 18.0));
      let ac = vec2f(fract(atan2z(u.y, u.x) / TAU * rows) - 0.5, fract(q * (8.0 + 5.0 * grainHash(H, 13.0))) - 0.5);
      let pore = (1.0 - smoothstep(0.18, 0.32, length(ac))) * smoothstep(0.15, 0.25, q) * (1.0 - smoothstep(0.82, 0.86, q));
      alb = 1.0 - 0.45 * pore * det;
      edge = grainRim(sd, 0.1, pxw);
    } else {
      let L = 0.75;
      let Wd = 0.17 + 0.06 * H.y;
      let e = u / vec2f(L, Wd);
      let rho = length(e);
      sd = (rho - 1.0) * Wd;
      let hgt = sqrt(max(1.0 - rho * rho, 0.04));
      ls = -0.8 * vec2f(e.x / L, e.y / Wd) / hgt;
      let rib = 1.0 - smoothstep(0.12, 0.3, abs(fract(u.x * (26.0 + 10.0 * grainHash(H, 11.0))) - 0.5));
      let raphe = (1.0 - smoothstep(0.0, 0.012, abs(u.y))) * smoothstep(0.05, 0.08, abs(u.x)) * (1.0 - smoothstep(0.8, 0.9, abs(e.x)));
      alb = (1.0 - 0.3 * rib * det * smoothstep(0.25, 0.4, abs(e.y))) * (1.0 - 0.5 * raphe * det);
      edge = grainRim(sd, 0.06, pxw);
    }
  } else {
    let L = 0.68 + 0.15 * H.y;
    let rr = 0.08 + 0.05 * grainHash(H, 3.0);
    let w = vec2f(u.x, u.y - (grainHash(H, 5.0) - 0.5) * 0.5 * u.x * u.x);
    let cx = clamp(w.x, -L, L);
    let rad = rr * (1.0 - 0.7 * pow(abs(cx) / L, 3.0));
    let dv = vec2f(w.x - cx, w.y);
    let dd = length(dv);
    sd = dd - rad;
    let q = min(dd / max(rad, 1e-4), 0.995);
    ls = -1.5 * dv / max(dd, 1e-4) * q / max(sqrt(max(1.0 - q * q, 0.0)), 0.2);
    alb = 1.0 - 0.4 * (1.0 - smoothstep(0.0, 0.2 * rad, abs(w.y))) * step(abs(w.x), L * 0.85) * det;
    edge = grainRim(sd, 0.5 * rad, pxw);
  }
  alb *= 1.0 - 0.3 * grainDots(u * 55.0 + H * 17.0, 0.35, 0.16) * det2 + 0.25 * grainDots(u * 85.0 + H * 23.0, 0.3, 0.1) * det2;
  let dirt = grainHash(H, 101.0);
  let low = 1.0 - smoothstep(0.0, 0.25, -sd);
  var blot = 0.45;
  if (facets > 0.0) { blot = mix(0.45, smoothstep(0.3, 0.8, 0.7 * grainNoise(u * 4.0 + H * 11.0) + 0.3 * grainNoise(u * 11.0 + H * 29.0)), facets); }
  let film = clamp(dirt * dirt * 1.8 * (0.35 * low * facets + 0.65 * blot * (0.5 + 0.5 * low)), 0.0, 1.0) * select(0.75, 0.4, ty == 5u || ty == 7u);
  var grime = mix(vec3f(1.0), vec3f(0.6, 0.76, 0.48), film);
  if (det > 0.0) {
    let fk = grainNoise(u * 21.0 + H * 3.0);
    grime *= 1.0 - 0.45 * grainDots(u * 9.0 + H * 5.0 + vec2f(0.35 * fk, 0.35 - 0.35 * fk), 0.18 + 0.12 * fk, 0.04 + 0.1 * dirt) * det;
  }
  grime += vec3f(0.22, 0.2, 0.16) * grainDots(u * 38.0 + H * 31.0, 0.3, 0.3 * dirt) * det;
  let slope = (ls.x / stretch) * ax + ls.y * ay;
  return ReefGrain(sd, slope, alb, edge, stretch, grime);
}
@fragment fn fsCalcify(i: CalcPO) -> PointOut {
  let p = parts[i.index];
  let plan = i.flags & 255u;
  let kind = (i.flags >> 8u) & 4095u;
  let ty = (i.flags >> 20u) & 15u;
  let g = genomes[kind];
  let cellPx = i.geom.x;
  let grainPx = i.geom.y;
  let cellDir = i.geom.zw;
  let u = i.cinfo.x;
  let fade = smoothstep(0.0, 1.0, i.cinfo.y);
  let keep = 1.0 - fade;
  if (keep <= 0.001) { discard; }
  let full = clamp(i.cinfo.z, 0.0, 1.2);
  let area = fract(i.cinfo.w);
  let code = floor(i.cinfo.w);
  let species = i.morph.xy;
  let seed = i.morph.z;
  let gx = i.morph.w;
  let gy = i.gExt.x;
  let bendK = i.gExt.y;
  let H = i.gExt.zw;

  // Smooth, organic S-curve for the shape morph from cell to stone grain
  let m0 = smoothstep(0.04, 0.94, u);
  let morphM = mix(m0, m0 * m0 * (3.0 - 2.0 * m0), 0.35);

  // Grain local frame
  let rot = H.x * TAU;
  let ax = vec2f(cos(rot), sin(rot));
  let ay = vec2f(-ax.y, ax.x);
  let uPx = vec2f(dot(i.pxPos, ax), dot(i.pxPos, ay));
  let uG = uPx / max(grainPx, 1.0);

  // Deform the cell's evaluation coordinates smoothly into the target grain's extents, centroid & spicule curvature
  let cellR = max(cellPx * sqrt(max(area, 0.1)), 1.0);
  let sX = mix(1.0, gx * grainPx / cellR, morphM);
  let sY = mix(1.0, gy * grainPx / cellR, morphM);
  let uxClamped = clamp(uG.x, -1.2, 1.2);
  let bendPx = bendK * uxClamped * uxClamped * grainPx * morphM;
  let offPx = i.gOff * grainPx * morphM;
  let wLocal = vec2f((uPx.x - offPx.x) / max(sX, 0.05), (uPx.y - offPx.y - bendPx) / max(sY, 0.05));
  let uvCell = (wLocal.x * ax + wLocal.y * ay) / max(cellPx, 1.0);

  // Living cell outline (cytoplasmic flow eases smoothly to rest; NO cyst curling, NO wither wrinkling)
  let still = smoothstep(0.0, 0.28, u);
  let outline = cellOutline(uvCell, cellDir, cellPx, seed, plan, kind,
    vec4f(g.swim, g.pulse, g.calcify, g.dFlesh), species, 0.0, vec2f(0.0), vec2f(0.0), vec2f(still, 0.0));
  let sdCellPx = outline.sd * cellPx * min(sX, sY);

  // Target reef stone grain SDF and surface (foraminifer chambers softly fillet mid-morph, settling crisp at morphM=1)
  let gs = reefGrainSurf(uG, ax, ay, H, ty, grainPx, 0.16 * sin(3.14159265 * morphM));
  let sdGrainPx = gs.sd * grainPx * mix(sqrt(gs.stretch), 1.0, morphM);

  // Continuous pixel-space SDF homotopy between exact cell outline and exact grain outline
  let sdPx = mix(sdCellPx, sdGrainPx, morphM);
  let aaPx = mix(0.75, 1.5, morphM);
  let body = 1.0 - smoothstep(-aaPx, aaPx, sdPx);
  if (body <= 0.001) { discard; }

  // --- 1. Darkfield living cell appearance (continuously hugging the morphing contour) ---
  let effPx = mix(cellPx, grainPx, morphM);
  let sdNorm = sdPx / max(effPx, 1.0);
  let aaNorm = max(0.003, aaPx / max(effPx, 1.0));
  let q = outline.q;
  let photo = clamp(g.photo, 0.0, 1.0);
  let inside = interiorLOD(effPx);
  let shown = smoothstep(10.0, 28.0, effPx) * inside;
  let given = max(shown, 0.36 * smoothstep(5.0, 13.0, effPx));
  let base = mix(0.12, CELL_FLOOR, photo);
  let bodyFloor = mix(mix(SMALL_BODY, SMALL_BODY_PHOTO, photo), base, shown);
  let su = pcgHash(p.id ^ (g.serial * 0x9e3779b9u));
  let suRim = pcgHash(p.id ^ 0x517cc1b7u);
  let calm = 1.0 - smoothstep(0.0, 0.38, u);

  // Darkfield double-walled membrane rim lit from world-space TO_LIGHT
  let lightDot = clamp(dot(i.pxPos / max(effPx, 1.0), TO_LIGHT) * 1.5, -1.0, 1.0);
  let wallStiff = clamp(photo * 0.72 + g.calcify * 0.85, 0.0, 1.0);
  let rip = vec2f(sin(view.anim * 0.42 + seed * TAU), cos(view.anim * 0.37 - seed * TAU)) * (0.08 * calm);
  let mn = dfNoise4(q * 3.8 + rip, suRim);
  let along = clamp(0.24 + 0.98 * mn.r + 0.24 * (mn.a - 0.5), 0.10, 1.38);
  let microBead = mn.a;
  let memWob = (mn.r - 0.5) * 0.0085 * smoothstep(14.0, 42.0, effPx) * (1.0 - 0.55 * g.calcify) * (1.0 - morphM);
  let baseW = mix(0.0096, 0.0128, wallStiff);
  let w = max(baseW * (0.68 + 0.62 * along), 1.05 * aaNorm);
  let wm = max(baseW, 1.05 * aaNorm);
  let litFlank = sqr(0.95 + 0.95 * lightDot) * (0.48 + 0.86 * along);
  let rimType = mix(0.94, 1.12, wallStiff) * (1.0 + 0.10 * clamp(g.calcify, 0.0, 1.0));
  let rimK = 0.715 * litFlank * rimType;
  let e8 = floor(code * (1.0 / 64.0));
  let edgeLen = mix(e8, code - 64.0 * e8, smoothstep(8.0, 18.0, effPx)) * 0.04;
  let closeMem = smoothstep(14.0, 38.0, effPx);
  let take = RIM_TAKE * edgeLen * wm * rimType * (1.0 + closeMem * (0.14 + 0.18 * wallStiff));
  let ring = (1.0 - bodyFloor) * smoothstep(2.8, 3.5, effPx) * (1.0 - smoothstep(3.5, 7.0, effPx)) * (1.0 - given);
  let wall = max(CELL_RIM * smoothstep(2.8, 12.0, effPx), ring / max(take, 1e-4));
  let wall2 = CELL_RIM2 * clamp(g.calcify, 0.0, 1.0) * inside;
  let sEdge = sdNorm + memWob;
  let outerLine = wall * insideBump((sEdge + w) / w);
  let innerWall = closeMem * wall * (0.18 + 0.22 * wallStiff) * insideBump((sEdge + w * 3.1) / (w * 1.35)) * (0.65 + 0.70 * microBead);
  let cystLine = wall2 * insideBump((sEdge + (microBead - 0.5) * 0.016 + 4.6 * w) / w);
  let line = (outerLine + innerWall + cystLine) * rimK;
  let ectoBand = smoothstep(-0.11, -0.012, sdNorm) * (1.0 - smoothstep(-0.014, 0.002, sdNorm));
  let ectoVeil = ectoBand * closeMem * (0.14 + 0.22 * microBead) * (0.55 + 0.65 * max(lightDot, 0.0));
  let trough = closeMem * exp(-sqr((sEdge + w * 2.05) / max(w * 0.78, 1e-4))) * (0.30 + 0.20 * wallStiff);
  let haze = max(0.05, 1.0 - take * (wall + wall2) + RIM_TAKE * edgeLen * given * (1.0 - bodyFloor) * (0.045 + 0.018 * photo));
  let pw = 0.18 + 0.42 * shown;
  let rimWhite = outerLine * rimK * (0.24 + 0.40 * shown) + (innerWall + cystLine) * rimK * pw * 0.55;
  var lc = haze * (1.0 - trough) + max(0.0, line - rimWhite) + ectoVeil * 0.75;
  var lw = rimWhite + ectoVeil * 0.28;
  var lt = (outerLine * 1.15 - innerWall * 0.7) * rimK * lightDot * 0.22 * smoothstep(4.0, 14.0, effPx);

  // Darkfield cytoplasmic interior & fine organelle scatter (quieting smoothly as cytoplasm mineralizes)
  let a0 = bodyAspect(species, g.swim, 0.0);
  let gq = q * vec2f(a0, 1.0 / a0);
  let rho = clamp(length(gq), 0.0, 1.0);
  let rho2 = rho * rho;
  let edgeD = clamp(-sdNorm, 0.0, 1.0);
  let cph = seed * TAU;
  let crA = cos(cph); let srA = sin(cph);
  let qRot = vec2f(gq.x * crA - gq.y * srA, gq.x * srA + gq.y * crA);
  let lightRot = vec2f(TO_LIGHT.x * crA - TO_LIGHT.y * srA, TO_LIGHT.x * srA + TO_LIGHT.y * crA);
  let tSim = view.anim * (0.06 + 0.94 * calm);
  let flow = vec2f(sin(qRot.y * 3.1 + tSim * 0.72 + cph), cos(qRot.x * 3.1 - tSim * 0.64 + cph)) * (0.05 * calm);
  let nD = dfNoise4((qRot + flow) * 4.5, su);
  let fCort = dfNoise4((qRot - flow * 0.7) * 6.0, su ^ 0x2468ace1u).a;
  let nClump = 0.64 * nD.r + 0.36 * fCort;
  let relief3D = clamp(-dot(nD.gb * 2.0 - 1.0, lightRot) * 0.85, -0.55, 0.65) * smoothstep(14.0, 26.0, effPx);
  let share = max(haze - bodyFloor, 0.0) * given;
  let glassDepth = 1.0 - 0.38 * smoothstep(16.0, 90.0, effPx) * (1.0 - 0.30 * rho2);
  let hz = (haze - share) * glassDepth * mix(1.0, 0.84 + 0.22 * full, shown);
  let pale = (1.0 - photo) * 0.52 * shown;
  let nr = nucleusAt(q, species, seed, plan, 0.12);
  let hole = smoothstep(6.0, 13.0, effPx) * (1.0 - smoothstep(0.65, 1.10 + aaNorm * 3.0, nr)) * (0.36 + 0.24 * photo);
  let hzn = hz * clamp(0.84 + 0.36 * (nClump - 0.5) + relief3D * 0.34, 0.55, 1.38) * (1.0 - 0.36 * hole) * (1.0 - 0.62 * trough);
  let gk = (1.0 - 0.65 * smoothstep(0.15, 0.85, u)) * share * smoothstep(0.006, 0.048, edgeD) * (1.0 - 0.32 * hole);
  let cloudCarry = (0.34 + 0.88 * pow(max(nClump, 0.0), 1.35)) * (1.0 - 0.70 * shown) * gk;
  lc += hzn * (1.0 - pale) - haze + cloudCarry * (1.0 - pale * 0.5);
  lw += hzn * pale + cloudCarry * pale * 0.5;
  if (gk > 0.001 && effPx >= 7.5) {
    let rWorld = max(effPx / max(view.ppu, 1e-4), 0.004);
    let lam = clamp((0.65 + 0.75 * full) * (0.45 + 1.2 * nClump) * (0.7 + 1.5 * rho2 * rho), 0.08, 1.45);
    let oC = dfScatterCell(qRot + flow, 0.0068, 0.0016, effPx, rWorld, lam * 1.15, 1.0, tSim, su ^ 0x13579bdfu, false, 0.55, 0.35);
    var oF = vec2f(0.0);
    if (effPx > 18.0) {
      oF = dfScatterCell(qRot - flow * 0.7, 0.0027, 0.00074, effPx, rWorld, lam * 1.25, 0.65, tSim * 1.15, su ^ 0x2468ace1u, false, 0.55, 0.25);
    }
    let sFine = oF.x + oC.x * 0.82;
    let sBig = oC.y * 1.25 + oF.y * 0.58;
    let gGain = gk * (0.72 + 0.68 * shown);
    let pigShare = clamp(0.46 + 0.34 * photo, 0.34, 0.84);
    lc += (sFine * 1.05 * pigShare + sBig * 0.92 * pigShare) * gGain;
    lw += (sFine * 0.88 * (1.0 - pigShare) + sBig * 0.52 * (1.0 - pigShare)) * gGain;
    lt += (sBig * 1.05 - sFine * 0.46) * gGain * (0.50 + 0.50 * shown);
  }
  let even = LIVING_MEAN / max(area, 0.1);
  // Gently shift the cell's living tint toward the mineral hue across the morph
  let shiftCol = mix(i.cellCol, i.stoneCol * 1.12, smoothstep(0.03, 0.82, u) * 0.62);
  let lum = dot(shiftCol, vec3f(0.2126, 0.7152, 0.0722));
  let white = cellWhite(shiftCol);
  let tint = lum * even * select(GRAIN_COOL, GRAIN_WARM, lt > 0.0) * abs(lt);
  let liveRgb = shiftCol * max(0.0, even * lc) + white * max(0.0, even * lw) + tint;

  // --- 2. Emerging stone grain appearance (matching boulder() in POST_WGSL) ---
  let markVis = smoothstep(0.15, 0.88, u);
  let glass = ty == 5u || ty == 7u;
  let chalk = ty == 4u || ty == 6u;
  // Blend surface normal from gentle rounded dome into the grain's exact faceted/domed slope as the shape hardens
  let domeSlope = -1.3 * (i.pxPos / max(effPx * 0.75, 1.0));
  let effSlope = mix(domeSlope, gs.slope, smoothstep(0.10, 0.90, morphM));
  let n = normalize(vec3f(-effSlope, 1.0));
  let light = normalize(vec3f(-0.55, -0.65, 0.5));
  let diffuse = max(dot(n, light), 0.0);
  let hv = max(dot(n, normalize(light + vec3f(0.0, 0.0, 1.0))), 0.0);
  let gloss = smoothstep(4.0, 20.0, 0.2 * view.ppu);
  let sBase = i.stoneCol * mix(1.0, gs.alb, markVis) * mix(vec3f(1.0), gs.grime, markVis);
  var sLit: vec3f;
  if (glass) {
    let fres = 1.0 - n.z;
    let exitL = max(dot(normalize(n.xy + vec2f(1e-5)), -normalize(light.xy)), 0.0) * fres;
    sLit = sBase * (0.25 + 0.75 * diffuse / (0.35 + diffuse) + 0.3 * exitL + 0.25 * fres)
      + vec3f(0.95, 0.97, 1.0) * calcGlint(hv, 80.0, gloss) * 0.056;
  } else {
    sLit = sBase * select(0.15 + 1.0 * diffuse, 0.4 + 1.15 * diffuse, chalk)
      + vec3f(0.08) * calcGlint(hv, 28.0, gloss) * dot(sBase, vec3f(0.33));
  }
  let morphRim = grainRim(sdPx / max(grainPx, 1.0), 0.12, 1.0 / max(grainPx, 1.0));
  let stEdge = mix(morphRim, gs.edge, morphM);
  let scatter = stEdge * stEdge * stEdge * select(0.14, 0.4, glass) * 0.6;
  sLit += mix(sBase, vec3f(dot(sBase, vec3f(0.33))), 0.5) * scatter;
  let stoneRgb = sLit * 1.3;

  // --- 3. Smooth organic rim-inward biomineralization & energy-conserving stone handoff ---
  let edgeProx = 1.0 - smoothstep(0.0, max(effPx * 0.45, 4.0), -sdPx);
  let colMix = smoothstep(0.0, 1.0, smoothstep(0.02, 0.90, u) * 1.24 - 0.14 * (1.0 - edgeProx) - 0.10 * nClump);
  let lod = detailLOD(min(effPx, view.pointSize));
  let far = spriteFalloff(i.pxPos / max(effPx, 1.0), 0u);
  let resolvedRgb = mix(liveRgb, stoneRgb, colMix);
  let farRgb = mix(i.cellCol, i.stoneCol * 0.9, smoothstep(0.08, 0.92, u)) * far;
  let outRgb = mix(farRgb, resolvedRgb * body, lod) * keep;
  let outA = mix(far * SPRITE_COVER, body, lod) * keep;
  // Transition cellShare smoothly from living (1) to stone (0) before fade begins; keeping live.a == 0 lets
  // overCells use exact energy-conserving underCells blending with zero darkening dip during the stone reveal. Handed
  // to the stone's layer early, before its outline swells toward the grain's: a living cell over it is laid over it
  // (overCells) as over the stone it becomes, where the living layer's light had mixed the swelling into that cell
  let liveW = 1.0 - smoothstep(0.0, 0.12, u);
  return PointOut(vec4f(outRgb, outA), vec4f(outRgb * liveW, 0.0));
}

@vertex fn vsFade(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4f {
  let uv = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  return vec4f(uv * 2.0 - 1.0, 0.0, 1.0);
}
`;

// The uniforms POST_WGSL and MICRO_WGSL share (engine _render fills them).
const POST_STRUCT = /* wgsl */ `
struct Post {
  // specks: 1 where the suspension shows (Display's Suspension and the tuner's specks: pondMicro in the loupe and the
  // close-up; the main view's composite is compiled without it otherwise, MICRO_SUSPENSION)
  res: vec2f, bloom: f32, specks: f32,
  time: f32, season: f32, tideVis: f32, ppu: f32,
  cam: vec2f, world: vec2f,
  simTime: f32, ambient: f32, optics: f32,
  // -1: no heat field; 0: heat map off; 1: shimmer; 2: thermal camera
  heatVis: f32,
  tide: array<vec4f, 4>,
  tidePh: vec4f,
  waves: array<vec4f, 4>,
  // the background water temperature, then the heat map's span; w: the tide map (0 off, 1 on)
  heat: vec4f,
  // the pool (docs/catastrophes.md): pond x the water level, z the sky (y, w unused); weather x the currents'
  // strength, z the frost's freezing, w the drought's rain on the mud (y unused); floating duckweed; raindrops
  pond: vec4f,
  weather: vec4f,
  duck: vec4f,
  duckB: vec4f,
  drops: array<vec4f, 4>,
  // x: how baked the bared floor is: 1 in a drought (it pales and cracks), 0 a low-water era's damp bar
  parch: vec4f,
  // the sea (Engine._seaPost): x how strongly its slope shades the view, y how far below it the focal plane
  // lies for its refraction, z on, w how far below it the lamp's light is focused for its caustics (units)
  seaHead: vec4f,
  // each cascade: its patch (x, y), how far it carries the water toward its crests, whether it holds any waves
  seaC: array<vec4f, ${SEA_CASCADES}>,
  // x how its caustics' focus is softened, y the most it focuses the light, z what is drawn (seaTune.view: 0 the
  // view, 1 the sea's light alone, 2 its sheen alone), w 1 where the composite reads it from its field (seaFieldMain)
  seaLook: vec4f,
  // x: the sea's height (its texture's) in a storm's rms heights, as high as the sea is now (calm water's a share of
  // a storm's), for the shallow focus (lensScene); yz how far its waves have drifted since the sea was last turned
  // (units: its texture is read that far back; none while it turns every frame); w unused
  seaDepth: vec4f,
  // the hand's lamp or shade, as the simulation has it (Hand.lamp); the warm stage's or cold probe's lens (center,
  // radius, 1 shown): the thermal camera inside the tool's reach
  lamp: vec4f,
  lens: vec4f,
  // the instrument in hand seen in the water: its point, its shaft's way; its kind (1 the needle, 2 the pipette, 3 the
  // cold probe, 4 Touch's rod; 0 none), how far it is in focus (0 raised over the water, 1 in it), its frost, the
  // rod's radius
  tool: vec4f,
  toolB: vec4f,
  // the look (src/look.js): darkfield's light and the camera's grade, LOOK_WORDS floats
  look: array<vec4f, 4>,
  // the cameras the murk's layers are drawn from, which zooms leave where the world is (Engine._murkCam): the near
  // one's (xy) and the middle's (zw), then the far one's (murkB.xy)
  murk: vec4f,
  murkB: vec4f,
  // the water's edge's phases, as Sim.edgePh
  edgePh: vec4f,
  // xy where the view is in focus, as a share of it (Engine.focusAt); zw unused
  focus: vec4f,
  // the display (docs/hdr.md, Engine.display): x its headroom, the brightest it shows over SDR white (1 or less: SDR),
  // y how far the most saturated colors reach toward the wide gamut's edge (0 none), z the canvas's primaries (0 sRGB,
  // 1 Display P3); w unused. All zero (a card's own page) is SDR in sRGB.
  display: vec4f,
};
`;

// The pond's micro-suspension: flow, hashes and the bodies themselves, shared by the per-pixel
// path (loupe, specimen) and the speck pass (MICRO_WGSL).
const MICRO_FNS = /* wgsl */ `
// The murk's three layers (murk in POST_WGSL): near, a faint dispersed veil of fine flocs; middle, clouds of flocs of
// every size; far, a broad dim haze. How much slower than the focal plane each pans (the engine's MUD_DEPTH too), its
// broadest flocs and how far out of focus it is (world units), how soft its flocs' edges against the middle's, how
// dense the mud must be to show (the higher, the sparser), and its share of the murk seen (murkSeen).
const MUD_DEPTH = vec3f(0.93, 0.85, 0.76);
const MUD_CELL = vec3f(2.0, 4.0, 7.5);
const MUD_BLUR = vec3f(0.14, 0.1, 0.7);
const MUD_EDGE = vec3f(1.5, 0.9, 2.4);
const MUD_LEVEL = vec3f(0.6, 0.58, 0.61);
const MUD_SHOW = vec3f(0.25, 0.5, 0.35);
struct MurkRaw { near: array<f32, 2>, mid: f32, far: f32 };
// a generation of the murk: which (x), how far through its life (y: 0 to 1 and back), how long it has lived (z, s)
fn murkGen(phase: u32) -> vec3f {
  let clock = post.simTime / 24.0 + f32(phase) * 0.5;
  let age = fract(clock);
  return vec3f(floor(clock), 1.0 - abs(2.0 * age - 1.0), age * 24.0);
}
// a generation's flocs of its density, sharpening as it matures, where it passes level
fn murkEdge(density: f32, weight: f32, soft: f32, level: f32) -> f32 {
  let width = mix(0.2, 0.08, weight) * soft;
  return smoothstep(level - width, level + width, density) * weight;
}
// The murk's layers from its texture (fsMurk), the near one's flocs drawn here from its generations' densities.
fn murkLayers(t: vec4f) -> vec3f {
  return vec3f(murkEdge(t.r, murkGen(0u).y, MUD_EDGE.x, MUD_LEVEL.x) + murkEdge(t.g, murkGen(1u).y, MUD_EDGE.x, MUD_LEVEL.x), t.b, t.a);
}
fn murkSeen(l: vec3f) -> f32 { return dot(l, MUD_SHOW); }
// Same four divergence-free waves as matter's flowAt, including phase/time.
fn postFlowAt(p: vec2f, time: f32) -> vec2f {
  var v = vec2f(0.0);
  for (var k = 0u; k < 4u; k++) {
    let w = post.waves[k];
    let ph = dot(w.xy, p) + w.z * time + f32(k) * 1.7;
    v += vec2f(w.y, -w.x) * (cos(ph) * w.w / max(length(w.xy), 1e-4));
  }
  return v;
}

// Four decorrelated hash channels in one inexpensive vector hash.
fn microHash(p: vec2f) -> vec4f {
  var h = fract(vec4f(p.xy, p.xy + vec2f(19.19, 73.73)) * vec4f(0.1031, 0.1030, 0.0973, 0.1099));
  h += dot(h, h.wzxy + 33.33);
  return fract((h.xxyz + h.yzzw) * h.zywx);
}

fn microNoise(p: vec2f, period: vec2f) -> vec3f {
  let cell = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  let a = cell - period * floor(cell / period);
  let b = (cell + 1.0) - period * floor((cell + 1.0) / period);
  return mix(mix(microHash(a).xyz, microHash(vec2f(b.x, a.y)).xyz, u.x),
    mix(microHash(vec2f(a.x, b.y)).xyz, microHash(b).xyz, u.x), u.y);
}

// Each body family's stroke width relative to its r (microBody's per-family width), as a select
// chain: a dynamically indexed local array lands in stack memory on some GPUs.
fn microWidth(family: u32) -> f32 {
  return select(select(select(0.42, 0.36, family == 1u), select(0.22, 0.7, family == 3u), family >= 2u),
    select(select(0.2, 1.0, family == 5u), select(1.0, 0.4, family == 7u), family >= 6u), family >= 4u);
}

fn microBody(local: vec2f, h: vec4f, spacing: f32, ppu: f32, depth: f32, abundance: f32) -> vec4f {
  let t = post.simTime;
  let size = mix(0.55, 1.55, h.w);
  var q = local / size;
  let resolved = smoothstep(0.6, 1.6, spacing * size * 0.075 * ppu);
  if (resolved <= 0.0) { return vec4f(0.0); }
  let aa = 0.65 / (spacing * size * ppu);
  let tint = vec3f(0.018, 0.023, 0.025) * mix(0.7, 1.15, h.w);
  if (depth < 1.0) {
    // A separate soft plane: large discs and elongated smudges, with broad
    // focus falloff. It pans and follows the water at 72% of the in-focus plane.
    let stretch = mix(1.0, 1.6, h.z);
    let d = length(q * vec2f(stretch, 1.0));
    let soft = 1.0 - smoothstep(0.02, 0.21 + min(aa, 0.025), d);
    let halo = smoothstep(0.01, 0.08, d) * (1.0 - smoothstep(0.08, 0.23, d));
    let glow = (soft * soft * 0.28 + halo * 0.23) * abundance * resolved;
    return vec4f(tint * glow, soft * soft * 0.1 * abundance * resolved);
  }
  let family = u32(h.z * 8.0);
  let r = 0.05 + h.y * 0.025;
  // Avoid shape/trigonometric work for individual unresolved objects, even
  // when a larger sibling in this octave can already be seen.
  if (r * microWidth(family) * spacing * size * ppu <= 0.45) { return vec4f(0.0); }
  let tumble = 0.9 * smoothstep(0.78, 0.98, sin(t * 0.17 + h.x * TAU));
  let angle = h.x * TAU + t * (h.y - 0.5) * 0.08 + tumble;
  let axis = vec2f(cos(angle), sin(angle));
  q = vec2f(dot(q, axis), dot(q, vec2f(-axis.y, axis.x)));
  var sdf = 0.0;
  var width = r;
  var haloWidth = r * 0.45;
  var body = 0.13;
  var rimGain = 1.0;
  var glow = 0.0;
  if (family == 0u) {
    // Rods: a translucent body inside a phase-contrast halo.
    sdf = length(vec2f(max(abs(q.x) - 0.075, 0.0), q.y)) - r * 0.42;
    width = r * 0.42;
  } else if (family == 1u) {
    // Pairs and chains of 3–6 cocci. Closest bead analytically, no bead loop.
    let count = select(3.0 + floor(h.y * 4.0), 2.0, h.x < 0.25);
    let mid = (count - 1.0) * 0.5;
    let bead = clamp(round(q.x / 0.058 + mid), 0.0, count - 1.0);
    let beadY = 0.012 * sin(bead * 1.4 + h.y * TAU);
    sdf = length(q - vec2f((bead - mid) * 0.058, beadY)) - r * 0.36;
    width = r * 0.36;
  } else if (family == 2u) {
    // Spirillum: a short, gently flexing helix stroke.
    let bend = 0.035 * sin(q.x * 42.0 + t * 0.6 + h.x * TAU);
    sdf = max(abs(q.y - bend) - r * 0.22, abs(q.x) - 0.16);
    width = r * 0.22;
  } else if (family == 3u) {
    // Tiny flagellate and its wiggling hair; the head determines its LOD.
    let head = length(q - vec2f(-0.07, 0.0)) - r * 0.7;
    let bend = 0.025 * sin((q.x + 0.07) * 33.0 - t * 2.0) * smoothstep(-0.07, 0.02, q.x);
    let hair = max(abs(q.y - bend) - r * 0.12, abs(q.x - 0.045) - 0.115);
    sdf = min(head, hair);
    width = r * 0.7;
  } else if (family == 4u) {
    // Long, bent mucilage / fiber with uneven thickness.
    let bend = 0.032 * sin(q.x * 21.0 + h.x * TAU) + 0.01 * sin(q.x * 53.0 + t * 0.2);
    sdf = max(abs(q.y - bend) - r * (0.18 + 0.05 * cos(q.x * 37.0)), abs(q.x) - 0.20);
    width = r * 0.2;
    body = 0.22;
  } else if (family == 5u) {
    sdf = max(abs(q.x) * 0.8 + abs(q.y) * 0.65, abs(q.y - q.x * 0.4)) - r;
    body = 0.18;
  } else if (family == 6u) {
    // Flocculent fleck: three overlapping, irregular lobes.
    sdf = min(length(q - vec2f(-0.027, -0.012)) - r * 0.8,
      min(length(q - vec2f(0.032, 0.005)) - r * 0.7, length(q - vec2f(0.0, 0.04)) - r * 0.65));
    body = 0.23;
  } else {
    // Bubble, as bubLook draws the larger ones: a fine bright rim round a nearly clear core, never quite round, the
    // rim a crescent brightest toward the lamp and a fainter line inside it away from the lamp; some drift out of
    // focus, the rim spread and dimmer
    let a = atan2z(q.y, q.x);
    let hb = fract(h.yxw * vec3f(7.13, 5.71, 3.37) + h.zwx);
    sdf = length(q) - r * 1.25 * (1.0 + 0.1 * hb.x * cos(2.0 * a + hb.y * TAU) + 0.04 * cos(3.0 * a + hb.z * TAU));
    width = r * 0.4;
    let blur = select(0.0, hb.z, hb.x > 0.7);
    haloWidth = r * (0.14 + 0.45 * blur);
    body = 0.015;
    // (the lamp's way, POST_WGSL's LAMP_L, in the bubble's turned frame)
    let lamp = vec2f(-0.5524, -0.8336);
    let lit = dot(q / max(length(q), 1e-5), vec2f(dot(lamp, axis), dot(lamp, vec2f(-axis.y, axis.x))));
    rimGain = (0.45 + 0.75 * smoothstep(-0.7, 0.9, lit)) * mix(1.0, 0.55, blur);
    glow = 0.3 * exp(-sqr((sdf + 0.3 * r) / (0.1 * r + aa))) * (0.3 + 0.7 * max(-lit, 0.0)) * (1.0 - blur);
  }
  let visible = resolved * smoothstep(0.45, 1.3, width * spacing * size * ppu) * abundance;
  let core = 1.0 - smoothstep(-aa, aa, sdf);
  let rim = 1.0 - smoothstep(aa * 0.5, aa + haloWidth, abs(sdf));
  return vec4f(tint * (core * body + rim * 0.85 * rimGain + glow), core * 0.24) * visible;
}

// One octave's slot lattice. Integer torus winding vectors keep the irrational-angle lattice
// seamless across world wraps; inverse maps a slot back to its canonical hash address.
struct MicroLattice { lattice: mat2x2f, inverse: mat2x2f, world: vec2f, patchCells: vec2f, offset: vec2f };
fn microLattice(spacing: f32, octave: f32, depth: f32) -> MicroLattice {
  let world = post.world * depth;
  let theta = 0.618033989 + octave * 2.39996323;
  let axis = vec2f(cos(theta), sin(theta));
  let row0 = round(axis * world / spacing);
  let row1 = round((vec2f(-axis.y, axis.x) + axis * 0.37) * world / spacing);
  var L: MicroLattice;
  L.lattice = mat2x2f(vec2f(row0.x, row1.x), vec2f(row0.y, row1.y));
  let det = row0.x * row1.y - row0.y * row1.x;
  L.inverse = mat2x2f(vec2f(row1.y, -row1.x) / det, vec2f(-row0.y, row0.x) / det);
  L.world = world;
  L.patchCells = max(vec2f(1.0), round(world / vec2f(0.21, 0.38)));
  L.offset = vec2f(octave * 17.3, octave * 9.7);
  return L;
}
`;

export const POST_WGSL = 'diagnostic(off, derivative_uniformity);\n' + COMMON + /* wgsl */ `
override MICRO_SUSPENSION: bool = true;
// The composite as it is drawn while none of the rare things it shows is: no dry floor (the pool full), no ice, no
// duckweed, no instrument in the water, no map (light, bands, the thermal camera, the hand's heat lens). Their code left out, it holds fewer registers, so more pixels run at once
// (an M1's composite 2.4 ms faster at 1×). compPick chooses which composite draws, frame by frame (the ice only
// the GPU knows of); the engine allows the lean one only while the uniforms these test say none is there.
override LEAN: bool = false;
// A lean composite with one of them back: the ice (ICE) or warm water's bubbles (HOT), the two only the GPU knows are in
// view (compPick picks). On a Pixel 3 code that never runs still costs: with no ice or bubbles in view the full
// composite took 7.2 ms, the lean one 2.0, the lean one with the ice's code 4.0 and with the bubbles' 3.3
// (docs/performance.md, The composite as a phone draws it).
override ICE: bool = false;
override HOT: bool = false;
const LOUPE_FIELD = ${LOUPE_FIELD};
${POST_STRUCT}struct Loupe { center: vec2f, radius: f32, strength: f32, res: vec2f, ppu: f32, p1: f32 };
// Prefix of DRAW's View: reuse the inspection cameras, without another buffer (lit: 1 where the world's light shows,
// the main view, the loupe and the live close-up; 0 in a card's portrait)
struct MicroView { cam: vec2f, world: vec2f, res: vec2f, ppu: f32, pointSize: f32, p: array<vec4f, 4>, level: f32, lit: u32 };
struct Reproj { scale: vec2f, shift: vec2f, k: f32, p0: f32, p1: f32, p2: f32, norm: f32, sq: f32, q1: f32, q2: f32 };
@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var<uniform> post: Post;
@group(0) @binding(3) var bloomTex: texture_2d<f32>;
@group(0) @binding(4) var<uniform> loupe: Loupe;
@group(0) @binding(5) var<uniform> rp: Reproj;
@group(0) @binding(6) var<uniform> microView: MicroView;
@group(0) @binding(7) var stoneTex: texture_2d<f32>;
@group(0) @binding(8) var stoneTop: texture_2d<f32>;
@group(0) @binding(9) var murkTex: texture_2d<f32>;
@group(0) @binding(10) var microTex: texture_2d<f32>;
@group(0) @binding(11) var<storage, read> heatField: array<f32>;
@group(0) @binding(12) var liveTex: texture_2d<f32>;
@group(0) @binding(13) var seaTex: texture_2d_array<f32>;
@group(0) @binding(14) var seaSamp: sampler;
@group(0) @binding(15) var<storage, read_write> shiftMap: array<vec2f>;
// the stone cache (engine _stoneStale): stone lit in its own frame (fsStoneCache), and how the view's texture
// coordinates map into it (uv * xy + zw)
@group(0) @binding(16) var stoneCacheTex: texture_2d<f32>;
@group(0) @binding(17) var<uniform> stoneXf: vec4f;

struct VO { @builtin(position) pos: vec4f, @location(0) uv: vec2f };

@vertex fn vsFull(@builtin(vertex_index) vi: u32) -> VO {
  let uv = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  var o: VO;
  o.pos = vec4f(uv * 2.0 - 1.0, 0.0, 1.0);
  o.uv = vec2f(uv.x, 1.0 - uv.y);
  return o;
}

// The scene's alpha is the coverage of resolved cells: where several overlap their light is
// averaged rather than summed. Bloom levels and empty space carry alpha 0, which leaves them as is.
fn scene(uv: vec2f) -> vec3f {
  let t = textureSampleLevel(src, samp, uv, 0.0);
  return t.rgb / max(1.0, t.a);
}
fn tap(uv: vec2f) -> vec3f { return scene(uv); }

// noise for stone's surface (boulder), in the world (vnoise's grid would show through the look's relief)
${gradNoiseWGSL('stoneNoise', 'hash12')}
// the four pixels beside one, k 0..3
fn beside(k: i32) -> vec2i { return vec2i(select(0, select(-1, 1, k == 0), k < 2), select(0, select(-1, 1, k == 2), k >= 2)); }
fn vnoise(p: vec2f) -> f32 {
  let c = floor(p);
  let f = fract(p);
  let w = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(c), hash12(c + vec2f(1.0, 0.0)), w.x), mix(hash12(c + vec2f(0.0, 1.0)), hash12(c + vec2f(1.0, 1.0)), w.x), w.y);
}
// Cellular noise: distances to the nearest and second-nearest jittered feature point, and the
// offset to the nearest, in units of p.
fn worley(p: vec2f) -> vec4f {
  let c = floor(p);
  var f1 = 9.0; var f2 = 9.0; var off = vec2f(0.0);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let g = c + vec2f(f32(x), f32(y));
      let q = g + vec2f(hash12(g), hash12(g + 17.3)) * 0.85 + 0.075 - p;
      let d = length(q);
      if (d < f1) { f2 = f1; f1 = d; off = q; } else if (d < f2) { f2 = d; }
    }
  }
  return vec4f(f1, f2, off);
}
// How much of the lamp and of the ambient light reach a point of stone among its neighbors, from the heights the
// stone pass leaves (mineralSurf, in its pixels) and the order its cobbles lie in (fsStone): (direct, ambient). Only
// a cobble lying over this one shades it (one under it never does, however high its middle). The lamp is shadowed
// where such a neighbor toward it rises above the line to it, softly, so a grain lying over another shades it along
// one side, more where it stands high over it; the ambient light dims where they rise all round, deep in a crevice.
// The shadows fall as from a steeper lamp than the one the grains are shaded by (a microscope's light comes in over
// a ring of angles, not from one raking direction): short and soft, where grains touch.
// Grains under a few pixels across take neither, fading out as they shrink there (shadows a pixel or two long,
// sampled between pixels, would flicker as the view moves).
fn stoneShade(uv: vec2f, h0: f32, order: f32, ppu: f32, toLight: vec3f) -> vec2f {
  let reach = 0.09 * ppu; // about half a grain, in pixels
  let fade = smoothstep(1.5, 4.0, reach);
  if (fade <= 0.0 || order <= 0.0) { return vec2f(1.0); }
  let px = 1.0 / vec2f(textureDimensions(stoneTop));
  let dir = normalize(toLight.xy);
  let rise = max(toLight.z / length(toLight.xy), 1.0);
  var shadow = 0.0;
  for (var k = 1; k <= 8; k++) {
    let d = reach * f32(k) / 8.0;
    let q = uv + dir * d * px;
    let oq = textureSampleLevel(stoneTex, samp, q, 0.0).a - 1.0;
    // (a cobble over this one stands at least a little above it where it overlaps)
    let hq = max(textureSampleLevel(stoneTop, samp, q, 0.0).z, h0 + 0.1 * reach);
    shadow = max(shadow, select(0.0, smoothstep(0.0, 0.35 * reach, hq - h0 - d * rise), oq > order + 1e-3));
  }
  var occl = 0.0;
  for (var k = 0; k < 12; k++) {
    let a = f32(k) * (TAU / 12.0);
    let d = reach * select(0.5, 1.0, (k & 1) == 1);
    let q = uv + vec2f(cos(a), sin(a)) * d * px;
    let oq = textureSampleLevel(stoneTex, samp, q, 0.0).a - 1.0;
    let hq = max(textureSampleLevel(stoneTop, samp, q, 0.0).z, h0 + 0.1 * reach);
    occl += select(0.0, clamp((hq - h0) / d, 0.0, 1.0), oq > order + 1e-3);
  }
  return vec2f(1.0 - 0.8 * shadow * fade, 1.0 - 0.6 * occl / 12.0 * fade);
}
// A highlight as sharp as p, blurred and dimmed alike on a grain too few pixels across to resolve it (gloss 0..1):
// the facets under a pixel each turn it a different way, so it spreads over the pixel rather than flashing in it.
fn glint(hv: f32, p: f32, gloss: f32) -> f32 { let q = p * mix(0.12, 1.0, gloss); return pow(max(hv, 0.0), q) * (q + 2.0) / (p + 2.0); }
// Rock from the stone targets (DRAW_WGSL vsStone): the cobble on top at each pixel, lit from its own
// slope, shaded where its neighbors rise over it (stoneShade). Bedrock is speckled like granite; reef
// stone, laid down by calcifiers, is pitted like limestone. The selected grain glows.
fn boulder(uv: vec2f, wp: vec2f, ppu: f32) -> vec3f {
  var c = textureSampleLevel(stoneTex, samp, uv, 0.0);
  if (c.a <= 0.0) { return vec3f(0.0); }
  // alpha is how much of the pixel stone covers, and past 1 how high its cobble lies (fsStone); a grain's edge over
  // bare water was blended over nothing: its own color, covering part of the pixel
  var order = max(c.a - 1.0, 0.0);
  let cover = min(c.a, 1.0);
  c = vec4f(c.rgb / cover, cover);
  // its surface likewise (slope and height)
  var s = textureSampleLevel(stoneTop, samp, uv, 0.0);
  s = vec4f(s.xyz / cover, s.w);
  // flags (with the kind of grain), and a framboid's fuel in the fraction (fsStone): read from the nearest
  // pixel, since blending two grains' flags at their seam would decode as some other material; a grain's edge over
  // bare water keeps the water's (none), so it takes its grain's from beside it
  let st = vec2f(textureDimensions(stoneTop));
  let at = vec2i(clamp(uv * st, vec2f(0.0), st - 1.0));
  var sw = textureLoad(stoneTop, at, 0).w;
  if (cover < 1.0) {
    // (and is lit as that neighbor is: beyond its outline the grain's form would be extrapolated, a facet too far)
    let lim = vec2i(st) - 1;
    for (var k = 0; k < 4; k++) {
      let q = clamp(at + beside(k), vec2i(0), lim);
      let n = textureLoad(stoneTop, q, 0);
      if (n.w > sw) { sw = n.w; s = vec4f(n.xyz, s.w); order = max(textureLoad(stoneTex, q, 0).a - 1.0, 0.0); }
    }
  }
  let flags = u32(floor(sw + 0.01));
  let fine = smoothstep(120.0, 400.0, ppu);
  if ((flags & 4u) != 0u) {
    // pyrite: metallic, so mostly a brassy glint off each crystal; and while it oxidizes a dull warm
    // glow from within, brightest in the gaps between crystals, fading as it is spent
    let fuel = (sw - f32(flags)) / 0.45;
    let n = normalize(vec3f(-s.xy, 1.0));
    // (from the upper left as every resolved shape's light, TO_LIGHT, and the lamp's, LAMP_L, but steeper than the
    // raking light the other grains take below)
    let light = normalize(vec3f(-0.45, -0.55, 0.7));
    let spec = glint(max(dot(n, normalize(light + vec3f(0.0, 0.0, 1.0))), 0.0), 18.0, smoothstep(3.0, 12.0, 0.02 * ppu)); // (a crystal's size, framboidSurf)
    var lit = c.rgb * (0.25 + 0.65 * max(dot(n, light), 0.0)) + mix(c.rgb, vec3f(1.0, 0.95, 0.8), 0.3) * spec * 1.8;
    let flick = 0.85 + 0.15 * vnoise(wp * 30.0); // (unevenly, and steady: stone is lit once and kept, engine _stoneStale)
    lit += vec3f(1.0, 0.38, 0.08) * (0.01 + 0.32 * s.z) * fuel * flick;
    if ((flags & 2u) != 0u) { lit = lit * 1.4 + vec3f(0.05, 0.04, 0.02); }
    return lit * c.a * 1.3;
  }
  // each kind of grain is its own material (mineralSurf): glass (quartz, diatoms, spicules) is crisp
  // and bright where light leaves it, a mafic prism glossy, chalk and shell matte, worn sand frosted
  let mat = (flags >> 3u) & 7u;
  let glass = mat == 0u || mat == 5u || mat == 7u;
  let bio = mat >= 4u;
  // a little surface relief up close, least on glass and on skeletons, which carry their own (its noise only where
  // it shows: from afar it was worked out to be multiplied by 0)
  let reliefK = fine * select(select(1.0, 0.3, bio), 0.0, glass || mat == 2u);
  var relief = vec2f(0.0);
  if (reliefK > 0.0) {
    relief = reliefK * (0.35 * vec2f(stoneNoise(wp * 40.0) - 0.5, stoneNoise(wp * 40.0 + 7.3) - 0.5)
      + 0.25 * vec2f(stoneNoise(wp * 140.0) - 0.5, stoneNoise(wp * 140.0 + 3.1) - 0.5));
  }
  let n = normalize(vec3f(-s.xy + relief, 1.0));
  // a low, raking light, so each grain's form shows
  let light = normalize(vec3f(-0.55, -0.65, 0.5));
  let shade = stoneShade(uv, s.z, order, ppu, light);
  let diffuse = max(dot(n, light), 0.0) * shade.x;
  let hv = max(dot(n, normalize(light + vec3f(0.0, 0.0, 1.0))), 0.0) * shade.x;
  // and where its crevices are too fine to resolve (stoneShade fades out), their shade as it averages over a grain:
  // the lower a grain lies in the pile, the more of what shows of it is in its neighbors' shadow
  let tuck = shade.y * mix(1.0, mix(0.3, 1.0, smoothstep(0.35, 0.8, order)), 1.0 - smoothstep(1.5, 4.0, 0.09 * ppu));
  let edge = (sw - f32(flags)) / 0.45;
  let gloss = smoothstep(4.0, 20.0, 0.2 * ppu); // a grain's radius in pixels (STONE_R)
  // mineral grains are mottled and veined well before their fine relief resolves (their finer noise only once it
  // does: mid is 0 below 25 px a unit, and fine with it)
  let mid = smoothstep(25.0, 90.0, ppu) * select(1.0, 0.4, glass || bio);
  var tone = 1.0 + 0.12 * (stoneNoise(wp * 6.0) - 0.5) * select(1.0, 0.4, glass || bio);
  if (mid > 0.0) {
    tone += (0.12 * mid + 0.18 * fine * select(1.0, 0.4, glass || bio)) * (stoneNoise(wp * 18.0) - 0.5);
    tone += 0.16 * mid * (stoneNoise(wp * 47.0 + 3.7) - 0.5);
  }
  var col = c.rgb * tone;
  if (fine > 0.0 && mat == 3u) {
    if ((flags & 1u) != 0u) {
      // reef chalk: pits of varied size gathered in patches, shadowed on the lit side, a lit rim opposite
      let pores = worley(wp * 55.0);
      let size = 0.04 + 0.14 * hash12(floor(wp * 55.0 + pores.zw)) * hash12(floor(wp * 55.0 + pores.zw) + 3.3);
      let pit = (1.0 - smoothstep(size * 0.7, size, pores.x)) * fine * smoothstep(0.3, 0.65, stoneNoise(wp * 5.0));
      let side = dot(normalize(pores.zw + vec2f(1e-5)), normalize(light.xy));
      col *= 1.0 + pit * (0.35 * side - 0.3);
    } else {
      // frosted: the odd pit catches the light
      let gl = worley(wp * 120.0);
      col += col * 0.7 * fine * (1.0 - smoothstep(0.0, 0.12, gl.x)) * step(0.88, hash12(floor(wp * 120.0 + gl.zw)));
    }
  }
  var lit: vec3f;
  if (glass) {
    // glass: dim where it faces you, bright toward its rim, where light that went in comes out on
    // the side away from the lamp, and a sharp white highlight
    let fres = 1.0 - n.z;
    let exitL = max(dot(normalize(n.xy + vec2f(1e-5)), -normalize(light.xy)), 0.0) * fres;
    lit = col * (0.25 + 0.75 * diffuse / (0.35 + diffuse) + 0.3 * exitL + 0.25 * fres) * tuck + vec3f(0.95, 0.97, 1.0) * glint(hv, 80.0, gloss) * 0.08 * (0.4 + 0.6 * stoneNoise(wp * 30.0));
  } else if (mat == 2u) {
    lit = col * (0.2 + 0.85 * diffuse) * tuck + vec3f(0.22) * glint(hv, 40.0, gloss);
  } else {
    let chalk = mat == 1u || mat == 4u || mat == 6u;
    lit = col * (select(0.15 + 1.0 * diffuse, 0.4 + 1.15 * diffuse, chalk)) * tuck + vec3f(select(0.25, 0.08, chalk || (flags & 1u) != 0u)) * glint(hv, 28.0, gloss) * dot(col, vec3f(0.33));
  }
  // an edge scatters light: glass most, a bright line round each grain as in micrographs of sand and diatoms, opaque
  // and chalky grains a little (the look's darkfield rims add to it, from the scene, as on cells)
  let scatter = edge * edge * edge * select(select(0.14, 0.06, mat == 2u), 0.4, glass) * 0.6;
  lit += mix(col, vec3f(dot(col, vec3f(0.33))), 0.5) * scatter * tuck;
  let qGlint = pow(max(stoneNoise(wp * 135.0) - 0.68, 0.0) / 0.32, 3.0) * fine * tuck * (0.25 + 0.75 * diffuse);
  lit += mix(col, vec3f(dot(col, vec3f(0.33))), 0.35) * qGlint * 0.07;
  if ((flags & 2u) != 0u) { lit = lit * 1.5 + vec3f(0.05, 0.04, 0.02) + vec3f(0.35, 0.3, 0.2) * smoothstep(0.7, 1.0, edge); }
  return lit * c.a * 1.3;
}

// Stone lit under the cells, into the scene everything after reads (engine pStoneLit): the cells' light as drawn
// (src), and the stone's beneath it where the living leave it bare (cells: their share of the pixel's light,
// cellShare), scaled so scene() still divides out their cover. Silt and husks lying on a grain hide none of it: in
// darkfield a chip on the bed is lit as the grain under it is, so the grain shows through it whole and the chip adds
// its own faint light (laid as a dim opaque chip, a pale grain read as cut through by a hole). So the optics and the
// look take stone as they take cells (the lens's fringes and blur, its shallow focus, the darkfield rims and relief,
// the glow), and it is lit once a pixel however many times they read it.
fn underCells(t: vec4f, st: vec3f, cells: f32) -> vec4f { return vec4f(t.rgb + st * (1.0 - min(1.0, t.a)) * max(1.0, t.a), t.a); }
// Every view's (the main view's, the loupe's, the close-up's), with the living over what lies beneath them (l: liveTex,
// the living alone, fsPointLive): where they cover a pixel they show alone, not averaged with the grains they sit on
// (or the stone beside them), as their coverage has it; still scaled so scene() divides out the cover.
fn overCells(t: vec4f, l: vec4f, st: vec3f, cells: f32) -> vec4f {
  let under = underCells(t, st, cells);
  if (l.a <= 0.0) { return under; }
  let a = max(1.0, t.a);
  return vec4f(mix(under.rgb / a, l.rgb / max(1.0, l.a), min(1.0, l.a)) * a, t.a);
}
// The main view's stone is lit once into the stone cache, in the cache's own frame (microView: engine viewC), and
// served from there until it goes stale (engine _stoneStale). Its alpha is the pixel's place in the pile (fsStone's
// alpha past 1, or on a grain's edge over bare water its neighbor's; 0 for none), for the composite's focus.
@group(0) @binding(30) var mudCacheTex: texture_2d<f32>;
@fragment fn fsStoneCache(i: VO) -> @location(0) vec4f {
  let st = vec2f(textureDimensions(stoneTex));
  let at = vec2i(i.pos.xy);
  var sa = textureLoad(stoneTex, at, 0).a;
  if (sa > 0.0 && sa <= 1.0) {
    for (var k = 0; k < 4; k++) { sa = max(sa, textureLoad(stoneTex, clamp(at + beside(k), vec2i(0), vec2i(st) - 1), 0).a); }
  }
  return vec4f(boulder(i.uv, microView.cam + (i.pos.xy - microView.res * 0.5) / microView.ppu, microView.ppu), select(0.0, sa, sa > 1.0));
}
// The dry floor's look in a low water (dryGround) where the floor is dry or nearly (within the edge's sway), at the stone
// cache's view (mudCache): the composite reads it from here rather than working out its noises, grains and cracks at every
// pixel of every frame (2.4 ms of an RTX 4070 Ti's 2560 x 1440 frame in a drought, 6.5 of a 2080 Super's). Drawn only
// when the cache's view, the water's level or the drought have changed (Engine._mudKey), not with the stone's relighting
// every half second: it is as slow as they are, and dear to draw (some 7 ms on a 2080 Super).
@fragment fn fsMudCache(i: VO) -> @location(0) vec4f {
  let wp = microView.cam + (i.pos.xy - microView.res * 0.5) / microView.ppu;
  let w = wp - post.world * floor(wp / post.world);
  let pd = pondPost(w);
  if (pd.x / max(length(pd.yz), 1e-4) >= 2.5) { return vec4f(0.0, 0.0, 0.0, 1.0); }
  return vec4f(dryGround(w, max(-pd.x / max(length(pd.yz), 0.015), 0.0), vec3f(post.pond.x - pd.x, pd.yz), microView.ppu, post.parch.x), 1.0);
}
// each frame: the cached stone under the view's cells, and each pixel's place in the pile (a), with how much of it
// the living cover (r: the scene's cover by their share of its light), for the composite's focus (lensScene)
struct LitOut { @location(0) scene: vec4f, @location(1) pile: vec4f };
@fragment fn fsStoneLit(i: VO) -> LitOut {
  let cuv = i.uv * stoneXf.xy + stoneXf.zw;
  let cs = vec2f(textureDimensions(stoneCacheTex));
  let pile = textureLoad(stoneCacheTex, vec2i(clamp(cuv * cs, vec2f(0.0), cs - 1.0)), 0).a;
  let t = textureLoad(src, vec2i(i.pos.xy), 0);
  let l = textureLoad(liveTex, vec2i(i.pos.xy), 0);
  let cells = cellShare(t, l);
  // (and the living's light that covers nothing, a jelly's hairline or a far cell's splat, as in focus: lensScene
  // leaves it sharp over the pile rather than blurring it with the grains)
  let lit = select(0.0, 1.0, l.a <= 0.0 && max(l.r, max(l.g, l.b)) > 1e-4);
  return LitOut(overCells(t, l, textureSampleLevel(stoneCacheTex, samp, cuv, 0.0).rgb, cells), vec4f(max(min(1.0, t.a), lit), 0.0, 0.0, pile));
}
// (the scene alone, where the composite reads no pile: its focus deep in a pile is for views past lensScene's start)
@fragment fn fsStoneLitScene(i: VO) -> @location(0) vec4f {
  let cuv = i.uv * stoneXf.xy + stoneXf.zw;
  let t = textureLoad(src, vec2i(i.pos.xy), 0);
  let l = textureLoad(liveTex, vec2i(i.pos.xy), 0);
  return overCells(t, l, textureSampleLevel(stoneCacheTex, samp, cuv, 0.0).rgb, cellShare(t, l));
}
// (the loupe's and the close-up's, lit as they are drawn, at their own scale)
@fragment fn fsStoneLitMicro(i: VO) -> @location(0) vec4f {
  let t = textureLoad(src, vec2i(i.pos.xy), 0);
  let l = textureLoad(liveTex, vec2i(i.pos.xy), 0);
  return overCells(t, l, boulder(i.uv, microView.cam + (i.pos.xy - microView.res * 0.5) / microView.ppu, microView.ppu), cellShare(t, l));
}

@fragment fn fsDown(i: VO) -> @location(0) vec4f {
  let h = 1.0 / vec2f(textureDimensions(src));
  var c = tap(i.uv) * 4.0;
  c += tap(i.uv - h);
  c += tap(i.uv + h);
  c += tap(i.uv + vec2f(h.x, -h.y));
  c += tap(i.uv - vec2f(h.x, -h.y));
  return vec4f(c / 8.0, 0.0);
}

@fragment fn fsUp(i: VO) -> @location(0) vec4f {
  let h = 0.5 / vec2f(textureDimensions(src));
  var c = tap(i.uv + vec2f(-2.0 * h.x, 0.0));
  c += tap(i.uv + vec2f(-h.x, h.y)) * 2.0;
  c += tap(i.uv + vec2f(0.0, 2.0 * h.y));
  c += tap(i.uv + vec2f(h.x, h.y)) * 2.0;
  c += tap(i.uv + vec2f(2.0 * h.x, 0.0));
  c += tap(i.uv + vec2f(h.x, -h.y)) * 2.0;
  c += tap(i.uv + vec2f(0.0, -2.0 * h.y));
  c += tap(i.uv + vec2f(-h.x, -h.y)) * 2.0;
  return vec4f(c / 12.0, 0.0);
}

fn hash12(p: vec2f) -> f32 {
  var p3 = fract(vec3f(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

${MICRO_FNS}
// Random 0–3 objects per slot, full-extent centers and a 2x2 nearest-slot
// lookup. Rotation, shear, continuous sizes and clumpy domain warping erase
// the grid. Integer torus winding vectors preserve the irrational-angle
// lattice across world wraps; inverse mapping canonicalises hash addresses.
fn microGrain(wp: vec2f, spacing: f32, ppu: f32, octave: f32, depth: f32, cycle: f32) -> vec4f {
  if (spacing * 1.55 * 0.075 * ppu <= 0.6) { return vec4f(0.0); }
  let L = microLattice(spacing, octave, depth);
  let world = L.world;
  let lattice = L.lattice;
  let inverse = L.inverse;
  let noise = microNoise(wp / world * L.patchCells, L.patchCells);
  let density = smoothstep(0.18, 0.82, noise.z);
  let abundance = mix(0.45, 1.0, density);
  let p = lattice * (wp / world) + (noise.xy - 0.5) * 1.3 + L.offset;
  let base = floor(p - 0.5);
  var grains = vec4f(0.0);
  for (var y = 0; y < 2; y++) {
    for (var x = 0; x < 2; x++) {
      let slot = base + vec2f(f32(x), f32(y));
      let canonical = round(slot - lattice * floor(inverse * slot + 0.000001));
      let seed = canonical + vec2f(octave * 71.0 + cycle * 37.1, cycle * 91.7);
      let count = u32(microHash(seed).w * 3.999);
      for (var object = 0u; object < count; object++) {
        let h = microHash(seed + f32(object) * vec2f(123.3, 217.7) + 13.7);
        // Smooth probabilistic occupancy avoids clipping a body where the
        // coarse density field crosses a threshold.
        let occupied = smoothstep(h.w - 0.12, h.w + 0.12, density) * density;
        if (occupied <= 0.0) { continue; }
        var q = p - slot - h.xy;
        if (dot(q, q) > 0.25) { continue; }
        q -= 0.012 * sin(vec2f(post.simTime * 0.53, post.simTime * 0.41) + h.yz * TAU);
        grains += microBody(q, h, spacing, ppu, depth, abundance * occupied);
      }
    }
  }
  return grains;
}

// mud: the murk lying between the focal plane and the soft plane, which it veils
fn pondMicro(c: vec3f, hdr: vec3f, cam: vec2f, offset: vec2f, renderPPU: f32, ppu: f32, mud: f32, lit: f32) -> vec3f {
  // The main view specializes this away below the reveal threshold, avoiding
  // register/stack overhead from the deep-zoom shader even on software GPUs.
  if (!MICRO_SUSPENSION || post.specks < 0.5) { return c; }
  // Uniform early-out: no hashes, shapes or time work at ordinary zoom. The
  // fit threshold also keeps the default view unchanged on very small worlds.
  let start = max(80.0, 2.0 * max(post.res.x / post.world.x, post.res.y / post.world.y));
  if (ppu <= start) { return c; }
  let delta = offset / renderPPU;
  let wp = cam + delta;
  let velocity = postFlowAt(wp, post.simTime);
  let reveal = smoothstep(start, start * 2.0, ppu);
  var grains = vec4f(0.0);
  // Complementary triangle windows sum to one; each field is invisible at
  // its reset. New cycle seeds read as suspension entering the focal plane.
  for (var phase = 0u; phase < 2u; phase++) {
    let clock = post.simTime / 4.0 + f32(phase) * 0.5;
    let age = fract(clock);
    let weight = 1.0 - abs(2.0 * age - 1.0);
    if (weight <= 0.001) { continue; }
    let tau = age * 4.0;
    // Midpoint backtrace also follows changing waves and curved streamlines.
    // A current-time Euler projection adds tau * dv/dt to apparent velocity,
    // which can move dust sideways relative to matter near a slow-flow node.
    let back = postFlowAt(wp - velocity * (tau * 0.5), post.simTime - tau * 0.5) * tau;
    let cycle = floor(clock) + f32(phase) * 131.0;
    var field = microGrain(cam * 0.72 + delta - back * 0.72, 0.055, ppu, 0.0, 0.72, cycle) * (1.0 - 0.6 * mud);
    field += microGrain(wp - back, 0.035, ppu, 1.0, 1.0, cycle);
    field += microGrain(wp - back, 0.008, ppu, 2.0, 1.0, cycle);
    grains += field * weight;
  }
  let behind = reveal / (1.0 + 24.0 * max(hdr.r, max(hdr.g, hdr.b)));
  // relief: in-focus specks have sharp edges, lit on the side toward the light; soft defocus has none
  let emboss = -dot(vec2f(dpdx(grains.a), dpdy(grains.a)), TO_LIGHT);
  return max(vec3f(0.0), c * (1.0 - grains.a * behind) + (grains.rgb * lit + vec3f(0.006, 0.0065, 0.007) * emboss) * behind);
}

// One channel of microNoise's periodic value noise, for a quarter of the hashing.
fn valueNoise(p: vec2f, period: vec2f) -> f32 {
  let cell = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  let a = cell - period * floor(cell / period);
  let b = (cell + 1.0) - period * floor((cell + 1.0) / period);
  return mix(mix(hash12(a), hash12(vec2f(b.x, a.y)), u.x), mix(hash12(vec2f(a.x, b.y)), hash12(b), u.x), u.y);
}

// ------------------------------------------------------------ optics
// What a camera on a microscope adds to the specimen. Except for the murk in the water these are
// fixed to the screen, so they stay put as the view pans. post.optics scales them all; 0 is bare.

// The shallow focus (lensScene): how far from the focal plane a point may lie (in a storm's rms wave heights, seen at
// DOF_PPU pixels a unit) and still be sharp, and from how far it is wholly soft; and how far the field curves away from
// the plane at the rim of the eyepiece's field (the round field stop the frame lies in, its corners at the stop:
// opticsMain), as the square of the way out to it (a lens's field curvature). The more the view is magnified the shallower the
// focus, as much as the waves' rise across the view shrinks (a view smaller than a ripple sees a slope of it), so the
// view shows about as much of it soft at every zoom: calm water a gentle tilt to the plane that drifts as the ripples
// pass, a storm a narrow band in focus sweeping over the view.
const DOF_PPU = 200.0;
const DOF_SHARP = 0.06;
const DOF_SOFT = 0.22;
const DOF_CURVE = 0.15;
// The objective's image at uv; q is the offset from the optical axis in half-heights, wp the world point, dh how much
// higher the sea's waves lift the water over it than over the view's middle (Surface.height's). Lateral chromatic
// aberration pulls red and blue apart toward the rim of the field. Near the rim the image softens (field curvature)
// and, at high magnification, the shallow focus loses whatever lies above or below the focal plane there. The water
// over the pool is deeper under a wave's crest and shallower under its trough, and the image passing through more or
// less water is focused nearer or further (water bends it): the microscopist keeps the middle of the view in focus, so
// as the waves pass over, what lies under the crests and troughs away from it goes soft and comes back. Its alpha: how
// far the image is spread there, in pixels (lookScene softens the look's edges by it).
fn lensScene(uv: vec2f, q: vec2f, wp: vec2f, pos: vec2f, k: f32, dh: f32) -> vec4f {
  // how far out toward the rim of the field the point lies (squared): the frame is a crop of the eyepiece's round
  // field, its corners at the field's rim whatever its shape, so a wide screen's sides lie far out and a phone's near
  // the axis, and every screen's fringes and softening grow alike toward its corners (measured in half-heights
  // instead, a wide screen's sides were wholly soft and a near-square or phone's barely touched)
  let fr2 = dot(q, q) / (sqr(post.res.x / post.res.y) + 1.0);
  let px = k * post.res.y / 1000.0 / post.res;
  let ca = q * fr2 * 0.35 * px;
  var c = vec3f(scene(uv + ca).r, scene(uv).g, scene(uv - ca).b);
  // (Focus blur Off, dof 0: no softening at all, the rim's either)
  let rim = select(0.0, smoothstep(0.55, 1.0, fr2), post.look[3].x > 0.0);
  var blur = rim * 1.5;
  var spread = 0.0;
  var deep = 0.0; // a grain blurred deep in its pile: its order (fsStone's alpha), past which taps are in front of it
  var bare = 1.0; // how much of the pixel the living leave to what lies beneath them
  let start = max(80.0, 2.0 * max(post.res.x / post.world.x, post.res.y / post.world.y));
  // (with the look's shallow focus, not only toward the rim: whatever lies above or below the plane softens; toward
  // the corners somewhat more, but never so much that the field's outer part is lost)
  let shallow = max(0.6 * rim, post.look[3].x);
  if (shallow > 0.0 && post.ppu > start) {
    // out of the focal plane by the waves (dh), and further toward the rim, where the field curves away from it: in
    // the middle a point is sharp unless a wave lifts it well off the middle's level, at the rim only on it
    // (the look's dof scales the blur the curvature alone gives, waves what the waves add to it)
    let curve = DOF_CURVE * fr2;
    let edge = smoothstep(DOF_SHARP, DOF_SOFT, curve);
    let wave = smoothstep(DOF_SHARP, DOF_SOFT, abs(dh) * post.ppu / DOF_PPU + curve) - edge;
    let near = smoothstep(start, start * 4.0, post.ppu);
    blur += (shallow * edge + post.look[3].z * wave) * near * 4.5;
    // bare stone lies on the floor, the top of its pile near where the cells swim and the rest deeper: far thinner
    // than a grain is what a microscope holds in focus, so the grains on top are sharp and those under them soft,
    // the more the deeper, by the grain's cobble's place in the pile (fsStoneLit: stoneTex holds it here)
    let st = vec2f(textureDimensions(stoneTex));
    let pq = textureLoad(stoneTex, vec2i(clamp(uv * st, vec2f(0.0), st - 1.0)), 0);
    let sa = pq.a;
    // (only the stone and what lies on it take it: the living keep the wave's and the rim's blur alone, as over water;
    // silt and husks, through which the stone shows (overCells), and the trails a moving cell leaves in the scene (the
    // last frames' image carried over, which the living's own layer does not hold), blur with the grain beneath:
    // fsStoneLit leaves how much of the pixel the living cover beside its place in the pile)
    bare = 1.0 - pq.r;
    if (sa > 1.0 && bare > 0.0) {
      let below = 1.0 - clamp((sa - 1.27) / 0.49, 0.0, 1.0); // cobbleZ runs 0.27 to 0.76; a framboid's and the selected grain's lie on top
      let pileBlur = post.look[3].x * smoothstep(0.2, 0.8, below) * smoothstep(start, start * 2.5, post.ppu) * 9.6;
      blur += pileBlur;
      if (pileBlur > 0.5) { deep = sa; }
    }
  }
  if (blur * k > 0.3) {
    // eight taps on a disc, turned at random per pixel; the sensor's grain hides the pattern (twelve for a wide blur,
    // deep in a pile); deep in a pile, none from a grain lying higher or from the living, which are in focus in front
    // of what blurs (gathered, a cell's light spread over the stone round it as a wide speckled fringe), and only the
    // share of the pixel the living leave bare takes the blur, so a cell's edge over a pile is as it is over water
    let turn = hash12(pos) * TAU;
    let n = select(8, 12, blur * k > 3.0);
    var b = vec3f(0.0);
    var wsum = 0.0;
    for (var t = 0; t < n; t++) {
      let a = turn + f32(t) * 2.39996;
      let tq = uv + vec2f(cos(a), sin(a)) * sqrt((f32(t) + 0.5) / f32(n)) * blur * px;
      let s = textureSampleLevel(src, samp, tq, 0.0);
      // (none from any pixel the living are drawn on, however little of it they cover: weighed by what they leave bare,
      // a cell's antialiased edge, where its bright hairline lies, was gathered and scattered over the stone about it as
      // speckles in its color; silt, husks and fading calcified grains gather with their own layer while rejecting solid living)
      var w = 1.0;
      if (deep > 0.0) {
        let o = textureSampleLevel(stoneTex, samp, tq, 0.0);
        let rLim = select(1.0 - bare + 0.02, 0.004, bare >= 0.996);
        w = select(1.0, 0.0, o.r > rLim || o.a > deep + 0.02);
      }
      b += s.rgb / max(1.0, s.a) * w;
      wsum += w;
    }
    if (wsum > 0.0) {
      let m = smoothstep(0.3, 1.5, blur * k) * select(1.0, bare, deep > 0.0);
      c = mix(c, b / wsum, m);
      spread = m * blur * k * post.res.y / 1000.0;
    }
  }
  return vec4f(c, spread);
}

// What the eyepiece does to each pixel of the main view, which only the frame's size, the optics (post.optics) and the
// look's iris change, so it is worked out only when they do (Engine opticsKey), not every frame at every pixel (the dust's
// nine cells and the iris's angle cost an M1 0.4 ms of the composite): x the iris's faint blue rim, y how much light the
// round field stop passes (clipping the camera frame's corners), z the dust on the optics.
@group(0) @binding(25) var opticsW: texture_storage_2d<rgba32float, write>;
@group(0) @binding(26) var opticsTex: texture_2d<f32>;
@compute @workgroup_size(8, 8) fn opticsMain(@builtin(global_invocation_id) g: vec3u) {
  if (any(g.xy >= textureDimensions(opticsW))) { return; }
  let k = post.optics;
  let q = (vec2f(g.xy) + 0.5 - post.res * 0.5) / (post.res.y * 0.5);
  let corner = length(vec2f(post.res.x / post.res.y, 1.0));
  var fq = length(q);
  let iris = post.look[3].y;
  var rim = 0.0;
  if (iris > 0.0) {
    // a field diaphragm of nine blades, closed a little, its edge in focus: a polygon with a faint blue rim
    let seg = TAU / 9.0;
    let th = atan2z(q.y, q.x) + 0.31;
    fq = mix(fq, fq / (cos(seg * 0.5) / cos(th - seg * (floor(th / seg) + 0.5))) / mix(1.0, 0.86, iris), iris);
    rim = iris * k * exp(-sqr((fq - corner * 0.84) * 30.0));
  }
  let stop = mix(1.0, 1.0 - 0.85 * smoothstep(corner * 0.78, corner * 1.02, fq), k);
  var dust = 0.0;
  if (k > 0.0) { dust = opticDust(q) * k; }
  textureStore(opticsW, g.xy, vec4f(rim, stop, dust, 0.0));
}
// Dust on the optics, far out of focus: soft discs, each with a brighter diffraction rim.
fn opticDust(q: vec2f) -> f32 {
  // only out toward the edge of the field, where the eyepiece's dust is in the light path
  let edge = smoothstep(1.1, 1.9, length(q));
  if (edge <= 0.0) { return 0.0; }
  let g = q * 2.2;
  let base = floor(g);
  var dust = 0.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let cell = base + vec2f(f32(x), f32(y));
      let h = microHash(cell + 41.0);
      if (h.w < 0.55) { continue; }
      let d = length(g - cell - h.xy) / mix(0.15, 0.5, h.z);
      dust += (1.0 - smoothstep(0.75, 1.0, d)) * (0.4 + 0.6 * smoothstep(0.4, 0.92, d)) * mix(0.4, 1.0, h.y);
    }
  }
  return dust * edge;
}

// Clouds of fine mud suspended in the water below the cells, in three layers (MUD_*, MICRO_FNS): near, middle and far,
// each deeper and further out of focus, above pondMicro's soft plane. Each pans at its MUD_DEPTH of the focal plane's
// speed, so as the view pans they slide over one another; a zoom moves none of them (Post.murk). The currents carry
// and shear them all; each generation gathers out of a blur, sharpens and dissolves again while the next gathers
// elsewhere (two crossfaded generations, as in pondMicro). delta is the world offset from the view's center; the
// cameras the layers are drawn from (lc0..2: Engine._murkCam); px the world's size of a sample. A layer's flocs finer
// than its blur, or than a few samples (they would alias, shimmering as the view zooms: three, two for the near layer,
// whose edges are drawn at the full resolution), fade to their mean, and what is left is scaled back up to the full
// spread, so a layer covers as much at every zoom. murkDensity gives a generation's density in a layer (px there: the
// finest flocs it keeps); murkEdge makes its flocs of it.
fn murkDensity(lc: vec2f, delta: vec2f, back: vec2f, depth: f32, cellW: f32, blur: f32, px: f32, seed: vec2f) -> f32 {
  let world = post.world * depth;
  let cells = max(vec2f(1.0), round(world / cellW));
  let size = min(world.x / cells.x, world.y / cells.y) / vec4f(1.0, 3.0, 9.0, 27.0);
  let lam = max(blur, px);
  let w = vec4f(0.4, 0.3, 0.2, 0.1) * smoothstep(vec4f(lam), vec4f(2.0 * lam), size);
  var u = (lc * depth + delta - back * depth) / world * cells + seed;
  // bent a little, so the lattice the noise is made on never shows
  u += 0.35 * vec2f(valueNoise(u + 3.1, cells), valueNoise(u + 7.7, cells)) - 0.175;
  let n = vec4f(valueNoise(u, cells), valueNoise(u * 3.0, cells * 3.0), valueNoise(u * 9.0, cells * 9.0), valueNoise(u * 27.0, cells * 27.0));
  return 0.5 + dot(n - 0.5, w) * sqrt(0.3 / max(dot(w, w), 0.01));
}
fn murk(cam: vec2f, lc0: vec2f, lc1: vec2f, lc2: vec2f, delta: vec2f, px: f32) -> MurkRaw {
  let velocity = postFlowAt(cam + delta, post.simTime);
  var o: MurkRaw;
  for (var phase = 0u; phase < 2u; phase++) {
    let g = murkGen(phase);
    let back = postFlowAt(cam + delta - velocity * (g.z * 0.5), post.simTime - g.z * 0.5) * g.z;
    let gen = g.x * 2.0 + f32(phase);
    let near = murkDensity(lc0, delta, back, MUD_DEPTH.x, MUD_CELL.x, MUD_BLUR.x, 2.0 * px, vec2f(gen * 7.31, gen * 3.17));
    let mid = murkDensity(lc1, delta, back, MUD_DEPTH.y, MUD_CELL.y, MUD_BLUR.y, 3.0 * px, vec2f(gen * 5.13 + 11.0, gen * 8.71 + 3.0));
    let far = murkDensity(lc2, delta, back, MUD_DEPTH.z, MUD_CELL.z, MUD_BLUR.z, 3.0 * px, vec2f(gen * 2.39 + 29.0, gen * 6.07 + 17.0));
    o.near[phase] = near;
    o.mid += murkEdge(mid, g.y, MUD_EDGE.y, MUD_LEVEL.y);
    o.far += murkEdge(far, g.y, MUD_EDGE.z, MUD_LEVEL.z);
  }
  return o;
}

// The murk's own faint color, layer by layer (display-linear): the near warm, the far through more water, cooler.
fn murkColor(l: vec3f) -> vec3f {
  return vec3f(0.005, 0.0043, 0.0016) * l.x * 0.55 + vec3f(0.0045, 0.004, 0.0015) * l.y * 0.9 + vec3f(0.0026, 0.0029, 0.0025) * l.z * 0.6;
}

// The main view's murk, at a quarter of its resolution: it is soft, and costly per pixel. The near layer's densities
// are kept rather than its flocs, which murkLayers draws from them at the full resolution: their edges stay crisp.
@fragment fn fsMurk(i: VO) -> @location(0) vec4f {
  let o = murk(post.cam, post.murk.xy, post.murk.zw, post.murkB.xy, (i.uv - 0.5) * post.res / post.ppu, 4.0 / post.ppu);
  return vec4f(o.near[0], o.near[1], o.mid, o.far);
}

// The camera's sensor: read noise in the dark, shot noise growing with light, a little of it in
// color. Display space, after the gamma curve.
fn sensor(c: vec3f, pos: vec2f, k: f32) -> vec3f {
  let t = fract(post.time) * 91.7;
  let n = vec3f(hash12(pos + t), hash12(pos.yx + t * 1.37 + 11.3), hash12(pos + t * 0.71 + 27.1)) - 0.5;
  let lum = dot(c, vec3f(0.299, 0.587, 0.114));
  return c + (n.g + (n - n.g) * 0.35) * (0.016 + 0.03 * sqrt(max(lum, 0.0))) * k;
}

// ------------------------------------------------------------ the display (docs/hdr.md)
// The display's headroom: how much brighter than SDR white its brightest is (1 on an SDR display, or while filming).
fn peakWhite() -> f32 { return max(post.display.x, 1.0); }
// The HDR curve (docs/hdr.md, The curve): below HDR_KNEE (display-linear; scene luminance HDR_KNEE_L) an HDR display
// shows what an SDR one does. The look is graded so its brightest things (rims, glints, the sea's focus) reach SDR
// white at scene luminance HDR_WHITE_L (√6, the SDR curve's white): on an HDR display they show at HDR_SPEC of the way
// from the knee to the peak, as SDR-graded highlights are expanded (ITU-R BT.2446's way), and what SDR clipped fills
// the rest, softly, never reaching it.
const HDR_KNEE = 0.6;
const HDR_KNEE_L = ${f((-2.4 + Math.sqrt(2.4 * 2.4 + 4 * 3.6)) / 2)};
const HDR_WHITE_L = ${f(Math.sqrt(6))};
const HDR_SPEC = 0.5;
// The tone curve's luminance (display-linear) for scene luminance l: SDR's (Reinhard's, extended to white at √6), and
// on an HDR display (peak > 1) eased from it into the expanded curve between the knee and SDR's white (smoothstep:
// the two meet at the knee with no change of slope, so no ring shows where a glow's gradient crosses it).
fn toneLum(l: f32, peak: f32) -> f32 {
  let tl = l * (1.0 + l / 6.0) / (1.0 + l);
  if (peak <= 1.0 || l <= HDR_KNEE_L) { return tl; }
  let t = (l - HDR_KNEE_L) / (HDR_WHITE_L - HDR_KNEE_L) * HDR_SPEC / (1.0 - HDR_SPEC);
  let e = HDR_KNEE + (peak - HDR_KNEE) * t / (1.0 + t);
  return mix(tl, e, smoothstep(HDR_KNEE_L, HDR_WHITE_L, l));
}
fn tonemap(hdrIn: vec3f) -> vec3f {
  let peak = peakWhite();
  let l = dot(hdrIn, vec3f(0.2126, 0.7152, 0.0722));
  var c = hdrIn * (toneLum(l, peak) / max(l, 1e-5));
  // (a channel past the peak: the color kept, run toward white as far past it as it is, at the peak's scale)
  let m = max(c.r, max(c.g, c.b)) / peak;
  if (m > 1.0) { c = peak * mix(c / (m * peak), vec3f(1.0), clamp((m - 1.0) * 0.35, 0.0, 1.0)); }
  return c;
}
// How much brighter an HDR display shows scene luminance l than an SDR one: 1 below the knee, up to the peak in the
// highlights. Curves made for SDR (AgX's) are carried into HDR by it.
fn hdrLift(l: f32, peak: f32) -> f32 {
  if (peak <= 1.0) { return 1.0; }
  return max(1.0, toneLum(l, peak) / min(toneLum(l, 1.0), 1.0));
}

${SRGB_WGSL}// A wide gamut's colors (docs/hdr.md, Wide color): the view's colors are made in sRGB, and on a P3 display the most
// saturated reach out toward its edge, as far as post.display.y asks. The colorimetric conversion keeps a color as it
// is; the same numbers read as P3 move each sRGB primary out to P3's (sRGB's gamut stretched onto P3's, nothing out of
// it). Between them by how saturated the color is: greys (where both agree) and pale colors as they are, a cell's
// pure pigment out to the edge. Linear in, linear P3 out.
fn wideGamut(l: vec3f) -> vec3f {
  let p = srgbToP3(l);
  let hi = max(l.r, max(l.g, l.b));
  if (post.display.y <= 0.0 || hi <= 1e-6) { return p; }
  let s = 1.0 - max(min(l.r, min(l.g, l.b)), 0.0) / hi;
  return mix(p, max(l, vec3f(0.0)), post.display.y * smoothstep(0.15, 0.85, s));
}
// The view as the canvas takes it. v: display values after the gamma curve the look grades in (pow 1/2.2), SDR in
// [0, 1], HDR's highlights above 1. An SDR canvas in sRGB takes them as they are (as the page always has); otherwise
// what the browser makes of them in SDR is kept (its sRGB decoding, so SDR's colors show the same) and HDR's
// highlights are the linear light the curves made (v^2.2), then encoded for the canvas (sRGB's curve, extended, in its
// primaries).
fn displayOut(v: vec3f) -> vec3f {
  if (post.display.x <= 1.0 && post.display.z < 0.5) { return v; }
  let lin = select(srgbDecode(v), pow(max(v, vec3f(1.0)), vec3f(2.2)), v > vec3f(1.0));
  if (post.display.z < 0.5) { return select(v, srgbEncode(lin), v > vec3f(1.0)); }
  return srgbEncode(wideGamut(lin));
}

// ------------------------------------------------------------ the look
// What darkfield illumination and the camera make of the specimen (src/look.js; Settings → Display → Microscope).
// post.look, by vec4: [0] rainbow rims (each edge colored by the side it faces), relief (DIC: light and shade along the
// shear), rims (darkfield: edges scatter, flat insides dim), fringe (an achromat's color fringes at edges); [1]
// halation, veil (flare lifting the dark around what is lit), film (AgX's curve in place of tonemap's), grain; [2]
// saturation, density (saturated colors darker, as a dye's), contrast, black (the darks pressed down); [3] shallow
// focus (everywhere, not only toward the rim), iris (a many-bladed field stop).
fn lookL(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }

// The specimen in the scene's light, before the tone curve. uv: where the scene is read (its texture), bl: the
// bloom's wide blur there, ppu and res: that view's pixels per world unit and size, spread: how far the optics spread
// the image there, in pixels (lensScene).
fn lookScene(hdrIn: vec3f, uv: vec2f, bl: vec3f, ppu: f32, res: vec2f, sun: f32, spread: f32) -> vec3f {
  let L0 = post.look[0];
  let L1 = post.look[1];
  var hdr = hdrIn;
  // edges are read a pixel or more apart (rp), so only once cells are several pixels across; they are read from the
  // sharp scene, so where the optics spread the image (out of focus, toward the rim) they fade as a blurred edge's
  // contrast would (as the square of rp over the blur's width, a high-pass's), or what the shallow focus softened
  // would keep crisp outlines, bright on a crest the sea focuses the lamp onto
  let rp = clamp(ppu * 0.012, 0.75, 1.5);
  let near = smoothstep(25.0, 70.0, ppu) * sqr(rp) / (sqr(rp) + sqr(2.0 * spread));
  if (L0.x + L0.y + L0.z + L0.w > 0.0 && near > 0.0) {
    let r = rp / res;
    let sc = scene(uv);
    let a = scene(uv + vec2f(r.x, 0.0));
    let b = scene(uv - vec2f(r.x, 0.0));
    let cu = scene(uv + vec2f(0.0, r.y));
    let cd = scene(uv - vec2f(0.0, r.y));
    let blur = (a + b + cu + cd) * 0.25;
    let hp = sc - blur;
    let la = lookL(a); let lb = lookL(b); let lu = lookL(cu); let ld = lookL(cd);
    let grad = vec2f(la - lb, lu - ld) * 0.5;
    let norm = max(lookL(sc), max(max(la, lb), max(lu, ld))) + 0.03;
    // DIC: an edge facing the light is lit, the far one shaded, as if the specimen were in relief
    let sh = clamp(dot(grad, -TO_LIGHT) / norm, -1.0, 1.0);
    let rel = L0.y * near;
    hdr = hdr * max(0.0, 1.0 + 2.4 * rel * sh) + rel * 0.5 * max(sh, 0.0) * blur;
    // darkfield: light scatters at edges, a flat inside lets it pass. A point of light (a granule: brighter than all
    // four taps about it, little gradient) is no edge: the rims and fringes left it ringed in color and every faint
    // granule lit up, a busy glitter
    let hl = lookL(hp);
    let edgy = 1.0 - smoothstep(0.3, 0.8, max(hl, 0.0) / (abs(hl) + 2.0 * length(grad) + 1e-4));
    let rim = L0.z * near * edgy;
    // (what a membrane scatters is nearly white, a little cool; on the bright side of an edge only, the membrane's,
    // not as a halo over the dark water a few pixels outside it)
    let edge = max(hp, vec3f(0.0));
    hdr = hdr * (1.0 - 0.4 * rim) + rim * 1.4 * mix(edge, vec3f(lookL(edge)) * vec3f(0.9, 1.0, 1.15), 0.35);
    // an achromat's fringes: purple just outside a bright edge, yellow-green just inside
    let fl = hl * edgy;
    hdr += L0.w * near * (max(-fl, 0.0) * vec3f(0.55, 0.12, 1.0) + max(fl, 0.0) * vec3f(0.3, 0.55, 0.0)) * 1.5;
    // rainbow rims (Rheinberg's sector colors): each edge takes a hue from the side it faces, by its own light, so
    // the dark field stays dark
    // (a flat inside's grad is zero, and atan2(0, 0) is NaN on Metal: mixed in at none, it still drew black)
    // (the angle's cosine and sine from grad itself, each sector's by the difference of angles: no atan2 nor cos a pixel)
    let gl = length(grad);
    let cs = select(grad / max(gl, 1e-30), vec2f(1.0, 0.0), all(grad == vec2f(0.0)));
    let c2 = ${f(Math.cos(2.094))}; let s2 = ${f(Math.sin(2.094))};
    let sector = 0.5 + 0.5 * vec3f(cs.x, cs.x * c2 + cs.y * s2, cs.x * c2 - cs.y * s2);
    hdr = mix(hdr, vec3f(lookL(hdr)) * sector * 2.24, L0.x * smoothstep(0.05, 0.6, length(grad) / norm) * near);
  }
  // halation (warm, as light scattered back from a film's base) and veiling flare (the lamp's); in the world's light
  // (sun: sunLook) more of both, the halation golden and the flare warmer, as a brighter lamp would make them
  hdr += bl * (L1.x * mix(vec3f(0.06, 0.016, 0.004), vec3f(0.06, 0.034, 0.009), sun) * (1.0 + SUN_HALO * sun)
    + L1.y * mix(vec3f(0.02, 0.021, 0.024), vec3f(0.024, 0.021, 0.016), sun) * (1.0 + SUN_VEIL * sun));
  return max(hdr, vec3f(0.0));
}

// AgX (Troy Sobotka's; Benjamin Wrensch's fit of its curve): bright colors run toward white, as on film or a sensor,
// rather than staying saturated. Scene-linear in, display-linear out.
fn agx(hdr: vec3f) -> vec3f {
  let m = mat3x3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336,
    0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  let mi = mat3x3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417,
    -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  let lo = -12.47393;
  let hi = 4.026069;
  let x = (clamp(log2(max(m * hdr, vec3f(1e-10))), vec3f(lo), vec3f(hi)) - lo) / (hi - lo);
  let x2 = x * x;
  let x4 = x2 * x2;
  let v = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
  return pow(max(mi * v, vec3f(0.0)), vec3f(2.2));
}
fn lookTone(hdr: vec3f) -> vec3f {
  let f = post.look[1].z;
  if (f <= 0.0) { return tonemap(hdr); }
  // (AgX's curve is made for SDR: on an HDR display its highlights are lifted as tonemap's are, by scene luminance)
  return mix(tonemap(hdr), agx(hdr) * hdrLift(lookL(hdr), peakWhite()), f);
}

// The grade, in display space (after the gamma curve): contrast, the black level, saturation and density, grain. An
// HDR highlight (a channel past 1) is graded as the SDR color of its hue at white, then brought back to its brightness.
fn lookGrade(cIn: vec3f, pos: vec2f) -> vec3f {
  let L2 = post.look[2];
  let hdrScale = max(1.0, max(cIn.r, max(cIn.g, cIn.b)));
  var c = clamp(cIn / hdrScale, vec3f(0.0), vec3f(1.0));
  c = mix(c, c * c * (3.0 - 2.0 * c), L2.z);
  // the darks pressed down in proportion, so what shows in the dark water still shows
  c *= 1.0 - L2.w * 0.6 * (1.0 - smoothstep(0.0, 0.4, lookL(c)));
  let y = lookL(c);
  c = max(vec3f(0.0), y + (c - y) * (1.0 + L2.x));
  let chroma = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  c = clamp(c * (1.0 - L2.y * 0.55 * chroma), vec3f(0.0), vec3f(1.0));
  let grain = post.look[1].w;
  if (grain > 0.0) {
    // film grain: clumped, changing 24 times a second, strongest in the midtones
    let y2 = lookL(c);
    let t = floor(post.time * 24.0);
    let g = pos * 0.6 + vec2f(hash12(vec2f(t, 1.3)), hash12(vec2f(2.7, t))) * 512.0;
    let n = vnoise(g) + 0.5 * vnoise(g * 2.3 + 17.0) - 0.75;
    c += n * grain * 0.09 * (0.2 + 3.0 * y2 * (1.0 - y2));
  }
  return c * hdrScale;
}
// The grade over the water's view: under a full map (the light or heat map) mostly held back, so the map reads true.
fn lookDisplay(cIn: vec3f, pos: vec2f) -> vec3f {
  let maps = select(1.0, 0.3, post.tideVis > 0.5 || post.heatVis > 1.5);
  return mix(cIn, lookGrade(cIn, pos), maps);
}

// The main view's micro-suspension, drawn speck by speck into microTex (MICRO_WGSL) and laid over
// the image here as pondMicro does: behind what is lit, embossed toward the light.
fn pondSpecks(c: vec3f, hdr: vec3f, pos: vec2f, cells: f32, lit: f32) -> vec3f {
  if (!MICRO_SUSPENSION) { return c; }
  let start = max(80.0, 2.0 * max(post.res.x / post.world.x, post.res.y / post.world.y));
  if (post.ppu <= start) { return c; }
  let reveal = smoothstep(start, start * 2.0, post.ppu);
  let last = vec2i(textureDimensions(microTex)) - 1;
  let ip = min(vec2i(pos), last);
  let grains = textureLoad(microTex, ip, 0);
  let ax = textureLoad(microTex, min(ip + vec2i(1, 0), last), 0).a;
  let ay = textureLoad(microTex, min(ip + vec2i(0, 1), last), 0).a;
  // and behind the living (cells: their coverage here), which drift in the water among the specks
  // rather than under them
  let behind = reveal * (1.0 - cells) / (1.0 + 24.0 * max(hdr.r, max(hdr.g, hdr.b)));
  let emboss = -dot(vec2f(ax - grains.a, ay - grains.a), TO_LIGHT);
  return max(vec3f(0.0), c * (1.0 - grains.a * behind) + (grains.rgb * lit + vec3f(0.006, 0.0065, 0.007) * emboss) * behind);
}

// Smooth noise carried by the currents (two generations crossfading, as the murk), so haze drifts
// with the water instead of sliding over it. Two channels, -0.5..0.5, at about scale per world unit.
fn flowNoise(wp: vec2f, scale: f32) -> vec2f {
  var n = vec2f(0.0);
  let flow = postFlowAt(wp, post.simTime);
  for (var phase = 0u; phase < 2u; phase++) {
    let clock = post.simTime / 2.5 + f32(phase) * 0.5;
    let age = fract(clock);
    let back = flow * (age * 2.5);
    let q = (wp - back) * scale + vec2f(fract(floor(clock) * 0.618034 + f32(phase) * 0.37) * 61.0, 3.7);
    n += (vec2f(vnoise(q), vnoise(q + 9.7)) - 0.5) * (1.0 - abs(2.0 * age - 1.0));
  }
  return n;
}

// The grid cell (x, y) wrapped into the world, as an index: every caller reads within a period of it (points wrapped
// into the world first, a few cells about them), so one step wraps it. (Integer % has no instruction on a phone's GPU:
// two a cell read were 40% of the ice's look, its 60-odd reads a pixel; one step halved a Pixel 3's frost, docs/
// performance.md, The ice on a phone.)
fn cellIndex(x: i32, y: i32) -> u32 {
  let g = vec2i(post.world);
  let c = vec2i(x, y);
  let w = select(select(c, c - g, c >= g), c + g, c < vec2i(0));
  return u32(w.y) * u32(g.x) + u32(w.x);
}
// The water's temperature at world point p, bilinear between cell centers, and its gradient.
fn waterCell(x: i32, y: i32) -> f32 { return heatField[cellIndex(x, y)]; }
fn waterAt(p: vec2f) -> vec3f {
  let u = p - 0.5;
  let i = vec2i(floor(u));
  let t = u - floor(u);
  let a = waterCell(i.x, i.y);
  let b = waterCell(i.x + 1, i.y);
  let c = waterCell(i.x, i.y + 1);
  let d = waterCell(i.x + 1, i.y + 1);
  return vec3f(mix(mix(a, b, t.x), mix(c, d, t.x), t.y), mix(b - a, d - c, t.y), mix(c - a, d - b, t.x));
}
// The pool's floor at world point p (docs/catastrophes.md), as the simulation reads it (pondWith): the water's depth
// (below 0 dry) and the floor's slope uphill.
fn gridPost(base: u32, x: i32, y: i32) -> f32 { return heatField[base + cellIndex(x, y)]; }
// (a cubic B-spline, with its slope: the edge drawn smooth, and never below the lowest cell around p, as a cubic
// through the cells (Catmull-Rom) would dip beside steep sides, the ice or dry floor showing at once over a patch
// where the simulation, bilinear, has none; its edge lies within a fraction of a unit of this one)
fn pondPost(p: vec2f) -> vec3f {
  let f = fieldPost(${MAX_CELLS}u, p);
  var e = vec3f(post.pond.x - f.x, f.yz);
  let gl = length(f.yz);
  if (gl > 1e-5) { e.x += edgeSway(p, f.yz / gl, postFlowAt(p, post.simTime) * post.weather.x + dropFlow(p)) * gl; }
  return e;
}
${pondFlowWGSL('post', 'post.simTime', DEFAULT_K)}// a field of the thermal buffer from base, bicubic at p, and its slope
fn fieldPost(base: u32, p: vec2f) -> vec3f {
  let u = p - 0.5;
  let i = vec2i(floor(u));
  let t = u - floor(u);
  let tx = t.x; let ty = t.y;
  let sx = 1.0 - tx; let sy = 1.0 - ty;
  let wx = vec4f(sx * sx * sx, (3.0 * tx - 6.0) * tx * tx + 4.0, ((-3.0 * tx + 3.0) * tx + 3.0) * tx + 1.0, tx * tx * tx) / 6.0;
  let dx = vec4f(-sx * sx, (3.0 * tx - 4.0) * tx, (-3.0 * tx + 2.0) * tx + 1.0, tx * tx) * 0.5;
  let wy = vec4f(sy * sy * sy, (3.0 * ty - 6.0) * ty * ty + 4.0, ((-3.0 * ty + 3.0) * ty + 3.0) * ty + 1.0, ty * ty * ty) / 6.0;
  let dy = vec4f(-sy * sy, (3.0 * ty - 4.0) * ty, (-3.0 * ty + 2.0) * ty + 1.0, ty * ty) * 0.5;
  var h = 0.0; var gx = 0.0; var gy = 0.0;
  for (var j = 0; j < 4; j++) {
    let row = vec4f(gridPost(base, i.x - 1, i.y + j - 1), gridPost(base, i.x, i.y + j - 1), gridPost(base, i.x + 1, i.y + j - 1), gridPost(base, i.x + 2, i.y + j - 1));
    let rv = dot(row, wx);
    h += wy[j] * rv; gx += wy[j] * dot(row, dx); gy += dy[j] * rv;
  }
  return vec3f(h, gx, gy);
}
// A Voronoi tiling's cell point near lattice cell g.
fn vjit(g: vec2f) -> vec2f { return vec2f(hash12(g), hash12(g + 17.3)) * 0.8 + 0.1; }
// The distance from x to the nearest border of a Voronoi tiling (exact, so lines drawn by it keep their width), a
// hash naming the cell x lies in, and the offset from x to that cell's point.
fn vborder(x: vec2f) -> vec4f {
  let n = floor(x);
  let f = x - n;
  var mg = vec2f(0.0); var mr = vec2f(0.0); var md = 8.0;
  for (var j = -1; j <= 1; j++) {
    for (var i = -1; i <= 1; i++) {
      let g = vec2f(f32(i), f32(j));
      let r = g + vjit(n + g) - f;
      let d = dot(r, r);
      if (d < md) { md = d; mr = r; mg = g; }
    }
  }
  md = 8.0;
  for (var j = -2; j <= 2; j++) {
    for (var i = -2; i <= 2; i++) {
      let g = mg + vec2f(f32(i), f32(j));
      let r = g + vjit(n + g) - f;
      if (dot(mr - r, mr - r) > 1e-5) { md = min(md, dot(0.5 * (mr + r), normalize(r - mr))); }
    }
  }
  return vec4f(md, hash12(n + mg + 0.37), mr);
}
// Patterns that tile the world: what the pool's floor and ice draw at a world point looks the same wherever the
// view's wrap puts it. A lattice of about S world units a cell is stretched a little so a whole number of its
// cells (tileN) spans the world, and its cells are named modulo that number.
fn tileN(S: f32) -> vec2f { return max(round(post.world / S), vec2f(1.0)); }
fn wrapL(c: vec2f, n: vec2f) -> vec2f { return c - n * floor(c / n); }
// a lattice cell k already within one period of [0, n), wrapped into it (cheaper than wrapL)
fn wrapStep(k: vec2f, n: vec2f) -> vec2f { return select(select(k, k - n, k >= n), k + n, k < vec2f(0.0)); }
// vnoise(wp * f + o), tiling the world
fn vnoiseT(wp: vec2f, f: f32, o: vec2f) -> f32 {
  let n = tileN(1.0 / f);
  let p = wp * (n / post.world) + o;
  let c = floor(p);
  let t = p - c;
  let w = t * t * (3.0 - 2.0 * t);
  let c0 = wrapL(c, n);
  let c1 = select(c0 + 1.0, vec2f(0.0), c0 + 1.0 >= n);
  return mix(mix(hash12(c0), hash12(vec2f(c1.x, c0.y)), w.x), mix(hash12(vec2f(c0.x, c1.y)), hash12(c1), w.x), w.y);
}
// Value noise summed over three octaves (0..1) at wp * f + o, tiling the world
fn fbm3T(wp: vec2f, f: f32, o: vec2f) -> f32 {
  return vnoiseT(wp, f, o) * 0.5 + vnoiseT(wp, f * 2.03, o * 2.03 + 1.7) * 0.3 + vnoiseT(wp, f * 4.07, o * 4.07 + 3.1) * 0.2;
}
// vborder over cells about S world units across (offset o cells), tiling the world; in world units: x the distance
// to the nearest border, y the cell's hash, zw the offset to its point. (q may be a warped wp, so long as it moves
// with wp across the wrap.)
fn vborderT(q: vec2f, S: f32, o: vec2f) -> vec4f {
  // (at least 3 cells: the search reaches 2 either way, and wrapStep wraps once)
  let N = max(tileN(S), vec2f(3.0));
  let Sv = post.world / N;
  let x = q / Sv + o;
  let n = floor(x);
  let f = x - n;
  let nw = wrapL(n, N);
  var mg = vec2f(0.0); var mr = vec2f(0.0); var md = 8.0;
  for (var j = -1; j <= 1; j++) {
    for (var i = -1; i <= 1; i++) {
      let g = vec2f(f32(i), f32(j));
      let r = g + vjit(wrapStep(nw + g, N)) - f;
      let d = dot(r, r);
      if (d < md) { md = d; mr = r; mg = g; }
    }
  }
  md = 8.0;
  for (var j = -2; j <= 2; j++) {
    for (var i = -2; i <= 2; i++) {
      let g = mg + vec2f(f32(i), f32(j));
      let r = g + vjit(wrapStep(nw + g, N)) - f;
      if (dot(mr - r, mr - r) > 1e-5) { md = min(md, dot(0.5 * (mr + r), normalize(r - mr))); }
    }
  }
  return vec4f(md * 0.5 * (Sv.x + Sv.y), hash12(wrapStep(nw + mg, N) + 0.37), mr * Sv);
}
// Grains on a jittered lattice (s per world unit), present in a share of its cells: each up to rmax lattice cells
// across, irregular; in darkfield a clear grain shows mostly by its rim. xyz: color, w: coverage.
fn specks(wp: vec2f, s0: f32, rmax: f32, ppu: f32, seed: f32, share: f32) -> vec4f {
  let N = tileN(1.0 / s0);
  let s = 0.5 * (N.x / post.world.x + N.y / post.world.y);
  let p = wp * (N / post.world) + seed;
  let cu = floor(p);
  let c = wrapL(cu, N);
  let h = hash12(c + 3.3);
  if (hash12(c + 12.9) > share) { return vec4f(0.0); }
  let o = vec2f(hash12(c + 9.1), hash12(c + 5.7)) * 0.6 + 0.2;
  let r = rmax * (0.3 + 0.7 * hash12(c + 1.9));
  let aa = s / max(ppu, 1e-3);
  let dv = p - cu - o;
  let an = atan2z(dv.y, dv.x);
  let d = length(dv) * (1.0 + 0.1 * sin(2.0 * an + h * 40.0) + 0.08 * sin(3.0 * an + h * 17.0) + 0.05 * sin(5.0 * an + h * 7.0));
  let cov = 1.0 - smoothstep(r - aa, r + aa, d);
  let rim = exp(-sqr((d - r * 0.85) / max(r * 0.14, aa)));
  // quartz and feldspar pale, iron-stained grains ochre, organic flecks dark
  let col = select(select(vec3f(1.0, 0.94, 0.84), vec3f(1.0, 0.72, 0.42), h > 0.6), vec3f(0.5, 0.42, 0.33), h > 0.88);
  return vec4f(col * (0.35 + 1.4 * pow(hash12(c + 7.7), 2.5)) * mix(1.0, 0.55 + 0.9 * rim, step(0.12, r) * step(h, 0.6)), cov);
}
// Diatoms' empty shells in the sediment: long boats of glass, their outline and central rib bright, fine ribs across
// them, here and there.
fn frustules(wp: vec2f, ppu: f32) -> f32 {
  let px = 1.0 / max(ppu, 1e-3);
  let N = tileN(11.0);
  let sp = post.world / N;
  let cu = floor(wp / sp);
  let cell = wrapL(cu, N);
  if (hash12(cell + 21.0) > 0.25) { return 0.0; }
  let ctr = (cu + vjit(cell + 23.0)) * sp;
  let L = 0.8 + 1.4 * hash12(cell + 25.0);
  let W = L * (0.13 + 0.09 * hash12(cell + 27.0));
  let q = rot2(wp - ctr, hash12(cell + 29.0) * 3.1416);
  let u = q.x / L; let w = q.y / W;
  // the valve's outline: pointed at both ends
  let half = sqrt(max(1.0 - u * u, 0.0)) * (0.8 + 0.2 * (1.0 - u * u));
  let e = (abs(w) - half) * W;
  let outline = exp(-sqr(e / max(0.03, 0.9 * px))) * step(abs(u), 1.0);
  let inside = step(abs(w), half) * step(abs(u), 1.0);
  let raphe = exp(-sqr(q.y / max(0.02, 0.8 * px))) * step(abs(u), 0.85) * step(0.07, abs(u));
  let striae = pow(0.5 + 0.5 * cos(q.x * 6.2832 / 0.12), 4.0) * smoothstep(0.08, 0.02, 0.12 * px * 6.0) * inside;
  return (outline + 0.5 * raphe + 0.2 * striae + 0.03 * inside) * smoothstep(3.0, 10.0, ppu);
}
// The lamp's oblique light, as it falls across the floor (unit)
const LAMP_L = vec2f(-0.5524, -0.8336);
// Ice in darkfield (frost & cold probe): translucent hexagonal (Ih) crystal domains with dendritic edges
// coalescing into faceted polycrystalline sheets, plus sparse frazil platelets/stars in near-freezing open water.
const ICE_GS = ${f(ICE_GRAIN)};
const ICE_LEAD = 1.45;
const ICE_SLOPE = 0.1;
const ICE_HEX = 1.0471976; // pi / 3
struct IceSeen { sd: f32, rg: f32, reach: f32, share: f32, grad: vec2f }
${heatAnyWGSL}
fn iceSeen(wp: vec2f) -> IceSeen {
  let f = fieldPost(${ICE_SHOWN}u, wp);
  let g = length(f.yz);
  let gl = max(g, ICE_SLOPE);
  var o: IceSeen;
  o.sd = (0.5 - f.x) / gl;
  o.share = f.x;
  o.rg = gl / max(g, 1e-4);
  o.grad = f.yz / gl;
  // Step ~1.1 units inside the macro edge so small cold-probe blobs and outer dendrite tips both read solid interior.
  let stepIn = clamp(o.sd + 1.1, 0.4, 3.2);
  let q = wp + f.yz / max(g, 0.08) * stepIn - 0.5;
  let i = vec2i(floor(q));
  let t = q - floor(q);
  let behind = mix(mix(gridPost(${ICE_SHOWN}u, i.x, i.y), gridPost(${ICE_SHOWN}u, i.x + 1, i.y), t.x),
                   mix(gridPost(${ICE_SHOWN}u, i.x, i.y + 1), gridPost(${ICE_SHOWN}u, i.x + 1, i.y + 1), t.x), t.y);
  o.reach = smoothstep(0.55, 0.95, behind);
  return o;
}
// Active freezing strength (0..1): frost freezing (weather.z), or cold probe while interior T is supercooled below 0°C.
fn iceGrowth(T: f32) -> f32 {
  let probeFreeze = smoothstep(-0.08, -0.85, T) * smoothstep(1.5, 3.5, post.heat.x) * smoothstep(2.0, 5.0, post.heat.x - T);
  return max(smoothstep(0.0, 0.3, post.weather.z) * smoothstep(3.0, 0.5, T), probeFreeze);
}
fn smax1(a: f32, b: f32, k: f32) -> f32 {
  let h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(a, b, h) + k * h * (1.0 - h);
}
fn smaxG(a: vec3f, b: vec3f, k: f32) -> vec3f {
  let h = clamp(0.5 + 0.5 * (b.x - a.x) / k, 0.0, 1.0);
  return vec3f(mix(a.x, b.x, h) + k * h * (1.0 - h), mix(a.yz, b.yz, h));
}
fn sminG(a: vec3f, b: vec3f, k: f32) -> vec3f {
  let h = clamp(0.5 + 0.5 * (a.x - b.x) / k, 0.0, 1.0);
  return vec3f(mix(a.x, b.x, h) - k * h * (1.0 - h), mix(a.yz, b.yz, h));
}
// Crystal center jitter in [0.18, 0.82] so a 3x3 lattice search captures every active grain.
fn iceJit(c: vec2f) -> vec2f { return vec2f(hash12(c + 31.0), hash12(c + 48.3)) * 0.64 + 0.18; }
fn iceShare(axPack: f32) -> f32 { return min(fract(axPack) * 2.0, 1.0); }
fn iceAxis(id: f32, axPack: f32) -> vec2f {
  let a = id * 6.2831853 + floor(axPack) * ICE_HEX;
  return vec2f(cos(a), sin(a));
}
// Evaluate one 60° secondary crystal blade j along a dendrite trunk (plus sculpted 60° tertiary leaflets up close).
fn iceBranch(j: f32, u0: f32, t: f32, S2: f32, sv: f32, vs: f32, si: f32, F: f32, id: f32, envReach: f32, coalesce: f32, melt: f32, brTipK: f32, microLod: f32) -> vec4f {
  let sideTag = select(0.0, 0.53, vs < 0.0);
  let bhSym = hash12(vec2f(j, si * 7.13 + id * 31.7));
  let bhSide = hash12(vec2f(j + 19.3, si * 11.7 + id * 43.1 + sideTag));
  let bh = mix(bhSide, bhSym, 0.45);
  // Dominant side-blades reach across to interlock with adjacent fronds & enclose angular brine pockets as coalesce rises
  let maxL = select((0.38 + 0.62 * bh) * (0.68 + 0.30 * coalesce) * F * 1.1547, 0.02, bh < 0.10);
  let blen = min(envReach * (0.72 + 0.56 * bh), maxL) * mix(1.0, 0.52, melt);
  if (blen < 0.014) { return vec4f(-0.25, 0.0, 0.0, 0.0); }

  let bx = (u0 - j * S2) * 0.866025;
  let abx = abs(bx);
  let sbx = select(-1.0, 1.0, bx >= 0.0);
  let rem = blen - t;
  let remPos = max(rem, 0.0);
  // Faceted crystal leaf blade: broader belly, crisp 60° spearhead tip, widening smoothly during coalescence to seal gaps
  var brW = 0.007 + 0.145 * min(remPos, 0.24) + 0.024 * remPos + 0.17 * coalesce * coalesce;
  brW *= 0.84 + 0.16 * smoothstep(0.01, 0.06, t);
  let dWall_du = -sbx * 0.866025;
  let dWall_dv = sbx * 0.5 * sv;
  let dTip_dv = -0.78 * 1.1547 * sv;
  var cand = sminG(vec3f(rem * 0.78, 0.0, dTip_dv), vec3f(brW - abx, dWall_du, dWall_dv), brTipK);

  // Sculpted 60° tertiary crystal leaflets along larger secondary blades at close zoom (450x-850x)
  if (microLod > 0.001 && remPos > 0.03 && t > 0.035 && abx < 0.08 && abs(cand.x) < 0.055) {
    let S3 = 0.048;
    let t3 = abx * 1.1547;
    let s3Origin = t - 0.57735 * abx;
    let k3 = round(s3Origin / S3);
    let h3 = hash12(vec2f(k3, j * 13.7 + si * 3.1 + id * 17.3));
    let taper3 = smoothstep(0.03, 0.11, remPos) * smoothstep(0.035, 0.095, t);
    let len3 = min(remPos * 0.38, (0.020 + 0.042 * h3) * microLod) * taper3;
    if (len3 > 0.007 && h3 > 0.24) {
      let bx3 = (s3Origin - k3 * S3) * 0.866025;
      let rem3 = len3 - t3;
      let w3 = 0.0055 + 0.17 * max(rem3, 0.0);
      let d3 = min(rem3 * 0.82, w3 - abs(bx3));
      if (d3 > cand.x - 0.016) {
        let sb3 = select(-1.0, 1.0, bx3 >= 0.0);
        let g3u = -sb3 * 0.866025 * (-0.57735 * sbx * 0.866025);
        let g3v = -0.82 * 1.1547 * (sbx * 0.5 * sv);
        cand = smaxG(cand, vec3f(d3, g3u, g3v), 0.007);
      }
    }
  }
  let bs = exp(-sqr(bx / mix(0.006, 0.014, coalesce))) * smoothstep(-0.003, 0.035, rem) * smoothstep(0.015, 0.05, t) * 0.65;
  return vec4f(cand, bs);
}
// One feathery dendritic ice frond (trunk index si, signed lateral offset vs, longitudinal u) and its lush 60°
// secondary crystal blades. Returns vec4f(sd, d_du, d_dv, spine).
fn iceFrond(u: f32, vsIn: f32, si: f32, F: f32, id: f32, S2: f32, sd: f32, wD: f32, melt: f32, microLod: f32, farMode: bool) -> vec4f {
  let fh = hash12(vec2f(si, id * 5.3 + 1.17));
  let stemShift = (hash12(vec2f(si, id * 9.7 + 3.1)) - 0.5) * 0.28 * F;
  let vs = vsIn - stemShift;
  let av = abs(vs);
  let Ls = ICE_LEAD * mix(1.0, 0.72, melt) * select(0.22 + 0.78 * fh * fh, 0.08, fh < 0.11);
  let z = Ls * wD - sd;
  if (z < -0.14 || av > 0.85 * F) { return vec4f(-0.25, 0.0, 0.0, 0.0); }

  // Progressive coalescence behind the macro front: fronds widen & bridge into pinched brine pockets before solidifying
  let coalesce = smoothstep(-0.30, 0.56, -sd);
  let zPos = max(z, 0.0);
  let halfW = mix(0.011, 0.034, melt) * sqrt(zPos + 0.001) + 0.032 * zPos + 0.24 * coalesce * coalesce;
  let sv = select(-1.0, 1.0, vs >= 0.0);
  let trunk = sminG(vec3f(z * 0.58, 0.0, 0.0), vec3f(halfW - av, 0.0, -sv), mix(0.008, 0.062, melt));
  var spine = exp(-sqr(vs / mix(0.008, 0.018, coalesce))) * smoothstep(-0.005, 0.05, z) * (1.0 - 0.78 * coalesce);

  let brStart = z - 0.03;
  if (brStart <= -0.06 || av > 0.78 * F) { return vec4f(trunk, spine); }

  let t = av * 1.1547;
  let u0 = u - 0.57735 * av;
  let bq = u0 / S2;
  let jNear = round(bq);
  let brOff = bq - jNear;
  let envReach = max(brStart, 0.0) * (0.68 + 0.42 * coalesce);
  let fillet = mix(0.012, 0.065, melt);
  let brTipK = mix(0.006, 0.044, melt);

  // Evaluate nearest branch first; only evaluate adjacent branch near the midpoint (cuts branch ALU by ~60% with zero cuts!)
  let b0 = iceBranch(jNear, u0, t, S2, sv, vs, si, F, id, envReach, coalesce, melt, brTipK, microLod);
  var bestBr = b0.xyz;
  var brSpine = b0.w;
  if (!farMode && abs(brOff) > 0.24 && bestBr.x < 0.045) {
    let jNext = jNear + select(-1.0, 1.0, brOff > 0.0);
    let b1 = iceBranch(jNext, u0, t, S2, sv, vs, si, F, id, envReach, coalesce, melt, brTipK, microLod);
    bestBr = smaxG(bestBr, b1.xyz, mix(0.008, 0.025, melt));
    brSpine = max(brSpine, b1.w);
  }
  let merged = smaxG(trunk, bestBr, fillet);
  return vec4f(merged, max(spine, brSpine * (1.0 - 0.78 * coalesce)));
}
// Full clip-free dendritic crystal field for one grain in world space: vec4f(signedDist, gradX, gradY, spineGlow).
fn iceDendrite(u: f32, v: f32, id: f32, ax: vec2f, pp: vec2f, sd: f32, wD: f32, melt: f32, microLod: f32, farMode: bool) -> vec4f {
  let F = 0.44 + 0.24 * hash12(vec2f(id, 7.0));
  let S2 = 0.090 + 0.040 * hash12(vec2f(id, 5.0));
  let fq = v / F + hash12(vec2f(id, 8.0));
  let siNear = round(fq);
  let off = fq - siNear;
  let f0 = iceFrond(u, off * F, siNear, F, id, S2, sd, wD, melt, microLod, farMode);
  // At far zoom (fit), skip the distant neighbor trunk when clearly on the primary trunk
  if (farMode && abs(off) < 0.26 && f0.x > 0.03) {
    return vec4f(f0.x, f0.y * ax + f0.z * pp, f0.w);
  }
  let siNext = siNear + select(-1.0, 1.0, off > 0.0);
  let f1 = iceFrond(u, (fq - siNext) * F, siNext, F, id, S2, sd, wD, melt, microLod, farMode);
  let m = smaxG(f0.xyz, f1.xyz, mix(0.016, 0.068, melt));
  let gw = m.y * ax + m.z * pp;
  return vec4f(m.x, gw, max(f0.w, f1.w));
}
// Crisp darkfield micro-bubble / elongated air-tubule inclusion trapped in solidifying ice.
fn iceMicroBubble(d: vec2f, r: f32, elong: f32, ax: vec2f, pp: vec2f, px: f32, L: vec2f) -> vec3f {
  let lu = dot(d, ax) / (1.0 + elong);
  let lv = dot(d, pp);
  let q = vec2f(lu, lv);
  let l = length(q);
  let sd = l - r;
  let rw = max(0.09 * r, 0.65 * px);
  let fade = smoothstep(0.7 * px, 2.2 * px, r);
  if (fade <= 0.0 || abs(sd) > 3.5 * rw + 0.4 * r) { return vec3f(0.0); }
  let nrm = dirz(lu * ax / (1.0 + elong) + lv * pp);
  let lit = dot(nrm, L);
  let rim = exp(-sqr(sd / rw)) * (0.26 + 1.08 * smoothstep(-0.25, 0.85, lit) + 0.25 * smoothstep(0.25, 0.9, -lit));
  let glintD = length(q - vec2f(dot(L, ax), dot(L, pp)) * r * 0.42);
  let glint = exp(-sqr(glintD / max(0.16 * r, 0.7 * px))) * 0.68;
  let ca = 0.08 * smoothstep(160.0, 500.0, 1.0 / max(px, 1e-4));
  let col = vec3f(0.84 - ca * lit, 0.92, 1.0 + ca * lit);
  return col * (0.11 * rim + 0.08 * glint) * fade;
}
// (iceRes: the resolution fsIce draws at against the view's, each way; sub-pixel lines soften cleanly when < 1)
var<private> iceRes: f32 = 1.0;
// Returns vec4f(scatteredLight.rgb, iceCoverage) so iceOver can cleanly mask floating frazil crystals behind ice.
fn iceLook(wp: vec2f, ic: IceSeen, ppu: f32, grow: f32, melt: f32) -> vec4f {
  let effPpu = ppu * iceRes;
  let px = 1.0 / max(effPpu, 1e-3);
  let sd = ic.sd;
  let reach = ic.reach;
  let maxLead = ICE_LEAD * mix(1.0, 0.72, melt);
  if (sd > maxLead * reach + 0.14 + 3.0 * px) { return vec4f(0.0); }

  let N = max(tileN(ICE_GS), vec2f(3.0));
  let Sv = post.world / N;
  let near = 1.18 * min(Sv.x, Sv.y);
  let c0 = floor(wp / Sv);

  // Pass 1 (front zone only): continuous dendritic crystal height field with exact analytical gradients.
  var dVal = -1e3;
  var dGrad = ic.grad;
  var spine1 = 0.0;
  var maxW = 0.0;
  var hasDend = false;

  if (sd > -1.05 && reach > 0.002) {
    let farMode = effPpu < 42.0;
    let microLod = smoothstep(120.0, 340.0, effPpu) * (1.0 - melt);
    let hasGrad = dot(ic.grad, ic.grad) > 0.06;
    let gUnit = dirz(ic.grad);

    for (var k = 0; k < 9; k++) {
      let m = select(k - 1 + select(0, 1, k > 4), 4, k == 0);
      let cu = c0 + vec2f(f32(m % 3 - 1), f32(m / 3 - 1));
      let cell = wrapL(cu, N);
      let axPack = heatField[${ICE_AXES}u + u32(cell.y * N.x + cell.x)];
      let grainShare = iceShare(axPack);
      if (grainShare <= 0.02) { continue; }
      let ctr = (cu + iceJit(cell)) * Sv;
      let d = wp - ctr;
      let dl2 = dot(d, d);
      if (dl2 >= near * near) { continue; }
      let radEnv = smoothstep(0.99 * near, 0.68 * near, sqrt(dl2));
      let wD = smoothstep(0.02, 0.42, grainShare) * reach * radEnv;
      if (maxLead * wD - sd < -0.09) { continue; }
      let id = hash12(cell + 0.37);
      let ax = iceAxis(id, axPack);
      let pp = vec2f(-ax.y, ax.x);
      let alignW = select(1.0, smoothstep(0.38, 0.72, abs(dot(ax, gUnit))), hasGrad);
      let wDa = wD * alignW;
      let maxHi = maxLead * wDa - sd;
      if (maxHi < -0.09) { continue; }
      let gW = smoothstep(0.0, 0.24, wDa);
      maxW = max(maxW, gW);
      if (hasDend && maxHi < dVal - 0.06 && sd > 0.05) { continue; }
      let dend = iceDendrite(dot(d, ax), dot(d, pp), id, ax, pp, sd, wDa, melt, microLod, farMode);
      let hi = mix(-sd - 0.68, dend.x, gW);
      let ghi = mix(ic.grad, dend.yz, gW);
      let spI = dend.w * gW;
      if (!hasDend) {
        dVal = hi; dGrad = ghi; spine1 = spI; hasDend = true;
      } else if (hi > dVal - 0.036) {
        let kGrain = 0.022;
        let bh = clamp(0.5 + 0.5 * (hi - dVal) / kGrain, 0.0, 1.0);
        dVal = mix(dVal, hi, bh) + kGrain * bh * (1.0 - bh);
        dGrad = mix(dGrad, ghi, bh);
        spine1 = mix(spine1, spI, bh);
      }
    }
  }

  let coreW = maxW * reach;
  let corePert = select(0.0, (vnoiseT(wp, 1.6, vec2f(3.1, 7.9)) - 0.5) * 0.22 * (1.0 - 0.55 * melt) * coreW, coreW > 0.001);
  let core = vec3f(-sd - mix(0.62, 0.14, melt) * coreW + corePert, ic.grad);
  let mergedH = select(core, smaxG(vec3f(dVal, dGrad), core, mix(0.08, 0.16, melt)), hasDend);

  let ed = mergedH.x / max(length(mergedH.yz), 0.35 / max(ic.rg, 1.0));
  if (ed < -0.04 - 3.0 * px) { return vec4f(0.0); }

  let iceCov = smoothstep(-0.65 * px, 0.65 * px, ed);
  let oblique = dot(-dirz(mergedH.yz), LAMP_L);
  let solidDepth = max(-sd, 0.0) + max(ed, 0.0) * 0.25;
  let fresh = 1.0 - smoothstep(0.24, mix(1.05, 1.50, grow) * (1.0 - 0.28 * melt), solidDepth);

  // Pass 2 (ice pixels only): trig-free Laguerre polycrystalline domains with closed-form seam distance.
  let wNoiseX = vnoiseT(wp, 0.55, vec2f(0.0));
  let wNoiseY = vnoiseT(wp, 0.55, vec2f(5.3, 2.1));
  let wpW = wp + (vec2f(wNoiseX, wNoiseY) - 0.5) * 0.14 * ICE_GS;
  var d1 = 1e9; var d2 = 1e9;
  var ctr1 = vec2f(0.0); var ctr2 = vec2f(0.0);
  var cell1 = vec2f(0.0); var cell2 = vec2f(0.0);
  var id1 = 0.0;
  let biasScale = 0.26 * ICE_GS * ICE_GS;

  for (var ky = -1; ky <= 1; ky++) {
    for (var kx = -1; kx <= 1; kx++) {
      let cu = c0 + vec2f(f32(kx), f32(ky));
      let cell = wrapL(cu, N);
      let ctr = (cu + iceJit(cell)) * Sv;
      let dW = wpW - ctr;
      let id = hash12(cell + 0.37);
      let dm = dot(dW, dW) - (fract(id * 17.31) - 0.5) * biasScale;
      if (dm < d1) {
        d2 = d1; ctr2 = ctr1; cell2 = cell1;
        d1 = dm; ctr1 = ctr; cell1 = cell; id1 = id;
      } else if (dm < d2) {
        d2 = dm; ctr2 = ctr; cell2 = cell;
      }
    }
  }
  let axPack1 = heatField[${ICE_AXES}u + u32(cell1.y * N.x + cell1.x)];
  let axPack2 = heatField[${ICE_AXES}u + u32(cell2.y * N.x + cell2.x)];
  let share1 = iceShare(axPack1);
  let share2 = iceShare(axPack2);
  let ax1 = iceAxis(id1, axPack1);
  let pp1 = vec2f(-ax1.y, ax1.x);

  var c = vec3f(0.0);
  let dCtr = wp - ctr1;
  let bodyMask = iceCov * smoothstep(-0.004, 0.035, ed);
  let deltaC = ctr2 - ctr1;
  let deltaLen = max(length(deltaC), 1e-4);
  let seamDist = max(d2 - d1, 0.0) / (2.0 * deltaLen);
  let seamLit = dot(deltaC / deltaLen, LAMP_L);
  let bothSolid = smoothstep(0.18, 0.65, -sd) * smoothstep(0.25, 0.65, min(share1, share2)) * iceCov;

  // Translucent polycrystalline interior with subtle multi-scale cloudy haze
  if (bodyMask > 0.001) {
    let grainW = 0.35 + 0.65 * smoothstep(3.0, 14.0, ICE_GS * ppu);
    let grainTilt = vec2f(hash12(vec2f(id1, 11.0)), hash12(vec2f(id1, 12.0))) - 0.5;
    let tiltLit = clamp(0.45 + 1.55 * dot(grainTilt, LAMP_L) + 0.35 * (hash12(vec2f(id1, 14.0)) - 0.5), 0.14, 1.75);
    let facetGrad = clamp(1.0 + dot(dCtr / ICE_GS, grainTilt) * 0.55, 0.65, 1.4);
    let grainShade = mix(0.88, clamp(mix(0.86, tiltLit * facetGrad, 0.34), 0.68, 1.24), grainW);
    let coolShift = (hash12(vec2f(id1, 15.7)) - 0.5) * 0.14;
    let glassTint = vec3f(0.0026 + coolShift * 0.0008, 0.0038, 0.0056 - coolShift * 0.0010);
    c += glassTint * grainShade * (0.86 + 0.28 * wNoiseX) * bodyMask * mix(1.0, 0.45, fresh);

    // Fold-free domain-warped cloudiness (warp amp < 0.33 / f keeps det(J) > 0 everywhere)
    let wpH = wp + vec2f(wNoiseY - 0.5, 0.5 - wNoiseX) * 0.48;
    let cloudMacro = fbm3T(wpH, 0.24, vec2f(11.3, 4.7));
    let wpWisp = wpH + vec2f(cloudMacro - 0.5, wNoiseX - 0.5) * 0.34;
    let wispA = vnoiseT(wpWisp, 0.85, vec2f(23.1, 14.9));
    let wispB = mix(0.5, vnoiseT(wpWisp, 1.85, vec2f(41.7, 9.3)), smoothstep(8.0, 32.0, effPpu));
    // Fine frosty grain, LOD-faded toward its mean (0.5) at far zoom to prevent shimmer or brightness shift
    let fineLod = smoothstep(22.0, 95.0, effPpu);
    var microGrain = 0.5;
    if (fineLod > 0.001) {
      let g1 = vnoiseT(wpWisp, 3.8, vec2f(17.9, 53.2));
      let g2Lod = smoothstep(70.0, 210.0, effPpu);
      var g2 = 0.5;
      if (g2Lod > 0.001) { g2 = vnoiseT(wpWisp, 9.5, vec2f(63.4, 7.1)); }
      microGrain = mix(0.5, g1 * 0.62 + mix(0.5, g2, g2Lod) * 0.38, fineLod);
    }
    let cloudPatch = sqr(smoothstep(0.24, 0.84, cloudMacro * 0.42 + wispA * 0.26 + wispB * 0.18 + microGrain * 0.14));
    let fineTex = 0.58 + 0.84 * smoothstep(0.26, 0.80, wispB * 0.55 + microGrain * 0.45);
    let grainCloud = mix(1.0, 0.92 + 0.16 * hash12(vec2f(id1, 18.3)), grainW);
    let seamFrost = exp(-seamDist / 0.15) * bothSolid * 0.15 * (0.30 + 0.95 * wispA * fineTex);
    let hazeEnv = bodyMask * mix(0.14, 1.0, smoothstep(-0.08, 0.72, -sd)) * mix(1.0, 0.78, melt);
    let hazeDens = (0.18 + (1.02 * cloudPatch + 0.40 * smoothstep(0.32, 0.84, wispA)) * fineTex) * grainCloud * mix(0.92, grainShade, 0.45) + seamFrost;
    let hazeCol = vec3f(0.0094 + coolShift * 0.0012, 0.0126, 0.0168 - coolShift * 0.0014);
    c += hazeCol * hazeDens * hazeEnv;
  }

  // Dendrite midribs & oblique prism bevels
  if (hasDend && fresh > 0.01 && iceCov > 0.001) {
    let bladeLod = smoothstep(1.0, 4.5, 0.13 * effPpu);
    let edgeProx = exp(-max(ed, 0.0) / max(0.020, 2.8 * px));
    let bevelSheen = smoothstep(-0.05, 0.9, oblique) * edgeProx * 0.016 * bladeLod;
    let midrib = spine1 * (0.42 + 0.68 * smoothstep(-0.3, 0.85, oblique)) * 0.023 * bladeLod;
    let farLace = 0.014 * (1.0 - bladeLod) * exp(-max(ed, 0.0) / 0.18);
    c += (vec3f(0.76, 0.89, 1.0) * (bevelSheen + farLace) + vec3f(0.84, 0.94, 1.0) * midrib) * iceCov * fresh;
  }

  // Polycrystalline grain boundaries (exact Laguerre grooved seams)
  if (bothSolid > 0.001 && seamDist < 0.06 + 3.0 * px) {
    let sw = max(0.0022, 0.68 * px);
    let sEnergy = min(1.0, 0.008 / sw + 0.30);
    let meltWiden = melt * smoothstep(-1.5, -0.05, sd) * 0.018;
    let seamCore = exp(-sqr(abs(seamDist - meltWiden) / sw)) * sEnergy;
    let bw = max(0.009, 1.35 * px);
    let seamBevel = exp(-sqr((seamDist - 0.8 * sw) / bw)) * min(1.0, 0.015 / bw + 0.18);
    let seamMod = 0.50 + 0.80 * vnoiseT(wp, 3.6, vec2f(1.7, 8.3));
    let seamBright = (0.038 * seamCore * (0.42 + 0.88 * smoothstep(-0.3, 0.8, seamLit)) + 0.014 * seamBevel * max(seamLit, 0.0)) * bothSolid * seamMod;
    c *= 1.0 - 0.55 * seamBevel * bothSolid * max(-seamLit, 0.0);
    let premeltRim = select(0.0, exp(-sqr((seamDist - meltWiden * 1.45) / (1.2 * sw))) * sEnergy * 0.015 * bothSolid * seamMod * smoothstep(0.10, 0.55, melt), meltWiden > 0.003);
    c += vec3f(0.76, 0.88, 1.0) * (seamBright + premeltRim);
  }

  // Basal 60° growth terraces & sub-micron Tyndall specks (close zoom)
  let stepLod = smoothstep(75.0, 220.0, effPpu);
  if (stepLod > 0.001 && bodyMask > 0.001) {
    let stepShow = smoothstep(0.42, 0.82, hash12(vec2f(id1, 13.3)));
    if (stepShow > 0.001) {
      let pAxis = 0.5 * dot(dCtr, ax1) + 0.866025 * dot(dCtr, pp1);
      let sp = 0.075 + 0.055 * hash12(vec2f(id1, 16.1));
      let ph = pAxis / sp + id1 * 9.0;
      let si = floor(ph);
      let stW = max(0.025, 0.72 * px / sp);
      let stLine = exp(-sqr(abs(ph - si - 0.5) / stW)) * min(1.0, 0.04 / stW) * smoothstep(0.38, 0.90, hash12(vec2f(si, id1 * 23.0 + 4.0)));
      c += vec3f(0.0085, 0.0108, 0.0142) * stLine * stepShow * stepLod * bodyMask * smoothstep(0.010, 0.06, seamDist) * (0.5 + 0.5 * fresh);
    }
    let speckLod = smoothstep(150.0, 380.0, effPpu);
    if (speckLod > 0.001) {
      let sN = tileN(0.10);
      let sSp = post.world / sN;
      let sP = wp / sSp;
      let sC = floor(sP);
      let sW = wrapL(sC, sN);
      let sh = hash12(sW + 91.7);
      let thr = 0.87 - 0.28 * exp(-sqr(seamDist / 0.045)) * bothSolid;
      if (sh > thr) {
        let sOff = vec2f(hash12(sW + 14.3), hash12(sW + 52.1)) * 0.6 + 0.2;
        let sd2 = length((sP - sC - sOff) * sSp);
        let sr = max(0.0022 + 0.0045 * hash12(sW + 71.9), 0.68 * px);
        let br = pow(max((sh - thr) / (1.0 - thr), 0.0), 2.5);
        c += vec3f(0.062, 0.075, 0.092) * exp(-sqr(sd2 / sr)) * br * speckLod * bodyMask;
      }
    }
  }

  // Diffraction-limited darkfield crystal-water rim
  let ew = max(0.0018, 0.80 * px);
  if (abs(ed) < 6.0 * ew + 0.012) {
    let eEnergy = min(1.0, 0.008 / ew + 0.42);
    let edgeCore = exp(-sqr((ed - 0.2 * ew) / ew)) * eEnergy;
    let innerHalo = exp(-sqr((ed - 1.4 * ew) / (2.0 * ew))) * 0.22 * eEnergy * smoothstep(-0.2 * ew, 0.4 * ew, ed);
    let rimLit = 0.34 + 0.96 * smoothstep(-0.35, 0.85, oblique);
    let rimVar = 0.78 + 0.44 * vnoiseT(wp, 4.2, vec2f(7.3, 3.1));
    let prism = smoothstep(140.0, 480.0, effPpu) * 0.20;
    let outerC = exp(-sqr((ed + 0.65 * ew) / ew)) * eEnergy * prism;
    let innerC = exp(-sqr((ed - 0.95 * ew) / ew)) * eEnergy * prism;
    let rimCol = vec3f(0.84, 0.93, 1.0) * (edgeCore + innerHalo) + vec3f(0.20, 0.68, 1.0) * outerC + vec3f(1.0, 0.86, 0.68) * innerC;
    c += rimCol * mix(0.082, 0.148, fresh) * mix(1.0, 0.70, melt) * rimLit * rimVar;
  }

  // Trapped air micro-bubble trains aligned along crystal growth axis
  let bubLod = smoothstep(45.0, 140.0, effPpu);
  if (bubLod > 0.001 && bothSolid > 0.05 && hash12(vec2f(id1, 21.0)) < 0.56) {
    let bOff = (vec2f(hash12(vec2f(id1, 22.0)), hash12(vec2f(id1, 23.0))) - 0.5) * 0.42 * ICE_GS;
    let d0 = dCtr - bOff;
    let br = 0.013 + 0.024 * sqr(hash12(vec2f(id1, 24.0)));
    let nBub = 2 + i32(3.5 * hash12(vec2f(id1, 25.0)));
    let stepB = br * (2.5 + 1.4 * hash12(vec2f(id1, 29.0)));
    for (var kb = 0; kb < nBub; kb++) {
      let hk = hash12(vec2f(id1, 26.0 + f32(kb)));
      let rk = br * (1.0 - 0.16 * f32(kb)) * (0.75 + 0.45 * hk);
      let jitterLat = (hash12(vec2f(id1, 35.0 + f32(kb))) - 0.5) * br * 1.4;
      let db = d0 - ax1 * (f32(kb) * stepB) - pp1 * jitterLat;
      let elong = select(0.0, 0.35 + 0.65 * hk, hk > 0.45);
      if (dot(db, db) < sqr(rk * (2.0 + elong) + 3.0 * px)) {
        c += iceMicroBubble(db, rk, elong, ax1, pp1, px, LAMP_L) * bubLod * bothSolid;
      }
    }
  }

  return vec4f(max(c, vec3f(0.0)), iceCov);
}
fn iceOver(wp: vec2f, ic: IceSeen, ppu: f32) -> vec3f {
  let T = waterAt(wp).x;
  // Sample temperature just inside the ice margin so a cold probe in warm water does not read warm water across its tips.
  let Tice = select(T, waterAt(wp + ic.grad * clamp(ic.sd + 0.55, 0.0, 1.8)).x, ic.sd > -0.55 && ic.sd < 2.2);
  let grow = iceGrowth(Tice);
  let melt = clamp((smoothstep(0.04, 0.45, Tice) + smoothstep(0.62, 1.45, post.heat.x) * 0.85) * (1.0 - grow), 0.0, 1.0);
  var res = vec4f(0.0);
  if (ic.sd < ICE_LEAD * ic.reach + 0.3) { res = iceLook(wp, ic, ppu, grow, melt); }
  var c = res.rgb;
  let openWater = 1.0 - res.w;
  let coldWater = smoothstep(1.15, -0.15, T) * (1.0 - 0.85 * melt);
  if (openWater > 0.01 && coldWater > 0.02 && ic.sd > 0.65) { c += frazil(wp, coldWater, ic.sd, ic.grad, ppu) * openWater; }
  return c;
}
// Isolated microscopic hexagonal (Ih) frazil crystals in near-freezing open water (platelets, sectored plates, mini-stars).
fn frazil(wp: vec2f, coldWater: f32, sd: f32, grad: vec2f, ppu: f32) -> vec3f {
  let effPpu = ppu * iceRes;
  if (effPpu < 14.0) { return vec3f(0.0); }
  let px = 1.0 / max(effPpu, 1e-3);
  let N = tileN(2.4);
  let sp = post.world / N;
  let cu = floor(wp / sp);
  let cell = wrapL(cu, N);
  let hc = hash12(cell + 0.5);
  if (hc > 0.66) { return vec3f(0.0); }
  // Jitter in [0.25, 0.75] of the 2.4-unit cell keeps every crystal inside its own cell (single-cell lookup is exact).
  let jit = vec2f(hash12(cell + 38.0), hash12(cell + 55.3)) * 0.50 + 0.25;
  let ctr = (cu + jit) * sp;
  let hSize = hash12(cell + 4.0);
  let maxR = 0.09 + 0.18 * hSize * hSize;
  let d = wp - ctr;
  let r2 = dot(d, d);
  let maxBound = maxR * 1.10 + 3.0 * px;
  if (r2 > maxBound * maxBound) { return vec3f(0.0); }
  // Shift sd to crystal center (grad = -∇sd) so crystals shrink/dissolve uniformly without half-clipping near fronts.
  let amt = coldWater * smoothstep(1.15, 2.25, sd + dot(d, grad));
  if (hc > 0.14 + 0.52 * amt) { return vec3f(0.0); }
  let R = maxR * smoothstep(hc * 0.72, hc * 0.72 + 0.34, amt);
  let bound = R * 1.10 + 3.0 * px;
  if (r2 > bound * bound || R < 0.032) { return vec3f(0.0); }
  let lod = smoothstep(1.1, 3.6, effPpu * R);
  if (lod <= 0.001) { return vec3f(0.0); }
  let r = sqrt(r2);

  let ang0 = hash12(cell + 6.0) * ICE_HEX;
  let ca = cos(ang0); let sa = sin(ang0);
  let q0 = vec2f(d.x * ca + d.y * sa, -d.x * sa + d.y * ca);
  let a = atan2z(q0.y, q0.x);
  let ar = a - round(a / ICE_HEX) * ICE_HEX;
  let s = r * cos(ar);
  let p = abs(r * sin(ar));
  let hexD = s * 0.8660254 + p * 0.5;
  let habit = hash12(cell + 17.7);

  var H = R * 0.8660254 - hexD;
  var plateH = H;
  var innerDetail = 0.0;

  if (habit >= 0.46 && R > 0.105) {
    let dev = smoothstep(0.105, 0.20, R);
    let tip = (R - s) * 0.5 - p * 0.8660254;
    if (habit < 0.76) {
      let coreR = R * mix(1.0, 0.62, dev);
      plateH = coreR * 0.8660254 - hexD;
      H = smax1(plateH, min(tip, R * mix(0.45, 0.22, dev) - p), 0.015 * R);
      innerDetail = exp(-sqr(p / max(0.0020, 0.75 * px))) * smoothstep(0.0, 0.008, H) * 0.20 * dev;
    } else {
      let coreR = R * mix(1.0, 0.26, dev);
      plateH = coreR * 0.8660254 - hexD;
      let wArm = R * mix(0.085, 0.025, clamp(s / max(R, 1e-3), 0.0, 1.0));
      var armH = min(tip, wArm - p);
      if (dev > 0.15 && s > coreR * 0.55 && s < R) {
        let u0 = s - 0.5773503 * p;
        let t = p * 1.1547005;
        let sp2 = max(0.032, 0.24 * R);
        let j = round(u0 / sp2);
        if (j >= 1.0 && j * sp2 < R * 0.82) {
          let bl = max(0.0, (R - j * sp2) * 0.46) * (0.65 + 0.35 * hash12(vec2f(j, cell.x * 3.1 + cell.y * 7.3)));
          let bx = abs(u0 - j * sp2) * 0.8660254;
          armH = smax1(armH, min((bl - t) * 0.5 - bx * 0.8660254, wArm * 0.78 - bx), 0.008 * R);
        }
      }
      H = smax1(plateH, armH, 0.012 * R);
      innerDetail = exp(-sqr(p / max(0.0018, 0.72 * px))) * smoothstep(0.0, 0.006, armH) * 0.22 * dev;
    }
  }

  let ew = max(0.0018, 0.78 * px);
  let eEnergy = min(1.0, 0.0075 / ew + 0.38);
  let inside = smoothstep(-0.7 * px, 0.7 * px, H);
  let rim = exp(-sqr(H / ew)) * eEnergy;
  let terrace = exp(-sqr((plateH - 0.34 * R * 0.8660254) / max(0.0020, 0.78 * px))) * eEnergy * 0.16 * step(0.0, plateH) * smoothstep(0.08, 0.15, R);
  let lit = 0.36 + 0.92 * smoothstep(-0.35, 0.85, dot(dirz(d), LAMP_L));
  let prism = smoothstep(140.0, 480.0, effPpu) * 0.15;
  let outerC = exp(-sqr((H + 0.65 * ew) / ew)) * eEnergy * prism;
  let innerC = exp(-sqr((H - 0.95 * ew) / ew)) * eEnergy * prism;
  let body = vec3f(0.0024, 0.0039, 0.0060) * inside * (0.55 + 0.65 * lit);
  let edgeCol = (vec3f(0.80, 0.91, 1.0) * (rim + terrace + innerDetail) + vec3f(0.20, 0.68, 1.0) * outerC + vec3f(1.0, 0.86, 0.68) * innerC) * 0.066 * lit;
  return (body + edgeCol) * lod * smoothstep(0.032, 0.072, R);
}
// A bubble as a microscope shows one (the water's, bubbles; the air the ice traps, iceLook), never a drawn circle. It is
// a lens of air in water: light reaching its edge at a glancing angle is reflected whole, so a band inside its outline
// is dark, edged outside by a fine bright line where the light glances off (brightest and widest toward the lamp, a
// crescent) and inside by a fainter one (away from it, where light that went in comes out); through its middle it
// diverges the light, showing what lies beyond it smaller (bubblesAt), and gathers the lamp's to a spot off its center.
// None is quite round: where one touches the glass its contact line catches on the glass's flaws (an oval, a lobe),
// and specks the water carried cling to its skin. Each lies at its own depth (focus 0 in the focal
// plane, 1 far from it): out of focus its lines spread and dim, light kept, and ring inside, the fringes of a defocused
// edge, and the achromat parts red from blue at its edge. Where two touch the film between them is one flat wall.
// c its center, r its mean radius (world units), e its outline's wavering (an oval of share e.x turned to e.y, three
// lobes e.z turned to e.w), h a hash naming it.
struct Bub { c: vec2f, r: f32, focus: f32, e: vec4f, h: f32 }
// its outline's signed distance at offset d from its center (about: the outline wavers only a little)
fn bubSd(b: Bub, d: vec2f) -> f32 {
  let a = atan2z(d.y, d.x);
  return length(d) - b.r * (1.0 + b.e.x * cos(2.0 * (a - b.e.y)) + b.e.z * cos(3.0 * (a - b.e.w)));
}
// What it shows at offset d, sd from its outline (walls shared with a neighbor taken in, bubWall), seen px world units
// a pixel: light to add (rgb, at gain), and how much of what lies behind it still shows (w).
fn bubLook(b: Bub, d: vec2f, sd: f32, px: f32, gain: f32) -> vec4f {
  let r = b.r;
  let l = length(d);
  let lit = dot(d / max(l, 1e-6), LAMP_L);
  // out of focus an edge spreads, its light kept (so it dims as it widens)
  let w0 = max(0.035 * r, 0.7 * px);
  let w = w0 + b.focus * 0.2 * r;
  let k = w0 / w;
  // the outer line, a crescent toward the lamp, red a little outside blue
  let wo = w * (1.0 + 0.9 * max(lit, 0.0));
  let ca = (0.008 + 0.025 * b.focus) * r;
  let sdc = vec3f(sd - ca, sd, sd + ca);
  let outer = exp(-(sdc / wo) * (sdc / wo)) * (w / wo) * k * (0.35 + 0.65 * smoothstep(-0.7, 0.9, lit));
  // the dark band of total reflection, and the fainter line at its inner edge, away from the lamp
  let band = r * (0.2 + 0.08 * b.e.x);
  let inner = exp(-sqr((sd + band) / (1.3 * w))) * k * (0.12 + 0.4 * max(-lit, 0.0));
  let inside = 1.0 - smoothstep(-w, w, sd);
  let tir = inside * smoothstep(-band - w, -band + w, sd);
  // the lamp gathered: a spot off its center toward the lamp, softer out of focus
  let s = d - LAMP_L * r * 0.36;
  let sw = 0.09 * r + px + 0.2 * r * b.focus;
  let spot = exp(-dot(s, s) / sqr(sw)) * sqr((0.09 * r + px) / sw) * inside;
  // out of focus, fringes ringing in from the edge
  let ring = 0.5 + 0.5 * cos(-sd / (0.075 * r * (1.0 + b.focus)) * TAU);
  // (exp of the depth inside only: outside, by a collapsing bubble, it overflowed and times inside's nothing made NaN)
  let fringe = ring * exp(min(sd, 0.0) / (0.3 * r)) * inside * smoothstep(0.15, 0.6, b.focus) * 0.25;
  // specks clinging to its skin, here and there round it, sharp only in focus
  let a = atan2z(d.y, d.x) / TAU + b.h * 3.7;
  let slot = floor(a * 13.0);
  let gh = hash12(vec2f(slot, b.h * 97.0));
  let fa = (slot + 0.25 + 0.5 * hash12(vec2f(slot, b.h * 31.0))) / 13.0 - b.h * 3.7;
  let fs = (0.03 + 0.05 * gh) * r + px;
  let fq = d - vec2f(cos(fa * TAU), sin(fa * TAU)) * (l - sd - 0.02 * r);
  let fleck = exp(-dot(fq, fq) / sqr(fs)) * step(0.72, gh) * (1.0 - b.focus) * smoothstep(10.0, 30.0, r / px);
  let light = vec3f(0.17, 0.18, 0.19) * outer + vec3f(0.1, 0.105, 0.11) * inner + vec3f(0.08, 0.08, 0.072) * spot
    + vec3f(0.05, 0.052, 0.056) * fringe + vec3f(0.07, 0.06, 0.045) * fleck;
  return vec4f(light * gain, max(1.0 - 0.3 * inside - 0.6 * tir * mix(1.0, 0.5, b.focus) - 0.4 * fleck, 0.1));
}
// where its neighbor's outline (sdn) is nearer, the wall between them: each bubble's own outline is cut there
fn bubWall(sd: f32, sdn: f32) -> f32 { return max(sd, 0.5 * (sd - sdn)); }
// Bubbles in the water: here and there in cells sp world units apart a nucleus, made by the water there, so none is
// cut off by a cell's edge or by the water warming across it, and each kept within reach of its own cell's neighbors
// (a point looks at the nine about it). The cells ride the current (bubGen): two generations, half a life apart, each
// carried from where it began and its bubbles growing in and dissolving away over that life, so they drift with what
// is around them however far it goes. Air (vapor false): from about 45°, far warmer than the water around, more and
// larger as it heats, a few by others they touch. Vapor: near a boil, each swelling, wobbling and collapsing at its
// own pace, leaving a ring of its collapse and a few specks of air that dissolve as it grows again. Their sizes spread as nucleation leaves them (log-normal): most small, a few large. a: the bubble, b
// and c: those it touches (vapor: the specks it left); n how many; reach how far from a's center they all lie;
// flash a collapse's ring (x its radius, y how bright).
const GAS_FROM = ${f(GAS_FROM)}; // (dissolved air comes out of water warmer than this: bubSet)
struct BubSet { n: u32, a: Bub, b: Bub, c: Bub, reach: f32, flash: vec2f }
// A generation of bubbles at wp: back, about how far the current has carried what is at wp over its life so far, tau
// (its cells' frame, wp - back, where they began: each bubble is carried from there as one, bubSet, so the current's
// shear never stretches it, and back only finds its cell), key, which life it is in (its bubbles' hashes), win, how far
// grown in or dissolved away they are.
struct BubGen { back: vec2f, tau: f32, key: f32, win: f32 }
fn bubGen(wp: vec2f, g: u32, vapor: bool) -> BubGen {
  let life = select(5.0, 4.0, vapor);
  let clock = post.simTime / life + 0.5 * f32(g);
  let age = fract(clock);
  let tau = age * life;
  // (a midpoint backtrace, as pondMicro's)
  let v = postFlowAt(wp, post.simTime);
  let back = postFlowAt(wp - v * (tau * 0.5), post.simTime - tau * 0.5) * tau;
  return BubGen(back, tau, fract(floor(clock) * 0.618034) * 89.0 + 23.0 * f32(g), smoothstep(0.0, 0.15, age) * (1.0 - smoothstep(0.85, 1.0, age)));
}
fn bubSet(cell: vec2f, sp: f32, vapor: bool, gen: BubGen) -> BubSet {
  var o: BubSet;
  let seed = select(0.0, 41.0, vapor) + gen.key;
  let h = hash12(cell + seed);
  // (each generation has half the nuclei; most cells have none, known before the water is read)
  if (h >= select(0.3, 0.35, vapor)) { return o; }
  // its nucleus where the generation began, carried since (a midpoint step from there)
  let born = (cell + 0.25 + 0.5 * vec2f(hash12(cell + seed + 7.7), hash12(cell + seed + 9.9))) * sp;
  let t0 = post.simTime - gen.tau;
  let v0 = postFlowAt(born, t0);
  let ctr = born + postFlowAt(born + v0 * (gen.tau * 0.5), t0 + gen.tau * 0.5) * gen.tau;
  let T = waterAt(ctr - post.world * floor(ctr / post.world)).x;
  let gas = smoothstep(GAS_FROM, 85.0, T) * smoothstep(5.0, 15.0, T - post.heat.x);
  if (h >= select(0.3 * gas, 0.35 * boilAt(T), vapor)) { return o; }
  let g = hash12(cell + seed + 3.1) + hash12(cell + seed + 4.2) + hash12(cell + seed + 5.3) - 1.5;
  let rm = min(select(0.06 + 0.12 * gas, 0.22, vapor) * exp(0.85 * g), select(0.3, 0.36, vapor)) * sp * gen.win;
  let hs = vec4f(hash12(cell + seed + 11.1), hash12(cell + seed + 12.2), hash12(cell + seed + 13.3), hash12(cell + seed + 14.4));
  o.a = Bub(ctr, rm, 0.0, vec4f(0.02 + 0.09 * hs.x * hs.x, hs.y * 3.1416, 0.025 * hs.z, hs.w * 2.0944), h * 53.0);
  o.n = 1u;
  var phase = 0.0;
  if (vapor) {
    // it swells, wobbling more as it grows unstable, and collapses
    let t = post.simTime;
    phase = fract(t * 0.5 * (0.6 + 0.8 * hs.z) + h * 13.0);
    o.a.r = rm * sqrt(smoothstep(0.0, 0.8, phase)) * (1.0 - smoothstep(0.86, 0.94, phase));
    let wob = 1.0 + 3.0 * smoothstep(0.7, 0.92, phase);
    o.a.e = vec4f(0.04 * wob * sin(t * 9.0 + hs.x * 20.0), hs.y * 3.1416 + t * 0.7, 0.03 * wob * sin(t * 13.0 + hs.w * 20.0), hs.w * 2.0944 - t * 0.5);
    o.a.focus = 0.15 + 0.35 * hs.x;
    // its collapse sends a faint ring out
    let cp = clamp((phase - 0.88) / 0.12, 0.0, 1.0);
    o.flash = vec2f(rm * (0.3 + 1.6 * cp), select(0.0, sqr(1.0 - cp) * gen.win, phase > 0.88));
  } else {
    // most in the focal plane; a few up by the coverslip, out of focus
    o.a.focus = select(0.12 * hs.x, 0.55 + 0.45 * hs.z, hash12(cell + seed + 15.5) < 0.22);
  }
  // those it touches (air), or the specks of air its collapse left, dissolving as it grows again (vapor)
  let hn = hash12(cell + seed + 16.6);
  let left = select(0.0, max(smoothstep(0.88, 0.92, phase), 1.0 - smoothstep(0.05, 0.3, phase)), vapor);
  let nb = select(select(0u, select(1u, 2u, hn < 0.12), hn < 0.4), select(0u, 2u, left > 0.0), vapor);
  // (out of focus its lines spread: about 0.8 of its radius past its outline)
  o.reach = o.a.r * (1.25 + 0.8 * o.a.focus) + 0.05 * sp;
  for (var k = 0u; k < nb; k++) {
    let hk = vec3f(hash12(cell + seed + 17.7 + f32(k)), hash12(cell + seed + 18.8 + f32(k)), hash12(cell + seed + 19.9 + f32(k)));
    let an = hk.x * TAU;
    var nr = rm * (0.3 + 0.4 * hk.y);
    var dist = rm + nr * 0.55;
    if (vapor) { nr = rm * (0.05 + 0.05 * hk.y) * left; dist = rm * (0.35 + 0.6 * hk.z); }
    let nbub = Bub(ctr + vec2f(cos(an), sin(an)) * dist, nr, o.a.focus + select(0.0, 0.1, vapor), vec4f(0.03 * hk.z, hk.z * 6.0, 0.015, hk.y * 6.0), o.a.h + 7.0 * f32(k + 1u));
    if (k == 0u) { o.b = nbub; } else { o.c = nbub; }
    o.reach = max(o.reach, dist + nr * (1.25 + 0.8 * nbub.focus) + 0.05 * sp);
    o.n++;
  }
  if (vapor) { o.reach = max(o.reach, o.flash.x + 0.1 * sp); }
  return o;
}
fn bubOf(s: BubSet, k: u32) -> Bub {
  if (k == 1u) { return s.b; }
  if (k == 2u) { return s.c; }
  return s.a;
}
// Whether any bubble's set (bubSet) near a point of water (waterAt: its temperature and slope) can hold one: air
// (x) from GAS_FROM and 5° over the open water, vapor (y) near a boil, judged by the warmest water the sets around it
// can be centered on (within 2.5 of their spacing; the slope carried that far, and 3° to spare). Cooler water, as a
// warm colony's often is, skips their search: 18 sets of hashes and heat reads a pixel, each finding nothing.
fn bubblesNear(water: vec3f) -> vec2<bool> {
  let up = length(water.yz) * 2.5;
  return vec2<bool>(water.x + up * 0.7 + 3.0 > max(GAS_FROM, post.heat.x + 5.0), water.x + up * 1.8 + 3.0 > ${f(BOIL)} - 9.0);
}
// The bubbles at wp (world units), seen at ppu pixels a unit, in one pass over them: what they show, as what lies
// behind times w plus light (each bubble over those before it), and the shift of the view they make (bend: through a
// bubble what lies beyond it shows smaller, a lens of air in water diverging the light, the more toward its rim) for
// fsComposite and the loupe to add before they sample. water: waterAt there, its temperature and slope (none but where
// bubblesNear finds some may be).
struct Bubbles { bend: vec2f, w: f32, light: vec3f }
fn bubblesAt(wpIn: vec2f, ppu: f32, water: vec3f) -> Bubbles {
  var o = Bubbles(vec2f(0.0), 1.0, vec3f(0.0));
  let near = bubblesNear(water);
  if (!near.x && !near.y) { return o; }
  let wp = wpIn - post.world * floor(wpIn / post.world);
  let px = 1.0 / max(ppu, 1e-3);
  var best = 0.0;
  // air's two generations, then vapor's
  for (var f = 0u; f < 4u; f++) {
    let vapor = f >= 2u;
    if (!near[f / 2u]) { continue; }
    let sp = select(0.7, 1.8, vapor);
    let gen = bubGen(wp, f % 2u, vapor);
    if (gen.win <= 0.0) { continue; }
    let c0 = floor((wp - gen.back) / sp);
    for (var j = -1; j <= 1; j++) {
      for (var i = -1; i <= 1; i++) {
        let s = bubSet(c0 + vec2f(f32(i), f32(j)), sp, vapor, gen);
        if (s.n == 0u || length(wp - s.a.c) > s.reach + 3.0 * px) { continue; }
        let sd = vec3f(bubSd(s.a, wp - s.a.c), select(1e6, bubSd(s.b, wp - s.b.c), s.n > 1u), select(1e6, bubSd(s.c, wp - s.c.c), s.n > 2u));
        for (var k = 0u; k < s.n; k++) {
          let b = bubOf(s, k);
          let d = wp - b.c;
          // the bubble the point lies deepest in (by its outline's distance, as a share of its size) bends it
          let deep = -sd[k] / max(b.r, 1e-5);
          if (deep > best) {
            best = deep;
            let q = clamp(1.0 - deep, 0.0, 1.0);
            o.bend = d * (0.5 + q * q) * (1.0 - 0.6 * b.focus);
          }
          // (one finer than a couple of pixels is not drawn)
          if (b.r <= 1.5 * px) { continue; }
          let l = bubLook(b, d, bubWall(bubWall(sd[k], sd[(k + 1u) % 3u]), sd[(k + 2u) % 3u]), px, 1.0);
          o.w *= l.w;
          o.light = o.light * l.w + l.rgb;
        }
        // a collapse's ring
        if (s.flash.y > 0.0) {
          let fw = max(0.04 * s.flash.x, px);
          o.light += vec3f(0.07, 0.075, 0.08) * s.flash.y * exp(-sqr((length(wp - s.a.c) - s.flash.x) / fw));
        }
      }
    }
  }
  return o;
}
// The water at its limits, which only the hand's cold probe and heated stage reach (STAGE_COLD, STAGE_HOT), and
// only far from the open water's temperature. Below freezing it is ice, as the frost's is (iceLook), its front the
// 0° isotherm (by the temperature's slope, sd world units into the water), crystals growing ahead of it in the
// near-freezing water. Warming, the air dissolved in it comes out first, as small bubbles that swell as it heats
// (from about 45°); near a boil vapor bubbles nucleate on the hot glass, each swelling to tens of µm and collapsing
// in the cooler water about it, again and again (and the water roils: shimmer). water: its temperature at wp and its
// slope; bub: the bubbles there (bubblesAt).
fn extremes(c: vec3f, water: vec3f, behind: f32, bub: Bubbles) -> vec3f {
  let T = water.x;
  let near = bubblesNear(water);
  if (T > 4.0 && !near.x && !near.y) { return c; }
  let k = 0.35 + 0.65 * behind;
  var o = c;
  // (the ice the probe freezes is the water's, drawn with the frost's by poolOver)
  o += vec3f(0.012, 0.016, 0.02) * probeCold(T) * k;
  o = o * bub.w + bub.light;
  if (near.y) { o += vec3f(0.012, 0.007, 0.003) * boilAt(T) * k; }
  return o;
}
// How plainly water at T is the cold probe's ice (0..1): near freezing, and well below the open water (none where the
// open water is itself near freezing)
fn probeCold(T: f32) -> f32 { return smoothstep(4.0, 1.0, T) * smoothstep(2.0, 5.0, post.heat.x - T); }
${HAND_SHAPES}fn boilAt(T: f32) -> f32 { return smoothstep(${f(BOIL)} - 9.0, ${f(BOIL)} - 1.0, T); }
// Dry ground in darkfield: the film of silt and clay the water left. Wet, water fills the spaces between its grains
// and it scatters little, dark and smooth with a gloss; as it dries air takes their place and it pales to a grainy
// buff glow, patchily, as the film drains unevenly. Drying, it shrinks and cracks into plates, first a coarse network
// and then, where it has dried longest, finer cracks parting the plates; the cracks are dark gaps (nothing in them
// scatters), each plate's broken rim bright and curling up from the floor. Where the water's edge paused as it fell it
// left tide lines of the finest matter it carried (a coffee ring), which the cracks cut across. away: world units
// onto dry ground; rel: the floor's height (quantile) and its slope.
fn dryGround(wp: vec2f, away: f32, rel: vec3f, ppu: f32, parch: f32) -> vec3f {
  let px = 1.0 / max(ppu, 1e-3);
  // a drought bakes it: it pales, then cracks; what a low-water era bares stays damp (bake 0)
  let bake = smoothstep(0.0, 0.6, parch);
  let lay = fbm3T(wp, 0.18, vec2f(0.0));
  let dryness = smoothstep(0.3, 7.0, away + 4.0 * (lay - 0.45)) * bake;
  // patches richer in clay, in organic matter, in silt
  let mott = fbm3T(wp, 0.07, vec2f(3.0));
  let fine = vnoiseT(wp, 0.9, vec2f(0.0));
  var c = mix(vec3f(0.010, 0.0085, 0.0062), vec3f(0.050, 0.041, 0.030), dryness) * (0.6 + 0.7 * mott) * (0.85 + 0.3 * fine);
  c *= mix(vec3f(1.0), vec3f(0.85, 0.95, 0.9), smoothstep(0.55, 0.8, mott) * (1.0 - dryness));
  // tide lines: the floor's contours where the edge paused, some faint, some strong, uneven along their length
  let tn = 40.0;
  let tl = rel.x * tn + 0.6 * (vnoiseT(wp, 0.15, vec2f(0.0)) - 0.5);
  let tf = fract(tl);
  let tdist = min(tf, 1.0 - tf) / max(tn * length(rel.yz), 1e-4);
  let th = hash12(vec2f(round(tl), 3.0));
  let tw = 0.04 + 0.12 * th;
  let tide = exp(-sqr(tdist / max(tw, px))) * step(0.8, th) * smoothstep(0.35, 0.7, vnoiseT(wp, 0.25, vec2f(th * 9.0))) * (0.5 + 0.5 * vnoiseT(wp, 1.5, vec2f(0.0))) * smoothstep(0.5, 2.5, away);
  c += vec3f(0.05, 0.046, 0.039) * tide * (0.5 + dryness);
  // grains: silt and fine sand, each a point of light where it is resolved, a fine glitter where it is not
  let near = smoothstep(8.0, 30.0, ppu);
  let g1 = specks(wp, 2.4, 0.26, ppu, 0.0, 0.8);
  let g2 = specks(wp, 6.0, 0.3, ppu, 17.0, 0.9);
  let g3 = specks(wp, 0.8, 0.22, ppu, 41.0, 0.25);
  let gr = g1.xyz * g1.w * 0.06 + g2.xyz * g2.w * 0.04 * near + g3.xyz * g3.w * 0.09;
  c += gr * mix(0.3, 1.0, dryness);
  c += vec3f(0.07, 0.074, 0.07) * frustules(wp, ppu) * mix(0.4, 1.0, dryness);
  // a damp bar (a low-water era's): the water still fills the spaces between its grains, so it stays dark and smooth
  // with a gloss; its grains stand out of the film, glistening, each ringed by a bright meniscus; in its hollows the
  // water still stands in shallow puddles, darker and smooth, rimmed by a fine bright waterline
  let damp = 1.0 - bake;
  if (damp > 0.0) {
    c += gr * damp * 0.45;
    let pm = 0.36 - mott - 0.04 * (vnoiseT(wp, 1.3, vec2f(5.0)) - 0.5);
    let pw = 0.08 * max(0.03, 0.9 * px);
    let puddle = smoothstep(-pw, pw, pm) * smoothstep(0.6, 2.0, away) * damp;
    c *= 1.0 - 0.55 * puddle;
    c += vec3f(0.006, 0.0065, 0.007) * puddle * pow(vnoiseT(wp, 2.1, vec2f(1.0)), 6.0);
    c += vec3f(0.07, 0.075, 0.08) * exp(-sqr(pm / pw)) * smoothstep(0.6, 2.0, away) * damp * (0.4 + 0.6 * vnoiseT(wp, 1.7, vec2f(3.0)));
    // the film's gloss: a faint sheen, uneven, where the surface tilts toward the lamp
    c += vec3f(0.004, 0.0045, 0.005) * damp * smoothstep(0.55, 0.9, vnoiseT(wp, 0.45, vec2f(9.0)));
  }
  // the cracks: a coarse network, then finer cracks through the driest plates, their lines jagged
  let z = vec2f(0.0);
  let warp = (vec2f(fbm3T(wp, 0.09, z), fbm3T(wp, 0.09, vec2f(5.2))) - 0.5) * 2.4 + (vec2f(vnoiseT(wp, 1.1, z), vnoiseT(wp, 1.1, vec2f(2.7))) - 0.5) * 0.35
    + (vec2f(vnoiseT(wp, 3.7, z), vnoiseT(wp, 3.7, vec2f(6.1))) - 0.5) * 0.1;
  let q = wp + warp;
  let v1 = vborderT(q, 7.5, z);
  let e1 = v1.x;
  let v2 = vborderT(q, 2.8, vec2f(31.7 / 2.8));
  let e2 = v2.x;
  let open = smoothstep(1.5, 5.0, away + 3.0 * (lay - 0.45)) * smoothstep(0.35, 1.0, parch);
  let w1 = open * (0.1 + 0.08 * vnoiseT(q, 0.3, z));
  let sub = smoothstep(0.4, 0.7, hash12(vec2f(v1.y, 4.0)) + 0.35 * dryness) * smoothstep(4.0, 9.0, away);
  let w2 = sub * (0.035 + 0.035 * vnoiseT(q, 0.6, vec2f(4.0)));
  let de = min(e1 - w1, select(1e3, e2 - w2, sub > 0.01));
  let gap = 1.0 - smoothstep(-px * 0.7, px * 0.7, de);
  // each plate curls up at its rim as it dries: brighter toward it, and its broken edge catches the light
  let curl = exp(-max(de, 0.0) / 0.45) * open;
  let lip = exp(-sqr(max(de, 0.0) / max(0.035, 0.9 * px))) * smoothstep(0.01, 0.05, max(w1, w2)) * open;
  var plate = c * (1.0 + 0.8 * curl) + vec3f(0.11, 0.096, 0.075) * lip * (0.5 + 0.7 * vnoiseT(wp, 3.0, z));
  // the plate's middle sags a little, and is a shade darker
  plate *= 1.0 - 0.15 * smoothstep(0.6, 2.5, de) * open;
  // in the gap: the bare floor below, dim, a few grains fallen into it
  let floorc = c * 0.2 + g2.xyz * g2.w * 0.015;
  return mix(plate, floorc, gap * open);
}
// Rain on the dry mud as a drought ends. Each drop lands as a low bead of water whose edge pins unevenly on the
// grains; seen from above it is a small lens: the mud shows through its middle, dimmed, its steep edge a dark band,
// with a crisp glint toward the lamp and a broken bright arc on its far side where the light it gathered comes out. It sinks in within a second or so,
// leaving a dark wet stain that creeps outward as the mud wicks the water in, its front darkest; a large drop throws
// a few tiny droplets around it as it lands, each a speck of stain of its own. The stains gather and merge until the
// mud is wet all over before the water returns. One layer of drops in cells of S units (radius rmin..rmax, arrivals
// at a mean interval of tau s per cell, up to spat splash droplets each); t is the seconds since the rain began.
// The cells tile the world (S stretched a little to fit it), so the drops are the same wherever the view puts wp.
// x how wet, y the wetting front, z light the beads give, w how much a bead covers.
fn mudDrops(wp: vec2f, t: f32, S0: f32, rmin: f32, rmax: f32, tau: f32, seed: f32, spat: i32) -> vec4f {
  var o = vec4f(0.0);
  let n = tileN(S0);
  let S = post.world / n;
  let cell = floor(wp / S);
  let cw = wrapL(cell, n);
  for (var j = -1; j <= 1; j++) {
    for (var i = -1; i <= 1; i++) {
      let id = cell + vec2f(f32(i), f32(j));
      let hid = wrapStep(cw + vec2f(f32(i), f32(j)), n);
      for (var k = 0; k < 3; k++) {
        let h = hid + vec2f(seed + f32(k) * 7.31, f32(k) * 3.17);
        let age = t + tau * log(max(hash12(h), 1e-4)) * (1.0 + f32(k));
        if (age <= 0.0) { continue; }
        let r0 = mix(rmin, rmax, sqr(hash12(h + 1.7)));
        let d = wp - (id + vec2f(hash12(h + 2.9), hash12(h + 4.3))) * S;
        let dl = length(d);
        let dir = d / max(dl, 1e-4);
        // the stain: ragged where it meets drier or more open grains, creeping out as the mud wicks the water in
        let R = r0 * (1.0 + 0.5 * (1.0 - exp(-age / 7.0)));
        let rag = 1.0 + 0.22 * (vnoise(d / r0 * 1.8 + h * 13.0) - 0.5) + 0.08 * (vnoise(d / r0 * 6.0 + h) - 0.5);
        let rr = dl / R * rag;
        o.x = max(o.x, (1.0 - smoothstep(0.85, 1.0, rr)) * smoothstep(0.0, 1.2, age));
        o.y = max(o.y, smoothstep(0.55, 0.95, rr) * (1.0 - smoothstep(0.95, 1.02, rr)) * smoothstep(0.5, 2.0, age));
        // the bead, its outline lobed where its edge pinned, sinking (and so dimming) over a second or so
        let life = exp(-age / mix(0.35, 1.1, hash12(h + 6.1)));
        if (life > 0.01) {
          let rb = dl / (r0 * 0.9) * rag * (1.0 + 0.18 * (vnoise(dir * 1.4 + h * 2.3) - 0.5) + 0.07 * (vnoise(dir * 6.0 + h * 4.1) - 0.5)
            + 0.04 * (vnoise(d / r0 * 9.0 + h) - 0.5));
          let inside = 1.0 - smoothstep(0.9, 1.0, rb);
          let q = d / (r0 * 0.9) - LAMP_L * 0.45 + 0.12 * (vec2f(hash12(h + 9.1), hash12(h + 9.7)) - 0.5);
          let glint = exp(-dot(q, q) / mix(0.0012, 0.004, hash12(h + 8.2)));
          // the light out of its far side: broken, thin, uneven along the edge, never a whole ring
          let seg = smoothstep(0.35, 0.8, vnoise(dir * 5.0 + h * 7.0)) * (0.5 + 0.7 * vnoise(d / r0 * 12.0 + h));
          let arc = exp(-sqr((rb - 0.86) / 0.05)) * pow(max(dot(dir, -LAMP_L), 0.0), 1.5) * seg;
          o.z = max(o.z, (1.3 * glint + 0.45 * arc) * inside * life);
          // through its middle the mud shows, a little dimmed; toward its edge the surface steepens and bends the
          // light away, a dark band
          o.w = max(o.w, inside * (0.25 + 0.75 * smoothstep(0.5, 0.93, rb)) * min(life * 2.0, 1.0));
        }
        // the splash: a few tiny droplets thrown out, each landing a moment later as a speck of stain
        for (var m = 0; m < spat; m++) {
          let hm = h + vec2f(f32(m) * 1.93, 11.0);
          if (hash12(hm) < 0.35) { continue; }
          let an = hash12(hm + 0.7) * 6.2832;
          let ds = d - vec2f(cos(an), sin(an)) * r0 * (1.3 + 1.4 * hash12(hm + 1.1));
          let rs = r0 * mix(0.08, 0.2, hash12(hm + 2.3)) * (1.0 + 0.4 * (1.0 - exp(-age / 5.0)));
          let us = length(ds) / rs * (1.0 + 0.3 * (vnoise(ds / rs * 1.5 + hm) - 0.5));
          o.x = max(o.x, (1.0 - smoothstep(0.7, 1.0, us)) * smoothstep(0.1, 0.8, age));
          o.z = max(o.z, exp(-dot(ds / rs - LAMP_L * 0.4, ds / rs - LAMP_L * 0.4) / 0.06) * exp(-age / 0.3) * 0.7);
        }
      }
    }
  }
  return o;
}
// The surface of the water, seen through. It lies above the focal plane, so its waves are never sharp in
// themselves; they show only by bending what lies beneath (a slope displaces the view). A raindrop's impact sends out capillary
// waves, which disperse: the short ones run fastest, so a ring is a packet whose crests crowd toward its leading edge
// and broaden toward its center, damped where they are shortest; it is uneven around its circle, and the drop's
// splash throws a few droplets which ring too. The whole surface sways with the sea (seaSurface), heaving in a storm.
const RIPPLE_SHEEN = vec3f(0.11, 0.123, 0.14);
const RIPPLE_DIM = 0.45;
// one ring's slope, added to s
fn ringWave(d: vec2f, t: f32, amp: f32, seed: f32, s: ptr<function, vec2f>) {
  let r = length(d);
  let dir = d / max(r, 1e-4);
  let V = ${f(DEFAULT_K.dropSpeed)};
  let R = V * t;
  // the ring runs unevenly: the film's depth, currents and the splash itself distort it
  let rr = r * (1.0 + 0.07 * (vnoise(dir * 1.5 + seed) - 0.5)) + 0.5 * (vnoise(dir * 4.0 + seed * 1.7) - 0.5) * min(r / 6.0, 1.0)
    + 0.12 * (vnoise(d * 0.8 + seed) - 0.5);
  let psi = rr / max(R, 1e-3);
  if (psi > 1.4) { return; }
  let lf = 1.7;
  let ph = 6.2832 * psi * psi * rr / (3.0 * lf);
  let env = smoothstep(0.12, 0.6, psi) * exp(-sqr(max(psi - 0.92, 0.0) / 0.13)) * (0.15 + 1.6 * pow(vnoise(dir * 2.5 + seed + 3.0), 1.5))
    * amp / sqrt(1.0 + r * 0.25) * (1.0 - smoothstep(0.3, 0.45, r / min(post.world.x, post.world.y)));
  *s += dir * (-0.06 * env * sin(ph));
}
// The sea (SEA_WGSL, src/sea.js): cascade c's slope (xy) and sideways displacement (zw) at world point p, seen
// at ppu pixels a unit. A cascade whose texels the view magnifies is read as a cubic B-spline (four bilinear taps):
// linear filtering kinks at every texel's edge, which the shading shows as a grid; otherwise the hardware filters it
// for the zoom (mipmaps, anisotropic: its texels are as oblong as the world), so the finer waves average away and the
// same waves show at every zoom. (Between the sea's turns, the texture is read carried along its drift since the last:
// post.seaDepth.yz, Engine._seaPost.)
fn seaTap(at: vec2f, L: vec2f, c: u32, ppu: f32) -> vec4f {
  let p = at - post.seaDepth.yz;
  let n = f32(${SEA_N});
  if (min(L.x, L.y) * ppu > 1.5 * n) {
    let q = p / L * n - 0.5;
    let i = floor(q);
    let f = q - i;
    let f2 = f * f;
    let f3 = f2 * f;
    let w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0;
    let w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
    let w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0;
    let w3 = f3 / 6.0;
    let g0 = w0 + w1;
    let g1 = w2 + w3;
    let a = (i - 0.5 + w1 / g0) / n;
    let b = (i + 1.5 + w3 / g1) / n;
    return (textureSampleLevel(seaTex, seaSamp, a, c, 0.0) * g0.x + textureSampleLevel(seaTex, seaSamp, vec2f(b.x, a.y), c, 0.0) * g1.x) * g0.y
      + (textureSampleLevel(seaTex, seaSamp, vec2f(a.x, b.y), c, 0.0) * g0.x + textureSampleLevel(seaTex, seaSamp, b, c, 0.0) * g1.x) * g1.y;
  }
  let g = 1.0 / (ppu * L);
  return textureSampleGrad(seaTex, seaSamp, p / L, c, vec2f(g.x, 0.0), vec2f(0.0, g.y));
}
// The sea at world point p (summed over the cascades that hold waves): its slope (xy), and how far the water there has
// been carried toward the crests (zw)
fn seaAt(p: vec2f, ppu: f32) -> vec4f {
  var o = vec4f(0.0);
  for (var c = 0u; c < ${SEA_CASCADES}u; c++) {
    let L = post.seaC[c];
    if (L.w <= 0.0) { continue; }
    let t = seaTap(p, L.xy, c, ppu);
    o += vec4f(t.xy, t.zw * L.z);
  }
  return o;
}
// The sea's height at world point p (units, summed over the cascades that hold waves): cascade c's in channel c of
// the layer after the cascades' (SEA_WGSL's seaSpectrum)
fn seaHeight(p: vec2f, ppu: f32) -> f32 {
  var h = 0.0;
  for (var c = 0u; c < ${SEA_CASCADES}u; c++) {
    let L = post.seaC[c];
    if (L.w <= 0.0) { continue; }
    h += seaTap(p, L.xy, ${SEA_CASCADES}u, ppu)[c];
  }
  return h;
}
// The sea's waves longer than a view of span world units at world point p (as seaAt: slope, carrying): each cascade's
// mipmap read at the level whose texels are SEA_LOW views across, as a cubic B-spline (four bilinear taps: linear
// filtering's kinks at those coarse texels would crease the bending), between two levels as the zoom goes. It is
// taken from the bending at every point (seaSurface), so a ripple wider than the view does not carry the whole view to
// and fro, reading as the camera swaying; it is the world's own, the same wherever the view is, so a pan changes no
// point's bending and a zoom changes it only slowly. SEA_LOW 0.35: open water's whole view sways no more than it did
// with the view's center taken away, at any zoom (and far less from afar); at 0.5 a storm seen from close up swayed
// half as much again as that, at 0.25 a close view's warping halved. Once the view spans about one and a half of the sea's longest waves
// (SEA_LONG, its peak's), the level read holds a few percent of their slope and the view sways with none of them: it
// fades out and is left out (so where the composite reads the sea at every pixel, wider views than seaFieldMain's,
// it mostly costs nothing: on a view 1700 pixels or more across, nothing).
const SEA_LOW = 0.35;
const SEA_LONG = ${f(SEA.systems[0].lp)};
fn seaLevel(at: vec2f, c: u32, lev: f32) -> vec4f {
  let p = at - post.seaDepth.yz;
  let n = f32(${SEA_N}u >> u32(lev));
  let q = p / post.seaC[c].xy * n - 0.5;
  let i = floor(q);
  let f = q - i;
  let f2 = f * f;
  let f3 = f2 * f;
  let w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0;
  let w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  let w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0;
  let w3 = f3 / 6.0;
  let g0 = w0 + w1;
  let g1 = w2 + w3;
  let a = (i - 0.5 + w1 / g0) / n;
  let b = (i + 1.5 + w3 / g1) / n;
  return (textureSampleLevel(seaTex, seaSamp, a, c, lev) * g0.x + textureSampleLevel(seaTex, seaSamp, vec2f(b.x, a.y), c, lev) * g1.x) * g0.y
    + (textureSampleLevel(seaTex, seaSamp, vec2f(a.x, b.y), c, lev) * g0.x + textureSampleLevel(seaTex, seaSamp, b, c, lev) * g1.x) * g1.y;
}
fn seaLow(p: vec2f, span: f32) -> vec4f {
  var o = vec4f(0.0);
  let T = span * SEA_LOW;
  if (T >= 0.75 * SEA_LONG) { return o; }
  // (the coarsest level read is 4 texels across, a cascade's waves fading out before it)
  let top = ${f(Math.log2(SEA_N) - 2)};
  for (var c = 0u; c < ${SEA_CASCADES}u; c++) {
    let L = post.seaC[c];
    if (L.w <= 0.0) { continue; }
    let lod = max(log2(T * f32(${SEA_N}) / max(L.x, L.y)), 0.0);
    if (lod >= top) { continue; }
    let l0 = floor(lod);
    let t = mix(seaLevel(p, c, l0), seaLevel(p, c, l0 + 1.0), lod - l0) * (1.0 - smoothstep(top - 1.0, top, lod));
    o += vec4f(t.xy, t.zw * L.z);
  }
  return o * (1.0 - smoothstep(0.5 * SEA_LONG, 0.75 * SEA_LONG, T));
}
// What the water's surface does at world point wp, seen at ppu pixels a unit: shift (world units) how far it bends
// the view of what lies beneath, slope its tilt (the sheen), light how much of the lamp's light it focuses there,
// height how high its waves lift the water over the point (in a storm's rms heights: post.seaDepth; the shallow focus,
// lensScene, measures from it how far the water column there moves the focal plane).
struct Surface { shift: vec2f, slope: vec2f, light: f32, height: f32 };
// The sea is fixed in the world, the size it would be, so zooming in only magnifies it: from close up a single ripple
// fills the view, and the surface (far above the focal plane, out of focus) shows only by bending the view and by the
// light it focuses, the field breathing and soft bands of light sweeping across it. Its crests are sharpened as a
// choppy sea's are (Tessendorf): the point seen at wp came from x0 = wp - D(x0), by fixed-point iteration. The waves
// longer than the view (seaLow, span: the view's longer side in world units) are taken away, from the carrying and
// from the bending: a ripple wider than the view would otherwise carry the whole of it to and fro, reading as the
// camera swaying. Until 2026-11 what the view's center saw was taken away instead: that changed with every pan and
// zoom, so what lay in the water slid against the dry floor (which no surface bends) as the view moved, 2 to 25% of
// a pan as the center crossed the swell, and the bared ground seemed to swim apart from the water around it. The
// light: the surface's curvature focuses the lamp onto the focal plane below, brightening where it converges (by the
// divergence of the slope) and dimming where it spreads.
// (withHeight: its height too, only for the field the composite reads, where the shallow focus needs it)
fn seaSurface(wp: vec2f, ppu: f32, span: f32, withHeight: bool) -> Surface {
  let lo = seaLow(wp, span);
  var x0 = wp;
  // (calm water's gentle swell is not choppy: no carrying)
  if (post.seaC[0].z > 0.0) { for (var it = 0; it < 2; it++) { x0 = wp - (seaAt(x0, ppu).zw - lo.zw); } }
  let s = seaAt(x0, ppu).xy;
  let e = ${f(0.4)};
  let div = (seaAt(x0 + vec2f(e, 0.0), ppu).x - s.x + seaAt(x0 + vec2f(0.0, e), ppu).y - s.y) / e;
  let focus = 1.0 + post.seaHead.w * div;
  var o: Surface;
  // How much the bending stretches the view here (its depth times the slope's divergence): past about a half, at a
  // storm's sharp crests, the view of what lies beneath would fold over itself and smear the specks under it into
  // bands as the crest passed (most plainly in the speck-strewn shallows by a low shore). Eased: the bending passes a
  // gentle stretch untouched and gives way to a steep one.
  let stretch = post.seaHead.y * div;
  o.shift = (s - lo.xy) * (post.seaHead.y * inverseSqrt(1.0 + stretch * stretch * 4.0));
  o.slope = s * post.seaHead.x;
  o.light = min(inverseSqrt(focus * focus + post.seaLook.x), post.seaLook.y);
  // (the height of the water that has been carried here, as the slope's)
  if (withHeight) { o.height = seaHeight(x0, ppu) * post.seaDepth.x; }
  return o;
}
// the raindrops' rings' slope at wp
fn ripples(wp: vec2f) -> vec2f {
  var o = vec2f(0.0);
  for (var k = 0u; k < 4u; k++) {
    let dr = post.drops[k];
    let age = post.simTime - dr.z;
    if (dr.w > 0.0 && age > 0.0 && age < ${f(DEFAULT_K.dropLife)}) {
      let fade = 1.0 - age / ${f(DEFAULT_K.dropLife)};
      for (var s = 0u; s < 3u; s++) {
        let hs = hash12(dr.xy + f32(s) * 7.13);
        var c = dr.xy;
        var t = age;
        var a = dr.w * fade;
        if (s > 0u) {
          let an = hs * 6.2832;
          c += vec2f(cos(an), sin(an)) * (1.5 + 5.0 * hash12(dr.xy + f32(s) * 3.7));
          t -= 0.2 + 0.7 * hs;
          a *= 0.2 + 0.3 * hash12(dr.xy + f32(s) * 1.3);
        }
        if (t > 0.0) {
          var d = wp - c;
          d -= post.world * round(d / post.world);
          ringWave(d, t, a, dr.x * 0.37 + f32(s) * 5.1, &o);
        }
      }
    }
  }
  return o;
}
// A thermal camera's false color: deep blue, teal, amber, white.
fn heatRamp(u: f32) -> vec3f {
  let a = mix(vec3f(0.02, 0.04, 0.18), vec3f(0.0, 0.42, 0.48), smoothstep(0.0, 0.35, u));
  let b = mix(a, vec3f(1.0, 0.52, 0.12), smoothstep(0.35, 0.7, u));
  return mix(b, vec3f(1.0, 0.95, 0.82), smoothstep(0.75, 1.0, u));
}

// A duckweed root (Lemna's single root), from the frond's node at o trailing along dir, len long as seen from above,
// wr its half-width: it hangs from the frond far above down through the water, so it is out of focus near its
// start and sharp toward its tip, where it nears the focal plane; a clear cylinder, its walls bright, its cells
// faint bands along it, its tip in a rounded sheath (the root cap's pocket). It sways, the tip most. x its light,
// y how much it covers.
fn duckRoot(p: vec2f, o: vec2f, dir: vec2f, len: f32, wr: f32, seed: f32, ppu: f32) -> vec2f {
  var d = p - o;
  d -= post.world * round(d / post.world);
  let along = dot(d, dir) / len;
  // (past either end the root closes within a few of its widths, however long it is: stop only beyond that)
  let capR = (6.0 * wr + 2.0 / ppu) / (0.45 * len);
  if (along < -capR || along > 1.0 + capR) { return vec2f(0.0); }
  let s = clamp(along, 0.0, 1.0);
  let perp = vec2f(-dir.y, dir.x);
  let bend = len * (0.07 * sin(post.simTime * 0.37 + seed) * s * s + 0.05 * (vnoise(vec2f(s * 2.5 - post.simTime * 0.08, seed)) - 0.5) * s);
  let off = dot(d, perp) - bend;
  let focus = smoothstep(0.05, 0.8, s);
  let blur = mix(0.6, 0.04, focus) + 0.7 / ppu;
  // the sheath at the tip, a little wider, closing round
  let w = wr * (1.0 + 0.2 * smoothstep(0.86, 0.95, along)) * (1.0 - 0.15 * smoothstep(0.97, 1.1, along));
  let endD = (max(along - 1.0, 0.0) + max(-along, 0.0)) * len * 0.45;
  let r = length(vec2f(off, endD)) / w;
  let walls = exp(-sqr((r - 0.85) / (0.12 + blur / w)));
  let inner = 1.0 - smoothstep(0.8, 1.0 + blur / w, r);
  let bands = 0.5 + 0.5 * smoothstep(0.75, 0.95, abs(fract(along * len / 1.8 + 0.3 * vnoise(vec2f(off, seed))) * 2.0 - 1.0));
  let sheath = exp(-sqr((r - 0.95) / (0.1 + blur / w))) * smoothstep(0.86, 0.95, along) * 0.6;
  let light = (walls * (0.6 + 0.4 * vnoise(vec2f(along * len * 0.7, seed))) + inner * 0.18 * bands + sheath) * mix(0.06, 1.0, pow(max(focus, 0.0), 1.5));
  return vec2f(light, inner * mix(0.1, 1.0, focus));
}
// The pool's edge (pondPost) and the ice (iceSeen) at wp, in the world's own coordinates, each only while there is
// any: read once a pixel for both waterRoom and poolOver.
// (mud: the dry floor's look where it was cached (the main view's, fsStoneCache), w 1; w 0 to work it out here)
struct PoolAt { pd: vec3f, ic: IceSeen, ice: vec3f, mud: vec4f }
fn poolAt(wpIn: vec2f) -> PoolAt {
  let wp = wpIn - post.world * floor(wpIn / post.world);
  var o: PoolAt;
  if (!LEAN && post.pond.x < 1.0) { o.pd = pondPost(wp); }
  if (!LEAN && iceShownAny()) { o.ic = iceSeen(wp); }
  return o;
}
// How far a point lies into open water from the dry shore (units), from its poolAt; 1e4 when the pool is full.
// Ice calms the water's surface separately through iceWet (from the C2 cubic B-spline share, with bounded slope)
// rather than dividing by the ice gradient near zero, which previously created a steep refraction seam ahead of ice.
fn waterRoom(pool: PoolAt) -> f32 {
  var room = 1e4;
  if (!LEAN && post.pond.x < 1.0) {
    let pd = pool.pd;
    room = min(room, pd.x / max(length(pd.yz), 1e-4));
  }
  return room;
}
// How open (unfrozen) the water surface is over ice (1 in open water, 0 on solid ice), easing C1-smoothly across the
// cubic B-spline ice margin (max |∇share| <= 0.5) so wave refraction never folds or slices cells passing near ice.
fn iceWet(pool: PoolAt) -> f32 {
  if (!LEAN && iceShownAny()) { return 1.0 - smoothstep(0.0, 0.92, pool.ic.share); }
  return 1.0;
}
// A shift of the view (d) kept smoothly within room of a dry shoreline: C1-smooth at both ends with bounded stretch
// (<= 0.25) and |shift| <= 0.19 * room, so it never smears dry floor and never creates a refractive crease or fold.
fn keepInside(d: vec2f, room: f32) -> vec2f {
  let l = length(d);
  let span = max(0.8, 6.0 * l);
  return d * smoothstep(0.0, span, max(room, 0.0));
}
// The same at the frame's edge, for a point lo from its low edges and hi from its high ones (per axis): only the part
// of d that reaches toward an edge eases, in across band or KEEP_REACH times its own length if longer, so a bend
// along the edge or inward passes untouched. Eased over a fixed band, the whole bend went from nothing at the edge to
// all of it a band in, which itself stretched the view there by about 1.5 |d| / band: a storm's waves passing made
// the frame's edges stretch and squeeze. Eased over a width that grows with the reach, the view stretches there by at
// most about 1.5 / KEEP_REACH however high the sea, and stays within the frame (the eased reach is under room / 4).
// The two directions are told apart softly (by about a hundredth of band), so the easing leaves no crease where the
// bend turns.
const KEEP_REACH = 6.0;
fn keepAxis(d: f32, lo: f32, hi: f32, band: f32) -> f32 {
  let e = 0.01 * band;
  let up = 0.5 * (d + sqrt(d * d + e * e));
  let dn = up - d;
  return up * smoothstep(0.0, max(band, KEEP_REACH * up), hi) - dn * smoothstep(0.0, max(band, KEEP_REACH * dn), lo);
}
fn keepInFrame(d: vec2f, lo: vec2f, hi: vec2f, band: f32) -> vec2f {
  return vec2f(keepAxis(d.x, max(lo.x, 0.0), max(hi.x, 0.0), band), keepAxis(d.y, max(lo.y, 0.0), max(hi.y, 0.0), band));
}
// a pixel of the main view kept within its frame (its band there is a tenth of its height)
fn keepInView(d: vec2f, pos: vec2f) -> vec2f { return keepInFrame(d, pos, post.res - pos, 0.1 * post.res.y); }
// the main view's longer side in world units (seaSurface's span)
fn viewSpan() -> f32 { return max(post.res.x, post.res.y) / post.ppu; }
// The water's surface at wp, seen at ppu pixels a unit in a view span world units across: the sea, gently swaying in calm
// water and heaving in a storm, and the rings raindrops send across it (on open water only: dry mud and ice have no
// surface to wave; room: waterRoom there).
fn surfaceAt(wp: vec2f, ppu: f32, span: f32, room: f32, iw: f32) -> Surface {
  var o: Surface;
  o.light = 1.0;
  let wet = smoothstep(0.0, 0.4, room) * iw;
  if (wet <= 0.0) { return o; }
  if (post.seaHead.z > 0.0) { o = seaSurface(wp, ppu, span, false); }
  return surfaceNear(o, wp, room, iw);
}
// The sea's surface (sea) with the raindrops' rings and the water's edge at wp, room: waterRoom there, iw: iceWet
fn surfaceNear(sea: Surface, wp: vec2f, room: f32, iw: f32) -> Surface {
  var o = sea;
  let wet = smoothstep(0.0, 0.4, room) * iw;
  let r = ripples(wp);
  // the bending eases out smoothly toward the dry shore (keepInside) and calms continuously across the ice margin (iw)
  o.shift = keepInside(o.shift + r * 1.2, room) * iw;
  o.slope = (o.slope + r) * wet;
  o.light = mix(1.0, o.light, wet);
  return o;
}
// The sea seen from close up, where its finest waves span many pixels (post.seaLook.w, Engine._seaPost): seaSurface
// taken every SEA_FIELD pixels of the view (seaFieldMain) and read between them, for the composite. Its six to ten
// bicubic taps of the sea's cascades a pixel cost an M1 0.8 ms a frame; between points of a field this smooth the
// bending read is within a small fraction of a pixel of the exact one.
const SEA_FIELD = 4.0;
@group(0) @binding(21) var seaFieldW: texture_storage_2d<rgba16float, write>;
@group(0) @binding(22) var seaLightW: texture_storage_2d<rgba16float, write>;
@group(0) @binding(23) var seaField: texture_2d<f32>;
@group(0) @binding(24) var seaLight: texture_2d<f32>;
@compute @workgroup_size(8, 8) fn seaFieldMain(@builtin(global_invocation_id) g: vec3u) {
  if (any(g.xy >= textureDimensions(seaFieldW))) { return; }
  // (the view pixel whose middle the point stands at)
  let px = vec2f(g.xy) * SEA_FIELD + 0.5;
  let s = seaSurface(post.cam + (px - post.res * 0.5) / post.ppu, post.ppu, viewSpan(), true);
  textureStore(seaFieldW, g.xy, vec4f(s.shift, s.slope));
  textureStore(seaLightW, g.xy, vec4f(s.light, s.height, 0.0, 0.0));
}
fn seaFieldUV(pos: vec2f) -> vec2f { return ((pos - 0.5) / SEA_FIELD + 0.5) / vec2f(textureDimensions(seaField)); }
// the height alone (Surface.height)
fn seaFieldHeight(pos: vec2f) -> f32 { return textureSampleLevel(seaLight, samp, seaFieldUV(pos), 0.0).y; }
fn seaFieldAt(pos: vec2f) -> Surface {
  let uv = seaFieldUV(pos);
  let f = textureSampleLevel(seaField, samp, uv, 0.0);
  var o: Surface;
  o.shift = f.xy;
  o.slope = f.zw;
  let l = textureSampleLevel(seaLight, samp, uv, 0.0);
  o.light = l.x;
  o.height = l.y;
  return o;
}
// The water's bend over the main view on a coarse grid (SHIFT_W x SHIFT_H points, each at its cell's middle), in
// the view's pixels: the shift fsComposite gives the view there, edge easing and all, for the page's overlays (the
// followed cell's brackets, song marks) to sit where their cells show (Engine.seaShift; the field is smooth at this
// spacing, which the page interpolates).
@compute @workgroup_size(8, 8) fn seaShiftMap(@builtin(global_invocation_id) g: vec3u) {
  if (g.x >= ${SHIFT_W}u || g.y >= ${SHIFT_H}u) { return; }
  let px = (vec2f(g.xy) + 0.5) / vec2f(${SHIFT_W}.0, ${SHIFT_H}.0) * post.res;
  let wp = post.cam + (px - post.res * 0.5) / post.ppu;
  let pool = poolAt(wp);
  let surf = surfaceAt(wp, post.ppu, viewSpan(), waterRoom(pool), iceWet(pool));
  shiftMap[g.y * ${SHIFT_W}u + g.x] = keepInView(surf.shift * post.ppu, px);
}
// Schlieren bend the view along the slope of the water's refractive index: one field, so the bend never swirls and
// what it bends wavers in place. hazeSlope: the slope of gradient noise (a lattice turned off the axes, as
// gradNoiseWGSL's), from its derivative.
fn hazeG(c: vec2f) -> vec2f { let h = hash12(c); return vec2f(h, fract(h * 37.17)) * 2.0 - 1.0; }
fn hazeSlope(p: vec2f) -> vec2f {
  let R = mat2x2f(0.8, 0.6, -0.6, 0.8);
  let q = R * p;
  let c = floor(q);
  let f = fract(q);
  let w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  let dw = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  let ga = hazeG(c); let gb = hazeG(c + vec2f(1.0, 0.0)); let gc = hazeG(c + vec2f(0.0, 1.0)); let gd = hazeG(c + vec2f(1.0, 1.0));
  let va = dot(ga, f); let vb = dot(gb, f - vec2f(1.0, 0.0)); let vc = dot(gc, f - vec2f(0.0, 1.0)); let vd = dot(gd, f - vec2f(1.0, 1.0));
  let k = va - vb - vc + vd;
  let d = ga + w.x * (gb - ga) + w.y * (gc - ga) + w.x * w.y * (ga - gb - gc + gd) + dw * vec2f(vb - va + w.y * k, vc - va + w.x * k);
  return d * R;
}
// The haze's bend in pixels at ppu, at full strength over HAZE_AMP: two octaves fixed in the world (2^k a unit),
// weighed (summing to 1) so a ripple is about HAZE_SPAN pixels across at any zoom, finer than a cell close up, and
// crossfading rather than sliding as the view zooms; each two layers scrolling past each other on the viewer's clock
// (HAZE_RUN, ripples a second), so it flickers alike at any speed of the world.
const HAZE_SPAN = 24.0;
const HAZE_RUN = vec2f(2.2, 1.7);
fn hazeRipples(wp: vec2f, ppu: f32) -> vec2f {
  let o = log2(max(ppu, 1e-3) / HAZE_SPAN);
  let k0 = floor(o);
  let t = o - k0;
  var d = vec2f(0.0);
  for (var i = 0; i < 2; i++) {
    let fr = exp2(k0 + f32(i));
    let wt = select(1.0 - t, t, i == 1);
    if (wt <= 0.0) { continue; }
    let q = wp * fr;
    let a = hazeSlope(q + vec2f(0.8, 0.6) * (post.time * HAZE_RUN.x));
    let b = hazeSlope(q * 1.37 + vec2f(-0.5, 0.866) * (post.time * HAZE_RUN.y) + 17.3);
    d += (a + b * 0.8) * (wt * ppu / fr);
  }
  return d;
}
// The heat haze, in pixels at ppu: warm water bends the light like the air over a hot road. Its strength (0 to 1) is
// the most of the temperature's slope (HAZE_SLOPE, °C a cell), how much warmer the water is than the water HAZE_R cells
// about it (HAZE_WARM, °C) and how hot it is in itself (HAZE_HOT, °C). water: waterAt(wp). Farther than HAZE_NEAR
// pixels a unit the bend (and the roil's) shrinks with the view: from afar, cells a pixel or two across, a few pixels'
// bend threw whole crowds of them about.
const HAZE_AMP = 0.08;
const HAZE_NEAR = 120.0;
const HAZE_R = 3.5;
const HAZE_SLOPE = vec2f(1.0, 4.0);
const HAZE_WARM = vec2f(1.5, 8.0);
const HAZE_HOT = vec2f(30.0, 55.0);
fn shimmer(wp: vec2f, water: vec3f, ppu: f32) -> vec2f {
  // (water near boiling roils, whatever the heat map shows; its noise only where it does: everywhere else it cost an
  // M1 most of a millisecond of the composite to multiply by 0)
  let near = min(1.0, ppu / HAZE_NEAR);
  let roil = boilAt(water.x) * near;
  var boil = vec2f(0.0);
  if (roil > 0.0) { boil = roil * flowNoise(wp, 2.5) * 5.0; }
  if (post.heatVis <= 0.5 || post.heatVis >= 1.5) { return boil; }
  // (warmer than the water about it, not the era's: life warms the whole pool a few degrees past that)
  let wq = wp - post.world * floor(wp / post.world);
  let about = 0.25 * (waterAt(wq + vec2f(HAZE_R, HAZE_R)).x + waterAt(wq + vec2f(-HAZE_R, HAZE_R)).x
    + waterAt(wq + vec2f(HAZE_R, -HAZE_R)).x + waterAt(wq + vec2f(-HAZE_R, -HAZE_R)).x);
  let warm = max(smoothstep(HAZE_WARM.x, HAZE_WARM.y, water.x - about), smoothstep(HAZE_HOT.x, HAZE_HOT.y, water.x));
  let s = min(1.0, smoothstep(HAZE_SLOPE.x, HAZE_SLOPE.y, length(water.yz)) + warm) * near;
  if (s < 0.02) { return boil; }
  return hazeRipples(wp, ppu) * (s * HAZE_AMP) + boil;
}
// What of the light reaches wp past the sky (clouds) and any duckweed's shade, as lifeMain has it (lightAt).
fn lightPassed(wp: vec2f) -> f32 {
  var k = post.pond.z;
  if (!LEAN && post.duck.w > 0.0) { k *= 1.0 - duckShade(wp, post.duck, post.duckB, post.world); }
  return k;
}
// The light at wp as lifeMain gives it to producers (lightAt): the baseline and the Tide's bands (S, tideAt) by the
// season, under the sky and any duckweed.
fn lightPost(wp: vec2f, S: f32) -> f32 {
  return withLamp((post.ambient + (1.0 - post.ambient) * S * post.season) * lightPassed(wp), lampAt(wp));
}
fn lampAt(wp: vec2f) -> f32 { return lampOf(wp, post.lamp, post.world); }
// The hand's shade as it is seen (docs/hand.md): sceneLit dims only what lies under it, and only a little, so
// everything under its disc (the dark water and murk too) dims to SHADE_SEEN of itself and cools, its edge soft, and a
// faint pale rim just outside marks its reach. s: its share of full strength (SHADE), a quarter while it hovers.
const SHADE_SEEN = 0.25;
fn shadeOver(c: vec3f, wp: vec2f) -> vec3f {
  let lp = post.lamp;
  if (lp.w >= 0.0) { return c; }
  var d = wp - lp.xy;
  d -= post.world * round(d / post.world);
  let u = length(d) / max(lp.z, 1e-4);
  let s = clamp(-lp.w / ${SHADE}, 0.0, 1.0);
  let dark = s * (1.0 - smoothstep(0.8, 1.0, u));
  let rim = exp(-sqr((u - 1.03) * 16.0)) * s;
  return c * mix(vec3f(1.0), vec3f(0.8, 0.9, 1.15) * SHADE_SEEN, dark) + vec3f(0.006, 0.009, 0.014) * rim;
}
// The scene's light at wp (docs/look.md, Light): the light lifeMain gives producers there (lightAt: the Tide's bands by
// the season over the era's baseline, under the sky and any duckweed, and the hand's lamp or shade) lights what is
// seen, so the bands and the lamp show on what they fall on. r: how bright, in log, between the open water's light (0)
// and a summer band's (1, LIT_SPAN times it): a winter's bands reach about a quarter, under the lamp past 1, in the
// shade below 0. What lies on the floor (stone, silt) takes the light more (LIT_GROUND) than the living, which keep
// their colors, a little dimmer out of it and a little brighter and richer in it (LIT_CELL, LIT_RICH). focus: the
// sea's focusing of the light there (surf.light), which plays it over the grains on the floor where it falls (play:
// FOCUS_*). k: the color the scene takes before the tone curve, cool in the shade, warm in the sun and amber by the
// lamp's share; lamp: the lamp's own light.
// Where the sea focuses the sun (play), what lies on the floor catches it: silt and stone this much brighter per unit
// of focus (dimmer between the pools of it), and their glints and sparkles more (FOCUS_GLINT). In a darkfield only
// what scatters shows the light, so the pools show on the grains, not on the dark water between them.
const FOCUS_MATTER = 1.0;
const FOCUS_GLINT = 2.5;
const LIT_GROUND = vec2f(0.89, 1.225);  // the toned view's gain on stone and silt at r 0 and 1 (between, in log)
const LIT_CELL = vec2f(0.94, 1.21);   // on the living
const LIT_RICH = 0.12;                // the living's colors this much richer in a summer band
const LIT_KNEE = 0.7;                 // the toned view rolls off above this toward white (litShow)
struct Lit { k: vec3f, r: f32, lamp: f32, play: f32, shadow: f32 };
fn sceneLit(wp: vec2f, focus: f32) -> Lit {
  return litFrom(lightPost(wp, tideAt(wp, post.world, post.simTime, post.tide, post.tidePh)), max(lampAt(wp), 0.0), focus);
}
// (from the light l and the lamp's own light there: the main view reads them from its field, fsField)
fn litFrom(l: f32, lamp: f32, focus: f32) -> Lit {
  var o: Lit;
  o.lamp = lamp;
  o.r = clamp(litR(l, post.ambient), -0.7, 1.6);
  let tint = mix(vec3f(0.96, 0.98, 1.03), vec3f(1.03, 1.0, 0.95), clamp(o.r, 0.0, 1.0));
  o.k = mix(tint, vec3f(1.2, 0.92, 0.6), o.lamp / max(l, 1e-3));
  o.play = clamp(focus - 1.0, -1.0, 1.5) * clamp(o.r, 0.0, 1.2);
  o.shadow = 0.0;
  return o;
}
// The toned view's gain in the light l where the living cover a share (cells) of the pixel; what the living shade
// (l.shadow, sunShadow) has the open water's light.
fn litGain(l: Lit, cells: f32) -> f32 {
  let g = mix(LIT_GROUND, LIT_CELL, cells);
  let s = 1.0 - l.shadow * (1.0 - cells);
  return g.x * pow(g.y / g.x, l.r * s) * max(0.0, 1.0 + FOCUS_MATTER * l.play * s * (1.0 - cells));
}
// How much of the sun the living keep from the ground at uv in a view of ppu pixels a unit, res pixels (0..SHADOW_K):
// their layer (liveTex) looked up a little way toward the light, softened (they swim about SHADOW_H units over the
// bed, so it lies that far off them in world units at every zoom, and is gone where that is under a pixel or two).
// None out of the sun.
const SHADOW_H = 0.3;
const SHADOW_K = 0.55;
fn sunShadow(uv: vec2f, l: Lit, ppu: f32, res: vec2f) -> f32 {
  let sun = clamp(l.r, 0.0, 1.0);
  let px = SHADOW_H * ppu;
  if (sun <= 0.02 || px < 1.0) { return 0.0; }
  let o = TO_LIGHT * px;
  let side = vec2f(-o.y, o.x) * 0.5;
  let occ = coverAt(uv + o / res) + coverAt(uv + (o * 0.7 + side) / res) + coverAt(uv + (o * 0.7 - side) / res)
    + coverAt(uv + (o * 1.3 + side) / res) + coverAt(uv + (o * 1.3 - side) / res);
  return SHADOW_K * sun * occ / 5.0 * smoothstep(1.0, 3.0, px);
}
fn coverAt(uv: vec2f) -> f32 { return min(1.0, textureSampleLevel(liveTex, samp, uv, 0.0).a); }
// The living's share of a pixel's light, from the scene there (all) and the living alone (live): cells drawn small
// leave no coverage, only their light.
fn cellShare(all: vec4f, live: vec4f) -> f32 {
  return clamp(lookL(live.rgb / max(1.0, live.a)) / max(lookL(all.rgb / max(1.0, all.a)), 1e-4), 0.0, 1.0);
}
// The toned view (display-linear) in the scene's light: by litGain, after the tone curve so it is not squeezed, the
// living's colors richer in the sun, rolled off above LIT_KNEE rather than clipped.
fn litShow(cIn: vec3f, l: Lit, cells: f32) -> vec3f {
  let y = lookL(cIn);
  // (a grain's glints and sparkles, its brightest pixels, catch the sea's focus most)
  let shine = 1.0 + FOCUS_GLINT * max(l.play, 0.0) * (1.0 - l.shadow) * (1.0 - cells) * smoothstep(0.08, 0.4, y);
  let c = max(vec3f(0.0), mix(vec3f(y), cIn, 1.0 + LIT_RICH * cells * clamp(l.r, 0.0, 1.0))) * litGain(l, cells) * shine;
  // (by its brightest channel, so a bright cell keeps its hue: rolled off channel by channel, the lit and the sea's
  // focus turned cells and the rims round them white)
  // (toward the display's peak: SDR white, or an HDR display's brightest, where the light's glints show brighter)
  let m = max(c.r, max(c.g, c.b));
  if (m <= LIT_KNEE) { return c; }
  let top = peakWhite() - LIT_KNEE;
  return c * (LIT_KNEE + top * (1.0 - exp(-(m - LIT_KNEE) / top))) / m;
}
// The light on the pond's floor, seen through the dark water behind what lies in it (display-linear, added as the
// background is): its mud (the murk there) faintly golden in the sun, amber under the lamp, more where the sea focuses
// it; what the living shade has none.
fn floorLit(l: Lit, mud: f32) -> vec3f {
  let s = 1.0 - l.shadow;
  let sun = 0.03 + 0.13 * pow(clamp(l.r * s, 0.0, 1.6), 1.4);
  return (vec3f(1.0, 0.9, 0.7) * sun + vec3f(1.0, 0.7, 0.38) * 0.7 * l.lamp * s) * (0.009 + 0.135 * mud) * max(0.0, 1.0 + l.play * s);
}
// The microscope's look in the world's light (docs/look.md, Light): a brighter lamp makes more of everything that
// spreads light about a bright thing, so in the light the bloom reaches further (SUN_BLOOM), the film's halation
// (golden there) and the lamp's veiling flare (warmer) grow (SUN_HALO, SUN_VEIL; lookScene), and the view is graded a
// little golden, its pale highlights most (SUN_GOLD, sunGrade). sunLook: how much, 0 in the open water's light to 1
// in a summer band (more under the lamp).
const SUN_BLOOM = 0.45;
const SUN_HALO = 0.6;
const SUN_VEIL = 0.375;
const SUN_GOLD = 1.0;
fn sunLook(l: Lit) -> f32 { return clamp(l.r, 0.0, 1.3); }
fn sunGrade(c: vec3f, l: Lit) -> vec3f {
  // gilding the pale and the bright most (glints, rims, pale cells): colored cells keep their hue
  let y = lookL(c);
  let hi = max(c.r, max(c.g, c.b));
  let pale = 1.0 - (hi - min(c.r, min(c.g, c.b))) / max(hi, 1e-4);
  return c * mix(vec3f(1.0), vec3f(1.05, 1.0, 0.86), SUN_GOLD * min(sunLook(l), 1.0) * mix(0.3, 1.0, pale) * mix(0.5, 1.0, smoothstep(0.08, 0.6, y)));
}
// The sea's focusing (surf.light) on what lies beneath, as the light there makes it: a little more in the sun than in
// the shade.
fn seaFocus(light: f32, l: Lit) -> f32 { return 1.0 + (light - 1.0) * mix(0.45, 0.825, clamp(l.r, 0.0, 1.0)); }
// The tide and thermal maps over the tonemapped view at world point wp (pos: the fragment's pixel; water: the
// water's temperature there), in the main view and the loupe alike.
fn mapsOver(cIn: vec3f, wp: vec2f, pos: vec2f, water: f32) -> vec3f {
  if (LEAN) { return cIn; }
  var c = cIn;
  if (post.tideVis > 0.5) {
    let L = lightPost(wp, tideAt(wp, post.world, post.simTime, post.tide, post.tidePh));
    let ramp = mix(mix(vec3f(0.03, 0.04, 0.16), vec3f(0.0, 0.42, 0.5), smoothstep(0.0, 0.5, L)), vec3f(1.0, 0.86, 0.32), smoothstep(0.45, 1.0, L));
    c = mix(c, ramp, 0.42);
    let band = L * 10.0;
    let w = fwidth(band);
    let contour = 1.0 - smoothstep(0.0, w * 1.2, min(fract(band), 1.0 - fract(band)));
    c += vec3f(0.22) * contour;
  }
  if (post.heat.w > 0.5) {
    // the tide map: the light here, as lifeMain gives it to producers (the Tide's bands by the season
    // over the baseline light, under the sky and any duckweed's shade), ink to violet to pale blue; outlines of the bands' shape at quarter
    // steps (at every season, so they still show at low tide); and, dashed, where they will be in
    // 20 s, so the way they drift shows. Over a full light map, the lines alone.
    let S = tideAt(wp, post.world, post.simTime, post.tide, post.tidePh);
    let G = clamp(lightPost(wp, S), 0.0, 1.0);
    if (post.tideVis < 0.5) {
      let ramp = mix(mix(vec3f(0.03, 0.02, 0.10), vec3f(0.36, 0.20, 0.62), smoothstep(0.0, 0.45, G)), vec3f(0.72, 0.90, 1.0), smoothstep(0.4, 1.0, G));
      c = mix(c, ramp, mix(0.25, 0.45, smoothstep(0.0, 0.4, G)));
    }
    let band = S * 4.0;
    let w = fwidth(band);
    let line = 1.0 - smoothstep(0.0, w * 1.2, min(fract(band), 1.0 - fract(band)));
    c += vec3f(0.55, 0.62, 1.0) * (0.12 + 0.12 * post.season) * line * step(0.02, S) * step(S, 0.98);
    let F = tideAt(wp, post.world, post.simTime + 20.0, post.tide, post.tidePh) - 0.5;
    let ghost = 1.0 - smoothstep(0.0, fwidth(F) * 1.5, abs(F));
    let dash = step(0.5, fract(dot(pos, vec2f(0.0707, 0.0707))));
    c += vec3f(0.72, 0.90, 1.0) * 0.4 * ghost * dash;
  }
  let lens = lensAt(wp);
  if (post.heatVis > 1.5 || lens > 0.0) {
    // the thermal camera: false color over the map's span (drawn as isotherms alone over a full
    // light map), with an isotherm every 2°; inside the warm stage's or cold probe's lens, whatever else is shown
    let full = select(0.0, 1.0, post.heatVis > 1.5);
    c = mix(c, heatRamp(clamp((water - post.heat.y) / (post.heat.z - post.heat.y), 0.0, 1.0)), 0.4 * select(0.0, full, post.tideVis < 0.5) * (1.0 - lens));
    // (the lens spans what the hand makes: from freezing to boiling, isotherms every 5°)
    c = mix(c, heatRamp(clamp((water - STAGE_COLD) / (${f(BOIL)} - STAGE_COLD), 0.0, 0.85)), 0.2 * lens);
    // (in the lens at half steps, 2.5°, 7.5°...: the water held at a boil, 100° exactly, lies between them)
    let band = water * mix(0.5, 0.2, lens) + 0.5 * lens;
    let w = fwidth(band);
    let iso = 1.0 - smoothstep(0.0, w * 1.2, min(fract(band), 1.0 - fract(band)));
    c += vec3f(1.0, 0.7, 0.4) * iso * max(0.16 * full, 0.08 * lens);
  }
  return c;
}
// The instrument in hand as it is seen in the water (the page's eng.tool), each running in from its side of the
// field to its point at post.tool.xy: the needle, steel tapering to a point; the pipette, a glass capillary drawn
// fine, open at its tip; the cold probe, a blunt steel rod, frosting as it chills; Touch's rod, solid glass, round
// at its end. Raised over the water (toolB.y 0) it is out of focus, a soft shadow of itself; let down into it, sharp. Here: x how far wp lies outside its
// surface (negative inside), y across it (-1..1), z along it from its point, w its blur (world units).
// (wp and its point both in the view's own coordinates, unwrapped: an instrument is drawn once, never round the
// world's edge)
fn toolAt(wp: vec2f, ppu: f32) -> vec4f {
  let d = wp - post.tool.xy;
  let ax = normalize(post.tool.zw);
  let s = dot(d, ax);
  let lat = dot(d, vec2f(-ax.y, ax.x));
  let kind = post.toolB.x;
  let t = max(s, 0.0);
  // its half-width t back from its point, and how far back it leaves the water (rising out of focus past it)
  var hw = 0.36;
  var wet = 1e6;
  var rate = 0.05;
  if (kind < 1.5) { hw = needleW(t) + 0.004; wet = post.toolB.w; }
  else if (kind < 2.5) { hw = mix(0.34, 1.1, smoothstep(0.0, 12.0, t)); wet = PIPE_WET; rate = PIPE_DOF; }
  else if (kind > 3.5) { hw = post.toolB.w; wet = 0.0; rate = 0.025; }
  let sd = select(abs(lat) - hw, length(d) - hw, s < 0.0);
  let across = select(lat, sign(lat) * length(d), s < 0.0) / max(hw, 1e-4);
  let blur = 1.2 / max(ppu, 1e-3) + (1.0 - post.toolB.y) * TOOL_RAISED + max(t - wet, 0.0) * rate;
  return vec4f(sd, clamp(across, -1.0, 1.0), s, blur);
}
// The glass (the pipette, Touch's rod) bends the view through it, as a lens of its shape would (pixels).
fn toolBend(wp: vec2f) -> vec2f {
  if (LEAN || post.toolB.x < 1.5 || (post.toolB.x > 2.5 && post.toolB.x < 3.5)) { return vec2f(0.0); }
  let g = toolAt(wp, post.ppu);
  if (g.x > 0.0) { return vec2f(0.0); }
  let ax = normalize(post.tool.zw);
  return vec2f(-ax.y, ax.x) * (g.y * sqrt(max(0.0, 1.0 - g.y * g.y)) * -7.0 * post.toolB.y);
}
// The instrument drawn over the scene: glass (the pipette, Touch's rod) or steel (the needle, the cold probe).
fn instrument(cIn: vec3f, wp: vec2f, ppu: f32) -> vec3f {
  let kind = post.toolB.x;
  if (LEAN || kind <= 0.0) { return cIn; }
  let g = toolAt(wp, ppu);
  let blur = g.w;
  if (g.x > 3.0 * blur) { return cIn; }
  let px = 1.0 / max(ppu, 1e-3);
  let f = post.toolB.y;
  let a = 1.0 - smoothstep(-blur, blur, g.x);
  // (out of focus, its light spread wider and dimmer)
  let spread = exp(-sqr(g.x / (blur + 0.6 * px))) * clamp((2.0 * px + 0.08) / blur, 0.25, 1.0);
  let edge = spread * mix(0.12, 1.0, f);
  let ax = normalize(post.tool.zw);
  // (the side of the shaft toward the lamp catches its light)
  let lit = dot(vec2f(-ax.y, ax.x), LAMP_L);
  // (which side of its axis wp is: out of focus, the two sides blend across the blur, not at a line)
  let side = clamp(dot(wp - post.tool.xy, vec2f(-ax.y, ax.x)) / (blur + 0.6 * px), -1.0, 1.0);
  var c = cIn;
  if ((kind > 1.5 && kind < 2.5) || kind > 3.5) {
    // glass: nearly clear, its walls bright lines; the pipette's bore open (its walls meet at the tip's rim), the
    // rod solid, the light it gathers a bright line down its middle
    let rod = kind > 3.5;
    let bore = select(0.68, 0.0, rod);
    let hw = select(mix(0.34, 1.1, smoothstep(0.0, 12.0, max(g.z, 0.0))), post.toolB.w, rod);
    // (how far from its axis, or past its tip from the tip's middle, in world units, unclamped: out of focus, the
    // bore's wall and the glass between it and the surface spread as far as the blur does, and no further)
    let dw = wp - post.tool.xy;
    let r = select(abs(dot(dw, vec2f(-ax.y, ax.x))), length(dw), g.z < 0.0);
    let wb = blur + 0.6 * px;
    // (its light spread as wide as the blur, as dim as it is spread)
    let wall = exp(-sqr((r - bore * hw) / wb)) * smoothstep(-2.0 * wb, 0.0, g.z) * a * clamp((2.0 * px + 0.08) / blur, 0.2, 1.0);
    let inWall = a * smoothstep(bore * hw - wb, bore * hw + wb, r);
    c = c * (1.0 - 0.22 * inWall) + vec3f(0.006, 0.008, 0.009) * inWall;
    // (the rod's glass scatters the lamp's light through it: a faint glow across it, brighter toward its sides)
    if (rod) { c += vec3f(0.022, 0.026, 0.028) * a * (0.5 + 0.5 * g.y * g.y) * mix(0.5, 1.0, f); }
    // (glass raised over the water still catches the light: a soft bright shape of itself)
    c += vec3f(0.15, 0.18, 0.19) * (spread * mix(0.5, 1.0, f) + 0.6 * wall) * (0.75 + 0.25 * side * lit) * mix(0.5, 1.0, f);
    return c;
  }
  // steel: dark, its round shank shading across it, a highlight along the side toward the lamp, a bright edge
  let hi = exp(-sqr((g.y - 0.45 * lit) / 0.12)) * smoothstep(-0.1, 0.4, g.z);
  var body = vec3f(0.005, 0.0055, 0.0065) * (1.3 - 0.6 * g.y * g.y) + vec3f(0.06, 0.065, 0.07) * hi * f;
  if (kind > 2.5) {
    // the probe frosts as it chills: rime on its steel, catching the light in specks
    let rime = post.toolB.z * (0.5 + 0.5 * vnoiseT(wp, 7.0, vec2f(2.0))) * smoothstep(0.3, 0.9, vnoiseT(wp, 2.3, vec2f(5.0)) + post.toolB.z * 0.5);
    body += vec3f(0.03, 0.035, 0.04) * rime;
  }
  c = mix(c, body, a * mix(0.45, 0.96, f));
  c += vec3f(0.09, 0.1, 0.11) * edge * (0.7 + 0.3 * side * lit);
  return c;
}
// The warm stage's or cold probe's lens at wp: 1 inside, fading out over its outer third.
fn lensAt(wp: vec2f) -> f32 {
  if (post.lens.w <= 0.0) { return 0.0; }
  var d = wp - post.lens.xy;
  d -= post.world * round(d / post.world);
  return 1.0 - smoothstep(0.62 * post.lens.z, post.lens.z, length(d));
}
// The scene's light on the bared floor (l: sceneLit there), as it lights the murk and the floor seen through the water
// (floorLit): the toned view's gain on the ground (litGain), its color (cool in the shade, warm in the sun), and in the
// sun a golden glow and under the lamp an amber one, which the living's shadows keep from it.
const LAND_SUN = 0.6;
const LAND_LAMP = 0.5;
fn landLit(l: Lit) -> vec3f {
  let s = 1.0 - l.shadow;
  let sun = pow(clamp(l.r * s, 0.0, 1.6), 1.4);
  return l.k * litGain(l, 0.0) * (1.0 + vec3f(1.0, 0.9, 0.7) * (LAND_SUN * sun) + vec3f(1.0, 0.7, 0.38) * (LAND_LAMP * l.lamp * s));
}
// What lies on and over the focal plane at world point wp, seen at ppu pixels per unit, in the main view and the
// loupe alike: the pool's dry floor and edge, ice, the rain's waves and duckweed. pool: poolAt(wpIn) and the ice's look
// (ice); k: optics; behind: how little light the cells here give (they hide the floor); surf: the water's slope
// (surfaceAt, nothing off open water).
fn poolOver(cIn: vec3f, wpIn: vec2f, pool: PoolAt, ppu: f32, k: f32, behind: f32, surf: vec2f, l: Lit) -> vec3f {
  var c = cIn;
  let lit = litGain(l, 0.0);
  // in the world's own coordinates, as the simulation finds the edge (its wobble does not tile the world); what
  // the floor and the ice show tiles it (vnoiseT...), so it stays put however the view wraps, seamless at its edges
  let wp = wpIn - post.world * floor(wpIn / post.world);
  // the pool's edge and dry floor (docs/catastrophes.md), behind what lies on them; the water's edge itself, a
  // meniscus, is a bright thin line, and the thinning film just inside it a faint sheen
  if (!LEAN && post.pond.x < 1.0) {
    let pd = pool.pd;
    let sd = pd.x / max(length(pd.yz), 1e-4);
    let px = 1.0 / ppu;
    let dry = 1.0 - smoothstep(-px, px, sd);
    if (dry > 0.0) {
      // (how far onto the dry, by the floor's slope at least about half its usual: an island just bared at a
      // peak, where the slope vanishes, would otherwise read as far from the water, its mud baked at once)
      var mud = pool.mud.rgb;
      if (pool.mud.w <= 0.0) { mud = dryGround(wp, max(-pd.x / max(length(pd.yz), 0.015), 0.0), vec3f(post.pond.x - pd.x, pd.yz), ppu, post.parch.x); }
      // the drought's rain: wet mud is darker, its front darker still; a fresh bead shines at its rim
      if (post.weather.w > 0.0) {
        let a = mudDrops(wp, post.weather.w, 6.0, 1.2, 3.5, 75.0, 0.0, 0);
        let b = mudDrops(wp, post.weather.w, 18.0, 4.0, 10.0, 130.0, 51.0, 5);
        let wetM = max(a.x, b.x);
        mud *= mix(vec3f(1.0), vec3f(0.36, 0.38, 0.42), wetM) * (1.0 - 0.3 * max(a.y, b.y));
        // under a bead the mud is seen through a lens, out of focus and dimmer
        mud *= 1.0 - 0.65 * max(a.w, b.w);
        mud += vec3f(0.012, 0.013, 0.014) * wetM * pow(vnoiseT(wp, 2.3, vec2f(0.0)), 8.0) + vec3f(0.16, 0.165, 0.17) * max(a.z, b.z);
      }
      c += mud * landLit(l) * dry * behind * mix(1.0, 0.8, k);
    }
    // the meniscus: a thin bright contact line, uneven along its length (it pins and slips on the grains), and on
    // the water's side the curved surface rising to it, scattering a narrowing glow
    let along = sqr(0.25 + 0.75 * vnoiseT(wp, 0.9, vec2f(0.0)) + 0.3 * (vnoiseT(wp, 5.3, vec2f(2.0)) - 0.5)) * 1.3;
    let rim = exp(-sqr(sd / (max(0.9 * px, 0.025) * (0.6 + 1.6 * vnoiseT(wp, 0.7, vec2f(9.0)))))) * along
      + 0.15 * exp(-sqr((sd - 0.12 - 0.25 * vnoiseT(wp, 0.5, vec2f(0.0))) / max(0.9 * px, 0.03))) * vnoiseT(wp, 1.9, vec2f(4.0));
    let rise = select(0.0, exp(-sd / 0.22) * (1.0 - exp(-sd / max(1.5 * px, 0.02))), sd > 0.0);
    let sheen = select(0.0, exp(-sd / 0.9), sd > 0.0);
    c += (vec3f(0.16, 0.17, 0.18) * rim + vec3f(0.035, 0.040, 0.046) * rise * along + vec3f(0.006, 0.008, 0.010) * sheen) * (0.35 + 0.65 * behind);
  }
  // ice (a frost's, the cold probe's): its look (iceOver: the main view's from fsIce's texture, the loupe's worked out
  // for it), under what the cells hide
  if ((!LEAN || ICE) && iceShownAny()) { c += pool.ice * (0.35 + 0.65 * behind); }
  // the waves seen in themselves, on open water only: a surface tilted toward the lamp throws a little of its light
  // into the objective, a pale sheen on the crests' near flanks, while the far flanks bend light away and dim what
  // lies under them; steep water of any tilt scatters a little more. The crests catch the scene's light (lit: litGain's
  // on the ground), bright in the sun and under the lamp, dim in the shade.
  if (dot(surf, surf) > 0.0) {
    let tilt = dot(surf, LAMP_L);
    let sl = length(surf);
    c = c * (1.0 - RIPPLE_DIM * max(-tilt, 0.0)) + RIPPLE_SHEEN * (max(tilt, 0.0) + 0.35 * sl) * (0.4 + 0.6 * behind) * lit;
  }
  // duckweed floating on the pool, far above the focal plane: its fronds keep the lamp's light from what lies under
  // them and pass a little of it, green, mottled by the air chambers inside them; each hangs a root down into the
  // water, out of focus near its frond, sharp where it reaches the focal plane
  if (!LEAN && post.duck.w > 0.0) {
    let sh = duckShade(wp, post.duck, post.duckB, post.world);
    // the roots trail together, with the current, swaying
    let trail = post.duckB.y * 0.37 + 0.35 * sin(post.simTime * 0.031 + post.duckB.y);
    var tex = 0.0;
    var root = vec2f(0.0);
    for (var f = 0; f <= i32(post.duckB.w); f++) {
      let fr = frondOf(post.duck, post.duckB, f);
      let a = frondAt(wp, fr, post.world);
      if (a.z < 2.5) {
        // air chambers, a blurred net; the node, where the root and buds come from, a darker spot; a midrib faintly;
        // and round its edge the water's surface curving up onto it, a meniscus catching the lamp, blurred
        let cells = smoothstep(0.0, 0.5, vborder(a.xy * fr.L / 2.2 + f32(f) * 7.0 + post.duckB.y).x);
        let nd = a.xy - vec2f(-0.7, 0.0);
        let node = exp(-dot(nd, nd) / 0.02);
        let rib = exp(-sqr(a.y / 0.05)) * smoothstep(-0.7, -0.3, a.x) * (1.0 - smoothstep(0.4, 0.9, a.x));
        let rim = exp(-sqr((a.z + 0.4) / 1.3));
        tex = max(tex, (0.45 + 0.55 * cells) * (1.0 - 0.55 * node) * (1.0 - 0.25 * rib) * (1.0 - smoothstep(-1.2, 1.2, a.z)) + 0.9 * rim);
      }
      // (no longer than about half the world's shorter side: drawn from its node across the world's wrap, a longer
      // root would be cut off where it lay half a world away)
      let rl = min(post.duck.z * mix(2.2, 4.5, duckHash(post.duckB.y + f32(f) * 2.3)) * select(1.0, 0.35, f == 3), 0.42 * min(post.world.x, post.world.y));
      let rd = rot2(vec2f(1.0, 0.0), trail + 1.4 * (duckHash(post.duckB.y + f32(f) * 4.4) - 0.5));
      root = max(root, duckRoot(wp, fr.c - fr.ax * 0.7 * fr.L, rd, rl, 0.75, post.duckB.y + f32(f) * 3.3, ppu));
    }
    let blot = 0.8 + 0.4 * vnoiseT(wp, 0.08, vec2f(post.duckB.y));
    c = c * (1.0 - 0.88 * sh) + vec3f(0.012, 0.026, 0.008) * tex * blot * post.duck.w * mix(0.6, 1.0, k);
    c = c * (1.0 - 0.3 * root.y * post.duck.w) + vec3f(0.085, 0.10, 0.08) * root.x * (1.0 - 0.75 * sh) * post.duck.w * (0.4 + 0.6 * behind);
  }
  return c;
}
// The composite's full-screen triangle
struct CompVO { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vsComp(@builtin(vertex_index) vi: u32) -> CompVO {
  let uv = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  var o: CompVO;
  o.pos = vec4f(uv * 2.0 - 1.0, 0.0, 1.0);
  o.uv = vec2f(uv.x, 1.0 - uv.y);
  return o;
}
// The main view's smooth fields (docs/look.md, The composite's fields): what fsComposite needs at each pixel that varies
// slowly across the view, worked out by fsField at a fraction of its pixels (Engine FIELD_STEP) and read between them.
// On a phone's GPU a shader costs what it holds, run or not (docs/performance.md, The step in two kernels): the water's
// surface, its heat and haze and the scene's light, computed in the composite, held a Pixel 3's composite at 4.9 ms,
// read from these 2.7. A: the surface's shift (world units) and the haze's (shimmer, pixels); B: the light there
// (lightPost) and the lamp's own, the surface's light and how far its waves move the focus (lensScene's dh); C: the
// surface's slope, the water's temperature and how steeply it changes (waterAt's x and the length of its slope, all bubblesNear asks of it). The loupe and the
// close-up work them out inline (sceneLit, surfaceAt).
@group(0) @binding(18) var fieldA: texture_2d<f32>;
@group(0) @binding(19) var fieldB: texture_2d<f32>;
@group(0) @binding(28) var fieldC: texture_2d<f32>;
struct FieldOut { @location(0) a: vec4f, @location(1) b: vec4f, @location(2) c: vec4f };
@fragment fn fsField(i: CompVO) -> FieldOut {
  // (the composite's pixel this field's pixel stands at, so the composite reads it at its own uv)
  let pos = i.uv * post.res;
  let wp = post.cam + (pos - post.res * 0.5) / post.ppu;
  // the water's surface (the sea, raindrops' rings) bends the view and focuses the light
  var surf: Surface;
  let pool = poolAt(wp);
  let room = waterRoom(pool);
  let iw = iceWet(pool);
  // how far the waves move the focal plane here from where the view is in focus (lensScene's dh), none over dry ground
  var dh = 0.0;
  if (post.seaLook.w > 0.5) {
    // (the sea from its field: surfaceAt's otherwise)
    surf.light = 1.0;
    let wet = smoothstep(0.0, 0.4, room) * iw;
    if (wet > 0.0) {
      var sea: Surface;
      sea.light = 1.0;
      if (post.seaHead.z > 0.0) {
        sea = seaFieldAt(pos);
        dh = (sea.height - seaFieldHeight(post.focus.xy * post.res)) * wet;
      }
      surf = surfaceNear(sea, wp, room, iw);
    }
  } else { surf = surfaceAt(wp, post.ppu, viewSpan(), room, iw); }
  var water = vec3f(post.heat.x, 0.0, 0.0);
  var roil = vec2f(0.0);
  if (post.heatVis >= 0.0) {
    water = waterAt(wp - post.world * floor(wp / post.world));
    roil = shimmer(wp, water, post.ppu);
  }
  let l = lightPost(wp, tideAt(wp, post.world, post.simTime, post.tide, post.tidePh));
  var o: FieldOut;
  o.a = vec4f(surf.shift, roil);
  o.b = vec4f(l, max(lampAt(wp), 0.0), surf.light, dh);
  o.c = vec4f(surf.slope, water.x, length(water.yz));
  return o;
}
// The ice's look over the main view (iceOver), drawn into a texture of its own before the composite, which adds it
// (docs/performance.md, The ice on a phone): its arithmetic in the composite took a Pixel 3's composite from 2 ms to
// 45-52 with a frost in view; in a pass of its own it can be drawn at a lower resolution (Engine.fx.iceScale) where the
// frame needs it. Drawn only where the composite reads it (compPick).
@group(0) @binding(29) var iceTex: texture_2d<f32>;
@fragment fn fsIce(i: CompVO) -> @location(0) vec4f {
  // (the composite's pixel this one stands at)
  let wpIn = post.cam + (i.uv * post.res - post.res * 0.5) / post.ppu;
  let wp = wpIn - post.world * floor(wpIn / post.world);
  // (lines finer than this target's pixels spread to one and dim, as finer than the view's do: drawn at a lower
  // resolution it is softer, not broken up)
  iceRes = round(64.0 * (i.pos.x + i.pos.y) / ((i.uv.x * post.res.x) + (i.uv.y * post.res.y))) / 64.0;
  var c = vec3f(0.0);
  if (iceShownAny()) { c = iceOver(wp, iceSeen(wp), post.ppu); }
  return vec4f(c, 1.0);
}
fn fieldAt(t: texture_2d<f32>, uv: vec2f) -> vec4f { return textureSampleLevel(t, samp, uv, 0.0); }
// the water as bubblesNear and extremes ask of it (its slope's length in place of the slope), from field C
fn fieldWater(c: vec4f) -> vec3f { return vec3f(c.z, c.w, 0.0); }
@fragment fn fsComposite(i: CompVO) -> @location(0) vec4f {
  let k = post.optics;
  let q = (i.pos.xy - post.res * 0.5) / (post.res.y * 0.5);
  let wp = post.cam + (i.pos.xy - post.res * 0.5) / post.ppu;
  if (post.seaLook.z > 0.5 && post.seaLook.z < 2.5) {
    return vec4f(vec3f(clamp(select(0.5 + 2.5 * dot(fieldAt(fieldC, i.uv).xy, LAMP_L), 0.25 * fieldAt(fieldB, i.uv).z, post.seaLook.z < 1.5), 0.0, 1.0)), 1.0);
  }
  // the water's surface bending the view and the heat's haze (fsField), read at the pixel itself
  let fa = fieldAt(fieldA, i.uv);
  var uv = i.uv + fa.zw / post.res;
  // (and what lies beyond a bubble shows smaller through it; the bubbles lie where the water's bending and roiling
  // show them, swaying with what is around them)
  var bend = fa.xy;
  var bub = Bubbles(vec2f(0.0), 1.0, vec3f(0.0));
  // (none in the lean composite: compPick draws one with them (HOT) wherever water is warm enough for them, HOT_N; their
  // registers cost every pixel, a Pixel 11 Pro's composite 4.1 → 1.9 ms without them)
  if ((!LEAN || HOT) && post.heatVis >= 0.0) {
    bub = bubblesAt(wp + fa.xy + fa.zw / post.ppu, post.ppu, fieldWater(fieldAt(fieldC, i.uv)));
    bend += bub.bend;
  }
  uv += keepInView(bend * post.ppu, i.pos.xy) / post.res;
  uv += toolBend(wp) / post.res;
  // Cells lie over what is beneath them: where the living cover a pixel they show alone, not averaged
  // with the grains they sit on, and they hide the stone under them where silt and husks let it show (the scene as
  // fsStoneLit lays it, overCells, which the optics and the bloom read too).
  let all = textureSampleLevel(src, samp, uv, 0.0);
  let live = textureSampleLevel(liveTex, samp, uv, 0.0);
  var hdr: vec3f;
  var spread = 0.0;
  if (k > 0.0) {
    // (the waves' height here against the view's middle's, from the sea's field: the shallow focus is seen close up,
    // where the composite reads it; from afar, or with no sea, the waves move no focus)
    let l = lensScene(uv, q, wp, i.pos.xy, k, fieldAt(fieldB, i.uv).w);
    hdr = l.rgb;
    spread = l.a;
  }
  else { hdr = scene(uv); }
  let bl = textureSampleLevel(bloomTex, samp, uv, 0.0).rgb;
  // in the scene's light, which the sea focuses onto what lies beneath it, and in which the bloom spreads further
  let fb = fieldAt(fieldB, i.uv);
  var lit = litFrom(fb.x, fb.y, fb.z);
  hdr = lookScene(hdr, uv, bl, post.ppu, post.res, sunLook(lit), spread);
  hdr = (hdr + bl * post.bloom * (1.0 + SUN_BLOOM * sunLook(lit))) * seaFocus(fb.z, lit) * lit.k;
  // the living's share of the pixel's light, and their shadows
  let cells = cellShare(all, live);
  lit.shadow = sunShadow(uv, lit, post.ppu, post.res);
  var c = sunGrade(litShow(lookTone(hdr), lit, cells), lit);
  c = mapsOver(c, wp, i.pos.xy, fieldAt(fieldC, i.uv).z);
  let uq = i.uv - 0.5;
  let v = clamp(1.0 - dot(uq, uq) * 1.1, 0.0, 1.0);
  var bg = mix(vec3f(0.0015, 0.0012, 0.0035), vec3f(0.0055, 0.0045, 0.011), v);
  // the lamp is never quite centered: brighter and warmer toward a hotspot off the axis
  let hs = q - vec2f(0.35, -0.2);
  let lamp = exp(-dot(hs, hs) * 0.3);
  let ml = murkLayers(textureSampleLevel(murkTex, samp, i.uv, 0.0)) * k;
  let m = murkSeen(ml);
  // the mud lies behind the cells: what is lit in the focal plane hides it
  let behind = 1.0 / (1.0 + 24.0 * max(hdr.r, max(hdr.g, hdr.b)));
  bg = mix(bg, bg * mix(vec3f(0.85, 0.88, 0.94), vec3f(1.12, 1.06, 1.0), lamp), k) + (murkColor(ml) + floorLit(lit, m) * k) * behind;
  c = c * mix(0.72, 1.0, v) * mix(1.0, mix(0.88, 1.05, lamp), k) + bg;
  c = pondSpecks(c, hdr, i.pos.xy, min(1.0, live.a), litGain(lit, 0.0));
  let fc = fieldAt(fieldC, i.uv);
  // (the ice's look from fsIce, drawn before the composite wherever the ice is in view: not worked out here)
  var pool: PoolAt;
  if (!LEAN && post.pond.x < 1.0) {
    pool.pd = pondPost(wp - post.world * floor(wp / post.world));
    // (the dry floor's look as the stone cache holds it: worked out when the cache is lit, fsStoneCache)
    pool.mud = vec4f(textureSampleLevel(mudCacheTex, samp, i.uv * stoneXf.xy + stoneXf.zw, 0.0).rgb, 1.0);
  }
  if (!LEAN || ICE) { pool.ice = textureSampleLevel(iceTex, samp, i.uv, 0.0).rgb; }
  c = poolOver(c, wp, pool, post.ppu, k, behind, fc.xy, lit);
  c = extremes(c, fieldWater(fc), behind, bub);
  c = shadeOver(c, wp);
  c = instrument(c, wp, post.ppu);
  // the eyepiece's field stop and the dust on its optics (opticsMain, as the frame's size and the look leave them)
  let op = textureLoad(opticsTex, vec2i(i.pos.xy), 0);
  c += vec3f(0.0, 0.002, 0.008) * op.x;
  c *= op.y;
  c = c * (1.0 - 0.12 * op.z) + vec3f(0.003, 0.0031, 0.0036) * op.z;
  c = lookDisplay(pow(max(c, vec3f(0.0)), vec3f(1.0 / 2.2)), i.pos.xy);
  c += (hash12(i.pos.xy + fract(post.time) * 91.7) - 0.5) / 255.0 * 2.0;
  return vec4f(displayOut(sensor(c, i.pos.xy, k)), 1.0);
}

// loupe: a circular lens composited over the main view
struct LV { @builtin(position) pos: vec4f, @location(0) uv: vec2f };

@vertex fn vsLoupe(@builtin(vertex_index) vi: u32) -> LV {
  let corners = array<vec2f, 6>(vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0), vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0));
  let c = corners[vi];
  let rr = loupe.radius * 1.2 + 4.0;
  let px = loupe.center + c * rr;
  var o: LV;
  o.pos = vec4f(px.x / loupe.res.x * 2.0 - 1.0, 1.0 - px.y / loupe.res.y * 2.0, 0.0, 1.0);
  o.uv = c * rr / loupe.radius;
  return o;
}

// The loupe's view through its lens, at r in its texture's half-widths.
fn loupeScene(r: vec2f) -> vec3f {
  return scene(r * 0.5 + 0.5);
}

@fragment fn fsLoupe(i: LV) -> @location(0) vec4f {
  let k = post.optics;
  let d = length(i.uv);
  if (d > 1.035) {
    // the lens casts a soft shadow, away from the light
    if (k <= 0.0) { discard; }
    let ds = length(i.uv + TO_LIGHT * 0.06);
    return vec4f(0.0, 0.0, 0.0, 0.45 * k * (1.0 - smoothstep(0.98, 1.2, ds)) * loupe.strength);
  }
  // a magnifier's barrel distortion: true scale at the center, the field squeezed toward the rim,
  // where red and blue bend apart and the image softens
  let d2 = d * d;
  var r = i.uv * (1.0 + k * (LOUPE_FIELD - 1.0) * d2) / LOUPE_FIELD;
  // the world under this point of the lens, and the water over it bending the view as in the main view
  // (fsComposite): the rain's rings, the heat's shimmer
  let toR = microView.ppu / (microView.res * 0.5);
  let r0 = r;
  let wp = microView.cam + r0 / toR;
  var pool = poolAt(wp);
  if (iceShownAny()) { pool.ice = iceOver(wp - post.world * floor(wp / post.world), pool.ic, loupe.ppu); }
  let surf = surfaceAt(wp, loupe.ppu, max(microView.res.x, microView.res.y) / microView.ppu, waterRoom(pool), iceWet(pool));
  var bend = surf.shift;
  var water = vec3f(post.heat.x, 0.0, 0.0);
  var bub = Bubbles(vec2f(0.0), 1.0, vec3f(0.0));
  if (post.heatVis >= 0.0) {
    water = waterAt(wp - post.world * floor(wp / post.world));
    let roil = shimmer(wp, water, loupe.ppu) / loupe.ppu;
    r += roil * toR;
    bub = bubblesAt(wp + surf.shift + roil, loupe.ppu, water);
    bend += bub.bend;
  }
  r += keepInFrame(bend * toR, 1.0 + r0, 1.0 - r0, 0.2);
  let ca = r * d2 * d2 * 0.015 * k;
  var hdr = vec3f(loupeScene(r + ca).r, loupeScene(r).g, loupeScene(r - ca).b);
  let soft = d2 * d2 * k;
  var spread = 0.0;
  if (soft > 0.05) {
    let o = vec2f(2.0 * soft / microView.res.x);
    let b = loupeScene(r + o) + loupeScene(r - o) + loupeScene(r + vec2f(o.x, -o.y)) + loupeScene(r - vec2f(o.x, -o.y));
    hdr = mix(hdr, b * 0.25, 0.6 * soft);
    // (its taps soft * √2 pixels out, mixed in by 0.6 * soft)
    spread = 0.85 * soft * soft;
  }
  // (the loupe's own bloom, as the main view's: the blur of its own scene)
  let ru = r * 0.5 + 0.5;
  let bl = textureSampleLevel(bloomTex, samp, ru, 0.0).rgb;
  var lit = sceneLit(wp, surf.light);
  hdr = lookScene(hdr, ru, bl, microView.ppu, microView.res, sunLook(lit), spread);
  hdr = (hdr + bl * post.bloom * (1.0 + SUN_BLOOM * sunLook(lit))) * seaFocus(surf.light, lit) * lit.k;
  var m = 0.0;
  var ml = vec3f(0.0);
  if (k > 0.0) {
    let o = murk(microView.cam, microView.cam, microView.cam, microView.cam, r0 * microView.res * 0.5 / microView.ppu, 1.0 / loupe.ppu);
    ml = murkLayers(vec4f(o.near[0], o.near[1], o.mid, o.far)) * k;
    m = murkSeen(ml);
  }
  let behind = 1.0 / (1.0 + 24.0 * max(hdr.r, max(hdr.g, hdr.b)));
  // the living's share of the pixel's light, and their shadows, from the loupe's own layer of them (as fsComposite)
  let cells = cellShare(textureSampleLevel(src, samp, ru, 0.0), textureSampleLevel(liveTex, samp, ru, 0.0));
  lit.shadow = sunShadow(ru, lit, microView.ppu, microView.res);
  var c = mapsOver(sunGrade(litShow(lookTone(hdr), lit, cells), lit), wp, i.pos.xy, water.x) + vec3f(0.006, 0.006, 0.012) + (murkColor(ml) + floorLit(lit, m) * k) * behind;
  c = pondMicro(c, hdr, microView.cam, r0 * microView.res * 0.5, microView.ppu, loupe.ppu, m, litGain(lit, 0.0));
  // the drought's dry floor and its rain, the frost's ice, the storm's waves, duckweed
  c = poolOver(c, wp, pool, loupe.ppu, k, behind, surf.slope, lit);
  c = extremes(c, water, behind, bub);
  c = shadeOver(c, wp);
  c = lookDisplay(pow(max(c, vec3f(0.0)), vec3f(1.0 / 2.2)), i.pos.xy);
  let vign = smoothstep(1.0, 0.75, d);
  c *= mix(mix(0.55, 0.75, k), 1.0, vign);
  if (k > 0.0) {
    // glass: a soft glint toward the light, and a rim lit on its near side, shadowed on its far side
    let toward = dot(i.uv / max(d, 1e-4), TO_LIGHT);
    let g = i.uv - TO_LIGHT * 0.55;
    let glint = exp(-dot(g, g) * 9.0) * 0.05 + exp(-sqr((d - 0.9) * 22.0)) * smoothstep(0.55, 0.95, toward) * 0.12;
    c += vec3f(0.95, 0.97, 1.0) * glint * k;
    c = sensor(c, i.pos.xy, k);
  }
  let rimCol = mix(vec3f(0.93, 0.9, 0.97), mix(vec3f(0.2, 0.2, 0.24), vec3f(0.97, 0.95, 1.0), 0.5 + 0.5 * dot(i.uv / max(d, 1e-4), TO_LIGHT)), k);
  let ring = smoothstep(0.012 + 0.012 * k, 0.0, abs(d - 1.0)) * 0.85;
  c = mix(c, rimCol, ring);
  let a = select(1.0, smoothstep(1.035, 1.0, d), d > 1.0);
  return vec4f(displayOut(c), a * loupe.strength);
}

// trails: carry last frame's image along with the camera, then fade it
// The history at u: filtered, or (rp.norm, unresolved sprites under a moving camera) pre-normalized bilinear with a
// perceptual (sqrt-space) blend (rp.sq) for small sprites. Raw bilinear spreads inflated coverage (> 1 under trails)
// and sharp 1 px dots in linear space before concave tonemapping and gamma, brightening the view as the camera moves;
// nearest-neighbor pixel snapping (2026-12-06) avoided that blur on paper but jumped the whole history by 1 px every
// time slow pan crossed a pixel (a 5-15% whole-world brightness strobe, worst at 50% render scale with glow off) and
// produced nearest-neighbor banding and +15-40% lift on slow zoom. Dividing each tap by max(1, a) before filtering
// prevents excess coverage from spilling into neighbors, and blending into sqrt-space filtering cancels the gamma
// brightening while staying smooth at every subpixel phase (exact identity at rest and easing to raw bilinear by 6 px).
fn reprojLoad(p: vec2i, lim: vec2i) -> vec4f { return max(textureLoad(src, clamp(p, vec2i(0), lim), 0), vec4f(0.0)); }
fn bilerp4(a: vec4f, b: vec4f, c: vec4f, d: vec4f, f: vec2f) -> vec4f { return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
fn reprojTap(u: vec2f) -> vec4f {
  if (rp.norm <= 0.0) { return textureSampleLevel(src, samp, u, 0.0); }
  let d = vec2f(textureDimensions(src));
  let lim = vec2i(d) - 1;
  let p = u * d - 0.5;
  let i0 = vec2i(floor(p));
  let f = p - vec2f(i0);
  let v00 = reprojLoad(i0, lim);
  let v10 = reprojLoad(i0 + vec2i(1, 0), lim);
  let v01 = reprojLoad(i0 + vec2i(0, 1), lim);
  let v11 = reprojLoad(i0 + vec2i(1, 1), lim);
  let n00 = v00 / max(1.0, v00.a);
  let n10 = v10 / max(1.0, v10.a);
  let n01 = v01 / max(1.0, v01.a);
  let n11 = v11 / max(1.0, v11.a);
  var res = bilerp4(n00, n10, n01, n11, f);
  if (rp.sq > 0.0) {
    let sq = bilerp4(sqrt(n00), sqrt(n10), sqrt(n01), sqrt(n11), f);
    res = mix(res, sq * sq, rp.sq);
  }
  if (rp.norm < 1.0) { res = mix(bilerp4(v00, v10, v01, v11, f), res, rp.norm); }
  return res;
}
@fragment fn fsReproj(i: VO) -> @location(0) vec4f {
  let u = (i.uv - 0.5) * rp.scale + 0.5 + rp.shift;
  if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) { return vec4f(0.0); }
  // trails fade coverage with light, so faded overlaps stay averaged
  return reprojTap(u) * rp.k;
}

// The trails are burnt into the film: each frame's cells show through the water as it bent the view that frame (the
// sea's surface, the raindrops' rings, the heat's haze: field A, which the composite reads), and once in the history
// they stay where they showed. The history lies in the scene unbent and the composite bends the whole scene by this
// frame's field, so carried as fsReproj carries it the trails waved with every wave that passed after they were laid
// down. Carried here instead by the change in the bend since the last frame (fieldWas, that frame's field A; rp.p0
// its ppu, rp.p1 and rp.p2 its size): what the composite showed at a pixel last frame it shows there again. The
// bubbles' and the glass's bends (fsComposite's bub.bend, toolBend) are left out: small, local and costly to work out.
@group(0) @binding(31) var fieldWas: texture_2d<f32>;
// fsComposite's bend at a view's uv, in uv, from a field A of a view res pixels across at ppu pixels a unit
fn viewBend(f: texture_2d<f32>, uv: vec2f, res: vec2f, ppu: f32) -> vec2f {
  let fa = fieldAt(f, uv);
  let pos = uv * res;
  return (fa.zw + keepInFrame(fa.xy * ppu, pos, res - pos, 0.1 * res.y)) / res;
}
@fragment fn fsReprojFilm(i: VO) -> @location(0) vec4f {
  // (the view's pixel that shows the scene at i.uv this frame, near enough: only where the change is read)
  let x = i.uv - viewBend(fieldA, i.uv, post.res, post.ppu);
  let was = (x - 0.5) * rp.scale + 0.5 + rp.shift;
  // (the scene's own place carried with the camera, then this frame's bend there taken off and last frame's put back,
  // so a bend that stayed the same carries the history exactly as fsReproj does)
  let u = (i.uv - 0.5) * rp.scale + 0.5 + rp.shift + viewBend(fieldWas, was, vec2f(rp.p1, rp.p2), rp.p0)
    - viewBend(fieldA, x, post.res, post.ppu) * rp.scale;
  if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) { return vec4f(0.0); }
  return reprojTap(u) * rp.k;
}

// The close-up (the specimen viewer, and the cards' portraits it takes), in the look as the main view has it (no
// maps over it, so the grade is never held back). Live (microView.lit), in the world's light as the main view shows
// it, its bloom its own (bloomTex: the close-up's own blur); a card's portrait unlit and unbloomed, so a species
// looks the same wherever it was caught.
@fragment fn fsPlain(i: VO) -> @location(0) vec4f {
  let wp = microView.cam + (i.uv - 0.5) * microView.res / microView.ppu;
  let live = (microView.lit & 1u) == 1u;
  var lit = sceneLit(wp, 1.0);
  var bl = vec3f(0.0);
  if (live) { bl = textureSampleLevel(bloomTex, samp, i.uv, 0.0).rgb; }
  let sun = select(0.0, sunLook(lit), live);
  var hdr = lookScene(scene(i.uv), i.uv, bl, microView.ppu, microView.res, sun, 0.0);
  var c = lookTone(hdr);
  var gain = 1.0;
  if (live) {
    // (as fsComposite: the bloom, the light's color, the living's share of the light and their shadows)
    hdr = (hdr + bl * post.bloom * (1.0 + SUN_BLOOM * sun)) * lit.k;
    lit.shadow = sunShadow(i.uv, lit, microView.ppu, microView.res);
    c = sunGrade(litShow(lookTone(hdr), lit, cellShare(textureSampleLevel(src, samp, i.uv, 0.0), textureSampleLevel(liveTex, samp, i.uv, 0.0))), lit);
    gain = litGain(lit, 0.0);
  }
  c = pondMicro(c + vec3f(0.006, 0.005, 0.012), hdr, microView.cam, i.pos.xy - microView.res * 0.5, microView.ppu, microView.ppu, 0.0, gain);
  return vec4f(displayOut(lookGrade(pow(max(c, vec3f(0.0)), vec3f(1.0 / 2.2)), i.pos.xy)), 1.0);
}

// Which composite draws this frame (the draws' arguments: the full one, the lean one, the lean one with the ice, with the
// bubbles), run only where the engine's uniforms allow the lean one: it, unless water in view is frozen or warm enough
// for bubbles (which only the GPU knows), then the lean one with that one back, or the full one for both. In view, not
// anywhere: a few hot cells off screen had the full composite drawn in every pixel. The tiles the view covers, with a
// margin past what the ice's dendrites and the bubbles reach and the water's bending moves, wrapping round the world.
@group(0) @binding(20) var<storage, read_write> compArgs: array<u32>;
@group(0) @binding(27) var<storage, read> heatTiles: array<u32>;
@compute @workgroup_size(1) fn compPick() {
  let half = post.res * 0.5 / max(post.ppu, 1e-6) + 3.0;
  let t0 = vec2i(floor((post.cam - half) * ${f(TILES)} / post.world));
  let t1 = vec2i(floor((post.cam + half) * ${f(TILES)} / post.world));
  var cols = 0xffffffffu;
  if (t1.x - t0.x < ${TILES - 1}) {
    cols = 0u;
    for (var t = t0.x; t <= t1.x; t++) { cols |= 1u << u32(((t % ${TILES}) + ${TILES}) % ${TILES}); }
  }
  var ice = 0u;
  var hot = 0u;
  for (var r = 0; r <= min(t1.y - t0.y, ${TILES - 1}); r++) {
    let w = u32((((t0.y + r) % ${TILES}) + ${TILES}) % ${TILES});
    ice |= heatTiles[w] & cols;
    hot |= heatTiles[${TILES}u + w] & cols;
  }
  // (ice or hot water counted with no tile marked: a world just loaded, not yet stepped, whose tiles are not saved)
  var marked = 0u;
  for (var w = 0u; w < ${2 * TILES}u; w++) { marked |= heatTiles[w]; }
  var pick = 1u;
  if ((marked == 0u && (iceShownAny() || hotAny())) || (ice != 0u && hot != 0u)) { pick = 0u; }
  else if (ice != 0u) { pick = 2u; }
  else if (hot != 0u) { pick = 3u; }
  for (var k = 0u; k < 5u; k++) {
    // (the fifth, the ice's look (fsIce), where a composite that adds it draws)
    compArgs[4u * k] = select(0u, 3u, select(k == pick, pick == 0u || pick == 2u, k == 4u)); compArgs[4u * k + 1u] = 1u; compArgs[4u * k + 2u] = 0u; compArgs[4u * k + 3u] = 0u;
  }
}
`;

// The sea (src/sea.js; docs/catastrophes.md): a Tessendorf FFT ocean in SEA_CASCADES cascades of SEA_N^2,
// each patch a whole fraction of the world. seaInit draws each wavenumber's random draw once a world; every frame
// seaSpectrum scales it by the spectrum under the wind as it blows now (the wave systems' sum, within the cascade's
// band, spread about the wind: amp) and turns it to now (h0 e^{iwt} +
// conj(h0(-k)) e^{-iwt}, w rounded to multiples of 2 pi / T so the clock, t modulo T, stays exact) and packs the
// surface's slope (i k h) and its sideways displacement (-i k/|k| h) as two complex fields, fftRows and fftCols invert
// them (radix-2 in workgroup memory, a row or column a workgroup), the last writing the cascade's layer of the sea
// texture (slope x, y; displacement x, y), and seaMip averages it into its mipmaps.
// The page's translucent panels' frosted glass (Engine.setGlass, src/glass.js): the view under each panel blurred, a
// Gaussian of sigma pixels taken along one axis a pass, its taps in pairs read between pixels (one bilinear read
// weighs both). Chrome's backdrop-filter did this at the screen's resolution and redrew it every frame: on an M1 1.5 ms
// of the compositor's work a frame for one panel.
export const GLASS_WGSL = /* wgsl */ `
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var samp: sampler;
// (the axis, in pixels: (1, 0) or (0, 1)), sigma (pixels)
@group(0) @binding(2) var<uniform> gu: vec4f;
@vertex fn vsGlass(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4f {
  let uv = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  return vec4f(uv * 2.0 - 1.0, 0.0, 1.0);
}
@fragment fn fsGlass(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let size = vec2f(textureDimensions(src));
  let sigma = max(gu.z, 0.5);
  let k = -0.5 / (sigma * sigma);
  var c = textureSampleLevel(src, samp, pos.xy / size, 0.0).rgb;
  var w = 1.0;
  let reach = ceil(3.0 * sigma);
  for (var t = 1.0; t <= reach; t += 2.0) {
    let w1 = exp(t * t * k);
    let w2 = exp((t + 1.0) * (t + 1.0) * k);
    let o = gu.xy * (t + w2 / (w1 + w2)) / size;
    let at = pos.xy / size;
    c += (textureSampleLevel(src, samp, at + o, 0.0).rgb + textureSampleLevel(src, samp, at - o, 0.0).rgb) * (w1 + w2);
    w += 2.0 * (w1 + w2);
  }
  // (no brighter than SDR white behind a panel, its words on an HDR display read over it: docs/hdr.md)
  return vec4f(min(c / w, vec3f(1.0)), 1.0);
}
`;

// The ice as drawn (ICE_SHOWN), eased toward the heat field's each drawn frame by k of the way (1 - e^(-dt/τ) of
// real time): an ice edge wanders as cells freeze and thaw in turn, slowly at real time, but at fast speeds a frame
// spans seconds of it and the edge drawn as it stood jumped in and out from frame to frame. Eased, it moves smoothly
// at any speed, as a long exposure shows it. Observational: the simulation reads its own ice.
// Whatever is drawn marks ICE_SHOWN_ANY and its tile (b.heatTiles, after the step's), so the passes that draw ice run
// until it has faded out (iceArgsMain clears the word first; what is left under 0.002 ends).
export const ICE_SHOW_WGSL = /* wgsl */ `
struct IceShow { k: f32, cells: u32, w: u32, h: u32 };
@group(0) @binding(0) var<storage, read_write> heat: array<atomic<u32>>;
@group(0) @binding(1) var<uniform> u: IceShow;
@group(0) @binding(2) var<storage, read_write> tiles: array<atomic<u32>>;
@group(0) @binding(3) var<storage, read_write> args: array<u32>;
// iceShowMain's workgroups (b.iceArgs): none when the simulation holds no ice (ICE_N) and none is drawn
// (ICE_SHOWN_ANY), where it would ease nothing toward nothing; every grid cell's otherwise. Only the GPU knows either.
@compute @workgroup_size(1) fn iceArgsMain() {
  let any = atomicLoad(&heat[${4 * MAX_CELLS}u]) | atomicLoad(&heat[${ICE_SHOWN_ANY}u]);
  atomicStore(&heat[${ICE_SHOWN_ANY}u], 0u);
  args[0] = select(0u, (u.cells + 63u) / 64u, any != 0u); args[1] = 1u; args[2] = 1u;
}
@compute @workgroup_size(64) fn iceShowMain(@builtin(global_invocation_id) gid: vec3u) {
  let c = gid.x;
  if (c >= u.cells) { return; }
  let ice = bitcast<f32>(atomicLoad(&heat[${3 * MAX_CELLS}u + c]));
  var s = mix(bitcast<f32>(atomicLoad(&heat[${ICE_SHOWN}u + c])), ice, u.k);
  if (ice == 0.0 && s < 0.002) { s = 0.0; }
  atomicStore(&heat[${ICE_SHOWN}u + c], bitcast<u32>(s));
  if (s > 0.0) {
    atomicOr(&heat[${ICE_SHOWN_ANY}u], 1u);
    let t = min(vec2u((vec2f(f32(c % u.w), f32(c / u.w)) + 0.5) * ${TILES}.0 / vec2f(f32(u.w), f32(u.h))), vec2u(${TILES - 1}u));
    atomicOr(&tiles[t.y], 1u << t.x);
  }
}
// Each ice grain's hexagonal axis index and frozen domain share (packed at ICE_AXES as m + grainShare * 0.5).
// Aligns to the approaching front via a 3x3 Sobel stencil, then locks (m + 6, identical angle mod 2pi) once ice
// enters the 3x3 neighborhood until all 9 cells melt back below 0.002.
const ICE_GS = ${f(ICE_GRAIN)};
fn shownAt(x: i32, y: i32) -> f32 {
  let g = vec2i(i32(u.w), i32(u.h));
  let w = (vec2i(x, y) % g + g) % g;
  return bitcast<f32>(atomicLoad(&heat[${ICE_SHOWN}u + u32(w.y) * u.w + u32(w.x)]));
}
fn hashI(p: vec2f) -> f32 {
  var p3 = fract(vec3f(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
@compute @workgroup_size(64) fn iceAxesMain(@builtin(global_invocation_id) gid: vec3u) {
  let world = vec2f(f32(u.w), f32(u.h));
  let N = max(round(world / ICE_GS), vec2f(3.0));
  let n = u32(N.x) * u32(N.y);
  if (gid.x >= n) { return; }
  let cell = vec2f(f32(gid.x % u32(N.x)), f32(gid.x / u32(N.x)));
  let th = hashI(cell + 0.37) * 6.2831853;
  let ctr = (cell + vec2f(hashI(cell + 31.0), hashI(cell + 48.3)) * 0.64 + 0.18) * (world / N);
  let uc = ctr - 0.5;
  let ic = vec2i(floor(uc));
  let tc = uc - floor(uc);
  let ctrShare = mix(mix(shownAt(ic.x, ic.y), shownAt(ic.x + 1, ic.y), tc.x),
                     mix(shownAt(ic.x, ic.y + 1), shownAt(ic.x + 1, ic.y + 1), tc.x), tc.y);
  let cx = i32(round(uc.x));
  let cy = i32(round(uc.y));
  let tl = shownAt(cx - 1, cy - 1); let tc0 = shownAt(cx, cy - 1); let tr = shownAt(cx + 1, cy - 1);
  let ml = shownAt(cx - 1, cy);     let mc0 = shownAt(cx, cy);     let mr = shownAt(cx + 1, cy);
  let bl = shownAt(cx - 1, cy + 1); let bc0 = shownAt(cx, cy + 1); let br = shownAt(cx + 1, cy + 1);
  let max3x3 = max(max(max(tl, tc0), max(tr, ml)), max(max(mc0, mr), max(max(bl, bc0), br)));
  let avg3x3 = (4.0 * mc0 + 2.0 * (tc0 + ml + mr + bc0) + (tl + tr + bl + br)) * 0.0625;
  let grainShare = clamp(max(ctrShare, avg3x3), 0.0, 0.99);

  let at = ${ICE_AXES}u + gid.x;
  let prev = bitcast<f32>(atomicLoad(&heat[at]));
  var m = floor(prev);
  let locked = m >= 6.0 && u.k < 1.0 && max3x3 >= 0.002;
  if (!locked) {
    if (u.k >= 1.0) { m = 0.0; }
    else if (m >= 6.0) { m = m - 6.0; }
    let gr = -vec2f((tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl), (bl + 2.0 * bc0 + br) - (tl + 2.0 * tc0 + tr));
    if (length(gr) > 1e-4) {
      var best = 0.0;
      var bd = -1e9;
      for (var k = 0; k < 6; k++) {
        let a = th + f32(k) * 1.0471976;
        let dk = dot(gr, vec2f(cos(a), sin(a)));
        if (dk > bd) { bd = dk; best = f32(k); }
      }
      m = best;
    }
    if (max3x3 >= 0.01) { m = m + 6.0; }
  }
  atomicStore(&heat[at], bitcast<u32>(m + grainShare * 0.5));
}
`;

export const SEA_WGSL = /* wgsl */ `
const N = ${SEA_N}u;
const BITS = ${Math.log2(SEA_N)}u;
const TAU = 6.283185307;
struct SeaU {
  casc: array<vec4f, ${SEA_CASCADES}>, // patch (x, y), band (k0, k1)
  sys: array<vec4f, ${SEA.systems.length}>, // each system's peak wavenumber, spectrum scale and spread
  wave: vec4f, // the wind's direction now, the spectrum's fall above a peak, the peaks' enhancement, the damping wavenumber
  clock: vec4f, // t modulo T, 2 pi / T, the wind ripples' angular frequency at their peak, their peak wavenumber
  shape: vec4f, // beta (frequency as k^beta)
  seed: vec4u,
  // the layers turned, in order (the cascades that hold waves, then the heights): each one's layer and the frequencies
  // it holds, |f| <= y across and z down (seaBands); the rest of its spectrum stays zero
  lay: array<vec4u, ${SEA_LAYERS}>,
};
@group(0) @binding(0) var<uniform> sea: SeaU;
@group(0) @binding(1) var<storage, read_write> h0: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> work: array<vec4f>;
@group(0) @binding(3) var seaOut: texture_storage_2d_array<rgba16float, write>;
@group(0) @binding(4) var mipIn: texture_2d_array<f32>;

// the t-th of a band's 2f + 1 frequencies (0..f, then -f..-1) as its index in the grid
fn bandAt(t: u32, f: u32) -> u32 { return select(t, t + N - (2u * f + 1u), t > f); }

fn waveK(c: u32, i: u32, j: u32) -> vec2f {
  let f = vec2f(f32(i), f32(j)) - select(vec2f(0.0), vec2f(f32(N)), vec2u(i, j) >= vec2u(N / 2u));
  return TAU * f / sea.casc[c].xy;
}
fn pcg(v: u32) -> u32 {
  let s = v * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
// a standard complex Gaussian for wavenumber (i, j) of cascade c, fixed by the storm's seed
fn gauss(c: u32, i: u32, j: u32) -> vec2f {
  let a = pcg(pcg(pcg(sea.seed.x ^ (c * 0x9e3779b9u)) ^ i) ^ (j * 0x85ebca6bu));
  let b = pcg(a ^ 0x68e31da4u);
  let u1 = (f32(a >> 8u) + 0.5) / 16777216.0;
  let u2 = f32(b >> 8u) / 16777216.0;
  return sqrt(-2.0 * log(u1)) * vec2f(cos(TAU * u2), sin(TAU * u2)) * 0.70710678;
}
// the height spectrum at wavenumber (i, j) of cascade c, as an amplitude: sqrt(Phi dk / 2), within its band only
fn amp(c: u32, i: u32, j: u32) -> f32 {
  let kv = waveK(c, i, j);
  let k = length(kv);
  let band = sea.casc[c];
  if (k < band.z || k >= band.w || k <= 0.0) { return 0.0; }
  let off = abs(cos((atan2(kv.y, kv.x) - sea.wave.x) * 0.5));
  var phi = 0.0;
  for (var s = 0u; s < ${SEA.systems.length}u; s++) {
    let kp = sea.sys[s].x;
    let sig = select(0.09, 0.07, k < kp);
    let e = sqrt(k / kp) - 1.0;
    let r = exp(-e * e / (2.0 * sig * sig));
    phi += sea.sys[s].y * pow(k, -sea.wave.y) * exp(-1.25 * (kp / k) * (kp / k)) * pow(sea.wave.z, r) * pow(off, 2.0 * sea.sys[s].z);
  }
  let dk = TAU * TAU / (band.x * band.y);
  return sqrt(phi * exp(-(k / sea.wave.w) * (k / sea.wave.w)) * dk * 0.5);
}

@compute @workgroup_size(16, 16) fn seaInit(@builtin(global_invocation_id) g: vec3u) {
  let c = g.z;
  let i = g.x;
  let j = g.y;
  let mi = (N - i) % N;
  let mj = (N - j) % N;
  let m = gauss(c, mi, mj);
  h0[(c * N + j) * N + i] = vec4f(gauss(c, i, j), m.x, -m.y);
}

fn cmul(a: vec2f, b: vec2f) -> vec2f { return vec2f(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }

// the height of cascade c's wave (i, j) now (none at k = 0)
fn waveH(c: u32, i: u32, j: u32) -> vec2f {
  let at = (c * N + j) * N + i;
  let k = length(waveK(c, i, j));
  if (k <= 0.0) { return vec2f(0.0); }
  let w0 = sea.clock.y;
  let w = round(sea.clock.z * pow(k / sea.clock.w, sea.shape.x) / w0) * w0;
  let ph = w * sea.clock.x;
  let e = vec2f(cos(ph), sin(ph));
  // the amplitudes under the wind as it blows now (amp), so a turning wind fades the waves along its old way and
  // raises them along its new one, the sea following it rather than jumping
  let s = h0[at];
  return cmul(s.xy * amp(c, i, j), e) + cmul(s.zw * amp(c, (N - i) % N, (N - j) % N), vec2f(e.x, -e.y));
}

// over the band's rows only, each whole (the rows' FFT leaves them full: the frequencies past the band zeroed again)
@compute @workgroup_size(16, 16) fn seaSpectrum(@builtin(global_invocation_id) g: vec3u) {
  let lay = sea.lay[g.z];
  if (g.y > 2u * lay.z) { return; }
  let x = g.x;
  let y = bandAt(g.y, lay.z);
  let at = (lay.x * N + y) * N + x;
  let fx = select(x, N - x, x >= N / 2u);
  if (fx > lay.y) { work[at] = vec4f(0.0); return; }
  // the heights, in the layer after the cascades', cascade c's in channel c: each height is real, so two share a
  // complex field, one as its real part and the other as its imaginary (a + i b inverts to a + i b)
  if (lay.x == ${SEA_CASCADES}u) {
    var o = array<f32, 4>();
    for (var c = 0u; c < ${SEA_CASCADES}u; c++) {
      let h = waveH(c, x, y);
      let v = select(h, vec2f(-h.y, h.x), (c & 1u) == 1u);
      o[c & 2u] += v.x;
      o[(c & 2u) + 1u] += v.y;
    }
    work[at] = vec4f(o[0], o[1], o[2], o[3]);
    return;
  }
  let c = lay.x;
  let kv = waveK(c, x, y);
  let k = length(kv);
  if (k <= 0.0) { work[at] = vec4f(0.0); return; }
  let h = waveH(c, x, y);
  // slope x + i slope y: i kx h + i (i ky h); displacement x + i displacement y: -i kx/k h + ky/k h
  let ih = vec2f(-h.y, h.x);
  let A = ih * kv.x + vec2f(-ih.y, ih.x) * kv.y;
  let B = -ih * (kv.x / k) + h * (kv.y / k);
  work[at] = vec4f(A, B);
}

// one inverse FFT of SEA_N points in workgroup memory (both packed fields at once), from bit-reversed order
var<workgroup> line: array<vec4f, ${SEA_N}>;
fn fftLine(t: u32) {
  for (var s = 0u; s < BITS; s++) {
    workgroupBarrier();
    let half = 1u << s;
    let pos = t & (half - 1u);
    let i0 = ((t >> s) << (s + 1u)) + pos;
    let i1 = i0 + half;
    let a = TAU * f32(pos) / f32(half * 2u);
    let w = vec2f(cos(a), sin(a));
    let u = line[i0];
    let v = line[i1];
    let vw = vec4f(cmul(v.xy, w), cmul(v.zw, w));
    line[i0] = u + vw;
    line[i1] = u - vw;
  }
  workgroupBarrier();
}
fn rev(i: u32) -> u32 { return reverseBits(i) >> (32u - BITS); }

// the band's rows only (the rest are zero, and stay so)
@compute @workgroup_size(${SEA_N / 2}) fn fftRows(@builtin(local_invocation_id) l: vec3u, @builtin(workgroup_id) wg: vec3u) {
  let lay = sea.lay[wg.y];
  if (wg.x > 2u * lay.z) { return; }
  let t = l.x;
  let base = (lay.x * N + bandAt(wg.x, lay.z)) * N;
  line[rev(t)] = work[base + t];
  line[rev(t + N / 2u)] = work[base + t + N / 2u];
  fftLine(t);
  work[base + t] = line[t];
  work[base + t + N / 2u] = line[t + N / 2u];
}

@compute @workgroup_size(${SEA_N / 2}) fn fftCols(@builtin(local_invocation_id) l: vec3u, @builtin(workgroup_id) wg: vec3u) {
  let t = l.x;
  let col = wg.x;
  let layer = sea.lay[wg.y].x;
  let base = layer * N * N + col;
  line[rev(t)] = work[base + t * N];
  line[rev(t + N / 2u)] = work[base + (t + N / 2u) * N];
  fftLine(t);
  textureStore(seaOut, vec2u(col, t), layer, line[t]);
  textureStore(seaOut, vec2u(col, t + N / 2u), layer, line[t + N / 2u]);
}

// one mip level from the one above it: the average of its 2 × 2
@compute @workgroup_size(8, 8) fn seaMip(@builtin(global_invocation_id) g: vec3u) {
  let size = textureDimensions(seaOut);
  if (any(g.xy >= size)) { return; }
  let p = vec2i(g.xy * 2u);
  let layer = sea.lay[g.z].x;
  let c = i32(layer);
  let v = textureLoad(mipIn, p, c, 0) + textureLoad(mipIn, p + vec2i(1, 0), c, 0) + textureLoad(mipIn, p + vec2i(0, 1), c, 0) + textureLoad(mipIn, p + vec2i(1, 1), c, 0);
  textureStore(seaOut, g.xy, layer, v * 0.25);
}
`;

// The main view's micro-suspension, speck by speck. pondMicro searches every pixel's neighboring
// lattice slots in each octave and phase; here a compute pass visits each slot near the view once,
// keeps the objects pondMicro would draw and places each on screen, and every speck is then one
// tight quad whose fragments run only microBody, additively into microTex. The same bodies, in the
// same clumps, drifting with the same currents, though not at pondMicro's exact positions.
export const MICRO_SPECKS = 262144;
export const MICRO_WGSL = COMMON + POST_STRUCT + /* wgsl */ `
struct MicroU {
  lists: array<vec4i, 6>, // first slot x, y; slots across, down
  phases: array<vec4f, 6>, // phase weight, tau, cycle, octave
  start: array<vec4u, 2>, // first thread of each list
  total: u32, nLists: u32, ppu: f32, cap: u32,
  res: vec2f, cam: vec2f,
};
// center and quad axes in pixels; extent: the quad's half-size in slot units; gain: weight × abundance × occupancy
struct Speck { center: vec2f, ax: vec2f, ay: vec2f, extent: f32, gain: f32, h: vec4f, spacing: f32, depth: f32, p0: f32, p1: f32 };
@group(0) @binding(0) var<uniform> post: Post;
@group(0) @binding(1) var<uniform> mu: MicroU;
@group(0) @binding(2) var<storage, read_write> specks: array<Speck>;
@group(0) @binding(3) var<storage, read_write> args: array<atomic<u32>, 4>;
@group(0) @binding(4) var<storage, read> specksR: array<Speck>;
@group(0) @binding(5) var samp: sampler;
@group(0) @binding(6) var murkTex: texture_2d<f32>;
${MICRO_FNS}
// how far the current carries a speck over tau seconds (pondMicro's backtrace)
fn backtrace(wp: vec2f, tau: f32) -> vec2f {
  let velocity = postFlowAt(wp, post.simTime);
  return postFlowAt(wp - velocity * (tau * 0.5), post.simTime - tau * 0.5) * tau;
}

@compute @workgroup_size(64) fn microSpecks(@builtin(global_invocation_id) gid: vec3u, @builtin(num_workgroups) nw: vec3u) {
  let id = gid.x + gid.y * nw.x * 64u;
  if (id >= mu.total) { return; }
  var k = 0u;
  for (var j = 1u; j < mu.nLists; j++) { if (id >= mu.start[j / 4u][j % 4u]) { k = j; } }
  let list = mu.lists[k];
  let ph = mu.phases[k];
  let local = id - mu.start[k / 4u][k % 4u];
  let slot = vec2f(f32(list.x + i32(local % u32(list.z))), f32(list.y + i32(local / u32(list.z))));
  let octave = ph.w;
  let tau = ph.y;
  let cycle = ph.z;
  let spacing = select(select(0.008, 0.035, octave < 1.5), 0.055, octave < 0.5);
  let depth = select(1.0, 0.72, octave < 0.5);
  let ppu = mu.ppu;
  let L = microLattice(spacing, octave, depth);
  let canonical = round(slot - L.lattice * floor(L.inverse * slot + 0.000001));
  let seed = canonical + vec2f(octave * 71.0 + cycle * 37.1, cycle * 91.7);
  let count = u32(microHash(seed).w * 3.999);
  for (var object = 0u; object < count; object++) {
    let h = microHash(seed + f32(object) * vec2f(123.3, 217.7) + 13.7);
    // microBody's own culls, which depend only on the object and the zoom
    let size = mix(0.55, 1.55, h.w);
    if (smoothstep(0.6, 1.6, spacing * size * 0.075 * ppu) <= 0.0) { continue; }
    if (depth >= 1.0 && (0.05 + h.y * 0.025) * microWidth(u32(h.z * 8.0)) * spacing * size * ppu <= 0.45) { continue; }
    // Where the body floats: its lattice point, displaced by the domain warp and then carried by the
    // current. Each term is smooth in time, so a speck glides; generations fade in and out (weight).
    let jitter = 0.012 * sin(vec2f(post.simTime * 0.53, post.simTime * 0.41) + h.yz * TAU);
    let home = L.world * (L.inverse * (slot + h.xy + jitter - L.offset));
    let n = microNoise(home / L.world * L.patchCells, L.patchCells);
    let density = smoothstep(0.18, 0.82, n.z);
    let occupied = smoothstep(h.w - 0.12, h.w + 0.12, density) * density;
    if (occupied <= 0.0) { continue; }
    let xin = home - L.world * (L.inverse * ((n.xy - 0.5) * 1.3));
    let wp = xin + mu.cam * (1.0 - depth) + backtrace(xin, tau) * depth;
    let Ji = mat2x2f(L.inverse[0] * L.world, L.inverse[1] * L.world);
    // the body reaches about 0.25 of its size in q, plus its antialiasing; pondMicro skips slots beyond 0.5
    let aa = 0.65 / (spacing * size * ppu);
    let extent = min((0.26 + 1.2 * aa) * size, 0.52);
    var sp: Speck;
    sp.center = (wp - mu.cam) * ppu + mu.res * 0.5;
    sp.ax = Ji[0] * (extent * ppu);
    sp.ay = Ji[1] * (extent * ppu);
    let reach = abs(sp.ax) + abs(sp.ay);
    if (any(sp.center + reach < vec2f(0.0)) || any(sp.center - reach > mu.res)) { continue; }
    sp.extent = extent;
    sp.gain = mix(0.45, 1.0, density) * occupied * ph.x;
    sp.h = h;
    sp.spacing = spacing;
    sp.depth = depth;
    let at = atomicAdd(&args[1], 1u);
    if (at < mu.cap) { specks[at] = sp; }
  }
}

struct SV {
  @builtin(position) pos: vec4f,
  @location(0) q: vec2f,
  @location(1) @interpolate(flat) h: vec4f,
  @location(2) @interpolate(flat) misc: vec3f, // spacing, depth, gain
};
@vertex fn vsSpeck(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> SV {
  var o: SV;
  o.pos = vec4f(2.0, 2.0, 0.0, 1.0);
  if (ii >= mu.cap) { return o; }
  let s = specksR[ii];
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  let px = s.center + s.ax * corner.x + s.ay * corner.y;
  o.pos = vec4f(px.x / mu.res.x * 2.0 - 1.0, 1.0 - px.y / mu.res.y * 2.0, 0.0, 1.0);
  o.q = corner * s.extent;
  o.h = s.h;
  o.misc = vec3f(s.spacing, s.depth, s.gain);
  return o;
}
@fragment fn fsSpeck(i: SV) -> @location(0) vec4f {
  let j = 0.012 * sin(vec2f(post.simTime * 0.53, post.simTime * 0.41) + i.h.yz * TAU);
  let qp = i.q + j;
  if (dot(qp, qp) > 0.25) { return vec4f(0.0); }
  var g = microBody(i.q, i.h, i.misc.x, mu.ppu, i.misc.y, i.misc.z);
  // the soft plane lies below the mud, which veils it
  if (i.misc.y < 1.0) { g *= 1.0 - 0.6 * murkSeen(murkLayers(textureSampleLevel(murkTex, samp, i.pos.xy / mu.res, 0.0))) * post.optics; }
  return g;
}
`;

// Physics-based low-Reynolds-number flagella (compute solver + tapered Catmull-Rom darkfield ribbon pass).
// Simulates a 6-node elastohydrodynamic filament per visible resolved swimmer using Resistive Force Theory
// anisotropic drag, real water currents (openFlow) + micro-eddy curl, active travelling curvature waves when
// swimming, and passive floating/twirling in the water when resting or coasting. Observational only.
export const FLAGELLA_WGSL = COMMON + ANIM_WGSL + /* wgsl */ `
struct FlagU {
  first: array<vec4i, 2>,
  count: array<vec4u, 2>,
  grid: vec4u,
  waves: array<vec4f, 4>,
  wavePh: vec4f,
  weather: vec4f, // x: current gain, y: flow scale, z: simClockT, w: viewPointSize
  anim: vec4f, // x: the cells' own motion's clock (Engine._animTick): a flagellum beats at the world's pace
};
struct Flagellum {
  id: u32, time: f32, phase: f32, effort: f32,
  root: vec2f,
  n1: u32, n2: u32, n3: u32, n4: u32, n5: u32,
  info: u32,
};
struct FlagView {
  cam: vec2f, world: vec2f, res: vec2f,
  ppu: f32, pointSize: f32, pointGain: f32, lineGain: f32,
  linkR: f32, time: f32, selId: u32, matterGain: f32,
  focusOn: u32, roleMask: u32, stateMode: u32, mute: f32,
  memberKind: u32, memberN: u32, detail: u32, culled: u32,
  splat: f32, tightFrom: f32, level: f32, flags: u32,
  interiorFrom: f32, tightSpan: f32,
};
@group(0) @binding(0) var<uniform> fu: FlagU;
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
@group(0) @binding(2) var<storage, read> genomes: array<Genome>;
@group(0) @binding(3) var<storage, read> intent: array<vec4u>;
@group(0) @binding(4) var<storage, read> cellStart: array<u32>;
@group(0) @binding(5) var<storage, read> sway: array<Sway>;
@group(0) @binding(6) var<storage, read_write> flagella: array<Flagellum>;
@group(0) @binding(7) var<storage, read_write> flagList: array<vec4u>;
@group(0) @binding(8) var<storage, read_write> flagArgs: array<atomic<u32>, 4>;
${SWAY_SLOTS}

fn flagSwayAt(id: u32) -> Sway {
  let n = arrayLength(&sway);
  let st = sway[id % n];
  if (st.id == id) { return st; }
  return sway[swaySlot2(id, n)];
}
fn flagSlotOf(id: u32, now: f32) -> u32 {
  let n = arrayLength(&flagella);
  let a = id % n;
  if (flagella[a].id == id) { return a; }
  var age = now - flagella[a].time;
  if (age < 0.0) { age += SIM_WRAP; }
  let b = swaySlot2(id, n);
  return select(a, b, flagella[b].id == id || age < 0.5);
}
const FLAG_LIVE_AT = ${MAX_CELLS + 1}u;
fn flagCellRange(wg: vec3u) -> vec2u {
  let v = wg.z;
  if (any(wg.xy >= fu.count[v].xy)) { return vec2u(0u); }
  let g = vec2i(fu.grid.xy);
  let at = fu.first[v].xy + vec2i(wg.xy);
  if (v == 1u) {
    let o = (at - fu.first[0].xy) - g * vec2i(floor(vec2f(at - fu.first[0].xy) / vec2f(g)));
    if (all(vec2u(o) < fu.count[0].xy)) { return vec2u(0u); }
  }
  let c = (at % g + g) % g;
  let cell = u32(c.y) * fu.grid.x + u32(c.x);
  let s0 = cellStart[cell];
  let lv = cellStart[FLAG_LIVE_AT + cell];
  return vec2u(s0, min(s0 + lv, cellStart[cell + 1u]));
}
fn flagFlowAt(pos: vec2f, t: f32) -> vec2f {
  var v = vec2f(0.0);
  for (var k = 0u; k < 4u; k++) {
    let w = fu.waves[k];
    let ph = w.x * pos.x + w.y * pos.y + w.z * fu.weather.z + fu.wavePh[k];
    v += vec2f(w.y, -w.x) * (cos(ph) * w.w / max(length(w.xy), 1e-4));
  }
  // Subtle micro-eddy curl so passive flagella gently drift, coil and twirl even in calm water
  let eddy = vec2f(
    sin(pos.y * 9.5 + t * 0.85) * cos(pos.x * 7.2 - t * 0.62),
    -cos(pos.x * 9.1 - t * 0.78) * sin(pos.y * 7.6 + t * 0.54)
  ) * 0.085;
  return v * fu.weather.x + eddy;
}
fn flagWrap(d: vec2f, world: vec2f) -> vec2f { return d - world * round(d / world); }

@compute @workgroup_size(64)
fn flagellaStep(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) l: u32) {
  let r = flagCellRange(wg);
  if (r.x >= r.y) { return; }
  let world = vec2f(fu.grid.xy);
  // now: the motion's clock, which stands still while the world is paused; rt: real time, which the sway records keep
  let now = fu.anim.x;
  let rt = bitcast<f32>(fu.grid.z);
  for (var i = r.x + l; i < r.y; i += 64u) {
    let p = parts[i];
    if (p.kind < FIRST_LIFE) { continue; }
    let g = &genomes[p.kind];
    // Producers (g.photo > 0.55) get zero swimming thrust in lifeMain, and anchored holdfasts (advect < 0.35)
    // stay rooted to the substrate: neither grows a flagellum!
    let effSwim = g.swim * (1.0 - clamp(g.photo, 0.0, 1.0));
    if (effSwim <= 0.22 || g.photo > 0.55 || g.advect < 0.35) { continue; }
    let cause = p.info & 15u;
    let size = g.size * (1.0 - 0.12 * f32(roleOf(p.info)));
    if (size * fu.weather.w < 6.5) { continue; }
    // Bonded colony/tissue cells (and tree/tail stalks) do not trail flagella; only free-swimming individuals do
    let it = intent[i];
    if (g.adhesion > ${f(DEFAULT_K.adhMin)} && (it.z != NONE || it.w != NONE)) { continue; }
    if (g.dev.x >= 0x80000000u || tailCell(*g, p.info)) {
      let mom = it.z;
      if (mom < arrayLength(&parts) && mom != i && parts[mom].kind == p.kind) { continue; }
    }
    // Species locomotion diversity: ~30% of free swimmers (plus slow amoeboid lobose/desmid/radiate crawlers)
    // are ciliates or amoeboid gliders without flagella; ~70% are single- or twin-flagellated swimmers
    let spHash = pcgHash(g.serial ^ 0x9e3779b9u);
    let shapeCls = u32(clamp(floor(g.shape), 0.0, 11.0));
    let amoeboidShape = shapeCls == 0u || shapeCls == 2u || shapeCls == 3u;
    if ((spHash % 10u) < 3u || (amoeboidShape && effSwim < 0.85)) { continue; }
    let st = flagSwayAt(p.id);
    let hasSt = st.id == p.id && abs(fract((rt - st.time) / SIM_WRAP + 0.5) - 0.5) * SIM_WRAP < 0.25;
    // a cell going dormant folds its flagellum in as it curls up (the sleep its record eases over SLEEP_T: shorter,
    // coiled against the body, gone only once folded), and unfolds it waking; a cyst with no record has none
    let sleep = select(select(0.0, 1.0, cause == CYST), unpack2x16float(st.sleep).x, hasSt);
    if (sleep > 0.95) { continue; }
    let fold = smoothstep(0.0, 0.9, sleep);

    let radius = 0.085 * size;
    let seed = renderHash(p.id);
    let spLen = 1.10 + 0.85 * (f32(spHash & 0xffffu) * (1.0 / 65536.0)) + 0.32 * min(effSwim, 1.2);
    let segLen = radius * spLen * 0.2 * (1.0 - 0.85 * fold); // 5 segments -> 6 nodes
    let vel = select(p.vel, unpack2x16float(st.vel), hasSt);
    let face = select(dirz(vel), dirz(unpack2x16float(st.face)), hasSt);
    let dir = select(vec2f(cos(seed * TAU), sin(seed * TAU)), face, dot(face, face) > 1e-6);
    let perp = vec2f(-dir.y, dir.x);
    let pace = select(0.0, unpack2x16float(st.faceW).y, hasSt) * (1.0 - 0.72 * min(g.calcify, 1.0)) * (1.0 - sleep);
    let bend2 = select(0.0, unpack2x16float(st.bend2).x, hasSt);
    let visOff = select(vec2f(0.0), unpack2x16float(st.visOff), hasSt);
    var lungeOff = vec2f(0.0);
    if (hasSt) {
      let m = st.actInfo & 15u;
      let aT = unpack2x16float(st.actTime);
      if (m >= 1u && m <= 4u && aT.y > 0.01 && aT.x < aT.y) {
        let partR = f32((st.actInfo >> 12u) & 255u) / 255.0 * 0.4;
        lungeOff = actLungeStep(m, clamp(aT.x / aT.y, 0.0, 1.0), flagWrap(st.actTarget - p.pos, world), radius, partR);
      }
    }
    let aspect = (0.82 + renderHash(g.serial ^ g.sig[0].y) * 0.38 + min(g.swim, 1.5) * 0.10) * (1.0 + 0.3 * pace);
    let cellPos = p.pos + visOff + lungeOff;
    let rootPos = cellPos - dir * (0.58 * radius * aspect) + perp * (bend2 * 0.34 * radius);

    let slot = flagSlotOf(p.id, now);
    let was = flagella[slot];
    var dt = now - was.time;
    if (dt < 0.0) { dt += SIM_WRAP; }
    // (paused, the clock stands: dt 0 holds the flagellum as it was, mid-beat)
    let fresh = was.id != p.id || dt > 0.45;

    var nodes: array<vec2f, 6>;
    nodes[0] = vec2f(0.0);
    var phase = seed * TAU;
    var effort = 0.0;
    let speedR = length(vel) / max(radius, 1e-4);
    let targetEffort = smoothstep(0.28, 2.1, speedR) * clamp(effSwim, 0.0, 1.25) * (1.0 - sleep);

    if (fresh) {
      effort = targetEffort;
      for (var k = 1u; k < 6u; k++) {
        let f = f32(k);
        let sway0 = 0.16 * sin(f * 1.15 + phase) * (f * 0.2);
        nodes[k] = (-dir * (f * segLen)) + perp * (sway0 * segLen);
      }
    } else {
      let shift = flagWrap(was.root - rootPos, world);
      nodes[1] = unpack2x16float(was.n1) + shift;
      nodes[2] = unpack2x16float(was.n2) + shift;
      nodes[3] = unpack2x16float(was.n3) + shift;
      nodes[4] = unpack2x16float(was.n4) + shift;
      nodes[5] = unpack2x16float(was.n5) + shift;
      effort = mix(was.effort, targetEffort, 1.0 - exp(-dt / 0.14));
      let beatTempo = mix(0.66, 1.38, (f32((spHash >> 8u) & 255u) / 255.0) * 0.55 + renderHash(p.id ^ 0x2c1b3c6du) * 0.45);
      phase = fract((was.phase + dt * (1.4 + 12.5 * effort) * beatTempo) / TAU) * TAU;

      if (dt > 0.0) {
        // Low-Reynolds-number elastohydrodynamic update (RFT anisotropic drag + water current advection + active wave)
        let subs = min(ceil(dt * 60.0), 4.0);
        let hs = dt / max(subs, 1.0);
        let waveK = 1.25 + 0.45 * (f32((spHash >> 16u) & 255u) / 255.0);
        let baseAng = atan2z(-dir.y, -dir.x);
        let fluidBase = flagFlowAt(rootPos, now);
        // Relative water wake behind the swimming cell
        let wakeV = fluidBase - vel * 0.35;
        for (var s = 0.0; s < subs; s += 1.0) {
          let subT = now - (subs - 1.0 - s) * hs;
          var prevAng = baseAng;
          for (var k = 1u; k < 6u; k++) {
            let fk = f32(k);
            let u = fk * 0.2;
            let dSeg = nodes[k] - nodes[k - 1u];
            let tang = dirz(dSeg);
            let norm = vec2f(-tang.y, tang.x);

            // Local fluid velocity with per-node shear eddy -> passive curling & twirling when not beating!
            let nodeWorld = rootPos + nodes[k];
            let localEddy = vec2f(
              sin(nodeWorld.y * 14.0 + subT * 1.25 + seed * TAU + fk * 0.85),
              cos(nodeWorld.x * 14.0 - subT * 1.15 + seed * 11.0 - fk * 0.75)
            ) * (0.28 * radius * (1.25 - 0.80 * effort));
            let fluidV = wakeV + localEddy;

            // Anisotropic Resistive Force Theory drag: sideways fluid push carries twice as strongly as axial flow
            let vPar = dot(fluidV, tang);
            let vPerp = dot(fluidV, norm);
            let advect = (tang * (vPar * 0.62) + norm * (vPerp * 1.25)) * (1.0 - 0.50 * effort);
            nodes[k] += advect * hs;

            // Elastic bending + active travelling curvature wave (relaxes smoothly when resting -> curls & twirls in currents)
            let curDir = dirz(nodes[k] - nodes[k - 1u]);
            let curAng = atan2z(curDir.y, curDir.x);
            let waveAmp = (0.26 + 0.46 * u) * effort;
            let targetKappa = waveAmp * sin(fk * waveK - phase);
            // Organic fluid-driven helical curl when passive so resting flagella form loose loops and twirls
            let swirlDir = select(-1.0, 1.0, fract(seed * 13.7) > 0.5);
            let restCurl = (1.0 - effort) * (0.34 * swirlDir * (0.4 + 0.6 * u) * sin(subT * (0.75 + 0.45 * seed) + seed * 19.0 + fk * 0.55)
              + 0.22 * cos(subT * 0.55 - fk * 0.9 + seed * 31.0));
            // (folding in: each joint bends one way, so the shortening flagellum coils against the body)
            let targetAng = prevAng + targetKappa + restCurl * (1.0 - fold) + fold * 0.85 * swirlDir;
            var dAng = targetAng - curAng;
            dAng -= TAU * round(dAng / TAU);
            let stiff = select(mix(2.6, 22.0, effort), mix(4.8, 28.0, effort), k == 1u) + 10.0 * fold;
            let newAng = curAng + dAng * min(1.0, stiff * hs);
            nodes[k] = nodes[k - 1u] + vec2f(cos(newAng), sin(newAng)) * segLen;
            prevAng = newAng;
          }
          // Second XPBD inextensibility pass guarantees crisp constant length
          for (var k = 1u; k < 6u; k++) {
            let d = nodes[k] - nodes[k - 1u];
            let dl = length(d);
            let dirSeg = select(-dir, d / dl, dl > 1e-6);
            nodes[k] = nodes[k - 1u] + dirSeg * segLen;
          }
        }
      }
    }

    flagella[slot] = Flagellum(
      p.id, now, phase, effort, rootPos,
      pack2x16float(nodes[1]), pack2x16float(nodes[2]), pack2x16float(nodes[3]),
      pack2x16float(nodes[4]), pack2x16float(nodes[5]),
      pack2x16float(vec2f(segLen, seed))
    );

    // Emit 1 or 2 flagellum ribbons for rendering (twin flagella on ~28% of active flagellate species)
    let twin = (spHash % 7u) < 2u && effSwim > 0.48;
    let visGain = smoothstep(0.22, 0.65, effSwim) * smoothstep(0.35, 0.55, g.advect) * (1.0 - smoothstep(0.7, 0.95, sleep));
    // (w: the cell's index, for the highlight's test as it is drawn, and in its top two bits the side: 0 a lone
    // flagellum, 1 a twin's left, 2 its right)
    let baseRec = vec4u(slot, p.col, pack2x16float(vec2f(radius, visGain)), i);
    if (twin) {
      let at = atomicAdd(&flagArgs[1], 2u);
      if (at + 1u < ${FLAG_MAX_DRAW}u) {
        flagList[at] = vec4u(baseRec.xyz, i | (1u << 30u));
        flagList[at + 1u] = vec4u(baseRec.xyz, i | (2u << 30u));
      }
    } else {
      let at = atomicAdd(&flagArgs[1], 1u);
      if (at < ${FLAG_MAX_DRAW}u) {
        flagList[at] = baseRec;
      }
    }
  }
}

// ---- Render pass: smooth 12-segment Catmull-Rom tapered darkfield ribbon
@group(0) @binding(9) var<uniform> view: FlagView;
@group(0) @binding(10) var<storage, read> flagellaR: array<Flagellum>;
@group(0) @binding(11) var<storage, read> flagListR: array<vec4u>;
// what the highlight passes (DRAW_WGSL's focus), so a dimmed cell's flagellum dims with it
@group(0) @binding(12) var<storage, read> focus: array<u32>;
@group(0) @binding(13) var<storage, read> heatField: array<f32>;
${shownWater('view.world')}${focusWGSL}

struct FlagVO {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,       // x: 0..1 along flagellum, y: -1..1 across ribbon
  @location(1) @interpolate(flat) col: vec3f,
  @location(2) shade: f32,      // oblique darkfield grazing + effort sheen
};
struct FlagPO { @location(0) all: vec4f, @location(1) live: vec4f };

fn catmull(p0: vec2f, p1: vec2f, p2: vec2f, p3: vec2f, t: f32) -> vec2f {
  let t2 = t * t;
  let t3 = t2 * t;
  return 0.5 * ((2.0 * p1) + (-p0 + p2) * t + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2 + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3);
}
fn catmullT(p0: vec2f, p1: vec2f, p2: vec2f, p3: vec2f, t: f32) -> vec2f {
  let t2 = t * t;
  return 0.5 * ((-p0 + p2) + (4.0 * p0 - 10.0 * p1 + 8.0 * p2 - 2.0 * p3) * t + (-3.0 * p0 + 9.0 * p1 - 9.0 * p2 + 3.0 * p3) * t2);
}

@vertex fn vsFlagellum(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> FlagVO {
  var o: FlagVO;
  o.pos = vec4f(2.0, 2.0, 0.0, 1.0);
  if (ii >= ${FLAG_MAX_DRAW}u || view.detail == 0u) { return o; }
  let rec = flagListR[ii];
  let fl = flagellaR[rec.x];
  let rv = unpack2x16float(rec.z);
  let radius = rv.x;
  let visGain = rv.y;
  let px = radius * view.ppu;
  // Fade in smoothly from mid-close zoom (7..20 px) so physics flagella read clearly without popping
  let vis = smoothstep(7.0, 20.0, px) * visGain;
  if (vis <= 0.005) { return o; }
  let dRoot = fl.root - view.cam;
  let dWrap = dRoot - view.world * round(dRoot / view.world);
  let rootPx = dWrap * view.ppu;
  if (any(abs(rootPx) > view.res * 0.5 + vec2f(px * 3.8))) { return o; }

  let side = rec.w >> 30u;
  let sideSign = select(select(1.0, -1.0, side == 1u), 0.0, side == 0u);
  let effort = fl.effort;
  var pts: array<vec2f, 6>;
  pts[0] = vec2f(0.0);
  pts[1] = unpack2x16float(fl.n1);
  pts[2] = unpack2x16float(fl.n2);
  pts[3] = unpack2x16float(fl.n3);
  pts[4] = unpack2x16float(fl.n4);
  pts[5] = unpack2x16float(fl.n5);
  // Twin flagella emerge together from the basal body and fan gracefully apart with subtle phase mirror
  if (abs(sideSign) > 0.5) {
    let baseT = dirz(pts[1]);
    let baseN = vec2f(-baseT.y, baseT.x);
    for (var k = 0u; k < 6u; k++) {
      let fk = f32(k) * 0.2;
      let spread = sideSign * (0.03 + 0.38 * smoothstep(0.0, 0.85, fk)) * radius;
      let flutter = sideSign * 0.11 * radius * fk * sin(fk * 5.0 - fl.phase * 1.15);
      pts[k] += baseN * (spread + flutter);
    }
  }

  let seg = vi >> 1u; // 0..12 (26 vertices)
  let edge = select(-1.0, 1.0, (vi & 1u) == 1u);
  let u = f32(seg) / 12.0;
  let fIdx = u * 5.0;
  let i1 = min(u32(floor(fIdx)), 4u);
  let lt = fIdx - f32(i1);
  let p0 = pts[select(i1 - 1u, 0u, i1 == 0u)];
  let p1 = pts[i1];
  let p2 = pts[i1 + 1u];
  let p3 = pts[min(i1 + 2u, 5u)];
  let posW = catmull(p0, p1, p2, p3, lt);
  let tanW = dirz(catmullT(p0, p1, p2, p3, lt));
  let normW = vec2f(-tanW.y, tanW.x);

  // Tapered half-width in pixels (crisp darkfield filament from basal collar to gossamer tip)
  let halfW = max(mix(1.55, 0.95, u), px * mix(0.044, 0.016, u));
  let scr = rootPx + posW * view.ppu + normW * (edge * halfW);
  o.pos = vec4f(scr.x / (view.res.x * 0.5), -scr.y / (view.res.y * 0.5), 0.0, 1.0);
  o.uv = vec2f(u, edge);

  // Pale cool-white darkfield filament matching cellWhite(col)
  let rawC = unpack4x8unorm(rec.y).rgb * view.pointGain;
  let lum = dot(rawC, vec3f(0.2126, 0.7152, 0.0722));
  o.col = mix(rawC, vec3f(max(lum, 0.14)) * vec3f(0.89, 1.0, 1.26), 0.68) * vis;
  // dimmed as its cell is where the highlight passes it by (spriteOfWith); a cell moved since the list was made
  // (its index no longer holding it) keeps its flagellum as it was
  let ci = rec.w & 0x3fffffffu;
  if (view.focusOn != 0u && ci < arrayLength(&parts) && parts[ci].id == fl.id && !focusPass(parts[ci], ci)) {
    o.col = mix(vec3f(dot(o.col, vec3f(0.3, 0.5, 0.2))), o.col, 0.1) * view.mute;
  }
  // Oblique darkfield condenser grazing highlight along the filament normal
  let TO_LIGHT = vec2f(-0.6, -0.8);
  let graze = abs(dot(normW, TO_LIGHT));
  o.shade = (0.52 + 0.72 * graze * graze) * (0.82 + 0.35 * effort);
  return o;
}

@fragment fn fsFlagellum(i: FlagVO) -> FlagPO {
  let core = exp(-i.uv.y * i.uv.y * 4.0);
  let env = smoothstep(0.0, 0.08, i.uv.x) * (1.0 - smoothstep(0.84, 1.0, i.uv.x));
  let a = core * env * i.shade * 0.62;
  let rgb = i.col * a;
  let out = vec4f(rgb, 0.0);
  return FlagPO(out, out);
}
`;

// Procedural biological interaction & death FX: reads the observational in-view NOTE_* event ring in ledger
// directly on the GPU, injects synchronized Sway contact-apposition/recoil/vacuole state into living cells &
// ghosts, and renders sparse 1-2 px darkfield micro-granules where subcellular debris releases into the water.
export const EVENT_WGSL = COMMON + ANIM_WGSL + /* wgsl */ `
const EV_KILL = 1u;
const EV_GRAZED = 2u;
const EV_BITE = 3u;
const EV_SCAVENGE = 4u;
const EV_BIRTH = 5u;
const EV_STARVED = 6u;
const EV_OLD = 7u;
const EV_SCALDED = 8u;
const EV_FROZE = 10u;
const EV_SPARK = 13u;
const EV_NEEDLE = 15u;
const NOTE_MAX = ${NOTE_MAX}u;
const NOTE_W = ${NOTE_W}u;
const EVFX_MAX = ${EVFX_MAX}u;

struct EventU {
  world: vec2f, simT: f32, realT: f32,
  noteBase: u32, reset: u32, p0: u32, p1: u32,
};
struct EventFx {
  ev: u32,       // 0 inactive; low 5 bits: EV_*; bit 17: validPair
  startT: f32,
  dur: f32,
  tSize: f32,
  maxSize: f32,
  seed: f32,
  tCol: u32,
  pad: u32,
  pos: vec2f,
  apos: vec2f,
};
struct EvView {
  cam: vec2f, world: vec2f, res: vec2f,
  ppu: f32, pointSize: f32, pointGain: f32, lineGain: f32,
  linkR: f32, time: f32, selId: u32, matterGain: f32,
  focusOn: u32, roleMask: u32, stateMode: u32, mute: f32,
  memberKind: u32, memberN: u32, detail: u32, culled: u32,
  splat: f32, tightFrom: f32, level: f32, flags: u32,
  interiorFrom: f32, tightSpan: f32,
};
@group(0) @binding(0) var<uniform> eu: EventU;
@group(0) @binding(1) var<storage, read> ledger: array<u32>;
@group(0) @binding(2) var<storage, read> genomes: array<Genome>;
@group(0) @binding(3) var<storage, read_write> sway: array<Sway>;
@group(0) @binding(4) var<storage, read_write> evPool: array<EventFx>;
@group(0) @binding(5) var<storage, read_write> evState: array<u32, 4>;
${SWAY_SLOTS}

var<workgroup> wgCursor: u32;
var<workgroup> wgDelta: u32;
var<workgroup> wgWrite: u32;

fn evSwaySlot(id: u32) -> u32 {
  if (id == NONE) { return NONE; }
  let n = arrayLength(&sway);
  let a = id % n;
  if (sway[a].id == id) { return a; }
  let b = swaySlot2(id, n);
  if (sway[b].id == id) { return b; }
  return NONE;
}
fn evWrap(d: vec2f) -> vec2f { return d - eu.world * round(d / eu.world); }
fn evColor(kind: u32) -> u32 {
  if (kind >= FIRST_LIFE && kind < arrayLength(&genomes)) { return genomes[kind].col; }
  if (kind == HUSK) { return pack4x8unorm(vec4f(0.68, 0.48, 0.28, 1.0)); }
  return pack4x8unorm(vec4f(0.55, 0.62, 0.75, 1.0));
}
fn evRadius(kind: u32) -> f32 {
  if (kind >= FIRST_LIFE && kind < arrayLength(&genomes)) { return 0.085 * genomes[kind].size; }
  if (kind == HUSK) { return 0.085 * 0.62; }
  return 0.085 * 0.42;
}

@compute @workgroup_size(256)
fn eventSync(@builtin(local_invocation_index) l: u32) {
  if (l == 0u) {
    let head = ledger[eu.noteBase];
    if (eu.reset != 0u) {
      evState[0] = head;
      evState[1] = 0u;
      wgCursor = head;
      wgDelta = 0u;
      wgWrite = 0u;
    } else {
      let prev = evState[0];
      let delta = min(head - prev, 128u);
      wgCursor = head - delta;
      wgDelta = delta;
      wgWrite = evState[1];
      evState[0] = head;
      evState[1] = (wgWrite + delta) % EVFX_MAX;
    }
  }
  workgroupBarrier();
  if (eu.reset != 0u) {
    evPool[l].ev = 0u;
    return;
  }
  // Expire finished animations on the simulation clock (paused holds; fast speeds hurry)
  let cur = evPool[l];
  if (cur.ev != 0u) {
    var age = eu.simT - cur.startT;
    // (eu.simT is the moment drawn, which may step back a little where drawing in between begins or ends)
    if (age < -0.5 * SIM_WRAP) { age += SIM_WRAP; }
    age = max(age, 0.0);
    if (age >= cur.dur || age > 10.0) { evPool[l].ev = 0u; }
  }
  workgroupBarrier();
  let delta = wgDelta;
  if (l >= delta) { return; }
  let recIdx = (wgCursor + l) % NOTE_MAX;
  let o = eu.noteBase + 4u + recIdx * NOTE_W;
  let w0 = ledger[o];
  let ev = w0 & 31u;
  let tKind = (w0 >> 5u) & 1023u;
  let aKind = (w0 >> 15u) & 1023u;
  let tid = ledger[o + 1u];
  let aid = ledger[o + 2u];
  let pos = vec2f(bitcast<f32>(ledger[o + 3u]), bitcast<f32>(ledger[o + 4u]));
  let apos = vec2f(bitcast<f32>(ledger[o + 6u]), bitcast<f32>(ledger[o + 7u]));
  let tCol = evColor(tKind);
  let tSize = evRadius(tKind);
  let aSize = evRadius(aKind);
  let seed = renderHash(tid ^ (aid * 7919u) ^ (recIdx * 2654435761u));

  // Inject live interaction state (actInfo/actTime/actTarget) and physical lunge/recoil impulses into Sway!
  // Living membranes contort natively inside cellColor's SDF & drawnPos; ghosts swallow, lyse, deflate, or bleb natively.
  let dAT = evWrap(pos - apos);
  let distAT = length(dAT);
  let validPair = aid != NONE && distAT > 1e-5 && distAT < 4.5 * (tSize + aSize) + 0.15;
  let dirAT = select(vec2f(cos(seed * TAU), sin(seed * TAU)), dAT / distAT, distAT > 1e-5);
  let angAT = atan2z(dirAT.y, dirAT.x);
  let angTA = atan2z(-dirAT.y, -dirAT.x);
  let engulf = ev == EV_KILL && validPair && aSize >= tSize * 0.88;
  let angATByte = u32(fract(angAT / TAU) * 256.0) & 255u;
  let angTAByte = u32(fract(angTA / TAU) * 256.0) & 255u;
  let tRadByte = u32(clamp(tSize / 0.4 * 255.0, 0.0, 255.0));
  let aRadByte = u32(clamp(aSize / 0.4 * 255.0, 0.0, 255.0));
  // Natural per-cell and per-event tempo variation: some cells/bites are brisk, others noticeably slower & lingering
  let tTempo = cellTempo(tid);
  let aTempo = select(1.0, cellTempo(aid), aid != NONE);
  let sizeSlow = clamp(pow(max(max(aSize, tSize), 0.04) / 0.10, 0.25), 0.86, 1.28);
  let evRand = 0.72 + 1.04 * (0.45 * seed + 0.55 * seed * seed); // 0.72..1.76, skewed toward occasional slow moments
  let evSlow = clamp(evRand * mix(1.0, aTempo, 0.55) * sizeSlow, 0.68, 2.05);

  let tSlot = evSwaySlot(tid);
  if (tSlot != NONE) {
    var st = sway[tSlot];
    if (ev == EV_BITE || ev == EV_GRAZED) {
      st.look = (st.look & ~(255u << 13u)) | (angTAByte << 13u);
      var sl = unpack2x16float(st.sleep);
      sl.y = min(1.0, sl.y + select(0.58, 1.0, ev == EV_GRAZED));
      st.sleep = pack2x16float(sl);
      var evT = unpack2x16float(st.ev);
      evT.x = 0.0;
      st.ev = pack2x16float(evT);
      // Viscoelastic crunch + physical knock-back flinch away from the grazer
      var rt = unpack2x16float(st.rate);
      rt += select(7.5, 9.0, ev == EV_GRAZED) * vec2f(cos(2.0 * angTA), sin(2.0 * angTA));
      st.rate = pack2x16float(rt);
      if (validPair) {
        var vv = unpack2x16float(st.visVel);
        vv += dirAT * min(tSize * 2.6, 0.35);
        st.visVel = pack2x16float(vv);
      }
      if (ev == EV_GRAZED) {
        st.look = (st.look & ~(15u << 22u)) | (ev << 22u);
        // (a cell grazed as it lunges itself keeps its lunge: actBusy)
        if (validPair && !actBusy(st)) {
          st.actInfo = 7u | (angTAByte << 4u) | (aRadByte << 12u);
          st.actTime = pack2x16float(vec2f(0.0, 0.72 * WITHER_T * tTempo));
          st.actTarget = apos;
        }
      }
      sway[tSlot] = st;
    } else if (ev == EV_KILL || ev == EV_SCALDED || ev == EV_FROZE || ev == EV_STARVED || ev == EV_OLD || ev == EV_NEEDLE) {
      if (ev == EV_KILL && validPair) {
        st.look = (st.look & ~(255u << 13u)) | (angTAByte << 13u);
        let tMode = select(6u, 5u, engulf);
        st.actInfo = tMode | (angTAByte << 4u) | (aRadByte << 12u);
        st.actTime = pack2x16float(vec2f(0.0, BURST_T * tTempo));
        st.actTarget = apos;
      }
      st.look = (st.look & ~(15u << 22u)) | ((ev & 15u) << 22u);
      sway[tSlot] = st;
    } else if (ev == EV_SCAVENGE && validPair) {
      // the carcass eaten keeps where its eater is, to be drawn into it (drawnPos, eatenOf)
      st.actInfo = 8u;
      st.actTarget = apos;
      sway[tSlot] = st;
    }
  }
  let aSlot = evSwaySlot(aid);
  if (aSlot != NONE && (ev == EV_BITE || ev == EV_GRAZED || ev == EV_KILL || ev == EV_SCAVENGE || ev == EV_BIRTH)) {
    var st = sway[aSlot];
    let faceA = unpack2x16float(st.face);
    let lungeLocal = vec2f(dot(dirAT, faceA), dot(dirAT, vec2f(-faceA.y, faceA.x)));
    if (ev == EV_BIRTH) {
      // Elastic abscission recoil on mother when daughter separates
      var rt = unpack2x16float(st.rate);
      rt += 4.8 * vec2f(cos(2.0 * angAT), sin(2.0 * angAT));
      st.rate = pack2x16float(rt);
      if (validPair) {
        var vv = unpack2x16float(st.visVel);
        vv -= dirAT * min(aSize * 1.4, 0.22);
        st.visVel = pack2x16float(vv);
      }
    } else {
      // Physical lunge stretch, snout thrust, phagosome tint, and live SDF membrane contortion!
      var rt = unpack2x16float(st.rate);
      let lungeK = select(select(6.8, 10.5, ev == EV_KILL), 4.6, ev == EV_SCAVENGE);
      rt -= lungeK * vec2f(cos(2.0 * angAT), sin(2.0 * angAT));
      st.rate = pack2x16float(rt);
      var pv = unpack2x16float(st.pearV);
      pv += lungeLocal * select(5.5, 8.2, ev == EV_KILL);
      st.pearV = pack2x16float(pv);
      var evT = unpack2x16float(st.ev);
      evT.y = 0.0;
      st.ev = pack2x16float(evT);
      st.mealCol = select(tCol, pack4x8unorm(vec4f(0.78, 0.56, 0.30, 1.0)), ev == EV_SCAVENGE);
      if (validPair) {
        var aMode = 1u;
        var aDur = 0.65 * evSlow;
        if (ev == EV_GRAZED) { aMode = 1u; aDur = max(0.78 * evSlow, 0.72 * WITHER_T * tTempo * 0.78); }
        else if (ev == EV_KILL) {
          aMode = select(3u, 2u, engulf);
          // Engulfment cup stays synced to the prey's death pull duration so it never closes early
          aDur = select(0.58 * evSlow, BURST_T * tTempo * mix(0.98, 1.18, seed), engulf);
        }
        else if (ev == EV_SCAVENGE) { aMode = 4u; aDur = 0.74 * evSlow; }
        // (none started over one well under way: actBusy)
        if (!actBusy(st)) {
          st.actInfo = aMode | (angATByte << 4u) | (tRadByte << 12u);
          st.actTime = pack2x16float(vec2f(0.0, aDur));
          st.actTarget = pos;
        }
        var vv = unpack2x16float(st.visVel);
        vv += dirAT * min(aSize * select(2.2, 3.2, ev == EV_KILL), 0.42);
        st.visVel = pack2x16float(vv);
      }
    }
    sway[aSlot] = st;
  }

  // Only emit lightweight darkfield micro-granule specks where fine subcellular debris genuinely
  // releases into the water (lytic rupture, bite crumbs, husk crumbs, abiogenesis lipid droplets; the needle's prick none).
  // Engulfment, cytokinesis, thermal blebbing, and freezing are rendered 100% natively in cell/ghost membranes.
  var dur = 0.0;
  let fxTempo = clamp(evRand * 0.92, 0.74, 1.65);
  switch (ev) {
    case 1u: { if (!engulf) { dur = 0.68 * fxTempo; } } // EV_KILL (lytic rupture micro-granules only)
    case 2u: { dur = 0.50 * fxTempo; }                  // EV_GRAZED (tiny wound plastid crumbs)
    case 3u: { dur = 0.42 * fxTempo; }                  // EV_BITE (tiny wound plastid crumbs)
    case 4u: { dur = 0.50 * fxTempo; }                  // EV_SCAVENGE (tiny amber detritus crumbs)
    case 13u: { dur = 0.72 * fxTempo; }                 // EV_SPARK (coalescing lipid micro-droplets)
    default: { dur = 0.0; }
  }
  if (dur <= 0.0) { return; }
  // Anchor micro-specks right at the target's contact/wound point (never stretched across an open gap)
  let releasePos = select(pos, pos - dirAT * (tSize * 0.78), validPair && (ev == EV_BITE || ev == EV_GRAZED || ev == EV_KILL));
  let outSlot = (wgWrite + l) % EVFX_MAX;
  evPool[outSlot] = EventFx(
    ev | select(0u, 1u << 17u, validPair),
    eu.simT, dur, tSize, max(tSize, aSize), seed, tCol, 0u,
    releasePos, apos
  );
}

// ---- Render pass: razor-sharp 1-2 px darkfield refractive micro-granules (matching cellColor's internal specks)
@group(0) @binding(6) var<uniform> view: EvView;
@group(0) @binding(7) var<storage, read> evPoolR: array<EventFx>;

struct EvVO {
  @builtin(position) pos: vec4f,
  @location(0) local: vec2f,                     // world units centered at release point (x: toward actor, y: perp)
  @location(1) @interpolate(flat) info: vec4f,   // x: progress u (0..1), y: tSize, z: seed, w: pxScale
  @location(2) @interpolate(flat) tCol: vec3f,
  @location(3) @interpolate(flat) evFlags: u32,
};
struct EvPO { @location(0) all: vec4f, @location(1) live: vec4f };

fn evCellWhite(col: vec3f) -> vec3f {
  return mix(col, vec3f(max(dot(col, vec3f(0.2126, 0.7152, 0.0722)), 0.16)) * vec3f(0.89, 1.0, 1.26), 0.62);
}

@vertex fn vsEvent(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> EvVO {
  var o: EvVO;
  o.pos = vec4f(2.0, 2.0, 0.0, 1.0);
  if (ii >= EVFX_MAX || view.detail == 0u) { return o; }
  let e = evPoolR[ii];
  if (e.ev == 0u) { return o; }
  var age = eu.simT - e.startT;
  if (age < -0.5 * SIM_WRAP) { age += SIM_WRAP; }
  age = max(age, 0.0);
  let u = age / max(e.dur, 0.05);
  if (u <= 0.0 || u >= 1.0) { return o; }

  let pxScale = e.maxSize * view.ppu;
  if (pxScale < 8.0) { return o; }

  let validPair = (e.ev & (1u << 17u)) != 0u;
  var dTA = e.apos - e.pos;
  dTA -= view.world * round(dTA / view.world);
  let dist = select(0.0, length(dTA), validPair);
  let axis = select(vec2f(cos(e.seed * TAU), sin(e.seed * TAU)), dTA / max(dist, 1e-5), validPair && dist > 1e-5);
  let perp = vec2f(-axis.y, axis.x);
  let ev = e.ev & 31u;
  let pad = e.tSize * select(1.15, 1.85, ev == EV_KILL);

  var dCam = e.pos - view.cam;
  dCam -= view.world * round(dCam / view.world);
  let midPx = dCam * view.ppu;
  if (any(abs(midPx) > view.res * 0.5 + vec2f(pad * view.ppu * 1.5))) { return o; }

  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  let loc = corner * pad;
  let scr = midPx + (axis * loc.x + perp * loc.y) * view.ppu;
  o.pos = vec4f(scr.x / (view.res.x * 0.5), -scr.y / (view.res.y * 0.5), 0.0, 1.0);
  o.local = loc;
  o.info = vec4f(u, e.tSize, e.seed, pxScale);
  o.tCol = unpack4x8unorm(e.tCol).rgb * view.pointGain;
  o.evFlags = e.ev;
  return o;
}

@fragment fn fsEvent(i: EvVO) -> EvPO {
  let ev = i.evFlags & 31u;
  let u = i.info.x;
  let tR = max(i.info.y, 0.01);
  let seed = i.info.z;
  let pxScale = i.info.w;
  let lod = smoothstep(8.0, 18.0, pxScale);
  // Razor-sharp 1.1-2.0 px optical pinpoint scale (matches dfScatterCell organelles inside the cells!)
  let pxW = 1.0 / max(view.ppu, 1.0);
  let aaW = max(0.0012, pxW * 0.85);
  let p = i.local;
  let tWhite = evCellWhite(i.tCol);
  let baseS = u32(seed * 65535.0);
  var rgb = vec3f(0.0);

  if (ev == EV_BITE || ev == EV_GRAZED) {
    // 5-7 tiny crisp refractive chlorophyll/cytoplasm micro-specks drifting slowly in viscous water at the contact seam
    let count = select(5u, 8u, ev == EV_GRAZED);
    let drag = 1.0 - exp(-u * 2.8);
    for (var k = 0u; k < count; k++) {
      let h1 = renderHash(baseS + k * 97u + 11u);
      let h2 = renderHash(baseS + k * 211u + 53u);
      let h3 = renderHash(baseS + k * 337u + 7u);
      let ang = (h1 - 0.5) * 2.0;
      let reach = tR * (0.04 + (0.20 + 0.28 * h2) * drag);
      let jit = vec2f(sin(u * 9.0 + h1 * 37.0), cos(u * 8.5 + h2 * 41.0)) * (tR * 0.045 * u);
      let at = vec2f(cos(ang), sin(ang)) * reach + jit;
      let r = clamp(pxW * (0.95 + 0.85 * h3), tR * 0.012, tR * 0.036);
      let d = length(p - at);
      let env = smoothstep(0.04, 0.16, u) * (1.0 - smoothstep(0.40 + 0.45 * h2, 1.0, u));
      let dotS = smoothstep(r + aaW, r * 0.2, d) * env;
      let coreS = smoothstep(r * 0.55 + aaW * 0.5, 0.0, d) * env;
      rgb += (i.tCol * dotS * 0.65 + tWhite * coreS * 0.72);
    }
  } else if (ev == EV_KILL) {
    // Osmotic cytolysis spill: delayed cleanly to membrane rupture (u > 0.14), drifting slowly via low-Reynolds Brownian motion
    let uL = clamp((u - 0.14) / 0.86, 0.0, 1.0);
    if (uL > 0.0) {
      let drag = 1.0 - exp(-uL * 2.6);
      for (var k = 0u; k < 14u; k++) {
        let h1 = renderHash(baseS + k * 131u + 7u);
        let h2 = renderHash(baseS + k * 257u + 19u);
        let h3 = renderHash(baseS + k * 409u + 31u);
        let cone = select(0.95, 2.25, h3 > 0.58);
        let ang = (h1 - 0.5) * cone;
        let reach = tR * (0.04 + (0.34 + 0.88 * h2) * drag);
        let jit = vec2f(sin(uL * 10.0 + h1 * 43.0), cos(uL * 9.2 + h2 * 39.0)) * (tR * 0.055 * uL);
        let at = vec2f(cos(ang), sin(ang)) * reach + jit;
        let r = clamp(pxW * (0.85 + 0.75 * h3), tR * 0.011, tR * 0.030);
        let d = length(p - at);
        let env = smoothstep(0.0, 0.10, uL) * (1.0 - smoothstep(0.42 + 0.48 * h2, 1.0, uL));
        let dotS = smoothstep(r + aaW, r * 0.2, d) * env;
        let coreS = smoothstep(r * 0.55 + aaW * 0.5, 0.0, d) * env;
        rgb += (i.tCol * dotS * 0.62 + tWhite * coreS * 0.70);
      }
    }
  } else if (ev == EV_SCAVENGE) {
    // 6-8 crisp amber detritus micro-crumbs lifted right off the husk surface into the touching scavenger
    let huskAmber = vec3f(0.84, 0.60, 0.34) * view.pointGain;
    let huskWhite = vec3f(1.0, 0.90, 0.72) * view.pointGain;
    for (var k = 0u; k < 7u; k++) {
      let h1 = renderHash(baseS + k * 83u + 31u);
      let h2 = renderHash(baseS + k * 193u + 67u);
      let h3 = renderHash(baseS + k * 311u + 13u);
      let delay = h1 * 0.28;
      let mt = clamp((u - delay) / 0.65, 0.0, 1.0);
      if (mt <= 0.0 || mt >= 1.0) { continue; }
      let ease = mt * mt * (3.0 - 2.0 * mt);
      let at = vec2f(mix(-tR * 0.15, tR * 0.65, ease), (h2 - 0.5) * tR * 0.72 * (1.0 - 0.65 * ease));
      let r = clamp(pxW * (1.05 + 0.85 * h3), tR * 0.014, tR * 0.040);
      let d = length(p - at);
      let env = sin(mt * 3.14159265);
      let dotS = smoothstep(r + aaW, r * 0.2, d) * env;
      let coreS = smoothstep(r * 0.55 + aaW * 0.5, 0.0, d) * env;
      rgb += (huskAmber * dotS * 0.78 + huskWhite * coreS * 0.72);
    }
  } else if (ev == EV_SPARK) {
    // Abiogenesis: 9 crisp lipid micro-droplets coalescing inward from surrounding silt
    let lipCol = mix(tWhite, vec3f(0.84, 0.96, 1.0) * view.pointGain, 0.45);
    for (var k = 0u; k < 9u; k++) {
      let h1 = renderHash(baseS + k * 67u + 17u);
      let h2 = renderHash(baseS + k * 151u + 29u);
      let ang = (f32(k) + h1) * (TAU / 9.0);
      let ease = 1.0 - (1.0 - u) * (1.0 - u);
      let reach = tR * mix(1.05 + 0.35 * h2, 0.18, ease);
      let at = vec2f(cos(ang + u * 0.8), sin(ang + u * 0.8)) * reach;
      let r = clamp(pxW * (1.1 + 0.8 * h2), tR * 0.014, tR * 0.040);
      let d = length(p - at);
      let env = sin(u * 3.14159265);
      rgb += lipCol * smoothstep(r + aaW, r * 0.2, d) * env * 0.88;
    }
  }

  rgb *= lod;
  let out = vec4f(rgb, 0.0);
  return EvPO(out, out);
}
`;
