#!/usr/bin/env node
'use strict';
// Usage: node scripts/reset-password.js <username> <newPassword>
const auth = require('../lib/auth');
const [username, pw] = process.argv.slice(2);
if (!username || !pw) { console.log('Usage: node scripts/reset-password.js <username> <newPassword>'); process.exit(1); }
const u = auth.findUserByName(username);
if (!u) { console.error('No such user'); process.exit(1); }
try { auth.setPassword(u.id, pw); console.log('Password updated for ' + u.username); } catch (e) { console.error('Error: ' + e.message); process.exit(1); }
