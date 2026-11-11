#!/usr/bin/env node
'use strict';
// Usage:  node scripts/add-user.js <username> "<Full Name>" <password> [admin|learner]
// Example: node scripts/add-user.js qhawe "Qhawe Moyo" S3cretPass admin
//          node scripts/add-user.js friend "My Friend" Welcome123 learner
const auth = require('../lib/auth');
const store = require('../lib/store');

const [username, name, password, role] = process.argv.slice(2);
if (!username || !password) {
  console.log('Usage: node scripts/add-user.js <username> "<Full Name>" <password> [admin|learner]');
  process.exit(1);
}
try {
  const u = auth.addUser({ username, name, password, role: role || 'learner' });
  store.flushAll();
  console.log(`Created ${u.role}: ${u.username} (${u.name})`);
} catch (e) { console.error('Error: ' + e.message); process.exit(1); }
