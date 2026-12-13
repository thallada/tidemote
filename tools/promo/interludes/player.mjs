// Local audition player for Tidemote's Interlude Songs with live synced choreography & timesheet HUD.
// Usage:
//   node tools/promo/interludes/player.mjs [--dir /tmp/tidemote-interludes] [--port 8765]
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { ROOT, cliArgs } from '../paths.mjs';

const args = {
  dir: fs.existsSync('/tmp/tidemote-interludes/manifest.json') ? '/tmp/tidemote-interludes' : path.join(ROOT, 'interludes'),
  port: 8765,
  ...cliArgs(),
};
const DIR = path.resolve(String(args.dir));
const PORT = +args.port;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

function sendFile(req, res, file) {
  let st;
  try { st = fs.statSync(file); } catch { res.writeHead(404); return res.end('not found'); }
  const type = TYPES[path.extname(file)] || 'application/octet-stream';
  const range = req.headers.range;
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
    let a = m[1] ? +m[1] : 0;
    let b = m[2] ? +m[2] : st.size - 1;
    if (!m[1] && m[2]) { a = Math.max(0, st.size - +m[2]); b = st.size - 1; }
    b = Math.min(b, st.size - 1);
    if (a > b) { res.writeHead(416, { 'content-range': `bytes */${st.size}` }); return res.end(); }
    res.writeHead(206, {
      'content-type': type,
      'content-range': `bytes ${a}-${b}/${st.size}`,
      'accept-ranges': 'bytes',
      'content-length': b - a + 1,
      'cache-control': 'no-cache',
    });
    const rs = fs.createReadStream(file, { start: a, end: b });
    rs.on('error', () => res.destroy());
    rs.on('close', () => res.destroy());
    return rs.pipe(res);
  }
  res.writeHead(200, { 'content-type': type, 'content-length': st.size, 'accept-ranges': 'bytes', 'cache-control': 'no-cache' });
  const rs = fs.createReadStream(file);
  rs.on('error', () => res.destroy());
  rs.on('close', () => res.destroy());
  rs.pipe(res);
}

const HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Tidemote — Choreographed Interludes</title>
<style>
  :root {
    --bg: #070b11;
    --panel: #0d1420;
    --panel2: #121c2c;
    --border: rgba(145, 190, 235, 0.14);
    --text: #e6eef8;
    --muted: #8ea3be;
    --solar: #f5b95b;
    --solar-dim: rgba(245, 185, 91, 0.18);
    --abyss: #5fd0d8;
    --abyss-dim: rgba(95, 208, 216, 0.18);
    --amber: #f29d63;
    --violet: #9e8cff;
    --green: #69d99b;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: radial-gradient(ellipse at 20% 0%, #101e33 0%, var(--bg) 55%);
    color: var(--text);
    font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
    min-height: 100vh;
  }
  header {
    max-width: 1200px;
    margin: 0 auto;
    padding: 28px 24px 12px;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }
  h1 {
    margin: 0;
    font-size: 24px;
    font-weight: 600;
    letter-spacing: 0.02em;
    background: linear-gradient(95deg, #eef6ff, #8cd9e4 55%, #f5c77e);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }
  .sub { color: var(--muted); font-size: 13px; margin-top: 4px; }
  .dl-row { display: flex; gap: 8px; flex-wrap: wrap; }
  .btn {
    background: var(--panel2);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 7px 12px;
    font-size: 12px;
    text-decoration: none;
    cursor: pointer;
    transition: background .15s, border-color .15s;
  }
  .btn:hover { background: #1a2840; border-color: rgba(145, 190, 235, 0.35); }
  main {
    max-width: 1200px;
    margin: 0 auto;
    padding: 12px 24px 64px;
    display: grid;
    grid-template-columns: 340px 1fr;
    gap: 20px;
    align-items: start;
  }
  @media (max-width: 900px) { main { grid-template-columns: 1fr; } }
  .track-list { display: flex; flex-direction: column; gap: 10px; }
  .group-label {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--muted);
    margin: 10px 4px 2px;
  }
  .group-label:first-child { margin-top: 0; }
  .card {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 13px 14px;
    cursor: pointer;
    transition: transform .12s, border-color .15s, background .15s;
  }
  .card:hover { background: var(--panel2); border-color: rgba(145, 190, 235, 0.28); }
  .card.active {
    background: linear-gradient(135deg, rgba(95, 208, 216, 0.12), rgba(245, 185, 91, 0.08));
    border-color: rgba(95, 208, 216, 0.55);
    box-shadow: 0 0 24px rgba(95, 208, 216, 0.12);
  }
  .card-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .card-title { font-weight: 600; font-size: 14px; }
  .card-len { font-variant-numeric: tabular-nums; font-size: 12px; color: var(--muted); }
  .card-cue { font-size: 12px; color: var(--muted); margin-top: 4px; }
  .pill {
    display: inline-block;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    padding: 2px 7px;
    border-radius: 999px;
    margin-top: 7px;
  }
  .pill.timelapse_ramp { background: var(--solar-dim); color: var(--solar); }
  .pill.slowmo_pan { background: var(--abyss-dim); color: var(--abyss); }
  .pill.ambient_1x { background: rgba(158, 140, 255, 0.16); color: var(--violet); }

  .stage {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 20px 22px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .stage-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
  .stage-title { font-size: 20px; font-weight: 600; }
  .stage-cue { color: var(--muted); font-size: 13px; margin-top: 3px; }
  .player-bar {
    display: flex;
    align-items: center;
    gap: 12px;
    background: rgba(5, 9, 15, 0.65);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 10px 14px;
  }
  .play-btn {
    width: 40px; height: 40px;
    border-radius: 50%;
    border: 1px solid rgba(95, 208, 216, 0.5);
    background: rgba(95, 208, 216, 0.16);
    color: var(--text);
    font-size: 16px;
    cursor: pointer;
    display: grid; place-items: center;
    flex-shrink: 0;
  }
  .play-btn:hover { background: rgba(95, 208, 216, 0.28); }
  .time { font-variant-numeric: tabular-nums; font-size: 13px; min-width: 112px; color: var(--text); }
  .scrubber { flex: 1; accent-color: var(--abyss); cursor: pointer; }
  .vol { width: 80px; accent-color: var(--solar); }

  /* Live Choreography HUD */
  .hud {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
  }
  @media (max-width: 700px) { .hud { grid-template-columns: repeat(2, 1fr); } }
  .hud-box {
    background: var(--panel2);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 10px 12px;
  }
  .hud-k { font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: var(--muted); }
  .hud-v { font-size: 16px; font-weight: 600; margin-top: 3px; font-variant-numeric: tabular-nums; }
  .hud-v.speed { color: var(--solar); font-size: 20px; }
  .hud-v.zoom { color: var(--abyss); font-size: 13px; }
  .hud-v.annot { color: var(--green); font-size: 13px; }
  .hud-v.sec { color: var(--violet); font-size: 14px; }

  /* Clickable Section Strip */
  .strip-wrap { position: relative; }
  .strip {
    display: flex;
    gap: 2px;
    height: 44px;
    border-radius: 8px;
    overflow: hidden;
    background: #080d14;
    border: 1px solid var(--border);
  }
  .seg {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    padding: 2px 3px;
    cursor: pointer;
    overflow: hidden;
    border-right: 1px solid rgba(0,0,0,0.35);
    transition: filter .15s;
    min-width: 0;
  }
  .seg:hover { filter: brightness(1.3); }
  .seg.now { outline: 2px solid #fff; outline-offset: -2px; filter: brightness(1.35); }
  .seg-name { font-size: 10px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
  .seg-bpm { font-size: 9px; opacity: 0.78; white-space: nowrap; }
  .playhead {
    position: absolute;
    top: -3px; bottom: -3px;
    width: 2px;
    background: #fff;
    box-shadow: 0 0 8px #fff;
    pointer-events: none;
    left: 0%;
  }

  /* Live Cue Banner */
  .live-note {
    background: rgba(95, 208, 216, 0.08);
    border-left: 3px solid var(--abyss);
    border-radius: 6px;
    padding: 9px 12px;
    font-size: 13px;
    color: var(--text);
  }

  /* Timesheet Table */
  .tbl-wrap { max-height: 390px; overflow: auto; border: 1px solid var(--border); border-radius: 10px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th {
    position: sticky; top: 0;
    background: #101927;
    color: var(--muted);
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    text-align: left;
    padding: 8px 10px;
    border-bottom: 1px solid var(--border);
  }
  td { padding: 8px 10px; border-bottom: 1px solid rgba(145, 190, 235, 0.07); vertical-align: top; }
  tr.cue-row { cursor: pointer; transition: background .12s; }
  tr.cue-row:hover { background: rgba(145, 190, 235, 0.08); }
  tr.cue-row.now { background: rgba(95, 208, 216, 0.16); }
  .tc { font-variant-numeric: tabular-nums; white-space: nowrap; color: #b7d7f0; font-weight: 500; }
  .spd { font-variant-numeric: tabular-nums; font-weight: 700; color: var(--solar); white-space: nowrap; }
  .hint { font-size: 11px; color: var(--muted); text-align: right; }
</style>
</head>
<body>
<header>
  <div>
    <h1>Tidemote — Choreographed Interludes</h1>
    <div class="sub">Click any track, section bar, or timesheet row to audition. Space = play/pause, ←/→ = ±5s.</div>
  </div>
  <div class="dl-row">
    <a class="btn" id="dlMp3" download>Download MP3</a>
    <a class="btn" href="/timesheets.json" target="_blank">timesheets.json</a>
  </div>
</header>

<main>
  <aside class="track-list" id="trackList"></aside>
  <section class="stage">
    <div class="stage-head">
      <div>
        <div class="stage-title" id="stageTitle">Loading…</div>
        <div class="stage-cue" id="stageCue"></div>
      </div>
      <div class="hint" id="stageMeta"></div>
    </div>

    <div class="player-bar">
      <button class="play-btn" id="playBtn" title="Play / Pause">▶</button>
      <div class="time" id="timeLbl">0:00.0 / 0:00.0</div>
      <input class="scrubber" id="scrub" type="range" min="0" max="100" step="0.05" value="0" />
      <input class="vol" id="vol" type="range" min="0" max="1" step="0.01" value="0.9" title="Volume" />
    </div>

    <div class="hud" id="hud">
      <div class="hud-box"><div class="hud-k">Sim Speed</div><div class="hud-v speed" id="hudSpeed">1x</div></div>
      <div class="hud-box"><div class="hud-k">Section / BPM</div><div class="hud-v sec" id="hudSec">—</div></div>
      <div class="hud-box"><div class="hud-k">Camera / Zoom</div><div class="hud-v zoom" id="hudZoom">—</div></div>
      <div class="hud-box"><div class="hud-k">Annotations</div><div class="hud-v annot" id="hudAnnot">—</div></div>
    </div>

    <div class="strip-wrap">
      <div class="strip" id="strip"></div>
      <div class="playhead" id="playhead"></div>
    </div>

    <div class="live-note" id="liveNote">Press Play to audition with live synchronized filming cues.</div>

    <div class="tbl-wrap">
      <table>
        <thead>
          <tr><th>Time</th><th>Dur</th><th>Speed</th><th>Zoom / Camera</th><th>Musical Landmark</th></tr>
        </thead>
        <tbody id="cueBody"></tbody>
      </table>
    </div>
  </section>
</main>

<audio id="audio" preload="metadata"></audio>

<script>
const audio = document.getElementById('audio');
const playBtn = document.getElementById('playBtn');
const timeLbl = document.getElementById('timeLbl');
const scrub = document.getElementById('scrub');
const vol = document.getElementById('vol');
const strip = document.getElementById('strip');
const playhead = document.getElementById('playhead');
const cueBody = document.getElementById('cueBody');
let tracks = [];
let cur = null;
let seeking = false;

const fmt = (s) => {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60), r = s - m * 60;
  return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1);
};

function segColor(sec, variant) {
  const n = sec.name;
  if (variant === 'timelapse_ramp') {
    if (n.includes('32')) return 'rgba(245, 166, 66, 0.52)';
    if (n.includes('16')) return 'rgba(235, 132, 76, 0.38)';
    if (n.includes('8')) return 'rgba(182, 114, 212, 0.34)';
    if (n.includes('4')) return 'rgba(95, 175, 224, 0.30)';
    if (n.includes('2')) return 'rgba(78, 152, 198, 0.24)';
    return 'rgba(55, 95, 130, 0.25)';
  }
  if (n.includes('mid_b')) return 'rgba(245, 185, 91, 0.44)';
  if (n.includes('mid_a')) return 'rgba(95, 208, 216, 0.36)';
  if (n.includes('close_b')) return 'rgba(158, 140, 255, 0.36)';
  if (n.includes('close_a')) return 'rgba(72, 128, 184, 0.34)';
  if (n.includes('half')) return 'rgba(84, 158, 168, 0.28)';
  return 'rgba(55, 95, 130, 0.24)';
}

function selectTrack(t, autoplay = false) {
  cur = t;
  document.querySelectorAll('.card').forEach((el) => el.classList.toggle('active', el.dataset.name === t.name));
  document.getElementById('stageTitle').textContent = t.title;
  document.getElementById('stageCue').textContent = t.cue;
  const ts = t.timesheet;
  document.getElementById('stageMeta').textContent = ts
    ? \`\${ts.tcTotal}  ·  fade-in \${ts.fadeIn}s / fade-out \${ts.fadeOut}s  ·  -16 LUFS\`
    : \`\${fmt(t.total)}  ·  -16 LUFS\`;
  const url = '/audio/' + encodeURIComponent(t.name + '.mp3');
  audio.src = url;
  audio.load();
  const dl = document.getElementById('dlMp3');
  dl.href = url;
  dl.download = t.name + '.mp3';

  // Render clickable section timeline strip
  strip.innerHTML = '';
  const total = ts ? ts.total : t.total;
  const secs = ts ? ts.sections : [];
  secs.forEach((s, idx) => {
    const d = document.createElement('div');
    d.className = 'seg';
    d.dataset.idx = idx;
    d.style.flex = String(s.dur);
    d.style.background = segColor(s, t.variant);
    d.title = \`\${s.name} (\${s.tcStart}–\${s.tcEnd}, \${s.bpm} BPM) — click to jump\`;
    d.innerHTML = \`<span class="seg-name">\${s.name.replace('quarter_','').replace('abyss_','')}</span><span class="seg-bpm">\${s.bpm}</span>\`;
    d.onclick = () => { audio.currentTime = s.tStart; if (audio.paused) audio.play(); };
    strip.appendChild(d);
  });

  // Render cue table
  cueBody.innerHTML = '';
  const cues = ts ? ts.cues : [];
  cues.forEach((c, idx) => {
    const tr = document.createElement('tr');
    tr.className = 'cue-row';
    tr.dataset.idx = idx;
    tr.innerHTML = \`
      <td class="tc">\${c.tcStart}–\${c.tcEnd}</td>
      <td class="tc">\${c.dur.toFixed(1)}s</td>
      <td class="spd">\${c.speed}x</td>
      <td><strong>\${c.zoom}</strong><div style="color:var(--muted);font-size:11px">\${c.camera} · annot: \${c.annotations}</div></td>
      <td>\${c.cue}</td>
    \`;
    tr.onclick = () => { audio.currentTime = c.tStart; if (audio.paused) audio.play(); };
    cueBody.appendChild(tr);
  });

  updateHud(0);
  if (autoplay) audio.play().catch(() => {});
}

function updateHud(t) {
  if (!cur) return;
  const ts = cur.timesheet;
  const total = audio.duration || (ts ? ts.total : cur.total) || 1;
  timeLbl.textContent = \`\${fmt(t)} / \${fmt(total)}\`;
  if (!seeking) { scrub.max = total; scrub.value = t; }
  playhead.style.left = Math.min(100, (t / total) * 100) + '%';

  if (!ts) return;
  const secIdx = ts.sections.findIndex((s) => t >= s.tStart && t < s.tEnd);
  const sec = ts.sections[secIdx] || (t >= ts.sections[ts.sections.length - 1]?.tEnd ? { name: 'fade tail', bpm: '—' } : ts.sections[0]);
  document.getElementById('hudSec').textContent = sec ? \`\${sec.name} (\${sec.bpm})\` : '—';
  document.querySelectorAll('.seg').forEach((el, i) => el.classList.toggle('now', i === secIdx));

  const cueIdx = ts.cues.findIndex((c) => t >= c.tStart && t < c.tEnd);
  const cue = ts.cues[cueIdx] || ts.cues[ts.cues.length - 1];
  if (cue) {
    document.getElementById('hudSpeed').textContent = cue.speed + 'x';
    document.getElementById('hudZoom').textContent = cue.zoom;
    document.getElementById('hudAnnot').textContent = cue.annotations;
    document.getElementById('liveNote').textContent =
      t >= ts.total - ts.fadeOut
        ? \`Outro fade-out (\${(ts.total - t).toFixed(1)}s remaining) — crossfade back to live game soundtrack.\`
        : \`[\${cue.tcStart}–\${cue.tcEnd}] \${cue.cue}\`;
  }
  document.querySelectorAll('tr.cue-row').forEach((el, i) => el.classList.toggle('now', i === cueIdx));
}

playBtn.onclick = () => (audio.paused ? audio.play() : audio.pause());
audio.onplay = () => (playBtn.textContent = '⏸');
audio.onpause = () => (playBtn.textContent = '▶');
audio.onended = () => (playBtn.textContent = '▶');
audio.ontimeupdate = () => updateHud(audio.currentTime);
scrub.oninput = () => { seeking = true; updateHud(+scrub.value); };
scrub.onchange = () => { audio.currentTime = +scrub.value; seeking = false; };
vol.oninput = () => { audio.volume = +vol.value; };
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') { e.preventDefault(); playBtn.click(); }
  if (e.code === 'ArrowRight') audio.currentTime = Math.min(audio.duration || 999, audio.currentTime + 5);
  if (e.code === 'ArrowLeft') audio.currentTime = Math.max(0, audio.currentTime - 5);
});

async function init() {
  const res = await fetch('/manifest.json');
  tracks = await res.json();
  const list = document.getElementById('trackList');
  const groups = [
    ['timelapse_ramp', 'Timelapse Speed-Ramp (1x → 32x → 1x)'],
    ['slowmo_pan', 'Slow-Motion World Pan (1x → 0.25x → 1x)'],
    ['ambient_1x', 'Original Ambient 1x Interludes'],
  ];
  for (const [v, label] of groups) {
    const items = tracks.filter((t) => (t.variant || 'ambient_1x') === v);
    if (!items.length) continue;
    const h = document.createElement('div');
    h.className = 'group-label';
    h.textContent = label;
    list.appendChild(h);
    for (const t of items) {
      const c = document.createElement('div');
      c.className = 'card';
      c.dataset.name = t.name;
      c.innerHTML = \`
        <div class="card-top">
          <div class="card-title">\${t.title}</div>
          <div class="card-len">\${t.timesheet ? t.timesheet.tcTotal : fmt(t.total)}</div>
        </div>
        <div class="card-cue">\${t.cue}</div>
        <span class="pill \${v}">\${v.replace('_', ' ')}</span>
      \`;
      c.onclick = () => selectTrack(t, true);
      list.appendChild(c);
    }
  }
  if (tracks.length) selectTrack(tracks[0], false);
}
init();
</script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const p = decodeURIComponent(u.pathname);
  if (p === '/' || p === '/index.html') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
    return res.end(HTML);
  }
  if (p === '/manifest.json' || p === '/timesheets.json') {
    return sendFile(req, res, path.join(DIR, p.slice(1)));
  }
  if (p.startsWith('/audio/')) {
    const rel = path.basename(p.slice(7));
    return sendFile(req, res, path.join(DIR, rel));
  }
  res.writeHead(404);
  res.end('not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[interludes-player] Serving ${DIR} at http://localhost:${PORT}`);
});
