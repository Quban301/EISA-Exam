'use strict';
/* Game engines. Each takes a spec and calls onFinish({pct}) when the round ends. */
const Games = (() => {
  const ICON = { match: '🧩', memory: '🃏', sort: '🗂️', order: '🔢', blitz: '⚡', bughunt: '🐞', scramble: '🔤', fillgap: '✍️' };
  const NAME = { match: 'Match-Up', memory: 'Memory Flip', sort: 'Sort It', order: 'Put in Order', blitz: 'True/False Blitz', bughunt: 'Bug Hunt', scramble: 'Word Scramble', fillgap: 'Fill the Gaps' };

  function frame(spec, body, onFinish, extra) {
    const res = h('div');
    const root = h('div.game', h('h3', ICON[spec.kind] + ' ' + (spec.title || NAME[spec.kind]), h('span.tag.pink', 'GAME')), spec.intro ? h('p.muted', spec.intro) : null, body, res);
    let best = -1;
    const ctl = {
      el: root,
      finish(pct, msg) {
        pct = clamp(Math.round(pct), 0, 100);
        const first = best < 0; best = Math.max(best, pct);
        res.innerHTML = '';
        const good = pct >= 70;
        res.appendChild(h('div.feedback.' + (good ? 'ok' : 'no'), (good ? '🎉 ' : '💪 ') + 'Score: ' + pct + '%' + (msg ? ' (' + msg + ')' : ''),
          h('div.row', { style: { marginTop: '8px' } }, h('button.btn.sm.ghost', { onclick: () => { res.innerHTML = ''; extra && extra.restart(); } }, '↻ Play again'))));
        sfx(good ? 'win' : 'bad'); if (good) confetti(good && pct === 100 ? 120 : 50);
        if (onFinish) onFinish({ pct, first, best });
      },
    };
    return ctl;
  }

  // Firefox only starts a drag when some data is set.
  const carry = e => { if (e.dataTransfer) { e.dataTransfer.setData('text/plain', 'x'); e.dataTransfer.effectAllowed = 'move'; } };
  const allow = e => e.preventDefault();

  /* ---------- Match-Up ---------- */
  function match(spec, onFinish) {
    const pairs = spec.pairs.slice(0, 8);
    const area = h('div'); let ctl;
    function start() {
      area.innerHTML = '';
      let mistakes = 0, done = 0, sel = null, t0 = Date.now();
      const L = shuffle(pairs.map((p, i) => ({ i, t: p[0] }))), R = shuffle(pairs.map((p, i) => ({ i, t: p[1] })));
      const stat = h('div.gstats', h('span.pill', '✅ ', h('b', '0'), ' / ' + pairs.length), h('span.pill', '❌ ', h('b', '0')), h('span.pill.timer', '⏱ 0:00'));
      const tick = setInterval(() => { if (!stat.isConnected) return clearInterval(tick); stat.lastChild.textContent = '⏱ ' + fmtTime((Date.now() - t0) / 1000); }, 500);
      const mk = (o, side) => { const t = h('div.gtile', { draggable: true, onclick: () => click(t, o, side), ondragstart: e => { if (t.classList.contains('done')) return e.preventDefault(); carry(e); if (selTile) selTile.classList.remove('sel'); sel = { o, side }; selTile = t; t.classList.add('sel'); }, ondragover: allow, ondrop: e => { e.preventDefault(); if (sel && sel.side !== side) click(t, o, side); } }, o.t); return t; };
      let selTile = null;
      function click(tile, o, side) {
        if (tile.classList.contains('done')) return;
        sfx('pop');
        if (!sel || sel.side === side) { if (selTile) selTile.classList.remove('sel'); sel = { o, side }; selTile = tile; tile.classList.add('sel'); return; }
        if (sel.o.i === o.i) {
          tile.classList.add('done'); selTile.classList.add('done'); selTile.classList.remove('sel'); tile.draggable = false; selTile.draggable = false; sfx('good');
          done++; stat.children[0].lastChild.previousSibling.textContent = done;
          sel = null; selTile = null;
          if (done === pairs.length) { clearInterval(tick); ctl.finish(100 * pairs.length / (pairs.length + mistakes), mistakes + ' mistake(s)'); }
        } else {
          mistakes++; stat.children[1].children[0].textContent = mistakes; sfx('bad');
          tile.classList.add('bad'); const st = selTile; st.classList.add('bad'); st.classList.remove('sel');
          setTimeout(() => { tile.classList.remove('bad'); st.classList.remove('bad'); }, 400); sel = null; selTile = null;
        }
      }
      area.append(stat, h('div.mgrid2', h('div.stack', L.map(o => mk(o, 'L'))), h('div.stack', R.map(o => mk(o, 'R')))));
    }
    ctl = frame(spec, area, onFinish, { restart: start }); start(); return ctl.el;
  }

  /* ---------- Memory flip ---------- */
  function memory(spec, onFinish) {
    const pairs = spec.pairs.slice(0, 8); const area = h('div'); let ctl;
    function start() {
      area.innerHTML = '';
      const cards = shuffle(pairs.flatMap((p, i) => [{ i, t: p[0] }, { i, t: p[1] }]));
      let open = [], moves = 0, found = 0, lock = false;
      const stat = h('div.gstats', h('span.pill', 'Moves: ', h('b', '0')), h('span.pill', 'Pairs: ', h('b', '0'), '/' + pairs.length));
      const grid = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(130px,1fr))', gap: '10px' } });
      cards.forEach(c => {
        const el = h('button.fcard', { onclick: () => {
          if (lock || el.classList.contains('up') || el.classList.contains('ok')) return;
          sfx('pop'); el.classList.add('up'); el.textContent = c.t; open.push({ c, el });
          if (open.length === 2) {
            moves++; stat.children[0].lastChild.textContent = moves; lock = true;
            const [a, b] = open;
            if (a.c.i === b.c.i) { setTimeout(() => { [a, b].forEach(x => { x.el.classList.remove('up'); x.el.classList.add('ok'); }); found++; stat.children[1].children[0].textContent = found; sfx('good'); open = []; lock = false; if (found === pairs.length) ctl.finish(100 * pairs.length / Math.max(pairs.length, moves), moves + ' moves'); }, 350); }
            else setTimeout(() => { [a, b].forEach(x => { x.el.classList.remove('up'); x.el.textContent = '?'; }); open = []; lock = false; }, 900);
          }
        } }, '?');
        grid.appendChild(el);
      });
      area.append(stat, grid);
    }
    ctl = frame(spec, area, onFinish, { restart: start }); start(); return ctl.el;
  }

  /* ---------- Sort it ---------- */
  function sort(spec, onFinish) {
    const area = h('div'); let ctl;
    function start() {
      area.innerHTML = '';
      let mistakes = 0, sel = null, left = spec.items.length;
      const pool = h('div', { style: { minHeight: '50px', marginBottom: '12px' } });
      const stat = h('div.gstats', h('span.pill', 'Left: ', h('b', String(left))), h('span.pill', '❌ ', h('b', '0')));
      const buckets = spec.buckets.map((name, bi) => {
        const zone = h('div.bucket', { onclick: () => drop(bi, zone), ondragover: e => { e.preventDefault(); zone.classList.add('hot'); },
          ondragleave: () => zone.classList.remove('hot'),
          ondrop: e => { e.preventDefault(); zone.classList.remove('hot'); drop(bi, zone); } }, h('h4', name));
        return zone;
      });
      function drop(bi, zone) {
        if (!sel) return;
        const { chip, item } = sel; sel = null;
        if (item[1] === bi) { chip.classList.remove('sel'); chip.classList.add('right'); chip.draggable = false; chip.style.cursor = 'default'; zone.appendChild(chip); left--; stat.children[0].lastChild.textContent = left; sfx('good'); if (!left) ctl.finish(100 * spec.items.length / (spec.items.length + mistakes), mistakes + ' mistake(s)'); }
        else { mistakes++; stat.children[1].lastChild.textContent = mistakes; chip.classList.add('wrong'); chip.classList.remove('sel'); sfx('bad'); setTimeout(() => chip.classList.remove('wrong'), 500); }
      }
      shuffle(spec.items).forEach(item => {
        const chip = h('span.chip', { draggable: true, onclick: () => { if (chip.classList.contains('right')) return; $$('.chip.sel', area).forEach(c => c.classList.remove('sel')); chip.classList.add('sel'); sel = { chip, item }; },
          ondragstart: e => { carry(e); sel = { chip, item }; } }, item[0]);
        pool.appendChild(chip);
      });
      area.append(stat, h('p.muted', 'Drag each item into the correct box, or click an item and then the box.'), pool, h('div.grid.g2', buckets));
    }
    ctl = frame(spec, area, onFinish, { restart: start }); start(); return ctl.el;
  }

  /* ---------- Put in order ---------- */
  function order(spec, onFinish) {
    const area = h('div'); let ctl;
    function start() {
      area.innerHTML = '';
      let list = shuffle(spec.items.map((t, i) => ({ t, i }))); let attempts = 0, dragI = null;
      if (list.every((x, k) => x.i === k)) list.reverse();
      const box = h('div');
      function draw(mark) {
        box.innerHTML = '';
        list.forEach((o, k) => {
          const cls = mark ? (o.i === k ? '.right' : '.wrong') : '';
          const row = h('div.orderitem' + cls, { draggable: true, ondragstart: e => { carry(e); dragI = k; }, ondragover: allow, ondrop: e => { e.preventDefault(); if (dragI == null) return; const [m] = list.splice(dragI, 1); list.splice(k, 0, m); dragI = null; draw(); } },
            h('span.n', String(k + 1)), h('span.grow', o.t),
            h('button.iconbtn', { title: 'move up', onclick: () => { if (k > 0) { [list[k - 1], list[k]] = [list[k], list[k - 1]]; draw(); } } }, '▲'),
            h('button.iconbtn', { title: 'move down', onclick: () => { if (k < list.length - 1) { [list[k + 1], list[k]] = [list[k], list[k + 1]]; draw(); } } }, '▼'));
          box.appendChild(row);
        });
      }
      draw();
      area.append(h('p.muted', 'Drag the items (or use the arrows) into the correct order, then press Check.'), box,
        h('button.btn.green', { onclick: () => {
          attempts++; draw(true);
          const ok = list.every((o, k) => o.i === k);
          if (ok) { sfx('good'); ctl.finish(Math.max(40, 100 - 20 * (attempts - 1)), attempts + ' attempt(s)'); } else sfx('bad');
        } }, '✔ Check order'));
    }
    ctl = frame(spec, area, onFinish, { restart: start }); start(); return ctl.el;
  }

  /* ---------- True/False blitz ---------- */
  function blitz(spec, onFinish) {
    const area = h('div'); let ctl;
    function start() {
      area.innerHTML = '';
      const secs = spec.secs || 45; let lives = 3, t = secs, idx = 0, right = 0, wrong = 0, combo = 0, over = false;
      const items = shuffle(spec.items);
      const card = h('div.card', { style: { fontSize: '1.2rem', fontWeight: '700', textAlign: 'center', padding: '26px 18px', minHeight: '110px', display: 'grid', placeItems: 'center' } });
      const hud = h('div.gstats', h('span.pill.timer', '⏱ ' + secs), h('span.pill.hearts', '❤️❤️❤️'), h('span.pill', 'Score: ', h('b', '0')), h('span.pill.combo', ''));
      const fb = h('div', { style: { minHeight: '34px', marginTop: '8px' } });
      function show() { if (idx >= items.length) idx = 0; card.textContent = items[idx][0]; }
      function end(why) {
        if (over) return; over = true; clearInterval(tm); removeEventListener('keydown', key);
        card.textContent = why; const tot = right + wrong;
        ctl.finish(tot ? Math.min(100, 100 * right / Math.max(tot, 8)) : 0, right + ' correct');
      }
      function answer(v) {
        if (over) return; const it = items[idx]; const ok = v === it[1];
        if (ok) { right++; combo++; sfx('good'); } else { wrong++; combo = 0; lives--; sfx('bad'); }
        hud.children[1].textContent = '❤️'.repeat(Math.max(lives, 0)) || '💔'; hud.children[2].lastChild.textContent = right; hud.children[3].textContent = combo > 1 ? '🔥 x' + combo : '';
        fb.innerHTML = ''; fb.appendChild(h('div.feedback.' + (ok ? 'ok' : 'no'), { style: { padding: '6px 12px', marginTop: 0 } }, ok ? 'Correct!' : 'Nope, it is ' + (it[1] ? 'TRUE' : 'FALSE') + (it[2] ? '. ' + it[2] : '')));
        idx++; if (lives <= 0) return end('Out of lives!'); show();
      }
      const key = e => { if (e.key === 't' || e.key === 'ArrowRight') answer(true); if (e.key === 'f' || e.key === 'ArrowLeft') answer(false); };
      const tm = setInterval(() => { if (!hud.isConnected) { clearInterval(tm); removeEventListener('keydown', key); return; } t--; hud.children[0].textContent = '⏱ ' + t; if (t <= 0) end("Time's up!"); }, 1000);
      addEventListener('keydown', key); show();
      area.append(hud, card, h('div.row', { style: { justifyContent: 'center', marginTop: '12px' } }, h('button.btn.green.lg', { onclick: () => answer(true) }, '✔ TRUE (T)'), h('button.btn.pink.lg', { onclick: () => answer(false) }, '✖ FALSE (F)')), fb);
    }
    ctl = frame(spec, area, onFinish, { restart: start }); start(); return ctl.el;
  }

  /* ---------- Bug hunt ---------- */
  function bughunt(spec, onFinish) {
    const area = h('div'); let ctl;
    function start() {
      area.innerHTML = '';
      const sel = new Set(); let done = false;
      const box = h('div.card.flat', { style: { padding: '10px' } });
      spec.code.forEach((ln, i) => {
        const row = h('div.codeline', { onclick: () => { if (done) return; if (sel.has(i + 1)) { sel.delete(i + 1); row.classList.remove('sel'); } else { sel.add(i + 1); row.classList.add('sel'); } sfx('pop'); } }, h('span.ln', String(i + 1)), h('span', { style: { whiteSpace: 'pre' } }, ln));
        box.appendChild(row);
      });
      const out = h('div');
      area.append(h('p.muted', 'There ' + (spec.bugs.length === 1 ? 'is 1 bug' : 'are ' + spec.bugs.length + ' bugs') + '. Click the faulty line(s), then press Submit.'), box,
        h('button.btn.green', { style: { marginTop: '10px' }, onclick: () => {
          if (done) return; done = true;
          const bugLines = new Set(spec.bugs.map(b => b.line)); let right = 0, wrong = 0;
          $$('.codeline', box).forEach((row, i) => {
            const ln = i + 1;
            if (bugLines.has(ln) && sel.has(ln)) { row.classList.add('right'); right++; } else if (bugLines.has(ln)) row.classList.add('miss'); else if (sel.has(ln)) { row.classList.add('wrong'); wrong++; }
          });
          out.innerHTML = ''; spec.bugs.forEach(b => out.appendChild(h('div.callout.tip', h('b', 'Line ' + b.line), b.hint)));
          ctl.finish(Math.max(0, 100 * (right - wrong * .5) / spec.bugs.length), right + '/' + spec.bugs.length + ' bugs found');
        } }, '🔍 Submit'), out);
    }
    ctl = frame(spec, area, onFinish, { restart: start }); start(); return ctl.el;
  }

  /* ---------- Word scramble ---------- */
  function scramble(spec, onFinish) {
    const area = h('div'); let ctl;
    function start() {
      area.innerHTML = '';
      const words = shuffle(spec.words).slice(0, 6); let i = 0, score = 0, hinted = false;
      const holder = h('div');
      function next() {
        holder.innerHTML = ''; hinted = false;
        if (i >= words.length) return ctl.finish(100 * score / words.length, score + '/' + words.length);
        const [w, clue] = words[i]; const clean = w.replace(/\s/g, '');
        let sc = clean.toUpperCase().split(''); let tries = 0; do { sc = shuffle(sc); tries++; } while (sc.join('') === clean.toUpperCase() && tries < 5);
        const inp = h('input', { type: 'text', placeholder: 'your answer', autocomplete: 'off', style: { maxWidth: '320px', textTransform: 'uppercase', fontWeight: '800', letterSpacing: '2px' } });
        const fb = h('div');
        const check = () => {
          if (inp.value.replace(/\s/g, '').toLowerCase() === clean.toLowerCase()) { if (!hinted) score++; else score += .5; sfx('good'); i++; next(); }
          else { sfx('bad'); fb.innerHTML = ''; fb.appendChild(h('div.feedback.no', { style: { padding: '6px 12px' } }, 'Not quite: try again')); }
        };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
        holder.append(h('div.stat', h('span.pill', 'Word ' + (i + 1) + '/' + words.length)), h('p', h('b', 'Clue: '), clue), h('div.row', sc.map(c => h('span.chip', { style: { cursor: 'default', fontSize: '1.2rem', fontWeight: '900', padding: '8px 14px' } }, c))),
          h('div.row', { style: { marginTop: '10px' } }, inp, h('button.btn.sm', { onclick: check }, 'Check'),
            h('button.btn.sm.ghost', { onclick: () => { hinted = true; fb.innerHTML = ''; fb.appendChild(h('div.callout.tip', 'Starts with “' + clean[0].toUpperCase() + '” and has ' + clean.length + ' letters (half marks)')); } }, '💡 Hint')), fb);
        inp.focus();
      }
      area.append(holder); next();
    }
    ctl = frame(spec, area, onFinish, { restart: start }); start(); return ctl.el;
  }

  /* ---------- Fill the gaps ---------- */
  function fillgap(spec, onFinish) {
    const area = h('div'); let ctl;
    function start() {
      area.innerHTML = '';
      const parts = spec.text.split(/\{(\d+)\}/); const fills = {}; let selWord = null, attempts = 0;
      const slots = {};
      const para = h('p', { style: { lineHeight: '2.2', fontSize: '1.05rem' } });
      parts.forEach((p, k) => {
        if (k % 2 === 0) para.appendChild(document.createTextNode(p));
        else { const g = Number(p); const s = h('span.gap-slot', { ondragover: allow, ondrop: e => { e.preventDefault(); if (selWord != null) place(g, selWord); }, onclick: () => { if (fills[g] != null) { const w = fills[g]; delete fills[g]; s.textContent = ''; s.style.color = ''; bankEl[w].style.opacity = 1; } else if (selWord != null) place(g, selWord); } }, ''); slots[g] = s; para.appendChild(s); }
      });
      const bankEl = {};
      function place(g, w) { if (fills[g] != null) return; fills[g] = w; slots[g].textContent = spec.bank[w]; bankEl[w].style.opacity = .3; selWord = null; $$('.chip.sel', area).forEach(c => c.classList.remove('sel')); sfx('pop'); }
      const bank = h('div', spec.bank.map((w, i) => { const c = h('span.chip', { draggable: true, ondragstart: e => { if (c.style.opacity == .3) return e.preventDefault(); carry(e); selWord = i; }, ondragend: () => { selWord = null; $$('.chip.sel', area).forEach(x => x.classList.remove('sel')); }, onclick: () => { if (c.style.opacity == .3) return; $$('.chip.sel', area).forEach(x => x.classList.remove('sel')); c.classList.add('sel'); selWord = i; const free = Object.keys(slots).find(k => fills[k] == null); if (free != null && spec.autoplace) place(Number(free), i); } }, w); bankEl[i] = c; return c; }));
      const out = h('div');
      area.append(h('p.muted', 'Drag a word into a gap, or click a word and then a gap. Click a filled gap to remove it.'), para, bank,
        h('button.btn.green', { style: { marginTop: '10px' }, onclick: () => {
          attempts++; let ok = 0; const n = Object.keys(slots).length;
          Object.keys(slots).forEach(g => { const good = fills[g] != null && spec.bank[fills[g]].toLowerCase() === String(spec.answers[g]).toLowerCase(); slots[g].style.color = good ? 'var(--green)' : 'var(--bad)'; if (good) ok++; });
          out.innerHTML = '';
          if (ok === n) ctl.finish(Math.max(40, 100 - 25 * (attempts - 1)), attempts + ' attempt(s)');
          else { sfx('bad'); out.appendChild(h('div.feedback.no', ok + '/' + n + ' correct: fix the red ones and check again.')); }
        } }, '✔ Check'), out);
    }
    ctl = frame(spec, area, onFinish, { restart: start }); start(); return ctl.el;
  }

  const kinds = { match, memory, sort, order, blitz, bughunt, scramble, fillgap };
  return { mount: (spec, onFinish) => kinds[spec.kind](spec, onFinish), NAME };
})();
