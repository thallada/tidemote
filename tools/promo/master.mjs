// The promo master from an EDL: every cut at 3840x2160 60 fps from its 4K (or 8K) master (its in-point, virtual camera,
// fades and flash; HEVC at QP 14 on the GPU, an intermediate kept by what is in it, so a re-render makes only the cuts
// that changed), joined, graded and titled; the shots' soundtrack messages placed on the edit's timeline (field.json) and
// the track rendered over them by the checkout the soundtrack was approved on (its own track/track.mjs: its song on its
// audio engine, paths.mjs MUSIC; each shot's listening messages read into that engine's format, track/listenfmt.mjs); then the 4K and
// 1080p deliverables.
//   node tools/promo/master.mjs EDL.json OUTDIR
import fs from 'node:fs'; import path from 'node:path';
import { spans, inPoint, FPS } from './editor/edlcore.mjs';
import { ffmpeg, run, cutFilters, vcam, overlays } from './render.mjs';
import { pathToFileURL } from 'node:url';
import { ROOT, MUSIC, catalog, readJson, times } from './paths.mjs';
import { listenTo, firstNonFinite } from './track/listenfmt.mjs';

const [edlF, OUT] = process.argv.slice(2), W = 3840, H = 2160;
const edl = readJson(edlF), T = times(), byId = catalog();
const { LISTEN } = await import(pathToFileURL(path.join(MUSIC, 'src/audio/listen.js')).href);
const inFormat = (msg) => (msg.type === 'listen' ? listenTo(msg, LISTEN) : msg);
fs.mkdirSync(path.join(OUT, 'seg'), { recursive: true });
const NV = ['-c:v', 'hevc_nvenc', '-preset', 'p7', '-tune', 'hq', '-rc', 'constqp', '-qp', '14', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];
const stamp = (what) => console.log(`== ${what} ${new Date().toTimeString().slice(0, 8)}`);
const field = [], segs = [];
const sound = (c) => Math.max(0, +(c.sound ?? edl.sound ?? 1));
stamp('cut');
for (const c of spans(edl, T)) {
  if (c.dur <= 0) continue;
  const clip = byId.get(c.clip), seg = path.join(OUT, 'seg', `s${String(c.i).padStart(3, '0')}.mp4`), n = Math.round(c.dur * FPS);
  if (!clip) {
    // not in the catalogue (the black tail): black
    await ffmpeg(['-f', 'lavfi', '-i', `color=black:s=${W}x${H}:r=${FPS}`, '-frames:v', String(n), ...NV, seg]);
    segs.push(seg); console.log(`${String(c.i).padStart(3)} ${c.t0.toFixed(2)} black (${c.clip})`); continue;
  }
  const cin = inPoint(c, c.dur, clip), key = JSON.stringify({ clip: clip.id, m: clip.mtime, cin, n, vcam: c.vcam || null, mz: c.maxzoom ?? 2, fade: c.fade, fl: c.fadeLen, flash: c.flash });
  if (!fs.existsSync(seg) || !fs.existsSync(seg + '.key') || fs.readFileSync(seg + '.key', 'utf8') !== key) {
    let src = path.join(ROOT, clip.id + '.mp4'), at = cin;
    if (c.vcam) { const v = seg + '.vcam.mp4'; await vcam(c, clip, cin, n + 6, v); src = v; at = 0; }
    await run('nice', ['-n', '12', 'ffmpeg', '-loglevel', 'error', '-y', '-hwaccel', 'cuda', '-ss', at.toFixed(4), '-t', (c.dur + 0.25).toFixed(4), '-i', src, '-vf', cutFilters(c, c.dur, W, H), '-frames:v', String(n), '-an', ...NV, seg]);
    fs.rmSync(seg + '.vcam.mp4', { force: true });
    fs.writeFileSync(seg + '.key', key);
  }
  segs.push(seg);
  // how loud the shot's own sound plays under the song (the cut's sound, else the edit's, else 1; 0 the song alone):
  // the engine's cells layer, eased over 80 ms at the cut
  field.push({ t: c.t0, msg: { type: 'mix', groups: { cells: sound(c) } } });
  // the shot's sound: its messages from cin to cin + dur, placed at the cut (with the voices it had going in); none for a
  // cut at 0, so the song plays there exactly as the editor plays it (the shot's voices would take seeds the song's use)
  if (!(sound(c) > 0)) { console.log(`${String(c.i).padStart(3)} ${c.t0.toFixed(2)}–${c.t1.toFixed(2)} ${clip.id} @${cin.toFixed(2)} (the song alone)`); continue; }
  const m = readJson(path.join(ROOT, clip.id + '.json'));
  let lastSlots = null;
  for (const e of m.snd) {
    const ct = (e.wall - m.t0) / 1000;
    if (e.msg.type === 'slots' && ct <= cin) lastSlots = e;
    if (ct >= cin && ct <= cin + c.dur) field.push({ t: c.t0 + ct - cin, msg: inFormat(e.msg) });
  }
  if (lastSlots) field.push({ t: c.t0, msg: lastSlots.msg });
  console.log(`${String(c.i).padStart(3)} ${c.t0.toFixed(2)}–${c.t1.toFixed(2)} ${clip.id} @${cin.toFixed(2)}`);
}
field.sort((a, b) => a.t - b.t);
fs.writeFileSync(path.join(OUT, 'field.json'), JSON.stringify(field));
fs.writeFileSync(path.join(OUT, 'list.txt'), segs.map((s) => `file '${path.resolve(s)}'`).join('\n'));
stamp(`track (${field.length} messages)`);
await run('node', [path.join(MUSIC, 'tools/promo/track/track.mjs'), '--out', path.join(OUT, 'track'), '--field', path.join(OUT, 'field.json')]);
// a NaN stays in the reverb for good and the loudness pass turns the rest into noise: never mux one
const bad = firstNonFinite(fs.readFileSync(path.join(OUT, 'track/raw.wav')));
if (bad >= 0) throw new Error(`the track is not finite from ${bad.toFixed(2)} s (${path.join(OUT, 'track/raw.wav')})`);
// the segments joined, graded, titled and muxed with the track in one pass: no joined or silent intermediates (each
// as big as the master, so the disk needs room for the 4K deliverable alone)
stamp('4k');
for (const f of ['cut.mp4', 'video.mp4']) fs.rmSync(path.join(OUT, f), { force: true });
const o = overlays(edl, T, W, H), k4 = path.join(OUT, 'tidemote-promo-4k.mp4');
await run('nice', ['-n', '12', 'ffmpeg', '-loglevel', 'error', '-y', '-hwaccel', 'cuda', '-f', 'concat', '-safe', '0', '-i', path.join(OUT, 'list.txt'), ...o.inputs,
  '-i', path.join(OUT, 'track/track.wav'), ...o.map, '-map', `${1 + (edl.titles || []).length}:a`, '-t', o.end.toFixed(3),
  '-c:v', 'h264_nvenc', '-preset', 'p7', '-tune', 'hq', '-profile:v', 'high', '-rc', 'constqp', '-qp', '15', '-bf', '2', '-g', '30', '-pix_fmt', 'yuv420p', '-r', String(FPS),
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
  '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-movflags', '+faststart', '-shortest', k4]);
await run('nice', ['-n', '12', 'ffmpeg', '-loglevel', 'error', '-y', '-hwaccel', 'cuda', '-i', k4, '-vf', 'scale=1920:1080:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', path.join(OUT, 'tidemote-promo-1080p.mp4')]);
stamp(`done: ${k4}`);
