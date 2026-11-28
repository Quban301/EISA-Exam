'use strict';
/* Learner views: login, dashboard, module page, practice quiz, plan, badges, final exam */
const Views = (() => {
  const greet = () => { const hr = new Date().getHours(); return hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening'; };
  const isAdmin = () => S.user && S.user.role === 'admin';

  /* ---------------- login ---------------- */
  function login(root) {
    root.innerHTML = '';
    const err = h('div.feedback.no.hidden'); const u = h('input', { type: 'text', placeholder: 'username', autocomplete: 'username', autofocus: true }), p = h('input', { type: 'password', placeholder: 'password', autocomplete: 'current-password' });
    async function go() {
      err.classList.add('hidden'); btn.disabled = true;
      try { await api('POST', '/api/login', { username: u.value, password: p.value }); await App.boot(); }
      catch (e) { err.textContent = e.message; err.classList.remove('hidden'); btn.disabled = false; }
    }
    const btn = h('button.btn.lg', { style: { width: '100%', justifyContent: 'center', marginTop: '16px' }, onclick: go }, 'Sign in →');
    [u, p].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }));
    root.appendChild(h('div.login-wrap', h('div.card.login.center', h('div.logo', '{}'), h('h1', { style: { fontSize: '1.7rem', marginBottom: '2px' } }, 'EISA Ready'), h('p.muted', 'Occupational Certificate: Software Developer · NQF 5'), h('div', { style: { textAlign: 'left' } }, h('label.f', 'Username'), u, h('label.f', 'Password'), p), err, btn, h('p.faint', { style: { marginTop: '14px', fontSize: '.82rem' } }, 'Accounts are created by your administrator.'))));
  }

  /* ---------------- helpers ---------------- */
  function nextAction() {
    for (let i = 0; i < S.modules.length; i++) {
      const m = S.modules[i], st = S.state.status[i];
      if (!st.unlocked) break;
      if (st.complete) continue;
      const l = m.lessons.find(x => !(S.state.lessons[x.id] || {}).done);
      if (l) return { href: '#/lesson/' + l.id, label: (S.state.lessons[l.id] && S.state.lessons[l.id].step ? 'Resume: ' : 'Start: ') + l.title, mod: m };
      if (!st.theory.passed) return { href: '#/assess/theory/' + m.id, label: 'Theory test: ' + m.title, mod: m };
      if (st.needsPractical && !st.practical.passed) return { href: '#/assess/practical/' + m.id, label: 'Practical: ' + m.title, mod: m };
    }
    return S.state.allDone ? { href: '#/final', label: 'Take the final exam', mod: null } : null;
  }
  function weakSpots(n = 5) {
    return Object.entries(S.state.kt).filter(([, v]) => v.t >= 3).map(([k, v]) => ({ k, mid: k.split(':')[0], kt: k.split(':')[1], pct: 100 * v.r / v.t, t: v.t })).sort((a, b) => a.pct - b.pct).slice(0, n).filter(x => x.pct < 75);
  }
  const moduleCard = (m, i) => {
    const st = S.state.status[i]; const locked = !st.unlocked && !isAdmin();
    const lessonPct = 100 * st.lessonsDone / st.lessonsTotal;
    const chips = [h('span.step-chip' + (st.lessonsDone >= st.lessonsTotal ? '.done' : st.lessonsDone ? '.cur' : ''), '📖 ' + st.lessonsDone + '/' + st.lessonsTotal), h('span.step-chip' + (st.theory.passed ? '.done' : ''), '📝 Theory' + (st.theory.best ? ' ' + Math.round(st.theory.best) + '%' : ''))];
    if (st.needsPractical) chips.push(h('span.step-chip' + (st.practical.passed ? '.done' : ''), '🛠️ Practical' + (st.practical.best ? ' ' + Math.round(st.practical.best) + '%' : '')));
    return h('div.mod.c-' + m.color + (locked ? '.locked' : ''), { onclick: () => { if (locked) { toast('🔒 Pass the previous topic to unlock this one'); sfx('bad'); } else location.hash = '#/module/' + m.id; } },
      h('div.row', h('div.ico', m.icon), h('div.grow'), st.complete ? h('span.tag.ok', '✔ COMPLETE') : locked ? h('span.tag', '🔒 LOCKED') : h('span.tag.blue', 'IN PROGRESS')),
      h('div.meta', m.code + ' · ' + m.lessons.length + ' lessons · about ' + Math.max(1, Math.round(m.minutes / 60)) + ' h'), h('h3', m.title), h('div.meta', { html: m.short }), bar(st.complete ? 100 : lessonPct * .6 + (st.theory.passed ? 25 : 0) + (st.needsPractical ? (st.practical.passed ? 15 : 0) : 15 * (st.theory.passed ? 1 : 0))), h('div.steps', chips));
  };

  /* ---------------- dashboard ---------------- */
  function home(root) {
    const wrap = h('div.page'); root.appendChild(wrap);
    const stt = S.state, lp = levelProgress(stt.xp), na = nextAction();
    const doneMods = stt.status.filter(s => s.complete).length, doneLessons = Object.values(stt.lessons).filter(l => l.done).length, totalLessons = S.modules.reduce((s, m) => s + m.lessons.length, 0);
    const th = stt.status.map(s => s.theory.best).filter(x => x > 0), avg = th.length ? Math.round(th.reduce((a, b) => a + b, 0) / th.length) : null;
    const plan = stt.plan, today = S.plan.find(d => d.day === plan.day);
    wrap.append(h('div.hero', h('div.row', { style: { justifyContent: 'space-between', gap: '24px' } }, h('div', { style: { maxWidth: '620px' } }, h('p', { style: { margin: 0, opacity: .9, fontWeight: 700 } }, greet() + ', ' + S.user.name.split(' ')[0] + ' 👋'), h('h1', { style: { margin: '4px 0 8px' } }, doneMods === S.modules.length ? 'You’ve cleared every topic!' : 'Let’s get you EISA-ready.'), h('p', { style: { margin: '0 0 14px' } }, doneMods + ' of ' + S.modules.length + ' topics complete · ' + doneLessons + '/' + totalLessons + ' lessons · Day ' + plan.day + ' of your 7-day plan'), na ? h('a.btn.ghost', { href: na.href, style: { fontSize: '1rem' } }, '▶ ' + na.label) : null),
      h('div', { style: { textAlign: 'center', position: 'relative', zIndex: 1 } }, ring(100 * doneMods / S.modules.length, 110, '#fff', doneMods + '/' + S.modules.length), h('div', { style: { fontWeight: 700, marginTop: '4px' } }, 'topics')))));
    wrap.append(h('div.grid.g4', { style: { marginTop: '18px' } },
      h('div.kpi', h('span', '⚡ LEVEL ' + lp.lv), h('b', stt.xp + ' XP'), bar(lp.pct), h('span', lp.toNext + ' XP to next level')),
      h('div.kpi', h('span', '🔥 STREAK'), h('b', stt.streak.count + ' day' + (stt.streak.count === 1 ? '' : 's')), h('span', 'best: ' + stt.streak.best)),
      h('div.kpi', h('span', '🎯 AVG THEORY SCORE'), h('b', avg == null ? '-' : avg + '%'), h('span', th.length + ' topic test(s) taken')),
      h('div.kpi', h('span', '🏅 BADGES'), h('b', Object.keys(stt.badges).length + ' / ' + S.badgeCatalog.length), h('a', { href: '#/badges' }, 'see all →'))));
    // plan + weak spots
    const behind = plan.behind.map(id => modOf(id)).filter(Boolean);
    wrap.append(h('div.grid.g2', { style: { marginTop: '18px' } },
      h('div.card', h('div.row', h('h3', { style: { margin: 0 } }, '🗓️ Today · Day ' + plan.day), behind.length ? h('span.tag.warn', 'Behind: ' + behind.length + ' topic(s)') : h('span.tag.ok', 'On track ✔')), today ? h('div', h('p', h('b', today.title), ': ', today.focus), h('ul', today.tasks.slice(0, 5).map(t => h('li', t)))) : h('p.muted', 'You are past the 7-day plan: keep revising and take the final papers!'), h('a.btn.sm.ghost', { href: '#/plan' }, 'Full 7-day plan →')),
      h('div.card', h('h3', '🎯 Weak spots'), (() => { const w = weakSpots(); if (!w.length) return h('p.muted', 'Answer some spot checks and quizzes and your weakest topics will appear here.'); return h('div.stack', w.map(x => { const m = modOf(x.mid); const ko = m && m.kts.find(k => k.id === x.kt); return h('div.row', h('span.tag.' + (x.pct < 50 ? 'bad' : 'warn'), Math.round(x.pct) + '%'), h('span.grow', (ko ? ko.name : '') + (m ? ' · ' + m.title : '')), h('a.btn.sm.ghost', { href: '#/practice/' + x.mid + '/' + x.kt }, 'Practise')); })); })())));
    wrap.append(h('h2', { style: { margin: '28px 0 12px' } }, '🗺️ Your learning map'), h('div.mgrid', S.modules.map(moduleCard)));
    const fin = stt.allDone;
    wrap.append(h('div.card', { style: { marginTop: '22px', borderColor: fin ? 'var(--pink)' : 'var(--line)' } }, h('div.row', h('div', { style: { fontSize: '2.4rem' } }, fin ? '🎓' : '🔒'), h('div.grow', h('h3', { style: { margin: 0 } }, 'Final EISA Exam: Written + Practical'), h('p.muted', { style: { margin: 0 } }, fin ? 'All topics complete. The two final papers test everything.' : 'Unlocks when every topic is complete.')), h('a.btn.pink', { href: '#/final' }, fin ? 'Open →' : 'Practice exams →'))));
  }

  /* ---------------- module page ---------------- */
  function module_(root, mid) {
    const m = modOf(mid), i = S.modules.indexOf(m); if (!m) { root.appendChild(h('div.page', 'Topic not found')); return; }
    const st = S.state.status[i];
    const wrap = h('div.page.c-' + m.color); root.appendChild(wrap);
    if (!st.unlocked && !isAdmin()) { wrap.append(h('div.lock-note', '🔒 Locked: complete “' + S.modules[i - 1].title + '” first.'), h('a.btn.ghost', { href: '#/', style: { marginTop: '12px' } }, '← Back')); return; }
    const allLessons = st.lessonsDone >= st.lessonsTotal || isAdmin();
    wrap.append(h('a', { href: '#/' }, '← All topics'));
    wrap.append(h('div.hero', { style: { marginTop: '10px', background: `linear-gradient(135deg,var(--c),var(--c2))` } }, h('div.row', h('div', { style: { fontSize: '3rem' } }, m.icon), h('div', h('div', { style: { opacity: .9, fontWeight: 700 } }, m.code + ' · ' + m.lessons.length + ' lessons'), h('h1', { style: { margin: '2px 0' } }, m.title))), h('p', { html: m.blurb }), st.complete ? h('span.pill', { style: { background: '#fff3', color: '#fff', border: 0 } }, '✔ Topic complete') : null));
    // pipeline
    const stepCard = (n, title, sub, state, action) => h('div.card.tight', { style: { opacity: state === 'locked' ? .55 : 1, borderColor: state === 'done' ? 'var(--green)' : 'var(--line)' } }, h('div.row', h('div', { style: { width: '38px', height: '38px', borderRadius: '12px', display: 'grid', placeItems: 'center', fontWeight: 800, background: state === 'done' ? 'var(--green)' : 'var(--card2)', color: state === 'done' ? '#052e22' : 'inherit' } }, state === 'done' ? '✔' : String(n)), h('div.grow', h('b', title), h('div.muted', { style: { fontSize: '.85rem' } }, sub)), action));
    const prac = st.needsPractical;
    wrap.append(h('h2', { style: { margin: '24px 0 10px' } }, '🧭 How to complete this topic'), h('div.grid.g3',
      stepCard(1, 'Lessons', st.lessonsDone + ' / ' + st.lessonsTotal + ' done', st.lessonsDone >= st.lessonsTotal ? 'done' : 'open', null),
      stepCard(2, 'Theory assessment', st.theory.passed ? 'Passed · best ' + Math.round(st.theory.best) + '%' : 'Need ' + S.config.theoryPass + '% · attempts: ' + st.theory.attempts, st.theory.passed ? 'done' : allLessons ? 'open' : 'locked', h('a.btn.sm' + (st.theory.passed ? '.ghost' : ''), { href: allLessons ? '#/assess/theory/' + m.id : null, onclick: e => { if (!allLessons) { e.preventDefault(); toast('📖 Finish every lesson first'); } } }, st.theory.passed ? 'Retake' : 'Start')),
      prac ? stepCard(3, m.practicalTitle || 'Practical assessment', st.practical.passed ? 'Passed · best ' + Math.round(st.practical.best) + '%' : 'Need ' + S.config.practicalPass + '% · attempts: ' + st.practical.attempts, st.practical.passed ? 'done' : st.theory.passed || isAdmin() ? 'open' : 'locked', h('a.btn.sm' + (st.practical.passed ? '.ghost' : '.pink'), { href: st.theory.passed || isAdmin() ? '#/assess/practical/' + m.id : null, onclick: e => { if (!(st.theory.passed || isAdmin())) { e.preventDefault(); toast('📝 Pass the theory assessment first'); } } }, st.practical.passed ? 'Retake' : 'Start')) : stepCard(3, 'Practical', 'Covered through live labs inside the lessons', 'done', null)));
    // lessons
    wrap.append(h('h2', { style: { margin: '26px 0 10px' } }, '📖 Lessons'));
    const list = h('div.stack');
    m.lessons.forEach((l, k) => {
      const ls = S.state.lessons[l.id] || {}; const open = isAdmin() || true;
      list.appendChild(h('a.lesson' + (ls.done ? '.done' : ''), { href: '#/lesson/' + l.id, style: { textDecoration: 'none', color: 'inherit' } }, h('div.num', ls.done ? '✔' : String(k + 1)), h('div.grow', h('b', l.title), h('div.muted', { style: { fontSize: '.85rem' } }, '~' + (l.minutes || 15) + ' min · ' + l.steps.length + ' steps')), ls.done ? h('span.tag.ok', 'DONE') : ls.step ? h('span.tag.blue', 'step ' + (ls.step + 1) + '/' + l.steps.length) : h('span.tag', 'NEW')));
    });
    wrap.appendChild(list);
    // knowledge topics + mastery
    wrap.append(h('h2', { style: { margin: '26px 0 10px' } }, '🧩 What you need to know & your mastery'), h('div.card', h('div.stack', m.kts.map(k => {
      const v = S.state.kt[m.id + ':' + k.id]; const pc = v && v.t ? 100 * v.r / v.t : null;
      return h('div.row', { style: { flexWrap: 'nowrap' } }, h('span.grow', k.name + ' '), h('div', { style: { width: '120px' } }, bar(pc == null ? 0 : pc)), h('span.muted', { style: { width: '44px', textAlign: 'right' } }, pc == null ? '-' : Math.round(pc) + '%'), h('a.btn.sm.ghost', { href: '#/practice/' + m.id + '/' + k.id }, 'Quiz'));
    }))), h('div.row', { style: { marginTop: '14px' } }, h('a.btn.ghost', { href: '#/practice/' + m.id }, '🎲 Random practice quiz (' + m.bankSize + ' questions in bank)')));
  }

  /* ---------------- practice quiz ---------------- */
  async function practice(root, mid, kt) {
    const m = modOf(mid); const wrap = h('div.page.c-' + (m ? m.color : 'purple')); root.appendChild(wrap);
    wrap.innerHTML = '<div class="loading"><div class="spin"></div></div>';
    let qs; try { qs = (await api('GET', `/api/practice?mid=${mid}&n=10${kt ? '&kt=' + kt : ''}`)).questions; } catch (e) { wrap.innerHTML = ''; wrap.append(h('p', e.message)); return; }
    if (!qs.length) { wrap.innerHTML = ''; wrap.append(h('div.card', h('p', 'No questions available for that topic yet.'), h('a.btn', { href: '#/module/' + mid }, 'Back'))); return; }
    let i = 0, right = 0;
    function ask() {
      wrap.innerHTML = '';
      if (i >= qs.length) {
        const pct = Math.round(100 * right / qs.length); if (pct >= 70) confetti(80);
        wrap.append(h('div.card.center', h('div', { style: { fontSize: '3rem' } }, pct >= 70 ? '🏆' : '💪'), h('h2', 'Quiz complete: ' + right + ' / ' + qs.length), bar(pct, 'lg'), h('div.row', { style: { justifyContent: 'center', marginTop: '14px' } }, h('a.btn', { href: '#/practice/' + mid + (kt ? '/' + kt : ''), onclick: () => setTimeout(() => App.route(), 0) }, '↻ Another round'), h('a.btn.ghost', { href: '#/module/' + mid }, 'Back to topic')))); refreshState(); return;
      }
      const q = qs[i]; const fb = h('div'); let done = false;
      const opts = q.t === 'tf' ? ['True', 'False'] : q.o; const order = shuffle(opts.map((_, k) => k));
      wrap.append(h('div.ptop', h('a.iconbtn', { href: '#/module/' + mid, style: { display: 'grid', placeItems: 'center', textDecoration: 'none' } }, '✕'), bar(100 * i / qs.length, 'lg'), h('span.pill', (i + 1) + '/' + qs.length)));
      const card = h('div.card.stepcard', h('div.row', h('span.tag.pink', '🎲 PRACTICE'), null), h('h3', { html: q.q }));
      order.forEach((k, pos) => {
        const b = h('button.opt', { onclick: async () => {
          if (done) return; done = true;
          const ans = q.t === 'tf' ? k === 0 : k; const r = await api('POST', '/api/practice/answer', { mid, qid: q.id, answer: ans });
          const correctIdx = q.t === 'tf' ? (r.answer ? 0 : 1) : r.answer;
          if (r.correct) { right++; b.classList.add('right'); sfx('good'); } else { b.classList.add('wrong'); sfx('bad'); card.querySelectorAll('.opt')[order.indexOf(correctIdx)].classList.add('missed'); }
          fb.append(h('div.feedback.' + (r.correct ? 'ok' : 'no'), r.correct ? '✅ Correct!' : '❌ Not quite.', r.why ? h('small', { html: r.why }) : null), h('div.row', { style: { marginTop: '10px' } }, h('button.btn.green', { onclick: () => { i++; ask(); } }, i === qs.length - 1 ? 'See results' : 'Next →')));
        } }, h('span.k', String.fromCharCode(65 + pos)), h('span', { html: opts[k] }));
        card.appendChild(b);
      });
      card.appendChild(fb); wrap.appendChild(card);
    }
    ask();
  }

  /* ---------------- plan ---------------- */
  function plan(root) {
    const wrap = h('div.page'); root.appendChild(wrap); const p = S.state.plan;
    wrap.append(h('div.hero', h('h1', '🗓️ Your 7-Day EISA Battle Plan'), h('p', 'The exam is on 7 December. Every topic is a gate: lessons → theory test → practical test. Nothing is skipped, so these are long days: plan for about ' + '10 to 12 focused hours a day.'), h('span.pill', { style: { background: '#fff3', color: '#fff', border: 0 } }, 'You are on Day ' + p.day + (p.behind.length ? ' · ⚠ behind on ' + p.behind.length + ' topic(s)' : ' · on track ✔'))));
    S.plan.forEach(d => {
      const mods = (d.modules || []).map(modOf).filter(Boolean); const cls = d.day === p.day ? '.today' : d.day < p.day ? '.past' : '';
      wrap.append(h('div.day' + cls, h('div.dn', h('small', 'DAY'), String(d.day)), h('div', h('div.row', h('b', { style: { fontSize: '1.08rem' } }, d.title), (d.due || []).map(id => { const st = statOf(id); return h('span.tag.' + (st && st.complete ? 'ok' : d.day < p.day ? 'bad' : ''), (modOf(id).code) + (st && st.complete ? ' ✔' : ' due')); })), h('p.muted', { style: { margin: '2px 0' } }, d.focus), h('ul', d.tasks.map(t => h('li', t))), mods.length ? h('div.row', mods.map(m => h('a.btn.sm.ghost', { href: '#/module/' + m.id }, m.icon + ' ' + m.title))) : null)));
    });
    wrap.append(h('div.card', h('h3', '🧠 Study rules that work'), h('ul', ['Do the labs with your hands: typing code beats reading code every time.', 'Take a 5-minute break every 25-30 minutes; play a game to reset.', 'Use the Weak spots panel nightly: 15 minutes on your lowest topics.', 'Written answers earn marks for key terms: practise writing definitions in full sentences.', 'Sleep before the exam. A rested brain recalls more than a crammed one.'].map(x => h('li', x)))));
  }

  /* ---------------- badges ---------------- */
  function badges(root) {
    const wrap = h('div.page'); root.appendChild(wrap);
    wrap.append(h('h1', '🏅 Badges & achievements'), h('p.muted', Object.keys(S.state.badges).length + ' of ' + S.badgeCatalog.length + ' unlocked'), h('div.grid.g4', S.badgeCatalog.map(b => h('div.badge' + (S.state.badges[b.id] ? '' : '.off'), h('span.em', b.emoji), h('b', b.name), h('small', b.desc), S.state.badges[b.id] ? h('div.tag.ok', { style: { marginTop: '6px' } }, fmtDate(S.state.badges[b.id])) : null))));
  }

  /* ---------------- final exam ---------------- */
  function final_(root) {
    const wrap = h('div.page'); root.appendChild(wrap); const f = S.state.finals; const w = f.written || {}, pr = f.practical || {}; const open = S.state.allDone || isAdmin();
    const mocks = S.state.mocks || {};
    const best = key => mocks[key] ? 'best ' + Math.round(mocks[key].best) + '% · ' + mocks[key].attempts + ' attempt(s)' : 'not attempted';
    const sit = (kind, id, label) => h('div.row', { style: { justifyContent: 'space-between', marginTop: '10px' } }, h('div', h('b', label), h('div.faint', best(kind + ':' + id))), h('a.btn.sm', { href: '#/assess/' + kind + '/' + id }, 'Start'));
    const practice = () => [h('h2', { style: { margin: '26px 0 6px' } }, '📚 Practice final exams'), h('p.muted', 'Full-length rehearsals of both papers. Open at any time, as often as you like. They do not unlock anything, and worked solutions appear after you submit.'),
      h('div.grid.g3', S.mockPapers.map(x => h('div.card', h('h3', { style: { margin: 0 } }, x.title), h('p.muted', x.scenario),
        sit('mock-written', x.id, 'Written · ' + S.config.finalWritten.minutes + ' min'), sit('mock-practical', x.id, 'Practical · ' + S.config.finalPractical.minutes + ' min'))))];
    wrap.append(h('div.hero', h('h1', '🎓 The Final EISA Exam'), h('p', 'Two papers that test every topic and all five EISA focus areas, and deliberately tough. Pass both and you are ready.')));
    if (!open) { const left = S.state.status.filter(s => !s.complete).length; wrap.append(h('div.lock-note', { style: { margin: '18px 0' } }, '🔒 Locked: ' + left + ' topic(s) still to complete. Each topic requires all lessons, the theory test' + ' and (where applicable) the practical test.'), h('a.btn', { href: '#/' }, 'Back to my map'), ...practice()); return; }
    const card = (kind, title, desc, rec, pass, mins, marks) => h('div.card', h('div.row', h('div', { style: { fontSize: '2.2rem' } }, kind === 'final-written' ? '📝' : '🛠️'), h('div.grow', h('h2', { style: { margin: 0 } }, title), h('p.muted', { style: { margin: 0 } }, desc)), rec.passed ? h('span.tag.ok', '✔ PASSED') : h('span.tag', 'NOT YET')), h('div.grid.g4', { style: { margin: '14px 0' } }, h('div.kpi', h('b', pass + '%'), h('span', 'pass mark')), h('div.kpi', h('b', mins + ' min'), h('span', 'time')), h('div.kpi', h('b', marks), h('span', 'approx. marks')), h('div.kpi', h('b', Math.round(rec.best || 0) + '%'), h('span', 'best (' + (rec.attempts || 0) + ' attempts)'))), h('a.btn.lg' + (kind === 'final-written' ? '' : '.pink'), { href: '#/assess/' + kind }, rec.attempts ? '↻ Take again' : '🚀 Start paper'));
    wrap.append(h('div.grid.g2', { style: { marginTop: '18px' } }, card('final-written', 'Paper 1 · Written', 'Knowledge questions from ALL topics + written answers.', w, S.config.finalWrittenPass, S.config.finalWritten.minutes, '≈ 100'), card('final-practical', 'Paper 2 · Practical', 'Requirements, modelling, SQL, JavaScript, web UI, debugging, Git, unit tests & ethics.', pr, S.config.finalPracticalPass, S.config.finalPractical.minutes, '100')));
    wrap.append(...practice());
    if (w.passed && pr.passed) { confetti(150); wrap.append(h('div.hero', { style: { marginTop: '18px', textAlign: 'center' } }, h('h1', '👑 EISA LEGEND'), h('p', 'You passed both papers. Go and show the real assessors what you can do. Believe it!'))); }
  }

  return { login, home, module_, practice, plan, badges, final_ };
})();
