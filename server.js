'use strict';
// EISA Learning Platform server - zero dependencies (Node 18+).
const http = require('http');
const fs = require('fs');
const path = require('path');
const store = require('./lib/store');
const auth = require('./lib/auth');
const content = require('./lib/content');
const prog = require('./lib/progress');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8' };

function send(res, code, body, headers) {
  const h = Object.assign({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'Cache-Control': 'no-store' }, headers || {});
  if (typeof body === 'object' && !Buffer.isBuffer(body)) { body = JSON.stringify(body); h['Content-Type'] = 'application/json; charset=utf-8'; }
  res.writeHead(code, h);
  res.end(body);
}
const fail = (res, code, msg) => send(res, code, { error: msg });

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 2e6) { reject(Object.assign(new Error('Body too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(Object.assign(new Error('Bad JSON'), { status: 400 })); } });
    req.on('error', reject);
  });
}

function cookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}

function clientIp(req) { return (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(); }
const isHttps = req => req.headers['x-forwarded-proto'] === 'https';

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
    modules: C.modules.map(content.publicModule),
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
async function api(req, res, url) {
  const route = req.method + ' ' + url.pathname;

  if (route === 'POST /api/login') {
    const b = await readBody(req);
    const key = clientIp(req) + '|' + String(b.username || '').toLowerCase();
    if (auth.throttled(key)) return fail(res, 429, 'Too many attempts. Wait a few minutes and try again.');
    const u = auth.findUserByName(b.username);
    if (!u || u.disabled || !auth.verifyPassword(b.password, u)) { auth.noteFail(key); return fail(res, 401, 'Wrong username or password'); }
    auth.clearFails(key);
    const token = auth.createSession(u.id);
    const cookie = `sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${14 * 86400}` + (isHttps(req) ? '; Secure' : '');
    const p = prog.getP(u.id); prog.touch(p); store.save('progress');
    return send(res, 200, { ok: true }, { 'Set-Cookie': cookie });
  }
  if (route === 'POST /api/logout') {
    const t = cookies(req).sid; if (t) auth.destroySession(t);
    return send(res, 200, { ok: true }, { 'Set-Cookie': 'sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
  }

  const user = auth.getSession(cookies(req).sid);
  if (!user) return fail(res, 401, 'Not signed in');

  if (req.method === 'POST' && !String(req.headers['content-type'] || '').includes('application/json')) return fail(res, 415, 'JSON only');

  if (route === 'GET /api/bootstrap') return send(res, 200, bootstrap(user));
  if (route === 'GET /api/state') return send(res, 200, stateFor(user));

  if (route === 'POST /api/event') {
    const b = await readBody(req);
    return send(res, 200, prog.applyEvent(user, b));
  }
  if (route === 'GET /api/practice') {
    const qs = prog.practiceStart(url.searchParams.get('mid'), url.searchParams.get('kt') || null, Number(url.searchParams.get('n')) || 10);
    return send(res, 200, { questions: qs });
  }
  if (route === 'POST /api/practice/answer') {
    const b = await readBody(req);
    return send(res, 200, prog.practiceAnswer(user, b.mid, b.qid, b.answer));
  }
  if (route === 'POST /api/assess/start') {
    const b = await readBody(req);
    return send(res, 200, prog.startAttempt(user, b.kind, b.mid));
  }
  if (route === 'POST /api/assess/submit') {
    const b = await readBody(req);
    return send(res, 200, prog.submitAttempt(user, b.id, b.answers, b.results));
  }

  // ---- admin
  if (url.pathname.startsWith('/api/admin/')) {
    if (user.role !== 'admin') return fail(res, 403, 'Admins only');
    if (route === 'GET /api/admin/overview') return send(res, 200, adminOverview());
    let m;
    if ((m = url.pathname.match(/^\/api\/admin\/learner\/([\w-]+)$/)) && req.method === 'GET') return send(res, 200, adminLearner(m[1]));
    if (route === 'POST /api/admin/users') {
      const b = await readBody(req);
      const u = auth.addUser({ username: b.username, name: b.name, password: b.password, role: b.role });
      return send(res, 200, { ok: true, user: auth.publicUser(u) });
    }
    if ((m = url.pathname.match(/^\/api\/admin\/users\/([\w-]+)\/(password|disable)$/)) && req.method === 'POST') {
      const b = await readBody(req);
      if (m[2] === 'password') auth.setPassword(m[1], b.password);
      else {
        const u = auth.findUserById(m[1]); if (!u) return fail(res, 404, 'No such user');
        if (u.id === user.id) return fail(res, 400, "You can't disable yourself");
        u.disabled = !!b.disabled; store.flush('users');
      }
      return send(res, 200, { ok: true });
    }
    if (route === 'POST /api/admin/waive') {
      const b = await readBody(req);
      const p = prog.getP(b.uid); const r = prog.moduleRec(p, b.mid); r.waived = !!b.waived;
      if (r.waived && !r.completedAt) r.completedAt = new Date().toISOString();
      if (!r.waived && r.completedAt && !prog.moduleComplete(p, content.get().modules.find(x => x.id === b.mid))) delete r.completedAt;
      store.save('progress'); return send(res, 200, { ok: true });
    }
    if (route === 'POST /api/admin/override') {
      const b = await readBody(req);
      return send(res, 200, { ok: true, attempt: prog.overrideMarks(b.uid, b.attemptId, b.itemId, b.marks) });
    }
    if (route === 'POST /api/admin/reset-progress') {
      const b = await readBody(req);
      if (!auth.findUserById(b.uid)) return fail(res, 404, 'No such user');
      delete store.get('progress')[b.uid]; store.save('progress');
      return send(res, 200, { ok: true });
    }
    if (route === 'POST /api/admin/reload-content') { content.reload(); return send(res, 200, { ok: true }); }
  }
  return fail(res, 404, 'Not found');
}

// ---------------------------------------------------------------- static files
// Whatever audio files are in public/audio/<kind>/ are offered to the browser, so no list has to be kept by hand.
function soundList() {
  const out = {};
  ['good', 'bad', 'click', 'win'].forEach(kind => {
    let files = [];
    try { files = fs.readdirSync(path.join(PUBLIC, 'audio', kind)).filter(f => /\.(ogg|mp3|wav)$/i.test(f)); } catch (e) { /* no folder yet */ }
    out[kind] = files.map(f => '/audio/' + kind + '/' + encodeURIComponent(f));
  });
  return out;
}

function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/audio/manifest.json') return send(res, 200, soundList());
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC + path.sep) && file !== PUBLIC) return fail(res, 403, 'Forbidden');
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      // SPA fallback only for extension-less paths
      if (!path.extname(p)) return fs.readFile(path.join(PUBLIC, 'index.html'), (e, d) => e ? fail(res, 404, 'Not found') : send(res, 200, d, { 'Content-Type': MIME['.html'] }));
      return fail(res, 404, 'Not found');
    }
    const ext = path.extname(file).toLowerCase();
    fs.readFile(file, (e, d) => e ? fail(res, 500, 'Read error') : send(res, 200, d, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.wasm' ? 'public, max-age=86400' : 'no-cache' }));
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'Method not allowed');
    // developer-only self-test of lab solutions (never enabled in production)
    if (process.env.SELFTEST === '1' && url.pathname.startsWith('/__selftest')) {
      const f = url.pathname.endsWith('solutions.json') ? path.join(__dirname, 'tools', '.web-solutions.json') : path.join(__dirname, 'tools', 'web-selftest.html');
      return fs.readFile(f, (e, d) => e ? fail(res, 404, 'run tools/validate-content.js first') : send(res, 200, d, { 'Content-Type': f.endsWith('.json') ? MIME['.json'] : MIME['.html'] }));
    }
    return serveStatic(req, res, url);
  } catch (e) {
    const code = e.status || (e.message && /^(Unknown|Bad|No |Attempt|Item|Password|Username|That |You )/.test(e.message) ? 400 : 500);
    if (code === 500) console.error(e);
    if (!res.headersSent) fail(res, code, e.message || 'Server error');
  }
});

server.listen(PORT, HOST, () => {
  const n = store.get('users').users.length;
  console.log(`\n  EISA Learning Platform running on http://localhost:${PORT}`);
  console.log(`  ${n} user(s) in the system.${n ? '' : '  Create one:  node scripts/add-user.js admin "Your Name" YourPassword admin'}\n`);
});
