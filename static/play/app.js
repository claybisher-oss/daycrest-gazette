/* Daycrest Play — daily crossword, Wordle, and a two-player word game, with feedback that teaches Life OS what you like.
   Static PWA (GitHub Pages). Shared state + push go through a private Google Apps Script backend (CONFIG.backend). */
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e; };
const LS = { get(k, d) { try { const v = localStorage.getItem('dcp-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
             set(k, v) { try { localStorage.setItem('dcp-' + k, JSON.stringify(v)); } catch (e) {} } };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dec = s => atob(s).split('').reverse().join('');
const view = $('#view');
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => t.hidden = true, ms); }
function setTitle(s) { $('#ttl').textContent = s; }

/* ---------------- identity + backend ---------------- */
const me = () => LS.get('me', null);            // {id, name}
const fam = () => LS.get('family', null);       // {code, players:[{id,name}], vapid}
const other = () => { const f = fam(), m = me(); return f && m ? f.players.find(p => p.id !== m.id) : null; };
const nameOf = id => (fam()?.players.find(p => p.id === id)?.name) || id;
async function api(a, body = {}) {
  if (!CONFIG.backend) throw new Error('nobackend');
  const f = fam(); const payload = { a, code: f ? f.code : body.code, p: me()?.id, ...body };
  const r = await fetch(CONFIG.backend, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
  const j = await r.json(); if (j.error) throw new Error(j.error); return j;
}
function logEvent(type, data = {}) {   // fire-and-forget; queued offline
  const ev = { type, date: today(), data, ts: Date.now() };
  const q = LS.get('outbox', []); q.push(ev); LS.set('outbox', q.slice(-200)); flushOutbox();
}
async function flushOutbox() {
  if (!CONFIG.backend || !fam() || !me()) return; const q = LS.get('outbox', []); if (!q.length || flushOutbox.busy) return;
  flushOutbox.busy = true;
  try { await api('events', { events: q }); LS.set('outbox', LS.get('outbox', []).slice(q.length)); } catch (e) {} finally { flushOutbox.busy = false; }
}
window.addEventListener('online', flushOutbox);

/* ---------------- daily data ---------------- */
let DAY = null;
const XWS = () => !DAY ? [] : (DAY.crosswords && DAY.crosswords.length ? DAY.crosswords : (DAY.crossword ? [{ id: 'daycrest', name: 'The Daycrest Crossword', ...DAY.crossword }] : []));
const xwKey = (id) => 'xw-' + (DAY ? DAY.date : today()) + (id && id !== 'daycrest' ? '-' + id : '');
const REVEAL = () => (DAY && DAY.reveal_hour) || 22;
async function loadDay() {
  const d = today();
  for (const u of [`data/${d}.json`, 'data/latest.json']) {
    try { const r = await fetch(u, { cache: 'no-cache' }); if (r.ok) { DAY = await r.json(); return DAY; } } catch (e) {}
  }
  DAY = null; return null;
}
let DICT = null;
async function dict() {
  if (DICT) return DICT;
  const t = await (await fetch('words.txt')).text(); DICT = new Set(t.split('\n').map(w => w.trim().toUpperCase()).filter(Boolean)); return DICT;
}

/* ---------------- feedback: ask after each move ---------------- */
function nextQuestion() {
  const pool = (DAY && DAY.questions) || []; const asked = LS.get('asked', {});
  const left = pool.filter(q => !asked[q.id]);
  const fallback = [
    { id: 'gen-more', q: 'What should tomorrow\'s puzzles have more of?', kind: 'chips', options: ['Music', 'Movies & TV', 'Farm life', 'Nature', 'Sports', 'Bible', 'History', 'Food', 'Games & anime', 'Wordplay'], multi: true },
    { id: 'gen-fun', q: 'How fun is today so far?', kind: 'chips', options: ['😴', '🙂', '😄', '🤩'] },
    { id: 'gen-free', q: 'Anything you want the system to know you like?', kind: 'text' }];
  const fb = fallback.filter(q => !asked[q.id + '-' + today()]);
  if (left.length) return left[0]; if (fb.length) return { ...fb[0], id: fb[0].id + '-' + today() }; return null;
}
function ask(context, q = nextQuestion()) {
  if (!q || LS.get('askOff', false)) return;
  const sh = $('#sheet'); sh.innerHTML = ''; let picked = new Set();
  const done = (answer) => { const a = LS.get('asked', {}); a[q.id] = 1; LS.set('asked', a); if (answer != null) logEvent('answer', { qid: q.id, q: q.q, answer, context }); sh.hidden = true; };
  sh.append(h('div', { class: 'small muted' }, 'Quick question · helps tailor tomorrow'), h('div', { class: 'q' }, q.q));
  if (q.kind === 'text') {
    const ta = h('textarea', { rows: 2, placeholder: 'Type anything…' }); sh.append(ta, h('div', { class: 'row', style: 'margin-top:8px' },
      h('button', { class: 'btn pri', onclick: () => done(ta.value.trim() || null) }, 'Send'), h('button', { class: 'btn', onclick: () => done(null) }, 'Skip')));
  } else {
    const chips = h('div', { class: 'chips' }, (q.options || []).map(o => h('button', { class: 'chip', onclick: (e) => {
      if (q.multi) { picked.has(o) ? picked.delete(o) : picked.add(o); e.target.classList.toggle('on'); } else done(o); } }, o)));
    sh.append(chips, h('div', { class: 'row' }, q.multi ? h('button', { class: 'btn pri', onclick: () => done([...picked]) }, 'Send') : null,
      h('button', { class: 'btn', onclick: () => done(null) }, 'Skip')));
  }
  sh.hidden = false;
}
function rateGame(game, extra = {}) {
  const sh = $('#sheet'); sh.innerHTML = ''; const ans = {};
  const row = (key, label, opts) => h('div', {}, h('div', { class: 'q', style: 'margin-top:8px' }, label),
    h('div', { class: 'chips' }, opts.map(o => h('button', { class: 'chip', onclick: (e) => { ans[key] = o; e.target.parentNode.querySelectorAll('.chip').forEach(c => c.classList.remove('on')); e.target.classList.add('on'); } }, o))));
  sh.append(h('div', { class: 'small muted' }, `Rate today's ${game}`),
    row('difficulty', 'Difficulty', ['Too easy', 'Just right', 'Too hard']),
    row('fun', 'Fun', ['1', '2', '3', '4', '5']),
    h('label', {}, 'Anything to change?'), h('textarea', { rows: 2, id: 'rgNote' }),
    h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { class: 'btn pri', onclick: () => { ans.note = $('#rgNote').value.trim(); logEvent('rate', { game, ...ans, ...extra }); sh.hidden = true; toast('Thanks! Tomorrow gets tuned to that.'); } }, 'Send'),
      h('button', { class: 'btn', onclick: () => sh.hidden = true }, 'Skip')));
  sh.hidden = false;
}

/* ---------------- on-screen keyboard ---------------- */
function keyboard(onKey, colors = {}) {
  const rows = ['QWERTYUIOP', 'ASDFGHJKL', '⏎ZXCVBNM⌫'];
  const kb = h('div', { class: 'kb' }, rows.map(r => h('div', { class: 'kr' }, [...r].map(k => {
    const b = h('button', { class: (k === '⏎' || k === '⌫') ? 'wide' : '', 'data-k': k, onpointerdown: (e) => { e.preventDefault(); onKey(k === '⏎' ? 'Enter' : k === '⌫' ? 'Backspace' : k); } }, k === '⏎' ? 'ENTER' : k);
    if (colors[k]) b.classList.add(colors[k]); return b; }))));
  return kb;
}
let keyHandler = null;
document.addEventListener('keydown', e => { if (!keyHandler || e.metaKey || e.ctrlKey || e.altKey) return; if (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return; keyHandler(e); });

/* ---------------- HOME ---------------- */
async function home() {
  keyHandler = null; setTitle('Daycrest Play'); view.innerHTML = '';
  if (!me()) return setup();
  await loadDay();
  const d = today(); const ws = LS.get('wd-' + d, {});
  let words = null; try { if (CONFIG.backend) words = (await api('state')); } catch (e) {}
  const g = words && words.game; const myTurn = g && !g.over && g.turn === me().id;
  view.append(h('div', { class: 'small muted' }, new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }), ' · playing as ', h('b', {}, me().name)),
    ...(XWS().length ? XWS().map(x => { const xs2 = LS.get(xwKey(x.id), {}); return h('div', { class: 'card game', onclick: () => go('crossword-' + x.id) }, h('div', { class: 'em' }, x.id === 'mini' ? '🔲' : (x.id === 'classic' ? '📰' : '✏️')), h('div', { class: 'meta' }, h('b', {}, x.name || 'Crossword'), h('div', { class: 'small muted' }, x.title || '')), xs2.solved ? h('span', { class: 'pill go' }, xs2.revealed ? 'Revealed' : 'Solved') : null); })
      : [h('div', { class: 'card game' }, h('div', { class: 'em' }, '✏️'), h('div', { class: 'meta' }, h('b', {}, 'Crosswords'), h('div', { class: 'small muted' }, 'Today\'s puzzles aren\'t posted yet')))]),
    h('div', { class: 'card game', onclick: () => go('wordle') }, h('div', { class: 'em' }, '🟩'), h('div', { class: 'meta' }, h('b', {}, 'Daycrest Wordle'), h('div', { class: 'small muted' }, 'Six tries, five letters')),
      ws.done ? h('span', { class: 'pill go' }, ws.won ? `${ws.rows.length}/6` : 'X/6') : null),
    h('div', { class: 'card game', onclick: () => go('words') }, h('div', { class: 'em' }, '🔤'), h('div', { class: 'meta' }, h('b', {}, 'Daycrest Words'), h('div', { class: 'small muted' }, g ? (g.over ? 'Game over · start a new one' : (myTurn ? 'Your turn!' : `Waiting on ${nameOf(g.turn)}`)) : (CONFIG.backend ? 'Start a game' : 'Needs the family backend'))),
      myTurn ? h('span', { class: 'pill go' }, 'Your turn') : null));
  if (words && words.today) {
    const t = words.today; const rows = Object.entries(t).map(([pid, r]) => h('div', { class: 'small' }, h('b', {}, nameOf(pid)), ': ', [r.crossword ? `crossword ${r.crossword}` : null, r.wordle ? `Wordle ${r.wordle}` : null].filter(Boolean).join(' · ') || '—'));
    view.append(h('div', { class: 'card' }, h('div', { class: 'q' }, 'Today on the board'), rows));
  }
  view.append(h('div', { class: 'card' }, h('div', { class: 'q' }, 'Teach the system'), h('div', { class: 'small muted' }, 'Answers shape tomorrow\'s crossword, Wordle word and questions.'),
    h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { class: 'btn', onclick: () => ask('home') }, 'Answer a question'), h('button', { class: 'btn', onclick: () => ask('home', { id: 'free-' + Date.now(), q: 'Tell the system something you love (a band, show, food, hobby…)', kind: 'text' }) }, 'Tell it something'))));
  if (!LS.get('pushOn', false) && 'Notification' in window) view.append(h('div', { class: 'card' }, h('div', { class: 'q' }, 'Notifications'), h('div', { class: 'small muted' }, 'A daily reminder plus a ping when it\'s your turn.' + (isIOS() && !standalone() ? ' On iPhone: Share → Add to Home Screen first, then open it from there.' : '')),
    h('button', { class: 'btn pri', style: 'margin-top:8px', onclick: enablePush }, 'Turn on notifications')));
  flushOutbox();
}

/* ---------------- CROSSWORD ---------------- */
function crossword(id) {
  view.innerHTML = '';
  const all = XWS(); const X = all.find(x => x.id === id) || all[0];
  if (!X) { view.append(h('div', { class: 'card' }, 'Today\'s crossword isn\'t posted yet. It goes up with the morning pages.')); return; }
  const R = X.R, C = X.C, S = dec(X.s), key = xwKey(X.id); setTitle(X.name || 'Crossword');
  const st = LS.get(key, { fill: {}, t0: Date.now(), solved: false, votes: {} }); if (!st.t0) st.t0 = Date.now();
  const open = (r, c) => r >= 0 && c >= 0 && r < R && c < C && S[r * C + c] !== '.';
  const sol = (r, c) => S[r * C + c];
  let dir = 'A', pos = null;
  const wordAt = (r, c, d) => { const [dr, dc] = d === 'A' ? [0, 1] : [1, 0]; if (!open(r, c) || !(open(r - dr, c - dc) || open(r + dr, c + dc))) return null; while (open(r - dr, c - dc)) { r -= dr; c -= dc; } const o = []; while (open(r, c)) { o.push([r, c]); r += dr; c += dc; } return o; };
  const numAt = (r, c) => X.n[r + ',' + c];
  const clueOf = (w, d) => { const n = numAt(w[0][0], w[0][1]); const x = X.cl[d].find(q => q[0] == n); return { n, d, t: x ? x[1] : '', L: w.length }; };
  const allWords = []; ['A', 'D'].forEach(d => X.cl[d].forEach(([n]) => { const k = Object.keys(X.n).find(k => X.n[k] == n); if (!k) return; const [r, c] = k.split(',').map(Number); const w = wordAt(r, c, d); if (w) allWords.push({ d, n, w }); }));
  const cell = Math.min(64, Math.max(16, Math.floor(Math.min(Math.min(window.innerWidth - 28, 520) / C, (window.innerHeight - 340) / R))));
  const dense = [...S].filter(ch => ch !== '.').length / (R * C) > 0.6;
  const grid = h('div', { class: 'xw' + (dense ? ' dense' : ''), style: `grid-template-columns:repeat(${C},${cell}px);grid-auto-rows:${cell}px;font-size:${Math.round(cell * .55)}px` });
  const els = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const e = h('div', { class: 'c' + (open(r, c) ? '' : ' b') }); if (open(r, c)) { const n = numAt(r, c); if (n) e.append(h('span', { class: 'n' }, n)); e.append(h('span', { class: 'v' }, st.fill[r + ',' + c] || ''));
      e.addEventListener('click', () => { if (pos && pos[0] === r && pos[1] === c) { const o = dir === 'A' ? 'D' : 'A'; if (wordAt(r, c, o)) dir = o; } else { pos = [r, c]; if (!wordAt(r, c, dir)) dir = dir === 'A' ? 'D' : 'A'; } paint(); }); }
    els.push(e); grid.append(e);
  }
  const bar = h('div', { class: 'cluebar' }, h('button', { onclick: () => jump(-1), 'aria-label': 'previous clue' }, '‹'), h('div', { class: 't', onclick: () => { const o = dir === 'A' ? 'D' : 'A'; if (pos && wordAt(pos[0], pos[1], o)) { dir = o; paint(); } } }, 'Tap a square to start'), h('button', { onclick: () => jump(1), 'aria-label': 'next clue' }, '›'));
  const list = h('div', { class: 'cluelist' });
  const tools = h('div', { class: 'row', style: 'justify-content:center;margin:6px 0' }, h('button', { class: 'btn', onclick: check }, 'Check'), h('span', { class: 'small muted', id: 'xwTime' }, ''),
    h('button', { class: 'btn', id: 'xwRev', onclick: reveal }, 'Reveal'));
  ['A', 'D'].forEach(d => { list.append(h('h3', {}, d === 'A' ? 'Across' : 'Down')); X.cl[d].forEach(([n, t, L]) => {
    const vid = n + d; const vb = (v, lab) => h('button', { class: (st.votes[vid] === v ? 'on' : ''), onclick: (e) => { st.votes[vid] = v; LS.set(key, st); e.target.parentNode.querySelectorAll('button').forEach(b => b.classList.remove('on')); e.target.classList.add('on'); logEvent('vote', { game: 'crossword', id: X.id, clue: vid, text: t, answer: answerOf(d, n), vote: v }); } }, lab);
    list.append(h('div', { class: 'cl', id: 'cl' + vid }, h('div', { class: 'tx', onclick: () => { const w = allWords.find(x => x.d === d && x.n == n); if (w) { dir = d; pos = w.w[0]; paint(); window.scrollTo({ top: 0, behavior: 'smooth' }); } } }, `${n}. ${t} (${L})`),
      h('div', { class: 'vote' }, vb('up', '👍'), vb('down', '👎'), vb('hard', '🤯'))));
  }); });
  const answerOf = (d, n) => { const w = allWords.find(x => x.d === d && x.n == n); return w ? w.w.map(([r, c]) => sol(r, c)).join('') : ''; };
  const kb = keyboard(k => type(k));
  view.append(bar, h('div', { class: 'xw-wrap' }, grid), tools, list, h('div', { style: 'height:12px' }), kb);
  if (st.solved) view.classList.add('solved'); else view.classList.remove('solved');
  function v(r, c) { return st.fill[r + ',' + c] || ''; }
  function set(r, c, ch) { st.fill[r + ',' + c] = ch; els[r * C + c].querySelector('.v').textContent = ch; LS.set(key, st); }
  function paint() {
    els.forEach(e => e.classList.remove('cur', 'w')); list.querySelectorAll('.cl').forEach(e => e.classList.remove('on'));
    allWords.forEach(({ d, n, w }) => { const el = $('#cl' + n + d, list); if (el) el.classList.toggle('done', w.every(([r, c]) => v(r, c))); });
    if (!pos) return; const w = wordAt(pos[0], pos[1], dir); if (w) { w.forEach(([r, c]) => els[r * C + c].classList.add('w')); const q = clueOf(w, dir); $('.t', bar).textContent = `${q.n}${dir} · ${q.t} (${q.L})`; const el = $('#cl' + q.n + dir, list); if (el) el.classList.add('on'); }
    els[pos[0] * C + pos[1]].classList.add('cur');
  }
  function step(k) { const [dr, dc] = dir === 'A' ? [0, 1] : [1, 0]; const r = pos[0] + dr * k, c = pos[1] + dc * k; if (open(r, c)) { pos = [r, c]; return true; } return false; }
  function jump(k) { if (!allWords.length) return; let i = pos ? allWords.findIndex(x => x.d === dir && x.w.some(([r, c]) => r === pos[0] && c === pos[1])) : -1; i = (i + k + allWords.length) % allWords.length; const x = allWords[i]; dir = x.d; pos = x.w.find(([r, c]) => !v(r, c)) || x.w[0]; paint(); }
  function type(k) {
    if (st.solved && k.length === 1) return; if (!pos) { jump(0 + 1); return; }
    if (k === 'Enter') { jump(1); return; }
    if (k === 'Backspace') { if (v(pos[0], pos[1])) set(pos[0], pos[1], ''); else if (step(-1)) set(pos[0], pos[1], ''); paint(); return; }
    if (/^[A-Z]$/.test(k)) { const wasWord = wordAt(pos[0], pos[1], dir); set(pos[0], pos[1], k); if (!step(1)) { /* end of word */ } paint(); afterLetter(wasWord); }
  }
  function afterLetter(w) {
    if (w && w.every(([r, c]) => v(r, c))) { const right = w.every(([r, c]) => v(r, c) === sol(r, c)); if (right && !st['done' + w[0]]) { st['done' + w[0]] = 1; LS.set(key, st); } }
    const full = allWords.every(({ w }) => w.every(([r, c]) => v(r, c)));
    if (full) { const ok = allWords.every(({ w }) => w.every(([r, c]) => v(r, c) === sol(r, c)));
      if (ok && !st.solved) { st.solved = true; st.secs = Math.round((Date.now() - st.t0) / 1000); LS.set(key, st); view.classList.add('solved'); const tm = fmt(st.secs);
        logEvent('solved', { game: 'crossword', id: X.id, name: X.name, secs: st.secs, time: tm }); toast(`Solved in ${tm}! Vote on clues below (👍 👎 🤯).`, 4000); setTimeout(() => rateGame(X.name || 'crossword', { id: X.id, secs: st.secs }), 1200); }
      else if (!ok) toast('Grid is full, but something is off. Try Check.'); }
  }
  function check() { let bad = 0; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (open(r, c) && v(r, c)) { const good = v(r, c) === sol(r, c); els[r * C + c].classList.add(good ? 'good' : 'bad'); if (!good) bad++; }
    logEvent('check', { game: 'crossword', id: X.id, bad }); setTimeout(() => els.forEach(e => e.classList.remove('good', 'bad')), 2200); toast(bad ? `${bad} letter${bad > 1 ? 's' : ''} to fix` : 'All filled letters are right'); }
  const unlocked = () => { const t = new Date(DAY.date + 'T00:00:00'); t.setHours(REVEAL()); return new Date() >= t; };
  function reveal() { if (!unlocked()) { toast(`Answers unlock at ${REVEAL() % 12 || 12} PM`); return; } for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (open(r, c)) set(r, c, sol(r, c)); logEvent('reveal', { game: 'crossword', id: X.id }); st.solved = true; st.revealed = true; LS.set(key, st); view.classList.add('solved'); paint(); }
  $('#xwRev').disabled = !unlocked();
  const tick = () => { const s = st.solved ? (st.secs || 0) : Math.round((Date.now() - st.t0) / 1000); const el = $('#xwTime'); if (el) el.textContent = fmt(s); };
  clearInterval(crossword._t); crossword._t = setInterval(tick, 1000); tick();
  keyHandler = e => { if (e.key.startsWith('Arrow')) { e.preventDefault(); const m = { ArrowRight: [0, 1, 'A'], ArrowLeft: [0, -1, 'A'], ArrowDown: [1, 0, 'D'], ArrowUp: [-1, 0, 'D'] }[e.key]; if (!pos) return jump(1); if (dir !== m[2] && wordAt(pos[0], pos[1], m[2])) { dir = m[2]; } else { let r = pos[0] + m[0], c = pos[1] + m[1]; while (r >= 0 && c >= 0 && r < R && c < C) { if (open(r, c)) { pos = [r, c]; break; } r += m[0]; c += m[1]; } } paint(); return; }
    if (e.key === 'Tab') { e.preventDefault(); jump(e.shiftKey ? -1 : 1); return; } if (e.key === ' ') { e.preventDefault(); const o = dir === 'A' ? 'D' : 'A'; if (pos && wordAt(pos[0], pos[1], o)) { dir = o; paint(); } return; }
    if (e.key === 'Backspace' || e.key === 'Enter') { e.preventDefault(); type(e.key); return; } if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); type(e.key.toUpperCase()); } };
  jump(1);
}
const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/* ---------------- WORDLE ---------------- */
async function wordle() {
  setTitle('Wordle'); view.innerHTML = '';
  if (!DAY || !DAY.wordle) { view.append(h('div', { class: 'card' }, 'Today\'s word isn\'t posted yet.')); return; }
  const ANS = dec(DAY.wordle.a).toUpperCase(), key = 'wd-' + DAY.date; const st = LS.get(key, { rows: [], done: false, won: false });
  let cur = ''; const D = await dict();
  const board = h('div', { class: 'wd' }); const rows = [];
  for (let i = 0; i < 6; i++) { const r = h('div', { class: 'r' }); const ts = []; for (let j = 0; j < 5; j++) { const t = h('div', { class: 't' }); ts.push(t); r.append(t); } rows.push({ r, ts }); board.append(r); }
  const msg = h('div', { class: 'hint' }, DAY.wordle.hint ? `Theme: ${DAY.wordle.hint}` : '');
  const colorsOf = g => { const res = Array(5).fill('x'), a = ANS.split(''); for (let i = 0; i < 5; i++) if (g[i] === a[i]) { res[i] = 'g'; a[i] = null; } for (let i = 0; i < 5; i++) if (res[i] !== 'g') { const k = a.indexOf(g[i]); if (k >= 0) { res[i] = 'y'; a[k] = null; } } return res; };
  const kcol = () => { const m = {}; st.rows.forEach(g => colorsOf(g).forEach((c, i) => { const L = g[i]; if (m[L] === 'g') return; if (c === 'g' || (c === 'y' && m[L] !== 'g') || !m[L]) m[L] = c; })); return m; };
  let kb = keyboard(onKey, kcol());
  view.append(msg, board, h('div', { class: 'row', style: 'justify-content:center' }, h('button', { class: 'btn', id: 'wdShare', onclick: share, hidden: !st.done }, 'Share result')), kb);
  function render() { rows.forEach(({ ts }, i) => { const g = st.rows[i]; ts.forEach((t, j) => { t.className = 't'; t.textContent = ''; if (g) { t.textContent = g[j]; t.classList.add(colorsOf(g)[j]); } else if (i === st.rows.length) { t.textContent = cur[j] || ''; if (cur[j]) t.classList.add('f'); } }); }); }
  function refreshKb() { const n = keyboard(onKey, kcol()); kb.replaceWith(n); kb = n; }
  function onKey(k) {
    if (st.done) return;
    if (k === 'Backspace') { cur = cur.slice(0, -1); render(); return; }
    if (k === 'Enter') { if (cur.length < 5) { shake(); return; } if (!D.has(cur) && cur !== ANS) { toast('Not in word list'); shake(); return; }
      st.rows.push(cur); const won = cur === ANS; cur = ''; if (won || st.rows.length === 6) { st.done = true; st.won = won; } LS.set(key, st); render(); refreshKb();
      logEvent('guess', { game: 'wordle', n: st.rows.length, guess: st.rows[st.rows.length - 1], colors: colorsOf(st.rows[st.rows.length - 1]).join('') });
      if (st.done) { $('#wdShare').hidden = false; const res = won ? `${st.rows.length}/6` : 'X/6'; toast(won ? ['Genius!', 'Magnificent!', 'Impressive!', 'Splendid!', 'Great!', 'Phew!'][st.rows.length - 1] : `The word was ${ANS}`, 4000);
        logEvent('solved', { game: 'wordle', result: res, won }); const sts = LS.get('wdStats', { played: 0, won: 0, streak: 0, max: 0 }); sts.played++; if (won) { sts.won++; sts.streak++; sts.max = Math.max(sts.max, sts.streak); } else sts.streak = 0; LS.set('wdStats', sts);
        setTimeout(() => rateGame('wordle', { result: res, word: ANS }), 1600); }
      else if (st.rows.length === 2 || st.rows.length === 4) setTimeout(() => ask('wordle'), 600);
      return; }
    if (/^[A-Z]$/.test(k) && cur.length < 5) { cur += k; render(); }
  }
  function shake() { const r = rows[st.rows.length]; if (!r) return; r.r.classList.remove('shake'); void r.r.offsetWidth; r.r.classList.add('shake'); }
  function share() { const em = { g: '🟩', y: '🟨', x: '⬛' }; const txt = `Daycrest Wordle ${DAY.date} ${st.won ? st.rows.length : 'X'}/6\n` + st.rows.map(g => colorsOf(g).map(c => em[c]).join('')).join('\n');
    if (navigator.share) navigator.share({ text: txt }).catch(() => {}); else { navigator.clipboard?.writeText(txt); toast('Copied'); } }
  keyHandler = e => { if (e.key === 'Enter' || e.key === 'Backspace') { e.preventDefault(); onKey(e.key); } else if (/^[a-z]$/i.test(e.key)) onKey(e.key.toUpperCase()); };
  render();
}

/* ---------------- DAYCREST WORDS (two-player) ---------------- */
const LV = { A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10, '?': 0 };
const DIST = { A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4, M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1, Y: 2, Z: 1, '?': 2 };
const PREM = (() => { const m = Array(225).fill(''); const put = (t, list) => list.forEach(([r, c]) => { [[r, c], [r, 14 - c], [14 - r, c], [14 - r, 14 - c], [c, r], [c, 14 - r], [14 - c, r], [14 - c, 14 - r]].forEach(([a, b]) => m[a * 15 + b] = t); });
  put('TW', [[0, 0], [0, 7]]); put('DW', [[1, 1], [2, 2], [3, 3], [4, 4]]); put('TL', [[1, 5], [5, 5]]); put('DL', [[0, 3], [2, 6], [3, 7], [6, 6]]); m[112] = 'ST'; return m; })();
function newBag() { const b = []; for (const [l, n] of Object.entries(DIST)) for (let i = 0; i < n; i++) b.push(l); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
function newGame(first) { const f = fam(); const bag = newBag(); const ids = f.players.map(p => p.id); const racks = {}; ids.forEach(id => racks[id] = bag.splice(0, 7));
  return { id: 'g' + Date.now(), players: ids, board: Array(225).fill(null), racks, bag, scores: Object.fromEntries(ids.map(i => [i, 0])), turn: first || ids[0], moves: [], zeros: 0, over: false, created: Date.now() }; }
function evaluate(g, placed, D) {   // placed: [{i, l, blank}]
  if (!placed.length) return { err: 'Place some tiles first' };
  const rs = new Set(placed.map(p => Math.floor(p.i / 15))), cs = new Set(placed.map(p => p.i % 15));
  if (rs.size > 1 && cs.size > 1) return { err: 'Tiles must be in one row or column' };
  const at = i => { const p = placed.find(x => x.i === i); return p ? { l: p.l, blank: p.blank, n: true } : (g.board[i] ? { ...g.board[i], n: false } : null); };
  const empty = g.board.every(x => !x);
  let horiz = rs.size === 1; if (placed.length === 1) { const i = placed[0].i, r = Math.floor(i / 15), c = i % 15; horiz = (c > 0 && at(i - 1)) || (c < 14 && at(i + 1)); }
  const step = horiz ? 1 : 15; const sorted = placed.map(p => p.i).sort((a, b) => a - b);
  for (let i = sorted[0]; i <= sorted[sorted.length - 1]; i += step) if (!at(i)) return { err: 'No gaps allowed' };
  if (empty && !placed.some(p => p.i === 112)) return { err: 'First word must cover the center star' };
  const readWord = (start, st) => { const line = st === 1 ? Math.floor(start / 15) : null; let i = start; const ok = j => j >= 0 && j < 225 && (st === 1 ? Math.floor(j / 15) === line : true) && at(j);
    while (ok(i - st)) i -= st; const cells = []; while (ok(i)) { cells.push(i); i += st; } return cells; };
  const words = []; const main = readWord(sorted[0], step); if (main.length > 1) words.push(main);
  placed.forEach(p => { const w = readWord(p.i, horiz ? 15 : 1); if (w.length > 1) words.push(w); });
  if (!words.length) return { err: 'Words need at least two letters' };
  if (!empty && !words.some(w => w.some(i => !placed.find(p => p.i === i)))) return { err: 'Your word has to connect to the board' };
  let total = 0; const out = [];
  for (const w of words) { const txt = w.map(i => at(i).l).join(''); if (!D.has(txt)) return { err: `${txt} isn't in the word list`, bad: txt };
    let s = 0, wm = 1; w.forEach(i => { const t = at(i); let v = t.blank ? 0 : LV[t.l]; if (t.n) { const pm = PREM[i]; if (pm === 'DL') v *= 2; if (pm === 'TL') v *= 3; if (pm === 'DW' || pm === 'ST') wm *= 2; if (pm === 'TW') wm *= 3; } s += v; });
    out.push({ w: txt, s: s * wm }); total += s * wm; }
  if (placed.length === 7) total += 35;
  return { score: total, words: out, bingo: placed.length === 7 };
}
async function words() {
  setTitle('Daycrest Words'); view.innerHTML = '';
  if (!CONFIG.backend || !fam()) { view.append(h('div', { class: 'card' }, 'Daycrest Words needs the family backend so you can play each other. Open Settings to connect.')); return; }
  view.append(h('div', { class: 'hint' }, 'Loading game…'));
  let S, D; try { [S, D] = await Promise.all([api('state'), dict()]); } catch (e) { view.innerHTML = ''; view.append(h('div', { class: 'card' }, 'Couldn\'t reach the game server. Check your connection and try again.')); return; }
  let g = S.game, ver = S.version || 0; const pid = me().id, opp = other();
  if (!g || g.over) {
    view.innerHTML = ''; if (g && g.over) view.append(gameOverCard(g));
    view.append(h('div', { class: 'card' }, h('div', { class: 'q' }, 'New game'), h('div', { class: 'small muted' }, `You vs ${opp ? opp.name : '…'}. Standard tiles, 35-point bonus for using all seven.`),
      h('button', { class: 'btn pri', style: 'margin-top:8px', onclick: async () => { const ng = newGame(pid); try { const r = await api('newgame', { game: ng, version: ver }); if (r.ok) { logEvent('words-new', {}); words(); } else toast('Someone already started one'); } catch (e) { toast('Couldn\'t start: ' + e.message); } } }, 'Start (you go first)')));
    return;
  }
  let placed = [], sel = null, zoom = LS.get('wzoom', false);
  const rack = g.racks[pid].slice();
  view.innerHTML = '';
  const score = h('div', { class: 'score' }, g.players.map(id => h('div', { class: 'pl' + (g.turn === id ? ' turn' : '') }, h('div', { class: 'small' }, id === pid ? 'You' : nameOf(id)), h('b', {}, g.scores[id]))),
    h('div', { class: 'small muted', style: 'text-align:center' }, `${g.bag.length} in bag`));
  const bd = h('div', { class: 'bd' + (zoom ? ' zoom' : '') }); const sq = [];
  const lastMove = g.moves.length ? (g.moves[g.moves.length - 1].cells || []) : [];
  for (let i = 0; i < 225; i++) { const s = h('div', { class: 's ' + PREM[i] }, PREM[i] && PREM[i] !== 'ST' ? PREM[i] : (PREM[i] === 'ST' ? '★' : '')); s.addEventListener('click', () => tapSquare(i)); sq.push(s); bd.append(s); }
  const rk = h('div', { class: 'rack' }); const hint = h('div', { class: 'hint' }, g.turn === pid ? 'Your turn: tap a tile, then a square.' : `Waiting on ${nameOf(g.turn)}…`);
  const btns = h('div', { class: 'row', style: 'justify-content:center' },
    h('button', { class: 'btn pri', id: 'wPlay', onclick: play }, 'Play'), h('button', { class: 'btn', onclick: recall }, 'Recall'), h('button', { class: 'btn', onclick: shuffle }, 'Shuffle'),
    h('button', { class: 'btn', onclick: swap }, 'Swap'), h('button', { class: 'btn', onclick: pass }, 'Pass'), h('button', { class: 'btn', onclick: () => { zoom = !zoom; LS.set('wzoom', zoom); bd.classList.toggle('zoom', zoom); } }, '🔍'));
  const log = h('div', { class: 'log card' }, g.moves.slice(-12).reverse().map(m => h('div', {}, h('b', {}, m.p === pid ? 'You' : nameOf(m.p)), ': ', m.type === 'play' ? `${m.words.map(w => w.w).join(', ')} for ${m.score}${m.bingo ? ' (bingo!)' : ''}` : m.type)));
  view.append(score, h('div', { class: 'bd-wrap' }, bd), hint, rk, btns, log, h('div', { class: 'row', style: 'justify-content:center;margin-top:6px' }, h('button', { class: 'btn', onclick: resign }, 'Resign')));
  function draw() {
    for (let i = 0; i < 225; i++) { const s = sq[i]; const t = g.board[i] || placed.find(p => p.i === i); s.querySelectorAll('.tl').forEach(x => x.remove());
      if (t) { const isP = !g.board[i]; s.append(h('div', { class: 'tl' + (isP ? ' p' : '') + (t.blank ? ' blank' : '') + (!isP && lastMove.includes(i) ? ' last' : '') }, t.l, h('sub', {}, t.blank ? '' : LV[t.l]))); } }
    rk.innerHTML = ''; rack.forEach((l, k) => rk.append(h('div', { class: 'slot' }, l == null ? '' : h('div', { class: 'tl' + (sel === k ? ' sel' : ''), onclick: () => { sel = sel === k ? null : k; draw(); } }, l === '?' ? '' : l, h('sub', {}, LV[l] || '')))));
    if (placed.length) { const ev = evaluate(g, placed, D); hint.textContent = ev.err ? ev.err : `${ev.words.map(w => w.w).join(', ')} · ${ev.score} points${ev.bingo ? ' · BINGO' : ''}`; }
    else hint.textContent = g.turn === pid ? 'Your turn: tap a tile, then a square.' : `Waiting on ${nameOf(g.turn)}…`;
    $('#wPlay').disabled = g.turn !== pid;
  }
  function tapSquare(i) {
    if (g.turn !== pid) return; const p = placed.findIndex(x => x.i === i);
    if (p >= 0) { const t = placed[p]; const slot = rack.indexOf(null); rack[slot] = t.blank ? '?' : t.l; placed.splice(p, 1); draw(); return; }
    if (g.board[i] || sel == null) return; let l = rack[sel], blank = false;
    if (l === '?') { const c = (prompt('Blank tile: which letter?') || '').trim().toUpperCase(); if (!/^[A-Z]$/.test(c)) return; l = c; blank = true; }
    placed.push({ i, l, blank }); rack[sel] = null; sel = rack.findIndex(x => x != null); if (sel < 0) sel = null; draw();
  }
  function recall() { placed.forEach(t => { const s = rack.indexOf(null); rack[s] = t.blank ? '?' : t.l; }); placed = []; draw(); }
  function shuffle() { recall(); for (let i = rack.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rack[i], rack[j]] = [rack[j], rack[i]]; } draw(); }
  async function commit(ng, summary) {
    try { const r = await api('move', { game: ng, version: ver, summary }); if (!r.ok) { toast('The game changed. Reloading…'); return words(); }
      logEvent('words-move', { summary }); setTimeout(() => ask('words'), 500); words(); } catch (e) { toast('Couldn\'t send: ' + e.message); }
  }
  function endCheck(ng, mover) { const opp2 = ng.players.find(x => x !== mover);
    if (ng.bag.length === 0 && ng.racks[mover].length === 0) { const left = ng.racks[opp2].reduce((a, l) => a + LV[l], 0); ng.scores[mover] += left; ng.scores[opp2] -= left; ng.over = true; }
    if (ng.zeros >= 6) ng.over = true; return ng; }
  async function play() {
    if (g.turn !== pid) return; const ev = evaluate(g, placed, D); if (ev.err) { toast(ev.err); return; }
    const ng = JSON.parse(JSON.stringify(g)); placed.forEach(p => ng.board[p.i] = { l: p.l, blank: p.blank, by: pid });
    const keep = rack.filter(x => x != null); while (keep.length < 7 && ng.bag.length) keep.push(ng.bag.shift()); ng.racks[pid] = keep;
    ng.scores[pid] += ev.score; ng.zeros = 0; ng.moves.push({ p: pid, type: 'play', words: ev.words, score: ev.score, bingo: ev.bingo, cells: placed.map(p => p.i), ts: Date.now() });
    ng.turn = ng.players.find(x => x !== pid); endCheck(ng, pid);
    await commit(ng, `${me().name} played ${ev.words[0].w} for ${ev.score}${ev.bingo ? ' (bingo!)' : ''}`);
  }
  async function pass() { if (g.turn !== pid) return; recall(); const ng = JSON.parse(JSON.stringify(g)); ng.zeros++; ng.moves.push({ p: pid, type: 'pass', ts: Date.now() }); ng.turn = ng.players.find(x => x !== pid); endCheck(ng, pid); await commit(ng, `${me().name} passed`); }
  async function swap() { if (g.turn !== pid) return; recall(); if (g.bag.length < 7) { toast('Not enough tiles in the bag to swap'); return; }
    const pick = (prompt('Letters to swap (e.g. QVU, use ? for a blank):') || '').toUpperCase().replace(/[^A-Z?]/g, ''); if (!pick) return;
    const r2 = g.racks[pid].slice(); const out = []; for (const ch of pick) { const k = r2.indexOf(ch); if (k < 0) { toast(`You don't have ${ch}`); return; } out.push(r2.splice(k, 1)[0]); }
    const ng = JSON.parse(JSON.stringify(g)); while (r2.length < 7) r2.push(ng.bag.shift()); ng.bag.push(...out); for (let i = ng.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ng.bag[i], ng.bag[j]] = [ng.bag[j], ng.bag[i]]; }
    ng.racks[pid] = r2; ng.zeros++; ng.moves.push({ p: pid, type: `swapped ${out.length}`, ts: Date.now() }); ng.turn = ng.players.find(x => x !== pid); endCheck(ng, pid); await commit(ng, `${me().name} swapped tiles`); }
  async function resign() { if (!confirmTwice('Resign this game?')) return; const ng = JSON.parse(JSON.stringify(g)); ng.over = true; ng.resigned = pid; ng.moves.push({ p: pid, type: 'resigned', ts: Date.now() }); await commit(ng, `${me().name} resigned`); }
  draw();
  clearInterval(words._poll); words._poll = setInterval(async () => { if (document.hidden || !document.body.contains(bd)) return; try { const s2 = await api('state'); if ((s2.version || 0) !== ver && !placed.length) words(); } catch (e) {} }, 15000);
}
function gameOverCard(g) { const pid = me().id; const [a, b] = g.players; const win = g.scores[a] === g.scores[b] ? null : (g.scores[a] > g.scores[b] ? a : b);
  return h('div', { class: 'card' }, h('div', { class: 'q' }, 'Last game'), h('div', {}, `${nameOf(a)} ${g.scores[a]} · ${nameOf(b)} ${g.scores[b]}`), h('div', { class: 'small muted' }, win ? (win === pid ? 'You won! 🎉' : `${nameOf(win)} won`) : 'A tie!'),
    h('button', { class: 'btn', style: 'margin-top:8px', onclick: () => rateGame('words') }, 'Rate that game')); }
function confirmTwice(msg) { return window.confirm(msg); }

/* ---------------- push notifications ---------------- */
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
function b64ToU8(s) { const p = '='.repeat((4 - s.length % 4) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...b].map(c => c.charCodeAt(0))); }
async function enablePush() {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) { toast(isIOS() ? 'On iPhone, add this app to your Home Screen first (Share → Add to Home Screen), then open it from there.' : 'This browser can\'t do push notifications.', 5000); return; }
    const perm = await Notification.requestPermission(); if (perm !== 'granted') { toast('Notifications are off. You can turn them on in Settings.'); return; }
    const reg = await navigator.serviceWorker.ready; const key = (fam() && fam().vapid) || CONFIG.vapid;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(key) });
    await api('sub', { sub: sub.toJSON(), ua: navigator.userAgent.slice(0, 120) }); LS.set('pushOn', true); toast('Notifications on'); go('home');
  } catch (e) { toast('Couldn\'t turn on notifications: ' + e.message, 4000); }
}
async function saveSWConfig() { try { if (!('caches' in window)) return; const c = await caches.open('dcp-cfg'); await c.put('cfg.json', new Response(JSON.stringify({ backend: CONFIG.backend, code: fam()?.code, p: me()?.id }))); } catch (e) {} }

/* ---------------- setup + settings ---------------- */
function setup() {
  setTitle('Welcome'); view.innerHTML = ''; keyHandler = null;
  const code = h('input', { type: 'text', placeholder: 'Family code', autocapitalize: 'off', autocomplete: 'off', value: (new URLSearchParams(location.search).get('code') || '') });
  const box = h('div', { class: 'card' }, h('h2', {}, 'Daycrest Play'), h('div', { class: 'small muted' }, 'A daily crossword, a daily Wordle, and a word game for two. Enter your family code to connect.'), h('label', {}, 'Family code'), code,
    h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { class: 'btn pri', onclick: connect }, 'Connect'), h('button', { class: 'btn', onclick: () => { LS.set('me', { id: 'solo', name: 'Me' }); go('home'); } }, 'Play without connecting')));
  view.append(box);
  async function connect() {
    if (!CONFIG.backend) { toast('The family server isn\'t set up yet. Play without connecting for now.'); return; }
    try { const r = await api('hello', { code: code.value.trim() }); LS.set('family', { code: code.value.trim(), players: r.players, vapid: r.vapid });
      box.innerHTML = ''; box.append(h('h2', {}, 'Who\'s playing on this device?'), h('div', { class: 'row' }, r.players.map(p => h('button', { class: 'btn pri', onclick: () => { LS.set('me', p); saveSWConfig(); logEvent('hello', { ua: navigator.userAgent.slice(0, 80) }); go('home'); } }, p.name))));
    } catch (e) { toast(e.message === 'badcode' ? 'That code didn\'t work' : 'Couldn\'t connect: ' + e.message); }
  }
}
function settings() {
  setTitle('Settings'); view.innerHTML = ''; keyHandler = null;
  const prefs = LS.get('prefs', { hour: 7, turns: true });
  const hour = h('select', {}, Array.from({ length: 18 }, (_, i) => i + 5).map(x => h('option', { value: x, selected: x === prefs.hour }, `${x % 12 || 12}:00 ${x < 12 ? 'AM' : 'PM'}`)));
  const turns = h('input', { type: 'checkbox', checked: prefs.turns }); const askOff = h('input', { type: 'checkbox', checked: LS.get('askOff', false) });
  const sts = LS.get('wdStats', { played: 0, won: 0, streak: 0, max: 0 });
  view.append(h('div', { class: 'card' }, h('div', {}, 'Playing as ', h('b', {}, me()?.name || '—')), h('button', { class: 'btn', style: 'margin-top:8px', onclick: () => { LS.set('me', null); setup(); } }, 'Switch player / reconnect')),
    h('div', { class: 'card' }, h('div', { class: 'q' }, 'Notifications'), h('label', {}, 'Daily reminder time'), hour, h('label', {}, turns, ' Ping me when it\'s my turn'),
      h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { class: 'btn pri', onclick: async () => { const p = { hour: +hour.value, turns: turns.checked }; LS.set('prefs', p); try { await api('prefs', { prefs: p }); toast('Saved'); } catch (e) { toast('Saved on this device'); } } }, 'Save'),
        h('button', { class: 'btn', onclick: enablePush }, LS.get('pushOn', false) ? 'Re-register this device' : 'Turn on notifications'))),
    h('div', { class: 'card' }, h('div', { class: 'q' }, 'Questions'), h('label', {}, askOff, ' Pause the quick questions')),
    h('div', { class: 'card' }, h('div', { class: 'q' }, 'Wordle stats'), h('div', {}, `Played ${sts.played} · Won ${sts.won} · Streak ${sts.streak} · Best ${sts.max}`)),
    h('div', { class: 'small muted', style: 'text-align:center' }, 'Daycrest Play · word list from atebits/Words (MIT, via sindresorhus/word-list)'));
  askOff.addEventListener('change', () => LS.set('askOff', askOff.checked));
}

/* ---------------- router ---------------- */
const routes = { home, crossword, wordle, words, settings };
async function go(name) { $('#sheet').hidden = true; clearInterval(crossword._t); if (location.hash.slice(1) !== name) history.replaceState(null, '', '#' + name); if (!DAY) await loadDay();
  if (name.startsWith('crossword')) crossword(name.split('-')[1]); else (routes[name] || home)(); window.scrollTo(0, 0); }
$('#btnHome').onclick = () => go('home'); $('#btnSettings').onclick = () => go('settings');
window.addEventListener('hashchange', () => go(location.hash.slice(1) || 'home'));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(saveSWConfig).catch(() => {});
document.addEventListener('visibilitychange', () => { if (!document.hidden) flushOutbox(); });
go(location.hash.slice(1) || 'home');
