// What the page has the browser compile, as one short hash: the page clears Chrome's shader cache once when it changes
// (freshShaders in src/main.js; docs/desktop.md, Shader cache), so it must change with every shader, entry point,
// override and pipeline state, and with nothing else.
//
//   node tools/shaderhash.mjs [SRC]           the hash of a source tree (src/)
//   node tools/shaderhash.mjs [SRC] --list 1  everything in it, as JSON
//
// Nothing is guessed from the source's text: the page's own code (the engine, the notes, the card page's studio, the
// HDR guide) runs here on a stand-in for the GPU that writes down each pipeline asked of it, its modules' WGSL in
// place, once for each kind of machine and canvas the shaders are written for. Whatever a change does to a template, a
// tunable or a pipeline's constants is then in the hash, and a comment is not.
//
// What it cannot follow it refuses, rather than miss a change: code that reads something of the machine the stand-in
// does not know (strict), or a new place that makes modules or pipelines (SITES). build.mjs then hashes the whole
// source instead, which clears too often, never too seldom, and test/shaderhash.test.js fails until it is taught.
//
// build.mjs runs it in a process of its own, as it puts stand-ins in place of the browser's globals.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tokenizer } from 'acorn';

// The names that make modules, pipelines and devices, by file: how many there are, all of them run (or read: PAGE) below.
// (gpunotes.js: one only asks whether there is such a call; engine.js: casWorks 2, Shader, _initShaders 4, prepareFormat, _make 2, and hotComposite 2, the look lab's alone, never run on a visit)
const SITES = { 'engine.js': 12, 'gpunotes.js': 4, 'hdr.js': 2, 'studiorender.js': 2, 'limits.js': 1 };
// (each naming of one in the code, called there or not, so one handed on under another name counts too)
const SITE = /^['"`]?(?:createShaderModule|create(?:Render|Compute)Pipeline(?:Async)?|requestDevice)['"`]?$/;
// src/main.js runs only in a page, so what it asks of the device and the engine is read, without its comments: these
// calls, and what these names are set to
const PAGE = { calls: ['requestDeviceWithin', 'createEngine'], names: ['STORAGE_BUFFERS', 'K'] };

// GPUs as browsers name them (adapterInfo.vendor): a shader written for one of them alone is made for it here
const VENDORS = ['', 'apple', 'nvidia', 'amd', 'intel', 'arm', 'qualcomm', 'img-tec', 'samsung', 'google', 'microsoft', 'broadcom', 'mesa'];

const unknown = new Set();
/** obj, any other property of which is something the shaders may depend on that is not tried here. */
const strict = (name, obj) => new Proxy(obj, { get(o, k) {
  if (k in o || typeof k === 'symbol' || k === 'then') return o[k];
  unknown.add(`${name}.${k}`);
} });
// whatever a buffer, a texture or a bind group is asked for: itself
const any = new Proxy(() => any, { get: (o, k) => (typeof k === 'symbol' || k === 'then' ? undefined : any) });

/** A stand-in for a GPU device that adds each pipeline asked of it to `made`, as text. */
function recorder(made, { vendor, cas }) {
  // (a module or a layout is its description, wherever a pipeline names it; keys sorted, so their order is nothing)
  const text = (v) => (v?.described ? text(v.described) : Array.isArray(v) ? `[${v.map(text)}]`
    : v && typeof v === 'object' ? `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${k}:${text(v[k])}`)}}` : JSON.stringify(v) ?? 'null');
  const described = (more) => (d) => ({ described: d, label: d.label, ...more });
  const pipeline = (kind) => (d) => { made.add(`${kind} ${text(d)}`); return any; };
  const later = (kind) => async (d) => {
    if (!cas && d.label === 'casProbe') throw new Error('no atomicCompareExchangeWeak here');
    return pipeline(kind)(d);
  };
  return strict('device', {
    adapterInfo: strict('adapterInfo', { vendor }), queue: any, destroy() {},
    createShaderModule: described({ getCompilationInfo: async () => ({ messages: [] }) }), createBindGroupLayout: described(), createPipelineLayout: described(),
    createComputePipeline: pipeline('compute'), createRenderPipeline: pipeline('render'),
    createComputePipelineAsync: later('compute'), createRenderPipelineAsync: later('render'),
    createBuffer: ({ size }) => new Proxy(any, { get: (o, k) => (k === 'getMappedRange' ? () => new ArrayBuffer(size) : any[k]) }),
    ...Object.fromEntries(['createTexture', 'createSampler', 'createBindGroup', 'createQuerySet', 'createCommandEncoder'].map((k) => [k, () => any])),
  });
}

/** Every pipeline the source tree `src` asks for, as sorted text; a hash of each machine's own (a
 *  pipeline that one more kind of GPU asks for may be another's already); and what it read that is not known here. */
async function pipelines(src) {
  const all = new Set(), each = [], set = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  const gpu = { dp4a: false, device: null, made: null }, FORMATS = ['bgra8unorm', 'rgba8unorm', 'rgba16float'];
  const machine = { hardwareConcurrency: 24 };
  set('navigator', strict('navigator', { get hardwareConcurrency() { return machine.hardwareConcurrency; }, gpu: strict('navigator.gpu', {
    wgslLanguageFeatures: { has: (f) => { if (f !== 'packed_4x8_integer_dot_product') unknown.add(`wgslLanguageFeatures ${f}`); return gpu.dp4a; } },
    requestAdapter: async () => ({ requestDevice: async (d) => { gpu.made.add(`device ${JSON.stringify(d ?? null)}`); return gpu.device; } }),
  }) }));
  // (hidden: no frames to wait for between pipelines)
  set('document', strict('document', { hidden: true, fonts: null }));
  set('OffscreenCanvas', class { getContext() { return any; } });
  for (const k of ['window', 'self', 'location', 'localStorage', 'sessionStorage', 'matchMedia', 'screen', 'devicePixelRatio', 'innerWidth', 'innerHeight']) {
    Object.defineProperty(globalThis, k, { configurable: true, get() { unknown.add(k); } });
  }
  // (the browser's own numbers)
  set('GPUBufferUsage', { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 });
  set('GPUTextureUsage', { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 });
  set('GPUShaderStage', { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 });
  set('GPUColorWrite', { RED: 1, GREEN: 2, BLUE: 4, ALPHA: 8, ALL: 15 });
  set('GPUMapMode', { READ: 1, WRITE: 2 });
  const warn = console.warn;
  console.warn = () => {}; // (casWorks says so where it fails, as asked to here)
  try {
    const from = (f) => import(pathToFileURL(path.join(src, f)));
    const { createEngine } = await from('engine.js'), { NoteCanvas } = await from('gpunotes.js'), { createCalibration } = await from('hdr.js'), { studioPortrait } = await from('studiorender.js');
    // each GPU as Chrome has it, then what differs from browser to browser (serial: Firefox's way to compile), for each canvas
    const kinds = VENDORS.map((vendor) => ({ vendor, dp4a: true, cas: true, serial: false }));
    for (const vendor of ['', 'apple']) for (const dp4a of [false, true]) for (const cas of [true, false]) for (const serial of [false, true]) kinds.push({ vendor, dp4a, cas, serial });
    // (and with them the cores, the timestamps and the canvas it opens on, so that each value of each is tried)
    for (const [i, { vendor, dp4a, cas, serial }] of kinds.entries()) {
      const made = gpu.made = new Set();
      gpu.dp4a = dp4a;
      machine.hardwareConcurrency = i % 2 ? 4 : 24;
      const device = gpu.device = recorder(made, { vendor, cas });
      const eng = await createEngine(device, FORMATS[i % 3], strict('createEngine', {
        hasTimestamps: cas && !serial, K: {}, onProgress: null, late: 'manual', lean: !serial, serial, keep: { gens: [0], save() {} },
        drawing: true, ticks: 0 })); // (as the page has them: only headless runs leave the drawing out)
      eng._compiled = Infinity; // (as after a visit that compiled everything: the dearest are written again, _keepShaders)
      eng.want(...eng._lazy.map((j) => j.tag));
      await eng.startLate();
      while (eng.late.keeping) await new Promise((r) => setTimeout(r));
      if (eng.late.done !== eng.late.total) throw new Error('the engine left pipelines uncompiled');
      for (const format of FORMATS) await eng.prepareFormat(format);
      for (const format of FORMATS) await new NoteCanvas(device, format).ready;
      createCalibration(device);
      const compiled = new Error('compiled');
      await studioPortrait(null, null, null, (step) => { if (step === 'draw') throw compiled; }).catch((e) => { if (e !== compiled) throw e; });
      for (const x of made) all.add(x);
      each.push(createHash('sha256').update([...made].sort().join('\n')).digest('hex'));
    }
  } finally { console.warn = warn; }
  return { made: [...all].sort(), each, unknown: [...unknown] };
}

/** The tokens of a source file: no comments, no spacing. */
const tokens = (file) => { const code = readFileSync(file, 'utf8'); return [...tokenizer(code, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true })].map((x) => code.slice(x.start, x.end)); };

/** What src/main.js asks of the device and the engine (PAGE), without comments or spacing. */
function pageAsks(src) {
  const t = tokens(path.join(src, 'main.js')), out = [];
  // (from a token to where the brackets it opens are closed, or to the end of the statement)
  const upTo = (i, end) => { let d = 0, j = i; do { if (/^(?:[([{]|\$\{)$/.test(t[j])) d++; else if (/^[)\]}]$/.test(t[j])) d--; j++; } while (j < t.length && (d > 0 || (end && d === 0 && t[j] !== end))); return t.slice(i, j).join(' '); };
  for (const c of PAGE.calls) t.forEach((x, i) => { if (x === c && t[i + 1] === '(') out.push([c, c + upTo(i + 1)]); });
  for (const n of PAGE.names) t.forEach((x, i) => { if (x === n && t[i + 1] === '=' && t[i - 1] !== '.') out.push([n, upTo(i, ';')]); });
  for (const n of [...PAGE.calls, ...PAGE.names]) if (!out.some(([k]) => k === n)) throw new Error(`no ${n} in main.js`);
  return out.map(([, text]) => `page ${text}`);
}

/** The hash's contents: every pipeline and what the page asks. Throws where the source does what is not followed here. */
async function compiledBy(src) {
  for (const f of readdirSync(src, { recursive: true }).filter((x) => /\.m?js$/.test(x))) {
    const n = tokens(path.join(src, f)).filter((x) => SITE.test(x)).length;
    if (n !== (SITES[f] ?? 0)) throw new Error(`src/${f} makes modules, pipelines or devices in ${n} places where ${SITES[f] ?? 0} are known: have pipelines() run it, then correct SITES`);
  }
  const { made, each, unknown: read } = await pipelines(src);
  if (read.length) throw new Error(`the shaders may depend on ${read.join(', ')}: have pipelines() try each value it can have`);
  return [...made, ...each, ...pageAsks(src)];
}

const src = path.resolve(process.argv[2]?.startsWith('--') === false ? process.argv[2] : fileURLToPath(new URL('../src/', import.meta.url)));
const all = await compiledBy(src);
process.stdout.write(process.argv.includes('--list') ? JSON.stringify(all) : createHash('sha256').update(all.join('\n')).digest('hex').slice(0, 16));
