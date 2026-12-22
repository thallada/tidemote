// A WGSL module cut down to what one entry point uses. The engine's modules hold up to thirty entry points each (the
// draw's is 350 KB), and a browser pays for the whole module every time it makes a pipeline from it: Chrome's Tint
// lowers all of it before it strips what the entry point leaves out, Firefox's naga clones, compacts and validates it
// again. Cut down, a pipeline costs what it uses. docs/performance.md, Starting up.

/* global __TIDEMOTE_SHADERS__ */
/** A module's text with the version of the page's shaders at its end (none outside the built page), and which writing
 *  of it this is where it is kept in Chrome's cache by writing it again (gen; Engine._keepShaders). Chrome knows a
 *  compiled shader by its module's text, comments and all, so after an update every pipeline compiles again, in the
 *  order that keeps what Begin needs (Engine._compile), into a cache freshShaders has just emptied. Were the unchanged
 *  ones found in its memory instead, they would not be written back to the emptied cache, would compile on the visit
 *  after, and written last would be the ones it loses from then on. */
export const stamped = (code, gen = 0) => (typeof __TIDEMOTE_SHADERS__ === 'undefined' && !gen ? code : `${code}\n// ${typeof __TIDEMOTE_SHADERS__ === 'undefined' ? '' : __TIDEMOTE_SHADERS__}${gen ? ` ${gen}` : ''}`);

const IDENT = /[A-Za-z_]\w*/g;
const NAMED = /^(?:@\w+\s*(?:\((?:[^()]|\([^()]*\))*\))?\s*)*(fn|struct|const|override|var|alias|diagnostic|enable|requires|const_assert)\b\s*(?:<[^>]*>\s*)?(\w+)?/;

/** WGSL without its comments (block ones nest) and with every run of spaces and newlines made one: the text a shader
 *  cache keys on then stands whatever is said about the code. A newline is kept after each top-level declaration. */
export function bare(code) {
  let s = code;
  if (s.includes('/*')) {
    let out = '', d = 0;
    for (let i = 0; i < s.length; i++) {
      if (!d && s[i] === '/' && s[i + 1] === '/') { const e = s.indexOf('\n', i); out += s.slice(i, e < 0 ? s.length : e); i = (e < 0 ? s.length : e) - 1; }
      else if (s[i] === '/' && s[i + 1] === '*') { d++; i++; }
      else if (d && s[i] === '*' && s[i + 1] === '/') { d--; i++; out += ' '; }
      else if (!d) out += s[i];
    }
    s = out;
  }
  return s.replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * A module's top-level declarations. only(entries): the module with just those entry points and everything they reach,
 * by name, in the order written (a local that shares a declaration's name keeps it: more than needed, never less).
 * `keep` names more to keep, as the overrides a pipeline sets must be in its module even where nothing reads them.
 */
export function wgslParts(code) {
  const s = bare(code), parts = [], byName = new Map();
  let depth = 0, start = 0;
  const cut = (end) => {
    const text = s.slice(start, end).trim();
    start = end;
    if (!text || text === ';') return;
    const m = NAMED.exec(text);
    if (!m) throw new Error(`wgslParts: not a declaration: ${text.slice(0, 80)}`);
    const part = { text, name: m[1] === 'diagnostic' || m[1] === 'enable' || m[1] === 'requires' || m[1] === 'const_assert' ? null : m[2], uses: null };
    if (part.name) byName.set(part.name, parts.length);
    parts.push(part);
  };
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === 123) depth++; // {
    else if (c === 125) { if (--depth === 0) cut(i + 1); } // }
    else if (c === 59 && depth === 0) cut(i + 1); // ;
  }
  cut(s.length);
  const usesOf = (p) => (p.uses ??= [...new Set(p.text.match(IDENT))].map((w) => byName.get(w)).filter((i) => i !== undefined));
  return {
    names: [...byName.keys()],
    only(entries, keep = []) {
      const on = new Uint8Array(parts.length), todo = [];
      const add = (i) => { if (!on[i]) { on[i] = 1; todo.push(i); } };
      for (const n of [...entries, ...keep]) {
        const i = byName.get(n);
        if (i === undefined) throw new Error(`wgslParts: no ${n} in the module`);
        add(i);
      }
      parts.forEach((p, i) => { if (!p.name) add(i); });
      while (todo.length) for (const i of usesOf(parts[todo.pop()])) add(i);
      return parts.filter((_, i) => on[i]).map((p) => p.text).join('\n');
    },
  };
}
