#!/usr/bin/env node
'use strict';
// Makes the SQL that creates your FIRST admin login on Cloudflare (other logins are then added in the app).
//   node scripts/cloud-admin.js <username> "<Full Name>" <password>
// Paste the contents of cloud-admin.sql into the D1 database console, then delete the file.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const [username, name, password] = process.argv.slice(2);
if (!/^[A-Za-z0-9._-]{3,32}$/.test(username || '') || !name || String(password || '').length < 6) {
  console.log('Usage: node scripts/cloud-admin.js <username> "<Full Name>" <password of 6+ characters>');
  process.exit(1);
}
// must match public/js/ui.js (browser) and lib/auth.js (server)
const key = 'k1:' + crypto.pbkdf2Sync(password, 'eisa-ready|' + username.toLowerCase(), 210000, 32, 'sha256').toString('hex');
const salt = crypto.randomBytes(16).toString('hex');
const user = { id: 'u_' + crypto.randomBytes(5).toString('hex'), username, name, role: 'admin', salt, hash: crypto.createHash('sha256').update(salt + '|' + key).digest('hex'), created: new Date().toISOString(), disabled: false };

const quote = s => "'" + String(s).replace(/'/g, "''") + "'";
const file = path.join(__dirname, '..', 'cloud-admin.sql');
fs.writeFileSync(file, 'CREATE TABLE IF NOT EXISTS kv (coll TEXT NOT NULL, k TEXT NOT NULL, v TEXT NOT NULL, PRIMARY KEY (coll, k));\n' +
  "INSERT OR IGNORE INTO kv (coll, k, v) VALUES ('users', 'users', " + quote(JSON.stringify([user])) + ');\n');
console.log('Written: ' + file);
console.log('Run its two statements in the Cloudflare D1 console. It only works on an empty database (it never overwrites existing logins).');
