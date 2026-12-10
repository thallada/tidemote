// Choreographed interludes in a long take (tools/promo/hour.mjs --plan): each slot is one of the choreographed tracks
// (tools/promo/interludes/TIMESHEETS.md) set at a fixed time of the film, T0. Through it the film runs to the track's
// cue sheet: the sim's speed set on each cue's downbeat (frame-exact: at film time T0 + tStart), the annotations and
// the caption faded out at its clear cue and back at its restore cue, a small speed badge under the corner title, and
// the camera taken from the auto camera and moved as the sheet asks (a timelapse: up to the whole world, held while the
// speed ramps, down to a lively place on the landing; a slow-motion pan: a calm curving drift steered toward life,
// zooming between mid and close in the sheet's glide windows), then handed back to the director at the restore cue,
// where it is (a timelapse stays over the whole world through its landing: the director goes on from there, rather
// than the camera diving to a lively place only for the next shot to rise again).
// The opening (intro: seconds of film): no annotations or caption, the camera panning over the world from the whole
// of it down to mid zoom, then the annotations faded in and the view handed to the director. The warm-up (the page's
// first minutes run fast; hour.mjs sets globalThis.__warmSpeed while they last): "Seeding world" and its speed under
// the title.
// A plan: { "slots": [{ "name": "amber_suspension", "at": "12:00" }, ...] } ("m:ss" or seconds of film).
import fs from 'node:fs';
import { d2m } from '../../src/audio/conductor.js';
import { INTERLUDES, buildTimesheet } from './interludes/render.mjs';

const secs = (x) => (typeof x === 'number' ? x : String(x).split(':').reduce((a, b) => a * 60 + +b, 0));

/** The plan's slots with their sheets (cue times in track seconds), T0 in film seconds, checked against the take. */
export function loadPlan(file, { minutes, lead = 180, warmFilm = 0, fade = 30 } = {}) {
  const plan = JSON.parse(fs.readFileSync(file, 'utf8'));
  const slots = plan.slots.map((s) => {
    if (!INTERLUDES[s.name]) throw new Error(`no interlude ${s.name}`);
    const sheet = buildTimesheet(INTERLUDES[s.name](d2m));
    if (!sheet.cues.length) throw new Error(`${s.name} has no choreography`);
    return { name: s.name, T0: secs(s.at), sheet };
  }).sort((a, b) => a.T0 - b.T0);
  const end = minutes * 60 - fade;
  for (const [i, s] of slots.entries()) {
    if (s.T0 < Math.max(lead, warmFilm)) throw new Error(`${s.name} at ${s.T0} s: nothing in the first ${Math.max(lead, warmFilm)} s`);
    if (s.T0 + s.sheet.total > end) throw new Error(`${s.name} ends at ${(s.T0 + s.sheet.total).toFixed(1)} s, past the ending's fade (${end} s)`);
    if (i && s.T0 < slots[i - 1].T0 + slots[i - 1].sheet.total) throw new Error(`${s.name} overlaps ${slots[i - 1].name}`);
  }
  return slots;
}

/**
 * In the page (page.evaluate(pageChoreo, args)): window.__choreoStep(k) before frame k's step sets that frame's speed,
 * fades and camera and returns what changed (for timeline.jsonl); window.__choreo holds the fades for the composer.
 * closeW / midW: the close and mid view widths in world units (null: from the view's widths).
 */
export function pageChoreo({ slots, closeW = null, midW = null, fps = 60, intro = 0 }) {
  const T = globalThis.__tidemote;
  const sm = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
  const wrapD = (d, W) => d - W * Math.round(d / W);
  const FADE = 0.8, SETTLE = 6, BADGE = 0.4;
  const label = (s) => (s === 0.25 ? '¼×' : s === 0.5 ? '½×' : s === 1 ? '' : `${s}×`);
  // each cue's zoom: the level it ends at (full, mid, close, close-mid; null: as it was) and whether it glides there
  // across its whole window (else it settles there over SETTLE s, so a held level never snaps)
  const tok = (s) => { const m = String(s).match(/close-mid|close|mid|1\.0|full/); return m ? (m[0] === '1.0' ? 'full' : m[0]) : null; };
  for (const sl of slots) {
    sl.kind = /timelapse/.test(sl.sheet.variant) ? 'timelapse' : 'pan';
    const cs = sl.sheet.cues;
    sl.clear = (cs.find((c) => /clear/.test(c.annotations)) || cs[0]).tStart;
    sl.restore = (cs.find((c) => /restore/.test(c.annotations)) || cs.at(-1)).tStart;
    for (const c of cs) {
      const z = String(c.zoom).toLowerCase(), arrow = z.includes('->');
      c.to = /normal viewing|resume/.test(z) ? null : tok(arrow ? z.split('->')[1] : z);
      c.glide = arrow;
    }
    // a timelapse's landing (1x, down from the whole world to a lively place) held over the whole world instead
    if (sl.kind === 'timelapse') {
      const lastFull = cs.findLastIndex((c) => c.to === 'full');
      for (const c of cs.slice(lastFull + 1)) if (c.to && c.to !== 'full') { c.to = null; c.glide = false; }
    }
  }
  // the opening, as a slot of its own: a pan from the whole world to mid zoom, the annotations out until its end
  const IN = intro > 0 ? { name: 'opening', kind: 'pan', T0: 0, clear: -1, restore: intro, intro, sheet: { total: intro, cues: [] } } : null;
  const S = window.__choreo = { alpha: 1, badge: [], slot: null, speed: 1, k: -1 };
  let cur = '', curAt = -1e9, prev = '', act = null;
  const pos = { x: 0, y: 0, w: 1, th: 0, om: 0 };
  // the living (the director's survey, tiles smoothed over seconds) around a world point
  const living = (x, y) => {
    const I = T.director.interest;
    if (!I.n) return 0;
    const [tx, ty] = I.tiles, i = ((Math.floor(x / I.tile) % tx) + tx) % tx, j = ((Math.floor(y / I.tile) % ty) + ty) % ty;
    return I.living[j * tx + i];
  };
  const level = (name, io) => {
    // (close: individual cells large, a little wider than the auto camera's closest follow; mid: a colony and its
    // neighbours, about the auto camera's scene width)
    const mid = midW ?? Math.min(io.wMax * 0.5, io.wMin * 4.5), close = closeW ?? io.wMin * 1.4;
    return name === 'full' ? io.wMax : name === 'mid' ? mid : name === 'close' ? close : name === 'close-mid' ? Math.sqrt(mid * close) : null;
  };
  // the view's width at track time t: each cue from the width the last one left to its level
  const widthAt = (sl, t, io) => {
    let w = sl.w0;
    for (const c of sl.sheet.cues) {
      if (t < c.tStart) break;
      const to = c.to ? level(c.to, io) : w;
      const span = c.glide ? c.dur : Math.min(SETTLE, c.dur);
      const u = sm((t - c.tStart) / span);
      const nw = Math.exp(Math.log(w) + (Math.log(to) - Math.log(w)) * u);
      if (t < c.tEnd) return nw;
      w = to;
    }
    return w;
  };
  // the timelapse's place: to the world's middle while it rises to the whole world, there while it holds, then to a
  // lively place as it descends (each move on the same curve as the zoom across that cue)
  const placeAt = (sl, t, io) => {
    const [W, H] = io.grid;
    let x = sl.x0, y = sl.y0;
    for (const c of sl.sheet.cues) {
      if (t < c.tStart) break;
      let tx = x, ty = y;
      if (c.to === 'full') { tx = W / 2; ty = H / 2; } else if (c.to === 'mid' && c.glide) { if (!c.spot) { const h = T.director.hotspot(); c.spot = [h.x, h.y]; } [tx, ty] = c.spot; }
      const span = c.glide ? c.dur : Math.min(SETTLE, c.dur), u = sm((t - c.tStart) / span);
      const nx = x + wrapD(tx - x, W) * u, ny = y + wrapD(ty - y, H) * u;
      if (t < c.tEnd) return [nx, ny];
      x = tx; y = ty;
    }
    return [x, y];
  };
  // the slow-motion pan: toward a lively place near by (a tile the director scores well, a few views off, ahead rather
  // than behind, not one lately passed), turning gently, and on to another once there; slow where there is life on
  // screen, quicker across an empty stretch (a pace a share of the view's width a second, so on the screen it moves
  // alike close or wide)
  const PAN = [0.03, 0.1];
  const angD = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const panStep = (sl, t, io, dt) => {
    const [W, H] = io.grid, w = pos.w, I = T.director.interest, tile = I.tile || 8;
    const dist = (x, y) => Math.hypot(wrapD(x - pos.x, W), wrapD(y - pos.y, H));
    if (!sl.scAt || t - sl.scAt > 0.5) {
      sl.scAt = t;
      const sc = I.n ? I.scores() : null;
      const tileAt = (x, y) => { const [tx, ty] = I.tiles; return (((Math.floor(y / tile) % ty) + ty) % ty) * tx + (((Math.floor(x / tile) % tx) + tx) % tx); };
      sl.here = sc ? sc[tileAt(pos.x, pos.y)] : 1;
      const reached = sl.tgt && dist(sl.tgt[0], sl.tgt[1]) < Math.max(0.5 * w, 0.4 * tile);
      if (!sl.tgt || reached || t - sl.tgtAt > 45) {
        const lo = Math.max(1.5 * w, 0.7 * tile), hi = Math.max(8 * w, 3 * tile);
        let total = 0; const cand = [];
        if (sc) for (let i = 0; i < sc.length; i++) {
          if (sc[i] < 0.15) continue;
          const [cx, cy] = I.center(i), dx = wrapD(cx - pos.x, W), dy = wrapD(cy - pos.y, H), d = Math.hypot(dx, dy);
          if (d < lo || d > hi) continue;
          let pen = 1;
          for (const [px, py] of sl.past || []) pen *= 1 - 0.9 * Math.exp(-((wrapD(cx - px, W) ** 2 + wrapD(cy - py, H) ** 2) / (2 * (1.5 * tile) ** 2)));
          const wgt = sc[i] ** 3 * (0.3 + 0.7 * (0.5 + 0.5 * Math.cos(angD(Math.atan2(dy, dx) - pos.th)))) * pen * (0.6 + 0.8 * Math.random());
          if (wgt > 0) { cand.push([wgt, cx + (Math.random() - 0.5) * tile * 0.5, cy + (Math.random() - 0.5) * tile * 0.5]); total += wgt; }
        }
        let pick = null;
        if (total > 0) { let u = Math.random() * total; for (const c of cand) { pick = c; u -= c[0]; if (u <= 0) break; } }
        if (pick) sl.tgt = [pick[1], pick[2]]; else { const h = T.director.hotspot(); sl.tgt = [h.x, h.y]; }
        sl.tgtAt = t; (sl.past ||= []).push(sl.tgt); if (sl.past.length > 6) sl.past.shift();
      }
    }
    const aim = Math.atan2(wrapD(sl.tgt[1] - pos.y, H), wrapD(sl.tgt[0] - pos.x, W));
    const wander = 0.04 * Math.sin(t * 0.11 + sl.ph[0]) + 0.03 * Math.sin(t * 0.043 + sl.ph[1]);
    const omT = wander + Math.max(-0.12, Math.min(0.12, 0.25 * angD(aim - pos.th)));
    pos.om += (omT - pos.om) * (1 - Math.exp(-dt / 2));
    pos.th += pos.om * dt;
    const paceT = PAN[0] + (PAN[1] - PAN[0]) * Math.max(0, Math.min(1, (0.5 - (sl.here ?? 1)) / 0.4));
    sl.pace = (sl.pace ?? paceT) + (paceT - (sl.pace ?? paceT)) * (1 - Math.exp(-dt / 3));
    const v = sl.pace * w;
    pos.x = ((pos.x + Math.cos(pos.th) * v * dt) % W + W) % W;
    pos.y = ((pos.y + Math.sin(pos.th) * v * dt) % H + H) % H;
  };
  const rig = (io) => {
    if (!act) return null;
    const { sl } = act, t = S.k / fps - sl.T0, dt = 1 / fps;
    if (sl.w0 == null) {
      sl.w0 = io.w; sl.x0 = io.x; sl.y0 = io.y; pos.x = io.x; pos.y = io.y; pos.w = io.w; pos.om = 0;
      const h = T.director.hotspot(); pos.th = Math.atan2(wrapD(h.y - io.y, io.grid[1]), wrapD(h.x - io.x, io.grid[0]));
      sl.ph = [Math.random() * 6.28, Math.random() * 6.28];
    }
    S.wMax = io.wMax;
    pos.w = sl.intro ? Math.exp(Math.log(io.wMax) + (Math.log(level('mid', io)) - Math.log(io.wMax)) * sm(t / sl.intro)) : widthAt(sl, t, io);
    if (sl.kind === 'timelapse') [pos.x, pos.y] = placeAt(sl, t, io); else panStep(sl, t, io, dt);
    return { x: pos.x, y: pos.y, w: pos.w };
  };
  window.__choreoStep = (k) => {
    S.k = k;
    const t = k / fps, ev = [];
    const sl = (IN && t < IN.intro ? IN : null) || slots.find((s) => t >= s.T0 && t < s.T0 + s.sheet.total) || null;
    const tt = sl ? t - sl.T0 : 0;
    // the camera: taken at the slot's start, handed back at its restore cue
    if (sl && !act && tt < sl.restore) { act = { sl }; globalThis.__camRig = rig; ev.push({ slot: sl.name, camera: 'taken', T0: sl.T0 }); }
    if (act && (!sl || sl !== act.sl || tt >= act.sl.restore)) {
      globalThis.__camRig = null;
      // the director takes the view where the rig left it, and its next shot goes on from there (not up to the whole world)
      T.director.start({ x: pos.x, y: pos.y, w: pos.w }, { now: false, after: 'wide' });
      ev.push({ slot: act.sl.name, camera: 'handed back' }); act = null;
    }
    // the speed: the cue's, 1 outside the cues
    const cue = sl && !sl.intro ? sl.sheet.cues.find((c) => tt >= c.tStart && tt < c.tEnd) : null;
    const sp = cue ? cue.speed : 1;
    // (the warm-up's speed is hour.mjs's, not the opening's)
    if (sp !== S.speed && !globalThis.__warmSpeed) {
      S.speed = sp; window.__speed = sp; T.setSpeed(sp);
      ev.push({ slot: sl?.name || S.slot, speed: sp, bar: cue?.bar ?? null, cueT: cue?.tStart ?? null });
    }
    S.slot = sl ? sl.name : null;
    // the annotations and the caption: out at the clear cue, back at the restore cue
    // (the opening: out from the first frame, then faded in as at a slot's restore)
    S.alpha = sl?.intro ? 0 : IN && t < IN.intro + FADE ? sm((t - IN.intro) / FADE)
      : !sl || tt < sl.clear ? 1 : tt < sl.restore ? 1 - sm((tt - sl.clear) / FADE) : sm((tt - sl.restore) / FADE);
    // the badge: a cross-fade between the last speed's words and this one's (the warm-up: what it is for and its speed)
    const lb = globalThis.__warmSpeed ? `Seeding world · ${label(globalThis.__warmSpeed)}` : label(sp);
    if (lb !== cur) { prev = cur; cur = lb; curAt = t; }
    const u = sm((t - curAt) / BADGE);
    S.badge = [[cur, u], [prev, 1 - u]].filter(([s, a]) => s && a > 0.004);
    return ev;
  };
  return slots.map((s) => ({ name: s.name, kind: s.kind, T0: s.T0, clear: s.clear, restore: s.restore, total: s.sheet.total }));
}
