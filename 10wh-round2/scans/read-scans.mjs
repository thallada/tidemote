// node read-scans.mjs OUT.json : per scenario, the frame's GPU ms and each pass that runs over the whole world (ms a frame)
import fs from 'node:fs';
const o = JSON.parse(fs.readFileSync(process.argv[2])), want = /lerp|listenMain|mindMain|noteMain|surveyMain|pickMain|touchCarry|microSpecks|contactGather|^step|spectrum/i;
const walk = (v) => { if (Array.isArray(v)) return v.forEach(walk); if (v && typeof v === 'object') { if (v.passes && v.name) { const ps = Object.entries(v.passes).filter(([k]) => want.test(k)).map(([k, x]) => `${k} ${JSON.stringify(x)}`); console.log(v.world ?? '', v.name, 'gpu', JSON.stringify(v.gpu), '\n   ', ps.join('\n    ')); } else Object.values(v).forEach(walk); } };
walk(o);
