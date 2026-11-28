'use strict';
/* Lesson player: a lesson is a sequence of steps (read / check / game / lab / widget / diagram / write / fill). */
const Lesson = (() => {
  const gradeShortClient = (q, text) => {
    const t = String(text || '').toLowerCase().replace(/\s+/g, ' ');
    const hits = (q.pts || []).map(alts => t.length > 2 && alts.some(p => { try { return new RegExp(p, 'i').test(t); } catch (e) { return false; } }));
    return hits;
  };

  /* A multiple-choice / true-false / fill spot check. Calls onDone(firstTryCorrect) once solved. */
  function renderCheck(step, meta, onDone) {
    const box = h('div');
    const isTF = step.t === 'tf'; const opts = isTF ? ['True', 'False'] : step.o;
    const correct = isTF ? (step.a ? 0 : 1) : step.a;
    let tries = 0, solved = false;
    box.appendChild(h('div.row', { style: { marginBottom: '6px' } }, h('span.tag.pink', '✅ SPOT CHECK')));
    box.appendChild(h('h3', { html: step.q }));
    if (step.code) box.appendChild(h('pre.code', { html: highlight(step.code, step.lang || 'js') }));
    const fb = h('div'); const list = h('div');
    const btns = opts.map((o, i) => {
      const b = h('button.opt', { onclick: () => {
        if (solved) return; tries++;
        if (i === correct) {
          solved = true; b.classList.add('right'); sfx('good'); fb.innerHTML = '';
          fb.appendChild(h('div.feedback.ok', '✅ ' + (tries === 1 ? 'Correct!' : 'You got it!'), step.why ? h('small', { html: step.why }) : null));
          btns.forEach(x => x.disabled = true); track('check', { mid: meta.mid, kt: meta.kt, ok: tries === 1, key: meta.key });
          if (tries === 1) confetti(25); onDone(tries === 1);
        } else {
          b.classList.add('wrong'); b.disabled = true; sfx('bad'); fb.innerHTML = '';
          fb.appendChild(h('div.feedback.no', '❌ Not quite: have another go.', tries >= 2 && step.why ? h('small', 'Hint: think about the key idea in this question.') : null));
          if (tries === 1) track('check', { mid: meta.mid, kt: meta.kt, ok: false, key: meta.key });
        }
      } }, h('span.k', String.fromCharCode(65 + i)), h('span', { html: o }));
      list.appendChild(b); return b;
    });
    box.append(list, fb); return box;
  }

  function renderFill(step, meta, onDone) {
    const inp = h('input', { type: 'text', placeholder: 'type your answer…', autocomplete: 'off' }); const fb = h('div'); let tries = 0, solved = false;
    const check = () => {
      if (solved) return; tries++;
      const v = inp.value.trim(); const ok = step.accept.some(p => new RegExp('^(?:' + p + ')$', 'i').test(v));
      fb.innerHTML = '';
      if (ok) { solved = true; sfx('good'); fb.appendChild(h('div.feedback.ok', '✅ Correct!', step.why ? h('small', { html: step.why }) : null)); track('check', { mid: meta.mid, kt: meta.kt, ok: tries === 1, key: meta.key }); inp.disabled = true; onDone(tries === 1); }
      else { sfx('bad'); fb.appendChild(h('div.feedback.no', tries >= 3 ? 'The answer is: ' + step.show : '❌ Not quite: try again.')); if (tries === 1) track('check', { mid: meta.mid, kt: meta.kt, ok: false, key: meta.key }); if (tries >= 3) { solved = true; onDone(false); } }
    };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
    return h('div', h('div.row', h('span.tag.pink', '✍️ TYPE IT')), h('h3', { html: step.q }), step.code ? h('pre.code', { html: highlight(step.code, step.lang || 'js') }) : null, h('div.row', inp, h('button.btn', { onclick: check }, 'Check')), fb);
  }

  function renderWrite(step, onDone) {
    const ta = h('textarea', { placeholder: 'Write your answer in your own words…', rows: 5 }); const fb = h('div');
    const btn = h('button.btn', { onclick: () => {
      if (ta.value.trim().split(/\s+/).filter(Boolean).length < 5) { fb.innerHTML = ''; fb.appendChild(h('div.feedback.no', 'Write your own answer first: at least a full sentence.')); sfx('bad'); return; }
      ta.readOnly = true; btn.disabled = true;
      const hits = gradeShortClient(step, ta.value); const got = hits.filter(Boolean).length; fb.innerHTML = '';
      fb.appendChild(h('div.feedback.' + (got >= Math.ceil(hits.length / 2) ? 'ok' : 'no'), `You covered ${got} of ${hits.length} marking points.`,
        h('ul.checks', (step.pt || hits.map((_, i) => 'Point ' + (i + 1))).map((t, i) => h('li' + (hits[i] ? '.ok' : '.no'), h('span.dot', hits[i] ? '✅' : '❌'), h('span', t))))));
      if (step.model) fb.appendChild(h('div.model', h('b', '📖 Model answer: '), step.model));
      sfx(got >= Math.ceil(hits.length / 2) ? 'good' : 'bad'); onDone(true);
    } }, 'Check against marking points');
    return h('div', h('div.row', h('span.tag.pink', '📝 EXAM-STYLE WRITING'), h('span.tag', (step.m || (step.pts || []).length) + ' marks')), h('h3', { html: step.q }), ta, h('div.row', { style: { marginTop: '8px' } }, btn), fb);
  }

  function renderStep(step, ctx, onDone) {
    const t = step.t;
    if (t === 'read') { onDone(); return h('div.prose', { html: step.html }); }
    if (t === 'check' || t === 'tf') return renderCheck(step, ctx, onDone);
    if (t === 'fill') return renderFill(step, ctx, onDone);
    if (t === 'write') return renderWrite(step, onDone);
    if (t === 'diagram') { onDone(); return h('div', step.title ? h('h3', step.title) : null, Diagram.el(step.spec), step.caption ? h('p.muted', { html: step.caption }) : null); }
    if (t === 'widget') { onDone(); return Widgets.mount(step.name, step.opts); }
    if (t === 'game') {
      const key = ctx.key;
      return Games.mount(step, r => { track('game', { key, pct: r.pct }); onDone(); });
    }
    if (t === 'lab') {
      const key = ctx.key; let passed = false;
      const lab = Labs.mount(step, { mode: 'lesson', update: res => { if (res.pass && !passed) { passed = true; sfx('win'); confetti(70); toast('🎉 Lab passed!', 'good'); track('lab', { key, ok: true }); onDone(); } } });
      return lab.el;
    }
    onDone(); return h('div.callout.warn', 'Unknown step type: ' + t);
  }

  function render(root, lessonId) {
    Labs.state.blind = false;
    const mod = S.modules.find(m => m.lessons.some(l => l.id === lessonId));
    if (!mod) { root.appendChild(h('div.page', h('p', 'Lesson not found.'), h('a.btn', { href: '#/' }, 'Home'))); return; }
    const li = mod.lessons.findIndex(l => l.id === lessonId), lesson = mod.lessons[li];
    const st = statOf(mod.id), isAdmin = S.user.role === 'admin';
    const prevDone = li === 0 || (S.state.lessons[mod.lessons[li - 1].id] || {}).done;
    if (!st.unlocked && !isAdmin) { root.appendChild(h('div.page', h('div.lock-note', '🔒 This topic is locked. Finish the previous topic first.'), h('a.btn.ghost', { href: '#/', style: { marginTop: '12px' } }, '← Back'))); return; }
    const saved = S.state.lessons[lessonId] || { step: 0, done: false };
    const total = lesson.steps.length; let idx = saved.done ? 0 : Math.min(saved.step || 0, total - 1);
    const reached = new Set(); const doneSteps = new Set(); if (saved.done) lesson.steps.forEach((_, i) => doneSteps.add(i));
    const wrap = h('div.page.' + 'c-' + mod.color), player = h('div.player'); wrap.appendChild(player); root.appendChild(wrap);
    const body = h('div'), prog = h('div.bar.lg', h('i')), dots = h('div.row', { style: { gap: '5px', margin: '0 0 14px' } });
    const nextBtn = h('button.btn.green.lg', 'Continue →'), backBtn = h('button.btn.ghost', '← Back');
    player.append(h('div.ptop', h('a.iconbtn', { href: '#/module/' + mod.id, title: 'Back to topic', style: { display: 'grid', placeItems: 'center', textDecoration: 'none' } }, '✕'), prog, h('span.pill', mod.code + ' · ' + (li + 1) + '/' + mod.lessons.length)), h('div.row', { style: { marginBottom: '8px' } }, h('h2', { style: { margin: 0 } }, lesson.title)), dots, body, h('div.row', { style: { justifyContent: 'space-between', marginTop: '18px' } }, backBtn, nextBtn));
    // a question that has not been answered yet holds the learner on this step (admins can browse freely)
    const stuck = () => !isAdmin && ['check', 'tf', 'fill', 'write'].includes(lesson.steps[idx].t) && !doneSteps.has(idx);
    function paint() {
      prog.firstChild.style.width = (100 * (doneSteps.size) / total) + '%';
      dots.innerHTML = ''; lesson.steps.forEach((s, i) => dots.appendChild(h('button', { style: { width: '12px', height: '12px', borderRadius: '50%', border: 0, cursor: (doneSteps.has(i) || i <= Math.max(...doneSteps, -1) + 1 || isAdmin) ? 'pointer' : 'not-allowed', background: i === idx ? 'var(--pink)' : doneSteps.has(i) ? 'var(--green)' : 'var(--card2)' }, title: 'Step ' + (i + 1), onclick: () => { if (doneSteps.has(i) || isAdmin || i <= Math.max(...doneSteps, -1) + 1) { if (stuck() && i !== idx) { toast('✍️ Answer this question first'); return; } idx = i; track('step', { lessonId, step: idx }); show(); } } })));
    }
    function show() {
      body.innerHTML = ''; paint();
      const step = lesson.steps[idx];
      const ctx = { mid: mod.id, kt: step.kt || (lesson.kts && lesson.kts[0]), key: lessonId + ':' + idx };
      nextBtn.disabled = !doneSteps.has(idx); backBtn.disabled = idx === 0 || stuck(); backBtn.title = stuck() ? 'Answer this question before going back' : '';
      nextBtn.textContent = idx === total - 1 ? 'Finish lesson 🏁' : 'Continue →';
      const card = h('div.card.stepcard', renderStep(step, ctx, () => { doneSteps.add(idx); nextBtn.disabled = false; backBtn.disabled = idx === 0; backBtn.title = ''; paint(); }));
      body.appendChild(card); card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    backBtn.onclick = () => { if (idx > 0 && !stuck()) { idx--; show(); } };
    nextBtn.onclick = () => {
      if (idx < total - 1) { idx++; track('step', { lessonId, step: idx }); show(); } else finish();
    };
    async function finish() {
      const r = await track('lesson_done', { lessonId }); await refreshState();
      confetti(160); sfx('win'); body.innerHTML = '';
      const next = mod.lessons[li + 1]; const stNow = statOf(mod.id);
      const allDone = stNow.lessonsDone >= stNow.lessonsTotal;
      body.append(h('div.card.center.stepcard', h('div', { style: { fontSize: '3.4rem' } }, '🏆'), h('h2', 'Lesson complete!'), h('p.muted', lesson.title), r.xpGain ? h('p', h('span.pill', '+' + r.xpGain + ' XP ⚡')) : null,
        h('div.row', { style: { justifyContent: 'center', marginTop: '14px' } },
          next ? h('a.btn.green.lg', { href: '#/lesson/' + next.id }, 'Next lesson →') : null,
          !next && allDone ? h('a.btn.pink.lg', { href: '#/module/' + mod.id }, '🎯 Take the topic test') : null,
          h('a.btn.ghost', { href: '#/module/' + mod.id }, 'Back to topic'))));
      nextBtn.parentElement.classList.add('hidden');
    }
    if (idx > 0 && !saved.done) toast('Resuming where you left off ↩', '', 1800);
    for (let i = 0; i < idx; i++) doneSteps.add(i);
    track('step', { lessonId, step: idx });
    show();
  }
  return { render };
})();
