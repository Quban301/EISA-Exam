#!/usr/bin/env node
'use strict';
// End-to-end API test against a RUNNING server (default http://localhost:3000).
//   node tools/api-test.js <learnerUser> <learnerPass> <adminUser> <adminPass>
// Walks a learner through every module: gating, lessons, theory (graded server-side), practical, then the final papers.
const content = require('../lib/content');
const BASE = process.env.BASE || 'http://localhost:3000';
const [LU, LP, AU, AP] = process.argv.slice(2);
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) { pass++; if (process.env.V) console.log('  ✔ ' + m); } else { failN++; console.log('  ✖ FAIL: ' + m); } };

function client() {
  let cookie = '';
  return async (method, path, body) => {
    const r = await fetch(BASE + path, { method, headers: Object.assign({ 'Content-Type': 'application/json' }, cookie ? { Cookie: cookie } : {}), body: body ? JSON.stringify(body) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    let data = {}; try { data = await r.json(); } catch (e) { /* none */ }
    return { status: r.status, data };
  };
}

async function main() {
  const C = content.get();
  const L = client(), A = client();
  let r = await L('POST', '/api/login', { username: LU, password: LP }); ok(r.status === 200, 'learner login');
  r = await L('POST', '/api/login', { username: LU, password: 'wrong' }); ok(r.status === 401, 'bad password rejected');
  r = await L('GET', '/api/admin/overview'); ok(r.status === 403, 'learner cannot open admin API');
  const bs = (await L('GET', '/api/bootstrap')).data; ok(bs.modules.length === C.modules.length, 'bootstrap has all modules (' + bs.modules.length + ')');
  const bj = JSON.stringify(bs); ok(!bj.includes('"theoryBank"') && !/"id":"(km[0-9]+-p[0-9]+|[a-z]+-b[0-9]+)"/.test(bj), 'question banks (theory) not leaked to the browser');
  r = await A('POST', '/api/login', { username: AU, password: AP }); ok(r.status === 200, 'admin login');

  const before = JSON.stringify((await L('GET', '/api/state')).data.status);
  for (const { id: mid } of C.exams.practical) {
    r = await L('POST', '/api/assess/start', { kind: 'mock-written', mid }); ok(r.status === 200 && r.data.view.items.length > 60, `practice written (${mid}) starts while locked`);
    const s = await L('POST', '/api/assess/submit', { id: r.data.id, answers: {} }); ok(s.status === 200 && s.data.result.passed === false, `practice written (${mid}) marks`);
  }
  for (const p of C.exams.practical) {
    r = await L('POST', '/api/assess/start', { kind: 'mock-practical', mid: p.id }); ok(r.status === 200, `practice paper ${p.id} starts`);
    ok(!/"(solution|solutionTests|model|pts)"/.test(JSON.stringify(r.data.view)), `practice paper ${p.id} leaks no answers before submit`);
    const res = {}; p.tasks.forEach(t => { res[t.id] = t.type === 'short' ? { answer: t.model } : { score: t.marks, answer: 'x' }; });
    const s = await L('POST', '/api/assess/submit', { id: r.data.id, results: res }); ok(s.data.result.pct === 100, `practice paper ${p.id} perfect = ${s.data.result.pct}%`);
    ok(s.data.review.some(x => x.solution), `practice paper ${p.id} shows worked solutions after submit`);
  }
  r = await L('POST', '/api/assess/start', { kind: 'mock-practical', mid: 'nope' }); ok(r.status === 403, 'unknown paper refused');
  ok(JSON.stringify((await L('GET', '/api/state')).data.status) === before, 'practice exams do not change topic progress');

  // gating on first module
  const first = C.modules[0];
  r = await L('POST', '/api/assess/start', { kind: 'theory', mid: first.id }); ok(r.status === 403, 'theory locked until lessons done');
  r = await L('POST', '/api/assess/start', { kind: 'final-written' }); ok(r.status === 403, 'final locked');
  if (C.modules[1]) { r = await L('POST', '/api/assess/start', { kind: 'theory', mid: C.modules[1].id }); ok(r.status === 403, 'topic 2 locked'); }

  for (const m of C.modules) {
    // lessons
    for (const l of m.lessons) { const e = await L('POST', '/api/event', { type: 'lesson_done', lessonId: l.id }); ok(e.status === 200, `${l.id} done`); }
    // wrong theory first (all blank) → fail
    r = await L('POST', '/api/assess/start', { kind: 'theory', mid: m.id }); ok(r.status === 200, `${m.id} theory starts`);
    const att = r.data.id, view = r.data.view;
    ok(view.items.length >= 10, `${m.id} theory has ${view.items.length} items`);
    ok(!view.items.some(i => 'a' in i), 'no answers leaked in attempt');
    let sub = await L('POST', '/api/assess/submit', { id: att, answers: {} }); ok(sub.status === 200 && sub.data.result.passed === false, `${m.id} blank paper fails (${sub.data.result && sub.data.result.pct}%)`);
    // now correct answers
    r = await L('POST', '/api/assess/start', { kind: 'theory', mid: m.id });
    const ans = {};
    r.data.view.items.forEach(it => {
      const q = m.bank.find(b => b.id === it.id);
      if (q.t === 'mcq') ans[it.id] = it.o.indexOf(q.o[q.a]);
      else if (q.t === 'tf') ans[it.id] = q.a;
      else ans[it.id] = q.model;
    });
    sub = await L('POST', '/api/assess/submit', { id: r.data.id, answers: ans });
    ok(sub.data.result.passed && sub.data.result.pct === 100, `${m.id} perfect theory = ${sub.data.result.pct}%`);
    // practical
    if (m.practical && m.practical.tasks.length) {
      r = await L('POST', '/api/assess/start', { kind: 'practical', mid: m.id }); ok(r.status === 200, `${m.id} practical starts`);
      ok(!JSON.stringify(r.data.view).includes('"solution"') && !JSON.stringify(r.data.view).includes('"model"'), 'no solutions/model answers leaked in practical');
      const res = {};
      m.practical.tasks.forEach(t => { if (t.type === 'short') res[t.id] = { answer: t.model }; else if (t.type === 'mcq') res[t.id] = { choice: t.a }; else res[t.id] = { score: t.marks, answer: 'code' }; });
      sub = await L('POST', '/api/assess/submit', { id: r.data.id, results: res });
      ok(sub.data.result.passed && sub.data.result.pct === 100, `${m.id} practical = ${sub.data.result.pct}%`);
      // cheating attempt: client claims more than max
      const r2 = await L('POST', '/api/assess/start', { kind: 'practical', mid: m.id });
      const cheat = {}; m.practical.tasks.forEach(t => { cheat[t.id] = { score: 9999, answer: '' }; });
      const s2 = await L('POST', '/api/assess/submit', { id: r2.data.id, results: cheat });
      ok(s2.data.result.max >= s2.data.result.score, `${m.id} client cannot exceed max marks`);
    }
    const st = (await L('GET', '/api/state')).data.status.find(s => s.id === m.id); ok(st.complete, `${m.id} complete`);
  }

  // final
  const st = (await L('GET', '/api/state')).data; ok(st.allDone, 'all modules complete');
  r = await L('POST', '/api/assess/start', { kind: 'final-written' }); ok(r.status === 200, 'final written starts');
  if (r.status === 200) {
    const view = r.data.view; const ans = {};
    view.items.forEach(it => { const m = C.modules.find(x => x.id === it.mid); const q = m.bank.find(b => b.id === it.id); if (q.t === 'mcq') ans[it.id] = it.o.indexOf(q.o[q.a]); else if (q.t === 'tf') ans[it.id] = q.a; else ans[it.id] = q.model; });
    const totalQ = view.items.length; const marks = view.items.reduce((a, i) => a + i.max, 0);
    const sub = await L('POST', '/api/assess/submit', { id: r.data.id, answers: ans }); ok(sub.data.result.pct === 100, `final written perfect (${totalQ} items, ${marks} marks)`);
  }
  if ((C.final.practical || {}).tasks && C.final.practical.tasks.length) {
    r = await L('POST', '/api/assess/start', { kind: 'final-practical' }); ok(r.status === 200, 'final practical starts');
    const res = {}; C.final.practical.tasks.forEach(t => { if (t.type === 'short') res[t.id] = { answer: t.model }; else if (t.type === 'mcq') res[t.id] = { choice: t.a }; else res[t.id] = { score: t.marks, answer: 'x' }; });
    const sub = await L('POST', '/api/assess/submit', { id: r.data.id, results: res }); ok(sub.data.result.pct === 100, `final practical perfect (${sub.data.result.max} marks)`);
  }

  // admin view
  r = await A('GET', '/api/admin/overview'); ok(r.status === 200 && r.data.learners.some(l => l.username === LU), 'admin overview lists the learner');
  const lid = r.data.learners.find(l => l.username === LU).id;
  r = await A('GET', '/api/admin/learner/' + lid); ok(r.status === 200 && r.data.progress.attempts.length > 0, 'admin sees learner attempts');
  console.log(`\n${failN ? '✖' : '✔'} ${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(2); });
