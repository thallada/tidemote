# The pool: geography and catastrophes (2026-10-22)

docs/next-level-2026-10-20.md §4.4 as a shallow pool under a microscope. The world is a puddle seen through
darkfield optics, so its catastrophes are a puddle's: it dries out and parts into pools, rain refills it, a storm
rings and stirs its surface, duckweed drifts onto it and shades what lies beneath. Each is a local rule acting on cells
(no census steers anything), rare, and announced.

## The floor and the water level

Each world has a floor (`src/geography.js`, `makeRelief`): a smooth torus-periodic height field on the binning
grid, a red sum of waves with wavelengths from about 10 to 70 world units, its coordinates warped so basins and
ridges are organic, stored as each grid cell's **quantile** (0 the deepest, 1 the highest). The climate sets a
water level `L` (Sim `pond.x`); the floor above it is dry, so the share `1 - L` of it is dry whatever the world's
size. The GPU reads the relief bilinearly from thermal block 1 (`pondWith`: depth `L - relief` and the slope);
the page draws it bicubically (`pondPost`), so the drawn edge is smooth and the simulated one lies within a
fraction of a unit of it.

What the water does where it is shallow or gone (all in `src/shaders.js`, tunables in `DEFAULT_K` from `pond`):

- **Currents** die away within `shoreCalm` of the edge and never cross it (`flowAt`): the edge is a wall to the
  water, and dry ground has none.
- **Stranded cells** (on dry ground) cannot swim, their motion dies at `dryDrag`, and the film of water pulls them
  back toward the edge (`meniscus`, fading over `filmR` units). A receding edge therefore sweeps cells along and
  piles them at the waterline. Beyond the film a stranded cell rests as a cyst (`dryCyst`, any guild: producers
  as spores) or dries out (`dryCost` a second). Cysts on dry ground lie still and do not wake.
- **Rain** (`pond.y`) wakes cysts in water `rainWake` times as fast: the resting bank hatches as the pool refills.
- **Grains and husks** on dry ground lie where they are; husks rot at `dryRot` of the rate. Near a receding edge
  the outflow that replaces evaporating water carries matter to the edge (`ringPull`), stranding grains in lines:
  the coffee-ring effect, which leaves tide lines on the mud.
- No light reaches a stranded cell; no life sparks from dry silt.

## Events (src/climate.js)

The climate draws an event about every `eventEvery` minutes (60; the first no sooner than `eventFirst`, 25),
drought, storm, duckweed or frost by `eventMix`; `eventPlan` ("drought@900,duckweed@2400") forces events for tests, and the page
console's `__tidemote.climate().force('drought')` starts one. Climate eras also set the water's resting level:
`lowEras` of them (17%, about one in six; at 35% runs of low eras left islands showing for an hour or more) stand
low (`lowLevel`, 96-99% of the floor wet; first 88-98%, which bared too much), showing sandbars and islands (moving
geography); between events the level eases to the era's through two lags, so it sets off gently and new islands grow
from nothing. The page reads the floor and the ice's order through a cubic B-spline
(`fieldPost`), never below the lowest cell around a point: a cubic through the cells dipped beside steep sides, and
ice showed at once over patches the simulation had not frozen.

- **Drought**: the water falls over `droughtFall` (5-8 min, warm and bright: +3°) until `droughtLow` (35-60%) of the
  floor is wet, the pool parting into separate pools; holds `droughtHold` (2.5-5 min), still sinking a little; then
  **rain** refills it over `droughtRefill` (1.5-2.5 min): clouds (light × 0.45), cold (−3°), rough water (currents
  × 2.2), raindrops, cysts hatching.
- **Storm** (`stormDur`, 4-7 min): clouds (light × 0.4), cold rain (the background drawn 0.3 of the way to the
  rain's 4°, never warmed: −3.6° from 16°, −7° from 28°, little in a cold era, so rain alone never freezes the pool;
  `STORM_COOL`, `RAIN_WATER` in `src/climate.js`), rough water (currents × 2.6), raindrops, the water a little higher.
- **Duckweed** (`duckDur`, 7-12 min): a colony of Lemna drifts onto the pool, turning slowly: a mother frond (half
  its length `duckLen`, 12-20% of the world's shorter side; 1-5 mm long at the page's sizes, as real fronds are) and
  one to three daughters budding from the pouches beside its node. It shades the water under it (light × 1 −
  `duckDark`, 75-92%), about as much of the pool as the leaf it replaced (a leaf of the same pool would have been
  wider than the pool; see the leaf rows of the round 1 table, which barely moved the pool). It drifts at `duckDrift` (0.0175-0.07
  units/s; first 0.01-0.04, which read as still).
- **Frost** (`frostGrow`, `frostHold`, `frostThaw`): a cold night (light × 0.4, the background water chilled to 0.5°
  whatever the era's warmth, `FROST_WATER` in `src/climate.js`, × `frostCold`) on a pool this thin freezes it
  in-plane. **Ice is the water's own phase** (`heatMain`, thermal block 3: each grid cell's frozen share): water
  below 0° freezes and ice above it melts, the cell held at 0° until the latent heat (`iceLatent`, degrees of the
  water's) is given up or taken in. Ice needs a nucleus to begin: open water supercools, to between 0.2° and 1° below
  0 by patches of the world's noise (`iceSupercool`), before it freezes by itself, unless ice is already in the cell,
  `iceSeed` of it lies in a neighbor (a crystal grows into supercooled water) or stone lies in it (grains nucleate
  it). Any water cold enough freezes, a cold storm's as a frost's, but it starts in places (stone, the coldest
  patches) and spreads from them rather than everywhere below 0 at once (`iceSupercool: [0, 0]` freezes everywhere at
  0°). Whatever froze it, whatever warms it thaws it: the warm stage melts a frost's
  ice as it melts the cold probe's, and the frost's night freezes the hole again once the stage lifts. The frost
  freezes the pool through its heat: its night (`weather.w`) draws the water (`frostRate`) below freezing where a
  second field (`makeIceOrder`, thermal block 2: grains spreading from the shallows and from their centers, meeting
  last along the zero lines of a random field) lies under the frost's share, colder the sooner the place freezes
  (`frostEdge`, `frostSpan`), and ice where it lies over the share above freezing, so it thaws; the open water it
  leaves to the night's background (drawn everywhere at `frostRate`, the water fell to near freezing within seconds
  of nightfall, before the old eased chill, and half again as many worlds collapsed: 5 of 12 against 2). The share
  grows until `frostMax` (60-85%) of the pool, holds, and thaws. With the defaults the ice reaches about the share
  (0.69-0.77 of the grid at 12 seeds, the share drawn 0.6-0.85) a little behind it, and the living follow the old
  frost's course (12 seeds × 20 min, frost at 5 min: 8.9k, 3.9k and 8.8k living at 450, 800 and 1200 s against
  9.2k, 3.9k and 8.3k; one world collapsed against two). The share is ranked, so a patch's radius goes as its square root: it is eased twice
  (growth and thaw), so every patch starts from nothing at no speed and gathers pace, and on the thaw shrinks back
  to nothing the same way (eased once, the first patches opened at speed and read as popping in). The ice follows
  as the water gives up its heat and takes it back, a little behind. Until 2026-11 the ice was the order field
  against the share itself, painted over the water whatever its temperature (the water under it 0.5°): nothing
  could thaw it but the frost's own clock. The ice's front is an edge like the water's (`pondWith` takes whichever
  is nearer, the ice's where half a cell is frozen): it pushes cells ahead of it, so what lives is packed into the
  veins of water left between the grains (brine channels), and cells caught in the ice rest as cysts or freeze;
  past the edge's film (`inIce`, a cell all but wholly frozen) what lies in it is frozen solid, carried by nothing
  and moved by nothing; silt and husks freeze where it finds them (carried to the front, as a drought's edge
  carries them, they gathered in strings down the valleys of the ice's order). Then it thaws. `heatMain` counts the
  cells holding ice each step (`ICE_N`, after the four blocks); at none, nothing else looks for ice.
- **Raindrops**: about one a second in full rain, each a ring wave (`dropSpeed` 7 units/s, `dropWidth`, `dropLife`)
  shoving the water outward as it passes (`flowAt`).

Sim uniforms grew to 384 bytes (`pond`, `weather`, `duck`, `duckB`, `drops`), the post uniforms likewise; thermal
grew a fourth block (the relief). Saves from before do not load.

## How it looks

Darkfield: the lamp's light reaches the objective only where something scatters it. A world unit is 59 µm (a cell of
size 1 is 10 µm; `UM_PER_UNIT`), so the pool is 6-25 mm across at the page's sizes and everything is drawn at that scale (all in `POST_WGSL`, observational).
The pool's looks (`poolOver`, shared by the main view and the loupe) are drawn from the world's own wrapped
coordinates, with noise that tiles the world (`vnoiseT`, `fbm3T`, `vborderT`: each lattice stretched a little so a
whole number of its cells spans the world), so the mud, its stains and the ice look the same wherever the view's
wrap puts them and show no seam at the world's edges. Raindrop ripples bend the view on open water only
(`waterRoom`); the light map shows the light as producers get it, clouds and duckweed's shade included.

- **Dry ground** (`dryGround`): the film of silt and clay the water left. Wet, water fills the spaces between its
  grains and it scatters little, dark and smooth; as it dries air takes their place and it pales to a grainy buff
  glow, patchily. Silt and fine sand show as points of light, rimmed where they are large enough to resolve (quartz
  pale, iron-stained grains ochre, organic flecks dark), with here and there a diatom's empty frustule (a glass boat
  with its central rib and fine ribs across). Drying, the film shrinks and cracks: a coarse network (cells ~7.5 units)
  opening first, then finer cracks through the driest plates. The cracks are dark gaps, nothing in them to scatter;
  each plate's broken rim is bright and curls up, its middle sagging a shade darker. Tide lines of fine matter lie
  along the floor's contours where the edge paused (a coffee ring), cut by the cracks. Only a drought bakes it so
  (the post uniform's `parch`, from `eventAt`: rising as its water falls, 1 through its hold and rain, fading over
  the two minutes after): the floor a low-water era bares stays a damp bar, dark and smooth with a gloss, its grains
  glistening out of the film and shallow puddles standing in its hollows, each rimmed by a fine bright waterline.
- **Rain on the mud** (`mudDrops`, the post uniform's `weather.w`: seconds since a drought's rain began): each drop
  lands as a low bead of water, its rim bright and uneven, and sinks in within a second, leaving a dark wet stain
  that creeps outward as the mud wicks the water in, its front darkest. Small drops (0.14-0.4 mm across) and larger
  ones (0.5-1.2 mm, drizzle and rain) arrive at random, more each second, and their stains merge until the mud is dark and wet before
  the water returns over it. Drawn only: the cells on the mud wake as before, when the water reaches them.
- **The water's edge**: an uneven bright contact line (the meniscus pins and slips on grains), its width and
  brightness varying along it, the curved surface rising to it scattering a narrowing glow on the water's side.
  Its wavering (`edgeSway`, in the simulation's stranding and the drawn edge alike) is three waves whose wave numbers
  are rounded to whole waves across the world (`swayK`), so the edge meets itself across the wrap: taken as they
  were, they jumped there by up to 0.36 units, and wherever a shore crossed the world's edges the drawn edge, its glow
  and the dry floor were cut off in a straight line and went on offset beyond it.
- **Rain** (`ripples`): the surface lies above the focal plane, so its waves are never sharp in themselves; they
  show by bending what lies beneath (a slope displaces the view) and, on open water only, by a soft shading of their
  slopes: the flanks tilted toward the lamp throw a little of its light into the objective, the far flanks dim what
  lies under them (`RIPPLE_SHEEN`, `RIPPLE_DIM`). Caustics (the lamp's light focused on the floor
  by the curved surface) were tried and dropped: they lit the dry mud and the ice as much as the water, and read as
  an overlay rather than something in the pool. A raindrop's ring is a dispersive
  capillary packet, short crests crowding its leading edge and broadening toward its center, uneven in amplitude and
  radius around its circle, with up to two splash droplets ringing beside it.
- **The sea** (`src/sea.js`, `SEA_WGSL`, `seaSurface`): the water's surface, always there: calm water sways gently
  (`calm` in `src/seatune.js`: 0.3 of a storm's height, no choppy crests, `calmPace` 0.45 of its pace) and a storm is the same sea
  exaggerated, rising with the rain and the storm's currents (`Engine.seaRough`); its clock is summed frame by frame at
  the sea's pace, so a change of pace never jumps it, and it is the world's own (from its seed). The clock follows the
  sim's speed only as its square root (`seaTune.follow` 0.5: at 64× the waves move 8 times faster), so a sped-up world
  still reads as water rather than a flicker. Settings → Display → Water: Surface (Off, which skips the sea's passes;
  Subtle 0.5, Normal, Strong 1.8 of its calm height; a full storm `seaTune.storm`, 0.3, 0.55 and 1.1 of the spectrum's
  storm, gentler than calm water scaled up since a storm's heave bends the view so much more) and Wave motion (Slow 0.5, Normal, Lively 1.7 of its pace).
  `src/seatune.js` holds every tunable (`Engine.seaTune`; tools set the rest).
  The waves run with the prevailing wind: the way the era's tide drifts (`Engine.tideWind`: its light bands' crest
  velocities, weighted by their strength). The wind is applied to the spectrum every frame (`amp` in `seaSpectrum`,
  the random draws themselves undirected), so as it turns the waves along its old way fade and those along its new one
  rise, as a real sea follows a wind shift; it eases toward the tide's drift over about 30 simulated seconds
  (`SEA_WIND_EASE`), and the tide's own drift turns over the minute its waves take to fade in and out at a change of
  era. `tools/waterlook/windcheck.mjs` (with `windreport.py`) measures which way the sea's light runs against the wind,
  and the turn across a change of era. A Tessendorf FFT
  ocean (Simulating Ocean Water, 2001; cascades as in web-ocean, poseidon, GodotOceanWaves) the size it would be: the
  wind's ripples about 1.3 mm long (22 units) with capillary ripples of 0.4 mm (7 units) on them, nothing much under
  0.25 mm (`lmin`: viscosity damps it). Two cascades of 256², patches the world / 4^c across, so the sea tiles the
  world exactly; each holds the waves at least 8 of its texels long along its coarser axis (`texels`), the next the
  shorter ones (the first alone holds every ripple in worlds up to about 170 units across). Waves sampled more coarsely
  were smoothed away the more the further across the world's long, oblong texels they ran, which pulled the shorter
  waves' run toward the long axis in big worlds. Fixed in the world, so
  zooming in only magnifies it: the surface lies far above the focal plane, out of focus, and shows only by what it
  does to the light. It bends the view of what lies beneath (its slope, less its waves longer than the view, times a depth:
  at the whole pool, a soft wobble; from close up, where one ripple fills the view, the field breathing and warping
  slowly), focuses the lamp onto the focal plane (caustics: brighter where the slope converges, by its divergence
  times a depth, a soft network over the pool, broad bands of light sweeping over what lies beneath from closer; they
  multiply the scene's light on open water only, so they are in the pool rather than over it, which is what sank the
  first try at caustics), and tilts a faint sheen. Where the bending would reach past the image's edge, it eases to nothing
  (`keepInside`): the image repeats its last pixels there, and a shift into them smeared streaks along the edges. At the
  frame's edge only the part of the bend that reaches toward the edge eases, in across a tenth of the view's height
  or six times its own reach if longer (`keepInFrame`; the loupe across a fifth of its radius); along the edge and
  inward it passes untouched. Held only within the room to the edge, the last few pixels showed what lay under less
  than half of them, stretched along the edge into streaks; the whole bend eased across a fixed band instead made the
  band itself stretch and squeeze as a storm's waves passed (about 1.5 times the bend over the band's width), where
  now it stretches by at most a quarter however high the sea.
  The same easing keeps it within the room to the water's edge (`waterRoom`, the shore's and the ice's): faded over
  a fixed width instead, a storm's bending smeared the shallows by a low shore into bands. And where the bending
  would stretch the view past about a half (its depth times the slope's divergence, at a storm's sharp crests), it
  gives way smoothly, so the view never folds over itself.
  A new sea (amplitudes, wind) with each world (`seaInit`); each
  frame `seaSpectrum` turns it to now (frequencies rounded to multiples of 2π/1024 s, so the clock is
  `simTime mod 1024` from the CPU in f64 and never drifts), `fftRows`/`fftCols` invert slope and sideways
  displacement (radix-2 in workgroup memory) into a texture array, and the cascades' heights into a layer after
  theirs (one a channel, each real, so two to a complex field; the shallow focus reads them, docs/look.md), and `seaMip` mipmaps it; the post pass samples it
  filtered for the zoom, or as a cubic B-spline where its texels are magnified (linear filtering's kinks at texel
  edges show as a grid, and as blocks in the caustics, which take the slope's derivative). Crests are sharpened as a
  choppy sea's are (the point seen came from x0 = x − D(x0)). The waves longer than the view are taken from the
  bending and the carrying (`seaLow`: each cascade's mipmap at the level whose texels are `SEA_LOW` of the view's
  longer side, read as a cubic B-spline, between two levels for the zoom; left out past a view of about one and a half of the
  sea's longest waves, where it holds next to none), which keeps a ripple wider than the view from carrying the whole
  view to and fro. It is the world's own, so a pan changes no point's bending and a zoom changes it slowly, and the
  dry floor, which no surface bends, needs nothing: what lies in the water no longer slides against it. Until 2026-11
  the sea at the view's center was taken away instead, which changed with every pan and zoom: under the auto camera
  what lay in the water slid against a low shore's bared floor by 2 to 25% of each pan (a storm's sea at 28 pixels a
  unit: up to 2 pixels a 12-pixel step, the land 0), and the dry ground seemed to swim apart from the water around it.
  Taking it from the land too (the view moving as one) left the land bent and stretched at the frame's edges like the
  water, and was dropped. Checked with `tools/waterlook/`: the composite draws the
  GPU's sea alone (`Engine.seaTune.view`: 1 its light, 2 its sheen), `gpucheck.py` measures the sheen through looklab
  (the view at 2z averaged down against the view at z, and the change from frame to frame), `zoomclip.mjs` films a
  storm through a steady zoom (`--calm`: calm water), `shore.py` photographs a low shore in a storm through looklab, `displaycheck.mjs` drives the Display
  settings. What failed on the way: plane-wave sums (a few regular sines, then
  a quilt or crosshatch), value-noise envelopes (their lattice shows as patches), a spectrum tied to the screen's
  pixels (other waves at every zoom, and fine detail that a microscope would show blown up), wave vectors rounded to
  the world while the wind veered (the whole pattern jumping every few seconds).
- **Ice** (`iceLook`, `iceGrain`, `frazil`): ice and water bend light almost alike, so the ice is nearly invisible;
  what shows is where it scatters. It is drawn over the ice the simulation freezes (`iceSeen`: the ice block
  through the B-spline, its edge where half is frozen), as drawn: eased toward the simulation's each drawn frame over
  0.6 s of real time (`ICE_SHOW_WGSL`, `ICE_EASE`, a block past what saves keep; the passes that draw ice run until it
  has faded out). An edge wanders as its cells freeze and thaw in turn: slow at real time, but at fast speeds a frame
  spans a second or more of it, and drawn as it stood the edge and its dendrites flickered in and out (on a cold
  probe's patch, consecutive frames at ×64: 1.4-2.4 pixels in 1000 reversing brightness each frame, 0.00-0.04 eased;
  `runs/ice/flicker2.mjs`, a one-off kept outside the repo). Each grain's stem axis is kept (`iceAxesMain`, after the
  easing; `ICE_AXES`, past `ICE_SHOWN`, never saved) and turns only once the share's slope points `ICE_TURN` (a fifth
  of a sixth) past the middle between its axis and the next; where the slope is flat a grain keeps what it had, where
  no ice is drawn about it, and in a world just made or loaded, it takes the slope's at once. Chosen afresh each frame
  (until 2026-11-26) the stems of a few grains along a holding frost's edge swung back and forth every frame or few:
  the edge freezes and thaws cell by cell in turn, and even eased its slope at a grain's center wavered across that
  middle (CPU replay: 51-57 swings back in 120 frames at the edge), and on a Mac a slope straight along a row or
  column (x exactly 0, where full ice meets open water) came out of Metal's fast `atan2` half round in some frames,
  so the axis is found by dot products with the six, not an angle (a frost held at 60 px a unit: about 1,300 ice
  pixels changing a frame, none after).
  Fixed in the world, so ice once formed stays put and the
  front grows outward (a thaw draws it back the same way): a point is ice once that front has come within `lead` of
  it, `lead` being how far ahead of the front the dendrites reach there; that reach grows with the ice (none where
  the field 2.5 units into the ice is not yet frozen, so a patch just begun has none: at full from the start, every
  spot the ice begins from showed a whole star at once), and the distance is measured by the field's slope floored
  (`ICE_SLOPE`: where ice starts, and deep in it, the field is flat and the reach would open a ring at once). Grains
  (`ICE_GS`, 1.5 units) sit on a jittered lattice that tiles the world; each grows
  parallel stems along whichever of its six axes points most nearly the way the ice grows at its center (down the
  frozen share, from the ice toward the water; where the share is flat, its own axis), each a
  needle reaching its own length ahead (up to `ICE_LEAD`, a few stunted), widening behind its tip, with fine side
  branches at sixty degrees of uneven lengths. Every grain of the 3 × 3 around a point offers its dendrites' lead,
  less the farther it lies from the grain's center (`ICE_OWN`, `ICE_FALL`), and the farthest reach wins: grains
  compete as real ones do, so a stem is never cut off (an earlier version drew the dendrites afresh each frame
  relative to the moving front, from the grain each pixel lay in, and stems popped and were cut at grain borders
  out in the water; another took the axis up the water's temperature, but ice and the water at its edge are held
  at 0°, where that slope is each step's noise, and stems flickered from axis to axis). Lines finer than a pixel
  spread to a pixel and dim, so the fern resolves as the view closes in. Behind the front the dendrites fade as the gaps freeze, into a mosaic of grains with smooth boundaries (a
  warped Voronoi tiling, each grain scattering a little differently), bright seams with grooves where grains meet,
  faint growth lines and strings of air bubbles drawn out along a grain's axis (`bubLook`, as the warm stage's);
  deeper than any dendrite reaches only that is drawn. Ahead of a growing front, small stellar crystals (frazil: six uneven, branched arms around a hexagonal
  plate) grow in the supercooled water (`iceGrowth`: while a frost freezes, or where the cold probe chills the water,
  in near-freezing water only), and wherever the water is partly frozen short of the drawn edge (a share under half:
  more and larger stars the more is ice), so freezing shows as crystals before it shows as a sheet. The cold probe's
  ice is the same ice, drawn the same way. The main view draws it in a
  pass of its own, at half resolution where a phone's frame needs it (`fsIce`: docs/look.md, after The composite's
  fields).
- **Trapped cells** (`DRAW_WGSL`): a cell on dry ground shrivels a little and its color drains to a dull brown,
  darkened; a cell in the ice drains to a pale frosted blue-white. Both read the same relief and ice fields as the
  simulation (the view uniform carries the level; the ice is the heat field's). Most rest as cysts: a cyst loses `cystLeak` energy a
  second, does not age out, and does not wake on dry ground or in ice; awake stranded cells pay `dryCost` on top of
  their upkeep and still die of age.
- **Duckweed** (`duckShade`, `frondOf`, `duckRoot`): the fronds float far above the focal plane, so out of focus:
  they keep the lamp from what lies under them (dimmed by 88% at their hearts, soft edges) and pass a little of it,
  green, mottled by the air chambers inside them, a darker spot at each node and a blurred meniscus round each edge.
  Each frond hangs its single root down into the water, all trailing together with the current and swaying, the
  tips most: out of focus and faint near the frond, sharp toward the tip, where it nears the focal plane; a clear
  cylinder with bright walls and faint cell bands, its tip in a pointed sheath (the root cap's pocket). Drawn
  only: cells pass through the roots.

**The menu's Pool events** turns the events off, or each kind on its own (the climate's `allowed`, kept with the page's
preferences; an event of a kind turned off ends at once), and starts one now. The page announces each event and its turns (the chronicle's "The pool" filter in the Field Lab), counts the pools a
drought leaves (`countPools`), and tallies life and species lost once it has passed. The auto camera gives most of
its shots to an event while it lasts (`eventShot`): a stretch of shore, the duckweed, the last raindrop.

`tools/shot.mjs` photographs the built page through an event (`--eval 'T.climate().force("drought")' --at shore`;
`--clip` records it). `tools/looklab.mjs` (both open the page through `tools/pagelab.mjs`) grows one world and then swaps in each new composite shader as it is
written, photographing staged scenes (a water level, ice, raindrops of given ages) or live ones, so the looks can be
tuned in seconds rather than a world's growth each time;
`tools/events.mjs` aligns runs on their first event and reports diversity, life and guilds at minutes from it.

## Results

12 seeds a group at 32k, each event forced at 15 min (`eventPlan`), `tools/events.mjs` aligning runs on it;
controls without events. "Low" is the fewest living after the event over those before it (controls fall to about
0.47 in the same window: the boom-and-bust swings).

**Round 1** (0a0e5c9; the events as first drawn, 60 min):

| group | eff. species at +0 / +13 / +30 / +44 min | low | guilds awake at +10 / +44 |
|---|---|---|---|
| control | 111 / 97 / 98 / 99 | 0.47 | 3.67 / 3.67 |
| drought | 106 / 65 / 124 / 127 | 0.23 | 3.00 / 3.67 |
| drought, severe (20-35% wet) | 113 / 46 / 123 / 146 | 0.25 | 2.92 / 3.83 |
| drought, mild (60-80%) | 113 / 46 / 117 / 124 | 0.27 | 3.17 / 3.67 |
| drought, long hold (8-12 min) | 104 / 92 / 115 / 125 | 0.21 | 3.00 / 3.83 |
| storm | 113 / 78 / 109 / 113 | 0.25 | 3.92 / 3.50 |
| leaf | 112 / 103 / 125 / 134 | 0.49 | 3.33 / 3.67 |
| big leaf (40-55%, 10-15 min) | 116 / 95 / 94 / 109 | 0.50 | 3.58 / 3.83 |
| frost (round 2) | 102 / 37 / 103 / 145 | 0.17 | 3.08 / 3.50 |

Every event leaves the pool more diverse 15-30 min later than the control (the intermediate-disturbance effect:
the bust clears dominant species and the recovery is a scramble of many), and no guild is lost for good on
average. But droughts, storms and frosts halve the living again beyond the control's own busts, and the crash
came at the wrong moment: not while the pool dried (its cells pile at the edges and wait) but when the rain came.

**What kills** (round 3, a storm with one part of its weather turned off at a time; round 4, the frost's cold):

| storm | eff. at +5 / +30 | low |
|---|---|---|
| as drawn | 60 / 88 | 0.29 |
| no clouds (`rainDark` 0) | 107 / 152 | 0.44 |
| not cold (`rainCold` 0) | 36 / 112 | 0.21 |
| calm water (`rainTurb` 0) | 38 / 132 | 0.21 |
| no raindrops (`rainDrops` 0) | 58 / 130 | 0.24 |
| no hatching (`rainWake` 0) | 88 / 129 | 0.35 |

The clouds kill: light × 0.4 for minutes starves the producers and everything above them crashes after.
Cold, rough water and raindrops cost nothing measurable; rain hatching cysts into the dark a little. A frost's
cold (−10°, or a quarter of it) made no difference either (low 0.16 against 0.16), and thinner ice none; its
night's darkness is the same culprit (life is down to 0.6 within three minutes, before the ice has grown).

**Milder darkness** (round 5, 45 min, its own control): clouds and the frost's night at 35% of their darkness
(light × 0.79 rather than × 0.4), now the defaults (`rainDark`, `frostDark`):

| group | eff. at +13 / +30 | low | guilds awake at +10 / +30 |
|---|---|---|---|
| control | 109 / 113 | 0.56 | 3.92 / 3.75 |
| storm, 35% dark | 106 / 140 | 0.38 | 3.75 / 3.75 |
| drought, full dark | 61 / 135 | 0.21 | 3.17 / 3.75 |
| drought, 35% dark | 64 / 109 | 0.33 | 3.50 / 3.92 |
| frost, 35% dark | 62 / 130 | 0.24 | 3.58 / 3.67 |

A storm now barely dents the pool and leaves it more diverse; a drought and a frost still crash it (the
drought's stranding and the frost's ice do the killing now), but less, every guild comes back within minutes and
diversity ends higher than the control's.

**The pool as it comes** (round 6, a87e630, 90 min): the defaults (events about hourly, the first after 25 min;
low-water eras; the floor shifting) against no geography at all, 24 seeds each; and events three times as often,
and geography without events (12 each). Measured from 20 min on, guilds present (≥1%) at the end:

| group | eff. species | living | fewest living | producers/grazers/predators/scavengers |
|---|---|---|---|---|
| none | 117 ± 7 | 11745 | 2951 | 24/24/23/18 of 24 |
| defaults | 123 ± 7 | 12731 | 3837 | 24/24/22/14 of 24 |
| events every 20 min | 114 ± 7 | 11564 | 3160 | 12/12/12/11 of 12 |
| geography, no events | 114 ± 6 | 11589 | 3439 | 12/12/12/7 of 12 |

No measurable cost: diversity and numbers are within noise of the pool without geography (a little higher), and
the guilds survive as often (scavengers, the rarest, come and go in every group: 75%, 58%, 92%, 58%). Round 2's
defaults (full darkness) had lost predators in 4 of 12 runs; with the milder clouds none of that remains.

**Balance gate** (32 seeds × 30 min, the defaults, edc2deb): every gated measure the same as the baseline
(persisted 100%, food web 97%, late guilds 3.5, late effective species 105 against 112, p 0.25).

The first look (bright crisp ripple lines, bright cracks, feathers along the front's normal) read as drawn; the
second pass (`tools/looklab.mjs`) rebuilt each from what darkfield shows at this scale: cracks as dark gaps, drying
as paling, rain as defocused caustics rather than lines (later dropped: they lit the mud and ice too; the ripples show alone), ice as dendrites on crystal axes and a grain mosaic. The
edge's slope is read smoothly across grid cells (a slope constant within each cell had lined the grains an ice front
pushes up along the grid); rings fade before they meet their own copy across the world's wrap. The looks cost at
most about 0.35 ms a frame at 1280×800 on a desktop GPU, and only while an event shows them.

**Round 7** (4dba903; the frost's night chilling the water to 0.5° instead of −10°, 12 seeds × 45 min, frost at 15 min):

| group | eff. species at +0 / +15 / +30 min | low | guilds at +5 / +30 |
|---|---|---|---|
| no events | 114 / 106 / 116 | 0.55 | 3.58 / 3.67 |
| frost, chilled to 0.5° (default) | 108 / 56 / 109 | 0.20 | 2.50 / 3.83 |
| half the chill | 114 / 72 / 127 | 0.22 | 2.75 / 3.58 |
| no chill | 114 / 85 / 104 | 0.32 | 3.25 / 3.50 |

Near-freezing water sends much of life torpid while the ice stands (guilds awake fall to 2.5) and costs more at the
low, but it comes back as fast: diversity is back level with the control by +30 min.

