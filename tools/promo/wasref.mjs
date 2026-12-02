// What an old edit showed, cut by cut, for refilling it from a new library (refill.mjs): from the edit's render (its
// master or draft, 1080p is plenty) and the track it was cut to, each cut's middle frame as a poster and the cut itself
// as a small clip, in ROOT/ref/<edl>/c<NNN>.jpg|.mp4 (NNN the cut's index in the old EDL). The editor shows them beside a
// refilled cut's `was`, so the shot a slot held can be seen when its library is gone.
//   node tools/promo/wasref.mjs --edl v13-manual --video /mnt/d/tidemote-promo/ref/v13-manual-1080p.mp4 --track /mnt/d/tidemote-promo/track-v13
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { ROOT, EDLS, readJson, cliArgs } from './paths.mjs';
import { spans } from './editor/edlcore.mjs';

const v = { edl: 'v13-manual', video: null, track: ROOT + '/track-v13', ...cliArgs() };
const edl = readJson(path.join(EDLS, v.edl + '.json')), T = readJson(path.join(v.track, 'times.json'));
const out = path.join(ROOT, 'ref', v.edl); fs.mkdirSync(out, { recursive: true });
const ff = (args) => { const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', ...args]); if (r.status) throw new Error(String(r.stderr)); };
const index = [];
for (const c of spans(edl, T)) {
  if (c.dur <= 0 || /black$/.test(c.clip)) continue;
  const f = path.join(out, `c${String(c.i).padStart(3, '0')}`);
  ff(['-ss', (c.t0 + c.dur / 2).toFixed(3), '-i', v.video, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '4', f + '.jpg']);
  ff(['-ss', c.t0.toFixed(3), '-i', v.video, '-t', Math.max(0.2, c.dur).toFixed(3), '-an', '-vf', 'scale=640:-2', '-c:v', 'libx264', '-preset', 'fast', '-crf', '26', '-movflags', '+faststart', f + '.mp4']);
  index.push({ i: c.i, at: String(c.at), clip: c.clip, dur: +c.dur.toFixed(3), ref: path.relative(ROOT, f) });
}
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index, null, 1));
console.log(`${index.length} cuts of ${v.edl} → ${out}`);
