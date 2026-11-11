'use strict';
/* SQL lab: real SQLite (sql.js, WebAssembly) running in the browser. Shows result sets AND how tables change. */
let _sqlP = null;
function loadSql() {
  if (!_sqlP) _sqlP = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'vendor/sql-wasm.js';
    s.onload = () => initSqlJs({ locateFile: f => 'vendor/' + f }).then(res, rej);
    s.onerror = () => rej(new Error('Could not load the SQL engine'));
    document.head.appendChild(s);
  });
  return _sqlP;
}

Labs.kinds.sql = (spec, ctx) => {
  const ed = CodeEditor({ value: spec.starter || '', lang: 'sql', label: 'query.sql', rows: spec.rows || 8, onRun: () => run(true) });
  const resBox = h('div'), watchBox = h('div'), checksBox = h('div'), schemaBox = h('div');
  let st = { frac: 0, pass: false }, timer, seq = 0;
  const checks = spec.checks || [];

  const cell = v => v === null ? h('i.faint', 'NULL') : String(v);
  const table = (cols, rows, cls) => h('div.tbl-scroll', h('table.res', h('tr', cols.map(c => h('th', c))), rows.slice(0, 200).map(r => h('tr' + (cls ? '.' + cls : ''), r.map(v => h('td', cell(v)))))));
  const nv = v => v === null ? 'NULL' : typeof v === 'number' ? String(+v.toFixed(6)) : String(v).trim();
  const normRows = (rows, ordered) => { const a = rows.map(r => JSON.stringify(r.map(nv))); return ordered ? a : a.sort(); };
  const lastSet = (db, sql) => { const r = db.exec(sql); return r.length ? r[r.length - 1] : { columns: [], values: [] }; };

  function describe(db) {
    try {
      const t = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
      if (!t.length) return h('span.faint', 'No tables yet.');
      return h('div.row', t[0].values.map(([n]) => { const c = db.exec(`PRAGMA table_info("${n}")`); const cols = c.length ? c[0].values.map(x => (x[5] ? '🔑' : '') + x[1]).join(', ') : ''; return h('span.tag.blue', { title: cols }, h('b', n), ' (' + cols + ')'); }));
    } catch (e) { return null; }
  }

  async function run(manual) {
    const my = ++seq; let SQL;
    try { SQL = await loadSql(); } catch (e) { resBox.innerHTML = ''; resBox.appendChild(h('div.sqlerr', e.message)); return st; }
    const base = new SQL.Database(), db = new SQL.Database();
    try { if (spec.schema) { base.run(spec.schema); db.run(spec.schema); } db.run('PRAGMA foreign_keys = ON'); } catch (e) { resBox.innerHTML = ''; resBox.appendChild(h('div.sqlerr', 'Lab schema error: ' + e.message)); return st; }
    let last = null, err = null, modified = 0;
    try { const r = db.exec(ed.value); last = r.length ? r[r.length - 1] : null; modified = db.getRowsModified(); } catch (e) { err = e.message; }
    if (my !== seq) { base.close(); db.close(); return st; }
    resBox.innerHTML = '';
    if (err) { if (manual || !spec.quiet) resBox.appendChild(h('div.sqlerr', '⚠ ' + err)); }
    else if (last) resBox.append(h('div.row', h('b', 'Result'), h('span.tag.ok', last.values.length + ' row(s)')), table(last.columns, last.values));
    else resBox.appendChild(h('div.feedback.ok', '✔ Statement executed' + (modified ? ' — ' + modified + ' row(s) affected' : '') + '.', h('small', 'Look at the table view below to see exactly what changed.')));

    // table watch: show what changed
    watchBox.innerHTML = '';
    const watch = spec.watch || [];
    watch.forEach(tn => {
      let before = null, after = null;
      try { before = lastSet(base, `SELECT * FROM "${tn}"`); } catch (e) { /* table did not exist */ }
      try { after = lastSet(db, `SELECT * FROM "${tn}"`); } catch (e) { /* dropped / missing */ }
      const head = h('div.row', h('b', '📋 ' + tn), h('span.legend', h('span', '🟩 new / changed'), h('span', '🟥 removed')));
      if (!after) { watchBox.append(h('div.card.flat.tight', head, h('p.faint', 'This table does not exist (yet).'))); return; }
      const bset = new Set(before ? before.values.map(r => JSON.stringify(r)) : []), aset = new Set(after.values.map(r => JSON.stringify(r)));
      const rows = after.values.map(r => ({ r, c: bset.has(JSON.stringify(r)) ? '' : 'new' }));
      if (before) before.values.forEach(r => { if (!aset.has(JSON.stringify(r))) rows.push({ r, c: 'del' }); });
      watchBox.append(h('div.card.flat.tight', { style: { marginTop: '10px' } }, head, h('div.tbl-scroll', h('table.res', h('tr', after.columns.map(c => h('th', c))), rows.slice(0, 80).map(x => h('tr' + (x.c ? '.' + x.c : ''), x.r.map(v => h('td', cell(v)))))))));
    });

    schemaBox.innerHTML = ''; if (spec.showSchema !== false) { const d = describe(err ? base : db); if (d) schemaBox.append(h('div.row', h('b.muted', 'Tables:')), d); }

    // checks
    const results = checks.map(c => {
      try {
        if (c.re) return new RegExp(c.re, 'i').test(ed.value.replace(/--.*$/gm, ''));
        if (err) return false;
        if (c.ref) {
          if (!last) return false;
          const want = lastSet(base, c.ref);
          if (want.columns.length !== last.columns.length) return false;
          if (c.cols && want.columns.map(x => x.toLowerCase()).join() !== last.columns.map(x => x.toLowerCase()).join()) return false;
          return JSON.stringify(normRows(want.values, c.ordered)) === JSON.stringify(normRows(last.values, c.ordered));
        }
        if (c.q) { const got = lastSet(db, c.q); return JSON.stringify(normRows(got.values, true)) === JSON.stringify(normRows(c.eq, true)); }
      } catch (e) { return false; }
      return false;
    });
    checksBox.innerHTML = ''; if (checks.length) checksBox.appendChild(Labs.checkList(checks, results));
    base.close(); db.close();
    const ok = results.filter(Boolean).length;
    return Labs.finish(ctx, st, { frac: checks.length ? ok / checks.length : 1, answer: ed.value, detail: ok + '/' + checks.length + ' checks' });
  }
  ed.ta.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => run(false), 900); });
  const controls = [h('button.btn.sm.green', { onclick: () => run(true) }, '▶ Run (Ctrl+Enter)'), h('button.btn.sm.ghost', { onclick: () => { ed.value = spec.starter || ''; run(true); } }, '↺ Reset')];
  if (spec.solution && ctx.mode !== 'exam') controls.push(h('button.btn.sm.ghost', { onclick: async () => { if (await confirmBox('Show solution?', 'Try the hint first!', 'Show solution', 'Keep trying')) { ed.value = spec.solution; run(true); } } }, '👀 Solution'));
  const el = Labs.shell(spec, ctx, { controls, body: h('div', schemaBox, ed.el, h('div', { style: { marginTop: '10px' } }, resBox), watchBox, checksBox) });
  setTimeout(() => run(false), 80);
  return { el, evaluate: () => run(true) };
};
