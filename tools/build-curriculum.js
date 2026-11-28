// Builds content/curriculum.json (every official knowledge topic, practical skill and work experience unit)
// from the text of the QCTO curriculum document. node tools/build-curriculum.js
const fs = require('fs'), path = require('path');
const txt = fs.readFileSync(path.join(__dirname, '..', 'Material', '_extracted-text', 'curriculum-compact.txt'), 'utf8').split(/\r?\n/);
const units = {};
txt.forEach(line => {
  const m = line.match(/\b(KM|PM|WM)-(\d\d)-(KT|PS|WE)-?(\d\d)\s*:\s*(.+)$/);
  if (!m) return;
  const code = `${m[1]}${m[2]}.${m[3]}${m[4]}`;
  if (!units[code]) units[code] = m[5].replace(/\s+\d+%\s*$/, '').trim();
});
fs.writeFileSync(path.join(__dirname, '..', 'content', 'curriculum.json'), JSON.stringify(units, null, 1));
const n = {}; Object.keys(units).forEach(k => { const m = k.slice(0, 4); n[m] = (n[m] || 0) + 1; });
console.log(Object.keys(units).length, JSON.stringify(n));
