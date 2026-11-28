// Loads course content from /content. Banks are kept server-side (answers never reach the browser
// until an attempt is submitted).
//
// The learner sees TOPICS (content/concepts.js). Lessons, questions and tasks come from two pools:
//   content/modules/*.js (+ content/banks)  and  content/deep/*.js
// Topic ids inside the pools are namespaced so each question keeps its link to the official curriculum.
'use strict';
const fs = require('fs');
const path = require('path');

const CONTENT = path.join(__dirname, '..', 'content');

function safeRequire(p) {
  try { return require(p); } catch (e) {
    if (e.code === 'MODULE_NOT_FOUND' && String(e.message).includes(p)) return null;
    throw e;
  }
}
const list = (dir, re) => fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => re.test(f)).sort() : [];

function buildPool() {
  const pool = { kts: {}, lessons: {}, tasks: {}, bank: [], problems: [] };
  const addLesson = l => { if (pool.lessons[l.id]) pool.problems.push('duplicate lesson id ' + l.id); pool.lessons[l.id] = l; };
  const addTask = (id, t) => { if (pool.tasks[id]) pool.problems.push('duplicate task id ' + id); pool.tasks[id] = Object.assign({}, t, { id }); };

  const modDir = path.join(CONTENT, 'modules');
  list(modDir, /^km\d+\.js$/).forEach(f => {
    const m = require(path.join(modDir, f));
    const ns = k => k ? m.id + '.' + k : k;
    m.kts.forEach(k => { pool.kts[ns(k.id)] = Object.assign({}, k, { id: ns(k.id) }); });
    m.lessons.forEach(l => addLesson(Object.assign({}, l, {
      kts: (l.kts || []).map(ns),
      steps: l.steps.map(s => s.kt ? Object.assign({}, s, { kt: ns(s.kt) }) : s),
    })));
    const imported = safeRequire(path.join(CONTENT, 'banks', f.replace('.js', '.json'))) || [];
    [].concat(imported, m.theoryBank || []).forEach((q, i) => pool.bank.push(Object.assign({}, q, { id: q.id || `${m.id}-b${i + 1}`, kt: ns(q.kt) })));
    ((m.practical && m.practical.tasks) || []).forEach(t => addTask(m.id + '_' + t.id, t));
  });

  const deepDir = path.join(CONTENT, 'deep');
  list(deepDir, /\.js$/).forEach(f => {
    const d = require(path.join(deepDir, f));
    const base = f.replace('.js', '');
    (d.kts || []).forEach(k => { if (pool.kts[k.id]) pool.problems.push('duplicate topic id ' + k.id); pool.kts[k.id] = k; });
    (d.lessons || []).forEach(addLesson);
    (d.bank || []).forEach((q, i) => pool.bank.push(Object.assign({}, q, { id: q.id || `${base}-b${i + 1}` })));
    (d.tasks || []).forEach(t => addTask(t.id, t));
  });
  return pool;
}

function load() {
  const config = require('../content/config');
  const concepts = require('../content/concepts');
  const pool = buildPool();
  const owned = new Set();
  const modules = concepts.map((c, i) => {
    const lessons = c.lessons.map(id => { const l = pool.lessons[id]; if (!l) pool.problems.push(`${c.id}: unknown lesson ${id}`); return l; }).filter(Boolean);
    const ktIds = [];
    lessons.forEach(l => (l.kts || []).concat(l.steps.map(s => s.kt)).forEach(k => { if (k && !owned.has(k)) { owned.add(k); ktIds.push(k); } })); // a topic id (and its questions) belongs to the first topic that uses it
    const bank = pool.bank.filter(q => ktIds.includes(q.kt)).map(q => Object.assign(q, { mid: c.id }));
    const tasks = c.practical.tasks.map(id => { const t = pool.tasks[id]; if (!t) pool.problems.push(`${c.id}: unknown task ${id}`); return t; }).filter(Boolean);
    return {
      id: c.id, code: 'Topic ' + (i + 1), title: c.title, short: c.short, icon: c.icon, color: c.color, blurb: c.blurb, quota: c.quota,
      kts: ktIds.map(id => pool.kts[id] || (pool.problems.push(`${c.id}: unknown topic id ${id}`), { id, name: id, weight: 0 })),
      lessons, bank,
      minutes: lessons.reduce((a, l) => a + (l.minutes || 20), 0),
      practical: { title: c.title + ' · practical', minutes: c.practical.minutes, tasks },
    };
  });
  const final = safeRequire(path.join(CONTENT, 'final.js')) || { practical: { tasks: [] } };
  const plan = safeRequire(path.join(CONTENT, 'plan.js')) || [];
  const exams = safeRequire(path.join(CONTENT, 'exams.js')) || { practical: [] };
  return { modules, final, exams, plan, config, pool, concepts };
}

let C = load();
function reload() { Object.keys(require.cache).forEach(k => { if (k.startsWith(CONTENT)) delete require.cache[k]; }); C = load(); return C; }

// What the browser may see: lessons (with spot checks), but no banks and no practical tasks.
function publicModule(m) {
  return {
    id: m.id, code: m.code, title: m.title, short: m.short, icon: m.icon, color: m.color, minutes: m.minutes,
    blurb: m.blurb, kts: m.kts, hasPractical: !!(m.practical && m.practical.tasks && m.practical.tasks.length),
    practicalTitle: m.practical && m.practical.title, bankSize: m.bank.length,
    lessons: m.lessons.map(l => ({ id: l.id, title: l.title, kts: l.kts, minutes: l.minutes, steps: l.steps })),
  };
}

module.exports = { get: () => C, reload, publicModule };
