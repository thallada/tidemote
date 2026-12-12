# The web page and tidemote.com

How the page is run locally, how tidemote.com and branch previews are served, and the installable web app.

## Running it

Open `dist/tidemote.html` in a browser with WebGPU: a current Chrome or Edge, Safari on macOS 26 or iOS 26 (no
earlier system's Safari has it, whatever its version), or Firefox on Windows. It is a single self-contained file
(`npm run build` writes it; [development.md](development.md)). Some browsers block WebGPU on `file://` pages; if
so, serve the folder:

```sh
python3 -m http.server -d dist 8000   # then open http://localhost:8000/tidemote.html
```

The page takes `DEFAULT_K` overrides from a `#k={...}` URL hash, and a card's link (`#c=`) opens that species'
card.

## tidemote.com

The public copy lives at [tidemote.com](https://tidemote.com): Cloudflare Workers Builds runs `npm run build:site` (the page copied to `site/index.html` beside `site/_headers` and `site/_redirects`) and `npx wrangler deploy` (`wrangler.jsonc`) on every push to `main`. `site/` also holds `fresh-shaders.txt` (fetched once after a shader change for its `Clear-Site-Data` header, a workaround for Chrome's shader cache; [desktop.md](desktop.md), Shader cache), `robots.txt`, `sitemap.xml`, the favicons and touch icon (`desktop/icon`, docs/desktop.md) and the link-preview image `og.jpg` (redraw it with `node tools/og-image.mjs`); the page's search and social tags are in `src/page.html`, and a browser without WebGPU (crawlers included) gets a description of the world in place of it.

## Branch previews

Every pushed branch is deployed by Cloudflare Workers Builds to `https://<branch>.tidemote.com` over HTTPS a few
minutes later (`wrangler.jsonc`: `previews_enabled`). It is the way to review a branch on real devices (phones,
the installed app) without a local server, and its error reports carry the environment `preview`
([error-reports.md](error-reports.md)).

## Installing as an app

On tidemote.com the page installs as a web app (a PWA) on phones and computers: Chrome's own install offer, kept back from its banner, opens from the menu's **Install Tidemote** row, and on an iPhone or iPad that row explains Share → Add to Home Screen. Installed, it opens from its icon in full screen (`site/manifest.webmanifest`; icons `site/icon-*.png`, rendered with the desktop's by `desktop/scripts/icon.mjs`) and runs offline: `site/sw.js` fetches the page from the network first (a cheap 304 when unchanged), keeps it for when the network is gone or slower than 4 s, and lets everything else, `fresh-shaders.txt` above all, through untouched. `src/pwa.js` registers it only where the page is served over http(s), never from a file or in the desktop app. A card's link opened while the app runs brings its window forward and hands the card to the running world (the manifest's `launch_handler`, `launchQueue` in `src/main.js`) rather than load the page over it. On iOS an installed app's saves are its own, apart from Safari's (move a world as a downloaded file). Check changes with `tools/gpu-node.sh tools/pwa-check.mjs`. A dedicated store app was weighed and set aside (2026-11-22): the same WebGPU runs the same kernels on the same GPU, so it would not run faster, and the PWA gets most of what an app adds.
