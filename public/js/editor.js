'use strict';
/* Syntax-highlighting code editor (textarea over a highlighted <pre>) */
const JS_KW = 'const let var function return if else for while do switch case break continue new class extends super this typeof instanceof try catch finally throw async await import export default of in null undefined true false static get set yield delete void';
const SQL_KW = 'select from where group by having order limit offset insert into values update set delete create table drop alter add primary key foreign references not null unique default check autoincrement integer int text varchar real numeric date boolean and or in like between is distinct as join inner left right outer full cross on union all case when then else end exists asc desc count sum avg min max index view begin commit rollback transaction constraint';
const PSEUDO_KW = 'FUNCTION END IF THEN ELSE ELSEIF FOR EACH IN TO WHILE DO REPEAT UNTIL RETURN PRINT INPUT SET CALL DECLARE AND OR NOT BEGIN PROCEDURE CASE OF STEP INTEGER STRING BOOLEAN REAL ENDIF ENDWHILE ENDFOR';
const kwSet = s => new Set(s.split(/\s+/));
const KW = { js: kwSet(JS_KW), sql: kwSet(SQL_KW), pseudo: kwSet(PSEUDO_KW) };

function highlight(code, lang) {
  const E = s => esc(s);
  if (lang === 'text' || !lang) return E(code);
  let re, cls;
  if (lang === 'js') re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)/g;
  else if (lang === 'css') re = /(\/\*[\s\S]*?\*\/)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*")|(#[0-9a-fA-F]{3,8}\b|-?\d*\.?\d+(?:px|em|rem|%|vh|vw|s|ms|deg|fr)?\b)|([a-z-]+)(?=\s*:)|([.#]?[A-Za-z][\w-]*)(?=[^{}]*\{)/g;
  else if (lang === 'html') re = /(<!--[\s\S]*?-->)|("(?:[^"\n])*"|'(?:[^'\n])*')|(<\/?[A-Za-z][\w-]*)|([A-Za-z-]+)(?==)/g;
  else if (lang === 'sql') re = /(--[^\n]*)|('(?:''|[^'])*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]+)(?=\s*\()|([A-Za-z_][\w]*)/g;
  else if (lang === 'pseudo') re = /(\/\/[^\n]*|#[^\n]*)|("(?:[^"\n])*"|'(?:[^'\n])*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]+)(?=\s*\()|([A-Za-z_][\w]*)/g;
  else return E(code);
  let out = '', last = 0, m;
  while ((m = re.exec(code))) {
    out += E(code.slice(last, m.index)); last = re.lastIndex;
    const t = m[0];
    if (lang === 'html') {
      if (m[1]) cls = 'com'; else if (m[2]) cls = 'str'; else if (m[3]) cls = 'tag'; else cls = 'attr';
    } else if (lang === 'css') {
      if (m[1]) cls = 'com'; else if (m[2]) cls = 'str'; else if (m[3]) cls = 'num'; else if (m[4]) cls = 'attr'; else cls = 'tag';
    } else {
      if (m[1]) cls = 'com'; else if (m[2]) cls = 'str'; else if (m[3]) cls = 'num'; else if (m[4]) cls = (KW[lang].has(lang === 'sql' ? t.toLowerCase() : t) ? 'kw' : 'fn');
      else cls = KW[lang].has(lang === 'sql' ? t.toLowerCase() : t) ? 'kw' : null;
    }
    out += cls ? `<span class="tk-${cls}">${E(t)}</span>` : E(t);
  }
  return out + E(code.slice(last));
}

function CodeEditor({ value = '', lang = 'js', label = '', onChange, onRun, rows = 9, readOnly = false } = {}) {
  const ta = h('textarea', { spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', wrap: 'off', 'aria-label': label || 'code editor' });
  ta.value = value; if (readOnly) ta.readOnly = true;
  const pre = h('pre', { 'aria-hidden': 'true' });
  const gut = h('div.gutter');
  const body = h('div.ebody', { style: { height: (rows * 21.5 + 24) + 'px' } }, gut, pre, ta);
  const el = h('div.editor', label ? h('div.eh', h('span', label), h('span', lang.toUpperCase())) : null, body);
  function sync() {
    const v = ta.value;
    pre.innerHTML = highlight(v, lang) + '\n';
    const n = v.split('\n').length; let g = ''; for (let i = 1; i <= n; i++) g += i + '\n'; gut.textContent = g;
    pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; gut.scrollTop = ta.scrollTop;
  }
  ta.addEventListener('input', () => { sync(); if (onChange) onChange(ta.value); });
  ta.addEventListener('scroll', () => { pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; gut.scrollTop = ta.scrollTop; });
  ta.addEventListener('keydown', e => {
    if (e.key === 'Tab') {
      e.preventDefault(); const s = ta.selectionStart, en = ta.selectionEnd;
      ta.setRangeText('  ', s, en, 'end'); ta.dispatchEvent(new Event('input'));
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && onRun) { e.preventDefault(); onRun(); }
    else if (e.key === 'Enter') {
      const s = ta.selectionStart, before = ta.value.slice(0, s), line = before.slice(before.lastIndexOf('\n') + 1);
      let indent = (line.match(/^\s*/) || [''])[0];
      if (/[{(\[]\s*$/.test(line)) indent += '  ';
      e.preventDefault(); ta.setRangeText('\n' + indent, s, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input'));
    }
  });
  sync();
  return {
    el, ta, focus: () => ta.focus(),
    get value() { return ta.value; },
    set value(v) { ta.value = v; sync(); if (onChange) onChange(v); },
  };
}
