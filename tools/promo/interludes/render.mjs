// Renderer for Tidemote's 8 ambient 1x-speed Interlude Songs (for long-form ambient videos).
// Usage:
//   node tools/promo/interludes/render.mjs [--only first_light] [--out /mnt/d/tidemote-promo/interludes] [--fmt flac]
import fs from 'node:fs';
import path from 'node:path';
import { d2m } from '../../../src/audio/conductor.js';
import { BS } from '../../../src/audio/ugens.js';
import { ROOT, cliArgs } from '../paths.mjs';
import { SR, SongEngine, SongConductor, writeFloatWav, masterToLufs } from '../track/render-lib.mjs';
import { makeSong as firstLight } from './first_light.mjs';
import { makeSong as symbiosis } from './symbiosis.mjs';
import { makeSong as glacialDrift } from './glacial_drift.mjs';
import { makeSong as lithicTide } from './lithic_tide.mjs';
import { makeSong as monsoonVeil } from './monsoon_veil.mjs';
import { makeSong as stillnessAfter } from './stillness_after.mjs';
import { makeSong as genesisSpark } from './genesis_spark.mjs';
import { makeSong as emeraldCanopy } from './emerald_canopy.mjs';

export const INTERLUDES = {
  first_light: firstLight,
  symbiosis,
  glacial_drift: glacialDrift,
  lithic_tide: lithicTide,
  monsoon_veil: monsoonVeil,
  stillness_after: stillnessAfter,
  genesis_spark: genesisSpark,
  emerald_canopy: emeraldCanopy,
};

export function renderInterlude(name, outDir, targetLufs = -16, fmt = 'mp3') {
  const song = INTERLUDES[name](d2m);
  const seed = song.seed ?? 101;
  const eng = new SongEngine(SR, { seed });
  const cond = new SongConductor(eng, song, { seed, seaGain: 0.09, droneGain: 0.048, seaXfade: 6, droneXfade: 3.5 });
  const total = song.lead + song.length() + song.tail;
  const nb = Math.ceil((total * SR) / BS), nTot = nb * BS;
  const L = new Float32Array(nTot), R = new Float32Array(nTot), bl = new Float32Array(BS), br = new Float32Array(BS);
  const t0 = performance.now();
  for (let b = 0; b < nb; b++) { cond.render(bl, br); L.set(bl, b * BS); R.set(br, b * BS); }
  // Smooth 5s fade-in and 8s fade-out for seamless crossfading with game audio
  const fadeInS = Math.round(5 * SR), fadeOutS = Math.round(8 * SR);
  for (let i = 0; i < fadeInS && i < nTot; i++) { const g = (i / fadeInS) ** 2; L[i] *= g; R[i] *= g; }
  for (let i = 0; i < fadeOutS && i < nTot; i++) { const k = nTot - 1 - i, g = (i / fadeOutS) ** 2; L[k] *= g; R[k] *= g; }

  fs.mkdirSync(outDir, { recursive: true });
  // (flac: lossless, for a master; mp3 by default)
  const raw = path.join(outDir, `${name}.raw.wav`), mp3 = path.join(outDir, `${name}.${fmt}`);
  writeFloatWav(raw, L, R);
  const I = masterToLufs(raw, mp3, targetLufs, fmt === 'flac' ? ['-c:a', 'flac'] : ['-b:a', '256k']);
  fs.unlinkSync(raw);
  const secTimes = song.sections.map((s) => ({ name: s.name, t: +(cond.barTimes[s.bar] ?? 0).toFixed(1), bpm: s.b0 === s.b1 ? `${s.b0}` : `${s.b0}→${s.b1}` }));
  console.log(`[interlude:${name}] ${total.toFixed(1)}s in ${((performance.now() - t0) / 1000).toFixed(1)}s  rawI=${I.toFixed(1)} LUFS  -> ${mp3}`);
  return { name, title: song.title, cue: song.cue, total: +total.toFixed(1), secTimes, mp3 };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = { only: null, out: path.join(ROOT, 'interludes'), fmt: 'mp3', ...cliArgs() };
  const list = args.only ? String(args.only).split(',') : Object.keys(INTERLUDES);
  const mf = path.join(args.out, 'manifest.json');
  const prev = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : [];
  const byName = new Map(prev.map((x) => [x.name, x]));
  for (const n of list) byName.set(n, renderInterlude(n, args.out, -16, args.fmt));
  const ordered = Object.keys(INTERLUDES).map((k) => byName.get(k)).filter(Boolean);
  fs.writeFileSync(mf, JSON.stringify(ordered, null, 2));
}
