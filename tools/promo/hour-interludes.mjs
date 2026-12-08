// The interludes (tools/promo/interludes) placed in a long take (hour.mjs), and clips to review the placing by.
//
//   node tools/promo/hour-interludes.mjs plan DIR --interludes DIR2
//     reads the take's timeline.jsonl (caption, era a second) and its segments' .snd.json (the world's readings and the
//     species heard, as the soundtrack had them) and scores every moment for each interlude's mood; then lays as many
//     of them as find their moment, about evenly over the take, each where its mood is strongest near its place.
//     Writes DIR/interludes-plan.json and prints it.
//   node tools/promo/hour-interludes.mjs clip DIR --interludes DIR2 --name first_light [--at SEC] [--gains 0,0.25,0.5]
//     a clip a gain: from a minute before the interlude to a minute after it, the film's own frames (copied, cut at
//     keyframes), the world's music (DIR/hour-sound.flac, hour-sound.mjs) lowered to the gain under the interlude
//     (eased smoothly across its own fade in and out, DUCK_IN/DUCK_OUT) and the interlude over it. --at defaults to the plan's place.
//     Writes DIR/clips/NAME-at-MMmSS-world-GG.mp4.
//
// The interludes are read as DIR2/NAME.flac (render.mjs --fmt flac), else DIR2/NAME.mp3, with DIR2/manifest.json for
// their lengths. ffmpeg runs as olab's does (OLAB_FFMPEG on Windows: a Windows ffmpeg.exe, which reads D: itself).
import fs from 'node:fs';
import path from 'node:path';
import { ffmpeg, winPath } from './olab.mjs';
import { cliArgs } from './paths.mjs';

const [cmd, DIR] = process.argv.slice(2);
const v = { interludes: '', name: '', at: '', gains: '0,0.25,0.5', ...cliArgs() };
if (!['plan', 'clip'].includes(cmd) || !DIR) { console.error('usage: hour-interludes.mjs plan|clip DIR --interludes DIR2 [...]'); process.exit(2); }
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
  const sec = [];
  let world = {}, pop = 0;
  for (const s of segs) {
    for (const e of JSON.parse(fs.readFileSync(P(DIR, s), 'utf8'))) {
      const t = Math.floor((e.wall - film.t0) / 1000);
      if (t < 0) continue;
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
  fs.writeFileSync(cache, JSON.stringify(sec));
  return sec;
}

// ------------------------------------------------------------------------------------------------------------ moods
// each interlude's mood, a second at a time, 0..1 (its cue in manifest.json); null where only the picture could tell
const has = (r, re) => (re.test(r.cap || '') ? 1 : 0);
const clamp01 = (x) => Math.max(0, Math.min(1, x || 0));
const MOOD = {
  genesis_spark: (r, t) => (t < 150 ? 1 : 0), // the world's first moments: the warm-up
  first_light: (r) => clamp01((r.light ?? 0) - 0.5) * 2 * (1 - clamp01(r.rain)) * (r.warm > -0.2 ? 1 : 0.3),
  monsoon_veil: (r) => clamp01((r.rain ?? 0) * 2),
  glacial_drift: (r) => Math.max(clamp01(r.frost), clamp01(r.freezing), clamp01(-(r.warm ?? 0) - 0.2) * 1.25, has(r, /cyst|dormant|ice|frost|cold/i)),
  stillness_after: (r, t, all) => {
    const before = all[Math.max(0, t - 120)]?.pop || 0;
    const fall = before > 0 ? clamp01((before - (r.pop || 0)) / before * 3) : 0;
    return Math.max(fall, clamp01(r.parch), clamp01((r.warm ?? 0) - 0.4) * 1.6, has(r, /scald|die|death|dying|drought|dry/i));
  },
  symbiosis: (r) => has(r, /many-celled|multicell|bod(y|ies)|colon(y|ies)|together/i),
  lithic_tide: (r) => has(r, /reef|stone|framboid|calcif|rock/i),
  emerald_canopy: (r) => has(r, /duckweed|canopy|float|surface|leaf/i),
};

// a window's mood: the mean over the interlude's length
function windowScores(sec, name) {
  const L = Math.round(length[name]), f = MOOD[name], s = sec.map((r, t) => f(r, t, sec));
  const out = new Float64Array(Math.max(0, s.length - L));
  let acc = 0;
  for (let t = 0; t < s.length; t++) { acc += s[t]; if (t >= L) acc -= s[t - L]; if (t >= L - 1 && t - L + 1 < out.length) out[t - L + 1] = acc / L; }
  return out;
}

const mmss = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}m${String(Math.round(t % 60)).padStart(2, '0')}s`;

if (cmd === 'plan') {
  const sec = readings(), T = sec.length;
  const W = Object.fromEntries(Object.keys(MOOD).filter((n) => length[n]).map((n) => [n, windowScores(sec, n)]));
  // those that find their moment somewhere (a fifth of their window in their mood at least)
  const best = Object.fromEntries(Object.entries(W).map(([n, w]) => [n, Math.max(0, ...w)]));
  const names = Object.keys(W).filter((n) => best[n] >= 0.2);
  const n = names.length;
  // n places about evenly (the opening's interlude at the start, where it is the warm-up); each may move up to a third of
  // the spacing to find its mood, which keeps a minute and more between any two
  const gap = T / n, reach = gap / 3;
  const centre = (i) => gap * (i + 0.5);
  const at = (name, i) => {
    const w = W[name], L = length[name];
    let bt = 0, bs = -1;
    const lo = Math.max(0, Math.round(centre(i) - L / 2 - reach)), hi = Math.min(w.length - 1, Math.round(centre(i) - L / 2 + reach));
    for (let t = lo; t <= hi; t++) if (w[t] > bs) { bs = w[t]; bt = t; }
    return [bt, Math.max(0, bs)];
  };
  // the order that gives the most mood in all (permutations: 8! at most)
  const cost = names.map((nm) => Array.from({ length: n }, (_, i) => at(nm, i)));
  let bestSum = -1, bestPerm = null;
  const perm = (k, used, sum, acc) => {
    if (k === n) { if (sum > bestSum) { bestSum = sum; bestPerm = acc.slice(); } return; }
    for (let j = 0; j < n; j++) if (!(used & (1 << j))) { acc.push(j); perm(k + 1, used | (1 << j), sum + cost[j][k][1], acc); acc.pop(); }
  };
  perm(0, 0, 0, []);
  const plan = bestPerm.map((j, i) => {
    const name = names[j], [start, score] = cost[j][i], L = length[name];
    const era = sec[start]?.era, cap = sec[Math.min(T - 1, start + Math.round(L / 2))]?.cap;
    return { name, start, end: +(start + L).toFixed(1), at: mmss(start), score: +score.toFixed(2), bestAnywhere: +best[name].toFixed(2), era, caption: cap };
  });
  const left = Object.keys(W).filter((nm) => !names.includes(nm)).map((nm) => ({ name: nm, bestAnywhere: +best[nm].toFixed(2) }));
  fs.writeFileSync(P(DIR, 'interludes-plan.json'), JSON.stringify({ take: T, spacing: Math.round(gap), plan, left }, null, 2));
  for (const p of plan) console.log(`${p.at}  ${p.name.padEnd(16)} mood ${p.score} (best anywhere ${p.bestAnywhere})  ${p.era || ''} | ${p.caption || ''}`);
  for (const l of left) console.log(`(not placed: ${l.name}, its mood at most ${l.bestAnywhere} anywhere)`);
}

if (cmd === 'clip') {
  const plan = fs.existsSync(P(DIR, 'interludes-plan.json')) ? JSON.parse(fs.readFileSync(P(DIR, 'interludes-plan.json'), 'utf8')).plan : [];
  const name = v.name || plan[0]?.name;
  const start = v.at !== '' ? +v.at : plan.find((p) => p.name === name)?.start;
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
    // the world's music: full outside the interlude, eased (a cosine, no corners) down to g from a little before the
    // interlude starts to well into its own fade-in, and back up from its fade-out to a little after it ends
    const eased = (t0, d, from, to) => `${from}+(${to - from})*(0.5-0.5*cos(PI*(t-${t0})/${d}))`;
    const i0 = Math.max(0, a - DUCK_IN[0]), o0 = b - DUCK_OUT[0], dOut = DUCK_OUT[0] + DUCK_OUT[1];
    const vol = `if(lt(t,${i0}),1,if(lt(t,${a + DUCK_IN[1]}),${eased(i0, a + DUCK_IN[1] - i0, 1, g)},if(lt(t,${o0}),${g},if(lt(t,${o0 + dOut}),${eased(o0, dOut, g, 1)},1))))`;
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
