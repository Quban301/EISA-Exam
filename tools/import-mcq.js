#!/usr/bin/env node
'use strict';
// Turns the MCQ papers in /Material into question-bank JSON (content/banks/kmNN.json).
// Answer keys were worked out by hand (the PDFs carry no memo); questions that were ambiguous or
// garbled in the source are skipped ('X') rather than guessed.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const TXT = path.join(ROOT, 'Material', '_extracted-text');

const k = s => s.replace(/\s+/g, '').split('');
const range = (...a) => a;

const PAPERS = {
  km01: { file: 'KM-01_Summative_Assessment_MCQ.txt', key: k('BBBBBCXBBB BBBBBBCCBB BBAACBBBBC BCDBBACBBC ABBBABBBBC'),
    kts: { KT01: [2, 3], KT02: [5, 6, 8, 45], KT04: [13], KT05: [11, 15, 16, 17, 18], KT06: [9, 19, 20, 21], KT07: [14, 22, 23, 24], KT08: [10, 12, 25, 26, 27], KT09: [28, 29, 30, 32], KT10: [31, 33], KT11: [37, 38, 39], KT13: [40, 41], KT14: [42], KT15: [43], KT16: [44], KT17: [1, 4], KT18: [46], KT19: [47], KT21: [48], KT22: [49], KT24: [34, 35, 36, 50] } },
  km02: { file: 'KM-02_Summative_Assessment_MCQ.txt', key: k('ABBBCBCCBB CBBBXBBACA BABBABCBBA BABBBBBBBB BABBBBBBAB'),
    kts: { KT01: [1, 2, 3, 4, 5, 6, 7, 8, 13, 14, 16], KT02: [9, 10, 11, 12], KT03: [17, 18, 19, 20, 21, 22, 23, 24], KT04: [25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45], KT05: [46, 47, 48, 49, 50] } },
  km04: { file: 'KM-04_Summative_Assessment_MCQ.txt', key: k('BBBCBBCBBC XCBBBCBBBC BCBDCBBBCB CCCBBBBBDC DBCCCBABCB'),
    kts: { KT01: [1, 2, 3, 4, 5, 6, 7, 8, 15, 16, 17, 18], KT02: [9, 10], KT03: [12, 13, 14], KT04: [19], KT05: [20, 21, 22, 23, 24], KT06: [25, 26, 27], KT07: [28, 29, 30, 31, 32, 48, 49, 50], KT08: [33, 34, 35, 36], KT09: [37, 38, 39, 40, 41, 42], KT10: [43, 44, 45, 46, 47] } },
  km05: { file: 'KM-05_Summative_Assessment_MCQ.txt', key: k('BBBBBBDCBB CBBBBBCBBB BBCBBDBBBC CBBBBBCBBB CBBBBBBBBD'),
    kts: { KT01: [1, 4, 6, 7, 8, 9, 12, 13, 14, 15, 34, 36, 37, 38, 39, 40, 41, 42], KT02: [2, 3, 5, 10, 11, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 35], KT03: [43, 44, 45, 46, 47, 48, 49, 50] } },
  km06: { file: 'KM-06_Summative_Assessment_MCQ.txt', key: k('BBBBBCBCCB BBBBDBBBBB ABBBBBBBBC CBCBXBBBBB BDBBBBBBBB'),
    kts: { KT01: [1, 2, 3, 4, 5, 14, 15, 16, 19], KT02: [7, 8, 9, 10, 11, 12], KT03: [6, 13, 20], KT04: [21, 22, 23, 24, 25, 26, 27, 28, 29, 30], KT05: [17, 18, 31], KT06: [32, 33, 34, 36, 37, 38, 50], KT07: [39, 40, 42, 43, 44, 45], KT08: [41, 46, 47, 48, 49] } },
  km07: { file: 'KM-07_Summative_Assessment_MCQ.txt', key: k('BBCBBBBBBB BCBBBBBCBB BBBBBBBBBB BBBBBBBBCB BBBBBBBBBB'),
    kts: { KT01: [1, 2], KT02: [3, 4, 5, 6], KT03: [7, 8, 9, 10], KT04: [11, 12, 13], KT05: [14, 15, 16, 19], KT06: [17, 18], KT07: [20, 21, 22, 23], KT08: [24, 25, 26], KT09: [27, 28, 29, 30, 31], KT10: [32, 33, 34], KT11: [35, 36, 37], KT12: [38, 39, 40, 41, 50], KT13: [42, 43, 44], KT14: [45, 46, 47], KT15: [48, 49] } },
  km08: { file: '251201-005-00-KM-08 - Summative Assessment.txt', key: k('CCAACBBDAD CCBEXBXCCA DAXCXCDXCB DADABBBAAC BCACAAACBA'),
    kts: { KT01: [1, 3, 13, 18, 20, 21, 22, 24, 45, 49], KT02: [2, 5, 30, 38, 39, 40], KT03: [4, 6, 7, 8, 9, 10, 11, 12, 16, 29, 31, 32, 33, 34, 35, 36, 41, 43, 44, 46, 47], KT04: [27, 42, 48, 50], KT05: [14, 19, 26, 37] } },
  km09: { file: '251201-005-00-KM-09 Summative Assessment.txt', key: k('BDDACACBBX CXCCABBBBB DACBBDBBBB CABACBBAAB BCCBAADBCB'),
    kts: { KT02: [1, 3, 8], KT04: [11, 13, 14, 15, 16, 17, 18], KT05: [2, 4, 6, 7, 37, 38, 39, 40, 48], KT07: [35, 46], KT08: [33, 34], KT09: [29, 32, 36, 50], KT10: [28, 45], KT11: [5, 9, 44], KT13: [42, 43], KT15: [22, 41], KT16: [19, 20, 21, 23, 24, 25, 26, 27, 47, 49], KT18: [30, 31] } },
  km10: { file: '251201-005-00-KM-10-Summative Assessment.txt', key: k('BCCDBCBBCC BBBCBCBDBB BBCBCCBCCC CCABABBBBB ACAABBCABC'),
    kts: { KT01: [1, 2, 3, 4, 5, 6], KT02: [7, 8, 9, 10, 11, 12], KT03: [13, 14], KT04: [15, 16, 17, 18, 19, 20, 21, 22, 23, 50], KT05: [24, 25, 26, 27, 28, 29, 30], KT06: [31, 32, 33, 34, 35, 36, 37, 38], KT07: [39, 40, 41], KT08: [42, 43, 44, 45, 46], KT09: [47, 48, 49] } },
  km11: { file: '251201-005-00-KM-11-Summative Assessment.txt', key: k('BCBCBBBBCB XXBCBBBCDB DDBDBDCBBX CCBBDDXCDB BCBBBBBBXC'),
    kts: { KT01: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 13, 14, 16, 31], KT02: [17, 18, 19, 20, 21, 22, 24, 25, 26, 35, 36], KT03: [23, 27, 28, 29, 40], KT04: [15, 50], KT06: [39, 47], KT07: [32, 33, 42], KT08: [34, 46], KT10: [41], KT11: [45, 48], KT12: [43], KT14: [38, 44] } },
};

function parse(text) {
  const lines = text.split(/\r?\n/);
  let start = lines.findIndex(l => /Manage your time wisely|Raise your hand/i.test(l));
  start = start < 0 ? 0 : start + 1;
  const qs = []; let cur = null, lastOpt = null;
  for (let i = start; i < lines.length; i++) {
    const l = lines[i].replace(/ /g, ' ').trim();
    if (!l) continue;
    if (/^Total:|^Hours:|^TOTAL\s*=/i.test(l)) break;
    if (/^SECTION\s+[A-Z]:/i.test(l) || /^Section\s+\d+:/i.test(l)) continue;
    let m;
    // "12. text"  |  "Question 12" / "Q12" (text on following lines)  |  "Question 49 Hours: 2 hours"
    if ((m = l.match(/^(?:Question\s+|Q)?(\d{1,2})(?:[.)]\s*(.*)|\s+Hours:.*|\s*)$/)) && (!cur || Number(m[1]) === cur.n + 1)) {
      cur = { n: Number(m[1]), q: (m[2] || '').trim(), o: [] }; qs.push(cur); lastOpt = null; continue;
    }
    if (!cur) continue;
    if ((m = l.match(/^([A-Ea-e])[.)]\s+(.*)$/))) { cur.o.push(m[2]); lastOpt = cur.o.length - 1; continue; }
    if (lastOpt != null) cur.o[lastOpt] += ' ' + l; else cur.q += ' ' + l;
  }
  return qs;
}

const only = process.argv[2];
Object.entries(PAPERS).forEach(([mid, cfg]) => {
  if (only && only !== mid) return;
  const qs = parse(fs.readFileSync(path.join(TXT, cfg.file), 'utf8'));
  const ktOf = {}; Object.entries(cfg.kts).forEach(([kt, arr]) => arr.forEach(n => { ktOf[n] = kt; }));
  const out = []; let skipped = [];
  qs.forEach(q => {
    const key = cfg.key[q.n - 1];
    if (!key || key === 'X' || !ktOf[q.n]) { skipped.push(q.n); return; }
    const a = key.charCodeAt(0) - 65;
    if (a < 0 || a >= q.o.length) { console.error(`${mid} Q${q.n}: key ${key} outside ${q.o.length} options`); return; }
    const clean = x => x.replace(/�+2/g, 'n²').replace(/\s+/g, ' ').trim();
    const opts = q.o.map(clean);
    const isTF = opts.length === 2 && opts.every(o => /^(true|false)$/i.test(o));
    out.push(isTF ? { id: `${mid}-p${q.n}`, t: 'tf', kt: ktOf[q.n], q: clean(q.q), a: /^true$/i.test(opts[a]) } : { id: `${mid}-p${q.n}`, t: 'mcq', kt: ktOf[q.n], q: clean(q.q), o: opts, a });
  });
  if (qs.length !== 50) console.error(`${mid}: parsed ${qs.length} questions (expected 50)`);
  fs.mkdirSync(path.join(ROOT, 'content', 'banks'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'content', 'banks', mid + '.json'), JSON.stringify(out, null, 1));
  console.log(`${mid}: ${out.length} imported, skipped [${skipped.join(', ')}]`);
});
