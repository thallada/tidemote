// The listening scan's messages as one page recorded them, read into another audio engine's format. Shots were filmed
// on pages whose scans report different event types (main's 9 at 9 floats an event; the odyssey soundtrack's 16 at 11,
// lib3/odyssey), and the track plays them all on one engine: a message read in the wrong format comes out misaligned and
// can put a NaN into the mix that never leaves the reverb. Each format is known by how many types its counts hold; events
// map by type name (woke and charged as one), the engine's types missing from a shot stay at 0, a shot's types the engine
// lacks are dropped, and records are cut or padded (with 0) to the engine's stride.
const FORMATS = {
  9: { stride: 9, types: ['birth', 'mutation', 'spark', 'starved', 'old', 'killed', 'eaten', 'woke', 'alive'] },
  16: { stride: 11, types: ['birth', 'mutation', 'spark', 'starved', 'old', 'killed', 'eaten', 'woke', 'jelly', 'grazed', 'scalded', 'froze', 'dried', 'calcified', 'cyst', 'alive'] },
};
const SAME = { woke: 'charged', charged: 'woke' }; // one type renamed between versions

// m: a 'listen' message; LISTEN: the engine's (src/audio/listen.js). Returns m itself when it is already in that format.
export function listenTo(m, LISTEN) {
  const nT = LISTEN.types.length, n = (m.inView || []).length;
  if (n === nT) return m;
  const F = FORMATS[n];
  if (!F) throw new Error(`a listen message with ${n} event types (the engine has ${nT}): add its format to listenfmt.mjs`);
  const map = F.types.map((name) => LISTEN.index[name] ?? LISTEN.index[SAME[name]]), S = LISTEN.stride, ev = [];
  for (let i = 0; i + F.stride <= m.ev.length; i += F.stride) {
    const t = map[m.ev[i]];
    if (t == null) continue;
    ev.push(t);
    for (let j = 1; j < S; j++) ev.push(j < F.stride ? m.ev[i + j] : 0);
  }
  const counts = (a) => { const o = new Array(nT).fill(0); (a || []).forEach((x, i) => { if (map[i] != null) o[map[i]] += x; }); return o; };
  return { ...m, ev, inView: counts(m.inView), outView: counts(m.outView), recorded: counts(m.recorded) };
}

// the first sample of a float or 16-bit WAV that is not finite, in seconds, or -1
export function firstNonFinite(buf, sr = 48000) {
  let off = 12, fmt = 1, ch = 2, data = null;
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4), len = buf.readUInt32LE(off + 4);
    if (id === 'fmt ') { fmt = buf.readUInt16LE(off + 8); ch = buf.readUInt16LE(off + 10); sr = buf.readUInt32LE(off + 12); }
    if (id === 'data') { data = [off + 8, Math.min(len, buf.length - off - 8)]; break; }
    off += 8 + len + (len & 1);
  }
  if (!data || fmt !== 3) return -1; // integer samples are always finite
  const f = new Float32Array(buf.buffer.slice(buf.byteOffset + data[0], buf.byteOffset + data[0] + (data[1] & ~3)));
  for (let i = 0; i < f.length; i++) if (!Number.isFinite(f[i])) return Math.floor(i / ch) / sr;
  return -1;
}
