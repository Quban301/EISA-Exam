'use strict';
// Cloudflare request handler. Data lives in a D1 database (binding name DB) as one row per
// user / learner progress / session / unfinished test, so two requests rarely touch the same row.
require('./env');
const routes = require('../lib/routes');
const content = require('../lib/content');

// build the course once when the worker starts, not inside a request
// (including its JSON, so that no request pays for that)
let modulesText = null;
const course = content.get();
course.publicModules = course.modules.map(content.publicModule);
modulesText = JSON.stringify(course.publicModules);

const SCHEMA = 'CREATE TABLE IF NOT EXISTS kv (coll TEXT NOT NULL, k TEXT NOT NULL, v TEXT NOT NULL, PRIMARY KEY (coll, k))';
const COLLS = ['users', 'progress', 'sessions', 'open', 'fails'];
let schemaReady = false;

// the course text is the same for everyone and large, so it is turned into JSON once
const stringify = data => {
  if (!data || !data.modules) return JSON.stringify(data);
  const { modules, ...rest } = data;
  modulesText = modulesText || JSON.stringify(modules);
  return '{"modules":' + modulesText + ',' + JSON.stringify(rest).slice(1);
};

const json = (status, data, headers) => new Response(stringify(data), {
  status, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' }, headers || {}),
});

function emptyData() {
  const data = Object.fromEntries(COLLS.map(c => [c, {}]));
  data.users.users = [];
  return { data, original: new Map(), get: name => data[name] };
}

// load some rows into the in-memory copy and remember how they looked
async function load(db, mem, sql, ...args) {
  const { results } = await db.prepare(sql).bind(...args).all();
  results.forEach(r => { mem.data[r.coll][r.k] = JSON.parse(r.v); mem.original.set(r.coll + '\n' + r.k, r.v); });
}

// write only what changed, all or nothing; returns false if another request changed one of these rows first
// (writing NULL into a NOT NULL column makes D1 roll the whole batch back)
async function save(db, mem) {
  const statements = [];
  const seen = new Set();
  COLLS.forEach(coll => Object.entries(mem.data[coll]).forEach(([k, value]) => {
    const key = coll + '\n' + k; seen.add(key);
    const v = JSON.stringify(value), before = mem.original.get(key);
    if (before === v) return;
    if (before === undefined) {
      if (coll === 'users' && !value.length) return;
      statements.push(db.prepare('INSERT INTO kv (coll, k, v) VALUES (?, ?, ?)').bind(coll, k, v));
    } else statements.push(db.prepare('UPDATE kv SET v = CASE WHEN v = ? THEN ? ELSE NULL END WHERE coll = ? AND k = ?').bind(before, v, coll, k));
  }));
  mem.original.forEach((v, key) => {
    if (seen.has(key)) return;
    const [coll, k] = key.split('\n');
    statements.push(db.prepare('DELETE FROM kv WHERE coll = ? AND k = ?').bind(coll, k));
  });
  if (!statements.length) return true;
  try { await db.batch(statements); return true; } catch (e) {
    if (/constraint/i.test(String(e && e.message))) return false;
    throw e;
  }
}

const cookie = (request, name) => {
  const hit = (request.headers.get('cookie') || '').split(';').map(s => s.trim()).find(s => s.startsWith(name + '='));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : undefined;
};

async function handle(request, env) {
  const url = new URL(request.url);
  // tells the browser to stretch passwords before sending them
  if (url.pathname === '/api/mode') return json(200, { derive: true });
  if (!env.DB) return json(500, { error: 'No database is connected. Add a D1 binding named DB in the Cloudflare project settings.' });

  let body = {};
  if (request.method === 'POST') {
    const text = await request.text();
    if (text.length > 2e6) return json(413, { error: 'Body too large' });
    try { body = text ? JSON.parse(text) : {}; } catch (e) { return json(400, { error: 'Bad JSON' }); }
  }
  const db = env.DB;
  if (!schemaReady) { await db.prepare(SCHEMA).run(); schemaReady = true; }

  const token = cookie(request, 'sid');
  const ip = request.headers.get('cf-connecting-ip') || '';
  const req = { method: request.method, path: url.pathname, query: url.searchParams, body, token, ip, secure: url.protocol === 'https:', contentType: request.headers.get('content-type') };

  // a few attempts in case another request saved the same row first
  for (let attempt = 0; attempt < 4; attempt++) {
    const mem = emptyData();
    await load(db, mem, "SELECT coll, k, v FROM kv WHERE coll IN ('users', 'open') OR (coll = 'sessions' AND k = ?)", token || '');
    let uid = null, admin = false;
    if (url.pathname === '/api/login') {
      const name = String(body.username || '').trim().toLowerCase();
      const u = mem.data.users.users.find(x => x.username.toLowerCase() === name);
      uid = u && u.id;
      await load(db, mem, "SELECT coll, k, v FROM kv WHERE coll = 'fails' AND k = ?", ip + '|' + name);
    } else {
      const session = token && mem.data.sessions[token];
      const u = session && mem.data.users.users.find(x => x.id === session.uid);
      uid = u && u.id; admin = !!u && u.role === 'admin';
    }
    // only an admin ever needs other people's progress
    if (admin) await load(db, mem, "SELECT coll, k, v FROM kv WHERE coll = 'progress'");
    else if (uid) await load(db, mem, "SELECT coll, k, v FROM kv WHERE coll = 'progress' AND k = ?", uid);

    // no await between these lines: the in-memory copy belongs to this request alone
    globalThis.__EISA_STORE = mem;
    let out;
    try { out = routes.handle(req); } finally { globalThis.__EISA_STORE = null; }

    if (await save(db, mem)) return json(out.status, out.data, out.headers);
  }
  return json(503, { error: 'The server was busy. Please try again.' });
}

module.exports = (request, env) => handle(request, env).catch(e => { console.error(e); return json(500, { error: 'Server error' }); });
