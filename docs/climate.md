# Climate: tides, seasons, eras and events

The world's light, water and weather change on three time scales: the tide's bands of light travel across the
pool continuously, the season (shown as the tide's strength) swells and slackens every five minutes, and every 10
to 18 minutes a new climate era begins. Rarer still, the pool has events: droughts, storms, duckweed and frosts.
None of it reads the census: the climate is weather, not a regulator.

Code: `src/climate.js` (shared by the page and headless runs: seasons, eras, events, the abiogenesis rate),
`src/eras.js` (era names, pure) and `src/eraname.js` (the names in the page's words), `src/geography.js` (the
floor).

## Light and the tide

Light enters the world only through producers ([ecosystem.md](ecosystem.md)), and it falls in moving bands: a sum
of four travelling waves (`eng.tide`, each a direction, drift and phase, drawn per world) over the era's ambient
floor. `tideSpeed` scales how fast the bands travel. Cells with the phototaxis gene follow or shun the bands
([phototaxis.md](phototaxis.md)).

`seasonAt` swings the tide's strength between 10% and 100% over five simulated minutes. The status rail shows it
as the Tide gauge, rising or ebbing, and the soundtrack breathes with it.

## Eras

An era lasts 10 to 18 simulated minutes (the first 10 to 15). When one begins (`startEra`):

- the weakest of the four light waves is replaced by a new one and another is retired, so the pattern of light
  changes;
- the ambient light is drawn anew, between 0.1 and 0.34;
- two of the currents' waves change over about 90 seconds;
- the background temperature walks up to 10° from where it was heading, within 4° to 28° ([heat.md](heat.md)),
  and about a third of eras bring a heat wave or a cold snap of 5° to 8° for two to four minutes;
- about one era in six (`lowEras`) is low water: the pool's floor shows as sandbars and islands, and the floor
  itself shifts a little each era (`floorDrift`) so each low water shows new bars.

Light and the tide's waves ease to the new era over about a minute and the water's temperature over about three,
so life can follow them.

Each era is named as it begins, for what marks it: the water warming or cooling, the light rising or failing, the
water falling or rising, the pool's last event, or the life holding the pool (a bloom, a dwindling, a guild
gaining, a genus reigning, a recovery). A world has a word of its own for each theme and counts it when it returns
("The Second Drowning"). Names are kept in English as keys (saves, the soundtrack and headless runs use them) and
shown in the page's words. The record keeps the last 500 eras. The soundtrack gives each era its own key and
ensemble ([soundtrack.md](soundtrack.md)), and the chronicler tells what an era did.

## The pool's events

The world is a shallow pool seen through a microscope, so its catastrophes are a puddle's. The first comes no
sooner than about 25 simulated minutes in, then one about every hour (`eventFirst`, `eventEvery`, mixed by
`eventMix`):

- **Drought.** The water falls in warm dry weather, the pool parts into basins and the bared floor bakes; then
  cold rain refills it.
- **Storm.** Clouds darken the pool, cold rain cools it, raindrops ring the surface and the water turns rough.
- **Duckweed.** A few fronds drift across the pool and shade the water under them for some minutes.
- **Frost.** A cold night: ice grows over the thin pool from the shallows and stone, pushing cells into veins of
  water, then thaws.

Each is a local rule acting on cells, announced in advance. The menu's **Pool events** chooses which may happen
and can start one now. The floor, the water level and each event's rules and look are in
[catastrophes.md](catastrophes.md).

## Abiogenesis

Silt in the light sparks into a random new lineage about once every 30 simulated seconds across the world
(`abioRate`), favoring hot water, whatever the era or the population. A world whose life has died begins again.
