# Choreographed Interlude Timesheets (Long-Form Filming Guide)

Four bespoke interlude tracks composed for special camera/speed setpieces during long-form (e.g., 1-hour) Tidemote filming runs:
- **Two Full-World Timelapse Speed-Ramp variants** (`1x → 2x → 4x → 8x → 16x → 32x → 16x → 8x → 4x → 2x → 1x` at full-world overview zoom)
- **Two Continuous Slow-Motion World-Pan variants** (`1x → 0.5x → 0.25x [extended hold] → 0.5x → 1x` while continuously panning and alternating between close and mid zooms)

All timestamps below are **exact bar-downbeat times** computed directly from `SongConductor` (`0:00.00` = start of the rendered MP3).

## Render & Machine-Readable JSON Export

```bash
# Render all 4 choreographed interludes to -16 LUFS MP3 + manifest.json + timesheets.json
node tools/promo/interludes/render.mjs \
  --only epoch_gyre,tectonic_pulse,amber_suspension,abyssal_ballet \
  --out /mnt/d/tidemote-promo/interludes

# Dump machine-readable JSON timesheets to stdout without rendering audio
node tools/promo/interludes/render.mjs \
  --timesheets --only epoch_gyre,tectonic_pulse,amber_suspension,abyssal_ballet
```

## Track Overview

| Track | File | Choreography Type | Length | Key / Mood | Best World Fit |
|---|---|---|---:|---|---|
| **Epoch Gyre** | `epoch_gyre.mjs` | Timelapse `1x→32x→1x` | `3:11.55` (`191.55s`) | D Mixolydian → E Lydian (radiant, soaring) | Sunlit thriving blooms, seasonal migrations, lush colorful worlds |
| **Tectonic Pulse** | `tectonic_pulse.mjs` | Timelapse `1x→32x→1x` | `3:20.65` (`200.65s`) | C Dorian → Eb Lydian (deep, 2-act climax) | Darkfield reefs, predator waves, dramatic epoch shifts, nocturnal worlds |
| **Amber Suspension** | `amber_suspension.mjs` | Slow-Mo Pan `1x→0.25x→1x` | `2:54.56` (`174.56s`) | F Maj6 → G Lydian (warm, sunlit, weightless) | Bright sunlit colonies, translucent cells, golden-hour basking |
| **Abyssal Ballet** | `abyssal_ballet.mjs` | Slow-Mo Pan `1x→0.25x→1x` | `3:04.47` (`184.47s`) | A Aeolian/Dorian → C Lydian (velvet, bioluminescent) | Twilight/nocturnal waters, glowing darkfield cells, jelly hulls, frost |

## Filming & Audio Sync Conventions

- **Audio Crossfade Windows**: Every rendered MP3 has a built-in quadratic **5.0s fade-in** (`0:00.00–0:05.00`) and **8.0s fade-out** (final 8s of track, mastered to `-16 LUFS`). Duck the live game soundtrack smoothly across those same 5s / 8s windows (or crossfade cleanly against it).
- **Tidemote Camera & Speed Terminology**:
  - `cam.zoom = 1.0` is **full-world overview** (maximum camera altitude showing the entire basin).
  - Higher `cam.zoom` values are zoomed in closer (e.g., **mid zoom** ≈ colony/neighborhood framing; **close zoom** ≈ microscopic individual-cell / flagellum framing — choose exact numeric values appropriate for the world's grid size and resolution).
  - Speed changes match Tidemote's discrete `SPEEDS` stops: `0.25`, `0.5`, `1`, `2`, `4`, `8`, `16`, `32`.
  - Apply speed changes **right on the exact `Start` timestamp** (every shift lands on a musical downbeat accented by an oceanic boom, wave, harmonic shift, or rhythmic layer change).
  - Use **smooth C2 / smoothstep easing** for all camera zoom glides (`cam.zoom` in log space, i.e., interpolating `Math.log(zoom)`) so zoom acceleration feels liquid and never snaps.
- **Annotations**: Clear annotations at `0:00.00`–`0:00.50` (as the interlude fades in) and restore them on the final restoration cue near the fade-out.

---

## How to Sequence Filming Around These Tracks

### 1. Placement in an Hour-Long Recording
- Treat each choreographed interlude as a **~3-minute standalone setpiece** spaced roughly **12–18 minutes apart** inside normal `1x` auto-camera footage (or paired with the 8 ambient `1x` interludes for calmer stretches).
- **Suggested 60-minute arc** (using all 4 variants, or picking 2 if you prefer fewer setpieces):
  - `~12:00` — **Amber Suspension** (`slowmo_pan`, sunlit): early intimate dive into newly thriving colonies.
  - `~26:00` — **Epoch Gyre** (`timelapse_ramp`, solar): first macro zoom-out to watch blooms, seasons, and migrations sweep the entire basin up to `32x`.
  - `~40:00` — **Abyssal Ballet** (`slowmo_pan`, nocturnal/darkfield): deeper, hypnotic slow-motion drift after the ecosystem has matured into intricate species and colonies.
  - `~52:00` — **Tectonic Pulse** (`timelapse_ramp`, deep-time two-act climax): late-film grand geological finale before settling back to `1x` for the closing minutes.
- Match the variant to the live world's visual state where possible (sunlit/warm eras → `epoch_gyre` / `amber_suspension`; twilight, deep reefs, frost, or dramatic era turns → `tectonic_pulse` / `abyssal_ballet`).

### 2. Taking Over and Handing Back Camera & Annotations
1. **At `t = 0.00s` (Interlude Start)**:
   - Record the track start wall-clock/video time `T0` so every cue is evaluated against elapsed track time `t = now - T0` (zero cumulative frame-rate drift).
   - Start ducking/crossfading live game audio down over `0.0s → 5.0s` (matching the MP3's built-in 5s quadratic fade-in).
   - Clear on-screen annotations/captions and disable or pause the auto-camera director so scripted camera motion owns `cam.x`, `cam.y`, and `cam.zoom`.
2. **During the Track**:
   - **Timelapse variants (`epoch_gyre`, `tectonic_pulse`)**:
     - Over bars `0 → 4` (`~15.2–15.8s`), ease `cam.x, cam.y` smoothly toward world center `(W/2, H/2)` and ease `cam.zoom` in log-space from current zoom down to `1.0`.
     - Hold static full-world framing (`cam.zoom = 1.0`) from bar `4` through the entire speed ramp (`1x → 2x → 4x → 8x → 16x → 32x → 16x → 8x → 4x → 2x → 1x`). Keeping the camera still at `1.0` lets the viewer read macro-scale wave patterns, blooms, and extinctions cleanly at `16x` and `32x`.
     - On the `1x` landing cue (bar `66` in `epoch_gyre`, bar `68` in `tectonic_pulse`), pick a lively target coordinate and ease `cam.zoom` back from `1.0` to normal mid viewing zoom over 4 bars (`~15.4–16.3s`).
   - **Slow-Motion Pan variants (`amber_suspension`, `abyssal_ballet`)**:
     - Keep the camera **continuously panning** for the entire track along a gently curving path across the toroidal world (e.g., slow sine-modulated heading drift or soft steering toward nearby living density so the lens never lingers over empty water).
     - **Scale pan velocity inversely with zoom** (`worldSpeed = screenPxPerSec / (fitPPU * cam.zoom)`) so apparent motion across the screen stays calm and liquid during `close` zooms instead of streaking past individual cells.
     - Ease `cam.zoom` in log-space between your chosen **mid zoom** and **close zoom** strictly across the 2-bar or 4-bar glide windows listed in the tables below, holding steady zoom between glides so each zoom level breathes with the orchestration (`Close` = intimate felt piano/glass, `Mid` = wide ocean wave + stereo strings).
3. **At the Final Restore Cue & Outro (`last 8s`)**:
   - Restore annotations/captions and hand camera control smoothly back to the auto-camera director on the final restore cue (`2:54.86` / `3:03.64` / `2:37.09` / `2:46.74`).
   - Crossfade live game audio back up across the final **8.0s** (`total - 8.0 → total`), matching the MP3's built-in 8s quadratic fade-out.
   - Ensure speed is back at `1x` before handoff (all tracks return to `1x` ~30s before the end).

### 3. Minimal Cue-Runner Pattern (Using `timesheets.json`)

```js
// Load exact bar-locked cues emitted by render.mjs --timesheets (or timesheets.json)
const sheet = timesheets.find((s) => s.name === 'epoch_gyre');
const smoothstep = (x) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
const lerpLogZoom = (z0, z1, u) => z0 * Math.pow(z1 / z0, smoothstep(u));

let lastSpeed = null;
function onFrame(t) { // t = seconds elapsed since interlude MP3 started
  const cue = sheet.cues.find((c) => t >= c.tStart && t < c.tEnd) || sheet.cues.at(-1);
  if (cue && cue.speed !== lastSpeed) {
    lastSpeed = cue.speed;
    setSpeed(cue.speed); // exact bar-downbeat gear shift
  }
  // Drive camera zoom/pan interpolation from t against cue.tStart .. cue.tEnd
}
```

### 4. Audio Muxing / Live Playback Alignment
- **Offline post-mux (recommended for frame-accurate recordings)**: Record the 1-hour video and log the exact video timestamp `T0` where each interlude choreography starts; in the final ffmpeg audio mix, delay each interlude MP3 by `T0` (`adelay`) and duck the game audio track over `[T0, T0 + 5]` (down) and `[T0 + total - 8, T0 + total]` (back up).
- **Live playback during recording**: Start the MP3 at `T0` and read `audioEl.currentTime` directly as `t` in `onFrame(t)` so camera/speed cues stay phase-locked to the audio clock even if frame pacing varies slightly.

---

## 1A. `epoch_gyre` — Epoch Gyre (Solar Timelapse)

- **Choreography**: Full-world overview (`cam.zoom = 1.0`), speed ramp `1x → 2x → 4x → 8x → 16x → 32x → 16x → 8x → 4x → 2x → 1x`
- **Total Duration**: `3:11.55` (`191.55s`) — Audio fade-in `0:00.00–0:05.00`, fade-out `3:03.55–3:11.55`
- **32x Climax Hold**: `27.43s` (`1:21.71–1:49.15`) with a key lift from D Mixolydian → E Lydian right on the `32x` downbeat

| Timecode | Seconds | Dur | Bar | Speed | Camera / Zoom Control | Annotations | Musical Landmark |
|---|---:|---:|---:|---:|---|---|---|
| `0:00.50–0:15.70` | `0.50–15.70` | `15.20s` | `0–4` | **1x** | Smoothly zoom out (`log-zoom` ease) to `cam.zoom = 1.0` centered on the world | **Clear at `0:00.50`** | Ocean wave fade-in, deep sub, rising halo chord |
| `0:15.70–0:23.02` | `15.70–23.02` | `7.32s` | `4–6` | **1x** | Hold `cam.zoom = 1.0` (static panoramic stillness) | Hidden | Solo felt piano & glass establish gyre motif |
| `0:23.02–0:36.00` | `23.02–36.00` | `12.98s` | `6–10` | **2x** | Hold `cam.zoom = 1.0` | Hidden | **Gear 2x**: wake sweep, warm strings & quarter-note piano (`72→76 BPM`) |
| `0:36.00–0:52.37` | `36.00–52.37` | `16.37s` | `10–16` | **4x** | Hold `cam.zoom = 1.0` | Hidden | **Gear 4x**: `aboom`, hydrophone kick, `psub` & 3-against-4 tine ripples (`86→90 BPM`) |
| `0:52.37–1:06.10` | `52.37–66.10` | `13.72s` | `16–22` | **8x** | Hold `cam.zoom = 1.0` | Hidden | **Gear 8x**: driving pulse, cilia brush & singing piano/bell melody (`102→108 BPM`) |
| `1:06.10–1:21.71` | `66.10–81.71` | `15.62s` | `22–30` | **16x** | Hold `cam.zoom = 1.0` | Hidden | **Gear 16x**: shimmering 8th-note cascades; 2-bar riser starts at `1:17.89` (bar 28) (`120→126 BPM`) |
| `1:21.71–1:35.55` | `81.71–95.55` | `13.84s` | `30–38` | **32x** | Hold `cam.zoom = 1.0` (climax Part 1) | Hidden | **32x APEX**: key lift D→E Lydian! Deep `aboom` + sparkle burst, 4-on-floor pulse (`138→140 BPM`) |
| `1:35.55–1:49.15` | `95.55–109.15` | `13.60s` | `38–46` | **32x** | Hold `cam.zoom = 1.0` (climax Part 2) | Hidden | **32x SOAR**: ocean wave + high crystal chime crown & `#11` Lydian lift (`140→142 BPM`) |
| `1:49.15–2:00.95` | `109.15–120.95` | `11.81s` | `46–52` | **16x** | Hold `cam.zoom = 1.0` | Hidden | **Downshift 16x**: 4-on-floor & brush relax into gliding bells (`126→118 BPM`) |
| `2:00.95–2:14.93` | `120.95–134.93` | `13.98s` | `52–58` | **8x** | Hold `cam.zoom = 1.0` | Hidden | **Downshift 8x**: `psub` yields to warm sub swell & glowing strings (`106→100 BPM`) |
| `2:14.93–2:26.10` | `134.93–146.10` | `11.16s` | `58–62` | **4x** | Hold `cam.zoom = 1.0` | Hidden | **Downshift 4x**: wave exhale, kick exits — pure weightless piano & plucks (`88→84 BPM`) |
| `2:26.10–2:39.43` | `146.10–159.43` | `13.33s` | `62–66` | **2x** | Hold `cam.zoom = 1.0` | Hidden | **Downshift 2x**: spacious reflective bells & glass over slowing currents (`74→70 BPM`) |
| `2:39.43–2:54.86` | `159.43–174.86` | `15.43s` | `66–70` | **1x** | Smoothly zoom in (`1.0 → normal mid zoom`) toward an active region | Hidden | **Landing 1x**: warm ocean wave & sustained E Lydian halo exhale (`64→60 BPM`) |
| `2:54.86–3:11.55` | `174.86–191.55` | `16.69s` | `70–end` | **1x** | Resume normal camera / auto-director drift | **Restore at `2:54.86`** | Final felt piano & chime notes dissolve into 8s fade-out (`3:03.55–3:11.55`) |

---

## 1B. `tectonic_pulse` — Tectonic Pulse (Deep-Time Currents)

- **Choreography**: Full-world overview (`cam.zoom = 1.0`), speed ramp `1x → 2x → 4x → 8x → 16x → 32x → 16x → 8x → 4x → 2x → 1x`
- **Total Duration**: `3:20.65` (`200.65s`) — Audio fade-in `0:00.00–0:05.00`, fade-out `3:12.65–3:20.65`
- **32x Climax Hold**: `31.74s` (`1:24.08–1:55.82`) split into **two dramatic acts**: Act I (`14.22s`) storms in intense C Dorian with frayed halo tension; Act II (`17.52s`) breaks open into radiant Eb Lydian at `1:38.30` while still running at `32x`!

| Timecode | Seconds | Dur | Bar | Speed | Camera / Zoom Control | Annotations | Musical Landmark |
|---|---:|---:|---:|---:|---|---|---|
| `0:00.50–0:16.35` | `0.50–16.35` | `15.85s` | `0–4` | **1x** | Smoothly zoom out (`log-zoom` ease) to `cam.zoom = 1.0` centered on the world | **Clear at `0:00.50`** | Abyssal swell, mineral chimes & soft framboid crumble (`60→62 BPM`) |
| `0:16.35–0:24.11` | `16.35–24.11` | `7.77s` | `4–6` | **1x** | Hold `cam.zoom = 1.0` (static panoramic stillness) | Hidden | Felt piano & hollow breath frame the full basin at 1x |
| `0:24.11–0:37.46` | `24.11–37.46` | `13.34s` | `6–10` | **2x** | Hold `cam.zoom = 1.0` | Hidden | **Gear 2x**: ocean wave, warm vibe chords & subtle sub pulse (`70→74 BPM`) |
| `0:37.46–0:54.21` | `37.46–54.21` | `16.75s` | `10–16` | **4x** | Hold `cam.zoom = 1.0` | Hidden | **Gear 4x**: Deepchord heartbeat kick & wooden marimba 3-against-4 (`84→88 BPM`) |
| `0:54.21–1:08.20` | `54.21–68.20` | `13.99s` | `16–22` | **8x** | Hold `cam.zoom = 1.0` | Hidden | **Gear 8x**: `psub` bassline, cilia brush & rising halo grit (`100→106 BPM`) |
| `1:08.20–1:24.08` | `68.20–84.08` | `15.88s` | `22–30` | **16x** | Hold `cam.zoom = 1.0` | Hidden | **Gear 16x**: urgent tectonic drive; 2-bar riser starts at `1:20.19` (bar 28) (`118→124 BPM`) |
| `1:24.08–1:38.30` | `84.08–98.30` | `14.22s` | `30–38` | **32x** | Hold `cam.zoom = 1.0` (climax Act I) | Hidden | **32x ACT I (Storm)**: C Dorian tempest, frayed halo, FM sparks; riser at `1:34.77` (`134→136 BPM`) |
| `1:38.30–1:55.82` | `98.30–115.82` | `17.52s` | `38–48` | **32x** | Hold `cam.zoom = 1.0` (climax Act II) | Hidden | **32x ACT II (Sky Opens)**: Eb Lydian modulation! Huge `aboom` + sparkle + cathedral choir (`136→138 BPM`) |
| `1:55.82–2:07.92` | `115.82–127.92` | `12.10s` | `48–54` | **16x** | Hold `cam.zoom = 1.0` | Hidden | **Downshift 16x**: radiant Eb Lydian coasting, 4-on-floor relaxes (`122→116 BPM`) |
| `2:07.92–2:22.18` | `127.92–142.18` | `14.26s` | `54–60` | **8x** | Hold `cam.zoom = 1.0` | Hidden | **Downshift 8x**: warm sub swell, glowing strings & swaying vibe (`104→98 BPM`) |
| `2:22.18–2:33.61` | `142.18–153.61` | `11.43s` | `60–64` | **4x** | Hold `cam.zoom = 1.0` | Hidden | **Downshift 4x**: wave exhale, heartbeat exits — piano & wood ripples (`86→82 BPM`) |
| `2:33.61–2:47.32` | `153.61–167.32` | `13.71s` | `64–68` | **2x** | Hold `cam.zoom = 1.0` | Hidden | **Downshift 2x**: resonant mineral chimes & glass over slowing water (`72→68 BPM`) |
| `2:47.32–3:03.64` | `167.32–183.64` | `16.32s` | `68–72` | **1x** | Smoothly zoom in (`1.0 → normal mid zoom`) toward an active region | Hidden | **Landing 1x**: warm wave exhale & sustained Eb Lydian halo (`60→57 BPM`) |
| `3:03.64–3:20.65` | `183.64–200.65` | `17.01s` | `72–end` | **1x** | Resume normal camera / auto-director drift | **Restore at `3:03.64`** | Final piano & mineral chimes dissolve into 8s fade-out (`3:12.65–3:20.65`) |

---

## 2A. `amber_suspension` — Amber Suspension (Sunlit Slow Drift)

- **Choreography**: Continuous slow world pan throughout the entire track, alternating smoothly between **mid zoom** and **close zoom** while ramping speed `1x → 0.5x → 0.25x (94.37s hold) → 0.5x → 1x`
- **Total Duration**: `2:54.56` (`174.56s`) — Audio fade-in `0:00.00–0:05.00`, fade-out `2:46.56–2:54.56`
- **0.25x Extended Hold**: `94.37s` (`0:33.52–2:07.89`) structured into **4 bar-locked zoom breathing phrases** (Close A → Mid A → Close B [key lift to G Lydian!] → Mid B [sunlit zenith])
- **Pan Tip**: Keep the pan velocity gentle and continuous (slowing panning angular/world-unit rate slightly during `close` zooms so cells don't streak across the lens, and gently widening across colonies during `mid` zooms).

| Timecode | Seconds | Dur | Bar | Speed | Zoom Choreography (Continuous Pan Throughout) | Annotations | Musical Landmark |
|---|---:|---:|---:|---:|---|---|---|
| `0:00.50–0:15.74` | `0.50–15.74` | `15.24s` | `0–4` | **1x** | Hold **mid zoom**; begin continuous slow pan across sunlit world | **Clear at `0:00.50`** | Golden F Maj6 fade-in, warm halo & gentle swaying vibe (`64→62 BPM`) |
| `0:15.74–0:33.52` | `15.74–33.52` | `17.78s` | `4–8` | **0.5x** | Smooth 4-bar glide **mid → close zoom** (arriving close at `0:33.52`) | Hidden | **Slowdown 0.5x**: tempo melts `56→52 BPM`, breath & wake sweep |
| `0:33.52–0:54.39` | `33.52–54.39` | `20.87s` | `8–12` | **0.25x** | Hold **close zoom** (microscopic intimacy alongside slow-mo cells) | Hidden | **0.25x Close A**: strings pull back — intimate felt piano, breath & micro-vibes (`46 BPM`) |
| `0:54.39–1:04.82` | `54.39–64.82` | `10.43s` | `12–14` | **0.25x** | Smooth 2-bar glide **close → mid zoom** | Hidden | **0.25x Mid A (open)**: ocean wave swells wide stereo strings & halo |
| `1:04.82–1:20.47` | `64.82–80.47` | `15.65s` | `14–17` | **0.25x** | Hold **mid zoom** (drifting over glowing colonies in ultra-slow-mo) | Hidden | **0.25x Mid A (hold)**: lush F Maj6 panoramic strings, bells & glass canon (`46 BPM`) |
| `1:20.47–1:31.14` | `80.47–91.14` | `10.67s` | `17–19` | **0.25x** | Smooth 2-bar glide **mid → close zoom** | Hidden | **0.25x Close B (dive)**: **KEY LIFT F Maj6 → G Lydian!** Shimmering sparkle burst (`45 BPM`) |
| `1:31.14–1:41.81` | `91.14–101.81` | `10.67s` | `19–21` | **0.25x** | Hold **close zoom** (intimate luminous close-up heart) | Hidden | **0.25x Close B (hold)**: delicate felt piano, glass & crystal chimes |
| `1:41.81–1:52.24` | `101.81–112.24` | `10.43s` | `21–23` | **0.25x** | Smooth 2-bar glide **close → mid zoom** | Hidden | **0.25x Mid B (open)**: bright ocean wave + sparkle opens sunlit cathedral |
| `1:52.24–2:07.89` | `112.24–127.89` | `15.65s` | `23–26` | **0.25x** | Hold **mid zoom** (soaring ultra-slow-mo sunlit panorama) | Hidden | **0.25x Mid B (zenith)**: full G Lydian choir strings, glass & chime crown (`46 BPM`) |
| `2:07.89–2:16.94` | `127.89–136.94` | `9.05s` | `26–28` | **0.5x** | Gentle breath dip **mid → close-mid zoom** | Hidden | **Wake 0.5x**: tempo rises `52→55 BPM`, rippling plucks & piano return |
| `2:16.94–2:25.39` | `136.94–145.39` | `8.45s` | `28–30` | **0.5x** | Gentle rise **close-mid → mid zoom** | Hidden | **Wake 0.5x (lift)**: flowing bells & strings rising `55→58 BPM` |
| `2:25.39–2:37.09` | `145.39–157.09` | `11.71s` | `30–33` | **1x** | Hold natural **mid zoom**; ease pan velocity gently | Hidden | **Return 1x**: warm ocean wave, soft sub & glowing G Lydian halo (`62→60 BPM`) |
| `2:37.09–2:54.56` | `157.09–174.56` | `17.47s` | `33–end` | **1x** | Resume normal viewing / auto-director drift | **Restore at `2:37.09`** | Final piano, bells & chimes dissolve into 8s fade-out (`2:46.56–2:54.56`) |

---

## 2B. `abyssal_ballet` — Abyssal Ballet (Nocturnal Slow Drift)

- **Choreography**: Continuous slow world pan throughout the entire track, alternating smoothly between **mid zoom** and **close zoom** while ramping speed `1x → 0.5x → 0.25x (102.14s hold) → 0.5x → 1x`
- **Total Duration**: `3:04.47` (`184.47s`) — Audio fade-in `0:00.00–0:05.00`, fade-out `2:56.47–3:04.47`
- **0.25x Extended Hold**: `102.14s` (`0:34.70–2:16.84`) structured into **4 bar-locked zoom breathing phrases** (Close A [deep 27s darkfield immersion] → Mid A [A Dorian bloom] → Close B [modulation to C Lydian!] → Mid B [pelagic cathedral zenith])

| Timecode | Seconds | Dur | Bar | Speed | Zoom Choreography (Continuous Pan Throughout) | Annotations | Musical Landmark |
|---|---:|---:|---:|---:|---|---|---|
| `0:00.50–0:16.24` | `0.50–16.24` | `15.74s` | `0–4` | **1x** | Hold **mid zoom**; begin continuous slow nocturnal pan | **Clear at `0:00.50`** | Velvet A Aeolian fade-in, low sub, hollow breath & chimes (`62→60 BPM`) |
| `0:16.24–0:34.70` | `16.24–34.70` | `18.46s` | `4–8` | **0.5x** | Smooth 4-bar glide **mid → close zoom** (arriving close at `0:34.70`) | Hidden | **Slowdown 0.5x**: tempo melts `54→50 BPM`, glass fifths & hydrophone drops |
| `0:34.70–1:01.97` | `34.70–61.97` | `27.27s` | `8–13` | **0.25x** | Hold **close zoom** (deep weightless darkfield microscopy) | Hidden | **0.25x Close A**: suspended stillness — glass, hollow breath, sparse felt piano & drops (`44 BPM`) |
| `1:01.97–1:12.64` | `61.97–72.64` | `10.67s` | `13–15` | **0.25x** | Smooth 2-bar glide **close → mid zoom** | Hidden | **0.25x Mid A (open)**: darkfield wave opens wide A Dorian strings & halo (`45 BPM`) |
| `1:12.64–1:28.64` | `72.64–88.64` | `16.00s` | `15–18` | **0.25x** | Hold **mid zoom** (drifting over glowing darkfield formations) | Hidden | **0.25x Mid A (hold)**: vast nocturnal strings, stereo wake & glass canon |
| `1:28.64–1:39.55` | `88.64–99.55` | `10.91s` | `18–20` | **0.25x** | Smooth 2-bar glide **mid → close zoom** | Hidden | **0.25x Close B (dive)**: **MODULATION A → C Lydian!** Bioluminescent sparkle burst (`44 BPM`) |
| `1:39.55–1:50.46` | `99.55–110.46` | `10.91s` | `20–22` | **0.25x** | Hold **close zoom** (intimate bioluminescent close-up) | Hidden | **0.25x Close B (hold)**: shimmering intimate bells, felt piano & vitreous chimes |
| `1:50.46–2:01.09` | `110.46–121.09` | `10.63s` | `22–24` | **0.25x** | Smooth 2-bar glide **close → mid zoom** | Hidden | **0.25x Mid B (open)**: luminous ocean wave + sparkle opens pelagic cathedral (`45→46 BPM`) |
| `2:01.09–2:16.84` | `121.09–136.84` | `15.75s` | `24–27` | **0.25x** | Hold **mid zoom** (expansive glowing darkfield zenith) | Hidden | **0.25x Mid B (zenith)**: full C Lydian choir strings, high glass & chime crown |
| `2:16.84–2:25.94` | `136.84–145.94` | `9.10s` | `27–29` | **0.5x** | Gentle breath dip **mid → close-mid zoom** | Hidden | **Wake 0.5x**: tempo rises `52→54 BPM`, tine/pluck ripples & piano return |
| `2:25.94–2:34.64` | `145.94–154.64` | `8.70s` | `29–31` | **0.5x** | Gentle rise **close-mid → mid zoom** | Hidden | **Wake 0.5x (lift)**: strings & warm halo lifting `54→56 BPM` |
| `2:34.64–2:46.74` | `154.64–166.74` | `12.10s` | `31–34` | **1x** | Hold natural **mid zoom**; ease pan velocity gently | Hidden | **Return 1x**: ocean wave, warm sub & sustained C Lydian halo exhale (`60→59 BPM`) |
| `2:46.74–3:04.47` | `166.74–184.47` | `17.73s` | `34–end` | **1x** | Resume normal viewing / auto-director drift | **Restore at `2:46.74`** | Final felt piano, bells & chimes dissolve into 8s fade-out (`2:56.47–3:04.47`) |
