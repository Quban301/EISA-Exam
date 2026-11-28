#!/usr/bin/env node
'use strict';
// Removes ALL logins, sessions and learner progress (the data folder's contents).
//   node scripts/clear-users.js --yes
// Only one user:  node scripts/clear-users.js --user <username> --yes
const fs = require('fs');
const path = require('path');
const DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const args = process.argv.slice(2);
if (!args.includes('--yes')) {
  console.log('This permanently deletes logins and progress in: ' + DIR);
  console.log('Re-run with --yes to confirm:  node scripts/clear-users.js --yes   (or --user <name> --yes)');
  process.exit(1);
}
const read = f => { try { return JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); } catch (e) { return null; } };
const write = (f, o) => fs.writeFileSync(path.join(DIR, f), JSON.stringify(o));
const ui = args.indexOf('--user');
if (ui >= 0) {
  const name = (args[ui + 1] || '').toLowerCase();
  const users = read('users.json'); const u = users && users.users.find(x => x.username.toLowerCase() === name);
  if (!u) { console.error('No such user: ' + name); process.exit(1); }
  users.users = users.users.filter(x => x.id !== u.id); write('users.json', users);
  const prog = read('progress.json'); if (prog) { delete prog[u.id]; write('progress.json', prog); }
  const sess = read('sessions.json'); if (sess) { Object.keys(sess).forEach(k => { if (sess[k].uid === u.id) delete sess[k]; }); write('sessions.json', sess); }
  const open = read('open.json'); if (open) { Object.keys(open).forEach(k => { if (open[k].uid === u.id) delete open[k]; }); write('open.json', open); }
  console.log('Removed user ' + u.username + ' and their progress.');
} else {
  ['users.json', 'progress.json', 'sessions.json', 'open.json'].forEach(f => { try { fs.unlinkSync(path.join(DIR, f)); } catch (e) { /* not there */ } });
  console.log('All users, sessions and progress cleared. Create new logins with scripts/add-user.js');
}
console.log('If the server is running, restart it so it forgets cached data.');
