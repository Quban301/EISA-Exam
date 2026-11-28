'use strict';
/* UI toolkit: DOM helper, api, toasts, modal, confetti, sounds, shared state */

const S = { user: null, modules: [], state: null, config: null, plan: [], badgeCatalog: [], mockPapers: [] };

function h(tag, attrs, ...kids) {
  let m = String(tag).match(/^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i);
  const el = document.createElement((m && m[1]) || 'div');
  if (m && m[2]) m[2].replace(/([.#])([\w-]+)/g, (_, t, n) => { if (t === '.') el.classList.add(n); else el.id = n; });
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'html') el.innerHTML = v;
      else if (k === 'class') v.split(' ').filter(Boolean).forEach(c => el.classList.add(c));
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (v === true) el.setAttribute(k, k === 'draggable' ? 'true' : ''); // draggable="" would NOT be draggable
      else el.setAttribute(k, v);
    }
  }
  const add = k => {
    if (k == null || k === false) return;
    if (Array.isArray(k)) k.forEach(add);
    else el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
  };
  kids.forEach(add);
  return el;
}
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fmtTime = s => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0'); };
const fmtDate = iso => iso ? new Date(iso).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-';
const ago = iso => { if (!iso) return 'never'; const s = (Date.now() - new Date(iso)) / 1000; if (s < 90) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago'; return Math.round(s / 86400) + ' d ago'; };

// On Cloudflare the slow part of password protection happens here, in the browser (see lib/auth.js).
let deriveMode = null;
const derives = () => deriveMode || (deriveMode = fetch('/api/mode').then(r => (r.ok ? r.json() : {})).then(m => !!m.derive).catch(() => { deriveMode = null; return false; }));
async function protect(path, body) {
  const login = path === '/api/login', create = path === '/api/admin/users', reset = /^\/api\/admin\/users\/[\w-]+\/password$/.test(path);
  if (!body || !(login || create || reset) || !(await derives())) return body;
  const password = String(body.password || ''), username = String(body.username || '').trim().toLowerCase();
  if (!login && password.length < 6) throw new Error('Password must be at least 6 characters');
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('eisa-ready|' + username), iterations: 210000 }, base, 256);
  return Object.assign({}, body, { password: 'k1:' + [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('') });
}

async function api(method, path, body) {
  body = await protect(path, body);
  const r = await fetch(path, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  let data = {}; try { data = await r.json(); } catch (e) { /* empty */ }
  if (!r.ok) {
    if (r.status === 401 && path !== '/api/login' && window.App) App.showLogin();
    const err = new Error(data.error || 'Request failed (' + r.status + ')'); err.status = r.status; throw err;
  }
  return data;
}

/* ---------- toasts / modal ---------- */
function toast(msg, kind = '', ms = 3200) {
  const t = h('div.toast' + (kind ? '.' + kind : ''), typeof msg === 'string' ? msg : msg);
  $('#toasts').appendChild(t);
  setTimeout(() => { t.style.transition = '.3s'; t.style.opacity = 0; setTimeout(() => t.remove(), 300); }, ms);
}
function modal(content, { onClose, wide } = {}) {
  const bg = h('div.modal-bg', { onclick: e => { if (e.target === bg) close(); } });
  const box = h('div.modal', { style: wide ? { maxWidth: '900px' } : {} }, content);
  bg.appendChild(box); document.body.appendChild(bg);
  function close() { bg.remove(); if (onClose) onClose(); }
  return { close, box };
}
function confirmBox(title, text, yes = 'Yes', no = 'Cancel') {
  return new Promise(res => {
    const m = modal(h('div', h('h3', title), h('p.muted', text), h('div.row', { style: { marginTop: '16px', justifyContent: 'flex-end' } },
      h('button.btn.ghost', { onclick: () => { res(false); m.close(); } }, no),
      h('button.btn', { onclick: () => { res(true); m.close(); } }, yes))), { onClose: () => res(false) });
  });
}

/* ---------- sounds: recorded files from public/audio when present, synth blips otherwise ---------- */
let audioCtx = null;
const sfxState = { on: (() => { try { return localStorage.getItem('sfx') !== 'off'; } catch (e) { return true; } })() };
const sounds = { files: {}, cache: {}, last: {} };
fetch('/audio/manifest.json').then(r => r.json()).then(m => {
  sounds.files = m;
  Object.values(m).flat().forEach(u => { const a = new Audio(u); a.preload = 'auto'; sounds.cache[u] = a; });
}).catch(() => { /* keep the synth */ });
// plays a random file of that kind, never the same one twice in a row
function playFile(kind) {
  const group = kind === 'pop' || kind === 'tick' ? 'click' : kind;
  const list = sounds.files[group] || [];
  if (!list.length) return false;
  const choices = list.length > 1 ? list.filter(u => u !== sounds.last[group]) : list;
  const url = choices[Math.floor(Math.random() * choices.length)];
  sounds.last[group] = url;
  const a = sounds.cache[url].cloneNode();
  a.volume = { click: .35, good: .55, bad: .45, win: .6 }[group] || .5;
  a.play().catch(() => { /* blocked until the first click, or format not supported */ });
  return true;
}
function sfx(kind) {
  if (!sfxState.on || playFile(kind)) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const seq = { good: [[660, .08], [880, .12]], bad: [[220, .16]], win: [[523, .1], [659, .1], [784, .1], [1046, .22]], tick: [[500, .04]], pop: [[720, .05]] }[kind] || [];
    let t = audioCtx.currentTime;
    seq.forEach(([f, d]) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = kind === 'bad' ? 'sawtooth' : 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g).connect(audioCtx.destination); o.start(t); o.stop(t + d + .02); t += d;
    });
  } catch (e) { /* audio blocked */ }
}

/* ---------- confetti ---------- */
function confetti(n = 140) {
  const cv = $('#confetti'); const ctx = cv.getContext('2d');
  cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#4f8cff', '#8b5cf6', '#f472b6', '#2dd4a0', '#9bbcff', '#bda4ff', '#ffadd5', '#93f0d1'];
  const ps = Array.from({ length: n }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * .5, vx: (Math.random() - .5) * 4, vy: 2 + Math.random() * 5, s: 5 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: cols[Math.floor(Math.random() * cols.length)] }));
  let f = 0;
  (function loop() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    ps.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .04; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); });
    if (++f < 220) requestAnimationFrame(loop); else ctx.clearRect(0, 0, cv.width, cv.height);
  })();
}

/* ---------- small visual helpers ---------- */
function ring(pct, size = 64, color = 'var(--green)', label) {
  const r = size / 2 - 6, c = 2 * Math.PI * r, p = clamp(pct, 0, 100);
  const el = h('div.ring', { style: { width: size + 'px', height: size + 'px' } });
  el.innerHTML = `<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--card2)" stroke-width="7"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p / 100)}" style="transition:stroke-dashoffset .8s"/></svg><b>${label != null ? label : Math.round(p) + '%'}</b>`;
  el.firstChild.nextSibling.style.fontSize = (size / 4.2) + 'px';
  return el;
}
const bar = (pct, cls = '') => h('div.bar' + (cls ? '.' + cls : ''), h('i', { style: { width: clamp(pct, 0, 100) + '%' } }));
const modOf = id => S.modules.find(m => m.id === id);
const statOf = id => S.state.status.find(s => s.id === id);
const levelProgress = xp => { const lv = Math.floor(Math.sqrt(xp / 120)) + 1; const lo = 120 * (lv - 1) ** 2, hi = 120 * lv ** 2; return { lv, pct: 100 * (xp - lo) / (hi - lo), toNext: hi - xp }; };

/* ---------- progress reporting ---------- */
async function track(type, data = {}) {
  try {
    const r = await api('POST', '/api/event', Object.assign({ type }, data));
    if (S.state) { S.state.xp = r.xp; S.state.level = r.level; }
    if (r.xpGain) toast('+' + r.xpGain + ' XP ⚡', 'good', 1800);
    (r.badges || []).forEach(b => { toast(h('div', h('b', b.emoji + ' Badge unlocked: ' + b.name), h('div.muted', b.desc)), 'badge-t', 5000); confetti(80); sfx('win'); });
    if (window.App && App.updateTopbar) App.updateTopbar();
    return r;
  } catch (e) { return {}; }
}
async function refreshState() { S.state = await api('GET', '/api/state'); if (window.App && App.updateTopbar) App.updateTopbar(); return S.state; }

/* active-time heartbeat for the admin dashboard */
let lastAct = Date.now();
['mousemove', 'keydown', 'click', 'scroll', 'touchstart'].forEach(ev => addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true }));
setInterval(() => { if (S.user && !document.hidden && Date.now() - lastAct < 60000) api('POST', '/api/event', { type: 'ping', secs: 30 }).catch(() => {}); }, 30000);

/* run user code in a sandboxed iframe (no same-origin => cannot touch the app or cookies) */
const EXPECT_SRC = String.raw`function mkExpect(v){function fail(m){throw new Error(m)}var j=function(x){try{return JSON.stringify(x)}catch(e){return String(x)}};var eq=function(a,b){return j(a)===j(b)};
 var api={toBe:function(b){if(!Object.is(v,b))fail('Expected '+j(b)+' but got '+j(v))},toEqual:function(b){if(!eq(v,b))fail('Expected '+j(b)+' but got '+j(v))},toBeTruthy:function(){if(!v)fail('Expected truthy but got '+j(v))},toBeFalsy:function(){if(v)fail('Expected falsy but got '+j(v))},toBeGreaterThan:function(b){if(!(v>b))fail('Expected '+j(v)+' > '+j(b))},toBeLessThan:function(b){if(!(v<b))fail('Expected '+j(v)+' < '+j(b))},toBeCloseTo:function(b,d){if(Math.abs(v-b)>Math.pow(10,-(d==null?2:d))/2)fail('Expected '+j(v)+' ≈ '+j(b))},toContain:function(b){if(!(v&&v.indexOf&&v.indexOf(b)>=0))fail('Expected '+j(v)+' to contain '+j(b))},toBeNull:function(){if(v!==null)fail('Expected null but got '+j(v))},toBeUndefined:function(){if(v!==undefined)fail('Expected undefined but got '+j(v))},toThrow:function(){var t=false;try{v()}catch(e){t=true}if(!t)fail('Expected function to throw')}};
 api.not={toBe:function(b){if(Object.is(v,b))fail('Expected not '+j(b))},toEqual:function(b){if(eq(v,b))fail('Expected not '+j(b))},toThrow:function(){var t=false;try{v()}catch(e){t=true}if(t)fail('Expected function not to throw')}};return api}`;

const HARNESS = `<script>(function(){var send=function(m){parent.postMessage(m,'*')};
['log','warn','error','info'].forEach(function(k){var o=console[k];console[k]=function(){var a=[].slice.call(arguments).map(function(x){try{return typeof x==='object'?JSON.stringify(x):String(x)}catch(e){return String(x)}});send({t:'console',k:k,a:a});try{o.apply(console,arguments)}catch(e){}}});
window.addEventListener('error',function(e){send({t:'console',k:'error',a:[(e.message||'Error')+(e.lineno?' (line '+e.lineno+')':'')]})});
window.addEventListener('unhandledrejection',function(e){send({t:'console',k:'error',a:['Unhandled promise rejection: '+(e.reason&&e.reason.message||e.reason)]})});
var __res=[];
${EXPECT_SRC}
window.addEventListener('message',function(e){var d=e.data;if(!d)return;
 if(d.t==='checks'){var res=d.checks.map(function(c){try{return !!(new Function('return ('+c+')')())}catch(err){return false}});send({t:'checks',res:res,id:d.id})}
 if(d.t==='unit'){var out=[];var test=function(n,f){try{f();out.push({n:n,ok:true})}catch(er){out.push({n:n,ok:false,e:String(er.message||er)})}};
  try{new Function('test','expect',d.impl+'\\n;'+d.tests)(test,mkExpect)}catch(er){out.push({n:'(your test file)',ok:false,e:String(er.message||er)})}
  send({t:'unit',id:d.id,out:out})}
});window.addEventListener('load',function(){send({t:'loaded'})});})();<\/script>`;

function buildSandboxDoc({ html = '', css = '', js = '' }) {
  const safeJs = String(js).replace(/<\/script/gi, '<\\/script');
  const hasDoc = /<html|<body/i.test(html);
  if (hasDoc) {
    return HARNESS + html.replace(/<\/head>/i, `<style>${css}</style></head>`).replace(/<\/body>/i, `<script>${safeJs}<\/script></body>`);
  }
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font-family:system-ui,sans-serif;margin:12px}${css}</style>${HARNESS}</head><body>${html}<script>${safeJs}<\/script></body></html>`;
}

/* a reusable sandbox runner: returns {frame, load(doc), runChecks(list), runUnit(impl,tests), onConsole} */
function makeSandbox(minH = 250) {
  const frame = h('iframe', { sandbox: 'allow-scripts allow-modals', title: 'preview', style: { minHeight: minH + 'px' } });
  const waiters = {}; let seq = 0; const api2 = { frame, onConsole: null, onLoaded: null };
  addEventListener('message', e => {
    if (e.source !== frame.contentWindow) return; const d = e.data || {};
    if (d.t === 'console' && api2.onConsole) api2.onConsole(d);
    else if (d.t === 'loaded' && api2.onLoaded) api2.onLoaded();
    else if ((d.t === 'checks' || d.t === 'unit') && waiters[d.id]) { waiters[d.id](d); delete waiters[d.id]; }
  });
  api2.load = doc => new Promise(res => { api2.onLoaded = () => { api2.onLoaded = null; res(); }; frame.srcdoc = doc; setTimeout(res, 1500); });
  const ask = (msg, ms = 4000) => new Promise(res => { const id = ++seq; waiters[id] = res; frame.contentWindow.postMessage(Object.assign({ id }, msg), '*'); setTimeout(() => { if (waiters[id]) { delete waiters[id]; res(null); } }, ms); });
  api2.runChecks = async checks => { const r = await ask({ t: 'checks', checks }); return r ? r.res : checks.map(() => false); };
  api2.runUnit = async (impl, tests) => { const r = await ask({ t: 'unit', impl, tests }, 6000); return r ? r.out : [{ n: 'timeout', ok: false, e: 'Test run timed out (infinite loop?)' }]; };
  return api2;
}

/* Pure-JS runner in a Web Worker: safe against infinite loops (terminated after a timeout) and has no network. */
const WORKER_SRC = `
${EXPECT_SRC}
['fetch','XMLHttpRequest','WebSocket','importScripts','indexedDB','caches'].forEach(function(k){try{self[k]=undefined}catch(e){}});
var post=self.postMessage.bind(self);
['log','warn','error','info'].forEach(function(k){console[k]=function(){var a=[].slice.call(arguments).map(function(x){try{return typeof x==='object'?JSON.stringify(x):String(x)}catch(e){return String(x)}});post({t:'console',k:k,a:a})}});
self.onmessage=function(e){var d=e.data;
 if(d.t==='js'){
  var res=[],err=null;
  try{var src=d.code+'\\n;return ['+d.tests.map(function(t){return '(function(){try{return !!('+t+')}catch(e){return false}})()'}).join(',')+'];';res=new Function(src)()}catch(er){err=String(er&&er.message||er);res=d.tests.map(function(){return false})}
  post({t:'done',res:res,err:err})}
 if(d.t==='unit'){var out=[];var test=function(n,f){try{f();out.push({n:n,ok:true})}catch(er){out.push({n:n,ok:false,e:String(er.message||er)})}};
  try{new Function('test','expect',d.impl+'\\n;'+d.tests)(test,mkExpect)}catch(er){out.push({n:'(your test file)',ok:false,e:String(er.message||er)})}
  post({t:'done',out:out})}
};`;
function runInWorker(msg, onConsole, timeout = 3500) {
  return new Promise(resolve => {
    const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
    const w = new Worker(url);
    const finish = r => { clearTimeout(timer); w.terminate(); URL.revokeObjectURL(url); resolve(r); };
    const timer = setTimeout(() => finish({ timeout: true, res: (msg.tests || []).map ? (msg.tests || []).map(() => false) : [], out: [{ n: 'timeout', ok: false, e: 'Timed out - is there an infinite loop?' }], err: 'Timed out after ' + (timeout / 1000) + 's - is there an infinite loop?' }), timeout);
    w.onmessage = e => { const d = e.data; if (d.t === 'console') { if (onConsole) onConsole(d); } else finish(d); };
    w.onerror = e => finish({ res: (msg.tests || []).map(() => false), out: [{ n: 'error', ok: false, e: e.message }], err: e.message });
    w.postMessage(msg);
  });
}
