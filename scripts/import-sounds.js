#!/usr/bin/env node
'use strict';
// Sorts downloaded sound packs into public/audio/{good,bad,click,win}.
//   node scripts/import-sounds.js "<folder that holds the unzipped packs>"
// Made for Kenney's Interface Sounds, Digital Audio and Music Jingles (kenney.nl, CC0).
const fs = require('fs');
const path = require('path');

const src = process.argv[2];
if (!src || !fs.existsSync(src)) { console.log('Usage: node scripts/import-sounds.js "<folder with the unzipped sound packs>"'); process.exit(1); }

// first matching rule wins; 'max' keeps the app small
const KINDS = [
  { kind: 'win', max: 10, test: /jingle/i },
  { kind: 'bad', max: 8, test: /error|glitch|lowdown|phaserdown|wrong/i },
  { kind: 'good', max: 10, test: /confirm|powerup|success|correct|maximize/i },
  { kind: 'click', max: 10, test: /click|select|drop|pluck|tick|switch|rollover/i },
];
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(src).filter(f => /\.(ogg|mp3|wav)$/i.test(f)).sort();
const found = Object.fromEntries(KINDS.map(k => [k.kind, []]));
files.forEach(f => { const k = KINDS.find(x => x.test.test(path.basename(f))); if (k) found[k.kind].push(f); });

KINDS.forEach(({ kind, max }) => {
  const all = found[kind];
  const pick = all.length <= max ? all : Array.from({ length: max }, (_, i) => all[Math.floor(i * all.length / max)]);
  const dir = path.join(__dirname, '..', 'public', 'audio', kind);
  fs.mkdirSync(dir, { recursive: true });
  pick.forEach(f => fs.copyFileSync(f, path.join(dir, path.basename(f))));
  console.log(kind + ': copied ' + pick.length + ' of ' + all.length + ' matching file(s)');
});
console.log('Restart is not needed: refresh the page in the browser.');
