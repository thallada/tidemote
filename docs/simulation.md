# How the simulation works

Tidemote is a particle simulation on the GPU. Every particle is a living cell, a husk (a dead body or dung), a
grain of silt or a grain of stone, and every living cell carries a genome. All of the ecology comes from local
rules acting on those genomes: nothing reads a global count to steer the world. This page is the overview; each
part links to the doc that covers it in depth.

## A step

Each step runs entirely on the GPU (`Engine._step` in `src/engine.js`, the WGSL in `src/shaders.js`), in this
order:

1. **Resolve** (`resolveCount`): last step's claims (meals, births, bites) are settled and each species counted.
2. **Bin** (`scanBlocks`, `scanSums`, `scanAdd`, `scatterMain`): every particle is sorted into a grid by a
   counting sort and prefix scan, so neighbors can be found in the surrounding 3×3 cells. Each grid cell's living
   sort ahead of its matter.
3. **Census** (`censusMain`): per-species counts and the ledgers.
4. **Matter** (`matterMain`): silt and husks drift on divergence-free currents, husks rot, and now and then life
   sparks from silt in the light.
5. **Bonds and contact** (`bondBackMain`, `contactMain`): each living cell walks every living cell it could
   touch. Overlapping cells part by velocity and push apart, and cells that touch take on each other's motion, so
   crowds cannot stack and bodies stay calm ([tissue.md](tissue.md)).
6. **Sense and life** (`senseMain`, `lifeMain`): only the living are dispatched, indirectly. A cell weighs up to 64
   living neighbors exactly and samples the matter (`maxScan`, 112 neighbors in all) evenly from a random offset,
   weighting each sample for those skipped. It feels particle-life forces from 8-dimensional surface and receptor
   signatures, keeps its bonds, photosynthesizes, pays upkeep, eats, and claims a silt grain to divide into. The
   two kernels are split to keep each small enough for a phone's GPU ([performance.md](performance.md)).
7. **Heat** (`heatMain`): one thread per grid cell carries the water's temperature on the currents, spreads it,
   adds the heat deposited this step and relaxes it toward the climate's background ([heat.md](heat.md)).

A step is 1/60 s of simulated time. Fast speeds take coarse steps of up to 6/60 s that keep the ecology of normal
steps ([fast-forward.md](fast-forward.md)).

Every 20 frames the census is read back: per-species counts and genomes. The page uses it to name species, track
lineages and feed the chronicler. It never steers the ecology.

## The genome

A genome (`struct Genome` in `src/shaders.js`; `readGenome`, `writeGenome` and the archetypes in `src/genome.js`)
holds a species' heritable traits:

- **Three cell roles** (α, β, γ), each with a surface signature and a receptor signature of 8 numbers. One
  species' role is drawn to or repelled by another's by how one's receptors match the other's surface. Who sticks
  to whom, and who can eat whom, follow from these.
- **Development**: for each role, the chances its daughters take each role, so a body can grow mixed tissues.
- **Body and movement**: radius, size, force, drag, swimming, alignment with neighbors, how much the currents carry
  it (`advect`), adhesion (bonding), calcification (stone), the growth plan of a tree, beat and tail genes
  (swimming bodies), phototaxis and the jelly gene.
- **Diet and energy**: photosynthesis, the diet's shares of plants, husks and flesh, upkeep, lifespan, the energy
  to reproduce and how much a child gets.
- **Heat**: a preferred temperature, a tolerance and heat-making.
- **Look and lineage**: color, a cosmetic shape gene, the mutation rate, the parent species, birth time and depth.

A child is its mother's species unless it mutates (by the genome's own mutation rate). A mutant gets a new species
slot with every trait nudged, now and then a role's signature rewritten or copied over another (`mutateInto`;
`mutateLike` mirrors it on the CPU for tools). Species are grouped for display into diet guilds (producer, grazer,
predator, scavenger: `dietGuild`) and mobility guilds (sessile, drifter, crawler, swimmer: `mobilityGuild`).

New worlds are founded from designed archetypes (reef, plankton, grazer, crawler, hunter, scavenger, filament) and
random sparks ([founding.md](founding.md)).

## The rules

- **A food web of niches** ([ecosystem.md](ecosystem.md)). Light enters only through producers; grazers bite
  them; predators hunt animals; scavengers break down every husk, which returns its matter to the water as silt.
  Steep trade-offs make a mixed diet earn little, cells ignore foods that are a small part of their diet
  (`dietMin`), and eating takes being built for it. Light is a flux per area: only photosynthesizers shade
  (`shadeP`), so a crowded meadow burns its light in its own upkeep and a grazed one regrows. What an eater cannot
  assimilate is dropped as dung for the scavengers. Prey flee hunters (`flee`) and hide among dense producers
  (`plantRefuge`); a fed hunter rests rather than kill (`satiety`).
- **Honest energy** ([energy.md](energy.md)). Energy enters only as light. A body holds energy in proportion to its
  size: building a child costs it, a death leaves it as the husk, and a kill passes on the prey's body and part of
  its stored energy, never more. Bonded cells share energy along their bonds.
- **Local crowding, minerals and food.** Nearby same-species cells raise upkeep (a body's bond partners excepted).
  Photosynthesis needs nearby silt, feeding needs nearby prey or husks, and division needs a nearby silt grain.
- **Catching takes skill.** A cell catches living prey in proportion to how well it is built to eat it. Hunters
  and grazers catch the species they caught last more readily (`searchImage`), so booming species feed their
  predators while rare ones are spared, and crowded hunters get in each other's way (`interfere`).
- **Breeding and dormancy.** Cells grow up before they divide (`mature`) and divide only once their young can live
  a while (`provision`). An animal short of food with none in reach may go dormant as a cyst and wake later
  (`cystAt`, `cystRate`, `cystWake`), so a guild that crashes with its food returns with it.
- **Bonds and bodies** ([tissue.md](tissue.md), [growth.md](growth.md)). Adhesive cells keep same-species
  partners until they die, change kind or stretch beyond `bondBreak` × `linkR`. Bodies move as one, share upkeep
  (`bodyThrift`), shade each other less and resist attack (`armor`). Empty slots only close a triangle with a
  partner's partner, so strangers' bodies never fuse. Adhesive species close into packed tissue; a species whose
  growth plan says so grows as a tree from its tips (filaments, fronds, forks, zigzags, spirals). Trees with beat
  genes swim, and packed bodies can bud beating tails.
- **Jelly** ([ecosystem.md](ecosystem.md), Jelly). A producer with the jelly gene grows a wall that strangers must
  pierce, and eaters with the gene can pierce it.
- **Heat** ([heat.md](heat.md)). Life warms its own water; each species has a preferred temperature; swimmers
  steer toward water that suits them, the cold brings torpor and the heat scalds.
- **Phototaxis** ([phototaxis.md](phototaxis.md)). A gene lets a cell push itself up the light's slope or down it.
- **Stone** ([stone.md](stone.md)). Bedrock outcrops, and reefs that calcifiers build on them.
- **Climate** ([climate.md](climate.md)). Moving light, seasons, eras, the pool's events
  ([catastrophes.md](catastrophes.md)), and steady abiogenesis: silt in the light sparks into a new lineage about
  once every 30 simulated seconds, so a world whose life has died begins again.

Every tunable is in `DEFAULT_K` in `src/shaders.js`, with a comment saying what it does. The page takes overrides
from a `#k={...}` URL hash and the headless tools from `--k`.

## What is observational

Many passes read the world without changing it: the drawing, the soundtrack's listening scan (`LISTEN_WGSL`), the
auto camera's survey (`SURVEY_WGSL`), the specimen panel's replay of a cell's last step (`mindMain`), cell
animations (`ANIM_WGSL`, [animation.md](animation.md)), live annotations (`NOTE_WGSL`,
[annotations.md](annotations.md)) and the chronicler's species ledger ([chronicler.md](chronicler.md)). The
viewer's hand is the one way into the world from outside, and it does only what the world could do itself
([hand.md](hand.md)).
