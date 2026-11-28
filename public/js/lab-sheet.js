'use strict';
/* Spreadsheet lab: a small Excel-like grid with a real formula engine. */
const SheetEngine = (() => {
  const colName = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const colIdx = s => s.toUpperCase().split('').reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
  const key = (c, r) => colName(c) + (r + 1);
  const ERR = e => ({ e });
  const isErr = v => v && typeof v === 'object' && v.e;
  const TOK = /\s*(?:(\d+\.?\d*(?:[eE][+-]?\d+)?)|("(?:[^"]|"")*")|([A-Za-z_][A-Za-z0-9_.]*)(?=\s*\()|(\$?[A-Za-z]{1,3}\$?\d+(?::\$?[A-Za-z]{1,3}\$?\d+)?)(?![\w(])|(TRUE|FALSE)\b|(<=|>=|<>|[-+*\/^&=<>(),:;%]))/y;

  function tokenize(s) {
    const out = []; TOK.lastIndex = 0; let pos = 0;
    while (pos < s.length) {
      if (/^\s*$/.test(s.slice(pos))) break;
      TOK.lastIndex = pos; const m = TOK.exec(s);
      if (!m) throw ERR('#NAME?');
      pos = TOK.lastIndex;
      if (m[1] != null) out.push({ t: 'n', v: parseFloat(m[1]) }); else if (m[2] != null) out.push({ t: 's', v: m[2].slice(1, -1).replace(/""/g, '"') });
      else if (m[3] != null) out.push({ t: 'f', v: m[3].toUpperCase() }); else if (m[4] != null) out.push({ t: 'r', v: m[4].replace(/\$/g, '').toUpperCase() });
      else if (m[5] != null) out.push({ t: 'b', v: m[5] === 'TRUE' }); else out.push({ t: 'o', v: m[6] });
    }
    return out;
  }

  const num = v => { if (isErr(v)) throw v; if (v == null || v === '') return 0; if (typeof v === 'number') return v; if (typeof v === 'boolean') return v ? 1 : 0; const n = Number(v); if (isNaN(n)) throw ERR('#VALUE!'); return n; };
  const str = v => { if (isErr(v)) throw v; if (v == null) return ''; if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'; return String(v); };
  const flat = args => args.flatMap(a => a && a.range ? a.range.flat() : [a]);
  const nums = args => flat(args).filter(v => { if (isErr(v)) throw v; return typeof v === 'number'; });
  function crit(c) {
    if (typeof c === 'number') return v => v === c;
    const m = String(c).match(/^(<=|>=|<>|<|>|=)?(.*)$/); const op = m[1] || '=', rhs = m[2];
    const n = Number(rhs), isN = rhs !== '' && !isNaN(n);
    return v => {
      if (isN) { const x = typeof v === 'number' ? v : (v != null && v !== '' && !isNaN(Number(v)) ? Number(v) : NaN); if (isNaN(x)) return op === '<>'; return op === '=' ? x === n : op === '<>' ? x !== n : op === '<' ? x < n : op === '>' ? x > n : op === '<=' ? x <= n : x >= n; }
      const re = new RegExp('^' + rhs.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i'); const hit = re.test(v == null ? '' : String(v));
      return op === '<>' ? !hit : hit;
    };
  }
  // indexes of the cells that satisfy every (range, criterion) pair, starting at argument 'from'
  const pick = (a, from) => { const pairs = []; for (let i = from; i + 1 < a.length; i += 2) pairs.push([flat([a[i]]), crit(a[i + 1])]); if (!pairs.length) throw ERR('#VALUE!'); return pairs[0][0].map((_, i) => i).filter(i => pairs.every(([r, f]) => !isErr(r[i]) && f(r[i]))); };
  const FN = {
    SUM: a => nums(a).reduce((x, y) => x + y, 0), AVERAGE: a => { const n = nums(a); if (!n.length) throw ERR('#DIV/0!'); return n.reduce((x, y) => x + y, 0) / n.length; },
    MIN: a => { const n = nums(a); return n.length ? Math.min(...n) : 0; }, MAX: a => { const n = nums(a); return n.length ? Math.max(...n) : 0; },
    COUNT: a => flat(a).filter(v => typeof v === 'number').length, COUNTA: a => flat(a).filter(v => v != null && v !== '').length, COUNTBLANK: a => flat(a).filter(v => v == null || v === '').length,
    MEDIAN: a => { const n = nums(a).sort((x, y) => x - y); if (!n.length) throw ERR('#NUM!'); const m = Math.floor(n.length / 2); return n.length % 2 ? n[m] : (n[m - 1] + n[m]) / 2; },
    PRODUCT: a => nums(a).reduce((x, y) => x * y, 1),
    ABS: a => Math.abs(num(a[0])), SQRT: a => { const x = num(a[0]); if (x < 0) throw ERR('#NUM!'); return Math.sqrt(x); }, POWER: a => Math.pow(num(a[0]), num(a[1])), MOD: a => { const d = num(a[1]); if (!d) throw ERR('#DIV/0!'); const n = num(a[0]); return n - d * Math.floor(n / d); },
    INT: a => Math.floor(num(a[0])), ROUND: a => { const p = Math.pow(10, a[1] == null ? 0 : num(a[1])); const x = num(a[0]) * p; return Math.sign(x) * Math.round(Math.abs(x) + 1e-12) / p; },
    ROUNDUP: a => { const p = Math.pow(10, a[1] == null ? 0 : num(a[1])); const x = num(a[0]) * p; return Math.sign(x) * Math.ceil(Math.abs(x) - 1e-12) / p; }, ROUNDDOWN: a => { const p = Math.pow(10, a[1] == null ? 0 : num(a[1])); const x = num(a[0]) * p; return Math.sign(x) * Math.floor(Math.abs(x) + 1e-12) / p; },
    LEN: a => str(a[0]).length, UPPER: a => str(a[0]).toUpperCase(), LOWER: a => str(a[0]).toLowerCase(), TRIM: a => str(a[0]).trim().replace(/\s+/g, ' '),
    PROPER: a => str(a[0]).toLowerCase().replace(/\b\w/g, c => c.toUpperCase()), LEFT: a => str(a[0]).slice(0, a[1] == null ? 1 : num(a[1])), RIGHT: a => { const s = str(a[0]), n = a[1] == null ? 1 : num(a[1]); return n ? s.slice(-n) : ''; },
    MID: a => str(a[0]).substr(num(a[1]) - 1, num(a[2])), CONCATENATE: a => flat(a).map(str).join(''), CONCAT: a => flat(a).map(str).join(''), REPT: a => str(a[0]).repeat(Math.max(0, num(a[1]))),
    TEXTJOIN: a => flat(a.slice(2)).filter(v => v !== '' && v != null).map(str).join(str(a[0])),
    AND: a => flat(a).every(v => !!num(v)), OR: a => flat(a).some(v => !!num(v)), NOT: a => !num(a[0]),
    ISNUMBER: a => typeof a[0] === 'number', ISTEXT: a => typeof a[0] === 'string' && a[0] !== '', ISBLANK: a => a[0] == null || a[0] === '', ISERROR: a => !!isErr(a[0]),
    COUNTIF: a => { const f = crit(a[1]); return flat([a[0]]).filter(v => !isErr(v) && f(v)).length; },
    SUMIF: a => { const f = crit(a[1]); const r = flat([a[0]]); const s = a[2] ? flat([a[2]]) : r; return r.reduce((t, v, i) => t + (f(v) && typeof s[i] === 'number' ? s[i] : 0), 0); },
    AVERAGEIF: a => { const f = crit(a[1]); const r = flat([a[0]]); const s = a[2] ? flat([a[2]]) : r; const p = r.map((v, i) => f(v) && typeof s[i] === 'number' ? s[i] : null).filter(x => x !== null); if (!p.length) throw ERR('#DIV/0!'); return p.reduce((x, y) => x + y, 0) / p.length; },
    VLOOKUP: a => { const t = a[1].range, k = a[0], ci = num(a[2]) - 1, exact = a[3] === false || (a[3] != null && !num(a[3])); if (ci < 0 || ci >= t[0].length) throw ERR('#REF!'); if (exact) { const row = t.find(r => String(r[0]).toLowerCase() === String(k).toLowerCase()); if (!row) throw ERR('#N/A'); return row[ci] == null ? 0 : row[ci]; } let best = null; for (const r of t) if (r[0] <= k) best = r; if (!best) throw ERR('#N/A'); return best[ci]; },
    HLOOKUP: a => { const t = a[1].range, k = a[0], ri = num(a[2]) - 1; const c = t[0].findIndex(v => String(v).toLowerCase() === String(k).toLowerCase()); if (c < 0) throw ERR('#N/A'); return t[ri][c]; },
    INDEX: a => { const t = a[0].range; const r = num(a[1]) - 1, c = a[2] == null ? 0 : num(a[2]) - 1; if (!t[r] || t[r][c] === undefined) throw ERR('#REF!'); return t[r][c]; },
    MATCH: a => { const v = flat([a[1]]); const t = a[2] == null ? 1 : num(a[2]); const i = t === 0 ? v.findIndex(x => String(x).toLowerCase() === String(a[0]).toLowerCase()) : v.findIndex(x => x === a[0]); if (i < 0) throw ERR('#N/A'); return i + 1; },
    TODAY: () => Math.floor(Date.now() / 864e5) + 25569, PI: () => Math.PI,
    SUMPRODUCT: a => { const rs = a.map(x => flat([x])); return rs[0].reduce((t, _, i) => t + rs.reduce((p, r) => p * (typeof r[i] === 'number' ? r[i] : 0), 1), 0); },
    TEXT: a => { const f = str(a[1]); const x = num(a[0]); const m = f.match(/0\.(0+)/); if (/%/.test(f)) return (x * 100).toFixed(m ? m[1].length : 0) + '%'; if (m) return x.toFixed(m[1].length); return String(Math.round(x)); },
    SUMIFS: a => pick(a, 1).reduce((t, i) => { const v = flat([a[0]])[i]; return t + (typeof v === 'number' ? v : 0); }, 0),
    COUNTIFS: a => pick(a, 0).length,
    AVERAGEIFS: a => { const n = pick(a, 1).map(i => flat([a[0]])[i]).filter(v => typeof v === 'number'); if (!n.length) throw ERR('#DIV/0!'); return n.reduce((x, y) => x + y, 0) / n.length; },
    MAXIFS: a => { const n = pick(a, 1).map(i => flat([a[0]])[i]).filter(v => typeof v === 'number'); return n.length ? Math.max(...n) : 0; },
    MINIFS: a => { const n = pick(a, 1).map(i => flat([a[0]])[i]).filter(v => typeof v === 'number'); return n.length ? Math.min(...n) : 0; },
    IFS: a => { for (let i = 0; i + 1 < a.length; i += 2) if (num(a[i])) return a[i + 1]; throw ERR('#N/A'); },
    SWITCH: a => { for (let i = 1; i + 1 < a.length; i += 2) if (String(a[i]).toLowerCase() === String(a[0]).toLowerCase()) return a[i + 1]; if (a.length % 2 === 0) return a[a.length - 1]; throw ERR('#N/A'); },
    PMT: a => { const r = num(a[0]), n = num(a[1]), pv = num(a[2]); if (!n) throw ERR('#NUM!'); return r ? -pv * r / (1 - Math.pow(1 + r, -n)) : -pv / n; },
    NPER: a => { const r = num(a[0]), pmt = num(a[1]), pv = num(a[2]); if (!r) { if (!pmt) throw ERR('#NUM!'); return -pv / pmt; } const x = pmt / (pmt + pv * r); if (!(x > 0)) throw ERR('#NUM!'); return Math.log(x) / Math.log(1 + r); },
    WEEKDAY: a => (Math.floor(num(a[0])) + 6) % 7 + 1,
    WORKDAY: a => { let d = Math.floor(num(a[0])), left = Math.trunc(num(a[1])); const step = Math.sign(left); while (left !== 0) { d += step; const w = (d + 6) % 7; if (w !== 0 && w !== 6) left -= step; } return d; },
    NOW: () => Date.now() / 864e5 + 25569,
  };
  const LAZY = new Set(['IF', 'IFERROR']);

  class Sheet {
    constructor(raw) { this.raw = Object.assign({}, raw); this.memo = {}; this.stack = new Set(); }
    set(k, v) { if (v === '' || v == null) delete this.raw[k]; else this.raw[k] = String(v); this.memo = {}; }
    val(k) {
      if (k in this.memo) return this.memo[k];
      const raw = this.raw[k];
      let v;
      if (raw === undefined || raw === '') v = null;
      else if (typeof raw === 'string' && raw[0] === '=') {
        if (this.stack.has(k)) return ERR('#REF!');
        this.stack.add(k);
        try { v = this.evalFormula(raw.slice(1)); } catch (e) { v = isErr(e) ? e : ERR('#NAME?'); }
        this.stack.delete(k);
      } else if (raw !== '' && !isNaN(Number(raw)) && raw.trim() !== '') v = Number(raw);
      else if (/^(true|false)$/i.test(raw)) v = raw.toLowerCase() === 'true';
      else v = raw;
      this.memo[k] = v; return v;
    }
    range(a, b) {
      const [, c1, r1] = a.match(/^([A-Z]+)(\d+)$/), [, c2, r2] = b.match(/^([A-Z]+)(\d+)$/);
      const x1 = Math.min(colIdx(c1), colIdx(c2)), x2 = Math.max(colIdx(c1), colIdx(c2)), y1 = Math.min(+r1, +r2), y2 = Math.max(+r1, +r2);
      const rows = []; for (let r = y1; r <= y2; r++) { const row = []; for (let c = x1; c <= x2; c++) row.push(this.val(key(c, r - 1))); rows.push(row); }
      return { range: rows };
    }
    evalFormula(src) {
      const toks = tokenize(src); let p = 0; const self = this;
      const peek = () => toks[p], eat = () => toks[p++], isOp = o => toks[p] && toks[p].t === 'o' && toks[p].v === o;
      function cmp() {
        let l = concat();
        while (toks[p] && toks[p].t === 'o' && ['=', '<>', '<', '>', '<=', '>='].includes(toks[p].v)) {
          const op = eat().v, r = concat(), L = l; l = (() => { const a = L(), b = r(); if (isErr(a)) return a; if (isErr(b)) return b; let x = a == null ? (typeof b === 'string' ? '' : 0) : a, y = b == null ? (typeof a === 'string' ? '' : 0) : b; if (typeof x === 'string' && typeof y === 'string') { x = x.toLowerCase(); y = y.toLowerCase(); } return op === '=' ? x === y : op === '<>' ? x !== y : op === '<' ? x < y : op === '>' ? x > y : op === '<=' ? x <= y : x >= y; });
        }
        return l;
      }
      function concat() { let l = add(); while (isOp('&')) { eat(); const r = add(), L = l; l = () => { try { return str(L()) + str(r()); } catch (e) { return e; } }; } return l; }
      function add() { let l = mul(); while (isOp('+') || isOp('-')) { const op = eat().v, r = mul(), L = l; l = () => { try { return op === '+' ? num(L()) + num(r()) : num(L()) - num(r()); } catch (e) { return e; } }; } return l; }
      function mul() { let l = pow(); while (isOp('*') || isOp('/')) { const op = eat().v, r = pow(), L = l; l = () => { try { const a = num(L()), b = num(r()); if (op === '/' && b === 0) return ERR('#DIV/0!'); return op === '*' ? a * b : a / b; } catch (e) { return e; } }; } return l; }
      function pow() { let l = unary(); while (isOp('^')) { eat(); const r = unary(), L = l; l = () => { try { return Math.pow(num(L()), num(r())); } catch (e) { return e; } }; } return l; }
      function unary() { if (isOp('-')) { eat(); const u = unary(); return () => { try { return -num(u()); } catch (e) { return e; } }; } if (isOp('+')) { eat(); return unary(); } return postfix(); }
      function postfix() { let l = atom(); while (isOp('%')) { eat(); const L = l; l = () => { try { return num(L()) / 100; } catch (e) { return e; } }; } return l; }
      function atom() {
        const t = eat(); if (!t) throw ERR('#NAME?');
        if (t.t === 'n') return () => t.v; if (t.t === 's') return () => t.v; if (t.t === 'b') return () => t.v;
        if (t.t === 'r') { if (t.v.includes(':')) { const [a, b] = t.v.split(':'); return () => self.range(a, b); } return () => self.val(t.v); }
        if (t.t === 'o' && t.v === '(') { const e = cmp(); if (!isOp(')')) throw ERR('#NAME?'); eat(); return e; }
        if (t.t === 'f') {
          if (!isOp('(')) throw ERR('#NAME?'); eat(); const args = [];
          if (!isOp(')')) { for (;;) { if (isOp(',') || isOp(';')) args.push(() => null); else args.push(cmp()); if (isOp(',') || isOp(';')) { eat(); if (isOp(')')) { args.push(() => null); break; } continue; } break; } }
          if (!isOp(')')) throw ERR('#NAME?'); eat();
          const name = t.v;
          if (name === 'IF') return () => { try { const c = args[0](); if (isErr(c)) return c; return num(c) ? (args[1] ? args[1]() : true) : (args[2] ? args[2]() : false); } catch (e) { return e; } };
          if (name === 'IFERROR') return () => { try { const v = args[0](); return isErr(v) ? args[1]() : v; } catch (e) { return args[1](); } };
          if (!FN[name]) throw ERR('#NAME?');
          return () => { try { const vals = args.map(a => a()); for (const v of vals) if (isErr(v)) return v; const r = FN[name](vals); return r === undefined || (typeof r === 'number' && !isFinite(r)) ? ERR('#NUM!') : r; } catch (e) { return isErr(e) ? e : ERR('#VALUE!'); } };
        }
        throw ERR('#NAME?');
      }
      const f = cmp(); if (p < toks.length) throw ERR('#NAME?');
      const v = f(); return v && v.range ? ERR('#VALUE!') : v;
    }
  }
  const show = v => { if (v == null) return ''; if (isErr(v)) return v.e; if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'; if (typeof v === 'number') return String(Number(v.toPrecision(12))); return String(v); };
  return { Sheet, colName, colIdx, key, show, isErr };
})();

Labs.kinds.sheet = (spec, ctx) => {
  const { Sheet, colName, key, show, isErr } = SheetEngine;
  const R = spec.rows || 10, C = spec.cols || 6, locked = new Set(spec.locked || []), hdr = new Set(spec.hdr || [1]);
  const sh = new Sheet(spec.data || {});
  let sel = { c: 0, r: 0 }, anchor = { c: 0, r: 0 }, editing = null, dragging = false, st = { frac: 0, pass: false };
  const tds = {};
  const bar = h('input', { type: 'text', placeholder: 'select a cell, type a value or a formula like =SUM(B2:B6)' });
  const nameBox = h('div.nm', 'A1'); const status = h('div.legend', { style: { margin: '6px 0' } });
  const checksBox = h('div');
  const table = h('table');
  table.appendChild(h('tr', h('th.rh', ''), Array.from({ length: C }, (_, c) => h('th', colName(c)))));
  for (let r = 0; r < R; r++) {
    const tr = h('tr', h('th.rh', String(r + 1)));
    for (let c = 0; c < C; c++) {
      const k = key(c, r); const d = h('div'); const td = h('td', { 'data-k': k }, d); tds[k] = { td, d };
      td.addEventListener('mousedown', e => { if (editing && e.target.tagName === 'INPUT') return; commit(); sel = { c, r }; if (!e.shiftKey) anchor = { c, r }; dragging = true; refreshSel(); });
      td.addEventListener('mouseover', () => { if (dragging) { sel = { c, r }; refreshSel(); } });
      td.addEventListener('dblclick', () => startEdit());
      tr.appendChild(td);
    }
    table.appendChild(tr);
  }
  addEventListener('mouseup', () => { dragging = false; });
  const wrap = h('div.sheet', { tabindex: '0', style: { maxHeight: (spec.height || 340) + 'px' } }, table);

  function rangeBox() { return { c1: Math.min(sel.c, anchor.c), c2: Math.max(sel.c, anchor.c), r1: Math.min(sel.r, anchor.r), r2: Math.max(sel.r, anchor.r) }; }
  function paint() {
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const k = key(c, r), v = sh.val(k), x = tds[k];
      if (editing === k) continue;
      x.d.textContent = show(v); x.td.classList.toggle('n', typeof v === 'number'); x.td.classList.toggle('err', !!isErr(v)); x.td.classList.toggle('hdr', hdr.has(r + 1));
      x.td.style.background = locked.has(k) ? 'color-mix(in srgb,var(--card2) 70%,transparent)' : '';
    }
  }
  function refreshSel() {
    const b = rangeBox(); const k = key(sel.c, sel.r);
    Object.entries(tds).forEach(([kk, x]) => { const m = kk.match(/^([A-Z]+)(\d+)$/), c = SheetEngine.colIdx(m[1]), r = +m[2] - 1; x.td.classList.toggle('sel', kk === k); x.td.classList.toggle('rng', c >= b.c1 && c <= b.c2 && r >= b.r1 && r <= b.r2 && !(b.c1 === b.c2 && b.r1 === b.r2)); });
    nameBox.textContent = k; if (!editing) bar.value = sh.raw[k] || '';
    const vals = []; for (let r = b.r1; r <= b.r2; r++) for (let c = b.c1; c <= b.c2; c++) { const v = sh.val(key(c, r)); if (typeof v === 'number') vals.push(v); }
    status.textContent = vals.length > 1 ? `Selection → Sum: ${Number(vals.reduce((a, x) => a + x, 0).toPrecision(10))}   Average: ${Number((vals.reduce((a, x) => a + x, 0) / vals.length).toPrecision(8))}   Count: ${vals.length}   Min: ${Math.min(...vals)}   Max: ${Math.max(...vals)}` : '';
  }
  function startEdit(initial) {
    const k = key(sel.c, sel.r); if (locked.has(k)) { toast('That cell is locked 🔒'); return; }
    if (editing) commit();
    editing = k; const x = tds[k]; x.d.textContent = '';
    const inp = h('input', { type: 'text', value: initial != null ? initial : (sh.raw[k] || '') }); x.d.appendChild(inp); inp.focus();
    inp.addEventListener('input', () => { bar.value = inp.value; });
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); commit(); move(0, 1); wrap.focus(); } else if (e.key === 'Tab') { e.preventDefault(); commit(); move(e.shiftKey ? -1 : 1, 0); wrap.focus(); } else if (e.key === 'Escape') { editing = null; paint(); refreshSel(); wrap.focus(); }
    });
    inp.addEventListener('blur', () => setTimeout(() => { if (editing === k) commit(); }, 60));
  }
  function commit() {
    if (!editing) return; const k = editing; const inp = tds[k].d.querySelector('input'); const v = inp ? inp.value : sh.raw[k];
    editing = null; if (inp) { sh.set(k, v); evaluate(); }
    paint(); refreshSel();
  }
  function move(dc, dr) { sel = { c: clamp(sel.c + dc, 0, C - 1), r: clamp(sel.r + dr, 0, R - 1) }; anchor = { ...sel }; refreshSel(); }
  wrap.addEventListener('keydown', e => {
    if (editing) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); move(0, 1); } else if (e.key === 'ArrowUp') { e.preventDefault(); move(0, -1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1, 0); } else if (e.key === 'ArrowRight' || e.key === 'Tab') { e.preventDefault(); move(1, 0); }
    else if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); startEdit(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { const b = rangeBox(); for (let r = b.r1; r <= b.r2; r++) for (let c = b.c1; c <= b.c2; c++) if (!locked.has(key(c, r))) sh.set(key(c, r), ''); evaluate(); paint(); refreshSel(); }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { e.preventDefault(); startEdit(e.key); }
  });
  bar.addEventListener('focus', () => { if (!editing) { const k = key(sel.c, sel.r); if (locked.has(k)) { wrap.focus(); return; } } });
  bar.addEventListener('keydown', e => { if (e.key === 'Enter') { const k = key(sel.c, sel.r); if (!locked.has(k)) { sh.set(k, bar.value); evaluate(); paint(); move(0, 1); wrap.focus(); } } });

  function evaluate() {
    const checks = spec.checks || []; let ok = 0;
    const results = checks.map(c => {
      const v = sh.val(c.cell), raw = sh.raw[c.cell] || '';
      if (c.formula && raw[0] !== '=') return false;
      if (c.uses && !new RegExp(c.uses, 'i').test(raw)) return false;
      if (c.eq === undefined) return true;
      if (typeof c.eq === 'number') return typeof v === 'number' && Math.abs(v - c.eq) <= (c.tol || 1e-6);
      return show(v).toLowerCase() === String(c.eq).toLowerCase();
    });
    results.forEach(r => { if (r) ok++; });
    checksBox.innerHTML = ''; if (checks.length) checksBox.appendChild(Labs.checkList(checks, results));
    const changed = Object.entries(sh.raw).filter(([k, v]) => (spec.data || {})[k] !== v).map(([k, v]) => `${k}: ${v}`).join('\n');
    return Labs.finish(ctx, st, { frac: checks.length ? ok / checks.length : 1, answer: changed, detail: ok + '/' + checks.length + ' checks' });
  }
  function chart() {
    const b = rangeBox(); const vals = [], labs = [];
    for (let r = b.r1; r <= b.r2; r++) for (let c = b.c1; c <= b.c2; c++) { const v = sh.val(key(c, r)); if (typeof v === 'number') { vals.push(v); const lab = b.c1 > 0 ? show(sh.val(key(b.c1 - 1, r))) : key(c, r); labs.push(lab); } }
    if (!vals.length) { toast('Select some numbers first (drag across cells) 📈'); return; }
    const mx = Math.max(...vals, 1), W = 520, H = 240, bw = Math.min(60, (W - 40) / vals.length - 8);
    const cols = ['#4f8cff', '#8b5cf6', '#f472b6', '#2dd4a0', '#38bdf8', '#e879f9'];
    const svg = `<svg viewBox="0 0 ${W} ${H + 30}" width="100%">` + vals.map((v, i) => { const hh = (v / mx) * (H - 40), x = 30 + i * ((W - 40) / vals.length); return `<rect x="${x}" y="${H - hh}" width="${bw}" height="${hh}" rx="6" fill="${cols[i % cols.length]}"/><text x="${x + bw / 2}" y="${H - hh - 6}" text-anchor="middle" class="dg-t" font-size="12">${Number(v.toPrecision(6))}</text><text x="${x + bw / 2}" y="${H + 16}" text-anchor="middle" class="dg-m">${esc(String(labs[i]).slice(0, 10))}</text>`; }).join('') + '</svg>';
    modal(h('div', h('h3', '📊 Chart of selection'), h('div.diagram', { html: svg }), h('button.btn', { style: { marginTop: '12px' }, onclick: e => e.target.closest('.modal-bg').remove() }, 'Close')));
  }
  paint(); refreshSel(); setTimeout(evaluate, 20);
  const controls = [h('button.btn.sm.ghost', { onclick: chart }, '📊 Chart selection'), h('button.btn.sm.ghost', { onclick: () => { Object.keys(sh.raw).forEach(k => delete sh.raw[k]); Object.assign(sh.raw, spec.data || {}); sh.memo = {}; paint(); refreshSel(); evaluate(); } }, '↺ Reset')];
  if (spec.fnHelp) controls.push(h('span.tag.blue', spec.fnHelp));
  const el = Labs.shell(spec, ctx, { controls, body: h('div', h('div.fbar', nameBox, bar), wrap, status, checksBox) });
  return { el, evaluate: async () => evaluate(), snapshot: () => Object.assign({}, sh.raw), restore: raw => { Object.keys(sh.raw).forEach(k => delete sh.raw[k]); Object.assign(sh.raw, raw); sh.memo = {}; paint(); refreshSel(); evaluate(); } };
};
