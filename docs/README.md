# Tidemote's docs

These pages describe Tidemote as it is built now. Start with [simulation.md](simulation.md) for how the world
works, or [playing.md](playing.md) for what a viewer sees and does.

Some topic pages keep dated sections (measurements, things tried, why a rule changed): those are logs of that day,
kept beside the rules they explain, and `DEFAULT_K` in `src/shaders.js` always has the tunables' current values.
Plans, brainstorms and studies whose content is no longer current are in [archive/](archive/README.md).

## Playing

- [playing.md](playing.md): starting a world, the controls, time and speed, the bench's panels, the menu, saves,
  zooming in, the auto camera, the chronicler, cards and films, the hand.
- [controller.md](controller.md): gamepads and the Steam Deck: the bindings, the input layer and its checks.
- [hand.md](hand.md): the bench's tools, riding a cell, the pipette and the cabinet.
- [chronicler.md](chronicler.md): the chronicler's stories, species cards and the ledger behind them.
- [annotations.md](annotations.md): live notes over the view on what is happening in it.
- [film.md](film.md): recording the view as a video.
- [soundtrack.md](soundtrack.md): the music: species' songs, the listening scan, the score, the mix.

## The world

- [simulation.md](simulation.md): a step on the GPU, the genome, the rules, what is observational.
- [ecosystem.md](ecosystem.md): the food web of mutually dependent guilds, jelly, and how it was balanced.
- [energy.md](energy.md): honest energy: bodies that hold what they cost.
- [tissue.md](tissue.md): bonded bodies and crowds that do not stack.
- [growth.md](growth.md): bodies that grow as trees, swimming, beating at will, tails.
- [phototaxis.md](phototaxis.md): cells that follow or shun the light.
- [heat.md](heat.md): the water's temperature, thermal niches, heat-makers, framboids, ice.
- [stone.md](stone.md): bedrock and the reefs calcifiers build.
- [climate.md](climate.md): the tide, seasons, climate eras, the pool's events, abiogenesis.
- [catastrophes.md](catastrophes.md): the pool's floor and water level, droughts, storms, duckweed and frosts.
- [founding.md](founding.md): how a new world starts.

## How it looks

- [look.md](look.md): the darkfield look: cells, bonds, stone, light, murk, trails.
- [animation.md](animation.md): cell events (births, deaths, bites, cysts) animated close up.
- [hdr.md](hdr.md): HDR and wide color.

## Running it

- [web.md](web.md): running the page, tidemote.com, branch previews, the installable web app.
- [desktop.md](desktop.md): the Electron app for Steam: saves, the Workshop, achievements, the Steam helper.
- [release.md](release.md): building and shipping the desktop app (CI, Steam branches, itch.io, Sentry).
- [error-reports.md](error-reports.md): what error reports hold and how the viewer's choice works.
- [performance.md](performance.md): how the page keeps its frame rate, and how to measure it on desktops, Macs and
  phones.
- [fast-forward.md](fast-forward.md): coarse steps that keep the ecology at fast speeds.
- [m1-zoomed-perf-2026-12-13.md](m1-zoomed-perf-2026-12-13.md): open study and handoff: the M1 below 60 fps zoomed
  in, a regression in drawing cells from 2026-11-29, measured and bisected, and the fixes proposed.

## Working on it

- [development.md](development.md): building, the code's layout, testing, headless ecology runs.
- [headless-gpu.md](headless-gpu.md): headless runs on a GPU, run metrics, the balance gate and the farm.
- [i18n.md](i18n.md): the page's words as messages, locales and the text editor.
- [promo.md](promo.md): filming and editing the promo video.

## Archive

[archive/](archive/README.md) holds dated plans and studies kept for their reasoning and measurements. They do not
describe the code as it is now.
