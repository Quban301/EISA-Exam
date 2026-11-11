'use strict';
// Server-side grading for MCQ, true/false and short-answer (keyword rubric) questions.

const norm = s => String(s == null ? '' : s).toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();

function safeRe(p) { try { return new RegExp(p, 'i'); } catch (e) { return null; } }

// q.pts = [ [pattern, pattern...], ... ] -> one mark per point, point satisfied if ANY pattern matches.
function gradeShort(q, answer) {
  const text = norm(answer);
  const max = q.m || (q.pts ? q.pts.length : 1);
  const hits = [];
  let got = 0;
  (q.pts || []).forEach((alts, i) => {
    const ok = text.length > 2 && alts.some(p => { const re = safeRe(p); return re && re.test(text); });
    hits.push(!!ok);
    if (ok) got++;
  });
  if (q.pts && q.pts.length !== max) got = Math.min(max, Math.round(got * max / q.pts.length));
  return { got: Math.min(got, max), max, hits };
}

// perm: option order used when the question was shown (array of original indices), if shuffled.
function gradeItem(q, answer, perm) {
  if (q.t === 'short') {
    const r = gradeShort(q, answer);
    return { got: r.got, max: r.max, correct: r.got === r.max, hits: r.hits };
  }
  if (q.t === 'tf') {
    const ok = answer === true || answer === false ? answer === q.a : false;
    return { got: ok ? 1 : 0, max: 1, correct: ok };
  }
  // mcq
  let idx = Number.isInteger(answer) ? answer : -1;
  if (perm && idx >= 0) idx = perm[idx];
  const ok = idx === q.a;
  return { got: ok ? 1 : 0, max: 1, correct: ok };
}

function shuffle(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

module.exports = { gradeItem, gradeShort, shuffle, norm };
