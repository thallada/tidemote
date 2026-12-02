// The auto-tuner: which of the frame's costs to give up when frames run late, and which to win back when there is
// room (main.js adaptQuality asks every two seconds, judge says when; its emergency step-down, overload, acts at
// once). Each knob is a ladder of settings, cheapest first, and while Settings → Performance → Adaptation is on (and
// its rows are on Auto: the Display row of the effect it eases, Performance → Pacing's for the work done less often)
// the tuner moves it one step at a time:
// down, the step that saves the most GPU time for the least that is lost to the eye; up, the one that brings back the
// most for the time it costs, if it fits (or, frames on time a while, tried anyway: probe). What a knob costs is
// measured where it can be (the GPU's timestamps, pass by
// pass, every so often: costOf), and estimated where it cannot. Pure, tested in test/tuner.test.js.
//
// On a Pixel 11 Pro (PowerVR, 2026-11-04) the sea's spectrum and inverse FFT took 2.3-2.9 ms of a 12.6 ms frame in
// a 16k world and bloom 0.3; on an RTX 4070 Ti 0.03 and 0.1. So no device type orders the knobs: their measured cost
// does. The visual weights (loss) are judged, the cost of each step to the eye, render scale's by how far it falls:
// the resolution weighs most (a soft view is what a viewer notices first), the sea's motion turned less often least.
// Frozen frames scored against full quality (1 - SSIM, an RTX 4070 Ti's 1M world at 40 and 150 pixels a unit,
// runs/phone/ssim.py) ordered the dressing: the sea gone 0.16-0.36, bloom 0.03-0.09, the specks 0.002-0.004 (the
// sea's turns less often show only in motion, which a frozen frame cannot score). The render scale scored 0.07-0.13
// from 85% to 50%, the first step most, but SSIM judges softness on a phone's dense screen poorly: its weights are
// left as judged.
//
// The order behind, as the viewer judges what is noticed (2026-11-14): the frame rate to 30 first (slowerFirst), then
// work done less often (cadence), then by what is saved for what is lost, but no major effect turned off before the
// render scale's first step down (major), and the glow weighed to go late; with room, the reverse, 60 fps last.

// Each knob: levels, cheapest first (the engine's own words: Engine.fx); passes, the GPU passes whose time it is (by
// their names in Engine.passProfile's report); share(from, to), the share of that time a step from level `from` to
// level `to` keeps; loss[i], what stepping from level i + 1 down to level i costs the eye.
// major: an effect a viewer misses most (the water's surface, the glow, the microscope, cells' insides): behind, its
// step to level 0 (the effect off) waits until the render scale has taken its first step down (decide), and with room
// it comes back before the scale's last step up.
// cadence: a knob whose steps down, short of its level 0's value (0 or false: the effect off), make its work less often
// (or over less of it each frame), not less of it; behind, such steps are taken before any other (decide), so an effect
// is turned less often before anything is turned off, and won back after.
export const KNOBS = {
  sea: {
    levels: [0, 4, 2, 1], // frames between turns of the sea (0: no sea; between, it is read carried along its drift)
    // (a pass is named by its first three pipelines, Engine._profileEncoder: a fresh sea's 'seaInit+seaSpectrum+fftRows')
    passes: /^seaInit|^seaSpectrum|^fftRows|^fftCols|^seaMip|^seaShiftMap|^seaFieldMain/,
    share: (from, to) => rate(to) / Math.max(1e-6, rate(from)),
    loss: [3, 0.3, 0.15],
    cadence: true,
    major: true,
  },
  // The glow weighs as much as the sea gone (the viewer's judgement, 2026-11-14: it adds much to the scene, kept as long
  // as it can be, though it costs more than its 1 - SSIM says): it goes after the microscope and cells' insides, and
  // comes back first of them
  bloom: { levels: [false, true], passes: /^fsDown$|^fsUp$/, share: (from, to) => (to ? 1 : 0), loss: [3], major: true },
  specks: { levels: [false, true], passes: /^microSpecks$|^fsSpeck$/, share: (from, to) => (to ? 1 : 0), loss: [0.2] },
  // seconds between relightings: the cache's grains ('fsStone', 'fsStone+fsStone edge') and its light ('fsStoneCache'),
  // not the cache lit under the cells every frame (fsStoneLit, fsStoneLitScene, fsStoneLitMicro). The loupe's and the
  // close-up's grains, drawn every frame they are open, share the cache's names and are counted with it
  stone: { levels: [2, 1, 0.5], passes: /^fsStone($|\+)|^fsStoneCache$/, share: (from, to) => from / to, loss: [0.3, 0.2], cadence: true },
  // Frames between a grid cell's searches for its cells' contacts (Engine.fx.contactsEvery: half the grid cells search
  // each frame, or a quarter; the rest carry theirs through the steps between, touchCarry). The search is about two
  // thirds of contactGather, the animation records the rest (GATHER_SEARCH). A contact is a few frames old at most, and
  // a bite or a birth seen without a search is judged on the cell's next frame that searches: nothing is lost.
  contacts: { levels: [4, 2], passes: /contactGather/, share: (from, to) => gather(to) / gather(from), loss: [0.1], cadence: true },
  // The composite's finish, as two knobs (Engine.fx.haze, Engine.fx.microscope), once one ladder (all of it; without
  // the haze; without the microscope either): the heat haze, the shimmer over warm water (1 - SSIM 0.001-0.006 against
  // full quality when measured, before it grew close up (docs/look.md, Heat haze); 10-15% of the composite; boiling water still roils without it), and the microscope, the
  // optics and the look (0.10-0.13, as much as half the render scale; the composite about halved, 0.61 → 0.27 ms on an
  // RTX 4070 Ti at 2544 × 1289). Their losses are the old ladder's steps', so the haze still goes long before the
  // microscope and the microscope comes back first. Their cost is the composite's in each state of the two (k.other:
  // the other's level as shown), learned on the device per pixel (rel), guessed from the RTX until then.
  haze: { levels: [false, true], passes: null, share: (from, to, k) => comp(k, +to + 2 * other(k)) / comp(k, +from + 2 * other(k)), loss: [0.05] },
  microscope: { levels: [false, true], passes: null, share: (from, to, k) => comp(k, other(k) + 2 * +to) / comp(k, other(k) + 2 * +from), loss: [1.2], major: true },
  // Cells' insides in the main view, the loupe and the live close-up (Engine.fx.interiors): left out, every cell takes the lean pipeline, its outline,
  // walls and tissue kept (1 - SSIM 0.007-0.012 at 150 and 400 pixels a unit; weighed above that, the insides being
  // what a close look is for). Its cost is the cells' pass, learned at each level at a like zoom (ratio), none
  // where cells are drawn too small for insides.
  interiors: { levels: [false, true], passes: null, share: (from, to, k) => (from === to ? 1 : to ? 1 / (k?.ratio ?? 0.75) : k?.ratio ?? 0.75), loss: [0.4], major: true },
  // The simulation's own: the neighbors a cell weighs per step (Engine.maxScan; the contact cap scales with them), its
  // cost a share of the step that differs most between GPUs (a Pixel 11 Pro's step 2% less at 88 than at 112),
  // learned on the device (rel: the step at each level against the top's, as the page measures them; a
  // cautious guess until then). 32 seeds × 30 min found no ecological difference at 64 or 88 in 8k worlds, nor at 88
  // in 16k ones (runs/lowend). Its loss is the simulation's fidelity, weighed above any of the dressing: taken only
  // where it pays much.
  neighbors: { levels: [64, 88, 112], passes: null, share: (from, to, k) => nbRel(k, to) / nbRel(k, from), loss: [5, 4] },
  // The ice's look (fsIce, Engine.fx.iceScale), drawn at half the view's resolution each way: a quarter of its pixels,
  // its lines spread to a pixel of it and dimmed, softer (1 - SSIM 0.005-0.02 against full at 80-300 pixels a unit,
  // about 0.1 at fit, an RTX 4070 Ti, runs/ice/cheap/half2). Its cost is nothing until ice is in view, then much of a
  // phone's frame (a Pixel 3's fsIce 9-13 ms during a frost): docs/performance.md, The ice on a phone.
  ice: { levels: [0.5, 1], passes: /^fsIce$/, share: (from, to) => (to / from) ** 2, loss: [0.5] },
};
const rate = (every) => (every > 0 ? 1 / every : 0);
// contactGather's share that is the search (a grid cell's every `every` frames), against the records made every frame
const GATHER_SEARCH = 0.65;
const gather = (every) => 1 - GATHER_SEARCH + GATHER_SEARCH / every;
// the composite per pixel with the haze and the microscope each off or on (index: haze + 2 × microscope) against both
// on: the old ladder's plain (0.45) and still (0.88) finishes, and the haze alone its 0.12 over plain
export const COMP_GUESS = [0.45, 0.57, 0.88, 1];
const comp = (k, i) => Math.max(0.05, k?.rel?.[i] ?? COMP_GUESS[i]);
const other = (k) => k?.other ?? 1;
const NB_GUESS = { 64: 0.75, 88: 0.85, 112: 1 };
const nbRel = (k, n) => Math.max(0.05, k?.rel?.[KNOBS.neighbors.levels.indexOf(n)] ?? NB_GUESS[n] ?? 1);
// the share of the frame's interval a step up must leave the GPU under
export const ROOM = 0.85;

// A window of frames (main.js adaptQuality, every two seconds) judged by the frames: late when their mean interval
// runs 15% over the frame's (60 fps aimed for, under 52 by the frames; a hitch of any length counts as one frame of at
// most 50 ms or 2.5 intervals, main.js), on time within 5%, and between the two nothing moves either way. A view at 55
// fps is better than one at 30 (the viewer's judgement, 2026-11-17), so frames a little late give nothing up:
// - Until then frames 3% late were off time, and 3% late with over 3% of them waiting on the GPU were late. At 175 Hz a
//   frame a display frame late is a third late, so 3% was one frame in eleven, 55 fps: an RTX 4070 Ti in a 2M world
//   with the auto camera on, its GPU busy 7 ms of 17, dropped to 30 fps every few minutes, and each climb back, judged
//   3% late again, was taken back and held twice as long (runs/perf/fps20; docs/performance.md).
// - Android's frame pacing (Swappy, SwappyCommon.cpp) slows its swap interval only when over 10% of a 2 s window's
//   frames missed their vsync, and comes back when none did and the CPU's and the GPU's time fit the faster interval
//   with 1 ms to spare; Unity's dynamic resolution sample and Unreal's (a 10% GPU headroom aimed for) cut at once on a
//   clear overrun and raise only after headroom held a while. LATE three windows in a row (6 s) is the first; a window
//   half again as long (BAD) two in a row, a clear overrun, eases sooner.
// Not by the GPU's measured time: a GPU that slows its clock to its work, as Apple's do at 60 fps, measures busy for
// most of the frame whatever it has to spare (an M1 at 60 fps, judged behind by a GPU busy over 92% of the frame, gave
// up the microscope, the glow and the insides with its frames on time, and never took them back).
export const LATE = 1.15, ON_TIME = 1.05, BAD = 1.5, LATE_WINDOWS = 3;
// Stutters (2026-12): frames on time on average can still skip now and then, which a long pan shows as a jump. A hitch
// is a frame over half an interval late (and over 8 ms: at 175 Hz a display frame's jitter is not one); a window with
// STUTTER hitches or more stutters, and STUTTER_WINDOWS in a row of them ease a step, but only while the page's own
// work (the GPU's, or the script's) fills over BUSY of the frame: with room to spare the hitches are another
// program's (a recorder, the compositor, a tab switch), which nothing given up here would prevent. A window that
// stutters is never one on time, so nothing climbs back into them.
export const STUTTER = 3, STUTTER_WINDOWS = 2, BUSY = 0.6;
export const hitches = (dts, T) => dts.reduce((n, d) => n + (d > 1.5 * T && d - T > 8 ? 1 : 0), 0);
/**
 * A window's verdict. w: { late, good, stutters }, the windows late, on time and stuttering in a row before this
 * one; dts: its frames' intervals (ms); T: the frame's interval (ms). o: { climbed: a step up was just taken, cheap:
 * the page's own work fills under a quarter of the interval (frames a little late are the browser's pace, which
 * nothing here can help), stressed: Compute Pressure serious or worse (no step up), busy: the page's own work fills
 * over BUSY of the interval (its stutters are its own) }. Returns { m: the mean interval, late, good, stutters,
 * behind: give something up (LATE_WINDOWS late in a row, or two BAD: a hitch or two is not a frame rate missed; or
 * frames late just after a step up, which takes it back; or STUTTER_WINDOWS stuttering while busy), jerky: behind
 * for stutters alone, external: this window stutters with the page's work light (another program's), room: three
 * windows on time }.
 */
export function judge(w, dts, T, { climbed = false, cheap = false, stressed = false, busy = false } = {}) {
  const m = dts.reduce((a, b) => a + b, 0) / Math.max(1, dts.length), slipped = m > ON_TIME * T && !cheap;
  const over = m > LATE * T, late = over ? w.late + 1 : 0;
  const jerk = hitches(dts, T) >= STUTTER, stutters = jerk ? (w.stutters ?? 0) + 1 : 0;
  const good = late || slipped || stressed || jerk ? 0 : w.good + 1;
  const behindLate = late >= LATE_WINDOWS || (late >= 2 && m > BAD * T) || (climbed && over);
  const behindJerk = busy && !cheap && (stutters >= STUTTER_WINDOWS || (climbed && jerk));
  return { m, late, good, stutters, behind: behindLate || behindJerk, jerky: behindJerk && !behindLate, external: jerk && !busy, room: good >= 3 };
}

// How long a frame rate or a knob that just proved too slow is held off (main.js adaptQuality): a climb taken back is
// held a little longer each time, at most a minute, and a window late without a climb starts over (until 2026-11-17 the
// hold doubled to 4 min, and a world that could run at 60 again sat at 30 for minutes).
export const HOLDS = [20000, 40000, 60000];
export const holdAfter = (fails) => HOLDS[Math.min(HOLDS.length - 1, Math.max(0, fails))];

// The frame rate aimed for, on Auto, in the order of what is given up (main.js adaptQuality): slow, the divisor of the
// display's rate it aims at (1: 60 fps; 2: 30; 3, 4: 20, 15). Behind, 60 → 30 goes first of all, before work done
// less often and anything drawn less well (the viewer's judgement, 2026-11-14: a view at 30 fps with all of its
// look is better than one at 60 that has given some up; at 30 the step's 2 ticks cost 1.45 of one a frame, the drawing
// half); slower than 30 only once the tuner has nothing left to give, or first where the step is most of the frame
// (simBound: fewer pixels would barely help) and fewer neighbors cannot lighten it (lighter: the neighbors' knob can
// still step down, which main.js then takes alone). With room, the reverse: back up to 30 first, and to 60 last, once
// nothing the tuner moves is held back (best).
export const slowerFirst = ({ slow, simBound = false, lighter = false, max = 4 }) => slow < max && (slow === 1 || (simBound && !lighter));
export const fasterFirst = ({ slow, best }) => slow > 2 || (slow === 2 && best);

// Render scale: the share of the screen's resolution the world is drawn at (main.js SCALES); its loss per step grows
// as it falls, and what it saves is the drawing's pixels (its cost about the square of the scale)
const SCALE_LOSS = 12;
export const scaleLoss = (from, to) => SCALE_LOSS * (from - to) * (1 + 2 * (1 - to));

/** The GPU time (ms a frame) of each knob's passes in one profile ([[pass, ms], ...] averaged over frames). */
export function costOf(passes) {
  const out = {};
  for (const id of Object.keys(KNOBS)) out[id] = 0;
  for (const [name, ms] of passes) for (const [id, k] of Object.entries(KNOBS)) if (k.passes?.test(name)) out[id] += ms;
  return out;
}

/**
 * The step to take, or null. s: {
 *   behind: frames run late (true) or there is room (false),
 *   T: the frame's interval (ms), gpu: GPU ms a frame (mean), draw: of it, the drawing's (render scale's to save),
 *   knobs: { id: { level: index, auto, floor: lowest index allowed, cost: ms measured at its level (or null), full: ms
 *     last measured at its top level (or null); the haze's and the microscope's also rel, the composite in each state
 *     of the two, and other, the other's level as shown } },
 *   scale: { cur, ladder (descending), floor, auto },
 *   held: { id: true } (not to be raised again yet),
 *   probe: with room, a step up even where the GPU's time says it will not fit (frames on time a while), }
 * Returns { id: knob id or 'scale', to: its new level index (or scale) } .
 */
export function decide(s) {
  let opts = [];
  for (const [id, k] of Object.entries(s.knobs)) {
    const def = KNOBS[id];
    if (!def || !k.auto) continue;
    const top = def.levels.length - 1, full = fullCost(id, k, s.draw);
    const at = (i) => full * def.share(def.levels[top], def.levels[i], k);
    // (major: a major effect turned off, or back on)
    if (s.behind && k.level > (k.floor ?? 0)) {
      const save = at(k.level) - at(k.level - 1);
      if (save > 0.05) opts.push({ id, to: k.level - 1, gain: save, loss: def.loss[k.level - 1], cadence: def.cadence && !!def.levels[k.level - 1], major: def.major && k.level === 1 });
    } else if (!s.behind && k.level < top && !s.held?.[id]) {
      opts.push({ id, to: k.level + 1, gain: def.loss[k.level], loss: Math.max(0.05, at(k.level + 1) - at(k.level)), cadence: def.cadence && !!def.levels[k.level], major: def.major && k.level === 0 });
    }
  }
  const sc = s.scale;
  if (sc?.auto) {
    const i = sc.ladder.findIndex((v) => v <= sc.cur + 1e-3);
    if (s.behind) {
      const next = sc.ladder.find((v) => v < sc.cur - 1e-3 && v >= sc.floor - 1e-3);
      // (first: the scale's first step down, from the top of its ladder)
      if (next != null) opts.push({ id: 'scale', to: next, gain: s.draw * (1 - (next / sc.cur) ** 2), loss: scaleLoss(sc.cur, next), first: sc.cur >= sc.ladder[0] - 1e-3 });
    } else if (i > 0 && !s.held?.scale) {
      const next = sc.ladder[i - 1];
      opts.push({ id: 'scale', to: next, gain: scaleLoss(next, sc.cur), loss: Math.max(0.05, s.draw * ((next / sc.cur) ** 2 - 1)), first: i === 1 });
    }
  }
  if (!opts.length) return null;
  if (s.behind) {
    // a cadence's step first (work done less often, nothing turned off), then the most saved for the least lost to the
    // eye (and, asked for a rebalance, what it saves and costs the eye); no major effect turned off while the render
    // scale's first step down is still to take (a view a little softer is noticed less than one without its glow or
    // its microscope), nor in a rebalance that pays for that step back up (keepMajor)
    let pool = opts.some((o) => o.cadence) ? opts.filter((o) => o.cadence) : opts;
    if (s.keepMajor || pool.some((o) => o.first)) pool = pool.filter((o) => !o.major);
    if (!pool.length) return null;
    pool.sort((a, b) => b.gain / b.loss - a.gain / a.loss);
    return s.rebalance ? { id: pool[0].id, to: pool[0].to, save: pool[0].gain, loss: pool[0].loss } : { id: pool[0].id, to: pool[0].to };
  }
  // the most brought back for its cost, among those that fit in ROOM of the frame (what lies between it and the frame
  // keeps a climb from tipping straight back); a cadence's step last, as it went first; the render scale's last step
  // up (back to full) only once every major effect it can is back, as that step went before them
  if (opts.some((o) => o.major)) opts = opts.filter((o) => !(o.id === 'scale' && o.first));
  opts.sort((a, b) => a.cadence - b.cadence || b.gain / b.loss - a.gain / a.loss);
  const fit = opts.find((o) => s.gpu + o.loss < ROOM * s.T);
  if (fit) return { id: fit.id, to: fit.to };
  // None fits by the GPU's time, but frames have kept time a while (probe): they say more than that time can (a GPU
  // that slows its clock to its work fills the frame whatever it has to spare; without timestamps the time is
  // overstated). The best step up is tried; one that makes frames late is taken back and held (main.js tuneSteps).
  if (s.probe) return { id: opts[0].id, to: opts[0].to, probe: true };
  // None fits: a rebalance, if one pays. Give up the step that costs the eye least for the time it frees, when what it
  // makes room for brings back half as much again for its time (so the step given up is never worth climbing back
  // before what it paid for: no see-saw). A quarter of the room it needs is enough to begin with (the next windows
  // give up the next, each worth it on its own).
  const best = opts[0], need = s.gpu + best.loss - ROOM * s.T;
  // (only the dressing pays: the resolution falls only when frames are late)
  const down = decide({ ...s, behind: true, knobs: Object.fromEntries(Object.entries(s.knobs).filter(([id]) => id !== best.id)), scale: null, rebalance: true, keepMajor: best.id === 'scale' && best.first });
  if (!down || down.save < 0.25 * need || best.gain / best.loss < 1.5 * (down.loss / down.save)) return null;
  return { id: down.id, to: down.to, rebalance: true };
}

// A knob's cost at its top level: from its cost measured at its level (where that level costs anything), else the
// last measured at the top (full), else a share of the drawing judged from the phones and desktops measured (the sea
// about a fifth of it on a phone, bloom a twentieth, contactGather up close a quarter on a Pixel 3, a tenth on an M1;
// until measured, a Pixel 3 turned the sea off before it took the contacts' cheaper step)
const GUESS = { sea: 0.2, contacts: 0.15, bloom: 0.05, specks: 0.05, stone: 0.03, haze: 0.3, microscope: 0.3, interiors: 0, neighbors: 0, ice: 0 };
function fullCost(id, k, draw) {
  const def = KNOBS[id], share = def.share(def.levels[def.levels.length - 1], def.levels[k.level], k);
  if (k.cost != null && share > 0) return k.cost / share;
  if (k.full != null) return k.full;
  return (GUESS[id] ?? 0.05) * Math.max(draw || 0, 1);
}

/**
 * Where each setting the page may adapt stands right now, as Settings → Performance's line under Adaptation and the
 * dock's readout and its summary say it: [id, value, state] for each knob (its level index, in KNOBS' order), then
 * the render scale (['scale', scale]), the frame rate aimed for (['fps', frames a second]) and the split step
 * (['split', 1 while a 2-tick step is spread over two frames, else 0]) where given. state: 'fixed', a value the viewer
 * chose (or a tool); 'off', an effect the viewer has off; 'held', below its best (what the tuner holds back); else
 * 'best'. levels: { id: index }; shown: { id: false } for an effect off; fixed: { id: true }; scale: { v, auto }; fps:
 * { v, auto, slow: the rate aimed lower, a divisor over 1 }; split: { v: on, auto } (on, the step coarser than 1/60 s).
 */
export function adaptation(levels, { shown = {}, fixed = {}, scale = null, fps = null, split = null } = {}) {
  const at = (fix, off, held) => (fix ? 'fixed' : off ? 'off' : held ? 'held' : 'best');
  const out = [];
  for (const [id, def] of Object.entries(KNOBS)) if (levels[id] != null) out.push([id, levels[id], at(fixed[id], shown[id] === false, levels[id] < def.levels.length - 1)]);
  if (scale) out.push(['scale', scale.v, at(!scale.auto, false, scale.v < 0.995)]);
  if (fps) out.push(['fps', fps.v, at(!fps.auto, false, fps.slow > 1)]);
  if (split) out.push(['split', +!!split.v, at(!split.auto, false, !!split.v)]);
  return out;
}
