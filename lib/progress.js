'use strict';
const crypto = require('crypto');
const store = require('./store');
const content = require('./content');
const { gradeItem, gradeShort, shuffle } = require('./grade');

const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const dayDiff = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
const levelOf = xp => Math.floor(Math.sqrt(xp / 120)) + 1;

// ---------------------------------------------------------------- progress records
function getP(uid) {
  const all = store.get('progress');
  if (!all[uid]) {
    all[uid] = {
      xp: 0, streak: { last: null, count: 0, best: 0 }, startedAt: new Date().toISOString(), startDay: today(),
      lessons: {}, kt: {}, seen: { checks: {}, labs: {}, games: {} }, modules: {}, attempts: [],
      finals: {}, badges: {}, stats: { lessons: 0, games: 0, labs: 0, checks: 0, perfect: 0 }, active: {}, qseen: {}, lastSeen: null,
    };
  }
  return all[uid];
}

function touch(p) {
  const t = today();
  p.lastSeen = new Date().toISOString();
  if (p.streak.last === t) return;
  if (p.streak.last && dayDiff(p.streak.last, t) === 1) p.streak.count++;
  else p.streak.count = 1;
  p.streak.last = t;
  p.streak.best = Math.max(p.streak.best, p.streak.count);
}

function award(p, n) { p.xp += n; return n; }

// ---------------------------------------------------------------- module state / gating
function lessonsDone(p, m) { return m.lessons.filter(l => p.lessons[l.id] && p.lessons[l.id].done).length; }

function moduleRec(p, mid) {
  if (!p.modules[mid]) p.modules[mid] = { theory: { best: 0, passed: false, attempts: 0 }, practical: { best: 0, passed: false, attempts: 0 }, waived: false };
  return p.modules[mid];
}

function moduleComplete(p, m) {
  const r = p.modules[m.id];
  if (r && r.waived) return true;
  if (lessonsDone(p, m) < m.lessons.length) return false;
  if (!r || !r.theory.passed) return false;
  const needsPrac = m.practical && m.practical.tasks && m.practical.tasks.length;
  return !needsPrac || r.practical.passed;
}

function statusList(p) {
  const C = content.get();
  let prevComplete = true;
  return C.modules.map((m, i) => {
    const r = moduleRec(p, m.id);
    const complete = moduleComplete(p, m);
    const unlocked = i === 0 || prevComplete;
    prevComplete = complete;
    const lessonsTotal = m.lessons.length;
    return {
      id: m.id, unlocked, complete, waived: !!r.waived,
      lessonsDone: lessonsDone(p, m), lessonsTotal,
      theory: r.theory, practical: r.practical,
      needsPractical: !!(m.practical && m.practical.tasks && m.practical.tasks.length),
    };
  });
}

function allModulesComplete(p) { return statusList(p).every(s => s.complete); }

// ---------------------------------------------------------------- badges
const BADGES = [
  { id: 'first-steps', name: 'First Steps', emoji: '👣', desc: 'Complete your first lesson', test: p => p.stats.lessons >= 1 },
  { id: 'on-fire', name: 'On Fire', emoji: '🔥', desc: '3-day study streak', test: p => p.streak.best >= 3 },
  { id: 'week-warrior', name: 'Week Warrior', emoji: '⚔️', desc: '7-day study streak', test: p => p.streak.best >= 7 },
  { id: 'gamer', name: 'Game On', emoji: '🎮', desc: 'Play 10 games', test: p => p.stats.games >= 10 },
  { id: 'coder', name: 'Live Coder', emoji: '💻', desc: 'Pass 5 live-coding labs', test: p => p.stats.labs >= 5 },
  { id: 'code-machine', name: 'Code Machine', emoji: '🤖', desc: 'Pass 20 live-coding labs', test: p => p.stats.labs >= 20 },
  { id: 'sharp', name: 'Sharp Shooter', emoji: '🎯', desc: 'Score 100% on an assessment', test: p => p.stats.perfect >= 1 },
  { id: 'scholar', name: 'Scholar', emoji: '📚', desc: 'Complete 25 lessons', test: p => p.stats.lessons >= 25 },
  { id: 'half-way', name: 'Half-Way Hero', emoji: '⛰️', desc: 'Complete 10 topics', test: p => Object.values(p.modules).filter(m => m.completedAt).length >= 10 },
  { id: 'checker', name: 'Spot-Check Pro', emoji: '✅', desc: 'Answer 100 spot checks correctly', test: p => p.stats.checks >= 100 },
  { id: 'boss-written', name: 'Boss: Written', emoji: '📝', desc: 'Pass the final written paper', test: p => p.finals.written && p.finals.written.passed },
  { id: 'boss-practical', name: 'Boss: Practical', emoji: '🛠️', desc: 'Pass the final practical paper', test: p => p.finals.practical && p.finals.practical.passed },
  { id: 'legend', name: 'EISA Legend', emoji: '👑', desc: 'Pass both final papers', test: p => p.finals.written && p.finals.written.passed && p.finals.practical && p.finals.practical.passed },
];
function evalBadges(p) {
  const C = content.get();
  const fresh = [];
  C.modules.forEach(m => { if (p.modules[m.id] && p.modules[m.id].completedAt && !p.badges['mod-' + m.id]) { p.badges['mod-' + m.id] = new Date().toISOString(); fresh.push({ id: 'mod-' + m.id, name: m.title + ' conquered', emoji: m.icon, desc: m.title }); } });
  BADGES.forEach(b => { if (!p.badges[b.id] && b.test(p)) { p.badges[b.id] = new Date().toISOString(); fresh.push({ id: b.id, name: b.name, emoji: b.emoji, desc: b.desc }); } });
  return fresh;
}
function badgeCatalog() { const C = content.get(); return BADGES.map(b => ({ id: b.id, name: b.name, emoji: b.emoji, desc: b.desc })).concat(C.modules.map(m => ({ id: 'mod-' + m.id, name: m.title + ' conquered', emoji: m.icon, desc: m.title }))); }

// ---------------------------------------------------------------- plan
function planInfo(p) {
  const C = content.get();
  const start = (C.config.startDate) || p.startDay;
  const day = Math.max(1, Math.min(C.plan.length, dayDiff(start, today()) + 1));
  const rawDay = dayDiff(start, today()) + 1;
  const st = statusList(p);
  const done = new Set(st.filter(s => s.complete).map(s => s.id));
  const due = new Set();
  C.plan.forEach(d => { if (d.day < rawDay) (d.due || []).forEach(x => due.add(x)); });
  const behind = [...due].filter(x => !done.has(x));
  return { day, rawDay, behind, dueByToday: [...due], start };
}

// ---------------------------------------------------------------- events from the client
function applyEvent(user, ev) {
  const p = getP(user.id);
  const C = content.get();
  touch(p);
  const out = { xpGain: 0 };
  switch (ev.type) {
    case 'ping': {
      const s = Math.max(0, Math.min(60, Number(ev.secs) || 0));
      const t = today();
      p.active[t] = (p.active[t] || 0) + s;
      break;
    }
    case 'step': {
      const l = p.lessons[ev.lessonId] || (p.lessons[ev.lessonId] = { step: 0, done: false, startedAt: new Date().toISOString() });
      l.step = Math.max(l.step || 0, Number(ev.step) || 0);
      break;
    }
    case 'check': {
      const key = String(ev.key || '').slice(0, 80);
      const k = ev.mid + ':' + (ev.kt || 'misc');
      const rec = p.kt[k] || (p.kt[k] = { r: 0, t: 0 });
      rec.t++; if (ev.ok) rec.r++;
      if (ev.ok && key && !p.seen.checks[key]) { p.seen.checks[key] = 1; p.stats.checks++; out.xpGain += award(p, 5); }
      break;
    }
    case 'game': {
      const key = String(ev.key || '').slice(0, 80);
      const isNew = !(key in p.seen.games);
      const best = p.seen.games[key] || 0;
      const sc = Math.max(0, Math.min(100, Math.round(Number(ev.pct) || 0)));
      if (isNew) { p.stats.games++; out.xpGain += award(p, 15); }
      if (isNew || sc > best) {
        if (!isNew) out.xpGain += award(p, Math.round((sc - best) / 10));
        p.seen.games[key] = Math.max(sc, best);
      }
      break;
    }
    case 'lab': {
      const key = String(ev.key || '').slice(0, 80);
      if (ev.ok && key && !p.seen.labs[key]) { p.seen.labs[key] = 1; p.stats.labs++; out.xpGain += award(p, 20); }
      break;
    }
    case 'lesson_done': {
      const m = C.modules.find(x => x.lessons.some(l => l.id === ev.lessonId));
      if (!m) break;
      const l = p.lessons[ev.lessonId] || (p.lessons[ev.lessonId] = { step: 0, done: false, startedAt: new Date().toISOString() });
      if (!l.done) { l.done = true; l.doneAt = new Date().toISOString(); p.stats.lessons++; out.xpGain += award(p, 60); }
      break;
    }
    default: break;
  }
  out.badges = evalBadges(p);
  store.save('progress');
  out.xp = p.xp; out.level = levelOf(p.xp);
  return out;
}

// ---------------------------------------------------------------- practice quiz (non-gating)
function pickBalanced(list, n) {
  const groups = {};
  shuffle(list).forEach(q => { (groups[q.kt || 'x'] = groups[q.kt || 'x'] || []).push(q); });
  const keys = shuffle(Object.keys(groups));
  const out = [];
  while (out.length < n && keys.some(k => groups[k].length)) {
    for (const k of keys) { if (groups[k].length && out.length < n) out.push(groups[k].pop()); }
  }
  return out;
}

function practiceStart(mid, kt, n) {
  const m = content.get().modules.find(x => x.id === mid);
  if (!m) throw new Error('Unknown module');
  let pool = m.bank.filter(q => q.t !== 'short');
  if (kt) pool = pool.filter(q => q.kt === kt);
  const qs = pickBalanced(pool, Math.min(n || 10, 25));
  return qs.map(q => ({ id: q.id, t: q.t, q: q.q, o: q.o, kt: q.kt }));
}

function practiceAnswer(user, mid, qid, answer) {
  const m = content.get().modules.find(x => x.id === mid);
  const q = m && m.bank.find(x => x.id === qid);
  if (!q) throw new Error('Unknown question');
  const g = gradeItem(q, answer, null);
  const p = getP(user.id);
  const k = mid + ':' + (q.kt || 'misc');
  const rec = p.kt[k] || (p.kt[k] = { r: 0, t: 0 });
  rec.t++; if (g.correct) rec.r++;
  let xpGain = 0;
  if (g.correct && !p.qseen[qid]) { p.qseen[qid] = 1; xpGain = award(p, 3); }
  touch(p);
  store.save('progress');
  return { correct: g.correct, answer: q.t === 'tf' ? q.a : q.a, why: q.why || '', xpGain, xp: p.xp };
}

// ---------------------------------------------------------------- assessments
const KINDS = ['theory', 'practical', 'final-written', 'final-practical', 'mock-written', 'mock-practical'];
const isMock = kind => kind.startsWith('mock-');
const mockPaper = id => content.get().exams.practical.find(x => x.id === id);

function gate(user, kind, mid) {
  const C = content.get();
  const p = getP(user.id);
  if (isMock(kind)) return mockPaper(mid) ? null : 'Unknown paper';
  if (user.role === 'admin') return null;
  const st = statusList(p);
  if (kind === 'theory' || kind === 'practical') {
    const i = C.modules.findIndex(m => m.id === mid);
    if (i < 0) return 'Unknown module';
    if (!st[i].unlocked) return 'This topic is locked. Complete the previous topic first.';
    if (st[i].lessonsDone < st[i].lessonsTotal) return 'Finish every lesson in this topic first (' + st[i].lessonsDone + '/' + st[i].lessonsTotal + ').';
    if (kind === 'practical' && !st[i].theory.passed) return 'Pass the theory assessment first.';
    return null;
  }
  if (!allModulesComplete(p)) return 'The final exam unlocks after every topic is complete.';
  return null;
}

function buildItems(kind, mid) {
  const C = content.get();
  const cfg = C.config;
  if (kind === 'theory') {
    const m = C.modules.find(x => x.id === mid);
    const mcqs = pickBalanced(m.bank.filter(q => q.t !== 'short'), cfg.theory.mcq);
    const shorts = shuffle(m.bank.filter(q => q.t === 'short')).slice(0, cfg.theory.short);
    return { qs: mcqs.concat(shorts), minutes: cfg.theory.minutes, pass: cfg.theoryPass };
  }
  if (kind === 'final-written' || kind === 'mock-written') {
    let qs = [];
    C.modules.forEach(m => {
      const quota = m.quota || { q: 3, s: 0 };
      qs = qs.concat(pickBalanced(m.bank.filter(q => q.t !== 'short'), quota.q));
      qs = qs.concat(shuffle(m.bank.filter(q => q.t === 'short')).slice(0, quota.s));
    });
    qs = shuffle(qs.filter(q => q.t !== 'short')).concat(qs.filter(q => q.t === 'short'));
    return { qs, minutes: cfg.finalWritten.minutes, pass: cfg.finalWrittenPass };
  }
  return null;
}

// the unfinished, unexpired test of this user, if any
function openAttempt(user) {
  const hit = Object.entries(store.get('open')).find(([, a]) => a.uid === user.id && a.deadline + 120000 > Date.now());
  return hit ? { id: hit[0], kind: hit[1].kind, mid: hit[1].mid } : null;
}

function startAttempt(user, kind, mid) {
  if (!KINDS.includes(kind)) throw new Error('Bad assessment kind');
  const why = gate(user, kind, mid);
  if (why) { const e = new Error(why); e.status = 403; throw e; }
  const C = content.get();
  const open = store.get('open');
  const p = getP(user.id);
  // reuse an unexpired open attempt of the same kind (resume after refresh)
  for (const [id, a] of Object.entries(open)) {
    if (a.uid === user.id && a.kind === kind && a.mid === (mid || null)) {
      if (a.deadline + 120000 > Date.now()) return { id, resumed: true, view: viewAttempt(id, a) };
      delete open[id];
    }
  }
  const id = 'a_' + crypto.randomBytes(6).toString('hex');
  let a = { uid: user.id, kind, mid: mid || null, startedAt: Date.now() };
  if (kind === 'theory' || kind === 'final-written' || kind === 'mock-written') {
    const b = buildItems(kind, mid);
    if (kind === 'mock-written') a.title = mockPaper(mid).title + ' · Written';
    a.minutes = b.minutes; a.pass = b.pass;
    a.items = b.qs.map(q => {
      const o = { id: q.id, mid: q.mid, t: q.t };
      if (q.t === 'mcq') o.perm = shuffle(q.o.map((_, i) => i));
      return o;
    });
  } else {
    let tasks, minutes, pass, title;
    if (kind === 'practical') {
      const m = C.modules.find(x => x.id === mid);
      if (!m || !m.practical) throw new Error('No practical for this module');
      tasks = m.practical.tasks; minutes = m.practical.minutes || 45; pass = C.config.practicalPass; title = m.practical.title;
    } else if (kind === 'mock-practical') {
      const paper = mockPaper(mid);
      tasks = paper.tasks; minutes = C.config.finalPractical.minutes; pass = C.config.finalPracticalPass; title = paper.title + ' · Practical';
    } else {
      tasks = C.final.practical.tasks; minutes = C.config.finalPractical.minutes; pass = C.config.finalPracticalPass; title = 'Final Practical';
    }
    a.minutes = minutes; a.pass = pass; a.title = title;
    a.tasks = tasks.map(t => t.id);
  }
  a.deadline = a.startedAt + a.minutes * 60000;
  open[id] = a;
  store.save('open');
  touch(p); store.save('progress');
  return { id, view: viewAttempt(id, a) };
}

function findQ(mid, qid) {
  const C = content.get();
  const m = C.modules.find(x => x.id === mid);
  return m && m.bank.find(q => q.id === qid);
}
function findTask(a, tid) {
  const C = content.get();
  if (a.kind === 'practical') return C.modules.find(m => m.id === a.mid).practical.tasks.find(t => t.id === tid);
  if (a.kind === 'mock-practical') return mockPaper(a.mid).tasks.find(t => t.id === tid);
  return C.final.practical.tasks.find(t => t.id === tid);
}

function stripTask(t) {
  const c = Object.assign({}, t);
  delete c.pts; delete c.pt; delete c.model; delete c.a; delete c.why; delete c.solution; delete c.solutionTests; delete c.hint;
  return c;
}

// What the browser receives when an attempt starts / resumes
function viewAttempt(id, a) {
  const view = { id, kind: a.kind, mid: a.mid, minutes: a.minutes, pass: a.pass, startedAt: a.startedAt, deadline: a.deadline, title: a.title };
  if (a.items) {
    view.items = a.items.map(it => {
      const q = findQ(it.mid, it.id);
      if (!q) return null;
      const o = { id: q.id, t: q.t, q: q.q, kt: q.kt, mid: q.mid, max: q.t === 'short' ? (q.m || (q.pts || []).length || 1) : 1 };
      if (q.t === 'mcq') o.o = it.perm.map(i => q.o[i]);
      return o;
    }).filter(Boolean);
  } else {
    view.tasks = a.tasks.map(tid => stripTask(findTask(a, tid)));
  }
  return view;
}

function solutionText(t) {
  if (t.type === 'sql' || t.type === 'js') return t.solution;
  if (t.type === 'unit') return t.solutionTests;
  if (t.type === 'web') return [t.solution.html, t.solution.js].filter(Boolean).join('\n<!-- JavaScript -->\n');
  if (t.type === 'debug') return t.errors.map(e => 'Line ' + e.line + ' (' + e.type + '): ' + e.explain).join('\n');
  return null;
}

function recomputeAttempt(rec) {
  rec.score = rec.items.reduce((s, i) => s + (i.got || 0), 0);
  rec.max = rec.items.reduce((s, i) => s + (i.max || 0), 0);
  rec.pct = rec.max ? Math.round(1000 * rec.score / rec.max) / 10 : 0;
  rec.passed = rec.pct >= rec.pass;
}

function submitAttempt(user, id, answers, results) {
  const open = store.get('open');
  const a = open[id];
  if (!a || a.uid !== user.id) { const e = new Error('Attempt not found or already submitted'); e.status = 404; throw e; }
  const p = getP(user.id);
  answers = answers || {}; results = results || {};
  const rec = {
    id, kind: a.kind, mid: a.mid, title: a.title || null, startedAt: new Date(a.startedAt).toISOString(), submittedAt: new Date().toISOString(),
    durationSec: Math.round((Date.now() - a.startedAt) / 1000), minutes: a.minutes, pass: a.pass, late: Date.now() > a.deadline + 60000, items: [],
  };
  const review = [];
  if (a.items) {
    a.items.forEach(it => {
      const q = findQ(it.mid, it.id); if (!q) return;
      const ans = answers[q.id];
      const g = gradeItem(q, ans, it.perm);
      const ktKey = q.mid + ':' + (q.kt || 'misc');
      const kr = p.kt[ktKey] || (p.kt[ktKey] = { r: 0, t: 0 });
      kr.t++; if (g.correct) kr.r++;
      let yourText = ans, opts = null;
      if (q.t === 'mcq') { opts = it.perm.map((oi, shown) => ({ text: q.o[oi], correct: oi === q.a, chosen: shown === ans })); yourText = Number.isInteger(ans) && it.perm[ans] != null ? q.o[it.perm[ans]] : '(no answer)'; }
      if (q.t === 'tf') yourText = ans === true ? 'True' : ans === false ? 'False' : '(no answer)';
      rec.items.push({ id: q.id, mid: q.mid, t: q.t, kt: q.kt || null, q: q.q, max: g.max, got: g.got, answer: yourText == null ? '' : String(yourText).slice(0, 4000), hits: g.hits || null });
      review.push({ id: q.id, mid: q.mid, t: q.t, kt: q.kt, q: q.q, max: g.max, got: g.got, opts, tf: q.t === 'tf' ? { yours: ans, right: q.a } : null, yours: yourText, why: q.why || '', model: q.model || null, ptText: q.pt || null, hits: g.hits || null });
    });
  } else {
    a.tasks.forEach(tid => {
      const t = findTask(a, tid); if (!t) return;
      const r = results[tid] || {};
      let got = 0, answer = r.answer != null ? String(r.answer).slice(0, 8000) : '', detail = r.detail ? String(r.detail).slice(0, 600) : '', hits = null;
      if (t.type === 'short') {
        // score the rubric out of the task's own marks (rubric points are scaled to `marks`)
        const g = gradeShort(Object.assign({}, t, { m: t.marks }), answer); got = Math.min(g.got, t.marks); hits = g.hits;
      } else if (t.type === 'mcq') {
        const idx = Number.isInteger(r.choice) ? r.choice : -1;
        got = idx === t.a ? t.marks : 0; answer = idx >= 0 ? String(t.o[idx]) : '';
      } else {
        got = Math.max(0, Math.min(t.marks, Number(r.score) || 0));
      }
      rec.items.push({ id: t.id, t: t.type, q: t.title, max: t.marks, got: Math.round(got * 100) / 100, answer, detail, hits, client: !['short', 'mcq'].includes(t.type) });
      review.push({ id: t.id, t: t.type, q: t.title, max: t.marks, got: Math.round(got * 100) / 100, yours: answer, model: t.model || null, ptText: t.pt || null, hits, detail, why: t.why || '', solution: a.kind === 'mock-practical' ? solutionText(t) : null });
    });
  }
  recomputeAttempt(rec);
  p.attempts.push(rec);
  delete open[id];
  store.save('open');

  // update module / final records
  const out = { xpGain: 0, review, result: { score: rec.score, max: rec.max, pct: rec.pct, passed: rec.passed, pass: rec.pass, late: rec.late, kind: rec.kind, mid: rec.mid, id } };
  let slot;
  if (a.kind === 'theory' || a.kind === 'practical') {
    slot = moduleRec(p, a.mid)[a.kind];
  } else if (isMock(a.kind)) {
    // practice papers are recorded but never unlock or complete anything
    p.mocks = p.mocks || {};
    slot = p.mocks[a.kind + ':' + a.mid] || (p.mocks[a.kind + ':' + a.mid] = { best: 0, passed: false, attempts: 0 });
  } else {
    const key = a.kind === 'final-written' ? 'written' : 'practical';
    slot = p.finals[key] || (p.finals[key] = { best: 0, passed: false, attempts: 0 });
  }
  slot.attempts++;
  const firstPass = rec.passed && !slot.passed;
  slot.best = Math.max(slot.best, rec.pct);
  slot.last = rec.pct;
  if (rec.passed) { slot.passed = true; slot.passedAt = slot.passedAt || rec.submittedAt; }
  if (rec.pct >= 100) p.stats.perfect++;
  if (firstPass && !isMock(a.kind)) out.xpGain += award(p, a.kind === 'theory' ? 150 : a.kind === 'practical' ? 220 : a.kind === 'final-written' ? 600 : 800);
  else out.xpGain += award(p, Math.round(rec.pct / 10));
  if (a.mid && !isMock(a.kind)) {
    const C = content.get(); const m = C.modules.find(x => x.id === a.mid);
    const r = moduleRec(p, a.mid);
    if (m && moduleComplete(p, m) && !r.completedAt) { r.completedAt = new Date().toISOString(); out.xpGain += award(p, 250); out.moduleComplete = a.mid; }
  }
  touch(p);
  out.badges = evalBadges(p);
  out.xp = p.xp; out.level = levelOf(p.xp);
  store.save('progress');
  return out;
}

// admin: change marks on one item of a submitted attempt
function overrideMarks(uid, attemptId, itemId, marks) {
  const p = getP(uid);
  const rec = p.attempts.find(x => x.id === attemptId);
  if (!rec) throw new Error('Attempt not found');
  const it = rec.items.find(x => x.id === itemId);
  if (!it) throw new Error('Item not found');
  it.got = Math.max(0, Math.min(it.max, Number(marks) || 0)); it.overridden = true;
  recomputeAttempt(rec);
  // rebuild best/passed for the slot from all attempts
  const same = p.attempts.filter(x => x.kind === rec.kind && x.mid === rec.mid);
  let slot;
  if (rec.kind === 'theory' || rec.kind === 'practical') slot = moduleRec(p, rec.mid)[rec.kind];
  else if (isMock(rec.kind)) slot = (p.mocks || {})[rec.kind + ':' + rec.mid];
  else slot = p.finals[rec.kind === 'final-written' ? 'written' : 'practical'];
  if (slot) {
    slot.best = Math.max(0, ...same.map(x => x.pct));
    slot.passed = same.some(x => x.passed);
    if (slot.passed && !slot.passedAt) slot.passedAt = new Date().toISOString();
    if (!slot.passed) delete slot.passedAt;
  }
  if (rec.mid && !isMock(rec.kind)) {
    const m = content.get().modules.find(x => x.id === rec.mid);
    const r = moduleRec(p, rec.mid);
    if (m && moduleComplete(p, m) && !r.completedAt) r.completedAt = new Date().toISOString();
    if (m && !moduleComplete(p, m)) delete r.completedAt;
  }
  evalBadges(p);
  store.save('progress');
  return rec;
}

module.exports = {
  getP, touch, award, levelOf, today, statusList, moduleComplete, allModulesComplete, applyEvent, planInfo,
  practiceStart, practiceAnswer, openAttempt, startAttempt, submitAttempt, overrideMarks, moduleRec, badgeCatalog, lessonsDone,
};
