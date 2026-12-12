# Heat

The water has a temperature, and life makes most of it. Every cell's spent energy warms its own water, each
species prefers a temperature, and the climate moves the background from era to era. This page describes heat
as built. The proposal and build log it grew from (2026-10-07) is in
[archive/thermal-energy-2026-10-07.md](archive/thermal-energy-2026-10-07.md); its plan sections are not the code.

Code: `heatMain` in `src/shaders.js` (the field), the thermal tunables in `DEFAULT_K` (from `heat` to `abioHeat`),
`thermalPerf` and `thermalGuild` in `src/genome.js` (the CPU's mirror of a cell's response), and the climate's
temperature in `src/climate.js`. `K.heat` 0 turns all of it off.

## The field

One thread per grid cell of the binning grid (`b.thermal`) steps the water's temperature each step:

- **Deposits.** Upkeep becomes waste heat (`metabHeat` degrees per unit spent), husks warm their water as they rot
  (`rotHeat`), sunlight warms it (`sunHeat` in full light), and pyrite framboids burn (below). A crowd, a body
  or a reef warms its own water.
- **Transport.** The field rides the water's currents, diffuses (`heatD`) and relaxes toward the climate's
  background temperature (`heatLoss`). Together these let a hot spot spread about 2.8 grid cells, so warm patches
  stay distinct rather than blurring into one haze.
- **Stone** adds heat capacity (`stoneMass` per grain), so reefs and bedrock change temperature slowly.
- **Ice** is the water's own phase, with latent heat (`iceLatent`): water below 0° freezes and ice above it melts,
  each held at 0° until the heat is spent. Open water supercools (`iceSupercool`) unless ice beside it or stone in
  it seeds the crystal. A frost's ice and the cold probe's are the same ice, and anything that warms the water
  thaws them ([catastrophes.md](catastrophes.md)).

Degrees are notional, chosen so the numbers read like a pond's (the background walks between 4° and 28°).

## What cells do with it

Each genome carries `topt` (its preferred temperature) and `tol` (its tolerance). A cell's performance is flat
within `thermalFlat` tolerances of its optimum, falls off faster on the warm side (`thermalWarm`), and peaks
higher the narrower the tolerance (`specBonus`): narrow specialists do best at their optimum. Performance scales
photosynthesis, digestion and swimming.

- **Thermotaxis.** Swimmers steer toward water that suits them (`thermotaxis`).
- **Stress.** Away from the optimum a cell pays extra upkeep (`stressCost`).
- **Torpor.** Far too cold (`torporAt` tolerances below) a cell goes still and pays a share of its upkeep
  (`torporCost`).
- **Scalding.** Far too hot, it may die (`scald` per second at full stress).
- **Heat-makers.** The `thermo` gene burns extra energy (`thermoCost`) to run warmer than its water (`selfWarm`,
  more in a body) and warm its neighborhood, so heat-makers become nurse species for warmth-lovers and lifeboats
  through cold snaps.

Heat also reaches matter: husks rot faster in warm water (`rotQ10` per 10° above `tRef`), and sparks of new life
favor hot water (`abioHeat`).

## Pyrite framboids

Framboids are raspberry clusters of iron sulfide that form where carcasses rot. A share of each world's silt
starts as framboids (`framboids`), and a husk rotting out in a pile of husks (`framboidPile`) in cool water
may leave one (`framboidForm`). A framboid warms its grid cell (`framboidHeat`) as it oxidizes, faster when warm,
until it is spent (`framboidLife`) and crumbles to silt. They replaced the fixed hydrothermal vents of the
original plan.

## The climate's temperature

Each climate era walks the background temperature up to 10° from where the last era was heading, within 4° to
28°, and the water follows over about three minutes, so a world's thermal history is its own and lineages can
track it. About a third of eras bring a heat wave or a cold snap of 5° to 8° for two to four minutes. A drought
warms the water, a storm's rain cools it, and a frost's night chills it to freezing. See [climate.md](climate.md).

## Seeing it

The heat map (**E**) shows the field, and Settings → Display → Heat haze sets the shimmer over warm water. Every
observational pass that shows heat reads the field with the default tunables (`shownThermal`). The specimen panel
shows a cell's optimum, tolerance and the warmth it feels, and the chronicler tells of lineages following the water
as it warms.

## Measuring it

Headless runs (`tools/sim.mjs`) record a `thermal` block in each sample: the background water, the warmth the living
feel (p10, p50, p90), their preferred temperatures, the torpid and heat-maker shares and heat deaths per guild.
`HEAT=0,1,2` with `--png` renders the heat map off, as shimmer and as a thermal camera; `FRAMBOID=1` centers on the
densest cluster of framboids. See [development.md](development.md).
