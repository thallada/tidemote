// One long continuous take of a fresh world under the auto camera, framed as the page's own films are (src/film.js):
// the world, the live annotations drawn into it, the auto camera's caption, and the small title in the top right
// corner (TIDEMOTE · h:mm:ss · era); nothing else of the interface. Filmed frame-exactly by olab.mjs at 3840×2160,
// 60 fps (the 1920×1080 page at device scale 2), from the world's first moments: its warm-up (the page runs its first
// WARM_UNTIL = 120 s at Fast; here a fixed ×--warm, so every frame moves alike), then real time.
// Written in segments of --seg minutes (seg_000.mp4...), and left as segments (a joined, silent copy of the hour is a
// quarter of a terabyte nobody plays: the finished film is cut from the segments with its sound in one pass), so a crash
// keeps what was filmed; each segment's sound messages go beside it (seg_000.snd.json) for a soundtrack
// rendered afterwards as master.mjs does.
//   tools/gpu-node.sh tools/promo/hour.mjs --out /mnt/d/tidemote-promo/hour1 --n 1048576 --minutes 60 [--hevc 1]
//   --stills 0.5,8,240   seconds of film to save as PNGs (stills/), the film still made up to the last
//   --quality 96         the JPEG quality frames travel to ffmpeg at
//   --capture encode     each frame composed in the page as its films are (film.js filmComposer: the world's canvas, the
//                        marks, the caption, the title) and encoded there by the browser's own hardware encoder
//                        (WebCodecs at a fixed quantizer, --qp 16 as the screenshot path's NVENC; --qp 0 a bitrate,
//                        --mbps Mb/s; no frame rate is declared, as Chrome refuses a hardware 4K encoder past 30 fps,
//                        and each frame's timestamp keeps the film at 60), only the encoded bytes sent out: no 4K screenshot a frame (which took
//                        ~145 of ~175 ms a frame, 2026-12-07); the default, screenshot, films the page as it is drawn
//   --corners 0          without the annotations' corner brackets
//   --shadow 0           the corner title bare as film.js draws it (by default here a soft dark backing and a shadow, so it
//                        reads over bright scenes)
//   --intro 60           the opening: so many seconds of film without annotations or caption, the camera panning from the
//                        whole world down to mid zoom, then the annotations faded in and the auto camera given the view
//   --plan choreo.json   choreographed interludes (tools/promo/choreo.mjs): each slot's track (TIMESHEETS.md) run at its
//                        fixed film time: the speed on its cues, the annotations faded out and back, a speed badge
//                        under the title, the camera taken and handed back; choreo.json (T0s and cues) and each change
//                        logged to timeline.jsonl. --closew / --midw: the close and mid view widths (world units)
//   --scale 2            the film's pixels to the 1920×1080 page's (2: 4K; 1: 1080p, for a quick test)
//   --preview 1          stills only: the warm-up's first moments filmed, then (no film) the world run on to an auto
//                        camera scene with notes up, a still of it (a layout check on a machine without a GPU)
import fs from 'node:fs';
import { cliArgs, openOffline, ffmpeg, winPath, MEDIA, S } from './olab.mjs';
import { loadPlan, pageChoreo } from './choreo.mjs';

const v = { out: MEDIA + '/hour1', n: 1048576, minutes: 60, warm: 6, seg: 5, crf: 16, hevc: 0, stills: '', preview: 0, corners: 1, shadow: 1, quality: 96, capture: 'screenshot', mbps: 160, qp: 16, mature: 0, plan: '', lead: 180, closew: 0, midw: 0, intro: 0, scale: 2, ...cliArgs() };
const out = v.out, W = 1920, H = 1080;
fs.mkdirSync(winPath(out + '/stills'), { recursive: true });
const P = await openOffline({ ...v, out, ui: true, vw: W, vh: H, scale: +v.scale, notes: 1, mature: 0, world: { hour: true }, sndAll: true });
const { page, T } = P;
const log = (...a) => console.log(`[hour ${new Date().toISOString().slice(11, 19)}]`, ...a);

// the frame of the page's films: the world's canvas, its overlay, the caption; the corner title drawn as film.js draws it
await page.addStyleTag({ content: `
  body > *:not(#stage):not(#overlay):not(#hud):not(#__title){display:none!important}
  #hud > *:not(#caption){display:none!important}
  html.__capshot, html.__capshot body{background:transparent!important}
  html.__capshot #stage, html.__capshot #overlay, html.__capshot #__title{visibility:hidden!important}
  html.__capshot #caption{transition:none!important;opacity:1!important;transform:translate(-50%,0)!important}
  #__title{position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483000}` });
await T(([corners, shadow]) => {
  if (!corners) globalThis.__noteCorners = false;
  const cv = document.createElement('canvas'); cv.id = '__title';
  const d = devicePixelRatio; cv.width = Math.round(innerWidth * d); cv.height = Math.round(innerHeight * d);
  document.body.append(cv);
  const t = globalThis.__tidemote, c = cv.getContext('2d');
  let last = '';
  // (film.js: 500 15px Saira at 1080 lines, right-aligned 24 px in, its baseline 34 px down, 60% of the page's ink)
  window.__drawTitle = () => {
    const words = document.querySelector('#rail .brand span')?.textContent ? `TIDEMOTE · ${document.getElementById('epoch').textContent} · ${document.getElementById('era').textContent}` : '';
    // (a choreographed interlude's speed badge under it: its words and their fade, see choreo.mjs)
    const badge = globalThis.__choreo?.badge || [];
    const key = words + JSON.stringify(badge.map(([b, a]) => [b, Math.round(a * 100)]));
    if (key === last) return; last = key;
    const s = cv.height / 1080;
    c.clearRect(0, 0, cv.width, cv.height);
    c.font = `500 ${Math.round(15 * s)}px Saira, system-ui, sans-serif`;
    c.textAlign = 'right'; c.fillStyle = 'rgba(226,241,240,0.6)';
    const tw = c.measureText(words).width, x = cv.width - 24 * s, y = 34 * s;
    if (shadow) {
      // a soft dark backing (fading out at its ends) and a shadow under the letters, so it reads over bright scenes
      const l = x - tw - 18 * s, r = x + 12 * s, gr = c.createLinearGradient(l, 0, r, 0);
      gr.addColorStop(0, 'rgba(4,7,8,0)'); gr.addColorStop(0.18, 'rgba(4,7,8,0.5)'); gr.addColorStop(0.9, 'rgba(4,7,8,0.5)'); gr.addColorStop(1, 'rgba(4,7,8,0)');
      c.filter = `blur(${7 * s}px)`; c.fillStyle = gr; c.fillRect(l, y - 17 * s, r - l, 24 * s); c.filter = 'none';
      c.fillStyle = 'rgba(226,241,240,0.82)';
      c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = 5 * s; c.shadowOffsetY = 1 * s;
    }
    c.fillText(words, x, y);
    c.shadowColor = 'transparent';
    // the speed badge: the title's type a size smaller, on the same soft backing, right under its right end
    for (const [b, a] of badge) {
      c.save(); c.globalAlpha = a;
      c.font = `500 ${Math.round(13 * s)}px Saira, system-ui, sans-serif`; c.textAlign = 'right';
      const bw = c.measureText(b).width, by = y + 21 * s;
      if (shadow) {
        const l = x - bw - 16 * s, r = x + 12 * s, gr = c.createLinearGradient(l, 0, r, 0);
        gr.addColorStop(0, 'rgba(4,7,8,0)'); gr.addColorStop(0.25, 'rgba(4,7,8,0.5)'); gr.addColorStop(0.9, 'rgba(4,7,8,0.5)'); gr.addColorStop(1, 'rgba(4,7,8,0)');
        c.filter = `blur(${6 * s}px)`; c.fillStyle = gr; c.fillRect(l, by - 15 * s, r - l, 21 * s); c.filter = 'none';
        c.fillStyle = 'rgba(226,241,240,0.82)'; c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = 5 * s; c.shadowOffsetY = 1 * s;
      } else c.fillStyle = 'rgba(226,241,240,0.6)';
      c.fillText(b, x, by);
      c.restore();
    }
    // the annotations keep clear of it (css px)
    const k = cv.width / innerWidth;
    globalThis.__noteAvoid = [{ l: (x - tw) / k - 16, t: 0, r: innerWidth, b: (y + 12 * s) / k }];
  };
  t.state.loupe = false; t.hand.set('none');
}, [+v.corners, +v.shadow]);
// the auto camera on (its button, as a visitor turns it on)
await T(() => { const b = document.getElementById('auto-play'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); });
await page.mouse.move(W - 1, H * 0.5);

const WARM_UNTIL = 120;
const speedFor = (sim) => (sim < WARM_UNTIL ? +v.warm : 1);
let speed = speedFor(await P.simTime());
await P.setSpeed(speed);
// (the warm-up told to the choreography: "Seeding world" and its speed under the title while it lasts)
await T((s) => { globalThis.__warmSpeed = s > 1 ? s : 0; }, speed);
log(`world ${await T(() => globalThis.__tidemote.climate().name)}, n ${await T(() => globalThis.__tidemote.eng.count)}, sim ${(await P.simTime()).toFixed(1)} s`);

const stills = String(v.stills || '').split(',').filter(Boolean).map((x) => S(+x));
const snap = async (name) => { await page.screenshot({ path: winPath(`${out}/stills/${name}.png`), scale: 'device' }); log('still', name); };
const total = +v.preview ? Math.max(...stills, S(1)) + 1 : S(+v.minutes * 60), segN = S(+v.seg * 60);
const cdp = await P.ctx.newCDPSession(page);
const enc = (i) => {
  const name = `seg_${String(i).padStart(3, '0')}`;
  const args = codec ? ['-loglevel', 'error', '-y', '-f', codec === 'hevc' ? 'hevc' : 'h264', '-r', '60', '-i', '-', '-c:v', 'copy', ...(codec === 'hevc' ? ['-tag:v', 'hvc1'] : []),
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', `${out}/${name}.mp4`] : ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '60', '-i', '-',
    ...(+v.hevc ? ['-c:v', 'hevc_nvenc', '-preset', 'p7', '-tune', 'hq', '-rc', 'constqp', '-qp', '16', '-tag:v', 'hvc1'] : ['-c:v', 'libx264', '-preset', 'medium', '-crf', String(v.crf)]),
    '-g', '120', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', `${out}/${name}.mp4`];
  // (no +faststart on a segment: rewriting a 10 GB file to move its index took ffmpeg minutes on /mnt/d, the page left
  // waiting at the boundary; the finished film gets it)
  const p = ffmpeg(args, { stdio: ['pipe', 'inherit', 'inherit'] });
  return { name, p, done: new Promise((r) => p.on('close', r)) };
};

await P.freeze();
// (--types deaths,barren,...: only those notes told, as tools/notes-clip.mjs --types; for a test take of the marks)
if (v.types) await T((types) => {
  const T = globalThis.__tidemote, only = new Set(types.split(',')), s = T.notes.schedule.bind(T.notes);
  T.notes.schedule = (c) => { T.notes.cands = T.notes.cands.filter((x) => only.has(x.type)); return s(c); };
}, v.types);
// the soundtrack from the first frame: its messages from here on, each at its time on the page's clock (frame k at
// t0 + k/60 s), so tools/promo/hour-sound.mjs renders the audio thread offline in step with the film; the reset (the
// world's music and its era, as a new world's page sends it) is the first of them
const t0Page = await T(() => performance.now());
await T(() => { const T = globalThis.__tidemote, c = T.climate(); globalThis.__snd.length = 0; T.sound.reset(c.music, c.name); });
fs.writeFileSync(winPath(`${out}/film.json`), JSON.stringify({ t0: t0Page, fps: 60, w: W * +v.scale, h: H * +v.scale, seg: +v.seg, music: await T(() => globalThis.__tidemote.climate().music), climate: await T(() => globalThis.__tidemote.climate().name) }));
// --capture encode: the page composes and encodes each frame itself; ffmpeg only wraps the stream
let codec = null;
if (v.capture === 'encode') {
  codec = await T(async ([mbps, segN, qp]) => {
    const T = globalThis.__tidemote, W = innerWidth * devicePixelRatio, H = innerHeight * devicePixelRatio;
    // film pixels to the page's CSS pixel, fixed here (a screenshot by CDP's own Page.captureScreenshot with a clip leaves
    // the page's devicePixelRatio at 1 until the next Playwright screenshot: the caption was laid at half its place,
    // 2026-12-07; it is now taken by Playwright's, which keeps the page's scale)
    const DPR = W / innerWidth;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d', { alpha: false });
    const title = document.getElementById('__title');
    // the caption is not redrawn (a film's picture of it lacks the page's blurred backing): the page's own pixels of it
    // are laid over each frame from a screenshot of its rect (__capTake)
    const comp = T.filmComposer({ caption: null });
    const tries = [['hevc', 'hvc1.1.6.L156.B0', { hevc: { format: 'annexb' } }], ['h264', 'avc1.640034', { avc: { format: 'annexb' } }]];
    let pick = null;
    for (const [name, c, extra] of tries) {
      // (no frame rate: Chrome refuses a hardware 4K encoder past 30 fps when told one)
      const rate = qp > 0 ? { bitrateMode: 'quantizer' } : { bitrate: mbps * 1e6, bitrateMode: 'variable' };
      const cfg = { codec: c, width: W, height: H, ...rate, latencyMode: 'quality', hardwareAcceleration: 'prefer-hardware', ...extra };
      const r = await VideoEncoder.isConfigSupported(cfg).catch(() => null);
      if (r && r.supported) { pick = [name, r.config, name === 'hevc' ? 'hevc' : 'avc']; break; }
    }
    if (!pick) return null;
    // BT.709, video range, made on the GPU from the composed frame and fed to the encoder as NV12 (a canvas's frame is
    // encoded tagged full range with sRGB's curve, which players and YouTube may show differently)
    const dev = await (await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })).requestDevice();
    const tex = dev.createTexture({ size: [W, H], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    const nvBytes = W * H * 3 / 2;
    const nv = dev.createBuffer({ size: nvBytes, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const rb = [0, 1].map(() => dev.createBuffer({ size: nvBytes, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }));
    const mod = dev.createShaderModule({ code: `
      @group(0) @binding(0) var src: texture_2d<f32>;
      @group(0) @binding(1) var<storage, read_write> o: array<u32>;
      const W = ${W}u; const H = ${H}u;
      fn luma(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
      fn b8(x: f32) -> u32 { return u32(clamp(round(x), 0.0, 255.0)); }
      // 4 pixels across, 2 rows: two words of Y, one word of interleaved Cb Cr (two pairs)
      @compute @workgroup_size(16, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
        let x0 = id.x * 4u; let y0 = id.y * 2u;
        if (x0 >= W || y0 >= H) { return; }
        var uv = 0u;
        for (var r = 0u; r < 2u; r++) {
          var yw = 0u;
          for (var i = 0u; i < 4u; i++) {
            let c = textureLoad(src, vec2u(x0 + i, y0 + r), 0).rgb;
            yw |= b8(16.0 + 219.0 * luma(c)) << (8u * i);
          }
          o[((y0 + r) * W + x0) / 4u] = yw;
        }
        for (var j = 0u; j < 2u; j++) {
          var c = vec3f(0.0);
          for (var dy = 0u; dy < 2u; dy++) { for (var dx = 0u; dx < 2u; dx++) { c += textureLoad(src, vec2u(x0 + 2u * j + dx, y0 + dy), 0).rgb; } }
          c *= 0.25;
          let l = luma(c);
          uv |= (b8(128.0 + 224.0 * (c.b - l) / 1.8556) | (b8(128.0 + 224.0 * (c.r - l) / 1.5748) << 8u)) << (16u * j);
        }
        o[(W * H + (y0 / 2u) * W + x0) / 4u] = uv;
      }` });
    const pipe = dev.createComputePipeline({ layout: 'auto', compute: { module: mod, entryPoint: 'main' } });
    const bind = dev.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: tex.createView() }, { binding: 1, resource: { buffer: nv } }] });
    let ri = 0;
    const toNV12 = async () => {
      dev.queue.copyExternalImageToTexture({ source: cv }, { texture: tex }, [W, H]);
      const e = dev.createCommandEncoder(), p = e.beginComputePass();
      p.setPipeline(pipe); p.setBindGroup(0, bind); p.dispatchWorkgroups(Math.ceil(W / 4 / 16), Math.ceil(H / 2 / 8)); p.end();
      const b = rb[ri]; ri ^= 1;
      e.copyBufferToBuffer(nv, 0, b, 0, nvBytes);
      dev.queue.submit([e.finish()]);
      await b.mapAsync(GPUMapMode.READ);
      return b;
    };
    const S = window.__cap = { out: [], err: null, drawn: -1, n: 0, dup: 0 };
    S.enc = new VideoEncoder({
      output: (chunk) => { const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b); S.out.push([Math.round(chunk.timestamp * 60 / 1e6), b]); },
      error: (e) => { S.err = String(e && e.message || e); },
    });
    S.enc.configure(pick[1]);
    const encode = async (k) => {
      const b = await toNV12(), px = new Uint8Array(b.getMappedRange());
      const vf = new VideoFrame(px, { format: 'NV12', codedWidth: W, codedHeight: H, timestamp: Math.round(k * 1e6 / 60), duration: Math.round(1e6 / 60), colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false } });
      b.unmap();
      S.enc.encode(vf, { keyFrame: k % segN === 0 || k % 120 === 0, ...(qp > 0 ? { [pick[2]]: { quantizer: qp } } : {}) }); vf.close(); S.n++;
    };
    // frame k: composed while the world's canvas is current (a display tap runs in the frame that draws it)
    // (and frame k's choreography first: its speed, fades and camera, see choreo.mjs; what changed is returned)
    window.__capArm = (k) => {
      const ev = window.__choreoStep ? window.__choreoStep(k) : [];
      T.display.onFrame(() => { window.__drawTitle(); comp.draw(ctx, W, H, { title: (c) => c.drawImage(title, 0, 0, W, H), overlayAlpha: globalThis.__choreo?.alpha ?? 1 }); S.drawn = k; });
      return ev;
    };
    // The caption: its plate and words as Chrome draws them, captured alone (everything else hidden, the page see-through:
    // a PNG with alpha) once each time its words or place change (__capPrep, then the screenshot, then __capTake), and laid
    // over each frame with its fade and rise played in film time as page.css has them (.8 s ease; a screenshot of the
    // live page caught them in real time, a few frames of film)
    const cap = document.getElementById('caption');
    const C = { key: '', bmp: null, rect: null, on: false, p: 0, from: 0, t: 0 };
    const ease = (x) => { // cubic-bezier(.25, .1, .25, 1), CSS's ease
      let lo = 0, hi = 1, u = x;
      for (let i = 0; i < 30; i++) { u = (lo + hi) / 2; const bx = 3 * 0.25 * u * (1 - u) ** 2 + 3 * 0.25 * u * u * (1 - u) + u ** 3; if (bx < x) lo = u; else hi = u; }
      return 3 * 0.1 * u * (1 - u) ** 2 + 3 * u * u * (1 - u) + u ** 3;
    };
    const capKey = () => `${cap.innerHTML}|${cap.style.cssText}|${cap.className.replace(/\bon\b/, '')}|${innerWidth}x${innerHeight}`;
    // the caption's resting rect (CSS px) to capture, with the page set to show it alone; null when the picture is current
    window.__capPrep = () => {
      const on = cap.classList.contains('on');
      if (on !== C.on) { C.on = on; C.from = C.p; C.t = 0; }
      if (!cap.textContent || capKey() === C.key) return null;
      document.documentElement.classList.add('__capshot');
      const r = cap.getBoundingClientRect(), m = 2;
      const x = Math.max(0, Math.floor(r.left - m)), y = Math.max(0, Math.floor(r.top - m));
      const x1 = Math.min(innerWidth, Math.ceil(r.right + m)), y1 = Math.min(innerHeight, Math.ceil(r.bottom + m));
      if (!(x1 > x && y1 > y)) { document.documentElement.classList.remove('__capshot'); return null; }
      return { x, y, width: x1 - x, height: y1 - y };
    };
    // after the step: a frame the page did not draw is the last one again (counted); then what is encoded, base64
    const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
    // frame k: the caption laid over (a new picture of it first, when __capPrep asked for one), then encoded
    window.__capTake = async (k, flush, clip, rect) => {
      if (k != null) {
        if (S.drawn !== k) { S.dup++; S.drawn = k; }
        if (rect) {
          document.documentElement.classList.remove('__capshot');
          C.key = capKey(); if (C.bmp) C.bmp.close();
          C.bmp = clip ? await createImageBitmap(new Blob([Uint8Array.from(atob(clip), (ch) => ch.charCodeAt(0))], { type: 'image/png' }), { premultiplyAlpha: 'premultiply' }) : null;
          C.rect = rect;
        }
        C.t = Math.min(48, C.t + 1);
        C.p = C.from + ((C.on ? 1 : 0) - C.from) * ease(C.t / 48);
        const pa = C.p * (globalThis.__choreo?.alpha ?? 1);
        if (C.bmp && pa > 0.002) {
          const d = DPR;
          ctx.globalAlpha = pa;
          ctx.drawImage(C.bmp, Math.round(C.rect.x * d), Math.round(C.rect.y * d + 6 * (1 - C.p) * d));
          ctx.globalAlpha = 1;
        }
        await encode(k);
      }
      while (S.enc.encodeQueueSize > 3) await new Promise((r) => setTimeout(r, 1));
      if (flush) await S.enc.flush();
      if (S.err) throw new Error('encoder: ' + S.err);
      return S.out.splice(0).map(([f, b]) => [f, b64(b)]);
    };
    return pick[0];
  }, [+v.mbps, segN, +v.qp]);
  if (!codec) throw new Error('this browser offers no 4K HEVC or H.264 encoder (try --capture screenshot)');
  log(`capture: composed and encoded in the page (${codec}, ${+v.qp > 0 ? `quantizer ${v.qp}` : `${v.mbps} Mb/s`})`);
}
// --plan: the choreographed interludes, set up in the page (choreo.mjs); their times and cues kept beside the film
if (v.plan) {
  const slots = loadPlan(winPath(v.plan), { minutes: +v.minutes, lead: +v.lead, warmFilm: WARM_UNTIL / +v.warm });
  const info = await T(pageChoreo, { slots, closeW: +v.closew || null, midW: +v.midw || null, intro: +v.intro });
  fs.writeFileSync(winPath(`${out}/choreo.json`), JSON.stringify({ slots: slots.map((s) => ({ name: s.name, T0: s.T0, total: s.sheet.total, cues: s.sheet.cues.map((c) => ({ bar: c.bar, speed: c.speed, zoom: c.zoom, annotations: c.annotations, tStart: c.tStart, tEnd: c.tEnd, film: +(s.T0 + c.tStart).toFixed(3) })) })) }, null, 1));
  log(`choreography: ${info.map((s) => `${s.name} (${s.kind}) at ${s.T0} s, ${s.total} s`).join('; ')}`);
}
let seg = null, segI = 0, t0 = Date.now();
// the page must stay the one the world was grown in: a reload or a crash starts a new world, so the take stops, saying so
// (the first long take lost its page at a segment boundary, 2026-12-06, the cause unknown: logged here when it comes)
await T(() => { window.__hourPage = 1; });
let lost = '';
page.on('crash', () => { lost = 'the page crashed'; log(lost); });
page.on('framenavigated', (fr) => { if (fr === page.mainFrame()) { lost = `the page navigated (${fr.url().slice(0, 80)})`; log(lost); } });
page.on('console', (m) => { if (/lost|destroy|reload/i.test(m.text())) log(`[console ${m.type()}] ${m.text().slice(0, 300)}`); });
const samePage = async () => !lost && (await T(() => window.__hourPage === 1).catch(() => false));
// a segment closed without waiting: its sound read from the page first, then its encoder told to finish while the next
// segment's starts at once (the page is never left idle at a boundary); every encoder is waited on at the end
const closing = [];
const closeSeg = async () => {
  if (!seg) return;
  const { name, p, done } = seg; seg = null;
  try { fs.writeFileSync(winPath(`${out}/${name}.snd.json`), JSON.stringify(await T(() => globalThis.__snd.splice(0)))); }
  finally { p.stdin.end(); closing.push(done.then((code) => log(`${name}.mp4 closed${code ? ` (ffmpeg exit ${code})` : ''}`))); }
};
// where each frame's time goes (ms a frame, averaged over the last 600 frames): the sim time asked, the step (clock,
// frame, gpu: olab), the title, the screenshot, the write to ffmpeg (waiting when its pipe is full: the encoder behind)
const tm = { sim: 0, title: 0, shot: 0, write: 0, bytes: 0 };
const lap = (k, t) => { const n = performance.now(); tm[k] += n - t; return n; };
const writeChunks = async (got) => {
  for (const [j, d] of got) {
    if (j % segN === 0 && !(seg && seg.first === j)) { await closeSeg(); seg = enc(segI++); seg.first = j; }
    const buf = Buffer.from(d, 'base64'); tm.bytes += buf.length;
    if (!seg.p.stdin.write(buf)) await new Promise((r) => seg.p.stdin.once('drain', r));
  }
};
for (let f = 0; f < total; f++) {
  let t = performance.now();
  const sim = await P.simTime();
  if (speedFor(sim) !== speed) { speed = speedFor(sim); await P.setSpeed(speed); await T((s) => { globalThis.__warmSpeed = s > 1 ? s : 0; }, speed); log(`speed ×${speed} at sim ${sim.toFixed(1)} s`); }
  t = lap('sim', t);
  if (codec) {
    const ev = await T((k) => window.__capArm(k), f);
    for (const e of ev) { fs.appendFileSync(winPath(`${out}/timeline.jsonl`), JSON.stringify({ t: +(f / 60).toFixed(4), frame: f, choreo: e }) + '\n'); log(`frame ${f}: ${JSON.stringify(e)}`); }
  }
  await P.step();
  t = performance.now();
  if (!codec) await T(() => window.__drawTitle());
  t = lap('title', t);
  if (stills.includes(f)) await snap(`f${String(f).padStart(6, '0')}`);
  if (+v.preview) continue;
  if (f % segN === 0 && !(await samePage())) { log(`stopping at frame ${f}: ${lost || 'the page is not the one filmed'}; ${segI} segments kept`); break; }
  t = performance.now();
  if (codec) {
    // the encoded frames so far, each into the segment its frame falls in (a segment opens on its first frame, a keyframe)
    const rect = await T(() => window.__capPrep());
    let clip = null;
    if (rect) {
      // (Playwright's screenshot, see DPR: see-through where the page is, at the page's scale)
      clip = (await page.screenshot({ type: 'png', clip: rect, scale: 'device', omitBackground: true })).toString('base64');
      log(`caption captured at frame ${f}: ${rect.width}×${rect.height}`);
    }
    const got = await T(([k, c, r]) => window.__capTake(k, false, c, r), [f, clip, rect]);
    t = lap('shot', t);
    await writeChunks(got);
  } else {
    if (f % segN === 0) { await closeSeg(); seg = enc(segI++); }
    const s = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: +v.quality, optimizeForSpeed: true, clip: { x: 0, y: 0, width: W, height: H, scale: 2 } });
    t = lap('shot', t);
    const buf = Buffer.from(s.data, 'base64'); tm.bytes += buf.length;
    if (!seg.p.stdin.write(buf)) await new Promise((r) => seg.p.stdin.once('drain', r));
  }
  lap('write', t);
  if (f % 60 === 0 && !+v.preview) {
    // a line a second of what the film shows (for placing the interludes): the caption, the corner's time and era, the
    // annotations' table; the world's readings and the species in view are in the segments' .snd.json at the same times
    const row = await T(() => {
      const cap = document.getElementById('caption'), txt = (id) => document.getElementById(id)?.textContent?.trim() || '';
      return { cap: cap.classList.contains('on') ? cap.innerText.replace(/\s+/g, ' ').trim() : '', epoch: txt('epoch'), era: txt('era') };
    }).catch(() => null);
    if (row) fs.appendFileSync(winPath(`${out}/timeline.jsonl`), JSON.stringify({ t: f / 60, sim: +sim.toFixed(1), ...row }) + '\n');
  }
  if (f % 600 === 599) {
    const el = (Date.now() - t0) / 1000;
    // (the last ten seconds' own pace too, and what the page draws with: its render scale, the particles, the speed)
    const win = ((el - (globalThis.__lastEl ?? 0)) / 600 * 1000).toFixed(0); globalThis.__lastEl = el;
    const q = await T(() => { const T = globalThis.__tidemote; return `scale ${T.renderScale()} · n ${T.eng.count} · speed ${T.state.speed}`; }).catch(() => '?');
    log(`${((f + 1) / 60 / 60).toFixed(2)} min filmed, sim ${sim.toFixed(0)} s, ${(el / (f + 1) * 1000).toFixed(0)} ms/frame (last 10 s ${win}), ~${((total - f) * el / (f + 1) / 3600).toFixed(1)} h left · ${q}`);
    const a = (x) => (x / 600).toFixed(1), pr = P.prof;
    log(`  per frame: sim ${a(tm.sim)} · clock ${a(pr.clock)} · frame ${a(pr.frame)} · gpu ${a(pr.gpu)} · title ${a(tm.title)} · screenshot ${a(tm.shot)} · write ${a(tm.write)} ms · ${(tm.bytes / 600 / 1e6).toFixed(2)} MB`);
    for (const k of Object.keys(tm)) tm[k] = 0; for (const k of Object.keys(pr)) pr[k] = 0;
  }
}
if (codec && !+v.preview) { await writeChunks(await T(() => window.__capTake(null, true))); log(`encoded ${await T(() => window.__cap.n)} frames, ${await T(() => window.__cap.dup)} of them repeats of an undrawn frame`); }
await closeSeg().catch((e) => log(`last segment's sound not read: ${e.message}`));
await Promise.all(closing);

if (+v.preview) {
  // the world run on in natural time at Max to a mature moment, then back to real time with the auto camera finding a
  // scene and its notes coming up: a still of the layout as the hour will mostly look
  await P.natural();
  await P.setSpeed(Infinity);
  const until = +v.preview > 1 ? +v.preview : 600;
  while (await P.simTime() < until) await P.wait(5);
  await P.setSpeed(1);
  await T(() => { const t = globalThis.__tidemote; if (!t.director.active) document.getElementById('auto-play').click(); });
  for (let k = 0; k < 3; k++) {
    // a scene held, a caption up, a note or more on screen (up to two minutes each)
    for (let i = 0; i < 120; i++) {
      const st = await T(() => ({ cap: document.getElementById('caption').classList.contains('on'), notes: (globalThis.__tidemote.notes.notes || []).filter((n) => n.exitAt == null).length }));
      if (st.cap && st.notes >= 1 && i > 10) break;
      await P.wait(1);
    }
    await T(() => window.__drawTitle());
    await snap(`scene${k}_sim${Math.round(await P.simTime())}`);
    await P.wait(20);
  }
} else {
  log(`${fs.readdirSync(winPath(out)).filter((f) => /^seg_\d+\.mp4$/.test(f)).length} segments`);
}
await P.close();
log('done');
