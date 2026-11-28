'use strict';
/* Live coding labs. Labs.mount(spec, ctx) -> { el, evaluate() }
   ctx = { mode:'lesson'|'exam', update(res) }  res = { frac:0..1, pass, answer, detail } */
const Labs = (() => {
  const kinds = {};
  const state = { blind: false };   // true in the FINAL exam: no per-check feedback
  const ENV = { web: ['🌐', 'Live Web Lab'], js: ['⚙️', 'JavaScript Lab'], sql: ['🗄️', 'SQL Lab'], sheet: ['📊', 'Spreadsheet Lab'], git: ['🌿', 'Git Terminal'], unit: ['🧪', 'Unit-Test Lab'], trace: ['📋', 'Trace Table'], debug: ['🔧', 'Debug Lab'], label: ['🏷️', 'Label the Diagram'] };

  function shell(spec, ctx, { controls = [], body }) {
    const [ic, nm] = ENV[spec.env] || ['💻', 'Lab'];
    const hint = h('div');
    const ctl = [...controls];
    if (spec.hint && ctx.mode !== 'exam') ctl.push(h('button.btn.sm.ghost', { onclick: () => { hint.innerHTML = ''; hint.appendChild(h('div.callout.tip', h('b', '💡 Hint'), h('span', { html: spec.hint }))); } }, '💡 Hint'));
    return h('div.lab',
      h('div.lab-h', h('b', ic + ' ' + (spec.title || nm)), h('span.tag.purple', nm), h('span.grow'), ...ctl),
      h('div.lab-body', spec.brief ? h('div.prose', { html: spec.brief }) : null, hint, body));
  }

  function checkList(items, results) {
    if (state.blind) return h('div.callout', h('b', '🔒 Hidden in the final exam'), 'Check results are not shown. Run your work, review it carefully, then move on.');
    const ul = h('ul.checks');
    items.forEach((c, i) => {
      const r = results ? results[i] : null;
      ul.appendChild(h('li' + (r == null ? '' : r ? '.ok' : '.no'), h('span.dot', r == null ? '⬜' : r ? '✅' : '❌'), h('span', c.hid ? '🔒 Hidden test' + (r === false ? ' failed: think about edge cases!' : r ? ' passed' : '') : (c.label || c.name))));
    });
    return ul;
  }

  function finish(ctx, st, extra) {
    Object.assign(st, extra || {});
    st.pass = st.frac >= 0.999;
    ctx.update(st);
    return st;
  }

  /* =============== WEB (HTML / CSS / JS with live preview) =============== */
  kinds.web = (spec, ctx) => {
    const files = Object.assign({ html: '', css: '', js: '' }, spec.files);
    const show = spec.show || ['html', 'css', 'js'];
    const eds = {}; let cur = show[0], timer, st = { frac: 0, pass: false }, seq = 0;
    const sb = makeSandbox(spec.previewH || 280);
    const con = h('div.console', { style: { marginTop: '8px', minHeight: '40px', maxHeight: '100px' } });
    const checksBox = h('div');
    sb.onConsole = d => con.appendChild(h('div' + (d.k === 'error' ? '.e' : d.k === 'warn' ? '.w' : ''), d.a.join(' ')));
    const edBox = h('div');
    const tabs = h('div.tabs', show.map(f => h('button.tab' + (f === cur ? '.on' : ''), { onclick: e => { cur = f; $$('.tab', tabs).forEach(t => t.classList.remove('on')); e.target.classList.add('on'); Object.entries(eds).forEach(([k, ed]) => ed.el.classList.toggle('hidden', k !== f)); } }, f.toUpperCase())));
    show.forEach(f => { const ed = CodeEditor({ value: files[f], lang: f, label: ({ html: 'index.html', css: 'styles.css', js: 'script.js' })[f], rows: spec.rows || 11, onChange: () => { clearTimeout(timer); timer = setTimeout(run, 450); } }); eds[f] = ed; ed.el.classList.toggle('hidden', f !== cur); edBox.appendChild(ed.el); });
    const val = f => (eds[f] ? eds[f].value : files[f]);
    async function run() {
      const my = ++seq;
      con.innerHTML = '';
      await sb.load(buildSandboxDoc({ html: val('html'), css: val('css'), js: val('js') }));
      await sleep(spec.wait || 120);
      if (my !== seq) return st;
      const checks = spec.checks || [];
      const res = checks.length ? await sb.runChecks(checks.map(c => c.js)) : [];
      if (my !== seq) return st;
      checksBox.innerHTML = ''; checksBox.appendChild(checkList(checks, res));
      const ok = res.filter(Boolean).length;
      return finish(ctx, st, { frac: checks.length ? ok / checks.length : 1, answer: JSON.stringify({ html: val('html'), css: val('css'), js: val('js') }), detail: ok + '/' + checks.length + ' checks' });
    }
    const body = h('div', h('div.split', h('div', tabs, edBox), h('div', h('div.preview', h('div.ph', h('i', { style: { background: '#ff6b8b' } }), h('i', { style: { background: '#ffc46b' } }), h('i', { style: { background: '#2dd4a0' } }), ' LIVE PREVIEW'), sb.frame), show.includes('js') ? con : null)), checksBox);
    const controls = [h('button.btn.sm.green', { onclick: run }, '▶ Run'), h('button.btn.sm.ghost', { onclick: () => { show.forEach(f => { eds[f].value = files[f]; }); run(); } }, '↺ Reset')];
    if (spec.solution && ctx.mode !== 'exam') controls.push(h('button.btn.sm.ghost', { onclick: async () => { if (await confirmBox('Show solution?', 'Try the hint first! Peeking is allowed, but you learn more by solving it yourself.', 'Show solution', 'Keep trying')) show.forEach(f => { if (spec.solution[f] != null) eds[f].value = spec.solution[f]; }); } }, '👀 Solution'));
    const el = shell(spec, ctx, { controls, body });
    setTimeout(run, 50);
    return { el, evaluate: run };
  };

  /* =============== JS (function + tests, runs in a Web Worker) =============== */
  kinds.js = (spec, ctx) => {
    const ed = CodeEditor({ value: spec.starter || '', lang: 'js', label: 'script.js', rows: spec.rows || 13, onRun: () => run() });
    const con = h('div.console', { style: { minHeight: '60px' } }, h('span.faint', 'Console output appears here. Press ▶ Run or Ctrl+Enter.'));
    const checksBox = h('div'); let st = { frac: 0, pass: false };
    const tests = spec.tests || [];
    async function run() {
      con.innerHTML = '';
      const r = await runInWorker({ t: 'js', code: ed.value, tests: tests.map(t => t.js) }, d => con.appendChild(h('div' + (d.k === 'error' ? '.e' : d.k === 'warn' ? '.w' : ''), d.a.join(' '))));
      if (r.err) con.appendChild(h('div.e', '⚠ ' + r.err));
      if (!con.children.length) con.appendChild(h('span.faint', '(no console output)'));
      checksBox.innerHTML = ''; checksBox.appendChild(checkList(tests, r.res));
      const ok = (r.res || []).filter(Boolean).length;
      return finish(ctx, st, { frac: tests.length ? ok / tests.length : 1, answer: ed.value, detail: ok + '/' + tests.length + ' tests' });
    }
    const controls = [h('button.btn.sm.green', { onclick: run }, '▶ Run & test'), h('button.btn.sm.ghost', { onclick: () => { ed.value = spec.starter || ''; } }, '↺ Reset')];
    if (spec.solution && ctx.mode !== 'exam') controls.push(h('button.btn.sm.ghost', { onclick: async () => { if (await confirmBox('Show solution?', 'Try the hint first!', 'Show solution', 'Keep trying')) ed.value = spec.solution; } }, '👀 Solution'));
    const el = shell(spec, ctx, { controls, body: h('div', ed.el, h('div.row', { style: { margin: '6px 0 2px' } }, h('b.muted', 'Console')), con, checksBox) });
    return { el, evaluate: run };
  };

  /* =============== UNIT (write tests; graded against a correct impl and buggy mutants) =============== */
  kinds.unit = (spec, ctx) => {
    const implView = CodeEditor({ value: spec.impl, lang: 'js', label: 'the function under test (read-only)', rows: Math.min(12, spec.impl.split('\n').length + 1), readOnly: true });
    const ed = CodeEditor({ value: spec.starter || "test('example', () => {\n  expect(1 + 1).toBe(2);\n});\n", lang: 'js', label: 'tests.js', rows: spec.rows || 14, onRun: () => run() });
    const out = h('div'); let st = { frac: 0, pass: false };
    async function run() {
      out.innerHTML = '';
      const good = await runInWorker({ t: 'unit', impl: spec.impl, tests: ed.value });
      const cnt = (good.out || []).length;
      const badOnGood = (good.out || []).filter(x => !x.ok);
      const lines = [];
      lines.push(h('p', h('b', 'Against the correct function: '), cnt + ' test(s) ran' + (state.blind ? '' : ', '), state.blind ? null : (badOnGood.length ? h('span.tag.bad', badOnGood.length + ' failed') : h('span.tag.ok', 'all passed'))));
      if (!state.blind) badOnGood.forEach(x => lines.push(h('div.sqlerr', { style: { margin: '4px 0' } }, '✖ ' + x.n + ': ' + x.e)));
      let killed = 0;
      const ml = [];
      for (let i = 0; i < spec.mutants.length; i++) {
        const r = await runInWorker({ t: 'unit', impl: spec.mutants[i].impl, tests: ed.value });
        const k = (r.out || []).some(x => !x.ok); if (k) killed++;
        ml.push(h('li' + (k ? '.ok' : '.no'), h('span.dot', k ? '✅' : '❌'), h('span', (ctx.mode === 'exam' ? 'Faulty version ' + (i + 1) : spec.mutants[i].name) + (k ? ': caught by your tests' : ': SURVIVED: your tests did not detect this bug'))));
      }
      lines.push(state.blind ? h('div.callout', h('b', '🔒 Bug-detection results are hidden in the final exam'), 'Write thorough tests: normal cases, boundaries and error cases.') : h('div', h('p', h('b', 'Bug detection: '), killed + ' of ' + spec.mutants.length + ' faulty versions caught'), h('ul.checks', ml)));
      const min = spec.min || 3;
      if (cnt < min) lines.push(h('div.callout.warn', 'Write at least ' + min + ' tests (you have ' + cnt + ').'));
      let frac = (badOnGood.length ? 0 : 0.35) + 0.65 * (killed / spec.mutants.length);
      if (cnt < min) frac = Math.min(frac, 0.3);
      out.append(...lines);
      return finish(ctx, st, { frac: Math.round(frac * 100) / 100, answer: ed.value, detail: 'tests:' + cnt + ' killed:' + killed + '/' + spec.mutants.length });
    }
    const el = shell(spec, ctx, { controls: [h('button.btn.sm.green', { onclick: run }, '▶ Run my tests')],
      body: h('div', h('div.callout.fun', h('b', 'Test API'), h('code', "test('name', () => { expect(fn(args)).toBe(value); })"), '. Also: ', h('code', 'toEqual, toBeTruthy, toBeFalsy, toBeCloseTo, toThrow, not.toBe'), '.'), h('div.split', implView.el, ed.el), out) });
    return { el, evaluate: run };
  };

  /* =============== TRACE TABLE =============== */
  kinds.trace = (spec, ctx) => {
    const inputs = []; let st = { frac: 0, pass: false };
    const tbl = h('table.res', h('tr', h('th', 'Step'), spec.cols.map(c => h('th', c))));
    spec.rows.forEach((row, ri) => {
      const tr = h('tr', h('td', String(ri + 1)));
      row.forEach((v, ci) => {
        if (v === null) { tr.appendChild(h('td', spec.given && spec.given[ri] ? String(spec.given[ri][ci]) : '')); inputs.push(null); return; }
        const inp = h('input', { type: 'text', style: { width: '80px', padding: '4px 6px' } }); inputs.push({ inp, v }); tr.appendChild(h('td', inp));
      });
      tbl.appendChild(tr);
    });
    const norm = s => String(s).trim().toLowerCase().replace(/^"|"$/g, '');
    function check() {
      let ok = 0, tot = 0;
      inputs.forEach(x => { if (!x) return; tot++; const good = norm(x.inp.value) === norm(x.v); if (!state.blind) x.inp.style.borderColor = good ? 'var(--green)' : 'var(--bad)'; if (good) ok++; });
      return Promise.resolve(finish(ctx, st, { frac: tot ? ok / tot : 1, answer: inputs.filter(Boolean).map(x => x.inp.value).join(','), detail: ok + '/' + tot + ' cells' }));
    }
    const code = h('pre.code', { html: highlight(spec.code, 'js') });
    const el = shell(spec, ctx, { controls: [h('button.btn.sm.green', { onclick: check }, '✔ Check')], body: h('div.split', code, h('div.tbl-scroll', { style: { maxHeight: '340px' } }, tbl)) });
    return { el, evaluate: check };
  };

  /* =============== DEBUG (spot errors in code/pseudocode) =============== */
  kinds.debug = (spec, ctx) => {
    const types = spec.types || ['Syntax error', 'Logic error', 'Runtime error', 'Semantic error'];
    const n = spec.errors.length; const rows = []; let st = { frac: 0, pass: false };
    const code = h('div.card.flat', { style: { padding: '8px' } }, spec.lines.map((l, i) => h('div.codeline', h('span.ln', String(i + 1)), h('span', { style: { whiteSpace: 'pre' } }, l))));
    const tbl = h('table.t', h('tr', ['#', 'Line', 'Error type', 'What is wrong?', 'How to fix it'].map(x => h('th', x))));
    for (let i = 0; i < n; i++) {
      const r = { line: h('input', { type: 'number', min: 1, style: { width: '70px' } }), type: h('select', h('option', { value: '' }, 'Select type'), types.map(t => h('option', { value: t }, t))), what: h('input', { type: 'text', placeholder: 'describe the error' }), fix: h('input', { type: 'text', placeholder: 'corrected code / action' }) };
      rows.push(r); tbl.appendChild(h('tr', h('td', String(i + 1)), h('td', r.line), h('td', r.type), h('td', r.what), h('td', r.fix)));
    }
    function check() {
      const used = new Set(); let score = 0; const notes = [];
      rows.forEach(r => {
        const ln = Number(r.line.value); const e = spec.errors.find(x => x.line === ln && !used.has(x.line));
        if (!e) { if (!state.blind) r.line.style.borderColor = 'var(--bad)'; return; }
        used.add(e.line); if (!state.blind) r.line.style.borderColor = 'var(--green)'; let s = .5;
        if (e.type && r.type.value === e.type) { s += .2; if (!state.blind) r.type.style.borderColor = 'var(--green)'; } else if (!state.blind) r.type.style.borderColor = 'var(--bad)';
        const txt = (r.what.value + ' ' + r.fix.value).toLowerCase();
        if (e.fix && e.fix.some(p => new RegExp(p, 'i').test(txt))) s += .3;
        else notes.push('Line ' + ln + ': ' + (e.explain || ''));
        score += s;
      });
      const box = $('.dbg-notes', el); if (box) { box.innerHTML = ''; if (ctx.mode !== 'exam') notes.forEach(t => box.appendChild(h('div.callout.tip', t))); }
      return Promise.resolve(finish(ctx, st, { frac: Math.min(1, score / n), answer: rows.map(r => `L${r.line.value} | ${r.type.value} | ${r.what.value} | ${r.fix.value}`).join('\n'), detail: 'found ' + used.size + '/' + n }));
    }
    const el = shell(spec, ctx, { controls: [h('button.btn.sm.green', { onclick: check }, '✔ Check my findings')], body: h('div', code, h('p.muted', 'Find ' + n + ' errors. For each: line number, type, what is wrong and how to fix it.'), h('div.tbl-scroll', { style: { maxHeight: 'none' } }, tbl), h('div.dbg-notes')) });
    return { el, evaluate: check };
  };

  /* =============== LABEL (fill the numbered hotspots on a diagram) =============== */
  kinds.label = (spec, ctx) => {
    const sels = {}; let st = { frac: 0, pass: false };
    const dg = Diagram.el(spec.diagram);
    const list = h('div.grid.g3');
    Object.keys(spec.answers).forEach(k => {
      const s = h('select', h('option', { value: '' }, 'Select answer'), spec.options.map(o => h('option', { value: o }, o)));
      sels[k] = s; list.appendChild(h('div.row', { style: { flexWrap: 'nowrap' } }, h('span.pill', { style: { background: 'var(--pink)', color: '#fff', minWidth: '34px', justifyContent: 'center' } }, k), s));
    });
    function check() {
      let ok = 0; const keys = Object.keys(spec.answers);
      keys.forEach(k => { const good = sels[k].value.toLowerCase() === String(spec.answers[k]).toLowerCase(); if (!state.blind) sels[k].style.borderColor = good ? 'var(--green)' : 'var(--bad)'; if (good) ok++; });
      return Promise.resolve(finish(ctx, st, { frac: ok / keys.length, answer: keys.map(k => k + '=' + sels[k].value).join('; '), detail: ok + '/' + keys.length }));
    }
    const el = shell(spec, ctx, { controls: [h('button.btn.sm.green', { onclick: check }, '✔ Check labels')], body: h('div', dg, h('div', { style: { marginTop: '12px' } }, list)) });
    return { el, evaluate: check };
  };

  function mount(spec, ctx) {
    const k = kinds[spec.env];
    if (!k) return { el: h('div.callout.warn', 'Unknown lab type: ' + spec.env), evaluate: async () => ({ frac: 0 }) };
    const lab = k(spec, ctx);
    // most labs keep their work in form fields; the spreadsheet and Git terminal bring their own
    const fields = () => [...lab.el.querySelectorAll('textarea, input, select')];
    if (!lab.snapshot) lab.snapshot = () => fields().map(x => x.value);
    if (!lab.restore) lab.restore = values => fields().forEach((x, i) => {
      if (x.readOnly || values[i] == null) return;
      x.value = values[i];
      x.dispatchEvent(new Event(x.tagName === 'SELECT' ? 'change' : 'input'));
    });
    return lab;
  }
  return { mount, kinds, shell, checkList, finish, state };
})();
