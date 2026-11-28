'use strict';
/* Git terminal simulator: practise clone / branch / add / commit / push exactly as the EISA practical asks. */
Labs.kinds.git = (spec, ctx) => {
  const url = spec.remoteUrl || 'https://github.com/engineer264/slms-nexus-starter.git';
  const repoName = url.replace(/\.git$/, '').split('/').pop();
  const startFiles = Object.assign({ 'README.md': '# Project\n', 'app.js': 'console.log("hello");\n' }, spec.files || {});
  let id = 0; const nid = () => 'c' + (++id) + Math.random().toString(16).slice(2, 5);
  const S = { commits: {}, remoteHeads: {}, heads: {}, cloned: false, inRepo: false, branch: 'main', work: {}, index: {}, upstream: {}, cmds: [], pushed: new Set(), made: [], log: [] };
  const c0 = { id: 'c0init', msg: 'Initial commit', files: { ...startFiles }, parent: null }; S.commits[c0.id] = c0; S.remoteHeads.main = c0.id;
  const out = h('div.term-box'); let st = { frac: 0, pass: false };
  const say = (t, cls) => out.appendChild(h('div' + (cls ? '.' + cls : ''), t)); const err = t => say(t, 'er');
  const prompt = () => S.inRepo ? `~/${repoName} (${S.branch})$ ` : '~$ ';
  const headId = () => S.heads[S.branch], head = () => S.commits[headId()];
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const ancestors = cid => { const l = []; while (cid) { l.push(cid); cid = S.commits[cid].parent; } return l; };
  const tokens = line => { const t = []; line.replace(/"([^"]*)"|'([^']*)'|(\S+)/g, (_, a, b, c) => { t.push(a != null ? a : b != null ? b : c); return ''; }); return t; };
  function state() {
    const hs = S.cloned ? head().files : {};
    const changed = []; Object.keys({ ...S.work, ...hs }).forEach(f => { if (S.work[f] !== hs[f]) changed.push(f); });
    const mine = S.made.filter(m => m.branch === S.branch);
    return { cloned: S.cloned, inRepo: S.inRepo, branch: S.branch, branches: Object.keys(S.heads), commits: S.made, commitsOnBranch: mine.length, clean: !changed.length && same(S.index, hs),
      changed, pushed: [...S.pushed], pushedBranch: S.pushed.has(S.branch), remoteBranches: Object.keys(S.remoteHeads), cmds: S.cmds, lastMsg: S.made.length ? S.made[S.made.length - 1].msg : '',
      staged: Object.keys(S.index).filter(f => S.index[f] !== hs[f]), newBranchPushed: [...S.pushed].some(b => b !== 'main') };
  }
  const goals = spec.goals || [];
  const goalBox = h('ul.checks');
  function renderGoals() {
    const s = state(); goalBox.innerHTML = '';
    const res = goals.map(g => { try { return !!new Function('s', 'return (' + g.js + ')')(s); } catch (e) { return false; } });
    goals.forEach((g, i) => goalBox.appendChild(h('li' + (res[i] ? '.ok' : ''), h('span.dot', res[i] ? '✅' : '⬜'), g.label)));
    const ok = res.filter(Boolean).length;
    Labs.finish(ctx, st, { frac: goals.length ? ok / goals.length : 1, answer: S.log.join('\n'), detail: ok + '/' + goals.length + ' goals' });
    return st;
  }
  const needRepo = () => { if (!S.inRepo) { err('fatal: not a git repository (or any of the parent directories): .git'); return false; } return true; };
  function statusText() {
    const hs = head().files, lines = [`On branch ${S.branch}`];
    const staged = Object.keys({ ...S.index, ...hs }).filter(f => S.index[f] !== hs[f]);
    const unstaged = Object.keys({ ...S.work, ...S.index }).filter(f => f in S.index && S.work[f] !== S.index[f]);
    const untracked = Object.keys(S.work).filter(f => !(f in S.index) && !(f in hs));
    if (S.upstream[S.branch] && S.remoteHeads[S.branch]) { const ahead = ancestors(headId()).indexOf(S.remoteHeads[S.branch]); lines.push(ahead > 0 ? `Your branch is ahead of 'origin/${S.branch}' by ${ahead} commit(s).` : `Your branch is up to date with 'origin/${S.branch}'.`); }
    if (staged.length) { lines.push('Changes to be committed:'); staged.forEach(f => lines.push(`        ${f in S.index ? (f in hs ? 'modified:   ' : 'new file:   ') : 'deleted:    '}${f}`)); }
    if (unstaged.length) { lines.push('Changes not staged for commit:'); unstaged.forEach(f => lines.push(`        modified:   ${f}`)); }
    if (untracked.length) { lines.push('Untracked files:'); untracked.forEach(f => lines.push(`        ${f}`)); }
    if (!staged.length && !unstaged.length && !untracked.length) lines.push('nothing to commit, working tree clean');
    return lines.join('\n');
  }
  function run(line) {
    S.log.push(prompt() + line); say(prompt() + line, 'p'); line = line.trim(); if (!line) return;
    S.cmds.push(line.replace(/\s+/g, ' '));
    const t = tokens(line);
    const cmd = t[0];
    if (cmd === 'clear') { out.innerHTML = ''; return; }
    if (cmd === 'help') { say('Try: git clone <url> · cd <folder> · ls · cat <file> · echo "text" >> <file> · git status · git branch · git checkout -b <name> · git add . · git commit -m "msg" · git push -u origin <branch> · git log --oneline · git diff · git merge <branch> · git pull', 'di'); return; }
    if (cmd === 'pwd') { say(S.inRepo ? `/home/learner/${repoName}` : '/home/learner'); return; }
    if (cmd === 'ls') { if (S.inRepo) say(Object.keys(S.work).sort().join('  ') || '(empty)'); else say(S.cloned ? repoName : ''); return; }
    if (cmd === 'cd') { const d = t[1] || '~'; if (d === repoName && S.cloned) S.inRepo = true; else if (d === '..' || d === '~' || d === '/') S.inRepo = false; else err(`bash: cd: ${d}: No such file or directory`); return; }
    if (cmd === 'cat') { if (!S.inRepo) return err('cat: no such file'); if (t[1] in S.work) say(S.work[t[1]].replace(/\n$/, '')); else err(`cat: ${t[1]}: No such file or directory`); return; }
    if (cmd === 'touch') { if (!S.inRepo) return err('Open the project folder first (cd ' + repoName + ')'); if (!(t[1] in S.work)) S.work[t[1]] = ''; return; }
    if (cmd === 'rm') { if (!S.inRepo) return err('Open the project folder first'); if (t[1] in S.work) delete S.work[t[1]]; else err(`rm: cannot remove '${t[1]}': No such file or directory`); return; }
    if (cmd === 'echo') {
      const m = line.match(/^echo\s+(.*?)\s*(>>|>)\s*(\S+)\s*$/);
      if (!m) { say(t.slice(1).join(' ')); return; }
      if (!S.inRepo) return err('Open the project folder first (cd ' + repoName + ')');
      const text = tokens(m[1]).join(' '); S.work[m[3]] = m[2] === '>>' ? (S.work[m[3]] || '') + text + '\n' : text + '\n'; return;
    }
    if (['nano', 'vim', 'code', 'notepad'].includes(cmd)) { say('(Simulated terminal) Change files with:  echo "your text" >> ' + (t[1] || 'file.txt'), 'di'); return; }
    if (cmd !== 'git') { err(`bash: ${cmd}: command not found`); return; }
    const sub = t[1], a = t.slice(2);
    if (sub === 'config') { say(''); return; }
    if (sub === 'clone') {
      if (!a[0]) return err('fatal: You must specify a repository to clone.');
      if (a[0].replace(/\.git$/, '') !== url.replace(/\.git$/, '')) return err(`fatal: repository '${a[0]}' not found`);
      if (S.cloned) return err(`fatal: destination path '${repoName}' already exists and is not an empty directory.`);
      S.cloned = true; S.heads.main = 'c0init'; S.work = { ...startFiles }; S.index = { ...startFiles }; S.upstream.main = true;
      say(`Cloning into '${repoName}'...\nremote: Enumerating objects: 12, done.\nremote: Total 12 (delta 2), reused 12 (delta 2)\nReceiving objects: 100% (12/12), done.`); return;
    }
    if (!needRepo()) return;
    if (sub === 'status') { say(statusText()); return; }
    if (sub === 'branch') {
      if (!a.length || a[0] === '-a') { say(Object.keys(S.heads).map(b => (b === S.branch ? '* ' : '  ') + b).join('\n')); return; }
      if (a[0] === '-d' || a[0] === '-D') { if (a[1] === S.branch) return err(`error: Cannot delete branch '${a[1]}' checked out`); delete S.heads[a[1]]; say(`Deleted branch ${a[1]}.`); return; }
      if (S.heads[a[0]]) return err(`fatal: a branch named '${a[0]}' already exists`);
      S.heads[a[0]] = headId(); return;
    }
    if (sub === 'checkout' || sub === 'switch') {
      let create = false, name = a[0];
      if (a[0] === '-b' || a[0] === '-c') { create = true; name = a[1]; }
      if (!name) return err('fatal: missing branch name');
      if (create) { if (S.heads[name]) return err(`fatal: a branch named '${name}' already exists`); S.heads[name] = headId(); S.branch = name; say(`Switched to a new branch '${name}'`); return; }
      if (!S.heads[name]) return err(`error: pathspec '${name}' did not match any file(s) known to git`);
      const dirty = Object.keys({ ...S.work, ...head().files }).some(f => S.work[f] !== head().files[f]);
      S.branch = name; if (!dirty) { S.work = { ...head().files }; S.index = { ...head().files }; } say(`Switched to branch '${name}'`); return;
    }
    if (sub === 'add') {
      if (!a.length) return err('Nothing specified, nothing added.');
      const hs = head().files;
      if (a[0] === '.' || a[0] === '-A' || a[0] === '--all') { S.index = { ...S.work }; return; }
      a.forEach(f => { if (f in S.work) S.index[f] = S.work[f]; else if (f in hs) delete S.index[f]; else err(`fatal: pathspec '${f}' did not match any files`); });
      return;
    }
    if (sub === 'commit') {
      let msg = null; const mi = a.findIndex(x => x === '-m' || x === '-am' || x === '-ma'); if (mi >= 0) msg = a[mi + 1];
      if (a.includes('-am')) { Object.keys(S.work).forEach(f => { if (f in S.index) S.index[f] = S.work[f]; }); }
      if (msg == null || msg === '') return err('Aborting commit due to empty commit message. (Use: git commit -m "your message")');
      const hs = head().files;
      if (same(S.index, hs)) { const dirty = Object.keys({ ...S.work, ...hs }).some(f => S.work[f] !== hs[f]); return say(dirty ? 'no changes added to commit (use "git add" and/or "git commit -a")' : 'nothing to commit, working tree clean'); }
      const c = { id: nid(), msg, files: { ...S.index }, parent: headId() }; S.commits[c.id] = c; S.heads[S.branch] = c.id; S.made.push({ msg, branch: S.branch, id: c.id });
      say(`[${S.branch} ${c.id.slice(0, 7)}] ${msg}\n ${Object.keys(S.index).filter(f => S.index[f] !== hs[f]).length} file(s) changed`); return;
    }
    if (sub === 'log') { const l = ancestors(headId()).map(cid => S.commits[cid]); say(a.includes('--oneline') ? l.map(c => `${c.id.slice(0, 7)} ${c.msg}`).join('\n') : l.map(c => `commit ${c.id}\nAuthor: You <you@example.com>\n\n    ${c.msg}\n`).join('\n')); return; }
    if (sub === 'diff') { const idx = S.index; const d = Object.keys(S.work).filter(f => f in idx && S.work[f] !== idx[f]); say(d.length ? d.map(f => `diff --git a/${f} b/${f}\n` + S.work[f].split('\n').filter(Boolean).slice(-3).map(x => '+' + x).join('\n')).join('\n') : ''); return; }
    if (sub === 'remote') { say(`origin  ${url} (fetch)\norigin  ${url} (push)`); return; }
    if (sub === 'fetch') { say(''); return; }
    if (sub === 'pull') { const rh = S.remoteHeads[S.branch]; if (rh && !ancestors(headId()).includes(rh) && ancestors(rh).includes(headId())) { S.heads[S.branch] = rh; S.work = { ...S.commits[rh].files }; S.index = { ...S.work }; say('Fast-forward'); } else say('Already up to date.'); return; }
    if (sub === 'merge') {
      const b = a[0]; if (!S.heads[b]) return err(`merge: ${b} - not something we can merge`);
      const cur = ancestors(headId()), tgt = ancestors(S.heads[b]);
      if (cur.includes(S.heads[b])) return say('Already up to date.');
      if (tgt.includes(headId())) { S.heads[S.branch] = S.heads[b]; S.work = { ...head().files }; S.index = { ...S.work }; S.made.push({ msg: 'merge ' + b, branch: S.branch, id: S.heads[b], merge: true }); return say('Fast-forward'); }
      const c = { id: nid(), msg: `Merge branch '${b}' into ${S.branch}`, files: { ...head().files, ...S.commits[S.heads[b]].files }, parent: headId() }; S.commits[c.id] = c; S.heads[S.branch] = c.id; S.work = { ...c.files }; S.index = { ...c.files }; S.made.push({ msg: c.msg, branch: S.branch, id: c.id, merge: true });
      say("Merge made by the 'ort' strategy."); return;
    }
    if (sub === 'push') {
      const flags = a.filter(x => x.startsWith('-')), rest = a.filter(x => !x.startsWith('-'));
      let br = rest[1] || S.branch;
      if (!rest.length && !S.upstream[S.branch]) return err(`fatal: The current branch ${S.branch} has no upstream branch.\nTo push the current branch and set the remote as upstream, use\n\n    git push --set-upstream origin ${S.branch}`);
      if (rest[0] && rest[0] !== 'origin') return err(`fatal: '${rest[0]}' does not appear to be a git repository`);
      if (br.includes(':')) br = br.split(':')[1];
      if (!S.heads[br]) return err(`error: src refspec ${br} does not match any\nerror: failed to push some refs to '${url}'`);
      const isNew = !S.remoteHeads[br]; S.remoteHeads[br] = S.heads[br]; S.pushed.add(br);
      if (flags.some(f => f === '-u' || f === '--set-upstream')) S.upstream[br] = true;
      say(`Enumerating objects: 5, done.\nWriting objects: 100% (3/3), done.\nTo ${url}\n ${isNew ? ' * [new branch]      ' : '   ' + S.heads[br].slice(0, 7) + '..  '}${br} -> ${br}` + (flags.some(f => f === '-u' || f === '--set-upstream') ? `\nbranch '${br}' set up to track 'origin/${br}'.` : '')); return;
    }
    err(`git: '${sub}' is not a git command in this simulator. Type help.`);
  }
  const inp = h('input', { type: 'text', placeholder: 'type a command and press Enter…', autocomplete: 'off', spellcheck: 'false' });
  const promptEl = h('span.p', { style: { color: 'var(--green)', whiteSpace: 'nowrap' } }, prompt());
  const hist = []; let hi = 0;
  const typed = []; // every command entered, so the repository can be rebuilt after a refresh
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter') { const v = inp.value; inp.value = ''; if (v.trim()) { hist.push(v); typed.push(v); } hi = hist.length; run(v); promptEl.textContent = prompt(); out.scrollTop = out.scrollHeight; renderGoals(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (hi > 0) inp.value = hist[--hi]; } else if (e.key === 'ArrowDown') { e.preventDefault(); inp.value = hi < hist.length - 1 ? hist[++hi] : ''; if (hi >= hist.length - 1) hi = hist.length; }
  });
  say('Welcome to the Git practice terminal 🌿  Remote repo: ' + url + '\nType help for commands. Use ↑ for history.', 'di');
  const el = Labs.shell(spec, ctx, { controls: [h('button.btn.sm.ghost', { onclick: () => { inp.focus(); } }, '⌨ Focus terminal')],
    body: h('div', h('div.split', h('div', out, h('div.term-in', promptEl, inp)), h('div', h('b', 'Goals'), goalBox, h('div.callout.fun', h('b', 'Remember the flow'), 'clone → cd → branch → change → add → commit → push'))), ) });
  setTimeout(renderGoals, 30);
  return { el, evaluate: async () => renderGoals(), snapshot: () => typed.slice(), restore: lines => { lines.forEach(v => { typed.push(v); hist.push(v); run(v); }); hi = hist.length; promptEl.textContent = prompt(); renderGoals(); } };
};
