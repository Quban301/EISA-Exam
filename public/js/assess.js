'use strict';
/* Timed assessments: theory papers, practical papers and the two final exam papers. */
const Assess = (() => {
  const TITLES = { theory: 'Theory Assessment', practical: 'Practical Assessment', 'final-written': 'FINAL EXAM · Written Paper', 'final-practical': 'FINAL EXAM · Practical Paper', 'mock-written': 'Practice Exam · Written', 'mock-practical': 'Practice Exam · Practical' };
  const isMock = kind => kind.startsWith('mock-');
  const passMark = (kind) => ({ theory: S.config.theoryPass, practical: S.config.practicalPass, 'final-written': S.config.finalWrittenPass, 'final-practical': S.config.finalPracticalPass, 'mock-written': S.config.finalWrittenPass, 'mock-practical': S.config.finalPracticalPass })[kind];

  function intro(root, kind, mid) {
    const mod = mid && !isMock(kind) ? modOf(mid) : null; const wrap = h('div.page' + (mod ? '.c-' + mod.color : '')); root.appendChild(wrap);
    const rec = isMock(kind) ? (S.state.mocks || {})[kind + ':' + mid] || {} : null;
    const mins = kind === 'mock-written' ? S.config.finalWritten.minutes : kind === 'mock-practical' ? S.config.finalPractical.minutes : kind === 'theory' ? S.config.theory.minutes : kind === 'final-written' ? S.config.finalWritten.minutes : kind === 'final-practical' ? S.config.finalPractical.minutes : '-';
    const st = mod ? statOf(mid) : null;
    const rules = {
      theory: ['Questions are drawn randomly from a large bank, so every attempt is different.', 'MCQ and True/False are worth 1 mark. Written questions are marked against a rubric of key points, answer in full sentences using the correct terminology.'],
      practical: ['Complete every task. Labs run live: your latest work is marked when you submit.', 'Partial credit is given: each passing check earns marks.'],
      'final-written': ['Covers ALL topics, mirroring the EISA written paper: knowledge questions followed by written answers.', 'Pass mark ' + S.config.finalWrittenPass + '% (EISA uses 70%).'],
      'final-practical': ['Scenario-based practical paper mirroring the EISA: SQL, database scripting, algorithms, JavaScript, debugging, Git and unit testing.', 'Pass mark ' + S.config.finalPracticalPass + '% (EISA uses 80%). No hints, no solutions.'],
      'mock-written': ['The same size, mix and time limit as the final written paper, drawn from all topics.', 'Practice only: it does not unlock or complete anything. You get model answers afterwards.'],
      'mock-practical': [((S.mockPapers.find(x => x.id === mid) || {}).title || '') + ': ' + ((S.mockPapers.find(x => x.id === mid) || {}).scenario || ''), 'Exam conditions: no hints and no per-check feedback. Worked solutions are shown after you submit.'],
    }[kind];
    wrap.append(h('div.hero', h('h1', (mod ? mod.icon + ' ' + mod.code + ' · ' : '🎓 ') + TITLES[kind]), isMock(kind) ? h('h3', (S.mockPapers.find(x => x.id === mid) || {}).title || '') : null, h('p', isMock(kind) ? 'Practise under exam conditions. Mistakes here are free.' : kind.startsWith('final') ? 'This is the big one. Take a breath, clear your desk, and show what you know.' : 'Show the module who is boss.')),
      h('div.card', { style: { marginTop: '18px' } }, h('div.grid.g4', h('div.kpi', h('b', passMark(kind) + '%'), h('span', 'pass mark')), h('div.kpi', h('b', mins === '-' ? 'Timed' : mins + ' min'), h('span', 'time limit')), h('div.kpi', h('b', st ? String((kind === 'theory' ? st.theory : st.practical).attempts || 0) : String(((rec || S.state.finals[kind === 'final-written' ? 'written' : 'practical'] || {}).attempts) || 0)), h('span', 'previous attempts')), h('div.kpi', h('b', st ? (Math.round((kind === 'theory' ? st.theory : st.practical).best) || 0) + '%' : (Math.round((rec || S.state.finals[kind === 'final-written' ? 'written' : 'practical'] || {}).best) || 0) + '%'), h('span', 'best score'))),
        h('ul', rules.map(r => h('li', r))), h('ul', h('li', 'The timer starts when you press Start and cannot be paused. If you refresh, you resume the same attempt.'), h('li', 'Once you start, you cannot go back to lessons or any other page until you submit.'), h('li', 'The paper auto-submits when time runs out.')),
        h('div.row', { style: { marginTop: '14px' } }, h('button.btn.lg', { onclick: () => begin(root, kind, mid) }, '🚀 Start now'), h('a.btn.ghost', { href: isMock(kind) ? '#/final' : mid ? '#/module/' + mid : '#/' }, 'Not yet'))));
  }

  async function begin(root, kind, mid) {
    root.innerHTML = '<div class="loading"><div class="spin"></div></div>';
    try { const r = await api('POST', '/api/assess/start', { kind, mid }); play(root, r.view, r.resumed); }
    catch (e) { root.innerHTML = ''; root.appendChild(h('div.page', h('div.lock-note', '🔒 ' + e.message), h('a.btn.ghost', { href: isMock(kind) ? '#/final' : mid ? '#/module/' + mid : '#/', style: { marginTop: '12px' } }, '← Back'))); }
  }

  let live = null; // { hash, el } while a test is on screen
  const active = () => (live && live.el.isConnected && S.user && S.user.role !== 'admin' ? live.hash : null);

  function play(root, view, resumed) {
    root.innerHTML = '';
    const kind0 = view.kind; const mod = view.mid && !isMock(kind0) ? modOf(view.mid) : null; const kind = view.kind; const isTasks = !!view.tasks;
    const store = (() => { const k = 'att_' + view.id; return { get: () => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }, set: o => { try { localStorage.setItem(k, JSON.stringify(o)); } catch (e) { /* storage blocked */ } }, clear: () => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } } }; })();
    Labs.state.blind = view.kind === 'final-practical' || view.kind === 'mock-practical';
    const saved = store.get(); const answers = saved.answers || {}, flags = new Set(saved.flags || []); const results = {};
    const items = view.items || view.tasks; let cur = 0, submitting = false;
    // practical work and its latest scores are saved too, so a refresh or a closed browser loses nothing
    const work = saved.work || {}; Object.assign(results, saved.results || {});
    const persist = () => store.set({ answers, flags: [...flags], work, results });
    const timerEl = h('span.pill.timer', '⏱'); const palette = h('div.qnav'); const main = h('div'); const progress = h('span.muted');
    const wrap = h('div.page' + (mod ? '.c-' + mod.color : '')); root.appendChild(wrap);
    live = { hash: '#/assess/' + view.kind + (view.mid ? '/' + view.mid : ''), el: wrap };
    if (S.user.role !== 'admin') document.body.classList.add('in-test');
    const submitBtn = h('button.btn.green', { onclick: () => submit(false) }, '📤 Submit paper');
    wrap.append(h('div.row', { style: { marginBottom: '14px', justifyContent: 'space-between' } }, h('div', h('h2', { style: { margin: 0 } }, (mod ? mod.icon + ' ' + mod.code + ' · ' : '🎓 ') + (view.title && (kind === 'practical' || isMock(kind)) ? view.title : TITLES[kind])), progress), h('div.row', timerEl, submitBtn)), h('div.qwrap', palette, main));
    const labs = {};

    function tick() {
      const left = (view.deadline - Date.now()) / 1000; timerEl.textContent = '⏱ ' + fmtTime(left); timerEl.style.color = left < 120 ? 'var(--bad)' : '';
      if (!timerEl.isConnected) return clearInterval(tm);
      if (left <= 0 && !submitting) { clearInterval(tm); toast("⏰ Time's up: submitting your paper", 'warn'); submit(true); }
    }
    const tm = setInterval(tick, 500); tick();

    function isAnswered(i) { const it = items[i]; if (isTasks) return (results[it.id] && results[it.id].score > 0) || (answers[it.id] != null && answers[it.id] !== ''); return answers[it.id] != null && answers[it.id] !== ''; }
    function keep(id) { if (!labs[id] || submitting) return; work[id] = labs[id].snapshot(); persist(); }
    function makeLab(it) {
      const lab = labs[it.id] = Labs.mount(Object.assign({}, it, { env: it.type }), { mode: 'exam', update: res => { results[it.id] = { score: Math.round(res.frac * it.marks * 100) / 100, answer: res.answer, detail: res.detail }; keep(it.id); drawPalette(); } });
      if (work[it.id] != null) lab.restore(work[it.id]);
      ['input', 'change', 'keyup', 'click'].forEach(ev => lab.el.addEventListener(ev, () => setTimeout(() => keep(it.id), 0)));
      return lab;
    }
    const onLeave = () => { if (wrap.isConnected) Object.keys(labs).forEach(keep); else removeEventListener('pagehide', onLeave); };
    addEventListener('pagehide', onLeave);

    function drawPalette() {
      palette.innerHTML = '';
      items.forEach((it, i) => palette.appendChild(h('button.qn' + (isAnswered(i) ? '.ans' : '') + (flags.has(it.id) ? '.flag' : '') + (i === cur ? '.cur' : ''), { title: isTasks ? it.title : '', onclick: () => { cur = i; show(); } }, String(i + 1))));
      const n = items.filter((_, i) => isAnswered(i)).length; progress.textContent = n + ' of ' + items.length + ' ' + (isTasks ? 'tasks touched' : 'answered') + (isTasks ? ' · ' + items.reduce((s, t) => s + t.marks, 0) + ' marks' : '');
    }

    function show() {
      drawPalette(); main.innerHTML = '';
      const it = items[cur];
      const nav = h('div.row', { style: { justifyContent: 'space-between', marginTop: '14px' } }, h('button.btn.ghost', { disabled: cur === 0, onclick: () => { cur--; show(); } }, '← Previous'),
        h('button.btn.ghost', { onclick: () => { if (flags.has(it.id)) flags.delete(it.id); else flags.add(it.id); persist(); drawPalette(); } }, flags.has(it.id) ? '🚩 Unflag' : '🏳️ Flag for review'),
        h('button.btn', { disabled: cur === items.length - 1, onclick: () => { cur++; show(); } }, 'Next →'));
      if (!isTasks) {
        const card = h('div.card', h('div.row', h('span.tag.purple', 'Question ' + (cur + 1) + ' of ' + items.length), h('span.tag', it.max + ' mark' + (it.max > 1 ? 's' : '')), mod || !it.mid ? null : h('span.tag.blue', modOf(it.mid) ? modOf(it.mid).code : '')), h('h3', { html: it.q, style: { marginTop: '10px' } }));
        if (it.t === 'mcq') it.o.forEach((o, i) => card.appendChild(h('button.opt' + (answers[it.id] === i ? '.sel' : ''), { onclick: () => { answers[it.id] = i; persist(); show(); } }, h('span.k', String.fromCharCode(65 + i)), h('span', { html: o }))));
        else if (it.t === 'tf') [true, false].forEach(v => card.appendChild(h('button.opt' + (answers[it.id] === v ? '.sel' : ''), { onclick: () => { answers[it.id] = v; persist(); show(); } }, h('span.k', v ? 'T' : 'F'), h('span', v ? 'True' : 'False'))));
        else { const ta = h('textarea', { rows: 7, placeholder: 'Type your answer. Cover each point you can: the marker looks for key terms.' }); ta.value = answers[it.id] || ''; const wc = h('div.faint', ''); const upd = () => { wc.textContent = (ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0) + ' words'; }; upd(); ta.addEventListener('input', () => { answers[it.id] = ta.value; persist(); upd(); drawPalette(); }); card.append(ta, wc); }
        main.append(card, nav);
      } else {
        const holder = h('div.card', h('div.row', h('span.tag.purple', 'Task ' + (cur + 1) + ' of ' + items.length), h('span.tag.pink', it.marks + ' marks'), h('span.tag', it.type.toUpperCase())), h('h3', { style: { marginTop: '8px' } }, it.title));
        if (['short', 'mcq'].includes(it.type)) {
          if (it.brief) holder.appendChild(h('div.prose', { html: it.brief }));
          holder.appendChild(h('div.prose', { html: it.q || '' }));
          if (it.type === 'short') { const ta = h('textarea', { rows: it.rows || 9, placeholder: it.placeholder || 'Type your answer…' }); ta.value = answers[it.id] || ''; ta.addEventListener('input', () => { answers[it.id] = ta.value; persist(); drawPalette(); }); holder.appendChild(ta); }
          else it.o.forEach((o, i) => holder.appendChild(h('button.opt' + (answers[it.id] === i ? '.sel' : ''), { onclick: () => { answers[it.id] = i; persist(); show(); } }, h('span.k', String.fromCharCode(65 + i)), h('span', { html: o }))));
        } else {
          if (!labs[it.id]) makeLab(it);
          holder.appendChild(labs[it.id].el);
        }
        main.append(holder, nav);
      }
      window.scrollTo({ top: 0 });
    }

    async function submit(auto) {
      if (submitting) return;
      const unanswered = items.filter((_, i) => !isAnswered(i)).length;
      if (!auto) { const ok = await confirmBox('Submit your paper?', unanswered ? `You have ${unanswered} unanswered ${isTasks ? 'task(s)' : 'question(s)'}. You can’t change answers after submitting.` : 'Everything answered. Ready to hand in?', 'Submit', 'Keep working'); if (!ok) return; }
      submitting = true; clearInterval(tm); submitBtn.disabled = true; main.innerHTML = '<div class="loading"><div class="spin"></div><p>Marking your paper…</p></div>';
      try {
        const payloadResults = {};
        if (isTasks) {
          // labs are marked off screen: a lab that is not on the page cannot run its live preview
          const host = h('div', { style: { position: 'fixed', left: '-10000px', top: '0', width: '900px' } });
          document.body.appendChild(host);
          const code = items.filter(it => !['short', 'mcq'].includes(it.type));
          code.forEach(it => { if (!labs[it.id] && work[it.id] != null) { submitting = false; makeLab(it); submitting = true; } if (labs[it.id]) host.appendChild(labs[it.id].el); });
          await sleep(1600); // let each lab finish its own start-up runs first
          for (const it of items) {
            if (['short', 'mcq'].includes(it.type)) { payloadResults[it.id] = it.type === 'mcq' ? { choice: answers[it.id] } : { answer: answers[it.id] || '' }; continue; }
            if (labs[it.id]) { const r = await labs[it.id].evaluate(); payloadResults[it.id] = { score: Math.round((r.frac || 0) * it.marks * 100) / 100, answer: r.answer, detail: r.detail }; }
            else payloadResults[it.id] = { score: 0, answer: '', detail: 'not attempted' };
          }
          host.remove();
        }
        const r = await api('POST', '/api/assess/submit', { id: view.id, answers, results: payloadResults });
        removeEventListener('pagehide', onLeave); store.clear(); live = null; document.body.classList.remove('in-test'); await refreshState(); results_(root, view, mod, r);
      } catch (e) { toast('Submit failed: ' + e.message, 'warn'); submitting = false; submitBtn.disabled = false; show(); }
    }
    if (resumed) toast('Resumed your attempt ↩');
    show();
  }

  function results_(root, view, mod, r) {
    root.innerHTML = ''; const res = r.result; const kind = res.kind; const pass = res.passed;
    const wrap = h('div.page' + (mod ? '.c-' + mod.color : '')); root.appendChild(wrap);
    if (pass) { confetti(220); sfx('win'); } else sfx('bad');
    (r.badges || []).forEach(b => toast(h('div', h('b', b.emoji + ' Badge unlocked: ' + b.name), h('div.muted', b.desc)), 'badge-t', 5000));
    // KT breakdown
    const kt = {}; r.review.forEach(it => { if (it.kt) { const k = kt[it.kt] || (kt[it.kt] = { got: 0, max: 0, mid: it.mid }); k.got += it.got; k.max += it.max; } });
    const hero = h('div.hero', h('div.row', { style: { gap: '30px' } }, h('div', h('div', { style: { fontSize: '.9rem', opacity: .9 } }, TITLES[kind] + (mod ? ' · ' + mod.code : '')), h('div.score-big', { style: { background: 'none', color: '#fff', WebkitTextFillColor: '#fff' } }, res.pct + '%'), h('div', `${res.score} / ${res.max} marks · pass mark ${res.pass}%`)),
      h('div', h('h1', pass ? '🎉 PASSED!' : '💪 Not yet'), h('p', pass ? (r.moduleComplete ? 'Topic complete! The next one is unlocked.' : kind === 'theory' && mod && statOf(mod.id).needsPractical && !statOf(mod.id).practical.passed ? 'Theory done: now the practical assessment.' : 'Well done!') : 'Review the feedback below, revisit the lessons, and try again, a new set of questions awaits.'), r.xpGain ? h('span.pill', { style: { background: '#ffffff33', color: '#fff', border: 0 } }, '+' + r.xpGain + ' XP ⚡') : null, res.late ? h('p', '⚠ Submitted after the time limit.') : null)));
    const acts = h('div.row', { style: { margin: '18px 0' } });
    if (mod) {
      const st = statOf(mod.id); const idx = S.modules.findIndex(m => m.id === mod.id);
      if (pass && kind === 'theory' && st.needsPractical && !st.practical.passed) acts.appendChild(h('a.btn.pink.lg', { href: '#/assess/practical/' + mod.id }, '🛠️ Start the practical →'));
      if (st.complete && S.modules[idx + 1]) acts.appendChild(h('a.btn.green.lg', { href: '#/module/' + S.modules[idx + 1].id }, 'Next: ' + S.modules[idx + 1].title + ' →'));
      if (st.complete && !S.modules[idx + 1]) acts.appendChild(h('a.btn.pink.lg', { href: '#/final' }, '🎓 Go to the final exam'));
      if (!pass) acts.appendChild(h('a.btn.lg', { href: '#/assess/' + kind + '/' + mod.id }, '↻ Try again'));
      acts.appendChild(h('a.btn.ghost', { href: '#/module/' + mod.id }, 'Back to topic'));
    } else { acts.append(h('a.btn.ghost', { href: '#/final' }, 'Back to exams'), h('a.btn.ghost', { href: '#/' }, 'Home')); }
    if (isMock(kind)) acts.prepend(h('a.btn.lg', { href: '#/assess/' + kind + '/' + res.mid }, '↻ Try again'));
    wrap.append(hero, acts);
    if (Object.keys(kt).length) {
      wrap.appendChild(h('div.card', h('h3', '🎯 Topic breakdown'), h('div.stack', Object.entries(kt).map(([k, v]) => { const m2 = modOf(v.mid); const ko = m2 && m2.kts.find(x => x.id === k); const pc = v.max ? 100 * v.got / v.max : 0; return h('div', h('div.row', h('b', (m2 && !mod ? m2.code : '')), h('span.muted', ko ? ko.name : ''), h('span.grow'), h('span', `${v.got}/${v.max}`)), bar(pc)); }))));
    }
    wrap.appendChild(h('h2', { style: { marginTop: '24px' } }, '📖 Full review'));
    r.review.forEach((it, i) => {
      const cls = it.got >= it.max ? 'ok' : it.got > 0 ? 'part' : 'no';
      const box = h('div.rev.' + cls, h('div.row', h('b', (i + 1) + '.'), h('span.tag', it.max > 1 || it.t === 'short' ? it.got + '/' + it.max + ' marks' : it.got ? '✔ correct' : '✖ wrong')), h('div', { html: it.q }));
      if (it.opts) it.opts.forEach((o, k) => box.appendChild(h('div.opt' + (o.correct ? '.right' : o.chosen ? '.wrong' : ''), { style: { cursor: 'default', margin: '4px 0' } }, h('span.k', String.fromCharCode(65 + k)), h('span', { html: o.text }), o.chosen ? h('span.tag', 'your answer') : null)));
      if (it.tf) box.appendChild(h('p', 'Your answer: ', h('b', it.tf.yours === true ? 'True' : it.tf.yours === false ? 'False' : '(none)'), ' · Correct: ', h('b', it.tf.right ? 'True' : 'False')));
      if (it.t === 'short' || (it.t !== 'mcq' && it.t !== 'tf' && it.yours != null)) {
        box.appendChild(h('div.model', { style: { background: 'var(--card2)', borderStyle: 'solid' } }, h('b', 'Your answer: '), h('div', { style: { whiteSpace: 'pre-wrap', fontFamily: ['short'].includes(it.t) ? 'inherit' : 'var(--mono)', fontSize: '.88rem' } }, String(it.yours || '(blank)').slice(0, 1500))));
        if (it.ptText && it.hits) box.appendChild(h('ul.checks', it.ptText.map((t, k) => h('li' + (it.hits[k] ? '.ok' : '.no'), h('span.dot', it.hits[k] ? '✅' : '❌'), h('span', t)))));
        if (it.detail) box.appendChild(h('p.muted', 'Auto-check: ' + it.detail));
      }
      if (it.model) box.appendChild(h('div.model', h('b', '📖 Model answer: '), h('span', { style: { whiteSpace: 'pre-wrap' }, html: it.model })));
      if (it.solution) box.appendChild(h('div.model', h('b', '🧩 Worked solution:'), h('pre.code', { style: { whiteSpace: 'pre-wrap' } }, it.solution)));
      if (it.why) box.appendChild(h('div.callout.tip', { html: it.why }));
      wrap.appendChild(box);
    });
  }

  return { intro, play, begin, active };
})();
