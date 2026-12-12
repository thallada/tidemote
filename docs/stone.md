# Stone: bedrock and reefs

Stone is a fourth kind of matter beside the living, husks and silt: immobile, solid to the living, and slowly
wearing back to silt. Each world has its own bedrock, and calcifying cells build reefs on it. This page describes
stone as built; how it is drawn is in [look.md](look.md), Stone. The studies it came from (2026-10-03 to
2026-11-19, with their measurements) are in [archive/ecology-ideas-2026-10-02.md](archive/ecology-ideas-2026-10-02.md),
section 6; some values there have changed since (`DEFAULT_K` has today's).

Code: the stone tunables in `DEFAULT_K` (`calcCost` to `refugeMax`), `reefGround()` and the stone rules in
`src/shaders.js`.

## The rules

- **Bedrock.** Each world draws its own outcrops (wandering chains of discs; `rocks` scales their area). A grain
  of bedrock lasts about `rockLife` seconds.
- **Calcifiers.** The evolving `calcify` gene costs upkeep (`calcCost`). A calcifying cell that dies may leave stone instead of
  a husk, the likelier the more it calcifies and the more settled it is (low `advect`), and mostly beside stone
  already there (`nucleate` is the chance elsewhere, relative to beside it), so reefs accrete from rock and the rare spontaneous start. `reefs` 0 leaves
  bedrock only.
- **Solid.** Stone pushes cells out of it (`stoneR`, `stoneWall`) however hard they swim. The push is scaled by
  `1 − calcify`, so builders settle on their own reef and extend it while everything else goes around.
- **A leaky refuge.** An attack made from among stone misses with a chance that grows with the grains nearby
  (`refuge` each, up to `refugeMax`), so prey shelter at reefs and hunters there still make a living.
- **Wear.** Reef stone lasts about `stoneLife` seconds. A loose grain wears faster (`wearLoose`) and a grain packed
  into a reef (`packedAt` grains in its grid cell) slower (`wearPacked`), which clears rubble and keeps reefs solid.
- **The ground.** Each world's ground takes reefs well in lobes of warped noise (`reefGround` cells across, seeded
  by the world's own seed) and poorly between them. A grid cell of reef holds up to `reefDense` grains where the
  ground is best, thinning from `reefGood` down to `reefFloor`'s share anywhere; grains beyond what the ground holds
  wear fast (`reefOver`). Reefs grow into ragged outcrops of the ground's shape wherever calcifiers settle, with
  rubble around them, and at most the good ground (about a sixth of the area) fills, so a world never turns to stone.

Stone also adds heat capacity to its water ([heat.md](heat.md)) and seeds ice in a frost.

## Checking changes

Reef amounts swing hugely between worlds with calcifier booms, so compare eight or more worlds over an hour, not a
few. `tools/reeflab.mjs` records where reef stone, bedrock and calcifiers lie as a world runs, and
`python3 tools/reeflab.py --summary runs/reef/A runs/reef/B` compares how reefs are spaced and shaped and how much
stone there is (`--png` draws maps over the reef ground). Run the balance gate too ([headless-gpu.md](headless-gpu.md)).
