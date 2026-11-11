#!/usr/bin/env node
'use strict';
const store = require('../lib/store');
const us = store.get('users').users;
if (!us.length) console.log('No users yet.');
us.forEach(u => console.log(`${u.role.padEnd(8)} ${u.username.padEnd(20)} ${u.name}${u.disabled ? '  [DISABLED]' : ''}`));
