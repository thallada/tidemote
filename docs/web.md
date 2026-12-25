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

The typeface (Saira) comes from Google Fonts, its `@font-face` rules written at the top of `src/page.css` and its Latin
file preloaded: the text is drawn at once in the fallback and swaps when the font lands, and a font host that is slow,
refuses or never answers holds nothing but the lettering. Linked as Google's stylesheet (until 2026-12-25) it held the
first paint and the script until that host answered. A first visit on a shaped 4G line, first paint: 1.18 s then, 0.78 s
now; with a font host 3 s slow, 4.2 s and 0.78 s; with one that never answers, nothing at all and 0.79 s (Chromium,
medians of 5). The rules name the files of one version (v23), which a linked stylesheet would follow by itself; the
comment beside them says how to renew them. A card waits up to 4 s for the font (`FONT_WAIT`, `src/card.js`), then is
drawn without it.

## tidemote.com

The public copy lives at [tidemote.com](https://tidemote.com): Cloudflare Workers Builds runs `npm run build:site` (`build.mjs --site`: the page as `site/index.html` and its version as `site/version.txt`, beside `site/_headers` and `site/_redirects`) and `npx wrangler deploy` (`wrangler.jsonc`) on every push to `main`. `site/` also holds `fresh-shaders.txt` (fetched once after a shader change for its `Clear-Site-Data` header, a workaround for Chrome's shader cache; [desktop.md](desktop.md), Shader cache), `robots.txt`, `sitemap.xml`, the favicons and touch icon (`desktop/icon`, docs/desktop.md) and the link-preview image `og.jpg` (redraw it with `node tools/og-image.mjs`); the page's search and social tags are in `src/page.html`, and a browser without WebGPU (crawlers included) gets a description of the world in place of it.

The page (about 990 KB compressed) reaches browsers with no `ETag`, so `must-revalidate` never gets a 304 for it: a
browser downloads it whole on every visit, while the icons, `sw.js` and the text files beside it do get their 304s
(measured 2026-12-25 with curl and Chromium). The edge still answers 304 to a request carrying the asset's own hash,
so something at Cloudflare removes the header. The likely cause: a browser's page comes with Cloudflare's Web Analytics
script added after its `</html>` (curl's, under its own name, without it, yet with no `ETag` either), and Cloudflare
drops the `ETag` of a page one of its features may rewrite. Not verified: that takes turning the automatic script off in
the dashboard. Do not add `no-transform` to `Cache-Control` for it: that turns compression off as well (3.5 MB a visit).

### The page's version

The service worker (below) spares returning visitors that download. The build hashes the page, puts the hash in the
page as `<meta name="tidemote-version">` and writes it alone, 16 characters, to `site/version.txt` (`sitePage` in
`build.mjs`; served `no-cache`). On a visit the worker asks for `/version.txt`, and opens the copy it keeps at once,
nothing else of the page fetched, only when all of this holds (`opensKept`):

- `version.txt` says the copy's version, as plain text, within 2.5 s.
- The copy hashes to that version (`keepPage` checks as it comes, up to `</html>`): never one cut short, changed by a
  proxy, or kept by a worker from before versions.
- The page of that version started the last time it was opened. Once its world runs the page writes its version beside
  the copy (`started` in `src/pwa.js`); the worker spends that note as it opens the copy. So a copy that hangs or fails
  opens this way once, and the visits after it fetch the page until one starts.
- It came within a week, by the server's `Date`.
- The visit is no reload (Chrome and Firefox say so to the worker, Safari does not).

Anything else fetches the page and shows it. Only with no network, an error page, a cut download, or no page 4 s into
the visit does the copy open instead, and a page still on its way is kept for the next visit. An answer without the
version's tag (a captive portal's sign-in) is shown and never kept.

The copy's version is its own, never `version.txt`'s: when a deploy lands between the two requests, or an edge location
is behind, the page kept is known for what it is and the next visit asks again.

Chrome (140 and later), starting a stopped worker for a visit, asks for the page itself at the same time
(ServiceWorkerAutoPreload) and hands that answer to the worker's `fetch`, but only its start until the visit is answered.
A worker that waits for the whole page, to have the copy where a download is cut, then waits for its 4 s limit and opens
the copy, on any network: tidemote.com did so on every such visit, a deploy's too (4.03 s, 0.42 s with the feature off;
measured 2026-12-25). The worker's install routes visits to itself alone (`addRoutes`, `fetch-event`), which turns it
off. Safari's engine asks for the page the same way, with no way to turn it off: the copy still opens at once there, but
a visit that starts the worker downloads the page all the same.

Time until the page's script starts, and the page's bytes, in Chromium for a visitor with the worker, stopped as it is
between visits (tidemote.com's headers and compression through one shaped link, medians of 5):

| Visit | 4G (9 Mb/s, 170 ms) | Fast 3G (1.6 Mb/s, 150 ms) | Slow 3G (400 kb/s, 400 ms) | Page downloaded |
| --- | --- | --- | --- | --- |
| Unchanged, before versions | 4180 ms (the 4 s limit) | 4164 ms (the 4 s limit) | 4195 ms (the 4 s limit) | up to 946 KB |
| Unchanged | 358 ms | 343 ms | 588 ms | none (16 bytes) |
| After a deploy, before versions | 4180 ms, the copy | 4177 ms, the copy | 4200 ms, the copy | up to 946 KB |
| After a deploy | 1402 ms, new page | 4171 ms, the copy | 4191 ms, the copy | 946 KB |

An error page and a cut download wait one round trip longer than before versions. An offline visit is unchanged. A deploy
too slow to show is kept for the next visit; before versions Chrome dropped its download as the copy opened. The first
visit downloads the page twice (2.2 MB in all): the worker's install fetches its own copy.

## Branch previews

Every pushed branch is deployed by Cloudflare Workers Builds to `https://<branch>.tidemote.com` over HTTPS a few
minutes later (`wrangler.jsonc`: `previews_enabled`). It is the way to review a branch on real devices (phones,
the installed app) without a local server, and its error reports carry the environment `preview`
([error-reports.md](error-reports.md)).

## Installing as an app

On tidemote.com the page installs as a web app (a PWA) on phones and computers: Chrome's own install offer, kept back from its banner, opens from the menu's **Install Tidemote** row, and on an iPhone or iPad that row explains Share → Add to Home Screen. Installed, it opens from its icon in full screen (`site/manifest.webmanifest`; icons `site/icon-*.png`, rendered with the desktop's by `desktop/scripts/icon.mjs`) and runs offline: `site/sw.js` keeps the page, opens the copy when it is the version deployed and started last time, the network is gone or slower than 4 s (The page's version, above), and lets everything else, `fresh-shaders.txt` above all, through untouched. `src/pwa.js` registers it only where the page is served over http(s), never from a file or in the desktop app. A card's link opened while the app runs brings its window forward and hands the card to the running world (the manifest's `launch_handler`, `launchQueue` in `src/main.js`) rather than load the page over it. On iOS an installed app's saves are its own, apart from Safari's (move a world as a downloaded file). Check changes with `tools/gpu-node.sh tools/pwa-check.mjs` (`--chromium`, `--firefox` or `--webkit` without a GPU) and `test/sw.test.js`. A dedicated store app was weighed and set aside (2026-11-22): the same WebGPU runs the same kernels on the same GPU, so it would not run faster, and the PWA gets most of what an app adds.
