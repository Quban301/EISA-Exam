'use strict';
/* Interactive visual explainers. Widgets.mount(name, opts) -> element */
const Widgets = (() => {
  const W = {};
  const wrap = (title, ...kids) => h('div.widget', h('h4', title), ...kids);
  const slider = (min, max, val, on, step = 1) => { const s = h('input', { type: 'range', min, max, value: val, step }); s.addEventListener('input', () => on(Number(s.value))); return s; };

  /* ---- CPU fetch-decode-execute ---- */
  W.cpu = () => {
    const mem = ['LOAD 5', 'ADD 6', 'STORE 7', '—', '—', '7', '5', '0'];
    const R = { PC: 0, MAR: '', MDR: '', IR: '', ACC: 0 }; let step = 0, hl = '';
    const stages = ['Fetch 1: PC → MAR', 'Fetch 2: memory[MAR] → MDR', 'Fetch 3: MDR → IR, PC + 1', 'Decode: control unit reads IR', 'Execute: ALU / memory operation'];
    const regs = h('div'), memT = h('div'), msg = h('div.callout', 'Press “Next step” to run one stage of the fetch–decode–execute cycle.');
    function draw() {
      regs.innerHTML = ''; Object.entries(R).forEach(([k, v]) => regs.appendChild(h('div.reg' + (hl === k ? '.hl' : ''), h('b', k), String(v === '' ? '—' : v))));
      memT.innerHTML = ''; memT.appendChild(h('table.res', h('tr', mem.map((_, i) => h('th', String(i)))), h('tr', mem.map((m, i) => h('td', { style: i === R.MAR && hl === 'MDR' ? { background: '#f472b633' } : {} }, m)))));
    }
    function next() {
      const s = step % 5;
      if (s === 0) { R.MAR = R.PC; hl = 'MAR'; msg.innerHTML = '<b>Fetch</b> The address in the <b>Program Counter</b> is copied to the <b>Memory Address Register</b>.'; }
      if (s === 1) { R.MDR = mem[R.MAR]; hl = 'MDR'; msg.innerHTML = 'The instruction stored at that address travels along the data bus into the <b>Memory Data Register</b>.'; }
      if (s === 2) { R.IR = R.MDR; R.PC = (R.PC + 1) % 3; hl = 'IR'; msg.innerHTML = 'The instruction is copied into the <b>Instruction Register</b> and the <b>PC</b> increments to point at the next instruction.'; }
      if (s === 3) { hl = 'IR'; msg.innerHTML = '<b>Decode</b> The <b>Control Unit</b> works out what <code>' + R.IR + '</code> means.'; }
      if (s === 4) {
        hl = 'ACC'; const [op, a] = R.IR.split(' ');
        if (op === 'LOAD') { R.ACC = Number(mem[a]); msg.innerHTML = '<b>Execute</b> LOAD: value at address ' + a + ' goes into the <b>accumulator</b> → ' + R.ACC; }
        if (op === 'ADD') { R.ACC += Number(mem[a]); msg.innerHTML = '<b>Execute</b> ADD: the <b>ALU</b> adds memory[' + a + '] to ACC → ' + R.ACC; }
        if (op === 'STORE') { mem[a] = String(R.ACC); msg.innerHTML = '<b>Execute</b> STORE: ACC (' + R.ACC + ') is written to memory[' + a + ']. 7 + 5 = 12 ✔'; }
      }
      stage.textContent = stages[s]; step++; sfx('pop'); draw();
    }
    const stage = h('span.tag.pink', 'Ready');
    draw();
    return wrap('🧠 The Fetch–Decode–Execute Cycle', h('p.muted', 'Tiny program: LOAD 5 → ADD 6 → STORE 7 (adds the numbers in memory cells 5 and 6).'), memT, regs, h('div.row', h('button.btn.sm', { onclick: next }, '▶ Next step'), stage, h('button.btn.sm.ghost', { onclick: () => { Object.assign(R, { PC: 0, MAR: '', MDR: '', IR: '', ACC: 0 }); mem[7] = '0'; step = 0; hl = ''; stage.textContent = 'Ready'; draw(); } }, '↺ Reset')), msg);
  };

  /* ---- Binary toggles ---- */
  W.binary = () => {
    const bits = Array(8).fill(0); const dec = h('b.combo', { style: { fontSize: '2rem' } }, '0'), hex = h('span.pill'), box = h('div', { style: { textAlign: 'center' } }); const info = h('div.muted');
    const inp = h('input', { type: 'number', min: 0, max: 255, value: 0, style: { maxWidth: '120px' } });
    function draw() {
      box.innerHTML = '';
      bits.forEach((b, i) => box.appendChild(h('div.bit' + (b ? '.on' : ''), { onclick: () => { bits[i] ^= 1; sfx('pop'); draw(); } }, String(b), h('small', String(2 ** (7 - i))))));
      const v = bits.reduce((a, b) => a * 2 + b, 0); dec.textContent = v; hex.textContent = '0x' + v.toString(16).toUpperCase().padStart(2, '0'); inp.value = v;
      const on = bits.map((b, i) => b ? 2 ** (7 - i) : null).filter(x => x !== null); info.textContent = on.length ? on.join(' + ') + ' = ' + v : '0';
    }
    inp.addEventListener('input', () => { const v = clamp(Math.round(Number(inp.value) || 0), 0, 255); for (let i = 0; i < 8; i++) bits[i] = (v >> (7 - i)) & 1; draw(); });
    draw();
    return wrap('🔢 Binary ↔ Decimal ↔ Hex', h('p.muted', 'Click the bits to turn them on. Each position is worth double the one to its right.'), box, h('div.row', { style: { justifyContent: 'center', marginTop: '10px' } }, dec, hex, h('span.muted', 'or type a number (0–255):'), inp), h('div.center', info));
  };

  /* ---- Number-base practice ---- */
  W.baseprac = () => {
    let q, streak = 0; const fb = h('div'), inp = h('input', { type: 'text', style: { maxWidth: '200px', fontFamily: 'var(--mono)', fontSize: '1.1rem' } }), qEl = h('div', { style: { fontSize: '1.3rem', fontWeight: '800', margin: '10px 0' } }), st = h('span.pill', '🔥 0');
    function gen() { const dir = Math.random() < .5; const n = 1 + Math.floor(Math.random() * 63); q = dir ? { text: `Convert decimal ${n} to binary`, a: n.toString(2) } : { text: `Convert binary ${n.toString(2)} to decimal`, a: String(n) }; qEl.textContent = q.text; inp.value = ''; fb.innerHTML = ''; inp.focus(); }
    function check() { const ok = inp.value.trim().replace(/^0+(?=.)/, '') === q.a; if (ok) { streak++; sfx('good'); fb.innerHTML = ''; fb.appendChild(h('div.feedback.ok', 'Correct!')); setTimeout(gen, 700); } else { streak = 0; sfx('bad'); fb.innerHTML = ''; fb.appendChild(h('div.feedback.no', 'Not quite. Answer: ' + q.a)); setTimeout(gen, 1600); } st.textContent = '🔥 ' + streak; }
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') check(); }); gen();
    return wrap('🎯 Base-conversion trainer', qEl, h('div.row', inp, h('button.btn.sm', { onclick: check }, 'Check'), st), fb);
  };

  /* ---- Memory hierarchy ---- */
  W.hierarchy = () => {
    const L = [['CPU Registers', 'fastest · bytes · inside the CPU', 'var(--pink)', 12], ['Cache (L1/L2/L3)', 'very fast · KB–MB · on/near the CPU', 'var(--fuchsia)', 24], ['RAM', 'fast · GB · volatile main memory', 'var(--purple)', 38], ['SSD', 'moderate · 100s GB–TB · non-volatile flash', 'var(--blue)', 54], ['HDD', 'slower · TB · magnetic platters, cheapest per GB', 'var(--teal)', 70], ['Cloud / Tape / Archive', 'slowest · PB · cheapest, remote', 'var(--green)', 86]];
    const d = h('div.callout', 'Tap a layer. Higher = faster, smaller and more expensive per byte.');
    return wrap('🏔️ Memory & Storage Hierarchy', h('div', { style: { display: 'grid', gap: '6px' } }, L.map(([n, t, c, w]) => h('div', { style: { margin: '0 auto', width: w + '%', minWidth: '210px', background: c, color: '#fff', padding: '10px', borderRadius: '10px', textAlign: 'center', fontWeight: '800', cursor: 'pointer', boxShadow: 'var(--shadow)' }, onclick: () => { d.innerHTML = '<b>' + n + '</b> ' + t; sfx('pop'); } }, n))), d);
  };

  /* ---- Operator precedence stepper ---- */
  W.precedence = (o) => {
    const inp = h('input', { type: 'text', value: (o && o.expr) || '10 + 4 * 3 / 2', style: { fontFamily: 'var(--mono)', maxWidth: '360px' } }); const out = h('div');
    function tok(s) { const m = s.replace(/\s+/g, '').match(/\d+\.?\d*|\*\*|[-+*/%()^]/g); return m || []; }
    const prec = { '**': 4, '^': 4, '*': 3, '/': 3, '%': 3, '+': 2, '-': 2 };
    const calc = (a, op, b) => op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? a / b : op === '%' ? a % b : Math.pow(a, b);
    function steps(t) {
      const res = []; t = t.slice();
      for (let guard = 0; guard < 40 && t.length > 1; guard++) {
        // innermost parentheses
        let lo = -1, hi = -1; for (let i = 0; i < t.length; i++) { if (t[i] === '(') lo = i; if (t[i] === ')') { hi = i; break; } }
        let a = 0, b = t.length; if (lo >= 0 && hi > lo) { a = lo + 1; b = hi; if (b - a === 1) { t.splice(lo, 3, t[a]); res.push({ t: t.slice(), why: 'Brackets finished', at: lo }); continue; } }
        let best = -1, bp = 0; for (let i = a; i < b; i++) { if (prec[t[i]] && i > a && !(prec[t[i - 1]])) { if (prec[t[i]] > bp || (prec[t[i]] === bp && !['^', '**'].includes(t[i]) && false)) { bp = prec[t[i]]; best = i; } } }
        if (best < 0) break;
        // for equal precedence pick leftmost (already leftmost since '>' strict) except right-assoc power -> rightmost
        if (bp === 4) { for (let i = b - 1; i > a; i--) if (prec[t[i]] === 4) { best = i; break; } }
        const x = parseFloat(t[best - 1]), y = parseFloat(t[best + 1]); const r = calc(x, t[best], y);
        if (!isFinite(r)) { res.push({ t, why: 'Division by zero!', at: best }); break; }
        const rr = Number(r.toPrecision(12)); const why = `${x} ${t[best]} ${y} = ${rr}  (${bp === 4 ? 'exponent' : bp === 3 ? 'multiply / divide / modulus' : 'add / subtract'})`;
        t.splice(best - 1, 3, String(rr)); res.push({ t: t.slice(), why, at: best - 1 });
      }
      return res;
    }
    function go() {
      out.innerHTML = ''; const t = tok(inp.value); if (!t.length) return;
      out.appendChild(h('div.orderitem', h('span.n', '0'), h('code', t.join(' ')), h('span.muted', 'start')));
      try { steps(t).forEach((s, i) => out.appendChild(h('div.orderitem', h('span.n', String(i + 1)), h('code', s.t.join(' ')), h('span.muted', s.why)))); } catch (e) { out.appendChild(h('div.sqlerr', 'Could not evaluate that expression')); }
    }
    inp.addEventListener('input', go); go();
    return wrap('➗ Order of Operations (PEMDAS) stepper', h('p.muted', 'Type any expression using + − * / % ** and brackets, and watch which part is calculated first.'), inp, out);
  };

  /* ---- Modulus clock ---- */
  W.modulus = () => {
    let n = 17, m = 5; const out = h('div.center'), svg = h('div.center');
    function draw() {
      const cx = 110, cy = 110, r = 85; let s = `<svg viewBox="0 0 220 220" width="220">`;
      for (let i = 0; i < m; i++) { const a = (i / m) * 2 * Math.PI - Math.PI / 2; const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a); const hit = i === n % m; s += `<circle cx="${x}" cy="${y}" r="${hit ? 17 : 14}" fill="${hit ? '#f472b6' : 'var(--card2)'}" stroke="var(--purple2)"/><text x="${x}" y="${y + 4}" text-anchor="middle" fill="${hit ? '#fff' : 'var(--text)'}" font-weight="800" font-size="12">${i}</text>`; }
      s += `<text x="${cx}" y="${cy - 4}" text-anchor="middle" class="dg-t" font-size="22" font-weight="800">${n % m}</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" class="dg-m">remainder</text></svg>`; svg.innerHTML = s;
      out.innerHTML = `<b>${n}</b> ÷ <b>${m}</b> → quotient (div) <b class="term">${Math.floor(n / m)}</b>, remainder (mod) <b class="term">${n % m}</b><br><code>${n} % ${m} = ${n % m}</code> &nbsp; <code>${n} // ${m} = ${Math.floor(n / m)}</code><br><span class="muted">Check: ${m} × ${Math.floor(n / m)} + ${n % m} = ${n}</span>`;
    }
    draw();
    return wrap('🕐 Modulus on a clock face', h('div.row', h('span', 'Number n'), slider(0, 60, n, v => { n = v; draw(); })), h('div.row', h('span', 'Divisor m'), slider(2, 12, m, v => { m = v; draw(); })), svg, out, h('div.callout.tip', 'Even/odd: n % 2. Every 7th item: n % 7 === 0. Wrap-around (clock, array index): index % length.'));
  };

  /* ---- Cartesian coordinates & distance ---- */
  W.coords = () => {
    const P = [{ x: -3, y: 2 }, { x: 3, y: -2 }]; const size = 13, cell = 24, W0 = size * cell, o = W0 / 2;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', `0 0 ${W0} ${W0}`); svg.style.cssText = 'width:100%;max-width:420px;touch-action:none;background:var(--code-bg);border-radius:12px'; const info = h('div.callout');
    const sx = x => o + x * cell, sy = y => o - y * cell;
    function draw() {
      let s = ''; for (let i = -6; i <= 6; i++) { s += `<line x1="${sx(i)}" y1="0" x2="${sx(i)}" y2="${W0}" stroke="var(--line)" stroke-width="${i === 0 ? 2 : .6}"/><line x1="0" y1="${sy(i)}" x2="${W0}" y2="${sy(i)}" stroke="var(--line)" stroke-width="${i === 0 ? 2 : .6}"/>`; if (i && i % 2 === 0) s += `<text x="${sx(i)}" y="${o + 12}" class="dg-m" text-anchor="middle">${i}</text><text x="${o + 4}" y="${sy(i) + 4}" class="dg-m">${i}</text>`; }
      const [a, b] = P; s += `<line x1="${sx(a.x)}" y1="${sy(a.y)}" x2="${sx(b.x)}" y2="${sy(b.y)}" stroke="var(--pink)" stroke-width="3"/><path d="M${sx(a.x)},${sy(a.y)}H${sx(b.x)}V${sy(b.y)}" stroke="var(--green)" stroke-width="2" fill="none" stroke-dasharray="5 4"/>`;
      P.forEach((p, i) => { s += `<circle data-i="${i}" cx="${sx(p.x)}" cy="${sy(p.y)}" r="9" fill="${i ? 'var(--blue)' : 'var(--purple)'}" stroke="#fff" stroke-width="2" style="cursor:grab"/><text x="${sx(p.x) + 12}" y="${sy(p.y) - 10}" class="dg-t" font-weight="700">(${p.x}, ${p.y})</text>`; });
      svg.innerHTML = s;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy);
      info.innerHTML = `<b>Distance formula</b> d = √((x₂−x₁)² + (y₂−y₁)²)<br>d = √((${b.x}−${a.x})² + (${b.y}−${a.y})²) = √(${dx * dx} + ${dy * dy}) = √${dx * dx + dy * dy} = <b class="term">${Number(d.toFixed(3))}</b><br><span class="muted">Right-angled triangle: legs ${Math.abs(dx)} and ${Math.abs(dy)}, hypotenuse c = ${Number(d.toFixed(3))}  (a² + b² = c²)</span>`;
    }
    let drag = null;
    const pos = e => { const r = svg.getBoundingClientRect(); return { x: Math.round(((e.clientX - r.left) / r.width * W0 - o) / cell), y: Math.round(-((e.clientY - r.top) / r.height * W0 - o) / cell) }; };
    svg.addEventListener('pointerdown', e => { const i = e.target.getAttribute && e.target.getAttribute('data-i'); if (i != null) { drag = Number(i); svg.setPointerCapture(e.pointerId); } });
    svg.addEventListener('pointermove', e => { if (drag == null) return; const p = pos(e); P[drag] = { x: clamp(p.x, -6, 6), y: clamp(p.y, -6, 6) }; draw(); });
    svg.addEventListener('pointerup', () => { drag = null; });
    draw();
    return wrap('📐 Cartesian plane & the Pythagorean distance', h('p.muted', 'Drag the two points. Quadrants: I (+,+) top-right · II (−,+) top-left · III (−,−) bottom-left · IV (+,−) bottom-right.'), h('div.center', svg), info);
  };

  /* ---- Big-O growth ---- */
  W.bigO = () => {
    let n = 10; const box = h('div'), tbl = h('div');
    const fns = [['O(1)', 'constant', () => 1, '#2dd4a0'], ['O(log n)', 'logarithmic', n => Math.log2(n), '#38bdf8'], ['O(n)', 'linear', n => n, '#4f8cff'], ['O(n log n)', 'linearithmic', n => n * Math.log2(n), '#8b5cf6'], ['O(n²)', 'quadratic', n => n * n, '#f472b6'], ['O(2ⁿ)', 'exponential', n => Math.pow(2, n), '#ff6b8b']];
    function draw() {
      const W0 = 520, H0 = 220, mx = Math.min(fns[4][2](30), 900); let s = `<svg viewBox="0 0 ${W0} ${H0 + 10}" width="100%"><line x1="30" y1="${H0}" x2="${W0}" y2="${H0}" class="dg-s"/>`;
      fns.forEach(([nm, , f, c]) => { let d = ''; for (let i = 1; i <= 30; i++) { const y = clamp(H0 - (f(i) / mx) * (H0 - 10), 0, H0); d += (i === 1 ? 'M' : 'L') + (30 + (i / 30) * (W0 - 40)).toFixed(1) + ',' + y.toFixed(1); } s += `<path d="${d}" fill="none" stroke="${c}" stroke-width="2.5"/>`; });
      s += `<line x1="${30 + (n / 30) * (W0 - 40)}" y1="0" x2="${30 + (n / 30) * (W0 - 40)}" y2="${H0}" stroke="var(--text)" stroke-dasharray="4"/></svg>`; box.innerHTML = s;
      tbl.innerHTML = ''; tbl.appendChild(h('table.res', h('tr', h('th', 'Class'), h('th', 'Name'), h('th', 'Operations for n = ' + n)), fns.map(([nm, ds, f, c]) => h('tr', h('td', { style: { color: c, fontWeight: '800' } }, nm), h('td', ds), h('td', f(n) > 1e9 ? f(n).toExponential(2) : String(Math.round(f(n) * 10) / 10))))));
    }
    draw();
    return wrap('📈 How algorithms grow (Big O)', box, h('div.row', h('span', 'n ='), slider(1, 30, n, v => { n = v; draw(); })), tbl);
  };

  /* ---- Sorting & searching visualiser ---- */
  W.sorting = (o) => {
    let arr = [], running = false, algo = (o && o.algo) || 'bubble'; const bars = h('div.barv'), info = h('div.callout'), counters = h('span.pill', 'Comparisons: 0');
    const sel = h('select', { style: { maxWidth: '200px' } }, [['bubble', 'Bubble sort'], ['selection', 'Selection sort'], ['insertion', 'Insertion sort'], ['binary', 'Binary search (sorted)'], ['linear', 'Linear search']].map(([v, t]) => h('option', { value: v, selected: v === algo }, t)));
    sel.addEventListener('change', () => { algo = sel.value; reset(); });
    function reset() { running = false; arr = algo.includes('search') || algo === 'binary' || algo === 'linear' ? Array.from({ length: 16 }, (_, i) => (i + 1) * 5) : shuffle(Array.from({ length: 16 }, (_, i) => 4 + i * 5)); draw(); counters.textContent = 'Comparisons: 0'; info.textContent = { bubble: 'Repeatedly compare neighbours and swap if out of order. O(n²).', selection: 'Find the minimum in the unsorted part and put it first. O(n²).', insertion: 'Insert each item into its place in the sorted part. O(n²), fast on nearly-sorted data.', binary: 'Halve the search range each time. Needs sorted data. O(log n).', linear: 'Check every item in turn. O(n).' }[algo]; }
    function draw(a = {}) { bars.innerHTML = ''; arr.forEach((v, i) => bars.appendChild(h('i' + (a.a && a.a.includes(i) ? '.a' : a.b && a.b.includes(i) ? '.b' : a.s && a.s.includes(i) ? '.s' : ''), { style: { height: (v * 1.6) + '%' }, title: String(v) }))); }
    async function go() {
      if (running) return; running = true; let cmp = 0; const upd = () => { counters.textContent = 'Comparisons: ' + cmp; }; const wait = () => sleep(110);
      if (algo === 'bubble') { for (let i = 0; i < arr.length && running; i++) for (let j = 0; j < arr.length - i - 1 && running; j++) { cmp++; draw({ a: [j, j + 1] }); upd(); if (arr[j] > arr[j + 1]) [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]]; await wait(); } }
      else if (algo === 'selection') { for (let i = 0; i < arr.length && running; i++) { let m = i; for (let j = i + 1; j < arr.length && running; j++) { cmp++; draw({ a: [j], b: [m] }); upd(); if (arr[j] < arr[m]) m = j; await wait(); } [arr[i], arr[m]] = [arr[m], arr[i]]; } }
      else if (algo === 'insertion') { for (let i = 1; i < arr.length && running; i++) { let j = i; while (j > 0 && running) { cmp++; draw({ a: [j, j - 1] }); upd(); await wait(); if (arr[j - 1] > arr[j]) { [arr[j - 1], arr[j]] = [arr[j], arr[j - 1]]; j--; } else break; } } }
      else { const target = arr[Math.floor(Math.random() * arr.length)]; info.textContent = 'Looking for ' + target + '…'; if (algo === 'linear') { for (let i = 0; i < arr.length && running; i++) { cmp++; draw({ a: [i] }); upd(); await wait(); if (arr[i] === target) { draw({ s: [i] }); break; } } } else { let lo = 0, hi = arr.length - 1; while (lo <= hi && running) { const mid = (lo + hi) >> 1; cmp++; draw({ a: [mid], b: [lo, hi] }); upd(); await sleep(450); if (arr[mid] === target) { draw({ s: [mid] }); break; } if (arr[mid] < target) lo = mid + 1; else hi = mid - 1; } } info.textContent = 'Found ' + target + ' after ' + cmp + ' comparison(s) in ' + arr.length + ' items.'; }
      if (algo.length && !algo.includes('search') && algo !== 'binary' && algo !== 'linear') { draw({ s: arr.map((_, i) => i) }); info.textContent = 'Sorted with ' + cmp + ' comparisons. 🎉'; }
      running = false;
    }
    reset();
    return wrap('🔬 Algorithm visualiser', h('div.row', sel, h('button.btn.sm', { onclick: go }, '▶ Run'), h('button.btn.sm.ghost', { onclick: reset }, '↺ New data'), counters), bars, info);
  };

  /* ---- Ohm's law ---- */
  W.ohm = () => {
    let V = 12, Rr = 6; const out = h('div.center'), bulb = h('div', { style: { fontSize: '3rem', textAlign: 'center', transition: '.3s' } }, '💡');
    function draw() { const I = V / Rr, P = V * I; out.innerHTML = `<b>I = V ÷ R</b> = ${V} ÷ ${Rr} = <b class="term">${I.toFixed(2)} A</b> &nbsp; · &nbsp; <b>P = V × I</b> = <b class="term">${P.toFixed(1)} W</b>`; bulb.style.filter = `drop-shadow(0 0 ${Math.min(30, P / 3)}px #ffd166) brightness(${.5 + Math.min(P / 60, 1)})`; }
    draw();
    return wrap('⚡ Ohm’s Law lab', h('div.row', h('span', 'Voltage (V)'), slider(1, 24, V, v => { V = v; draw(); })), h('div.row', h('span', 'Resistance (Ω)'), slider(1, 20, Rr, v => { Rr = v; draw(); })), bulb, out, h('div.callout.tip', h('b', 'Plumbing analogy'), 'Voltage = water pressure · Current = flow rate · Resistance = narrow pipe. More pressure → more flow; narrower pipe → less flow.'));
  };

  /* ---- Unit / magnitude converter ---- */
  W.units = () => {
    const U = ['bit', 'byte', 'KB', 'MB', 'GB', 'TB']; let val = 1, u = 'GB'; const out = h('div');
    const f = { bit: 1 / 8, byte: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 }, fd = { bit: 1 / 8, byte: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12 };
    function draw() { out.innerHTML = ''; out.appendChild(h('table.res', h('tr', h('th', 'Unit'), h('th', 'Binary (÷1024)'), h('th', 'Decimal (÷1000)')), U.map(x => h('tr', h('td', x), h('td', Number((val * f[u] / f[x]).toPrecision(8)).toLocaleString()), h('td', Number((val * fd[u] / fd[x]).toPrecision(8)).toLocaleString()))))); out.appendChild(h('p.muted', 'Scientific notation: ' + (val * f[u]).toExponential(3) + ' bytes (= ' + Number((val * f[u]).toPrecision(5)).toExponential(2).replace('e+', ' × 10^') + ')')); }
    const inp = h('input', { type: 'number', value: val, min: 0, style: { maxWidth: '140px' } }), s = h('select', { style: { maxWidth: '120px' } }, U.map(x => h('option', { value: x, selected: x === u }, x)));
    inp.addEventListener('input', () => { val = Number(inp.value) || 0; draw(); }); s.addEventListener('change', () => { u = s.value; draw(); }); draw();
    return wrap('📏 Size & magnitude converter', h('div.row', inp, s), out, h('div.callout', '8 bits = 1 byte · 1 KB = 1024 bytes (binary) · A “1 TB” disk sold as 10¹² bytes shows ≈ 931 GiB in Windows.'));
  };

  /* ---- Logic gates / truth tables ---- */
  W.logic = () => {
    const ex = { 'A AND B': (a, b) => a && b, 'A OR B': (a, b) => a || b, 'NOT A': a => !a, 'A XOR B': (a, b) => a !== b, 'NOT (A AND B)  [NAND]': (a, b) => !(a && b), 'NOT (A OR B)  [NOR]': (a, b) => !(a || b), '(NOT A) OR B': (a, b) => !a || b }; let cur = 'A AND B'; const box = h('div');
    const sel = h('select', { style: { maxWidth: '280px' } }, Object.keys(ex).map(k => h('option', { value: k }, k))); sel.addEventListener('change', () => { cur = sel.value; draw(); });
    function draw() { box.innerHTML = ''; const f = ex[cur], two = cur !== 'NOT A'; const rows = two ? [[0, 0], [0, 1], [1, 0], [1, 1]] : [[0], [1]]; box.appendChild(h('table.res', { style: { maxWidth: '360px' } }, h('tr', h('th', 'A'), two ? h('th', 'B') : null, h('th', cur)), rows.map(r => h('tr', r.map(x => h('td', String(x))), h('td', { style: { fontWeight: '800', color: f(!!r[0], !!r[1]) ? 'var(--green)' : 'var(--pink)' } }, f(!!r[0], !!r[1]) ? '1 (true)' : '0 (false)'))))); }
    draw();
    return wrap('🔀 Boolean logic & truth tables', sel, box, h('div.callout.tip', 'In code: && (AND), || (OR), ! (NOT). Conditions in if-statements and loops are Boolean expressions.'));
  };

  /* ---- CSS box model ---- */
  W.boxmodel = () => {
    const v = { margin: 20, border: 6, padding: 20 }; const box = h('div', { style: { padding: '14px', background: '#f472b655', borderRadius: '6px', display: 'inline-block' } }); const code = h('pre.code');
    function draw() { box.innerHTML = `<div style="background:#ffc46b;padding:${v.border}px;border-radius:4px"><div style="background:#2dd4a0;padding:${v.padding}px;border-radius:2px"><div style="background:#4f8cff;color:#fff;padding:14px 22px;font-weight:700">content</div></div></div>`; box.style.padding = v.margin + 'px'; code.textContent = `.box {\n  margin: ${v.margin}px;   /* pink: space outside */\n  border: ${v.border}px solid;  /* yellow */\n  padding: ${v.padding}px;   /* green: space inside */\n}\n/* total width = content + padding + border (+ margin around) */`; }
    draw();
    return wrap('📦 The CSS box model', h('div.center', box), ...['margin', 'border', 'padding'].map(k => h('div.row', h('span', { style: { width: '70px' } }, k), slider(0, 40, v[k], x => { v[k] = x; draw(); }))), code);
  };

  /* ---- Flexbox playground ---- */
  W.flex = () => {
    const s = { dir: 'row', jc: 'flex-start', ai: 'stretch', wrap: 'nowrap' }; const area = h('div', { style: { display: 'flex', minHeight: '150px', background: 'var(--code-bg)', border: '1px dashed var(--purple2)', borderRadius: '10px', padding: '8px', gap: '8px' } }, [1, 2, 3].map(i => h('div', { style: { background: ['#4f8cff', '#8b5cf6', '#f472b6'][i - 1], color: '#fff', padding: (8 + i * 8) + 'px 18px', borderRadius: '8px', fontWeight: '800' } }, String(i)))); const code = h('pre.code');
    const mk = (label, key, opts) => h('div.row', h('span', { style: { width: '120px', fontFamily: 'var(--mono)' } }, label), ...opts.map(o => h('button.btn.sm.ghost', { onclick: e => { s[key] = o; draw(); } }, o)));
    function draw() { Object.assign(area.style, { flexDirection: s.dir, justifyContent: s.jc, alignItems: s.ai, flexWrap: s.wrap }); code.textContent = `.container {\n  display: flex;\n  flex-direction: ${s.dir};\n  justify-content: ${s.jc};\n  align-items: ${s.ai};\n  flex-wrap: ${s.wrap};\n}`; }
    draw();
    return wrap('🧱 Flexbox playground', area, mk('flex-direction', 'dir', ['row', 'column', 'row-reverse']), mk('justify-content', 'jc', ['flex-start', 'center', 'flex-end', 'space-between', 'space-around']), mk('align-items', 'ai', ['stretch', 'flex-start', 'center', 'flex-end']), mk('flex-wrap', 'wrap', ['nowrap', 'wrap']), code);
  };

  /* ---- SQL joins explorer ---- */
  W.joins = () => {
    const C = [[1, 'Ayanda'], [2, 'Ben'], [3, 'Chloe'], [4, 'Dan']], O = [[101, 1, 'Laptop'], [102, 1, 'Mouse'], [103, 3, 'Monitor'], [104, 9, 'Cable']]; let type = 'INNER'; const box = h('div');
    const sel = h('div.row', ['INNER', 'LEFT', 'RIGHT', 'FULL'].map(t => h('button.btn.sm' + (t === type ? '' : '.ghost'), { onclick: e => { type = t; $$('button', sel).forEach(b => b.classList.add('ghost')); e.target.classList.remove('ghost'); draw(); } }, t + ' JOIN')));
    function draw() {
      const rows = []; C.forEach(c => { const m = O.filter(o => o[1] === c[0]); if (m.length) m.forEach(o => rows.push([c[0], c[1], o[0], o[2], 'm'])); else if (type === 'LEFT' || type === 'FULL') rows.push([c[0], c[1], null, null, 'l']); });
      if (type === 'RIGHT' || type === 'FULL') O.forEach(o => { if (!C.find(c => c[0] === o[1])) rows.push([null, null, o[0], o[2], 'r']); });
      if (type === 'RIGHT') { const extra = []; O.forEach(o => { const c = C.find(x => x[0] === o[1]); if (c && !rows.find(r => r[2] === o[0])) extra.push([c[0], c[1], o[0], o[2], 'm']); }); }
      const sqlTxt = `SELECT c.Name, o.Item\nFROM Customers c\n${type} JOIN Orders o ON c.CustomerID = o.CustomerID;`;
      box.innerHTML = ''; box.append(h('div.grid.g2', h('div', h('b', 'Customers'), h('table.res', h('tr', h('th', 'CustomerID'), h('th', 'Name')), C.map(r => h('tr', r.map(v => h('td', String(v))))))), h('div', h('b', 'Orders'), h('table.res', h('tr', h('th', 'OrderID'), h('th', 'CustomerID'), h('th', 'Item')), O.map(r => h('tr', r.map(v => h('td', String(v)))))))), h('pre.code', sqlTxt), h('b', 'Result'), h('table.res', h('tr', h('th', 'Name'), h('th', 'Item')), rows.map(r => h('tr' + (r[4] === 'm' ? '.new' : '.chg'), h('td', r[1] == null ? h('i.faint', 'NULL') : r[1]), h('td', r[3] == null ? h('i.faint', 'NULL') : r[3])))), h('div.callout', { html: { INNER: '<b>INNER</b> keeps only rows that match on <b>both</b> sides (Dan and the Cable order disappear).', LEFT: '<b>LEFT</b> keeps <b>all</b> customers; unmatched ones get NULL (Ben, Dan).', RIGHT: '<b>RIGHT</b> keeps <b>all</b> orders; the Cable order has no customer so Name is NULL.', FULL: '<b>FULL</b> keeps everything from both tables; NULLs fill the gaps.' }[type] }));
    }
    draw();
    return wrap('🔗 Join explorer', sel, box);
  };

  /* ---- HTTP request/response journey ---- */
  W.http = () => {
    const steps = [['🖥️ Browser', 'You type a URL. The browser asks DNS: “what IP address is example.com?”'], ['📖 DNS', 'DNS replies with the server’s IP address, e.g. 93.184.216.34.'], ['🔌 TCP/TLS', 'The browser opens a TCP connection to the server (and negotiates HTTPS encryption).'], ['📨 HTTP request', 'GET /products HTTP/1.1  — the browser sends a request with headers (and cookies).'], ['⚙️ Server-side script', 'The web server runs server-side code (Node, PHP, Python…) which may query the database.'], ['🗄️ Database', 'SELECT * FROM products — the database returns rows to the script.'], ['📦 HTTP response', 'HTTP/1.1 200 OK + HTML/JSON body. Status codes: 200 OK, 301 redirect, 404 not found, 500 server error.'], ['🎨 Rendering', 'The browser parses HTML, builds the DOM, applies CSS, then JavaScript makes the page interactive.']]; let i = 0;
    const strip = h('div.row', { style: { gap: '4px' } }), msg = h('div.callout');
    function draw() { strip.innerHTML = ''; steps.forEach((s, k) => strip.appendChild(h('span.step-chip' + (k < i ? '.done' : k === i ? '.cur' : ''), s[0]))); msg.innerHTML = '<b>' + steps[i][0] + '</b> ' + esc(steps[i][1]); }
    draw();
    return wrap('🌍 What happens when you open a web page?', strip, msg, h('div.row', h('button.btn.sm', { onclick: () => { i = (i + 1) % steps.length; sfx('pop'); draw(); } }, 'Next ▶'), h('button.btn.sm.ghost', { onclick: () => { i = 0; draw(); } }, '↺')));
  };

  /* ---- Layer stacks ---- */
  W.osi = () => {
    const L = [['7 Application', 'HTTP, FTP, SMTP, DNS — what apps use', 'var(--pink)'], ['6 Presentation', 'Encryption, compression, data formats', 'var(--fuchsia)'], ['5 Session', 'Opens, manages and closes sessions', 'var(--violet)'], ['4 Transport', 'TCP (reliable) / UDP (fast) · ports · segments', 'var(--purple)'], ['3 Network', 'IP addressing & routing · packets · routers', 'var(--indigo)'], ['2 Data Link', 'MAC addresses · frames · switches', 'var(--blue)'], ['1 Physical', 'Cables, wireless signals, bits · hubs/repeaters', 'var(--teal)']];
    const d = h('div.callout', 'Tap a layer. Mnemonic (top→bottom): All People Seem To Need Data Processing.');
    return wrap('🧅 The OSI model', h('div', { style: { display: 'grid', gap: '5px' } }, L.map(([n, t, c]) => h('div', { style: { background: c, color: '#fff', padding: '9px 14px', borderRadius: '10px', fontWeight: '800', cursor: 'pointer' }, onclick: () => { d.innerHTML = '<b>' + n + '</b> — ' + t; sfx('pop'); } }, n))), d);
  };

  /* ---- Topologies ---- */
  W.network = () => {
    const T = {
      Star: { desc: 'Every device connects to a central switch/hub. <b>+</b> One cable failure affects one device; easy to add devices. <b>−</b> The central device is a single point of failure.', nodes: () => { const n = [{ id: 'sw', type: 'box', x: 230, y: 120, w: 80, h: 40, text: 'Switch', fill: '#8b5cf655' }]; const e = []; [[60, 20], [230, 10], [400, 20], [60, 220], [230, 230], [400, 220]].forEach(([x, y], i) => { n.push({ id: 'p' + i, type: 'box', x, y, w: 80, h: 36, text: 'PC ' + (i + 1) }); e.push({ from: 'sw', to: 'p' + i, kind: 'line' }); }); return { n, e }; } },
      Bus: { desc: 'All devices share a single backbone cable. <b>+</b> Cheap, little cabling. <b>−</b> Backbone fault stops everything; collisions slow it down.', nodes: () => { const n = [{ id: 'bus', type: 'box', x: 30, y: 110, w: 480, h: 14, text: '', fill: '#4f8cff' }]; const e = []; [60, 190, 320, 440].forEach((x, i) => { n.push({ id: 'a' + i, type: 'box', x, y: 30, w: 70, h: 34, text: 'PC ' + (i + 1) }); e.push({ from: 'a' + i, to: 'bus', kind: 'line' }); n.push({ id: 'b' + i, type: 'box', x, y: 180, w: 70, h: 34, text: 'PC ' + (i + 5) }); e.push({ from: 'b' + i, to: 'bus', kind: 'line' }); }); return { n, e }; } },
      Ring: { desc: 'Each device connects to two neighbours forming a loop; data travels one way (token passing). <b>+</b> Orderly, no collisions. <b>−</b> One break can stop the ring (unless dual ring).', nodes: () => { const n = [], e = []; for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * Math.PI; n.push({ id: 'r' + i, type: 'box', x: 235 + 150 * Math.cos(a) - 35, y: 125 + 95 * Math.sin(a) - 17, w: 70, h: 34, text: 'PC ' + (i + 1) }); } for (let i = 0; i < 6; i++) e.push({ from: 'r' + i, to: 'r' + ((i + 1) % 6), kind: 'nav' }); return { n, e }; } },
      Mesh: { desc: 'Devices are interconnected with multiple paths. <b>+</b> Very reliable, redundant. <b>−</b> Expensive and complex to cable (n(n−1)/2 links in full mesh).', nodes: () => { const n = [], e = []; const pts = [[60, 20], [400, 20], [60, 210], [400, 210], [230, 115]]; pts.forEach(([x, y], i) => n.push({ id: 'm' + i, type: 'box', x, y, w: 80, h: 36, text: 'Node ' + (i + 1) })); for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) e.push({ from: 'm' + i, to: 'm' + j, kind: 'line' }); return { n, e }; } },
    }; let cur = 'Star'; const box = h('div'), d = h('div.callout'), tabs = h('div.tabs');
    function draw() { box.innerHTML = ''; const { n, e } = T[cur].nodes(); box.appendChild(Diagram.el({ w: 540, h: 270, nodes: n, edges: e })); d.innerHTML = T[cur].desc; $$('.tab', tabs).forEach(t => t.classList.toggle('on', t.textContent === cur)); }
    Object.keys(T).forEach(k => tabs.appendChild(h('button.tab', { onclick: () => { cur = k; draw(); } }, k))); draw();
    return wrap('🕸️ Network topologies', tabs, box, d);
  };

  /* ---- Caesar cipher ---- */
  W.cipher = () => {
    let shift = 3; const inp = h('input', { type: 'text', value: 'HELLO EISA', style: { fontFamily: 'var(--mono)' } }), out = h('div', { style: { fontFamily: 'var(--mono)', fontSize: '1.4rem', fontWeight: '800', margin: '10px 0', wordBreak: 'break-all' } }, '');
    const enc = (s, k) => s.replace(/[a-z]/gi, c => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode((c.charCodeAt(0) - b + k + 26) % 26 + b); });
    const draw = () => { out.textContent = enc(inp.value, shift); }; inp.addEventListener('input', draw); draw();
    return wrap('🔐 Caesar cipher (symmetric encryption, the tiny version)', inp, h('div.row', h('span', 'Shift key'), slider(0, 25, shift, v => { shift = v; draw(); }), h('b', { id: '' }, 'key')), out, h('div.callout.tip', 'Same key encrypts and decrypts (symmetric). Real encryption (AES) works on the same idea but is mathematically unbreakable by brute force. Asymmetric (RSA) uses a public key to encrypt and a private key to decrypt.'));
  };

  /* ---- Tiny machine learning ---- */
  W.ml = () => {
    const pts = [[1, 2], [2, 3.2], [3, 4.1], [4, 5.9], [5, 6.8]]; const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 420 260'); svg.style.cssText = 'width:100%;max-width:460px;background:var(--code-bg);border-radius:12px;cursor:crosshair'; const info = h('div.callout');
    function draw() {
      const n = pts.length, sx = pts.reduce((a, p) => a + p[0], 0), sy = pts.reduce((a, p) => a + p[1], 0), sxy = pts.reduce((a, p) => a + p[0] * p[1], 0), sxx = pts.reduce((a, p) => a + p[0] * p[0], 0);
      const m = n > 1 ? (n * sxy - sx * sy) / (n * sxx - sx * sx || 1) : 0, b = (sy - m * sx) / n; const X = x => 30 + x * 50, Y = y => 240 - y * 24;
      let s = `<line x1="30" y1="240" x2="410" y2="240" stroke="var(--line)"/><line x1="30" y1="10" x2="30" y2="240" stroke="var(--line)"/>`;
      if (n > 1) s += `<line x1="${X(0)}" y1="${Y(b)}" x2="${X(7)}" y2="${Y(m * 7 + b)}" stroke="var(--pink)" stroke-width="3"/>`;
      pts.forEach(p => { s += `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="6" fill="var(--blue)" stroke="#fff"/>`; }); svg.innerHTML = s;
      info.innerHTML = n > 1 ? `The model learned <b>y = ${m.toFixed(2)}x + ${b.toFixed(2)}</b> from ${n} data points. Prediction for x = 7 → <b class="term">${(m * 7 + b).toFixed(1)}</b>. Add or move points and the model re-learns: that is <b>supervised learning</b> (regression).` : 'Click to add data points.';
    }
    svg.addEventListener('click', e => { const r = svg.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width * 420 - 30) / 50, y = (240 - (e.clientY - r.top) / r.height * 260) / 24; if (x > 0 && x < 7.5 && y > 0) { pts.push([Number(x.toFixed(2)), Number(y.toFixed(2))]); draw(); sfx('pop'); } });
    draw();
    return wrap('🤖 Teach a machine (linear regression)', h('p.muted', 'Click on the chart to add training data. The pink line is the “model”.'), h('div.center', svg), info, h('button.btn.sm.ghost', { onclick: () => { pts.length = 0; draw(); } }, 'Clear data'));
  };

  /* ---- Design thinking stepper ---- */
  W.dtphases = () => {
    const P = [['😊 Empathise', 'Understand real users: interviews, observation, empathy maps, personas.', 'Example: shadow students trying to register for exams. They queue for hours.'], ['🎯 Define', 'Frame the problem as a point-of-view / “How might we…?” statement.', 'HMW make exam registration take under 5 minutes?'], ['💡 Ideate', 'Generate many ideas: brainstorming, SCAMPER, mind-maps, crazy 8s. Defer judgement.', 'Mobile app, QR check-in, auto-registration from enrolment…'], ['🛠️ Prototype', 'Build cheap, fast versions: paper sketches, wireframes, clickable mock-ups.', 'A 5-screen clickable wireframe of the QR flow.'], ['🧪 Test', 'Put the prototype in front of users, observe, listen, learn, then iterate.', 'Users loved QR but wanted SMS confirmation → loop back to Ideate.']]; let i = 0; const strip = h('div.row', { style: { gap: '6px' } }), msg = h('div.card.flat');
    function draw() { strip.innerHTML = ''; P.forEach((p, k) => strip.appendChild(h('button.btn.sm' + (k === i ? '' : '.ghost'), { onclick: () => { i = k; draw(); } }, p[0]))); msg.innerHTML = ''; msg.append(h('h3', P[i][0]), h('p', P[i][1]), h('div.callout.tip', P[i][2])); }
    draw(); return wrap('🎨 Design Thinking – 5 phases (non-linear!)', strip, msg);
  };

  /* ---- Software process models ---- */
  W.sdlc = () => {
    const M = {
      Waterfall: { d: 'Linear: each phase finishes before the next starts. <b>Best:</b> stable, well-understood requirements. <b>Weak:</b> late testing, costly change, little client feedback.', g: () => { const names = ['Requirements', 'Design', 'Coding', 'Testing', 'Deployment', 'Maintenance']; const n = names.map((t, i) => ({ id: 'w' + i, type: 'box', x: 10 + i * 78, y: 12 + i * 34, w: 120, h: 34, text: t, fill: ['#4f8cff44', '#8b5cf644', '#a855f744', '#f472b644', '#2dd4a044', '#38bdf844'][i] })); const e = names.slice(1).map((_, i) => ({ from: 'w' + i, to: 'w' + (i + 1), kind: 'flow', via: [[70 + i * 78, 29 + (i + 1) * 34 + 17]] })); return { w: 560, h: 240, nodes: n, edges: [] .concat(e.map((x, i) => ({ from: x.from, to: x.to, kind: 'flow' }))) }; } },
      'V-Model': { d: 'Every development phase is paired with a testing phase (verification on the left, validation on the right). Test planning starts at requirements. <b>Best:</b> safety-critical systems.', g: () => { const L = ['Requirements', 'System design', 'Architecture', 'Module design'], Rr = ['Acceptance test', 'System test', 'Integration test', 'Unit test']; const n = [{ id: 'cd', type: 'box', x: 220, y: 200, w: 120, h: 32, text: 'Coding', fill: '#f472b644' }], e = []; L.forEach((t, i) => { n.push({ id: 'l' + i, type: 'box', x: 10 + i * 60, y: 10 + i * 46, w: 130, h: 32, text: t, fill: '#4f8cff44' }); n.push({ id: 'r' + i, type: 'box', x: 420 - i * 60, y: 10 + i * 46, w: 130, h: 32, text: Rr[i], fill: '#2dd4a044' }); e.push({ from: 'l' + i, to: 'r' + i, kind: 'dash' }); if (i) { e.push({ from: 'l' + (i - 1), to: 'l' + i, kind: 'flow' }); e.push({ from: 'r' + i, to: 'r' + (i - 1), kind: 'flow' }); } }); e.push({ from: 'l3', to: 'cd', kind: 'flow' }); e.push({ from: 'cd', to: 'r3', kind: 'flow' }); return { w: 560, h: 250, nodes: n, edges: e }; } },
      Agile: { d: 'Short iterations (sprints) deliver working software; requirements evolve; constant customer collaboration. <b>Manifesto:</b> individuals & interactions, working software, customer collaboration, responding to change.', g: () => { const names = ['Plan', 'Design', 'Develop', 'Test', 'Review', 'Release']; const n = names.map((t, i) => { const a = i / 6 * 2 * Math.PI - Math.PI / 2; return { id: 'a' + i, type: 'action', x: 230 + 150 * Math.cos(a) - 50, y: 115 + 90 * Math.sin(a) - 17, w: 100, h: 34, text: t, fill: ['#4f8cff44', '#8b5cf644', '#a855f744', '#f472b644', '#2dd4a044', '#38bdf844'][i] }; }); const e = names.map((_, i) => ({ from: 'a' + i, to: 'a' + ((i + 1) % 6), kind: 'flow' })); n.push({ id: 'c', type: 'text', x: 230, y: 118, lines: ['Sprint', '1–4 weeks'], anchor: 'middle' }); return { w: 560, h: 240, nodes: n, edges: e }; } },
      Spiral: { d: 'Risk-driven: each loop = plan → risk analysis → build → evaluate. Great for large, risky, evolving projects; costly and needs risk expertise.', g: () => ({ w: 560, h: 250, nodes: [{ id: 'q1', type: 'box', x: 300, y: 10, w: 220, h: 60, text: 'Determine objectives', fill: '#4f8cff44' }, { id: 'q2', type: 'box', x: 300, y: 130, w: 220, h: 60, text: 'Identify & resolve risks', fill: '#8b5cf644' }, { id: 'q3', type: 'box', x: 40, y: 130, w: 220, h: 60, text: 'Develop & test', fill: '#2dd4a044' }, { id: 'q4', type: 'box', x: 40, y: 10, w: 220, h: 60, text: 'Plan next iteration', fill: '#f472b644' }], edges: [{ from: 'q1', to: 'q2', kind: 'flow' }, { from: 'q2', to: 'q3', kind: 'flow' }, { from: 'q3', to: 'q4', kind: 'flow' }, { from: 'q4', to: 'q1', kind: 'flow' }] }) },
      Prototype: { d: 'Build a quick throw-away or evolving prototype, get feedback, refine. Reduces requirement misunderstandings; risk of scope creep and poor architecture.', g: () => { const names = ['Gather basics', 'Quick design', 'Build prototype', 'Customer evaluates', 'Refine']; const n = names.map((t, i) => ({ id: 'p' + i, type: 'action', x: 10 + i * 108, y: 90, w: 100, h: 44, text: t, fill: ['#4f8cff44', '#8b5cf644', '#f472b644', '#2dd4a044', '#38bdf844'][i] })); const e = names.slice(1).map((_, i) => ({ from: 'p' + i, to: 'p' + (i + 1), kind: 'flow' })); e.push({ from: 'p4', to: 'p2', kind: 'flow', via: [[472, 190], [270, 190]], label: 'iterate' }); return { w: 560, h: 220, nodes: n, edges: e }; } },
    }; let cur = 'Waterfall'; const box = h('div'), d = h('div.callout'), tabs = h('div.tabs');
    function draw() { box.innerHTML = ''; box.appendChild(Diagram.el(M[cur].g())); d.innerHTML = M[cur].d; $$('.tab', tabs).forEach(t => t.classList.toggle('on', t.textContent === cur)); }
    Object.keys(M).forEach(k => tabs.appendChild(h('button.tab', { onclick: () => { cur = k; draw(); } }, k))); draw();
    return wrap('🔄 Software development models', tabs, box, d);
  };

  function mount(name, opts) { const f = W[name]; return f ? f(opts || {}) : h('div.callout.warn', 'Missing widget: ' + name); }
  return { mount, names: Object.keys(W) };
})();
