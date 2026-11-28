#!/usr/bin/env node
'use strict';
// Validates all course content and proves that lab/practical solutions pass their own tests.
//   node tools/validate-content.js          (summary)    node tools/validate-content.js -v   (verbose)
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const content = require('../lib/content');

const VERBOSE = process.argv.includes('-v');
const errors = [], warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);

// ---- load the spreadsheet engine from the browser file
function loadSheetEngine() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'lab-sheet.js'), 'utf8');
  const cut = src.slice(0, src.indexOf('Labs.kinds.sheet'));
  return vm.runInNewContext(cut + '\nSheetEngine;', {});
}

async function main() {
  const C = content.get();
  let SQL = null, Sheet = null;
  const initSqlJs = require('../public/vendor/sql-wasm.js');
  SQL = await initSqlJs();
  Sheet = loadSheetEngine();

  const stats = { modules: C.modules.length, lessons: 0, steps: 0, checks: 0, games: 0, labs: 0, widgets: 0, bank: 0, mcq: 0, short: 0, tasks: 0 };
  const seenIds = new Set();

  // ---------- helpers
  const jsTests = (code, tests) => {
    try { return new Function(code + '\n;return [' + tests.map(t => '(function(){try{return !!(' + t + ')}catch(e){return false}})()').join(',') + '];')(); }
    catch (e) { return { error: e.message }; }
  };
  const norm = v => v === null ? 'NULL' : typeof v === 'number' ? String(+v.toFixed(6)) : String(v).trim();
  const rowsKey = (rows, ordered) => { const a = rows.map(r => JSON.stringify(r.map(norm))); return JSON.stringify(ordered ? a : a.sort()); };
  const lastSet = (db, sql) => { const r = db.exec(sql); return r.length ? r[r.length - 1] : { columns: [], values: [] }; };
  function sqlResults(spec, userSql) {
    const base = new SQL.Database(), db = new SQL.Database();
    try { if (spec.schema) { base.run(spec.schema); db.run(spec.schema); } db.run('PRAGMA foreign_keys = ON'); } catch (e) { return { error: 'schema: ' + e.message }; }
    let last = null;
    try { const r = db.exec(userSql); last = r.length ? r[r.length - 1] : null; } catch (e) { return { error: 'sql: ' + e.message }; }
    const res = (spec.checks || []).map(c => {
      try {
        if (c.re) return new RegExp(c.re, 'i').test(userSql.replace(/--.*$/gm, ''));
        if (c.ref) { if (!last) return false; const want = lastSet(base, c.ref); if (want.columns.length !== last.columns.length) return false; if (c.cols && want.columns.map(x => x.toLowerCase()).join() !== last.columns.map(x => x.toLowerCase()).join()) return false; return rowsKey(want.values, c.ordered) === rowsKey(last.values, c.ordered); }
        if (c.q) { const got = lastSet(db, c.q); return rowsKey(got.values, true) === rowsKey(c.eq, true); }
      } catch (e) { return false; }
      return false;
    });
    base.close(); db.close(); return { res, last };
  }

  function checkLab(where, lab, isTask) {
    stats.labs++;
    const env = lab.env;
    if (!['web', 'js', 'sql', 'sheet', 'git', 'unit', 'trace', 'debug', 'label'].includes(env)) return err(where, 'unknown lab env ' + env);
    if (!lab.brief) warn(where, 'lab has no brief');
    if (env === 'js') {
      if (!lab.tests || !lab.tests.length) return err(where, 'js lab without tests');
      if (!lab.solution) return err(where, 'js lab needs a solution (so it can be proven solvable)');
      const r = jsTests(lab.solution, lab.tests.map(t => t.js));
      if (r.error) return err(where, 'solution throws: ' + r.error);
      r.forEach((ok, i) => { if (!ok) err(where, `solution FAILS test "${lab.tests[i].name || lab.tests[i].js}"`); });
      const s = jsTests(lab.starter || '', lab.tests.map(t => t.js));
      if (!s.error && s.every(Boolean)) err(where, 'starter code already passes every test');
    }
    if (env === 'sql') {
      if (!lab.solution) return err(where, 'sql lab needs a solution');
      if (!lab.checks || !lab.checks.length) return err(where, 'sql lab without checks');
      const r = sqlResults(lab, lab.solution);
      if (r.error) return err(where, 'solution: ' + r.error);
      r.res.forEach((ok, i) => { if (!ok) err(where, `solution FAILS check "${lab.checks[i].label}"`); });
      if (lab.starter) { const s = sqlResults(lab, lab.starter); if (!s.error && s.res.every(Boolean)) err(where, 'starter already passes every check'); }
    }
    if (env === 'sheet') {
      if (!lab.solution) return err(where, 'sheet lab needs solution {cell: value}');
      const sh = new Sheet.Sheet(Object.assign({}, lab.data, lab.solution));
      (lab.checks || []).forEach(c => {
        const v = sh.val(c.cell), raw = sh.raw[c.cell] || '';
        let ok = true;
        if (c.formula && raw[0] !== '=') ok = false;
        if (c.uses && !new RegExp(c.uses, 'i').test(raw)) ok = false;
        if (c.eq !== undefined) ok = ok && (typeof c.eq === 'number' ? typeof v === 'number' && Math.abs(v - c.eq) <= (c.tol || 1e-6) : Sheet.show(v).toLowerCase() === String(c.eq).toLowerCase());
        if (!ok) err(where, `solution FAILS sheet check ${c.cell} (${c.label}) got ${JSON.stringify(Sheet.show(v))} want ${JSON.stringify(c.eq)}`);
      });
      if (!(lab.checks || []).length) err(where, 'sheet lab without checks');
    }
    if (env === 'unit') {
      if (!lab.impl || !lab.mutants || !lab.mutants.length) return err(where, 'unit lab needs impl + mutants');
      if (!lab.solutionTests) return err(where, 'unit lab needs solutionTests');
      const run = impl => { const out = []; const test = (n, f) => { try { f(); out.push({ n, ok: true }); } catch (e) { out.push({ n, ok: false, e: e.message }); } };
        const expect = v => { const j = x => JSON.stringify(x); const f = m => { throw new Error(m); }; const o = { toBe: b => { if (!Object.is(v, b)) f(`${j(v)} !== ${j(b)}`); }, toEqual: b => { if (j(v) !== j(b)) f(`${j(v)} != ${j(b)}`); }, toBeTruthy: () => { if (!v) f('falsy'); }, toBeFalsy: () => { if (v) f('truthy'); }, toBeCloseTo: (b, d) => { if (Math.abs(v - b) > Math.pow(10, -(d == null ? 2 : d)) / 2) f('not close'); }, toThrow: () => { let t = false; try { v(); } catch (e) { t = true; } if (!t) f('no throw'); }, toBeGreaterThan: b => { if (!(v > b)) f('not >'); }, toBeLessThan: b => { if (!(v < b)) f('not <'); }, toContain: b => { if (!(v && v.indexOf && v.indexOf(b) >= 0)) f('missing'); } }; o.not = { toBe: b => { if (Object.is(v, b)) f('is'); }, toEqual: b => { if (j(v) === j(b)) f('eq'); }, toThrow: () => { let t = false; try { v(); } catch (e) { t = true; } if (t) f('threw'); } }; return o; };
        try { new Function('test', 'expect', impl + '\n;' + lab.solutionTests)(test, expect); } catch (e) { out.push({ n: 'file', ok: false, e: e.message }); } return out; };
      const good = run(lab.impl); good.filter(x => !x.ok).forEach(x => err(where, `solutionTests fail on correct impl: ${x.n}: ${x.e}`));
      lab.mutants.forEach(m => { const r = run(m.impl); if (!r.some(x => !x.ok)) err(where, `mutant "${m.name}" is NOT killed by solutionTests`); });
    }
    if (env === 'trace') { if (!lab.cols || !lab.rows) err(where, 'trace needs cols+rows'); else lab.rows.forEach((r, i) => { if (r.length !== lab.cols.length) err(where, `trace row ${i + 1} has ${r.length} cells, expected ${lab.cols.length}`); }); }
    if (env === 'debug') { if (!lab.lines || !lab.errors) return err(where, 'debug needs lines+errors'); lab.errors.forEach(e => { if (e.line < 1 || e.line > lab.lines.length) err(where, 'debug error line out of range ' + e.line); (e.fix || []).forEach(p => { try { new RegExp(p, 'i'); } catch (x) { err(where, 'bad regex ' + p); } }); }); }
    if (env === 'label') { const hot = new Set(); [...(lab.diagram.nodes || []), ...(lab.diagram.edges || [])].forEach(n => { if (n.hot) hot.add(String(n.hot)); }); Object.keys(lab.answers || {}).forEach(k => { if (!hot.has(k)) err(where, 'label answer ' + k + ' has no hotspot'); if (!(lab.options || []).includes(lab.answers[k])) err(where, `label answer "${lab.answers[k]}" missing from options`); }); }
    if (env === 'git') { (lab.goals || []).forEach(g => { try { new Function('s', 'return (' + g.js + ')'); } catch (e) { err(where, 'bad goal js: ' + g.js); } }); if (!(lab.goals || []).length) err(where, 'git lab needs goals'); }
    if (env === 'web') { if (!lab.checks || !lab.checks.length) err(where, 'web lab without checks'); (lab.checks || []).forEach(c => { try { new Function('return (' + c.js + ')'); } catch (e) { err(where, 'bad check js: ' + c.js); } }); if (lab.solution) { const sol = Object.assign({}, lab.files, lab.solution); stats.webSolutions = (stats.webSolutions || []); stats.webSolutions.push({ where, lab, sol }); } }
  }

  function checkGame(where, g) {
    stats.games++;
    if (g.kind === 'match' || g.kind === 'memory') { if (!g.pairs || g.pairs.length < 4) err(where, 'needs >= 4 pairs'); else if (g.pairs.length > 8) warn(where, 'only first 8 pairs are used'); }
    if (g.kind === 'sort') { if (!g.buckets || g.buckets.length < 2) err(where, 'needs buckets'); (g.items || []).forEach(i => { if (!(i[1] >= 0 && i[1] < g.buckets.length)) err(where, 'bad bucket index for ' + i[0]); }); if ((g.items || []).length < 6) warn(where, 'sort has < 6 items'); }
    if (g.kind === 'order') { if (!g.items || g.items.length < 3) err(where, 'needs >= 3 items'); }
    if (g.kind === 'blitz') { if (!g.items || g.items.length < 8) err(where, 'blitz needs >= 8 items'); (g.items || []).forEach(i => { if (typeof i[1] !== 'boolean') err(where, 'blitz item needs boolean'); }); }
    if (g.kind === 'bughunt') { (g.bugs || []).forEach(b => { if (b.line < 1 || b.line > g.code.length) err(where, 'bug line out of range'); }); if (!g.bugs || !g.bugs.length) err(where, 'needs bugs'); }
    if (g.kind === 'scramble') { if (!g.words || g.words.length < 4) err(where, 'needs >= 4 words'); }
    if (g.kind === 'fillgap') { const n = (g.text.match(/\{\d+\}/g) || []).length; if (n !== Object.keys(g.answers).length) err(where, `gap count ${n} != answers ${Object.keys(g.answers).length}`); Object.values(g.answers).forEach(a => { if (!g.bank.some(b => b.toLowerCase() === String(a).toLowerCase())) err(where, 'answer not in bank: ' + a); }); }
  }

  function checkShort(where, q) {
    stats.short++;
    if (!q.pts || !q.pts.length) return err(where, 'short question without pts');
    q.pts.forEach(alts => { if (!Array.isArray(alts) || !alts.length) err(where, 'pts entry must be a non-empty array'); else alts.forEach(p => { try { new RegExp(p, 'i'); } catch (e) { err(where, 'bad regex: ' + p); } }); });
    if (q.pt && q.pt.length !== q.pts.length) err(where, `pt length ${q.pt.length} != pts length ${q.pts.length}`);
    if (!q.model) warn(where, 'short question without a model answer');
    if (q.m && q.m !== q.pts.length) warn(where, `m=${q.m} but ${q.pts.length} points`);
    // the model answer itself should earn full marks
    if (q.model) { const txt = String(q.model).toLowerCase().replace(/<\/?[a-z][^>]*>/gi, ' ').replace(/\s+/g, ' '); const missed = q.pts.filter(alts => !alts.some(p => new RegExp(p, 'i').test(txt))); if (missed.length) err(where, `model answer misses ${missed.length} of its own marking point(s): ${missed.map(a => a[0]).join(' | ')}`); }
  }

  // ---------- modules
  C.modules.forEach(m => {
    const W0 = m.id;
    ['id', 'code', 'title', 'short', 'icon', 'color', 'blurb', 'kts', 'lessons', 'quota'].forEach(f => { if (m[f] == null) err(W0, 'missing ' + f); });
    const ktIds = new Set((m.kts || []).map(k => k.id));
    const wsum = (m.kts || []).reduce((a, k) => a + k.weight, 0);
    if (VERBOSE) console.log(`${m.code}: ${m.lessons.length} lessons, ${m.kts.length} KTs (weight sum ${wsum}), bank ${m.bank.length}`);
    const covered = new Set();
    m.lessons.forEach(l => {
      const lw = `${m.id}/${l.id}`; stats.lessons++;
      if (seenIds.has(l.id)) err(lw, 'duplicate lesson id'); seenIds.add(l.id);
      (l.kts || []).forEach(k => { if (!C.pool.kts[k]) err(lw, 'unknown KT ' + k); covered.add(k); });
      if (!l.steps || l.steps.length < 4) warn(lw, 'fewer than 4 steps');
      let checksInLesson = 0;
      l.steps.forEach((s, i) => {
        const sw = `${lw}#${i + 1}`; stats.steps++;
        if (s.kt && !C.pool.kts[s.kt]) err(sw, 'unknown KT ' + s.kt);
        if (s.t === 'check') { stats.checks++; checksInLesson++; if (!s.o || s.o.length < 3 || s.o.length > 5) err(sw, 'check needs 3-5 options'); if (!(s.a >= 0 && s.a < s.o.length)) err(sw, 'bad answer index'); }
        else if (s.t === 'tf') { stats.checks++; checksInLesson++; if (typeof s.a !== 'boolean') err(sw, 'tf needs boolean'); }
        else if (s.t === 'fill') { stats.checks++; checksInLesson++; (s.accept || []).forEach(p => { try { new RegExp(p, 'i'); } catch (e) { err(sw, 'bad regex'); } }); }
        else if (s.t === 'write') checkShort(sw, s);
        else if (s.t === 'game') checkGame(sw, s);
        else if (s.t === 'lab') checkLab(sw, s);
        else if (s.t === 'widget') { stats.widgets++; }
        else if (s.t === 'diagram') { if (!s.spec || !s.spec.nodes) err(sw, 'diagram needs spec'); }
        else if (s.t === 'read') { if (!s.html) err(sw, 'empty read'); }
        else err(sw, 'unknown step type ' + s.t);
      });
      if (checksInLesson < 2) warn(lw, 'fewer than 2 spot checks');
    });
    (m.kts || []).forEach(k => { if (!covered.has(k.id)) warn(W0, `KT ${k.id} (${k.name}) is not covered by any lesson`); });
    // bank
    const bankIds = new Set();
    const perKt = {};
    m.bank.forEach((q, i) => {
      const bw = `${m.id}/bank#${i + 1}`; stats.bank++;
      if (bankIds.has(q.id)) err(bw, 'duplicate id ' + q.id); bankIds.add(q.id);
      if (!q.kt || !ktIds.has(q.kt)) err(bw, 'unknown/missing KT ' + q.kt); else perKt[q.kt] = (perKt[q.kt] || 0) + 1;
      if (q.t === 'mcq') { stats.mcq++; if (!q.o || q.o.length < 3 || q.o.length > 5) err(bw, 'mcq needs 3-5 options'); if (!(q.a >= 0 && q.a < (q.o || []).length)) err(bw, 'bad answer index'); if (new Set(q.o).size !== q.o.length) err(bw, 'duplicate options'); }
      else if (q.t === 'tf') { stats.mcq++; if (typeof q.a !== 'boolean') err(bw, 'tf needs boolean'); }
      else if (q.t === 'short') checkShort(bw, q);
      else err(bw, 'unknown question type');
    });
    if (m.bank.length < 40) warn(W0, `bank has only ${m.bank.length} questions (aim for 60+)`);
    (m.kts || []).forEach(k => { if (!perKt[k.id]) warn(W0, `no bank questions for ${k.id}`); });
    // practical
    if (m.practical) {
      const tasks = m.practical.tasks || []; const tids = new Set();
      tasks.forEach((t, i) => { const tw = `${m.id}/practical/${t.id}`; stats.tasks++; if (!t.id) err(tw, 'task id missing'); if (tids.has(t.id)) err(tw, 'duplicate task id'); tids.add(t.id); if (!(t.marks > 0)) err(tw, 'task needs marks'); if (t.type === 'short') checkShort(tw, t); else if (t.type === 'mcq') { if (!(t.a >= 0 && t.a < t.o.length)) err(tw, 'bad mcq answer'); } else checkLab(tw, Object.assign({ env: t.type }, t), true); });
      const tot = tasks.reduce((a, t) => a + t.marks, 0);
      if (VERBOSE) console.log(`  practical: ${tasks.length} tasks, ${tot} marks`);
    }
  });

  // ---------- final practical
  const fp = (C.final.practical || {}).tasks || [];
  const fids = new Set(); let ftot = 0;
  fp.forEach(t => { const tw = `final/practical/${t.id}`; stats.tasks++; ftot += t.marks || 0; if (fids.has(t.id)) err(tw, 'duplicate task id'); fids.add(t.id); if (t.type === 'short') checkShort(tw, t); else if (t.type === 'mcq') { if (!(t.a >= 0 && t.a < t.o.length)) err(tw, 'bad mcq answer'); } else checkLab(tw, Object.assign({ env: t.type }, t), true); });
  if (fp.length && ftot !== 100) warn('final/practical', `marks total ${ftot}, EISA uses 100`);

  // ---------- practice papers: same rules as the final
  const paperIds = new Set();
  C.exams.practical.forEach(p => {
    if (paperIds.has(p.id)) err('exams', 'duplicate paper id ' + p.id); paperIds.add(p.id);
    const ids = new Set(), byFa = {};
    p.tasks.forEach(t => { const tw = `exam/${p.id}/${t.id}`; stats.tasks++; if (ids.has(t.id)) err(tw, 'duplicate task id'); ids.add(t.id); byFa[t.fa] = (byFa[t.fa] || 0) + t.marks; if (t.type === 'short') checkShort(tw, t); else checkLab(tw, Object.assign({ env: t.type }, t), true); });
    if (JSON.stringify(byFa) !== JSON.stringify({ 1: 15, 2: 25, 3: 35, 4: 20, 5: 5 })) err('exam/' + p.id, 'focus area marks are ' + JSON.stringify(byFa));
  });

  // ---------- plan
  const plan = C.plan; if (plan.length !== 7) warn('plan', `has ${plan.length} days, expected 7`);
  const modIds = new Set(C.modules.map(m => m.id)); const dueAll = new Set();
  plan.forEach(d => { (d.modules || []).forEach(x => { if (!modIds.has(x)) err('plan day ' + d.day, 'unknown module ' + x); }); (d.due || []).forEach(x => { if (!modIds.has(x)) err('plan day ' + d.day, 'unknown due module ' + x); dueAll.add(x); }); });
  C.modules.forEach(m => { if (plan.length && !dueAll.has(m.id)) warn('plan', `${m.id} is never marked due`); });

  // ---------- final written quota feasibility
  C.modules.forEach(m => { const q = m.quota || { q: 3, s: 0 }; const nonShort = m.bank.filter(x => x.t !== 'short').length, shorts = m.bank.filter(x => x.t === 'short').length; if (nonShort < q.q) err(m.id, `final quota needs ${q.q} MCQ/TF but bank has ${nonShort}`); if (shorts < q.s) err(m.id, `final quota needs ${q.s} short questions but bank has ${shorts}`); if (shorts < C.config.theory.short) warn(m.id, `only ${shorts} short-answer questions (theory test asks ${C.config.theory.short})`); });

  // ---------- topics: nothing from the pools may be lost
  C.pool.problems.forEach(p => err('pool', p));
  const used = {};
  C.modules.forEach(m => m.lessons.forEach(l => (used[l.id] = (used[l.id] || []).concat(m.id))));
  Object.keys(C.pool.lessons).forEach(id => { if (!used[id]) err('pool', 'lesson not used in any topic: ' + id); else if (used[id].length > 1) err('pool', 'lesson used twice: ' + id); });
  const owner = {};
  C.modules.forEach(m => m.kts.forEach(k => { if (owner[k.id]) err('pool', `topic id ${k.id} is in both ${owner[k.id]} and ${m.id}`); owner[k.id] = m.id; }));
  C.pool.bank.forEach(q => { if (!owner[q.kt]) err('pool', `question ${q.id} (${q.kt}) belongs to no topic`); });
  const usedTasks = new Set(C.concepts.flatMap(c => c.practical.tasks));
  Object.keys(C.pool.tasks).forEach(id => { if (!usedTasks.has(id)) err('pool', 'practical task not used: ' + id); });

  // ---------- curriculum coverage: every official unit must be taught by at least one lesson
  const units = require('../content/curriculum.json');
  const extra = require('../content/coverage.js');
  const covered = new Set();
  Object.keys(used).forEach(id => {
    const l = C.pool.lessons[id];
    (l.kts || []).forEach(k => { const x = k.match(/^km(\d\d)\.(KT\d\d)$/); if (x) covered.add('KM' + x[1] + '.' + x[2]); });
    (l.covers || []).concat(extra[id] || []).forEach(u => { if (!units[u]) err(id, 'covers unknown curriculum unit ' + u); covered.add(u); });
  });
  const missing = Object.keys(units).filter(u => !covered.has(u));
  missing.forEach(u => err('coverage', `${u} ${units[u]} has no lesson`));
  console.log(`Curriculum coverage: ${Object.keys(units).length - missing.length}/${Object.keys(units).length} official units mapped to a lesson`);

  const fa = {}; fp.forEach(t => (fa[t.fa] = (fa[t.fa] || 0) + t.marks));
  if (JSON.stringify(fa) !== JSON.stringify({ 1: 15, 2: 25, 3: 35, 4: 20, 5: 5 })) err('final/practical', 'focus area marks are ' + JSON.stringify(fa));
  console.log(`Lesson time: ${Math.round(C.modules.reduce((a, m) => a + m.minutes, 0) / 60)} h; final written draws ${C.modules.reduce((a, m) => a + m.quota.q, 0)} choice + ${C.modules.reduce((a, m) => a + m.quota.s, 0)} written questions`);

  // ---------- report
  const web = stats.webSolutions || []; delete stats.webSolutions;
  console.log('\nContent summary:', JSON.stringify(stats));
  if (web.length) console.log(`(${web.length} web-lab solutions can only be verified in the browser: node tools/web-check.js)`);
  if (VERBOSE || warnings.length < 40) warnings.forEach(w => console.log('  warn  ' + w)); else console.log(`  ${warnings.length} warnings (use -v)`);
  errors.forEach(e => console.log('  ERROR ' + e));
  console.log(errors.length ? `\n✖ ${errors.length} error(s), ${warnings.length} warning(s)` : `\n✔ content valid · ${warnings.length} warning(s)`);
  fs.writeFileSync(path.join(__dirname, '.web-solutions.json'), JSON.stringify(web.map(w => ({ where: w.where, files: w.sol, checks: w.lab.checks, wait: w.lab.wait })), null, 0));
  process.exit(errors.length ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(2); });
