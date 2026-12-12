# Darkfield Microscopy Rendering Study (2026-11-29)

> **Archived.** A dated study (2026-11-29) of the rendering experiments behind the darkfield look, kept as a record. It does not describe the code as it is now: how cells are drawn today is in [docs/look.md](../look.md), Cells.

This document records the neural rendering and physical darkfield optics exploration conducted across the Fable/Opus sessions (`neural`, `neural-train`, `neural-light`) and the `neural-gemini` progression (`v1`–`v11`), what failed or proved unnecessary, and the final unified native WGSL shader landed on `main`.

---

## 1. Goal

Push Tidemote's visuals toward authentic high-NA darkfield microscopy photographs—translucent fluid interiors, diverse organic species morphologies, live cellular events (phagocytosis/digestion, light absorption, thermal torpor, dormancy/cysts, wounds, birth, death, bonded cytoplasmic streaming), and cohesive non-living matter (silt, husks, stone)—without sacrificing Tidemote's real-time WebGPU performance budget or introducing extra runtime downloads.

---

## 2. What We Tried (and What We Learned)

### A. Fable & Opus Research Tracks (`neural`, `neural-train`, `neural-light`)

1. **Learned Full-Frame Neural Post-Passes (`src/neural.js`, `tools/neural/`)**
   - Built a general WebGPU post-processing runner supporting learned 2D CNN residuals, bilateral-grid color transforms, guide buffers (per-pixel cell frame `(r, g)`, seed, radius, genome traits, state, phase, strands, fields), and multi-tier quality budgets.
   - **What worked:** Proved that cell-frame guide coordinates let a post-pass track moving/rotating cells cleanly without temporal swimming, and established strict leak checks (zero detail leaking onto water outside living silhouettes) and cross-zoom parity tooling.
   - **Why we moved past learned CNNs:** Small learned decoders either softened/crumpled fine micro-granules at mid zooms or added >1 ms of full-screen multi-pass bandwidth while failing to reproduce the sub-pixel heavy-tailed sparkle of real micrographs.

2. **Real Micrograph Tile Extraction & SD 1.5 LoRA (`realtiles.py`, `lora.py`, `LOOK.md`)**
   - Cut single-organism interior tiles from real darkfield photographs into conformed unit-disc layers (gain, mid structure, sparkle, chroma) and explored SD 1.5 LoRA adapters for organic variety.
   - **Key finding (`LOOK.md`):** Mipmapped texture tiles lose 31–77% of real darkfield micro-sparkle on round-trip resampling because granules sit at the optical resolution limit. Procedural scatterers are strictly superior for resolution-limit sparkle.

3. **Empirical Micrograph Statistics (`realstats.py`, `REALSTATS.md`)**
   - Measured 19 sharp real darkfield organisms across granule density vs. radius (`rho`), size distribution, heavy brightness tail (`v^10`), pair correlation (`g(r) ≈ 1.06`), patchiness (`~0.22 R` clumps), membrane radial profile, perimeter rim variation (`CV ~ 0.33`), vacuoles, and chroma.
   - **Key takeaway:** Real darkfield interiors are driven by world-unit (not cell-radius-relative) Poisson-clumped scatterers, heavy brightness tails (many dim granules, a few near-white specular pearls), dark translucent vacuoles (`~0.45×` body level), and strong trophic/structural species differentiation.

4. **Physical Optical Darkfield Simulator (`darkfield.py`, `DARKFIELD.md`: `D8 → D9 → D10 → D10b → D10c → D11`)**
   - Simulated oblique darkfield image formation (phase/amplitude specimen pass + 4 tilted Gaussian pupils at `k = 0.36 cyc/px`, `σ = 1.0 px`) and iterated directly against `REALSTATS`:
     - **`D8`/`D9`:** Clumps, cortical crowding, vacuole exclusion, size-dependent Rayleigh/Mie color (fine cyan-white, large gold), slow flow jitter.
     - **`D10`–`D10c`:** Removed stretched grains, moved granule spacing/size to world units (`R0 = 0.08`) with Poisson-random merged LOD (fixing grid regularity `g(r)` from `0.59 → 1.06`), pigment-preserving red channel, and perimeter rim noise (`CV ~ 0.33`).
     - **`D11`:** Bold species characters (producer regular chartreuse plastids, predator sparse dark-glass cavities with `5×` tail stars, grazer dense cream sparkle, scavenger coarse amber clumps, testate dark-middle / bright-encrusted rim shell), doubled state ranges (fullness, newborn, dying), darker vacuoles that swell when starving or dying, and type-tinted scattering.
   - **Why we didn't ship the 8-blur-pass pupil:** Full-resolution 8-pass separable complex blur (`~0.6–1.0 ms` on top of the scene pass) was unnecessary once the optical findings (`D11` scatterers, vacuoles, species traits, bilayer phase trough, and oblique condenser dispersion) were folded directly into `DRAW_WGSL`.

5. **Procedural Living Interior Layer (`alive2.py`, `ALIVE.md`)**
   - Replaced learned motion decoders with an explicit biological animation layer: zero-slip inward radial swirl `ang ∝ (1 - rho)` slowed by cold/torpor/death, metabolic breathing, bite shock shiver + rim flash, fed/starving organelle scaling, growing young newborn nucleus, and gradual dying desaturation.
   - **Directly adopted** into our final native shader.

---

### B. `neural-gemini` Neural-to-Procedural Progression (`v1` → `v11`)

1. **`v1`–`v4b` (Fused Masked Darkfield MLP + Multi-Channel Organelle Atlases)**
   - Trained a compact fused WGSL MLP (`36 → 24 → 24 → 6` SiLU) reading two animated 4-channel organelle atlas textures + guide/state/field tensors, plus a separate bond-streaming MLP (`12 → 16 → 6`).
   - **Issues solved along the way:** Polar coordinates caused stretched radial pinwheel streaks on lobed/3-armed cells (`v4b` switched to isotropic cell-frame coordinates + exact `edgeDepth` + two-layer curl-flow parallax cyclosis).

2. **`v5`–`v6` (Organic Events, Exact-Silhouette Bonds, Hybrid Species Micro-Scatterers)**
   - Replaced synthetic circular digestion rings with organic internal globules, moved bond streaming onto exact rendered filament silhouettes (eliminating rectangular bond borders), integrated `D8`/`D9` micro-granule species variants, and added whole-scene stone/silt/husk optics.
   - **Performance baseline (`will2.bin`, 1080p):** `~2.96 ms` total frame time (`+1.38 ms` over `main`'s `1.57 ms`) due to the extra full-screen guide/neural passes and MLP evaluation.

3. **`v7` (Zero-MLP Direct Procedural Post-Pass)**
   - Replaced both MLPs directly with analytical darkfield shading + `D10b` Poisson scatterers in the post-pass, cutting overhead from `+1.38 ms` to `+0.85 ms` (`~2.42 ms` total) with zero visual loss—proving a live neural network was not needed.

4. **`v8`–`v11` (Graduation into Unified Native `Cell insides` in `DRAW_WGSL`)**
   - Eliminated the separate `#neural=` post-pass, `.bin` weight downloads, extra render targets, and duplicate UI toggle—folding every winning visual effect directly into `cellColor()`, `huskLight()`, `matterColor()`, `fsBridge()`, `boulder()`, and `underCells()` under the single existing `Settings → Display → Cells → Cell insides` toggle.
   - Retired the legacy `organDirs` compute pass (`cpOrgans`, `b.organDir`, `b.tubeOrgans`, `b.studioOrgans`) and the old `ORGANS` white-ring circles and `grainSlot` lattice, simplifying both `Engine` and `studioPortrait` (2 pipelines instead of 3).

---

### C. Dead Ends & Visual Pitfalls Ruled Out

| Approach / Artifact | What went wrong | Resolution |
|---|---|---|
| Polar `(rho, theta)` interior UVs (`v1`–`v4`) | Stretched radial lines & pinwheel glitches on lobed/multi-armed cells | Isotropic cell-frame coordinates (`gq`) rotated by cell seed with zero-slip `(1 - rho)` swirl |
| Hardcoded circular `ORGANS` rings & yellow digestion oval | Looked cartoony / HUD-like next to realistic interiors | Removed `ORGANS` entirely; replaced digestion with two-phase organic phagocytosis in cell-harmonic colors |
| Rectangular bond-quad streaming (`v2`–`v4`) | Visible box borders overlapping adjacent bonds & cells | Stream directly inside `fsBridge` strictly on rendered filament pixels (`vis > 0.002`) |
| Post-pass silt/husk gradients on `tIn` + `compBend` | Double offset outlines on silt/husks and ghost smudges over stone | Native `matterColor()` / `huskLight()` optics + full stone occlusion in `underCells()` (`1 - min(1, t.a)`) |
| Periodic tiled water motes (`tAtl1`) | Visible repeating grid of faint dots on empty water | Removed completely; kept clean darkfield water |
| 3×3 nested scatterer loops inside `cellColor` | Severe register spill (`2.02–2.75 ms` at `z=777`) | O(1) dual-rotated 1-cell lattices (`0°` and `37° + (0.37, 0.61)`) + 1-hash early rejection |
| 2×2 Voronoi ER/foam web (`v9` draft) | Clipped line segments and bright "cracked-mud" look | 100% continuous two-layer curl-warped ridged/foamy noise (`dfOrganicFlow`) |
| Circular darkfield sphere inclusions (`v9` draft) | Read as stamped polka-dots / bright rings on dark cells | Soft domain-warped irregular lobes (`dfOrgLobes`) with one-sided lit crescents & selective pinpoint glints |
| Medium-scale white stone noise (`v8` `wp * 42`) | Distracting white mottling on stone grains | Replaced with faint mineral-colored micro-sheen (`wp * 135`, `0.07` gain, cached at `0.00 ms` steady-state) |
| Per-pixel `waterTempAt` / `sunAt` + 11× PCG noise (`v9b`) | Heavy ALU + 4 `heatField` reads per pixel (`2.75 ms` at `z=777`) | Vertex-hoisted `o.tile.zw` + 16 KB 64×64 seamless RGBA8 noise+gradient texture (`makeNoiseTex`) |

---

## 3. Final Unified Shader Architecture (`main`)

All effects live natively in `src/shaders.js`, supported by a single 16 KB precomputed seamless 64×64 RGBA8 texture (`makeNoiseTex` in `src/engine.js`, shared by `Engine` and `src/studiorender.js`):

- **64×64 Hardware Noise + Analytical Gradient Texture (`noiseTex`, bindings 29/30):**
  Packs tileable low-frequency noise `N1` (`R`), its exact wrapped 2D gradient `(dN1/dx, dN1/dy)` (`G, B`), and an independent higher-frequency octave `N2` (`A`). A single 1-cycle hardware-bilinear `textureSampleLevel` fetch (`dfNoise4`) provides clumping, curl warp, and 3D oblique internal relief (`-dot(grad, lightRot)`) with zero extra taps.
- **Vertex-Hoisted Environment Reads (`vsPoint` → `o.tile.zw`):**
  Thermal torpor (`waterTempAt`) and photosynthetic sunlight (`sunAt`) are computed once per cell in `vsPoint` instead of per fragment pixel.
- **High-NA Darkfield Bilayer Cell Membranes (`cellColor`):**
  Rim-gated (`abs(sd) < 0.13`) organic perimeter modulation with subtle living ripple, species-authentic stiffness (gossamer pellicle on naked ciliates/amoebae, crisp translucent double-bevel wall on photosynthetic algae, textured shell on calcifiers/cysts), oblique condenser grazing highlight (`TO_LIGHT`), hair-thin optical phase-cancellation trough, chromatic rim dispersion (`rimPrism`), and a soft ruffled inner ectoplasm veil seamlessly fusing the edge into the fluid interior. Energy-balanced (`take`) so integrated light holds within ±15% across `3 → 8 → 18 → 60 px` LOD transitions (`test/render.test.mjs`).
- **Living Two-Layer Parallax Fluid Cyclosis:**
  Every cell animates two counter-flowing internal depth layers (`qDeep` with `ALIVE.md`'s zero-slip `(1 - rho)` swirl + `+lightRot` condenser parallax; `qCort` counter-streaming with `-lightRot` parallax), metabolic breathing, bite shock-shiver, and zero-trig triangle-wave Brownian granule simmer + subtle jewel twinkle—automatically slowed by cold/torpor, dormancy, and death.
- **7 Distinct Organic Species Interior Architectures + Per-Cell Variation:**
  Selected coherently per species (`g.serial`) weighted by `photo`/`dFlesh`, with per-cell scale & richness variation:
  0. **Dense Granular Ciliate / Amoeba:** Full `D11` dual-layer world-unit Poisson micro-scatterers & dark translucent vacuoles.
  1. **Sparkling Crystalline Jewel:** Restores `main`'s signature high-contrast cyan/gold twinkling inclusions inside velvety dark glass.
  2. **Luminous Plastid / Algal Colony:** Counter-flowing domain-warped chloroplast lobes with one-sided lit crescents.
  3. **Translucent Lipid-Droplet Clusters:** Clustered dark-bellied oil inclusions with selective warm pinpoint glints.
  4. **Silky Curved Endoplasmic Reticulum:** Continuous two-layer curl-warped ridged protoplasmic strands and soft knots.
  5. **Deep Hyaline Liquid-Glass Jelly:** Velvety dark-gem cavity, counter-drifting nebula veils, and high-tail diamond star specks.
  6. **Soft Organic Alveolar Foam:** Continuous warped dark translucent pockets separated by luminous foamy septa.
- **Biological Traits (`D11`) & 8 Live Cell Events:**
  - *Trophic/structural characters:* Producer, predator, grazer, scavenger, and testate density/tail/clump/vacuole profiles and chroma-safe type tints (scaled by cell saturation so grey species stay pure neutral grey, verified by `test/studiorender.test.mjs`).
  - *Microscopic phagocytosis & lysosomal digestion:* Irregular warped dark phagosome pocket drifting inward with churning cell-harmonic prey/lysosome granules, then shrinking and dispersing into a swirling enzymatic micro-plume along `qCort`.
  - *Additional live states:* Sunlit chloroplast caustics, icy torpid frost sheen, dying clumping/blebs/desaturation, bite cortical shock + rim flash, newborn growing pale-cyan nucleus, dormant wavy double-wall cyst, and pulsing kin-wall plasmodesmata.
- **Mid-Level Zoom Retention (`3.5–24 px` radius):**
  Lowered `interiorFrom` (`12 → 6.5 px`), `PLAIN_UNTIL` (`32 → 24 px`), and `interiorLOD` (`12..26 → 5.5..16 px`), with a lightweight darkfield hollow-cavity + shimmer path down to `3.5 px` radius and fast single-layer LOD gating below `12–14 px` so mid-zoom views stay rich and glassy without slowing down.
- **Bonds, Silt, Husks, and Stone:**
  - *Bonds (`fsBridge`):* Exact-silhouette cytoplasmic streaming driven by real signed `p.energy - q.energy` flux using three incommensurate frequencies (warm/cool micro-motes, zero quad borders).
  - *Silt (`matterColor`) & Husks (`huskLight`):* Internal quartz/mica micro-grain, oblique crystalline edge diffraction, chitinous rim diffraction, crinkled skin micro-fibers, and full solid occlusion over stone (`underCells`: `1 - min(1, t.a)`; `fsStoneLit` keeps matter sharp in focus over stone piles).
  - *Stone (`boulder`):* Clean natural mineral surfaces with a very faint cached mineral-tinted micro-sheen (`0.00 ms` steady-state).

---

## 4. Verified Performance (1920×1080 Chrome WebGPU, `will2.bin`, `high` / `scale=1`)

| Build | Close-up (`z=777`) | Mid-zoom (`z=260`) | Wide-mid (`z=95`) | Notes |
|---|---:|---:|---:|---|
| Previous `main` (`Cell insides` on) | `1.573 ms` | `1.376 ms` | `1.245 ms` | Legacy `grainSlot` + `ORGANS` |
| `v6` live neural MLP post-pass | `~2.96 ms` | — | — | `+1.38 ms` over previous `main` |
| `v7` zero-MLP procedural post-pass | `~2.42 ms` | — | — | `+0.85 ms` over previous `main` |
| `v9b` unified (before perf pass) | `2.753 ms` | `1.769 ms` | `1.442 ms` | Procedural 4-PCG noise + per-pixel `heatField` |
| **Final unified `main` (`v11`)** | **`1.835 ms`** | **`1.507 ms`** | **`1.245 ms`** | **`+0.26 ms` / `+0.13 ms` / `0.00 ms` vs previous `main`; `>1.1 ms` faster than neural `v6`; zero extra passes or downloads** |
