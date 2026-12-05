// Promo soundtrack renderer: renders song.mjs ("Abyssal Bloom") on tidemote's own synth engine,
// with optional recorded cell field mix underneath in the same key and on the same grid.
// Writes raw.wav, loudness-normalized track.wav (-14 LUFS) & track.mp3, times.json, and events.json.
//   node tools/promo/track/track.mjs --out DIR [--field field.json] [--seed N]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { d2m } from '../../../src/audio/conductor.js';
import { LISTEN } from '../../../src/audio/listen.js';
import { BS } from '../../../src/audio/ugens.js';
import { voiceOf } from '../../../src/audio/mapping.js';
import { cliArgs } from '../paths.mjs';
import { makeSong } from './song.mjs';
import { listenTo } from './listenfmt.mjs';
import { SR, SongEngine, SongConductor, writeFloatWav, masterToLufs } from './render-lib.mjs';

const v = { out: 'track', seed: null, field: null, ...cliArgs() };
const SONG = makeSong(d2m), OUT = v.out, SEED = v.seed != null ? +v.seed : (SONG.seed ?? 7);
fs.mkdirSync(OUT, { recursive: true });

const eng = new SongEngine(SR, { seed: SEED });
const cond = new SongConductor(eng, SONG, { seed: SEED });
cond.ws = SEED;
cond.events = []; // [t, layer, def, amp]

const field = v.field ? JSON.parse(fs.readFileSync(v.field, 'utf8')) : [];
const voiceCache = new Map();
const total = SONG.lead + SONG.length() + SONG.tail;
const nb = Math.ceil((total * SR) / BS);
const L = new Float32Array(nb * BS), R = new Float32Array(nb * BS), bl = new Float32Array(BS), br = new Float32Array(BS);

let k = 0, foreign = 0;
const t0 = performance.now();
for (let b = 0; b < nb; b++) {
  const ta = (b * BS) / SR;
  while (k < field.length && field[k].t <= ta) {
    let m = { ...field[k++].msg };
    if (m.type === 'listen') {
      const mapped = listenTo(m, LISTEN);
      if (mapped !== m) foreign++;
      m = { ...mapped, ev: Float32Array.from(mapped.ev) };
    }
    if (m.type === 'slots') {
      m.slots = m.slots.map((x) => {
        const vo = x.genome ? voiceOf(x.genome) : x.voice || voiceCache.get(x.serial) || null;
        if (vo) voiceCache.set(x.serial, vo);
        return { ...x, voice: vo };
      }).filter((x) => x.voice);
    }
    if (m.type === 'world') continue;
    cond.message(m);
  }
  cond.render(bl, br);
  L.set(bl, b * BS); R.set(br, b * BS);
}
console.log(`[${SONG.name}] ${total.toFixed(1)} s in ${((performance.now() - t0) / 1000).toFixed(1)} s, ${cond.barTimes.length} bars${foreign ? `, ${foreign} listen messages read from another format` : ''}`);
// a NaN or infinity anywhere stays in the reverb for good and the loudness pass turns the rest to noise: stop here
for (let i = 0; i < L.length; i++) if (!Number.isFinite(L[i]) || !Number.isFinite(R[i])) throw new Error(`the track is not finite from ${(i / SR).toFixed(2)} s`);

const rawWav = path.join(OUT, 'raw.wav'), trackWav = path.join(OUT, 'track.wav'), trackMp3 = path.join(OUT, 'track.mp3');
writeFloatWav(rawWav, L, R);
fs.writeFileSync(path.join(OUT, 'events.json'), JSON.stringify(cond.events));
fs.writeFileSync(path.join(OUT, 'times.json'), JSON.stringify({ bars: cond.barTimes, steps: cond.stepTimes, sections: SONG.sections, total }));
masterToLufs(rawWav, trackWav, -14, ['-ar', '48000', '-c:a', 'pcm_s16le']);
spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', trackWav, '-b:a', '256k', trackMp3]);
console.log('wrote', OUT);
