'use strict';
// Tiny JSON-file store. Atomic writes. users.json is re-read when it changes on disk,
// so `node scripts/add-user.js` works while the server is running.
const fs = require('fs');
const path = require('path');

const cloud = () => globalThis.__EISA_STORE; // set by cloud/handler.js for the duration of one request
const DIR = (typeof process !== 'undefined' && process.env.DATA_DIR) || path.join(typeof __dirname === 'string' ? __dirname : '.', '..', 'data');
let ready = false;
const ensureDir = () => { if (!ready) { fs.mkdirSync(DIR, { recursive: true }); ready = true; } };

const FILES = { users: 'users.json', progress: 'progress.json', sessions: 'sessions.json', open: 'open.json' };
const DEFAULTS = { users: { users: [] }, progress: {}, sessions: {}, open: {} };
const cache = {};
const mtimes = {};
const timers = {};

function fpath(name) { return path.join(DIR, FILES[name]); }

function readFile(name) {
  try {
    const raw = fs.readFileSync(fpath(name), 'utf8');
    mtimes[name] = fs.statSync(fpath(name)).mtimeMs;
    return JSON.parse(raw);
  } catch (e) {
    return JSON.parse(JSON.stringify(DEFAULTS[name]));
  }
}

function get(name) {
  if (cloud()) return cloud().get(name);
  if (!cache[name]) cache[name] = readFile(name);
  if (name === 'users') {
    // pick up external edits (CLI scripts)
    try {
      const m = fs.statSync(fpath(name)).mtimeMs;
      if (mtimes[name] && m !== mtimes[name] && !timers[name]) cache[name] = readFile(name);
    } catch (e) { /* file may not exist yet */ }
  }
  return cache[name];
}

function flush(name) {
  if (cloud()) return; // the handler writes changes after the request
  ensureDir();
  clearTimeout(timers[name]);
  timers[name] = null;
  const f = fpath(name);
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(cache[name], null, name === 'users' ? 2 : 0));
  fs.renameSync(tmp, f);
  try { mtimes[name] = fs.statSync(f).mtimeMs; } catch (e) { /* ignore */ }
}

function save(name) {
  if (cloud()) return;
  clearTimeout(timers[name]);
  timers[name] = setTimeout(() => flush(name), 200);
}

function flushAll() { Object.keys(cache).forEach(n => { if (timers[n]) flush(n); }); }
if (!globalThis.__EISA_CLOUD) {
  process.on('exit', flushAll);
  ['SIGINT', 'SIGTERM'].forEach(s => process.on(s, () => { flushAll(); process.exit(0); }));
}

module.exports = { get, save, flush, flushAll, DIR };
