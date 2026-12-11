// Renders the app icon, the Genome Dial (icon/icon.svg, and icon/icon-small.svg for 32 px and under, whose heavier
// ticks still read there), into the files the packager, the window and the web app use, all committed: icon.png (512,
// Linux's window), icon.ico (Windows' executable and window), icon.icns (macOS), and site/'s icon-192.png,
// icon-512.png, icon-maskable-512.png and apple-touch-icon.png, and the site's favicons: favicon.svg (icon-small.svg),
// favicon-48.png, favicon-96.png and favicon.ico (16, 32, 48) at the root, where Google Search and browsers look.
//   node scripts/icon.mjs
// Each size is rendered from the SVG itself, not scaled from a large one, so the small ones stay sharp.
// ICO and ICNS both hold PNGs here (Windows since Vista, macOS since 10.7).
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('../icon/', import.meta.url);
const svg = readFileSync(new URL('icon.svg', dir));
const small = readFileSync(new URL('icon-small.svg', dir));
const render = (src, size) => new Resvg(src, { fitTo: { mode: 'width', value: size } }).render().asPng();
const png = (size) => render(size <= 32 ? small : svg, size);

writeFileSync(new URL('icon.png', dir), png(512));

// The web app's icons (site/manifest.webmanifest): the same icon at 192 and 512, and a maskable one with the tile to
// the edges (a launcher cuts its own shape) and the dial within the central circle every shape keeps (80% across);
// the iPhone's home-screen icon (apple-touch-icon, 180) is full-bleed too, since iOS rounds its corners itself
const site = new URL('../../site/', import.meta.url);
for (const s of [192, 512]) writeFileSync(new URL(`icon-${s}.png`, site), png(s));
const bleed = String(svg)
  .replace(/<rect x="40"[^>]*\/>\s*<rect x="40"[^>]*fill="url\(#lamp\)"\/>\s*<rect x="43"[^>]*\/>/,
    '<rect width="512" height="512" fill="url(#tile)"/><rect width="512" height="512" fill="url(#lamp)"/>')
  .replace('<g id="art">', '<g id="art" transform="translate(256 256) scale(.86) translate(-256 -256)">');
if (!bleed.includes('width="512" height="512" fill="url(#lamp)"') || !bleed.includes('scale(.86)')) throw new Error('icon.svg changed: update the maskable icon\'s rewrite');
writeFileSync(new URL('icon-maskable-512.png', site), render(bleed, 512));
writeFileSync(new URL('apple-touch-icon.png', site), render(bleed, 180));

// The favicons (src/page.html's <link rel="icon">s): Google Search wants one at a fetchable address, a multiple of 48 px
// square, shown at 16 to 32: all of them are icon-small.svg (the SVG without its comment), whose ticks read there
writeFileSync(new URL('favicon.svg', site), String(small).replace(/\s*<!--[\s\S]*?-->/, ''));
for (const s of [48, 96]) writeFileSync(new URL(`favicon-${s}.png`, site), render(small, s));

// ICO: a 6-byte header, a 16-byte entry per image (256 written as 0), then the images
const ico = (icoSizes, draw = png) => {
  const icoImages = icoSizes.map(draw);
  const head = Buffer.alloc(6 + 16 * icoSizes.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(icoSizes.length, 4);
  let offset = head.length;
  icoSizes.forEach((s, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(s % 256, e);
    head.writeUInt8(s % 256, e + 1);
    head.writeUInt16LE(1, e + 4); // planes
    head.writeUInt16LE(32, e + 6); // bits per pixel
    head.writeUInt32LE(icoImages[i].length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += icoImages[i].length;
  });
  return Buffer.concat([head, ...icoImages]);
};
writeFileSync(new URL('icon.ico', dir), ico([16, 20, 24, 32, 40, 48, 64, 128, 256]));
writeFileSync(new URL('favicon.ico', site), ico([16, 32, 48], (s) => render(small, s)));

// ICNS: 'icns' and the file's length, then each image as its type, its length (with these 8 bytes), its PNG
const icnsTypes = { icp4: 16, icp5: 32, ic11: 32, icp6: 64, ic12: 64, ic07: 128, ic13: 256, ic08: 256, ic14: 512, ic09: 512, ic10: 1024 };
const chunks = Object.entries(icnsTypes).map(([type, s]) => {
  const data = png(s);
  const h = Buffer.alloc(8);
  h.write(type, 0, 'latin1');
  h.writeUInt32BE(data.length + 8, 4);
  return Buffer.concat([h, data]);
});
const icnsHead = Buffer.alloc(8);
icnsHead.write('icns', 0, 'latin1');
icnsHead.writeUInt32BE(8 + chunks.reduce((n, c) => n + c.length, 0), 4);
writeFileSync(new URL('icon.icns', dir), Buffer.concat([icnsHead, ...chunks]));
