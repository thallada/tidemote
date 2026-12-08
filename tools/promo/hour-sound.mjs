// The soundtrack of a long take (hour.mjs): the world's own music, rendered offline on the audio thread's code (Engine and
// Conductor, as src/audio/worklet.js runs them) from the messages the page sent it while it was filmed (seg_NNN.snd.json),
// each at its moment on the film's clock, then put under the video. What a viewer of that world would have heard, in step
// with every frame, at the page's default volume.
//   node tools/promo/hour-sound.mjs DIR [--video DIR/hour.mp4] [--out DIR/hour-sound.mp4] [--secs N]
//   DIR holds film.json (t0, the page's clock at the first frame; the music's seed) and the segments' .snd.json.
//   A take filmed before film.json (only its listen, slots and world messages kept): --seed N (any world's music key)
//   and --era NAME stand in for the reset the page would have sent, --eras '1830:The Predation,...' (film seconds) for its
//   era changes; t0 is taken as its first message.
import fs from 'node:fs'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process';
import { Engine } from '../../src/audio/voices.js';
import { Conductor } from '../../src/audio/conductor.js';
import { BS } from '../../src/audio/ugens.js';
import { voiceOf } from '../../src/audio/mapping.js';
import { DEFAULT_VOLUME } from '../../src/audio/sound.js';
import { cliArgs } from './paths.mjs';

const DIR = process.argv[2];
const v = { video: path.join(DIR, 'hour.mp4'), out: path.join(DIR, 'hour-sound.mp4'), secs: 0, seed: null, era: null, eras: '', voices: 96, ...cliArgs() };
const SR = 48000;
const film = fs.existsSync(path.join(DIR, 'film.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, 'film.json'), 'utf8')) : null;
const segs = fs.readdirSync(DIR).filter((f) => /^seg_\d+\.snd\.json$/.test(f)).sort();
if (!segs.length) throw new Error(`no seg_NNN.snd.json in ${DIR}`);
const probe = (f) => +spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim();
// (the film's length: --secs, the joined video's, or its segments' together)
const segMp4 = fs.readdirSync(DIR).filter((f) => /^seg_\d+\.mp4$/.test(f)).sort();
const secs = +v.secs || (fs.existsSync(v.video) ? probe(v.video) : segMp4.reduce((a, f) => a + probe(path.join(DIR, f)), 0));
if (!secs) throw new Error('the film\'s length: --secs, a --video or seg_NNN.mp4 to measure');

const seed = film?.music ?? (v.seed != null ? +v.seed : 1);
const eng = new Engine(SR, { seed }), cond = new Conductor(eng, { seed });
cond.post = () => {};
eng.maxVoices = +v.voices; // (the worklet's ceiling: a machine with room to spare)
if (!film) cond.message({ type: 'reset', seed, era: v.era }); // (what the page sends a new world, not kept by older takes)
const gain = DEFAULT_VOLUME ** 2; // (the page's volume taper: sound.js level)

// the messages, a segment at a time (each is tens of MB), in order
let segI = 0, queue = [], qi = 0, t0 = film?.t0 ?? null;
const more = () => {
  while (qi >= queue.length && segI < segs.length) {
    queue = JSON.parse(fs.readFileSync(path.join(DIR, segs[segI++]), 'utf8')); qi = 0;
    if (t0 == null && queue.length) t0 = queue[0].wall;
  }
  return qi < queue.length;
};
const msgOf = (e) => {
  const m = { ...e.msg };
  if (m.type === 'listen') m.ev = Float32Array.from(m.ev);
  if (m.type === 'slots') m.slots = m.slots.map((x) => (x.genome ? { ...x, voice: voiceOf(x.genome) } : x));
  return m;
};

const wav = path.join(path.dirname(v.out), path.basename(v.out, path.extname(v.out)) + '.flac');
const enc = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', '-', '-c:a', 'flac', wav], { stdio: ['pipe', 'inherit', 'inherit'] });
const nb = Math.ceil((secs * SR) / BS), CH = 256; // blocks, and blocks a write
const bl = new Float32Array(BS), br = new Float32Array(BS), buf = new Float32Array(CH * BS * 2);
const eras = String(v.eras || '').split(',').filter(Boolean).map((x) => { const i = x.indexOf(':'); return { at: +x.slice(0, i), name: x.slice(i + 1) }; });
let n = 0, peak = 0;
const started = performance.now();
for (let b = 0; b < nb; b++) {
  const ta = (b * BS) / SR;
  while (more() && (queue[qi].wall - t0) / 1000 <= ta) cond.message(msgOf(queue[qi++]));
  while (eras.length && eras[0].at <= ta) cond.message({ type: 'era', name: eras.shift().name });
  cond.render(bl, br);
  for (let i = 0; i < BS; i++) { const l = bl[i] * gain, r = br[i] * gain; buf[n++] = l; buf[n++] = r; peak = Math.max(peak, Math.abs(l), Math.abs(r)); }
  if (n === buf.length || b === nb - 1) {
    if (!enc.stdin.write(Buffer.from(buf.buffer, 0, n * 4).slice())) await new Promise((r) => enc.stdin.once('drain', r));
    n = 0;
  }
  if (b % Math.round((60 * SR) / BS) === 0 && b) console.log(`[sound] ${(ta / 60).toFixed(0)} of ${(secs / 60).toFixed(0)} min, ${(ta / ((performance.now() - started) / 1000)).toFixed(1)}x real time`);
}
enc.stdin.end();
await new Promise((r) => enc.on('close', r));
console.log(`[sound] ${wav}: ${(secs / 60).toFixed(1)} min, peak ${(20 * Math.log10(peak + 1e-9)).toFixed(1)} dBFS, in ${((performance.now() - started) / 1000).toFixed(0)} s`);
if (fs.existsSync(v.video)) {
  const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', v.video, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', '-shortest', v.out], { stdio: 'inherit' });
  console.log(r.status === 0 ? `[sound] ${v.out}` : `[sound] mux failed (${r.status})`);
}
