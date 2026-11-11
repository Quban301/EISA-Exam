'use strict';
// Loads course content from /content. Banks are kept server-side (answers never reach the browser
// until an attempt is submitted).
const fs = require('fs');
const path = require('path');
const config = require('../content/config');

const CONTENT = path.join(__dirname, '..', 'content');

function safeRequire(p) {
  try { return require(p); } catch (e) {
    if (e.code === 'MODULE_NOT_FOUND' && String(e.message).includes(p)) return null;
    throw e;
  }
}

function load() {
  const modDir = path.join(CONTENT, 'modules');
  const files = fs.existsSync(modDir) ? fs.readdirSync(modDir).filter(f => /^km\d+\.js$/.test(f)).sort() : [];
  const modules = files.map(f => {
    const m = require(path.join(modDir, f));
    const imported = safeRequire(path.join(CONTENT, 'banks', f.replace('.js', '.json'))) || [];
    const bank = [].concat(imported, m.theoryBank || []);
    bank.forEach((q, i) => { if (!q.id) q.id = `${m.id}-b${i + 1}`; q.mid = m.id; });
    m.bank = bank;
    return m;
  });
  const final = safeRequire(path.join(CONTENT, 'final.js')) || { practical: { tasks: [] } };
  const plan = safeRequire(path.join(CONTENT, 'plan.js')) || [];
  return { modules, final, plan, config };
}

let C = load();
function reload() { Object.keys(require.cache).forEach(k => { if (k.startsWith(CONTENT)) delete require.cache[k]; }); C = load(); return C; }

// What the browser may see: lessons (with spot checks), but no banks and no practical tasks.
function publicModule(m) {
  return {
    id: m.id, code: m.code, title: m.title, short: m.short, icon: m.icon, color: m.color, credits: m.credits,
    blurb: m.blurb, kts: m.kts, hasPractical: !!(m.practical && m.practical.tasks && m.practical.tasks.length),
    practicalTitle: m.practical && m.practical.title, bankSize: m.bank.length,
    lessons: m.lessons.map(l => ({ id: l.id, title: l.title, kts: l.kts, minutes: l.minutes, steps: l.steps })),
  };
}

module.exports = { get: () => C, reload, publicModule };
