'use strict';
/* App shell: boot, topbar, router */
const App = (() => {
  let bar_ = null, view = null;

  function theme(t) { document.documentElement.setAttribute('data-theme', t); try { localStorage.setItem('theme', t); } catch (e) { /* ignore */ } }
  try { theme(localStorage.getItem('theme') || 'dark'); } catch (e) { /* ignore */ }

  function topbar() {
    const lp = levelProgress(S.state.xp); const hash = location.hash || '#/';
    const link = (href, label) => h('a' + (hash === href || (href !== '#/' && hash.startsWith(href)) ? '.on' : ''), { href }, label);
    const nav = h('div.nav', link('#/', '🏠 Home'), link('#/plan', '🗓️ Plan'), link('#/badges', '🏅 Badges'), link('#/final', '🎓 Exams'), S.user.role === 'admin' ? link('#/admin', '🧑‍🏫 Admin') : null);
    return h('div.topbar', h('a.brand', { href: '#/' }, h('div.logo', '{}'), h('span', 'EISA Ready')), nav, h('div.grow'),
      h('span.pill#xp-pill', '⚡ Lv ' + lp.lv + ' · ' + S.state.xp + ' XP', h('div.xpbar', h('i', { style: { width: lp.pct + '%' } }))), h('span.pill#streak-pill', '🔥 ' + S.state.streak.count),
      h('button.iconbtn', { title: 'Toggle theme', onclick: () => theme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark') }, '🌓'),
      h('button.iconbtn', { title: 'Sound on/off', onclick: e => { sfxState.on = !sfxState.on; try { localStorage.setItem('sfx', sfxState.on ? 'on' : 'off'); } catch (er) { /* ignore */ } e.target.textContent = sfxState.on ? '🔊' : '🔇'; } }, sfxState.on ? '🔊' : '🔇'),
      h('button.btn.sm.ghost', { title: S.user.name, onclick: async () => { await api('POST', '/api/logout', {}); S.user = null; showLogin(); } }, 'Sign out'));
  }
  function updateTopbar() {
    if (!bar_ || !S.state) return; const lp = levelProgress(S.state.xp);
    const xp = $('#xp-pill'); if (xp) { xp.firstChild.textContent = '⚡ Lv ' + lp.lv + ' · ' + S.state.xp + ' XP'; const i = xp.querySelector('.xpbar > i'); if (i) i.style.width = lp.pct + '%'; }
    const sk = $('#streak-pill'); if (sk) sk.textContent = '🔥 ' + S.state.streak.count;
  }

  function showLogin() { const root = $('#app'); bar_ = null; view = null; Views.login(root); }

  async function boot() {
    try {
      const b = await api('GET', '/api/bootstrap');
      Object.assign(S, { user: b.user, modules: b.modules, plan: b.plan, badgeCatalog: b.badgeCatalog, config: b.config, mockPapers: b.mockPapers || [], state: b.state });
    } catch (e) { return showLogin(); }
    const root = $('#app'); root.innerHTML = '';
    bar_ = topbar(); view = h('div#view'); root.append(bar_, view);
    route();
  }

  async function route() {
    if (!S.user) return showLogin();
    const running = Assess.active();
    if (running) { // a test is on screen: stay on it (without redrawing, so no work is lost)
      if (location.hash !== running) { history.replaceState(null, '', running); toast('🔒 Finish and submit your test first', 'warn'); }
      return;
    }
    document.body.classList.remove('in-test');
    const hash = location.hash || '#/'; const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    view.innerHTML = '<div class="loading"><div class="spin"></div></div>';
    try { await refreshState(); } catch (e) { /* offline? keep going */ }
    const nb = topbar(); bar_.replaceWith(nb); bar_ = nb; view.innerHTML = '';
    window.scrollTo({ top: 0 });
    // an unfinished test (after a refresh, a new tab or signing in again) is reopened before anything else
    const open = S.state && S.state.openAttempt;
    if (open && S.user.role !== 'admin') {
      history.replaceState(null, '', '#/assess/' + open.kind + (open.mid ? '/' + open.mid : ''));
      return Assess.begin(view, open.kind, open.mid);
    }
    try {
      const [a, b, c] = parts;
      if (!a) return Views.home(view);
      if (a === 'module') return Views.module_(view, b);
      if (a === 'lesson') return Lesson.render(view, b);
      if (a === 'assess') return Assess.intro(view, b, c || null);
      if (a === 'practice') return Views.practice(view, b, c);
      if (a === 'plan') return Views.plan(view);
      if (a === 'badges') return Views.badges(view);
      if (a === 'final') return Views.final_(view);
      if (a === 'admin' && S.user.role === 'admin') return b === 'learner' ? Admin.learner(view, c) : Admin.overview(view);
      view.appendChild(h('div.page', h('h2', 'Page not found'), h('a.btn', { href: '#/' }, 'Home')));
    } catch (e) { console.error(e); view.innerHTML = ''; view.appendChild(h('div.page', h('div.card', h('h3', 'Something went wrong'), h('pre.code', String(e && e.stack || e)), h('a.btn', { href: '#/' }, 'Home')))); }
  }
  addEventListener('hashchange', route);
  return { boot, route, showLogin, updateTopbar };
})();
window.App = App;
App.boot();
