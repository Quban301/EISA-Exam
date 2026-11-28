'use strict';
// The whole API, shared by server.js (Node) and cloud/handler.js (Cloudflare).
// Synchronous on purpose: the caller supplies a parsed request and storage that is already loaded.
const store = require('./store');
const auth = require('./auth');
const content = require('./content');
const prog = require('./progress');

const reply = (status, data, headers) => ({ status, data, headers });
const fail = (status, msg) => reply(status, { error: msg });
const errorStatus = e => e.status || (e.message && /^(Unknown|Bad|No |Attempt|Item|Password|Username|That |You )/.test(e.message) ? 400 : 500);

// ---------------------------------------------------------------- state builders
function stateFor(user) {
  const p = prog.getP(user.id);
  const C = content.get();
  const kt = {};
  Object.entries(p.kt).forEach(([k, v]) => { kt[k] = v; });
  return {
    xp: p.xp, level: prog.levelOf(p.xp), streak: p.streak, badges: p.badges, stats: p.stats,
    status: prog.statusList(p), plan: prog.planInfo(p),
    lessons: Object.fromEntries(Object.entries(p.lessons).map(([k, v]) => [k, { step: v.step || 0, done: !!v.done }])),
    finals: p.finals, mocks: p.mocks || {}, openAttempt: prog.openAttempt(user), kt,
    allDone: prog.allModulesComplete(p),
    attempts: p.attempts.slice(-60).map(a => ({ id: a.id, kind: a.kind, mid: a.mid, pct: a.pct, passed: a.passed, score: a.score, max: a.max, at: a.submittedAt, title: a.title })),
    todaySecs: p.active[prog.today()] || 0,
  };
}

function bootstrap(user) {
  const C = content.get();
  return {
    user: auth.publicUser(user),
    modules: C.publicModules || (C.publicModules = C.modules.map(content.publicModule)),
    plan: C.plan,
    badgeCatalog: prog.badgeCatalog(),
    config: { theoryPass: C.config.theoryPass, practicalPass: C.config.practicalPass, finalWrittenPass: C.config.finalWrittenPass, finalPracticalPass: C.config.finalPracticalPass, theory: C.config.theory, finalWritten: C.config.finalWritten, finalPractical: C.config.finalPractical },
    mockPapers: C.exams.practical.map(x => ({ id: x.id, title: x.title, scenario: x.scenario, tasks: x.tasks.length })),
    state: stateFor(user),
  };
}

// ---------------------------------------------------------------- admin
function adminOverview() {
  const C = content.get();
  const users = store.get('users').users.filter(u => u.role === 'learner');
  const rows = users.map(u => {
    const p = prog.getP(u.id);
    const st = prog.statusList(p);
    const theory = Object.values(p.modules).map(m => m.theory.best).filter(x => x > 0);
    const avg = theory.length ? Math.round(theory.reduce((a, b) => a + b, 0) / theory.length) : null;
    const totalLessons = C.modules.reduce((s, m) => s + m.lessons.length, 0);
    const lessons = Object.values(p.lessons).filter(l => l.done).length;
    const week = Object.entries(p.active).filter(([d]) => (Date.now() - new Date(d + 'T00:00:00')) < 7 * 864e5).reduce((s, [, v]) => s + v, 0);
    return {
      id: u.id, username: u.username, name: u.name, disabled: !!u.disabled, lastSeen: p.lastSeen, xp: p.xp, level: prog.levelOf(p.xp), streak: p.streak.count,
      modulesComplete: st.filter(s => s.complete).length, modulesTotal: st.length, lessons, totalLessons, avgTheory: avg,
      finals: p.finals, plan: prog.planInfo(p), weekMinutes: Math.round(week / 60), attempts: p.attempts.length,
    };
  });
  const allUsers = store.get('users').users.map(u => ({ id: u.id, username: u.username, name: u.name, role: u.role, disabled: !!u.disabled, created: u.created }));
  return { learners: rows, users: allUsers };
}

function adminLearner(id) {
  const u = auth.findUserById(id);
  if (!u) throw Object.assign(new Error('No such user'), { status: 404 });
  const p = prog.getP(id);
  return { user: auth.publicUser(u), state: stateFor(u), progress: { attempts: p.attempts, active: p.active, kt: p.kt, modules: p.modules, finals: p.finals, mocks: p.mocks || {}, startedAt: p.startedAt, lastSeen: p.lastSeen, stats: p.stats } };
}

// ---------------------------------------------------------------- API router
// req: { method, path, query, body, token, ip, secure, contentType }
function route_(req) {
  const route = req.method + ' ' + req.path;

  if (route === 'POST /api/login') {
    const b = req.body;
    const key = req.ip + '|' + String(b.username || '').toLowerCase();
    if (auth.throttled(key)) return fail(429, 'Too many attempts. Wait a few minutes and try again.');
    const u = auth.findUserByName(b.username);
    if (!u || u.disabled || !auth.verifyPassword(b.password, u)) { auth.noteFail(key); return fail(401, 'Wrong username or password'); }
    auth.clearFails(key);
    const token = auth.createSession(u.id);
    const cookie = `sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${14 * 86400}` + (req.secure ? '; Secure' : '');
    const p = prog.getP(u.id); prog.touch(p); store.save('progress');
    return reply(200, { ok: true }, { 'Set-Cookie': cookie });
  }
  if (route === 'POST /api/logout') {
    const t = req.token; if (t) auth.destroySession(t);
    return reply(200, { ok: true }, { 'Set-Cookie': 'sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
  }

  const user = auth.getSession(req.token);
  if (!user) return fail(401, 'Not signed in');

  if (req.method === 'POST' && !String(req.contentType || '').includes('application/json')) return fail(415, 'JSON only');

  if (route === 'GET /api/bootstrap') return reply(200, bootstrap(user));
  if (route === 'GET /api/state') return reply(200, stateFor(user));

  if (route === 'POST /api/event') {
    const b = req.body;
    return reply(200, prog.applyEvent(user, b));
  }
  if (route === 'GET /api/practice') {
    const qs = prog.practiceStart(req.query.get('mid'), req.query.get('kt') || null, Number(req.query.get('n')) || 10);
    return reply(200, { questions: qs });
  }
  if (route === 'POST /api/practice/answer') {
    const b = req.body;
    return reply(200, prog.practiceAnswer(user, b.mid, b.qid, b.answer));
  }
  if (route === 'POST /api/assess/start') {
    const b = req.body;
    return reply(200, prog.startAttempt(user, b.kind, b.mid));
  }
  if (route === 'POST /api/assess/submit') {
    const b = req.body;
    return reply(200, prog.submitAttempt(user, b.id, b.answers, b.results));
  }

  // ---- admin
  if (req.path.startsWith('/api/admin/')) {
    if (user.role !== 'admin') return fail(403, 'Admins only');
    if (route === 'GET /api/admin/overview') return reply(200, adminOverview());
    let m;
    if ((m = req.path.match(/^\/api\/admin\/learner\/([\w-]+)$/)) && req.method === 'GET') return reply(200, adminLearner(m[1]));
    if (route === 'POST /api/admin/users') {
      const b = req.body;
      const u = auth.addUser({ username: b.username, name: b.name, password: b.password, role: b.role });
      return reply(200, { ok: true, user: auth.publicUser(u) });
    }
    if ((m = req.path.match(/^\/api\/admin\/users\/([\w-]+)\/(password|disable)$/)) && req.method === 'POST') {
      const b = req.body;
      if (m[2] === 'password') auth.setPassword(m[1], b.password);
      else {
        const u = auth.findUserById(m[1]); if (!u) return fail(404, 'No such user');
        if (u.id === user.id) return fail(400, "You can't disable yourself");
        u.disabled = !!b.disabled; store.flush('users');
      }
      return reply(200, { ok: true });
    }
    if (route === 'POST /api/admin/waive') {
      const b = req.body;
      const p = prog.getP(b.uid); const r = prog.moduleRec(p, b.mid); r.waived = !!b.waived;
      if (r.waived && !r.completedAt) r.completedAt = new Date().toISOString();
      if (!r.waived && r.completedAt && !prog.moduleComplete(p, content.get().modules.find(x => x.id === b.mid))) delete r.completedAt;
      store.save('progress'); return reply(200, { ok: true });
    }
    if (route === 'POST /api/admin/override') {
      const b = req.body;
      return reply(200, { ok: true, attempt: prog.overrideMarks(b.uid, b.attemptId, b.itemId, b.marks) });
    }
    if (route === 'POST /api/admin/reset-progress') {
      const b = req.body;
      if (!auth.findUserById(b.uid)) return fail(404, 'No such user');
      delete store.get('progress')[b.uid]; store.save('progress');
      return reply(200, { ok: true });
    }
    if (route === 'POST /api/admin/reload-content') { content.reload(); return reply(200, { ok: true }); }
  }
  return fail(404, 'Not found');
}

function handle(req) {
  try { return route_(req); } catch (e) {
    const code = errorStatus(e);
    if (code === 500) console.error(e);
    return fail(code, e.message || 'Server error');
  }
}

module.exports = { handle };
