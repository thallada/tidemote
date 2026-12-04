// Step 1: Grow a splendid, richly diverse 1M-particle mature world and save its full GPU state
// (+ full-world poster JPEG) so our Odyssey director script can reload it in 2 seconds across takes.
// Run via Windows node (GPU):
//   WSL_INTEROP=/run/WSL/1394065_interop /mnt/c/Users/tyler/AppData/Local/tidemote-node/node-v22.20.0-win-x64/node.exe tools/promo/odyssey-cache.mjs
import fs from 'node:fs';
import { openOffline, winPath, cliArgs } from './olab.mjs';

const toWin = (p) => process.platform === 'win32'
  ? (String(p).startsWith('/mnt/') ? winPath(p) : String(p).startsWith('/') ? '\\\\wsl.localhost\\Ubuntu' + String(p).replace(/\//g, '\\') : p)
  : p;

const args = cliArgs();
const outDir = args.out || '/mnt/d/tidemote-promo/_odyssey_cache';
const mature = +(args.mature ?? 1100);
const html = args.html || 'dist/tidemote.html';

fs.mkdirSync(toWin(outDir), { recursive: true });
console.error('[cache] Opening offline WebGPU page, maturing to', mature, 's...');

// Use 1280x720 scale=1 during maturation (much faster!) - world state itself is resolution-independent!
const P = await openOffline({
  html: toWin(html),
  out: outDir,
  mature,
  n: 1048576,
  scale: 1,
  vw: 1280,
  vh: 720,
});

const { page, T, setSpeed, wait } = P;
await setSpeed(1);
await wait(2);

// Inspect world richness: species count, jellies, hunters, reefs, grid size
const info = await T(() => {
  const T = globalThis.__tidemote;
  const reg = [...T.life().reg.values()].filter((x) => x.alive && x.pop >= 15);
  const jellies = reg.filter((x) => x.genome?.photo > 0.55 && (x.genome?.jelly || 0) >= 0.5);
  const hunters = reg.filter((x) => x.genome?.dFlesh > 0.5 && x.genome?.photo < 0.2);
  const swimmers = reg.filter((x) => (x.genome?.swim || 0) > 0.7 && (x.genome?.adhesion || 0) > 0.2);
  return {
    grid: [...T.eng.grid],
    count: T.eng.count,
    simTime: T.eng.simTime,
    climate: T.climate().name,
    temp: T.eng.temp,
    ambient: T.eng.ambient,
    species: reg.length,
    jellies: jellies.length,
    hunters: hunters.length,
    swimmers: swimmers.length,
    topSpecies: reg.sort((a, b) => b.pop - a.pop).slice(0, 12).map((x) => ({
      slot: x.slot, serial: x.serial, name: x.name, pop: x.pop,
      photo: +(x.genome?.photo || 0).toFixed(2),
      dFlesh: +(x.genome?.dFlesh || 0).toFixed(2),
      swim: +(x.genome?.swim || 0).toFixed(2),
      adh: +(x.genome?.adhesion || 0).toFixed(2),
      jelly: +(x.genome?.jelly || 0).toFixed(2),
      hue: +(x.genome?.hue || 0).toFixed(2),
    })),
  };
});
console.log('[cache] World info:', JSON.stringify(info, null, 2));

// Capture a full-world screenshot so we can visually inspect its colors, reefs, and life density!
await T(() => {
  const T = globalThis.__tidemote;
  T.cam.x = T.eng.grid[0] / 2;
  T.cam.y = T.eng.grid[1] / 2;
  T.cam.zoom = T.cam.zoomTarget = 1;
});
await wait(0.8);
await page.screenshot({ path: winPath(outDir + '/world_overview.jpg'), type: 'jpeg', quality: 92 });

// Also find top diverse spots for our "Sea of Life" destination
const topSpots = await P.bestSpots(6, 120, ['diverse', 'bodies', 'total']);
console.log('[cache] Top Sea-of-Life spots:', topSpots.map((s) => `[${s[0].toFixed(1)}, ${s[1].toFixed(1)} r=${s.r.toFixed(2)}]`));

// Save the complete GPU state (parts, genomes, intent, ledger, thermal) + cpu metadata
console.log('[cache] Reading GPU state...');
const meta = await T(async () => {
  const st = await globalThis.__tidemote.eng.readState();
  globalThis.__savedState = st;
  const sizes = {};
  for (const [k, buf] of Object.entries(st.gpu)) sizes[k] = buf.byteLength;
  return { cpu: st.cpu, sizes };
});

fs.writeFileSync(winPath(outDir + '/state_meta.json'), JSON.stringify({ ...meta, info, topSpots: topSpots.map((s) => [s[0], s[1], s.r]) }, null, 2));

// Stream each GPU buffer out via base64 chunks (fast over localhost CDP)
for (const k of Object.keys(meta.sizes)) {
  const total = meta.sizes[k];
  const CHUNK = 8 * 1024 * 1024;
  const fd = fs.openSync(winPath(`${outDir}/gpu_${k}.bin`), 'w');
  for (let off = 0; off < total; off += CHUNK) {
    const len = Math.min(CHUNK, total - off);
    const b64 = await T(([k, off, len]) => {
      const u8 = new Uint8Array(globalThis.__savedState.gpu[k], off, len);
      let s = '';
      const STEP = 0x8000;
      for (let i = 0; i < u8.length; i += STEP) s += String.fromCharCode(...u8.subarray(i, i + STEP));
      return btoa(s);
    }, [k, off, len]);
    fs.writeFileSync(fd, Buffer.from(b64, 'base64'));
  }
  fs.closeSync(fd);
  console.log(`[cache] Wrote gpu_${k}.bin (${(total / 1048576).toFixed(1)} MB)`);
}

await P.close();
console.log('[cache] Done!');
