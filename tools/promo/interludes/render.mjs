// Renderer for Tidemote's ambient & choreographed Interlude Songs (for long-form ambient videos).
// Usage:
//   node tools/promo/interludes/render.mjs [--only epoch_gyre,tectonic_pulse] [--out /mnt/d/tidemote-promo/interludes] [--fmt flac]
//   node tools/promo/interludes/render.mjs --timesheets [--out ...]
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
import { makeSong as epochGyre } from './epoch_gyre.mjs';
import { makeSong as tectonicPulse } from './tectonic_pulse.mjs';
import { makeSong as amberSuspension } from './amber_suspension.mjs';
import { makeSong as abyssalBallet } from './abyssal_ballet.mjs';

export const INTERLUDES = {
  first_light: firstLight,
  symbiosis,
  glacial_drift: glacialDrift,
  lithic_tide: lithicTide,
  monsoon_veil: monsoonVeil,
  stillness_after: stillnessAfter,
  genesis_spark: genesisSpark,
  emerald_canopy: emeraldCanopy,
  epoch_gyre: epochGyre,
  tectonic_pulse: tectonicPulse,
  amber_suspension: amberSuspension,
  abyssal_ballet: abyssalBallet,
};

export function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
}

export function computeBarTimes(song) {
  let t = song.lead ?? 0.4;
  const barTimes = [];
  for (let n = 0; n < song.bars * 16; n++) {
    if (n % 16 === 0) barTimes.push(t);
    t += 15 / song.bpm(n / 16);
  }
  barTimes.push(t); // end of last bar
  return barTimes;
}

export function buildTimesheet(song, barTimes = computeBarTimes(song)) {
  const total = +(song.lead + song.length() + song.tail).toFixed(2);
  const sections = song.sections.map((s) => {
    const t0 = barTimes[s.bar] ?? 0;
    const t1 = barTimes[s.bar + s.bars] ?? barTimes[barTimes.length - 1];
    return {
      name: s.name, bar: s.bar, endBar: s.bar + s.bars, bars: s.bars,
      tStart: +t0.toFixed(2), tEnd: +t1.toFixed(2), dur: +(t1 - t0).toFixed(2),
      tcStart: fmtTime(t0), tcEnd: fmtTime(t1),
      bpm: s.b0 === s.b1 ? `${s.b0}` : `${s.b0}→${s.b1}`,
    };
  });
  const cues = (song.choreography || []).map((c) => {
    const t0 = barTimes[c.bar] ?? 0;
    const t1 = c.endBar != null ? (barTimes[c.endBar] ?? total) : total;
    return {
      ...c,
      tStart: +t0.toFixed(2), tEnd: +t1.toFixed(2), dur: +(t1 - t0).toFixed(2),
      tcStart: fmtTime(t0), tcEnd: fmtTime(t1),
    };
  });
  return {
    name: song.name, title: song.title, variant: song.variant ?? 'ambient_1x',
    cue: song.cue, fadeIn: 5, fadeOut: 8, total, tcTotal: fmtTime(total),
    sections, cues,
  };
}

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
  const barTimes = [...cond.barTimes, song.lead + song.length()];
  const secTimes = song.sections.map((s) => ({ name: s.name, t: +(cond.barTimes[s.bar] ?? 0).toFixed(1), bpm: s.b0 === s.b1 ? `${s.b0}` : `${s.b0}→${s.b1}` }));
  const entry = { name, title: song.title, variant: song.variant ?? 'ambient_1x', cue: song.cue, total: +total.toFixed(1), secTimes, mp3 };
  if (song.choreography) entry.timesheet = buildTimesheet(song, barTimes);
  console.log(`[interlude:${name}] ${total.toFixed(1)}s in ${((performance.now() - t0) / 1000).toFixed(1)}s  rawI=${I.toFixed(1)} LUFS  -> ${mp3}`);
  return entry;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = { only: null, out: path.join(ROOT, 'interludes'), timesheets: false, fmt: 'mp3', ...cliArgs() };
  const list = args.only ? String(args.only).split(',') : Object.keys(INTERLUDES);
  if (args.timesheets) {
    const sheets = list.map((n) => buildTimesheet(INTERLUDES[n](d2m)));
    console.log(JSON.stringify(sheets, null, 2));
  } else {
    const mf = path.join(args.out, 'manifest.json');
    const prev = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : [];
    const byName = new Map(prev.map((x) => [x.name, x]));
    for (const n of list) byName.set(n, renderInterlude(n, args.out, -16, args.fmt));
    const ordered = Object.keys(INTERLUDES).map((k) => byName.get(k)).filter(Boolean);
    fs.writeFileSync(mf, JSON.stringify(ordered, null, 2));
    const sheets = ordered.filter((x) => x.timesheet).map((x) => x.timesheet);
    if (sheets.length) fs.writeFileSync(path.join(args.out, 'timesheets.json'), JSON.stringify(sheets, null, 2));
  }
}
