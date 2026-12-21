// No WGSL expression that Firefox's D3D12 path computes in double precision. naga (Firefox's WebGPU) writes f32
// literals into HLSL without a suffix, and DXC types arithmetic among untyped literals as double: a select between two
// literals added to, multiplied by or compared with another literal, or an intrinsic given only literals. A GPU
// without FP64 (Intel Iris Xe, a Snapdragon's Adreno) then refuses the pipeline, "Internal error in ShaderStages
// (COMPUTE) shader: The parameter is incorrect. (0x80070057)" (Sentry TIDEMOTE-Y; gfx-rs/wgpu#10925). Chrome's Tint
// types its literals and never meets it. Write such an expression with a typed operand: f32(cond) for
// select(0.0, 1.0, cond), fold the constants into the select's arms, or name a select in a let first. Microsoft's
// compiler (dxc 1.9) on naga's HLSL found every case this scan knew before the fix, and more it now knows.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/shaders.js';

const INTRIN = new Set(['abs', 'sqrt', 'sin', 'cos', 'tan', 'floor', 'ceil', 'fract', 'exp', 'exp2', 'log', 'log2', 'pow',
  'min', 'max', 'clamp', 'saturate', 'mix', 'smoothstep', 'step', 'sign', 'round', 'trunc', 'atan2', 'atan', 'asin', 'acos',
  'inverseSqrt', 'sinh', 'cosh', 'tanh', 'fma']);
const FLOAT = /^(\d+\.\d*([eE][-+]?\d+)?f?|\.\d+([eE][-+]?\d+)?f?|\d+[eE][-+]?\d+f?|\d+f)$/;
const INT = /^\d+$/;
const PREC = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
const ARITH = new Set(['+', '-', '*', '/', '<', '>', '<=', '>=', '==', '!=']);

const tokens = (src) => src.replace(/\/\/[^\n]*/g, '').match(/\d+\.\d*(?:[eE][-+]?\d+)?f?|\.\d+(?:[eE][-+]?\d+)?f?|\d+[eE][-+]?\d+f?|\d+[uif]?|[A-Za-z_]\w*|==|!=|<=|>=|&&|\|\||<<|>>|->|[-+*/%<>?:(),[\].!~&|^=;{}@]/g) || [];

/** The expressions of a WGSL module that DXC would compute in double, each as the operator or intrinsic and the
 *  tokens around it. A value is a literal ('F' float, 'I' int) or typed (null), and constant or not. */
export function doubleExpressions(src) {
  const t = tokens(src), found = [];
  let i = 0;
  const peek = () => t[i];
  const lit = (k, c) => ({ lit: k, c });
  const typed = { lit: null, c: true };
  const join = (a, b) => (a === 'F' || b === 'F' ? 'F' : 'I');
  const flag = (what, at) => found.push(`${what}: ${t.slice(Math.max(0, at - 12), at + 12).join(' ')}`);
  const binary = (lvl) => {
    if (lvl === PREC.length) return unary();
    let a = binary(lvl + 1);
    while (PREC[lvl].includes(peek())) {
      const at = i, op = t[i++], b = binary(lvl + 1);
      if (a.lit && b.lit) {
        const c = a.c && b.c, k = join(a.lit, b.lit);
        if (!c && k === 'F' && ARITH.has(op)) flag(op, at);
        a = '+-*/%'.includes(op) ? lit(k, c) : typed;
      } else a = typed;
    }
    return a;
  };
  const unary = () => {
    if (['-', '!', '~', '&', '*'].includes(peek())) { i++; return unary(); }
    let v = primary();
    while (peek() === '.' || peek() === '[') {
      if (t[i++] === '.') i++; else { binary(0); i++; }
      v = typed;
    }
    return v;
  };
  const args = () => {
    const out = [];
    i++;
    while (i < t.length && peek() !== ')') { out.push(binary(0)); if (peek() === ',') i++; else if (peek() !== ')') i++; }
    i++;
    return out;
  };
  const primary = () => {
    const tk = t[i++];
    if (tk === undefined) return typed;
    if (tk === '(') { const v = binary(0); while (i < t.length && peek() !== ')') i++; i++; return v; }
    if (FLOAT.test(tk)) return lit('F', true);
    if (INT.test(tk)) return lit('I', true);
    if (/^[A-Za-z_]/.test(tk) && peek() === '(') {
      const at = i - 1, a = args();
      // naga writes select(f, t, c) as (c ? t : f): a literal wherever both arms are
      if (tk === 'select' && a.length === 3 && a[0].lit && a[1].lit) {
        const k = join(a[0].lit, a[1].lit);
        // a select between selects of literals stays double too (microWidth's chain)
        if (k === 'F' && (!a[0].c || !a[1].c)) flag('select', at);
        return lit(k, false);
      }
      if (INTRIN.has(tk) && a.length && a.every((v) => v.lit)) {
        const c = a.every((v) => v.c), k = a.reduce((m, v) => join(m, v.lit), 'I');
        if (!c && k === 'F') flag(tk, at);
        return lit(k, c);
      }
    }
    return typed;
  };
  while (i < t.length) { const at = i; binary(0); if (i === at) i++; }
  return found;
}

const modules = () => {
  const m = Object.entries(S).filter(([, v]) => typeof v === 'string' && /@(compute|fragment|vertex)/.test(v));
  for (const o of [{}, { dp4a: true }, { dp4a: true, lifeWG: 256 }, { cas: false }]) m.push([`simWGSL ${JSON.stringify(o)}`, S.simWGSL(S.DEFAULT_K, o)]);
  return m;
};

test('the scan finds the expressions naga leaves to DXC in double', () => {
  assert.equal(doubleExpressions('let s = select(0.0, 1.0, a) - select(0.0, 1.0, b);').length, 1);
  assert.equal(doubleExpressions('let w = x + 4.0 * (1.0 + 0.5 * (select(0.0, 1.0, a) + select(0.0, 1.0, b)));').length >= 1, true);
  assert.equal(doubleExpressions('let r = 0.27 + 0.04 * select(0.0, 1.0, j == 1u);').length >= 1, true);
  assert.equal(doubleExpressions('e = max(e, 1.35 + select(0.24, 0.42, m == 2u));').length, 1);
  assert.equal(doubleExpressions('let k = floor(select(1.5, 2.5, c));').length, 1);
  assert.equal(doubleExpressions('return select(select(0.42, 0.36, f == 1u), select(0.22, 0.7, f == 3u), f >= 2u);').length, 1);
  // typed operands, constants and integers are not
  assert.deepEqual(doubleExpressions('let s = f32(a) - f32(b); let t = select(0.0, 1.0, a) * x; let u = 1.0 + 2.0 * 3.0;'), []);
  assert.deepEqual(doubleExpressions('let n = select(0, 1, a) + select(0, 1, b); let v = vec4<f32>(1.0, 0.0, 0.0, 1.0) * 2.0;'), []);
  assert.deepEqual(doubleExpressions('e = max(e, select(1.59, 1.77, m == 2u)); let w = select(-0.09, 0.09, p > 0.5) * len;'), []);
  assert.deepEqual(doubleExpressions('let a = select(0.42, 0.36, f == 1u); let b = select(0.22, 0.7, f == 3u); return select(a, b, f >= 2u);'), []);
});

test('no shader computes in double on Firefox\'s D3D12 path', () => {
  for (const [name, code] of modules()) assert.deepEqual(doubleExpressions(code), [], name);
});
