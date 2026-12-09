// The interludes (tools/promo/interludes) placed in a long take (hour.mjs), and clips to review the placing by.
//
//   node tools/promo/hour-interludes.mjs plan DIR --interludes DIR2
//     reads the take's timeline.jsonl (caption, era a second) and its segments' .snd.json (the world's readings and the
//     species heard and the events in view, as the soundtrack had them) and scores every moment for each interlude's
//     mood, over the whole track and twice over its crescendo, and for how its start, crescendo and last section meet
//     changes on screen (a new scene, an era, the weather setting in, a burst of events); then lays as many as find their
//     moment, about evenly, with at least --lead seconds (180) of the world's own music before each (orders tried
//     whole, starts by dynamic programming, then each set to the second). Writes DIR/interludes-plan.json and prints it.
//   node tools/promo/hour-interludes.mjs clip DIR --interludes DIR2 (--all 1 | --name first_light [--at SEC]) [--gains 0.5]
//     a clip a gain: from a minute before the interlude to a minute after it, the film's own frames (copied, cut at
//     keyframes), the world's music (DIR/hour-sound.flac, hour-sound.mjs) lowered to the gain under the interlude
//     (eased smoothly across its own fade in and out, DUCK_IN/DUCK_OUT) and the interlude over it. --at defaults to the plan's place.
//     Writes DIR/clips/NAME-at-MMmSS-world-GG.mp4.
//   node tools/promo/hour-interludes.mjs full DIR --interludes DIR2 [--gains 0.5] [--limit 1]
//     the whole take with every planned interlude: DIR/final-mix.flac, then DIR/tidemote-hour.mp4 (the segments copied).
//
// The interludes are read as DIR2/NAME.flac (render.mjs --fmt flac), else DIR2/NAME.mp3, with DIR2/manifest.json for
// their lengths. ffmpeg runs as olab's does (OLAB_FFMPEG on Windows: a Windows ffmpeg.exe, which reads D: itself).
import fs from 'node:fs';
import path from 'node:path';
import { ffmpeg, winPath } from './olab.mjs';
import { cliArgs } from './paths.mjs';
import { LISTEN_TYPES } from '../../src/shaders.js';

const [cmd, DIR] = process.argv.slice(2);
const v = { interludes: '', name: '', at: '', gains: '0.5', all: 0, lead: 180, share: 0.45, fade: 0, floor: 0.25, card: '', cardlen: 8, ...cliArgs() };
if (!['plan', 'clip', 'full'].includes(cmd) || !DIR) { console.error('usage: hour-interludes.mjs plan|clip|full DIR --interludes DIR2 [...]'); process.exit(2); }
const P = (...a) => winPath(path.posix.join(...a));
// the world's music eases under an interlude over [seconds before, seconds after] its start, and back over [before, after]
// its end: the interludes rise from and sink into silence over several seconds, so the two cross without a seam
const DUCK_IN = [4, 6], DUCK_OUT = [10, 4];
const film = JSON.parse(fs.readFileSync(P(DIR, 'film.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(P(v.interludes, 'manifest.json'), 'utf8'));
const length = Object.fromEntries(manifest.map((m) => [m.name, m.total]));

// ---------------------------------------------------------------------------------------------------------- readings
// a second of film each: the world as the soundtrack heard it (its last 'world' message by then), the living counted in
// the species heard, and what the timeline saw (caption, era)
function readings() {
  const cache = P(DIR, 'readings.json');
  if (fs.existsSync(cache)) return JSON.parse(fs.readFileSync(cache, 'utf8'));
  const segs = fs.readdirSync(winPath(DIR)).filter((f) => /^seg_\d+\.snd\.json$/.test(f)).sort();
  const sec = [], evs = [];
  let world = {}, pop = 0;
  for (const s of segs) {
    for (const e of JSON.parse(fs.readFileSync(P(DIR, s), 'utf8'))) {
      const t = Math.floor((e.wall - film.t0) / 1000);
      if (t < 0) continue;
      // (each listening scan's events in view, by type, summed over the second: LISTEN_TYPES, then the living)
      if (e.msg.type === 'listen' && e.msg.inView) { const a = (evs[t] ||= new Array(LISTEN_TYPES.length).fill(0)); e.msg.inView.forEach((x, k) => { if (k < a.length - 1) a[k] += x || 0; else a[a.length - 1] = x || 0; }); continue; }
      if (e.msg.type === 'world') world = e.msg.world;
      else if (e.msg.type === 'slots' && e.msg.all) pop = e.msg.slots.reduce((a, x) => a + (x.pop || 0), 0);
      else continue;
      sec[t] = { ...world, pop };
    }
  }
  const tl = fs.readFileSync(P(DIR, 'timeline.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  for (const r of tl) { const t = Math.round(r.t); sec[t] = { ...(sec[t] || {}), cap: r.cap, era: r.era }; }
  // (a second with no message keeps the one before)
  for (let t = 1; t < sec.length; t++) sec[t] = { ...sec[t - 1], ...(sec[t] || {}) };
  // the events in view, each type over the take's own scale (its 95th percentile second): 0..1 a second, not carried on
  for (let k = 0; k < LISTEN_TYPES.length; k++) {
    const xs = evs.filter(Boolean).map((a) => a[k]).sort((x, y) => x - y), q = xs[Math.floor(xs.length * 0.95)] || 1;
    for (let t = 0; t < sec.length; t++) (sec[t].ev ||= {})[LISTEN_TYPES[k]] = Math.min(1, (evs[t]?.[k] || 0) / q);
  }
  fs.writeFileSync(cache, JSON.stringify(sec));
  return sec;
}

// ------------------------------------------------------------------------------------------------------------ moods
// each interlude's mood, a second at a time, 0..1 (its cue in manifest.json); null where only the picture could tell
const has = (r, re) => (re.test(r.cap || '') ? 1 : 0);
const E = (r, type) => r.ev?.[type] || 0; // an event type in view this second, 0..1 on the take's own scale
const clamp01 = (x) => Math.max(0, Math.min(1, x || 0));
const MOOD = {
  genesis_spark: (r, t) => (t < 480 ? 0.6 + 0.4 * Math.max(E(r, 'spark'), E(r, 'mutation'), E(r, 'birth')) : 0.3 * E(r, 'spark')), // the first minutes; new life
  first_light: (r) => clamp01((r.light ?? 0) - 0.5) * 2 * (1 - clamp01(r.rain)) * (r.warm > -0.2 ? 1 : 0.3),
  monsoon_veil: (r) => clamp01((r.rain ?? 0) * 2),
  glacial_drift: (r) => Math.max(clamp01(r.frost), clamp01(r.freezing), clamp01(-(r.warm ?? 0) - 0.2) * 1.25, has(r, /cyst|dormant|ice|frost|cold|froze/i), E(r, 'froze'), 0.7 * E(r, 'cyst')),
  stillness_after: (r, t, all) => {
    const before = all[Math.max(0, t - 120)]?.pop || 0;
    const fall = before > 0 ? clamp01((before - (r.pop || 0)) / before * 3) : 0;
    const dying = Math.max(E(r, 'starved'), E(r, 'scalded'), E(r, 'dried'), 0.6 * E(r, 'killed'));
    return Math.max(fall, clamp01(r.parch), clamp01((r.warm ?? 0) - 0.4) * 1.6, has(r, /scald|die|death|dying|drought|dry/i), dying);
  },
  symbiosis: (r) => Math.max(has(r, /many-celled|multicell|bod(y|ies)|colon(y|ies)|together|jelly/i), E(r, 'jelly')),
  lithic_tide: (r) => Math.max(has(r, /reef|stone|framboid|calcif|rock/i), E(r, 'calcified')),
  emerald_canopy: (r) => has(r, /duckweed|canopy|float|surface|leaf/i),
};

// a mood's prefix sums, a second at a time: the mean over any stretch at once
function moodSums(sec, name) {
  const f = MOOD[name], c = new Float64Array(sec.length + 1);
  for (let t = 0; t < sec.length; t++) c[t + 1] = c[t] + f(sec[t], t, sec);
  return (a, b) => { a = Math.max(0, Math.min(sec.length, Math.round(a))); b = Math.max(a + 1, Math.min(sec.length, Math.round(b))); return (c[b] - c[a]) / (b - a); };
}

// What changes on screen, a moment each, weighted: an era turning, the weather setting in (rain, frost, ice), the caption
// changing (the camera has found a new scene). An interlude's start, crescendo and end are drawn toward them.
function screenEvents(sec) {
  const ev = [];
  for (let t = 1; t < sec.length; t++) {
    const a = sec[t - 1], b = sec[t];
    if (b.era && a.era && b.era !== a.era) ev.push([t, 1]);
    for (const k of ['rain', 'frost', 'freezing']) if ((b[k] || 0) >= 0.25 && (a[k] || 0) < 0.25) ev.push([t, 0.8]);
    if (b.cap && b.cap !== a.cap) ev.push([t, 0.6]);
    // a burst: deaths, births, freezing or new species suddenly many in view
    for (const k of ['spark', 'froze', 'scalded', 'starved', 'calcified', 'jelly']) if ((b.ev?.[k] || 0) >= 0.8 && (a.ev?.[k] || 0) < 0.4) ev.push([t, 0.5]);
  }
  return ev;
}
// each interlude's crescendo: the section its score builds to (by name; else the one three fifths of the way in)
const PEAK = ['zenith', 'sunshaft', 'radiate', 'aurora', 'sunbeam', 'tempest', 'collapse', 'ascend'];
const peakOf = (m) => (m.secTimes?.find((x) => PEAK.includes(x.name)) || m.secTimes?.[Math.floor((m.secTimes.length || 1) * 0.6)] || { t: m.total / 2 }).t;

const mmss = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}m${String(Math.round(t % 60)).padStart(2, '0')}s`;

if (cmd === 'plan') {
  const sec = readings(), T = sec.length, STEP = 5, LEAD = +(v.lead ?? 180), FADE = 40; // (none over the ending's fade, nor just before it)
  const byName = Object.fromEntries(manifest.map((m) => [m.name, m]));
  const events = screenEvents(sec);
  // how well a key moment of the music meets something on screen: the strongest event within a few seconds of it
  const meet = (t) => { let b = 0; for (const [e, w] of events) { const d = Math.abs(e - t); if (d < 8) b = Math.max(b, w * Math.exp(-((d / 3) ** 2))); } return b; };
  const names = Object.keys(MOOD).filter((n) => byName[n]);
  // the choreographed interludes the take was filmed to (hour.mjs --plan: DIR/choreo.json) are fixed where they are: no
  // other starts within LEAD after one ends, or ends within LEAD before one starts
  const fixed = fs.existsSync(P(DIR, 'choreo.json')) ? JSON.parse(fs.readFileSync(P(DIR, 'choreo.json'), 'utf8')).slots.map((s) => ({ name: s.name, start: s.T0, end: s.T0 + s.total })) : [];
  const clear = (t, L) => fixed.every((f) => t + L + LEAD <= f.start || t >= f.end + LEAD);
  const info = {};
  for (const n of names) {
    const m = byName[n], L = m.total, pk = peakOf(m), sum = moodSums(sec, n), lastSec = m.secTimes?.at(-1)?.t ?? L - 20;
    const nextSec = m.secTimes?.find((x) => x.t > pk)?.t ?? pk + 30;
    const at = (t) => {
      if (t + L > T - FADE || !clear(t, L)) return null;
      // the mood over the whole track, and over its crescendo (to the section after) twice as much
      const mood = (sum(t, t + L) + 2 * sum(t + pk, t + nextSec)) / 3;
      // its start, its crescendo and its last section each on a change on screen
      const sync = (meet(t + 2) + 1.5 * meet(t + pk) + meet(t + lastSec)) / 3.5;
      return [mood + 0.5 * sync, mood, sync];
    };
    const sc = new Float64Array(Math.floor(T / STEP)).fill(-Infinity);
    let best = 0;
    for (let i = 0; i < sc.length; i++) { const a = at(i * STEP); if (a) { sc[i] = a[0]; best = Math.max(best, a[1]); } }
    info[n] = { L, pk, sc, at, best };
  }
  // those whose mood comes somewhere (a fifth of the track in it at least), as many as fit with LEAD seconds of the
  // world's own music before each
  // (and, with the fixed ones, never more than --share of the take, so most of it is the world's own music)
  const fixedL = fixed.reduce((a, f) => a + f.end - f.start, 0), room = T - fixed.reduce((a, f) => a + f.end - f.start + LEAD, 0);
  let chosen = names.filter((n) => info[n].best >= 0.2).sort((a, b) => info[b].best - info[a].best);
  while (chosen.length && (chosen.reduce((a, n) => a + info[n].L + LEAD, 0) > room || chosen.reduce((a, n) => a + info[n].L, fixedL) > +v.share * T)) chosen.pop();
  let n = chosen.length;
  // about evenly: the i-th wants its middle near the i-th of n even places after the first LEAD seconds, gently
  const span = T - LEAD, ideal = (i) => LEAD + span * (i + 0.5) / n, even = (i, t, L) => 0.3 * ((t + L / 2 - ideal(i)) / (span / n)) ** 2;
  // for an order, the best starts by dynamic programming (each at least LEAD after the one before ends); over all orders
  const N = Math.floor(T / STEP);
  let best = { v: -Infinity };
  const run = (order) => {
    let prev = null; const back = [];
    for (let k = 0; k < n; k++) {
      const I = info[order[k]], cur = new Float64Array(N).fill(-Infinity), bp = new Int32Array(N).fill(-1);
      const gapIdx = k === 0 ? 0 : Math.ceil((info[order[k - 1]].L + LEAD) / STEP);
      let runMax = -Infinity, runArg = -1;
      for (let i = 0; i < N; i++) {
        if (k > 0) { const j = i - gapIdx; if (j >= 0 && prev[j] > runMax) { runMax = prev[j]; runArg = j; } }
        const t = i * STEP;
        if (t < LEAD || !(I.sc[i] > -Infinity)) continue;
        const base = k === 0 ? 0 : runMax;
        if (base === -Infinity) continue;
        cur[i] = base + I.sc[i] - even(k, t, I.L); bp[i] = runArg;
      }
      back.push(bp); prev = cur;
    }
    let bi = -1, bv = -Infinity;
    for (let i = 0; i < N; i++) if (prev[i] > bv) { bv = prev[i]; bi = i; }
    if (bv > best.v) { const st = []; for (let k = n - 1, i = bi; k >= 0; i = back[k][i], k--) st[k] = i * STEP; best = { v: bv, order: order.slice(), st }; }
  };
  const perm = (rest, acc) => { if (!rest.length) return run(acc); for (let j = 0; j < rest.length; j++) perm([...rest.slice(0, j), ...rest.slice(j + 1)], [...acc, rest[j]]); };
  // (when no order fits them all, as between fixed interludes the gaps may not hold every one: the weakest left out)
  for (;;) { if (n) perm(chosen, []); if (!n || best.order) break; chosen.pop(); n = chosen.length; }
  // each start then set to the second (within a step either way, keeping the gaps) where its moments best meet the screen
  if (n) for (let k = 0; k < n; k++) {
    const I = info[best.order[k]], lo = k ? best.st[k - 1] + info[best.order[k - 1]].L + LEAD : LEAD, hi = k < n - 1 ? best.st[k + 1] - I.L - LEAD : T - I.L;
    let bt = best.st[k], bv = I.at(bt)?.[0] ?? -Infinity;
    for (let t = Math.max(lo, best.st[k] - STEP + 1); t <= Math.min(hi, best.st[k] + STEP - 1); t++) { const a = I.at(t); if (a && a[0] > bv) { bv = a[0]; bt = t; } }
    best.st[k] = bt;
  }
  const plan = n ? best.order.map((name, k) => {
    const start = best.st[k], I = info[name], [, mood, sync] = I.at(start);
    const near = (t) => { const e = events.filter(([x]) => Math.abs(x - t) < 8).sort((a, b) => b[1] - a[1])[0]; return e ? `${mmss(e[0])}` : '-'; };
    return { name, start, end: +(start + I.L).toFixed(1), at: mmss(start), crescendo: mmss(start + I.pk), mood: +mood.toFixed(2), sync: +sync.toFixed(2),
      meets: { start: near(start + 2), crescendo: near(start + I.pk), end: near(start + (byName[name].secTimes?.at(-1)?.t ?? I.L - 20)) },
      era: sec[start]?.era, caption: sec[Math.min(T - 1, Math.round(start + I.pk))]?.cap };
  }) : [];
  // the fixed ones go in the plan too (the mix ducks the world under them alike), in time order with the rest
  for (const f of fixed) plan.push({ name: f.name, start: f.start, end: +f.end.toFixed(2), at: mmss(f.start), fixed: true });
  plan.sort((a, b) => a.start - b.start);
  const left = names.filter((nm) => !chosen.includes(nm)).map((nm) => ({ name: nm, bestMood: +info[nm].best.toFixed(2) }));
  fs.writeFileSync(P(DIR, 'interludes-plan.json'), JSON.stringify({ take: T, lead: LEAD, plan, left }, null, 2));
  let prevEnd = 0;
  for (const p of plan) { if (p.fixed) { console.log(`${p.at}  ${p.name.padEnd(16)} (choreographed, fixed); ${Math.round(p.start - prevEnd)} s of the world before`); prevEnd = p.end; continue; } console.log(`${p.at}  ${p.name.padEnd(16)} crescendo ${p.crescendo}  mood ${p.mood} sync ${p.sync} (on screen: start ${p.meets.start}, crescendo ${p.meets.crescendo}, end ${p.meets.end}); ${Math.round(p.start - prevEnd)} s of the world before | ${p.era || ''} | ${p.caption || ''}`); prevEnd = p.end; }
  for (const l of left) console.log(`(not placed: ${l.name}, its mood at most ${l.bestMood})`);
}

const planned = fs.existsSync(P(DIR, 'interludes-plan.json')) ? JSON.parse(fs.readFileSync(P(DIR, 'interludes-plan.json'), 'utf8')).plan : [];
// the world's level under an interlude from a to b (seconds on the clock of t): 1 outside, eased down to g and back as
// DUCK_IN/DUCK_OUT have it (a cosine, no corners); `rest` is the level outside this one (another interlude's, or 1)
const duckExpr = (a, b, g, rest = '1') => {
  const eased = (t0, d, from, to) => `${from}+(${to - from})*(0.5-0.5*cos(PI*(t-${t0})/${d}))`;
  const i0 = Math.max(0, a - DUCK_IN[0]), i1 = a + DUCK_IN[1], o0 = b - DUCK_OUT[0], o1 = b + DUCK_OUT[1];
  return `if(lt(t,${i0}),${rest},if(lt(t,${i1}),${eased(i0, i1 - i0, 1, g)},if(lt(t,${o0}),${g},if(lt(t,${o1}),${eased(o0, o1 - o0, g, 1)},${rest}))))`;
};

// the whole take: every segment joined (copied, no re-encoding) under the world's music with every planned interlude
// over it, the world eased to --gains under each as the clips have it. The mix first, lossless (DIR/final-mix.flac,
// 48 kHz), then DIR/tidemote-hour.mp4 (AAC-LC 320 kbps, +faststart). --limit 1: a true-peak limiter at -1 dBTP.
if (cmd === 'full') {
  const g = +String(v.gains).split(',')[0];
  const src = (name) => ['flac', 'mp3'].map((x) => path.posix.join(v.interludes, `${name}.${x}`)).find((f) => fs.existsSync(winPath(f)));
  let vol = '1';
  for (const p of [...planned].reverse()) vol = duckExpr(p.start, p.start + length[p.name], g, vol);
  // the ending (--fade S): the picture eased to black over the take's last S seconds and the world's music with it, in
  // step, down to --floor; then (--card PNG) the card over black for --cardlen seconds, the music held at the floor and
  // let fall to silence with the card's own fade out (CARD_FADE). The music under the card is the world's, rendered on
  // past the take's end (hour-sound.mjs --secs take + cardlen).
  const segs = fs.readdirSync(winPath(DIR)).filter((f) => /^seg_\d+\.mp4$/.test(f)).sort();
  const T = segs.length * 60, F = +v.fade, CL = v.card ? +v.cardlen : 0, FL = +v.floor, CARD_FADE = [1.6, 1.5];
  const ease = (t0, d) => `(0.5+0.5*cos(PI*(t-${t0})/${d}))`; // 1 to 0 over [t0, t0 + d]
  if (F) {
    const e0 = T - F, c1 = T + CL;
    const end = `if(lt(t,${e0}),1,if(lt(t,${T}),${FL}+${1 - FL}*${ease(e0, F)},` + (CL ? `if(lt(t,${c1 - CARD_FADE[1]}),${FL},${FL}*${ease(c1 - CARD_FADE[1], CARD_FADE[1])})` : `${FL}`) + '))';
    vol = `(${vol})*(${end})`;
  }
  const ins = planned.flatMap((p) => ['-i', src(p.name)]);
  const dl = planned.map((p, k) => `[${k + 1}:a]aresample=48000,adelay=${Math.round(p.start * 48000)}S:all=1[i${k}]`).join(';');
  const lim = +v.limit ? ',alimiter=limit=0.89:level=false' : '';
  const graph = `[0:a]volume='${vol}':eval=frame[w];${dl ? dl + ';' : ''}[w]${planned.map((_, k) => `[i${k}]`).join('')}amix=inputs=${planned.length + 1}:normalize=0:duration=first${lim}[m]`;
  const mixOut = path.posix.join(DIR, 'final-mix.flac');
  // (the graph from a file: eight interludes ducked make it longer than a Windows command line may be)
  fs.writeFileSync(P(DIR, 'mix-graph.txt'), graph);
  let code = await new Promise((r) => ffmpeg(['-loglevel', 'error', '-y', '-i', path.posix.join(DIR, 'hour-sound.flac'), ...ins, '-/filter_complex', path.posix.join(DIR, 'mix-graph.txt'), '-map', '[m]', '-ar', '48000', '-c:a', 'flac', '-sample_fmt', 's32', mixOut], { stdio: 'inherit' }).on('close', r));
  if (code) throw new Error(`mix failed (${code})`);
  console.log(`[full] ${mixOut}: ${planned.map((p) => `${p.name} ${p.at}`).join(', ')}; the world at ${Math.round(g * 100)}% under each`);
  if (+v.mixonly) process.exit(0);
  // (the ending's encoder writes its own parameter sets, not Chrome's: they ride in-band, so the tail and the take are
  // tagged hev1. As hvc1 the muxer strips them and the tail will not decode against the take's header.)
  // (the fade is a per-frame blend with video-range black keyed on the frame number, eased from 1 at the cut to 0 on the
  // take's last frame: not eq, whose fast path rounds brightness to 1% steps, so a fade with it jumps visibly)
  // the picture: every segment copied, but from the fade's start (a keyframe: they come every 2 s) the last one
  // re-encoded with the fade and the card after it (DIR/tail.mp4), as the film was made: HEVC Main, 4:2:0, BT.709 video
  // range, 60 fps, a keyframe every 120 frames, at a finer quantizer than the film's (12 to its 16) so nothing is lost
  let list = segs.map((f) => `file '${f}'`);
  if (F) {
    const last = segs.at(-1), cut = 60 - F, n1 = F * 60 - 1, k = `(0.5+0.5*cos(PI*min(N\\,${n1})/${n1}))`;
    const tailHevc = path.posix.join(DIR, 'tail.hevc'), tail = path.posix.join(DIR, 'tail.mp4');
    const card = CL ? `;color=c=black:s=3840x2160:r=60:d=${CL},format=rgba[bg];[1:v]format=rgba,fade=t=in:st=0:d=${CARD_FADE[0]}:alpha=1,fade=t=out:st=${CL - CARD_FADE[1]}:d=${CARD_FADE[1]}:alpha=1[c];[bg][c]overlay=shortest=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[card];[a][card]concat=n=2:v=1:a=0[v]` : ';[a]null[v]';
    code = await new Promise((r) => ffmpeg(['-loglevel', 'error', '-y', '-ss', String(cut), '-i', path.posix.join(DIR, last), ...(CL ? ['-loop', '1', '-framerate', '60', '-t', String(CL), '-i', v.card] : []),
      '-filter_complex', `[0:v]setpts=N/(60*TB),format=yuv420p[a0];color=c=black:s=3840x2160:r=60:d=${F},format=yuv420p[blk];[a0][blk]blend=all_expr=A*${k}+B*(1-${k})+0.5:shortest=1[a]${card}`, '-map', '[v]',
      '-c:v', 'hevc_nvenc', '-preset', 'p7', '-tune', 'hq', '-rc', 'constqp', '-qp', '12', '-g', '120', '-bf', '0', '-profile:v', 'main', '-pix_fmt', 'yuv420p',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-f', 'hevc', tailHevc], { stdio: 'inherit' }).on('close', r));
    if (code) throw new Error(`the ending failed (${code})`);
    code = await new Promise((r) => ffmpeg(['-loglevel', 'error', '-y', '-r', '60', '-i', tailHevc, '-c', 'copy', '-tag:v', 'hev1', '-video_track_timescale', '15360', tail], { stdio: 'inherit' }).on('close', r));
    if (code) throw new Error(`the ending's mux failed (${code})`);
    list = [...list.slice(0, -1), `file '${last}'\noutpoint ${cut}`, "file 'tail.mp4'"];
    console.log(`[full] the ending: ${F} s to black from ${T - F} s${CL ? `, then ${v.card} for ${CL} s` : ''}; the music to ${Math.round(FL * 100)}%`);
  }
  const listFile = path.posix.join(DIR, 'segs-full.txt');
  fs.writeFileSync(winPath(listFile), list.join('\n') + '\n');
  const out = path.posix.join(DIR, 'tidemote-hour.mp4');
  code = await new Promise((r) => ffmpeg(['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-i', mixOut,
    '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...(F ? ['-tag:v', 'hev1'] : []), '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', out], { stdio: 'inherit' }).on('close', r));
  console.log(code === 0 ? `[full] ${out}` : `[full] mux failed (${code})`);
}
for (const job of cmd !== 'clip' ? [] : +v.all ? planned : [{ name: v.name || planned[0]?.name }]) {
  const name = job.name;
  const start = v.at !== '' && !+v.all ? +v.at : planned.find((p) => p.name === name)?.start;
  if (!name || start == null) throw new Error('which interlude, and where: --name, --at (or a plan)');
  const L = length[name];
  const src = ['flac', 'mp3'].map((x) => path.posix.join(v.interludes, `${name}.${x}`)).find((f) => fs.existsSync(winPath(f)));
  // a minute either side; the film's keyframes come every 2 s, so the clip starts on one (copied frames, no re-encoding)
  const c0 = Math.max(0, Math.floor((start - 60) / 2) * 2), c1 = start + L + 60, a = start - c0, b = a + L;
  // the film's 1-minute segments the clip spans, cut from the first's keyframe
  const segs = fs.readdirSync(winPath(DIR)).filter((f) => /^seg_\d+\.mp4$/.test(f)).sort();
  const s0 = Math.floor(c0 / 60), s1 = Math.min(segs.length - 1, Math.floor(c1 / 60));
  const list = segs.slice(s0, s1 + 1).map((f, i) => `file '../${f}'${i === 0 ? `\ninpoint ${c0 - s0 * 60}` : ''}`).join('\n') + '\n';
  fs.mkdirSync(P(DIR, 'clips'), { recursive: true });
  const listFile = path.posix.join(DIR, 'clips', `${name}.segs.txt`);
  fs.writeFileSync(winPath(listFile), list);
  for (const g of String(v.gains).split(',').map(Number)) {
    const out = path.posix.join(DIR, 'clips', `${name}-at-${mmss(start)}-world-${String(Math.round(g * 100)).padStart(2, '0')}.mp4`);
    // the world's music: full outside the interlude, eased down to g under it (duckExpr)
    const vol = duckExpr(a, b, g);
    const args = ['-loglevel', 'error', '-y',
      '-f', 'concat', '-safe', '0', '-i', listFile,
      '-ss', String(c0), '-t', String(c1 - c0), '-i', path.posix.join(DIR, 'hour-sound.flac'),
      '-i', src,
      '-filter_complex', `[1:a]volume='${vol}':eval=frame[w];[2:a]adelay=${Math.round(a * 1000)}:all=1[i];[w][i]amix=inputs=2:normalize=0:duration=first[m]`,
      '-map', '0:v', '-map', '[m]', '-t', String(c1 - c0), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', out];
    const code = await new Promise((r) => ffmpeg(args, { stdio: 'inherit' }).on('close', r));
    console.log(code === 0 ? `${out}  (${mmss(c0)} to ${mmss(c1)}; the interlude ${mmss(start)} to ${mmss(start + L)}; the world at ${Math.round(g * 100)}% under it)` : `ffmpeg failed (${code}) on ${out}`);
  }
}
