// Main-thread side of the soundtrack: the AudioContext, the volume, and the messages to the
// audio thread (species voices from the census, the GPU listening scans). The audio thread
// reports back the motif notes it is about to play; onSang hears them as page-clock events, with
// the cell that sings each (where it was and where it was going), for the song panel and marks.

import { voiceOf } from './mapping.js';
import { digest, recordCells, LISTEN } from './listen.js';
import { fullMix, mixMessage } from './mix.js';
/* global __TIDEMOTE_WORKLET__ */

const KEY = 'tidemote.sound';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Blob URLs are refused for worklets on file:// pages in Chromium; a data: URL works there.
async function loadWorklet(ctx) {
  const url = URL.createObjectURL(new Blob([__TIDEMOTE_WORKLET__], { type: 'text/javascript' }));
  try { await ctx.audioWorklet.addModule(url); }
  catch { await ctx.audioWorklet.addModule(`data:text/javascript;charset=utf-8,${encodeURIComponent(__TIDEMOTE_WORKLET__)}`); }
  finally { URL.revokeObjectURL(url); }
}

/**
 * A species' song as a short clip (a species card's): its motif sung a few times over the world's
 * sea, in the world's key (seed, era), rendered offline by the soundtrack's own audio thread code.
 * Returns a WAV Blob (16-bit stereo), or null where Web Audio cannot render offline.
 */
export async function songClip(genome, { seed = 1, era = null, seconds = 9, sr = 44100 } = {}) {
  const OAC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  if (!OAC || !globalThis.AudioWorkletNode) return null;
  const ctx = new OAC(2, Math.round(seconds * sr), sr);
  await loadWorklet(ctx);
  const voice = voiceOf(genome);
  const len = voice.motif.cycle * 0.18;
  const script = [[0, { type: 'reset', seed, era }], [0, { type: 'world', world: { light: 0.9, tide: 0.5, warm: 0 } }]];
  for (let t = 0.4; t + len < seconds - 1.2; t += Math.max(2.2, len + 0.9)) script.push([t, { type: 'audition', slot: 'card', voice, species: -1 }]);
  const node = new AudioWorkletNode(ctx, 'tidemote-sound', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { seed: seed | 0, script } });
  // the clip fades in and out
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, 0); gain.gain.linearRampToValueAtTime(1, 0.25);
  gain.gain.setValueAtTime(1, seconds - 1.5); gain.gain.linearRampToValueAtTime(0, seconds);
  node.connect(gain).connect(ctx.destination);
  const buf = await ctx.startRendering();
  // brought up to a few decibels under full scale: a clip is heard on its own, not under the world
  let peak = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i])); }
  const k = peak > 0 ? Math.min(8, 0.7 / peak) : 1;
  if (k !== 1) for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= k; }
  return wavBlob(buf);
}

/** An AudioBuffer as a 16-bit PCM WAV Blob. */
function wavBlob(buf) {
  const ch = Math.min(2, buf.numberOfChannels), n = buf.length, sr = buf.sampleRate;
  const out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const str = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
  out.setUint16(22, ch, true); out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true);
  str(36, 'data'); out.setUint32(40, n * ch * 2, true);
  const data = [...Array(ch)].map((_, c) => buf.getChannelData(c));
  for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < ch; c++, o += 2) out.setInt16(o, Math.max(-1, Math.min(1, data[c][i])) * 32767, true);
  return new Blob([out.buffer], { type: 'audio/wav' });
}

/** The volume (0..1, a slider position) until the viewer sets one; a saved setting keeps its own. */
export const DEFAULT_VOLUME = 0.8;

export function createSound({ onChange = () => {}, onError = () => {}, onSang = null } = {}) {
  const pref = load();
  const st = { on: false, volume: clamp(pref.volume ?? DEFAULT_VOLUME, 0, 1), mix: fullMix(pref.mix), starting: null, ctx: null, node: null, gain: null, sent: new Map(), speed: 1, lastScan: 0, seq: 0, scans: new Map() };
  const persist = () => save({ volume: st.volume, on: st.on, mix: st.mix });
  const notify = () => onChange({ on: st.on, volume: st.volume });

  async function boot() {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) throw new Error('Web Audio is not available in this browser');
    // Created before any click, the context starts suspended where autoplay is blocked; unlock()
    // resumes it from the first gesture.
    const ctx = new AC({ latencyHint: 'playback' });
    st.ctx = ctx;
    await loadWorklet(ctx);
    const node = new AudioWorkletNode(ctx, 'tidemote-sound', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { seed: (Math.random() * 2 ** 31) | 0 } });
    node.port.onmessage = (e) => {
      if (!e.data) return;
      if (e.data.type === 'sang') sang(e.data.notes);
      else if (e.data.type === 'load') { st.load = e.data.load; st.loadInfo = e.data; }
      else if (e.data.type === 'error') { console.error('soundtrack:', e.data.message); onError(e.data.message); }
    };
    const gain = ctx.createGain(); gain.gain.value = 0;
    node.connect(gain).connect(ctx.destination);
    Object.assign(st, { node, gain });
    node.port.postMessage(mixMessage(st.mix));
    // (a world set before the soundtrack was up: its music's seed and era, which reset() could not send)
    if (st.seed != null) node.port.postMessage({ type: 'reset', seed: st.seed, era: st.era ?? null });
  }
  // what is heard, as a stream (a film's soundtrack): the gain's output, so it follows the volume and is silent when off
  function stream() {
    if (!st.ctx || !st.gain) return null;
    if (!st.tap) { st.tap = st.ctx.createMediaStreamDestination(); st.gain.connect(st.tap); }
    return st.tap.stream;
  }
  // a resume or suspend the browser refused (iOS's "Failed to start the audio device" while another app or a call holds
  // the audio): the world runs on silent, and the next tap or return to the page asks again
  const quiet = (e) => console.warn('[tidemote] audio:', e?.message || e);
  const level = (v) => (v <= 0 ? 0 : Math.pow(v, 2)); // slider position -> gain (perceptual taper)
  const ramp = (to, sec) => { const g = st.gain.gain, t = st.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + sec); };

  async function setOn(on) {
    if (on === st.on) return;
    st.on = on; persist(); notify();
    try {
      if (on) {
        st.starting = st.starting || boot();
        await st.starting;
        if (!st.on) return;
        if (st.away) return; // heard when the page is shown again (away)
        await st.ctx.resume(); // pending until the browser allows audio
        if (st.on) ramp(level(st.volume), 1.2);
      } else if (st.gain) {
        ramp(0, 0.4);
        setTimeout(() => { if (!st.on && st.ctx) st.ctx.suspend().catch(quiet); }, 450);
      }
    } catch (err) {
      // (a boot that failed is tried afresh the next time)
      if (!st.node) { st.starting = null; st.ctx?.close?.().catch(() => {}); st.ctx = null; }
      st.on = false; notify(); onError(String(err.message || err));
    }
  }
  function setVolume(v) {
    st.volume = clamp(v, 0, 1); persist(); notify();
    if (st.gain && st.on) { const g = st.gain.gain; g.cancelScheduledValues(st.ctx.currentTime); g.setTargetAtTime(level(st.volume), st.ctx.currentTime, 0.05); }
  }
  const post = (m) => { if (st.node) st.node.port.postMessage(m); };
  // the page hidden (another tab, the phone locked): fade out and let the audio thread rest; shown
  // again, fade back in
  function away(on) {
    if (on && st.mix.background) return; // (set to keep playing while the page is hidden)
    st.away = on;
    if (!st.ctx || !st.gain || !st.on) return;
    if (on) { ramp(0, 0.5); setTimeout(() => { if (st.away) st.ctx?.suspend().catch(quiet); }, 550); }
    else st.ctx.resume().then(() => { if (st.on && !st.away) ramp(level(st.volume), 1.0); }, quiet);
  }
  // the viewer's mix (src/audio/mix.js; Settings → Audio): settings' choices, by index ({ water: 0, ... })
  function setMix(m) { st.mix = fullMix({ ...st.mix, ...m }); persist(); post(mixMessage(st.mix)); }

  // Called on every census. species: [slot, genome] of each living species (its voice is sent
  // only when a slot's species changed); world: { light, tide }.
  function census({ species, pop, world }) {
    if (!st.node || !st.on) return;
    const all = [], live = new Set();
    for (const [s, g] of species) {
      const voice = st.sent.get(s) !== g.serial ? voiceOf(g) : null;
      st.sent.set(s, g.serial);
      live.add(s);
      all.push({ slot: s, serial: g.serial, voice, pop: pop[s] });
    }
    // (the audio thread forgets a slot gone from the census, so its voice is sent again should it return)
    for (const s of st.sent.keys()) if (!live.has(s)) st.sent.delete(s);
    post({ type: 'slots', all: true, slots: all });
    post({ type: 'world', world });
  }

  // notes the audio thread is about to play: [slot, seconds from now, note, line, scan, record, seconds it sounds, seconds a step]
  // → { at (performance.now() ms), dur (ms), step (ms), whole (from a whole song: a species picked or played), slot, k, line, cell: { x, y, vx, vy, t (sim time), id } | null }
  function sang(notes) {
    if (!onSang) return;
    const lat = st.ctx ? (st.ctx.outputLatency || 0) + (st.ctx.baseLatency || 0) : 0, now = performance.now();
    onSang(notes.map(([slot, dt, k, line, scan, rec, dur, step]) => {
      const S = st.scans.get(scan);
      const c = S && rec >= 0 ? S.cells.subarray(rec * 5, rec * 5 + 5) : null;
      return { at: now + (dt + lat) * 1000, dur: (dur || 0) * 1000, step: (step || 0) * 1000, whole: scan === -1, slot, k, line, cell: c && c.length === 5 ? { x: c[0], y: c[1], vx: c[2], vy: c[3], id: c[4], t: S.sim } : null };
    }));
  }

  // Called on every listening scan (engine.onListen). Returns keep probabilities for the next scan.
  function listen(data, { selSlot = -1, lit = null, env = null } = {}) {
    if (!st.node || !st.on) return null;
    const seq = ++st.seq;
    if (onSang) {
      st.scans.set(seq, { cells: recordCells(data.records, data.view), sim: data.simTime });
      st.scans.delete(seq - 16);
    }
    const now = performance.now(), dt = (now - st.lastScan) / 1000;
    st.lastScan = now;
    // the simulation's real speed (sim seconds per second), measured, not the setting
    if (dt > 0.01 && dt < 1) st.speed += (Math.min(500, data.window / dt) - st.speed) * 0.3;
    const { msg, keep } = digest(data, { speed: st.speed, selSlot, lit, seq, env });
    // This scan sampled the picked species' cells in full and the rest at the keep it was given
    // (the last one returned); the audio thread weights them back to their real share.
    msg.sampled = { sel: st.lastSel ?? -1, keep: st.lastKeep ?? 0.05 };
    st.lastSel = selSlot; st.lastKeep = keep ? keep[LISTEN.index.alive] : st.lastKeep;
    st.node.port.postMessage(msg, [msg.ev.buffer]);
    return keep;
  }
  return {
    stream,
    get on() { return st.on; }, get volume() { return st.volume; },
    // the audio thread's load: the share of real time it spends rendering (null when off)
    get load() { return st.on ? st.load ?? null : null; },
    // the last load report: { load, shed (notes cut so far), voices, cap }
    get loadInfo() { return st.on ? st.loadInfo ?? null : null; },
    // on, and the browser lets it play
    get playing() { return st.on && !!st.ctx && st.ctx.state === 'running'; },
    // resume from inside a click or key press, where autoplay is blocked
    unlock: () => { if (st.on && st.ctx && !st.away) st.ctx.resume().catch(quiet); },
    away,
    toggle: () => setOn(!st.on), setOn, setVolume, setMix,
    get mix() { return { ...st.mix }; },
    census, listen, era: (name) => { st.era = name; post({ type: 'era', name }); },
    // the hand's acts and state (audio/handsound.js); whether it was sent (not while off or still starting)
    hand: (m) => { if (!st.on || !st.node) return false; post({ type: 'hand', ...m }); return true; },
    // play a species' motif alone (its genome; tag names its notes in onSang). Turns sound on.
    // species: its slot while it lives (its cells keep quiet while the song plays)
    async audition(genome, tag, species = -1) {
      if (!st.on) await setOn(true);
      if (st.starting) await st.starting;
      if (st.on) post({ type: 'audition', slot: tag, voice: voiceOf(genome), species });
    },
    // a world begins or is loaded: its music's seed (its key, ensembles and overture) and, for a
    // loaded world, the era it is in
    reset: (seed, era = null) => { st.sent.clear(); st.seed = seed; st.era = era; post({ type: 'reset', seed, era }); },
    // a new world begins: its overture plays as soon as the soundtrack is heard
    async overture() { if (st.starting) await st.starting.catch(() => {}); if (st.on) post({ type: 'open', seed: st.seed }); },
    // the warm-up (a new world's first minutes at Max) begins or ends: the overture lands once it is over
    warm: (on) => post({ type: 'warm', on }),
    wantsOn: pref.on ?? true,
  };
}
