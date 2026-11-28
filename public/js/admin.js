'use strict';
/* Admin: monitor learners, review answers, override marks, manage logins */
const Admin = (() => {
  const KINDS = { theory: 'Theory', practical: 'Practical', 'final-written': 'FINAL Written', 'final-practical': 'FINAL Practical', 'mock-written': 'PRACTICE Written', 'mock-practical': 'PRACTICE Practical' };
  const heatColor = pc => pc == null ? 'var(--card2)' : pc >= 75 ? 'linear-gradient(135deg,#1fb98a,#2dd4a0)' : pc >= 50 ? 'linear-gradient(135deg,#7c4dff,#a855f7)' : 'linear-gradient(135deg,#e0457b,#f472b6)';
  const mins = s => Math.round(s / 60);

  async function overview(root) {
    const wrap = h('div.page'); root.appendChild(wrap); wrap.innerHTML = '<div class="loading"><div class="spin"></div></div>';
    const data = await api('GET', '/api/admin/overview'); wrap.innerHTML = '';
    wrap.append(h('div.hero', h('h1', '🧑‍🏫 Admin · Learner monitor'), h('p', 'See how far each learner is, how they score, where they struggle, and manage logins.')));
    if (!data.learners.length) wrap.append(h('div.card', { style: { marginTop: '18px' } }, h('h3', 'No learners yet'), h('p', 'Add a learner login below (or run ', h('code', 'node scripts/add-user.js friend "Their Name" Password123 learner'), ').')));
    wrap.append(h('div.grid.g2', { style: { marginTop: '18px' } }, data.learners.map(l => {
      const behind = l.plan.behind.map(id => (modOf(id) || {}).title).filter(Boolean);
      return h('div.card', { style: { cursor: 'pointer' }, onclick: () => { location.hash = '#/admin/learner/' + l.id; } },
        h('div.row', { style: { flexWrap: 'nowrap' } }, ring(100 * l.modulesComplete / l.modulesTotal, 84, 'var(--green)', l.modulesComplete + '/' + l.modulesTotal), h('div.grow', h('h3', { style: { margin: 0 } }, l.name, l.disabled ? h('span.tag.bad', { style: { marginLeft: '8px' } }, 'DISABLED') : null), h('div.muted', '@' + l.username + ' · last seen ' + ago(l.lastSeen)), h('div.row', { style: { marginTop: '6px' } }, h('span.tag.purple', 'Lvl ' + l.level + ' · ' + l.xp + ' XP'), h('span.tag.pink', '🔥 ' + l.streak), behind.length ? h('span.tag.warn', 'Behind: ' + behind.join(', ')) : h('span.tag.ok', 'On plan · Day ' + l.plan.day)))),
        h('div.grid.g4', { style: { marginTop: '14px', gridTemplateColumns: 'repeat(4,1fr)' } }, h('div.kpi', h('b', l.lessons + '/' + l.totalLessons), h('span', 'lessons')), h('div.kpi', h('b', l.avgTheory == null ? '-' : l.avgTheory + '%'), h('span', 'avg theory')), h('div.kpi', h('b', l.weekMinutes + 'm'), h('span', 'this week')), h('div.kpi', h('b', String(l.attempts)), h('span', 'tests taken'))),
        h('div.row', { style: { marginTop: '10px' } }, h('span.tag' + (l.finals.written && l.finals.written.passed ? '.ok' : ''), 'Final written: ' + (l.finals.written ? Math.round(l.finals.written.best) + '%' : '-')), h('span.tag' + (l.finals.practical && l.finals.practical.passed ? '.ok' : ''), 'Final practical: ' + (l.finals.practical ? Math.round(l.finals.practical.best) + '%' : '-'))));
    })));
    // users management
    const nu = { username: h('input', { type: 'text', placeholder: 'username' }), name: h('input', { type: 'text', placeholder: 'full name' }), password: h('input', { type: 'text', placeholder: 'password (min 6)' }), role: h('select', h('option', { value: 'learner' }, 'learner'), h('option', { value: 'admin' }, 'admin')) };
    const msg = h('div');
    wrap.append(h('h2', { style: { margin: '30px 0 10px' } }, '👥 Logins'), h('div.card', h('table.t', h('tr', ['User', 'Name', 'Role', 'Created', ''].map(x => h('th', x))), data.users.map(u => h('tr', h('td', '@' + u.username), h('td', u.name), h('td', h('span.tag.' + (u.role === 'admin' ? 'pink' : 'blue'), u.role)), h('td', fmtDate(u.created)), h('td', h('div.row', { style: { gap: '6px' } },
      h('button.btn.sm.ghost', { onclick: async () => { const pw = prompt('New password for ' + u.username + ' (min 6 chars):'); if (!pw) return; try { await api('POST', `/api/admin/users/${u.id}/password`, { password: pw, username: u.username }); toast('Password updated', 'good'); } catch (e) { toast(e.message, 'warn'); } } }, 'Reset password'),
      u.id !== S.user.id ? h('button.btn.sm.ghost', { onclick: async () => { await api('POST', `/api/admin/users/${u.id}/disable`, { disabled: !u.disabled }); App.route(); } }, u.disabled ? 'Enable' : 'Disable') : null))))),
      h('h3', { style: { marginTop: '20px' } }, 'Add a login'), h('div.grid.g4', nu.username, nu.name, nu.password, nu.role),
      h('div.row', { style: { marginTop: '10px' } }, h('button.btn', { onclick: async () => { try { await api('POST', '/api/admin/users', { username: nu.username.value, name: nu.name.value, password: nu.password.value, role: nu.role.value }); toast('Login created ✔', 'good'); App.route(); } catch (e) { msg.textContent = e.message; msg.className = 'feedback no'; } } }, '➕ Create login')), msg));
  }

  async function learner(root, id) {
    const wrap = h('div.page'); root.appendChild(wrap); wrap.innerHTML = '<div class="loading"><div class="spin"></div></div>';
    const d = await api('GET', '/api/admin/learner/' + id); wrap.innerHTML = '';
    const st = d.state, p = d.progress;
    const totalSecs = Object.values(p.active).reduce((a, b) => a + b, 0);
    wrap.append(h('a', { href: '#/admin' }, '← All learners'),
      h('div.hero', { style: { marginTop: '10px' } }, h('h1', d.user.name), h('p', '@' + d.user.username + ' · started ' + fmtDate(p.startedAt) + ' · last active ' + ago(p.lastSeen) + ' · Plan day ' + st.plan.day + (st.plan.behind.length ? ' · BEHIND on ' + st.plan.behind.map(x => modOf(x).code).join(', ') : ' · on track'))));
    wrap.append(h('div.grid.g4', { style: { marginTop: '16px' } }, h('div.kpi', h('b', st.xp), h('span', 'XP · level ' + st.level)), h('div.kpi', h('b', st.streak.count + 'd'), h('span', 'streak (best ' + st.streak.best + ')')), h('div.kpi', h('b', mins(totalSecs) + ' min'), h('span', 'total active time')), h('div.kpi', h('b', p.attempts.length), h('span', 'assessments taken')), h('div.kpi', h('b', p.stats.lessons), h('span', 'lessons completed')), h('div.kpi', h('b', p.stats.labs), h('span', 'labs passed')), h('div.kpi', h('b', p.stats.games), h('span', 'games played')), h('div.kpi', h('b', Object.keys(st.badges).length), h('span', 'badges'))));
    // activity
    const days = []; for (let i = 13; i >= 0; i--) { const dt = new Date(Date.now() - i * 864e5); const k = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0'); days.push({ k, s: p.active[k] || 0, label: dt.getDate() }); }
    const mx = Math.max(60, ...days.map(x => x.s));
    wrap.append(h('div.card', { style: { marginTop: '16px' } }, h('h3', '⏱ Active minutes (last 14 days)'), h('div.daybars', days.map(x => h('div', h('i', { style: { height: Math.max(2, 70 * x.s / mx) + 'px' }, title: mins(x.s) + ' min' }), x.label)))));
    // modules table
    wrap.append(h('h2', { style: { margin: '26px 0 10px' } }, '📚 Topic progress'), h('div.card', h('div.tbl-scroll', { style: { maxHeight: 'none' } }, h('table.t', h('tr', ['Topic', 'Lessons', 'Theory (best · last · tries)', 'Practical', 'Status', ''].map(x => h('th', x))), st.status.map(s => {
      const m = modOf(s.id); const fmtp = (r) => r.attempts ? Math.round(r.best) + '% · ' + Math.round(r.last || 0) + '% · ' + r.attempts : '-';
      return h('tr', h('td', m.icon + ' ' + m.code + ' ' + m.title), h('td', s.lessonsDone + '/' + s.lessonsTotal), h('td', h('span.tag.' + (s.theory.passed ? 'ok' : s.theory.attempts ? 'bad' : ''), fmtp(s.theory))), h('td', s.needsPractical ? h('span.tag.' + (s.practical.passed ? 'ok' : s.practical.attempts ? 'bad' : ''), fmtp(s.practical)) : h('span.faint', 'n/a')), h('td', s.complete ? h('span.tag.ok', s.waived ? 'WAIVED' : 'COMPLETE') : s.unlocked ? h('span.tag.blue', 'OPEN') : h('span.tag', 'LOCKED')),
        h('td', h('button.btn.sm.ghost', { onclick: async () => { if (await confirmBox(s.waived ? 'Remove waiver?' : 'Waive this topic?', s.waived ? 'The learner will have to complete it normally.' : 'Marks the module as complete without the learner passing it (e.g. credit for prior learning).', 'Yes')) { await api('POST', '/api/admin/waive', { uid: id, mid: s.id, waived: !s.waived }); App.route(); } } }, s.waived ? 'Un-waive' : 'Waive')));
    }))), h('p.faint', { style: { margin: '8px 0 0' } }, 'Finals: Written: ' + (st.finals.written ? Math.round(st.finals.written.best) + '% best (' + st.finals.written.attempts + ' tries)' : 'not attempted') + ' · Practical: ' + (st.finals.practical ? Math.round(st.finals.practical.best) + '% best (' + st.finals.practical.attempts + ' tries)' : 'not attempted'))));
    // heatmap
    wrap.append(h('h2', { style: { margin: '26px 0 10px' } }, '🔥 Topic mastery heatmap'), h('p.muted', 'Based on every spot check, practice question and assessment answer. Pink = struggling, purple = developing, green = strong, grey = no data yet.'));
    S.modules.forEach(m => {
      wrap.append(h('div.card.tight', { style: { marginBottom: '10px' } }, h('b', m.icon + ' ' + m.code + ' · ' + m.title), h('div.heat', { style: { marginTop: '8px' } }, m.kts.map(k => { const v = st.kt[m.id + ':' + k.id]; const pc = v && v.t ? Math.round(100 * v.r / v.t) : null; return h('div.hcell', { style: { background: heatColor(pc), color: pc == null ? 'var(--muted)' : '#fff' }, title: k.name }, h('small', (k.name.length > 40 ? k.name.slice(0, 38) + '…' : k.name)), h('small', pc == null ? 'no data' : pc + '% (' + v.r + '/' + v.t + ')')); }))));
    });
    // attempts
    wrap.append(h('h2', { style: { margin: '26px 0 10px' } }, '📝 Assessment attempts & answers'));
    const att = p.attempts.slice().reverse();
    if (!att.length) wrap.append(h('p.muted', 'No assessments taken yet.'));
    att.forEach(a => {
      const m = a.mid ? modOf(a.mid) : null; const body = h('div.hidden', { style: { marginTop: '10px' } });
      const head = h('div.row', { style: { cursor: 'pointer' }, onclick: () => body.classList.toggle('hidden') }, h('b', (m ? m.code + ' ' : '') + KINDS[a.kind] + (a.title && a.kind.startsWith('mock') ? ': ' + a.title : '')), h('span.tag.' + (a.passed ? 'ok' : 'bad'), a.pct + '% · ' + (a.passed ? 'PASS' : 'FAIL')), h('span.muted', a.score + '/' + a.max + ' marks'), h('span.muted', Math.round(a.durationSec / 60) + ' min of ' + a.minutes), a.late ? h('span.tag.warn', 'late') : null, h('span.grow'), h('span.faint', fmtDate(a.submittedAt)), h('span', '▾'));
      a.items.forEach(it => {
        const inp = h('input', { type: 'number', min: 0, max: it.max, step: .5, value: it.got, style: { width: '80px', padding: '4px 8px' } });
        body.appendChild(h('div.rev.' + (it.got >= it.max ? 'ok' : it.got > 0 ? 'part' : 'no'), h('div.row', h('b', 'Item ' + (a.items.indexOf(it) + 1)), h('span.tag', it.t), h('span.grow'), h('span.muted', 'marks:'), inp, h('span.muted', '/ ' + it.max), h('button.btn.sm.ghost', { onclick: async () => { try { await api('POST', '/api/admin/override', { uid: id, attemptId: a.id, itemId: it.id, marks: Number(inp.value) }); toast('Marks updated ✔', 'good'); App.route(); } catch (e) { toast(e.message, 'warn'); } } }, 'Save')), h('div', it.q), it.answer ? h('pre.code', { style: { whiteSpace: 'pre-wrap', maxHeight: '240px' } }, it.answer) : h('i.faint', 'no answer'), it.detail ? h('div.faint', it.detail) : null));
      });
      wrap.append(h('div.card.tight', { style: { marginBottom: '8px' } }, head, body));
    });
    wrap.append(h('div.card', { style: { marginTop: '30px', borderColor: 'var(--bad)' } }, h('h3', '⚠ Danger zone'), h('p.muted', 'Erase all progress, scores and attempts for this learner. The login stays.'), h('button.btn.danger', { onclick: async () => { if (await confirmBox('Reset all progress?', 'This permanently erases ' + d.user.name + '’s progress.', 'Erase everything')) { await api('POST', '/api/admin/reset-progress', { uid: id }); toast('Progress reset'); location.hash = '#/admin'; } } }, 'Reset progress')));
  }
  return { overview, learner };
})();
