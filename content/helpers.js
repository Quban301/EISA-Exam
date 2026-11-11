'use strict';
// Authoring helpers - keep lesson/question files short and consistent.

// ---- lesson steps
const R = html => ({ t: 'read', html });
const C = (q, o, a, why, kt) => ({ t: 'check', q, o, a, why, kt });
const TF = (q, a, why, kt) => ({ t: 'tf', q, a, why, kt });
const FILL = (q, accept, show, why, kt) => ({ t: 'fill', q, accept: [].concat(accept), show: show || [].concat(accept)[0], why, kt });
const WR = (q, m, pts, pt, model, kt) => ({ t: 'write', q, m, pts, pt, model, kt });
const W = (name, opts) => ({ t: 'widget', name, opts });
const D = (title, spec, caption) => ({ t: 'diagram', title, spec, caption });
const LAB = (env, spec) => Object.assign({ t: 'lab', env }, spec);

// ---- games
const G = {
  match: (title, pairs, intro) => ({ t: 'game', kind: 'match', title, pairs, intro }),
  memory: (title, pairs, intro) => ({ t: 'game', kind: 'memory', title, pairs, intro }),
  sort: (title, buckets, items, intro) => ({ t: 'game', kind: 'sort', title, buckets, items, intro }),
  order: (title, items, intro) => ({ t: 'game', kind: 'order', title, items, intro }),
  blitz: (title, items, secs, intro) => ({ t: 'game', kind: 'blitz', title, items, secs: secs || 45, intro }),
  bug: (title, code, bugs, intro) => ({ t: 'game', kind: 'bughunt', title, code, bugs, intro }),
  scramble: (title, words, intro) => ({ t: 'game', kind: 'scramble', title, words, intro }),
  gap: (title, text, bank, answers, intro) => ({ t: 'game', kind: 'fillgap', title, text, bank, answers, intro }),
};

// ---- question bank entries (server-side only)
const Q = (kt, q, o, a, why) => ({ t: 'mcq', kt, q, o, a, why });
const T = (kt, q, a, why) => ({ t: 'tf', kt, q, a, why });
// pts: array of alternatives-arrays (regex strings, case-insensitive). pt: human-readable text for each point.
const S = (kt, q, m, pts, pt, model) => ({ t: 'short', kt, q, m, pts, pt, model });

// ---- html snippets for lessons
const box = (type, title, html) => `<div class="callout ${type}"><b>${title}</b>${html}</div>`;
const tip = (html, title = '💡 Tip') => box('tip', title, html);
const exam = (html, title = '🎯 Exam focus') => box('exam', title, html);
const fun = (html, title = '🤓 Did you know?') => box('fun', title, html);
const warn = (html, title = '⚠ Watch out') => box('warn', title, html);
const t = x => `<span class="term">${x}</span>`;
const ul = a => '<ul>' + a.map(x => `<li>${x}</li>`).join('') + '</ul>';
const ol = a => '<ol>' + a.map(x => `<li>${x}</li>`).join('') + '</ol>';
const table = (head, rows) => `<table><tr>${head.map(x => `<th>${x}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
const code = s => `<pre class="code">${String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>`;

// ---- knowledge topic helper: kt('KT01','Name',5)
const kt = (id, name, weight) => ({ id, name, weight });

module.exports = { R, C, TF, FILL, WR, W, D, LAB, G, Q, T, S, box, tip, exam, fun, warn, t, ul, ol, table, code, kt };
