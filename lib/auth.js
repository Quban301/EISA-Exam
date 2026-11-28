'use strict';
const crypto = require('crypto');
const store = require('./store');

const SESSION_DAYS = 14;
// Cloudflare's free plan allows 10 ms of computing per request, too little for scrypt. There the browser
// sends a PBKDF2 key instead of the password, and only a salted SHA-256 of that key is stored.
const quick = (pw, salt) => crypto.createHash('sha256').update(salt + '|' + String(pw)).digest('hex');

function hashPassword(pw, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  const hash = globalThis.__EISA_CLOUD ? quick(pw, salt) : crypto.scryptSync(String(pw), salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(pw, user) {
  try {
    const h = globalThis.__EISA_CLOUD ? Buffer.from(quick(pw, user.salt), 'hex') : crypto.scryptSync(String(pw), user.salt, 64);
    const want = Buffer.from(user.hash, 'hex');
    return want.length === h.length && crypto.timingSafeEqual(h, want);
  } catch (e) { return false; }
}

function findUserByName(username) {
  const u = String(username || '').trim().toLowerCase();
  return store.get('users').users.find(x => x.username.toLowerCase() === u);
}
function findUserById(id) { return store.get('users').users.find(x => x.id === id); }

function addUser({ username, name, password, role }) {
  const db = store.get('users');
  username = String(username || '').trim();
  if (!/^[A-Za-z0-9._-]{3,32}$/.test(username)) throw new Error('Username must be 3-32 chars: letters, numbers, . _ -');
  if (String(password || '').length < 6) throw new Error('Password must be at least 6 characters');
  if (findUserByName(username)) throw new Error('That username already exists');
  const { salt, hash } = hashPassword(password);
  const user = {
    id: 'u_' + crypto.randomBytes(5).toString('hex'),
    username, name: String(name || username).trim(), role: role === 'admin' ? 'admin' : 'learner',
    salt, hash, created: new Date().toISOString(), disabled: false,
  };
  db.users.push(user);
  store.flush('users');
  return user;
}

function setPassword(id, password) {
  const u = findUserById(id);
  if (!u) throw new Error('No such user');
  if (String(password || '').length < 6) throw new Error('Password must be at least 6 characters');
  Object.assign(u, hashPassword(password));
  store.flush('users');
}

function createSession(uid) {
  const sessions = store.get('sessions');
  const token = crypto.randomBytes(32).toString('hex');
  sessions[token] = { uid, exp: Date.now() + SESSION_DAYS * 864e5 };
  // prune expired
  for (const k of Object.keys(sessions)) if (sessions[k].exp < Date.now()) delete sessions[k];
  store.save('sessions');
  return token;
}

function getSession(token) {
  if (!token) return null;
  const sessions = store.get('sessions');
  const s = sessions[token];
  if (!s) return null;
  if (s.exp < Date.now()) { delete sessions[token]; store.save('sessions'); return null; }
  const user = findUserById(s.uid);
  if (!user || user.disabled) return null;
  return user;
}

function destroySession(token) {
  const sessions = store.get('sessions');
  if (sessions[token]) { delete sessions[token]; store.save('sessions'); }
}

// Login throttle: 8 failures / 10 min per ip+username
const memory = {};
const fails = () => (globalThis.__EISA_CLOUD ? store.get('fails') : memory); // shared storage on Cloudflare
function throttled(key) {
  const arr = (fails()[key] || []).filter(t => Date.now() - t < 600000);
  if (arr.length) fails()[key] = arr;
  return arr.length >= 8;
}
function noteFail(key) { fails()[key] = (fails()[key] || []).concat(Date.now()); }
function clearFails(key) { delete fails()[key]; }

const publicUser = u => ({ id: u.id, username: u.username, name: u.name, role: u.role });

module.exports = {
  hashPassword, verifyPassword, findUserByName, findUserById, addUser, setPassword,
  createSession, getSession, destroySession, throttled, noteFail, clearFails, publicUser,
};
