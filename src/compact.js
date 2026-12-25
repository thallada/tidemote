// Kept apart from the engine, which knows where its buffers hold what (STATE_AT), so the worker that writes a save
// (save-worker.js) carries this and not the engine with all its shaders.

/**
 * Engine.readState() made smaller to keep as a file (worlds.js encodeWorld), in its own buffers (a copy of a 4M world's
 * is 240 MB): { gpu, layout }. at: { words, claims }, a particle's words and where the ledger's claims begin
 * (engine.js STATE_AT).
 * - An intent's action words (x, y) are read only by the next step's resolveCount, through a claim
 *   pending in the ledger, so only claimers keep theirs; bonds (z, w) stay.
 * - Silt takes new ids, in the order it lies, after every id given so far (ledger[0] counts them):
 *   an id seeds only a grain's random draws and how it is drawn up close (its outline and turn), and
 *   ids in order cost almost nothing where 3 million in no order cost 9 MB.
 * - Of the heat buffer, the ice order is built from the seed (writeState builds it again): temperatures
 *   and relief are kept.
 * - The particles go by columns: positions as their grid cell (the change from the particle before;
 *   particles lie sorted by cell) and the place within it to 2^-10 of a unit (0.06 µm; a cell is
 *   about 10 µm across); velocity, energy and age cut to 10 mantissa bits (a thousandth of
 *   themselves); intents exact.
 */
export function compact({ cpu, gpu }, { words: W, claims: at }) {
  const intent = new Uint32Array(gpu.intent), n = intent.length / 4;
  const pu = new Uint32Array(gpu.parts);
  const ledger = new Uint32Array(gpu.ledger);
  // the counter is a u32 (newId in the WGSL): it wraps, and skips 0xffffffff (NONE)
  let next = ledger[0];
  for (let i = 0; i < n; i++) if (pu[i * W + 4] === 0) {
    if (next === 0xffffffff) next = 0;
    pu[i * W + 7] = next;
    next = (next + 1) >>> 0;
  }
  ledger[0] = next;
  // (the heat field's freeze order, built again from the seed on loading: four blocks, then ICE_N)
  const thermal = gpu.thermal && new Uint32Array(gpu.thermal), per = thermal ? (thermal.length - 4) / 4 : 0;
  if (thermal) thermal.fill(0, 2 * per, 3 * per);
  const claims = new Uint32Array(gpu.ledger, at * 4, Math.min(n, gpu.ledger.byteLength / 4 - at));
  const claimer = new Uint8Array(n);
  for (const c of claims) if (c && !(c & 0x80000000) && c <= n) claimer[c - 1] = 1;
  for (let i = 0; i < n; i++) if (!claimer[i]) { intent[i * 4] = 0; intent[i * 4 + 1] = 0; }
  const layout = {
    parts: { words: W, keep: [32, 32, 10, 10, 32, 10, 10, 32, 32, 32], planes: [1, 1, 1, 1, 1, 1, 1, 1, 0, 1], cell: { grid: [...cpu.grid], bits: 10 } },
    intent: { words: 4 },
  };
  return { gpu, layout };
}
