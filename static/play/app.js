/* Daycrest Play — daily puzzles, family games and kids' games, with feedback that teaches Life OS what you like.
   app.js is the core (screens, sign-in, crossword, Wordle, Words, chess); daily.js, trivia.js, boards.js, kids.js and
   social.js add the newer games and register their screens in routes before the app starts.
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

/* ---------------- icons (inline SVG, no network) ---------------- */
const SV = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
const ICONS = {
  crest: `<svg ${SV}><path d="M12 2.5 20 7v10l-8 4.5L4 17V7z" fill="currentColor" stroke="none" opacity=".18"/><path d="M12 2.5 20 7v10l-8 4.5L4 17V7z"/><path d="M8.5 13.5 12 7l3.5 6.5M9.6 11.5h4.8"/></svg>`,
  back: `<svg ${SV}><path d="M15 5l-7 7 7 7"/></svg>`,
  gear: `<svg ${SV}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`,
  chev: `<svg ${SV}><path d="M9 5l7 7-7 7"/></svg>`,
  left: `<svg ${SV}><path d="M15 5l-7 7 7 7"/></svg>`,
  grid: `<svg ${SV} stroke-width="1.6"><rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17"/><rect x="9.2" y="3.5" width="5.6" height="5.7" fill="currentColor" stroke="none"/><rect x="14.8" y="14.8" width="5.7" height="5.7" fill="currentColor" stroke="none"/><rect x="3.5" y="14.8" width="5.7" height="5.7" fill="currentColor" stroke="none" opacity=".45"/></svg>`,
  paper: `<svg ${SV} stroke-width="1.7"><path d="M5 4h12a2 2 0 0 1 2 2v13a1 1 0 0 0 1 1H6a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1z"/><path d="M19 8h1.5V19a1 1 0 0 1-1 1"/><path d="M7.5 8h8M7.5 11.5h3.5M7.5 15h3.5"/><rect x="13" y="11" width="3" height="4.5" fill="currentColor" stroke="none"/></svg>`,
  mini: `<svg ${SV} stroke-width="1.7"><rect x="5" y="5" width="14" height="14" rx="2"/><path d="M12 5v14M5 12h14"/><rect x="12" y="12" width="7" height="7" fill="currentColor" stroke="none" opacity=".9"/></svg>`,
  tiles: `<svg ${SV} stroke-width="0"><rect x="2.5" y="8" width="5.6" height="5.6" rx="1.2" fill="currentColor"/><rect x="9.2" y="8" width="5.6" height="5.6" rx="1.2" fill="currentColor" opacity=".55"/><rect x="15.9" y="8" width="5.6" height="5.6" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="2.5" y="14.8" width="5.6" height="5.6" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".6"/><rect x="9.2" y="14.8" width="5.6" height="5.6" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".6"/><rect x="15.9" y="14.8" width="5.6" height="5.6" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".6"/><rect x="2.5" y="1.2" width="5.6" height="5.6" rx="1.2" fill="currentColor" opacity=".55"/><rect x="9.2" y="1.2" width="5.6" height="5.6" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".6"/><rect x="15.9" y="1.2" width="5.6" height="5.6" rx="1.2" fill="currentColor"/></svg>`,
  words: `<svg ${SV} stroke-width="0"><rect x="3" y="3" width="11" height="11" rx="2" fill="currentColor"/><text x="8.5" y="12" text-anchor="middle" font-size="9" font-weight="800" font-family="system-ui,sans-serif" fill="#8c3a2e">W</text><rect x="10" y="10" width="11" height="11" rx="2" fill="currentColor" opacity=".7"/><text x="15.5" y="19" text-anchor="middle" font-size="9" font-weight="800" font-family="system-ui,sans-serif" fill="#8c3a2e">D</text></svg>`,
  check: `<svg ${SV} stroke-width="2.6"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  clock: `<svg ${SV}><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>`,
  trophy: `<svg ${SV}><path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4"/></svg>`,
  bell: `<svg ${SV}><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>`,
  spark: `<svg ${SV}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>`,
  info: `<svg ${SV}><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/></svg>`,
  zoom: `<svg ${SV}><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M8 10.5h5M10.5 8v5"/></svg>`,
  bksp: `<svg ${SV}><path d="M9 5h11v14H9l-6-7z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/></svg>`,
  share: `<svg ${SV}><path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M5 12v7a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-7"/></svg>`,
  moon: `<svg ${SV}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>`,
  mail: `<svg ${SV}><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 7 8.5-7"/></svg>`,
  knight: `<svg ${SV} stroke-width="1.7"><path d="M7 20h11M8 20c0-3 1.5-4.5 3.5-6.5-1.5.3-3 .2-4.2-.8L5.5 11 9 6.5V4l2 1.5c4 0 7 3 7 8.5V20" fill="currentColor" fill-opacity=".18"/><circle cx="11" cy="8.5" r=".6" fill="currentColor"/></svg>`,
  users: `<svg ${SV}><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.5 3.2-5.5 6.5-5.5s6 2 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.6c2.7.2 4.6 2 5 5"/></svg>`,
  cpu: `<svg ${SV}><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx=".5" fill="currentColor" stroke="none" opacity=".5"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/></svg>`,
  flip: `<svg ${SV}><path d="M7 4v16M7 4 4 7M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3"/></svg>`,
  checkers: `<svg ${SV}><ellipse cx="12" cy="15" rx="8" ry="3.5"/><path d="M4 15v-3c0-1.9 3.6-3.5 8-3.5s8 1.6 8 3.5v3"/><ellipse cx="12" cy="12" rx="4" ry="1.4"/></svg>`,
  c4: `<svg ${SV} stroke-width="1.6"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.6" fill="currentColor"/><circle cx="12" cy="13" r="1.6" fill="currentColor"/><circle cx="16" cy="9" r="1.6"/><circle cx="8" cy="15" r="1.6"/><circle cx="16" cy="15" r="1.6" fill="currentColor"/></svg>`,
  dots: `<svg ${SV}><path d="M5 5h7M5 5v7M12 5v7M5 12h7" stroke-width="2.4"/><g fill="currentColor" stroke="none"><circle cx="5" cy="5" r="1.7"/><circle cx="12" cy="5" r="1.7"/><circle cx="19" cy="5" r="1.7"/><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/><circle cx="5" cy="19" r="1.7"/><circle cx="12" cy="19" r="1.7"/><circle cx="19" cy="19" r="1.7"/></g></svg>`,
  spin: `<svg ${SV}><circle cx="12" cy="12" r="9"/><path d="M12 3v9l7.8 4.5M12 12l-7.8 4.5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/></svg>`,
  groups: `<svg ${SV} stroke-width="0"><g fill="currentColor"><rect x="3" y="3" width="8" height="5" rx="1.4"/><rect x="13" y="3" width="8" height="5" rx="1.4" opacity=".55"/><rect x="3" y="10" width="8" height="5" rx="1.4" opacity=".55"/><rect x="13" y="10" width="8" height="5" rx="1.4"/><rect x="3" y="17" width="18" height="4" rx="1.4"/></g></svg>`,
  hex: `<svg ${SV} stroke-width="1.7"><path d="M12 7.5 15.5 9.5v4L12 15.5 8.5 13.5v-4z" fill="currentColor" stroke="none"/><path d="M12 2.5 15.5 4.5v3M8.5 4.5 12 2.5M5 9.5V5.6L8.5 4.5M5 13.5 2 12V8M19 9.5V5.6L15.5 4.5M19 13.5l3-1.5V8M8.5 19.5 12 21.5l3.5-2M5 13.5v3.9l3.5 2M19 13.5v3.9l-3.5 2"/></svg>`,
  puzzle: `<svg ${SV}><path d="M4 8h3.5a2 2 0 1 1 4 0H15v3.5a2 2 0 1 1 0 4V19H4z"/><path d="M15 8h5v11h-5"/></svg>`,
  kid: `<svg ${SV}><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.3 2.1 2 3.5 2s2.5-.7 3.5-2"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/></svg>`,
  crown: `<svg ${SV}><path d="M4 18h16M5 15l-1.5-8 5 4L12 5l3.5 6 5-4-1.5 8z"/></svg>`,
  bracket: `<svg ${SV}><path d="M3 5h5v5H3M3 14h5v5H3M8 7.5h3v9H8M11 12h4M15 9h6v6h-6z"/></svg>`,
  ball: `<svg ${SV}><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9S14.5 18.5 12 21M12 3C9.5 5.5 8.2 8.5 8.2 12s1.3 6.5 3.8 9"/></svg>`,
  star: `<svg ${SV}><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.7l5.9-.9z"/></svg>`,
  cards: `<svg ${SV}><rect x="3" y="6" width="10" height="14" rx="2"/><path d="M8 4.5 9 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M8 11.5l1.2 1.2L11 10.5"/></svg>`,
  ttt: `<svg ${SV}><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/></svg>`,
  sun: `<svg ${SV}><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>`,
  cake: `<svg ${SV}><path d="M4 20h16M5 20v-6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6"/><path d="M5 16c1.5 1 2.5 1 3.5 0s2-1 3.5 0 2.5 1 3.5 0 2-1 3.5 0"/><path d="M12 12V9M12 6.5c-.8-.8-.8-1.8 0-3 .8 1.2.8 2.2 0 3z"/></svg>`,
  fire: `<svg ${SV}><path d="M12 21c-4 0-6.5-2.6-6.5-6.2 0-3.3 2.4-5.4 3.8-8.3.4 2 1.3 3 2.4 3.6C12 7.4 13 5 13.5 3c3 2.8 5 6.4 5 10 0 4.6-2.5 8-6.5 8z"/></svg>`
};
const icon = (name, cls) => { const t = document.createElement('template'); t.innerHTML = ICONS[name] || ''; const s = t.content.firstChild; if (s && cls) s.setAttribute('class', cls); return s; };

/* ---------------- chrome: title, toast, sheets, screen transitions ---------------- */
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms); }
function setTitle(s) { $('#ttl').textContent = s; document.title = s === 'Daycrest Play' ? s : `${s} · Daycrest Play`; }
let navTok = 0;
function screen(title, isHome = false, back = 'home') {   // start a fresh screen with a gentle entrance
  setTitle(title); view.innerHTML = ''; view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter'); clearInterval(words._poll); clearInterval(chessGame._poll);
  (screen.leave || []).forEach(f => { try { f(); } catch (e) {} }); screen.leave = [];
  screen.back = back; const b = $('#btnHome'); b.replaceChildren(icon(isHome ? 'crest' : 'back')); b.setAttribute('aria-label', isHome ? 'Daycrest Play' : 'Back');
  document.body.classList.remove('haskb'); return ++navTok;
}
function openSheet(label, ...kids) {
  const sh = $('#sheet'); sh.replaceChildren(h('div', { class: 'grab' }), ...kids); sh.setAttribute('aria-label', label || 'Panel');
  sh.scrollTop = 0; requestAnimationFrame(() => { sh.classList.add('show'); $('#scrim').classList.add('show'); });
  const f = sh.querySelector('textarea,input'); if (f) setTimeout(() => f.focus({ preventScroll: true }), 320);
}
function closeSheet() { $('#sheet').classList.remove('show'); $('#scrim').classList.remove('show'); if (closeSheet.onclose) { const f = closeSheet.onclose; closeSheet.onclose = null; f(); } }
$('#scrim').addEventListener('click', closeSheet);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#sheet').classList.contains('show')) closeSheet(); });
function confirmSheet(title, body, yes, danger = false) {   // in-app replacement for window.confirm
  return new Promise(res => { let done = false; const fin = v => { if (done) return; done = true; closeSheet.onclose = null; closeSheet(); res(v); };
    closeSheet.onclose = () => { if (!done) { done = true; res(false); } };
    openSheet(title, h('div', { class: 'q' }, title), body ? h('div', { class: 'muted' }, body) : null,
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => fin(false) }, 'Cancel'), h('button', { class: 'btn pri' + (danger ? ' danger' : ''), onclick: () => fin(true) }, yes))); });
}
const greet = () => { const hr = new Date().getHours(); return hr < 5 ? 'Up late' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening'; };
const initials = n => String(n || '?').trim().slice(0, 1).toUpperCase();
const longDate = iso => new Date(iso + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

/* ---------------- identity + backend ---------------- */
/* A device is signed in with an emailed code (session = {t, me}), or, on phones set up before the family
   version, connected with the family code (family = {code, players, vapid} plus me = {id, name}). */
const sess = () => LS.get('session', null);
const me = () => sess()?.me || LS.get('me', null);            // {id, name}
const fam = () => LS.get('family', null);
const players = () => LS.get('players', null) || fam()?.players || [];
const linked = () => !!(CONFIG.backend && me() && me().id !== 'solo' && (sess() || fam()));
const nameOf = id => id === 'ai' ? 'Computer' : (players().find(p => p.id === id)?.name) || 'Someone';
const AVC = 6;   // avatar colours: the same person gets the same colour everywhere, unless they picked one
const profOf = id => (players().find(p => p.id === id) || {}).p || (id === me()?.id ? LS.get('myprof', {}) : {});
const avClass = id => { const pc = profOf(id).c; if (pc >= 0 && pc < 8) return 'av c' + pc; let n = 0; for (const ch of String(id || '')) n = (n * 31 + ch.charCodeAt(0)) >>> 0; return 'av c' + (id === 'p1' ? 0 : id === 'p2' ? 1 : n % AVC); };
const avatar = (id, name) => { const e = profOf(id).e; return h('div', { class: avClass(id) + (e ? ' emo' : ''), 'aria-hidden': 'true' }, e || initials(name || nameOf(id))); };
async function api(a, body = {}) {
  if (!CONFIG.backend) throw new Error('nobackend');
  const s = sess(), f = fam();
  const auth = s ? { t: s.t } : { code: f ? f.code : undefined, p: me()?.id };
  const r = await fetch(CONFIG.backend, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ a, ...auth, ...body }) });
  const j = await r.json();
  if (j.error === 'signedout' && s) { LS.set('session', null); toast('You\'ve been signed out. Sign in again with your email.', 4000); setTimeout(() => go('home'), 50); }
  if (j.error) throw new Error(j.error); return j;
}
function rememberPlayers(list) { if (Array.isArray(list) && list.length) LS.set('players', list); }
function logEvent(type, data = {}) {   // fire-and-forget; queued offline
  const ev = { type, date: today(), data, ts: Date.now() };
  const q = LS.get('outbox', []); q.push(ev); LS.set('outbox', q.slice(-200)); flushOutbox();
}
async function flushOutbox() {
  if (!linked()) return; const q = LS.get('outbox', []); if (!q.length || flushOutbox.busy) return;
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
  const picked = new Set();
  const done = (answer) => { const a = LS.get('asked', {}); a[q.id] = 1; LS.set('asked', a); if (answer != null) { logEvent('answer', { qid: q.id, q: q.q, answer, context }); toast('Thanks. Noted for tomorrow.'); } closeSheet(); };
  const head = [h('div', { class: 'kick' }, 'Quick question'), h('div', { class: 'q' }, q.q)];
  if (q.kind === 'text') {
    const ta = h('textarea', { rows: 3, placeholder: 'Type anything…', 'aria-label': q.q });
    openSheet('Quick question', ...head, ta, h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => done(null) }, 'Skip'), h('button', { class: 'btn pri', onclick: () => done(ta.value.trim() || null) }, 'Send')));
  } else {
    const chips = h('div', { class: 'chips' }, (q.options || []).map(o => h('button', { class: 'chip', 'aria-pressed': 'false', onclick: (e) => {
      if (q.multi) { picked.has(o) ? picked.delete(o) : picked.add(o); e.currentTarget.classList.toggle('on'); e.currentTarget.setAttribute('aria-pressed', String(picked.has(o))); } else done(o); } }, o)));
    openSheet('Quick question', ...head, chips, h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => done(null) }, 'Skip'), q.multi ? h('button', { class: 'btn pri', onclick: () => done([...picked]) }, 'Send') : null));
  }
}
function rateGame(game, extra = {}) {
  const ans = {};
  const row = (key, label, opts) => [h('div', { class: 'q sm' }, label),
    h('div', { class: 'chips', role: 'group', 'aria-label': label }, opts.map(o => h('button', { class: 'chip', onclick: (e) => { ans[key] = o; e.currentTarget.parentNode.querySelectorAll('.chip').forEach(c => c.classList.remove('on')); e.currentTarget.classList.add('on'); } }, o)))];
  const note = h('textarea', { rows: 2, id: 'rgNote', placeholder: 'Optional' });
  openSheet('Rate today\'s ' + game, h('div', { class: 'kick' }, 'How was it?'), h('div', { class: 'q' }, game === 'chess' ? 'Rate that chess game' : `Rate today's ${game === 'wordle' ? 'Wordle' : game}`),
    ...row('difficulty', 'Difficulty', ['Too easy', 'Just right', 'Too hard']),
    ...row('fun', 'Fun', ['1', '2', '3', '4', '5']),
    h('div', { class: 'q sm' }, 'Anything to change?'), note,
    h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: closeSheet }, 'Skip'),
      h('button', { class: 'btn pri', onclick: () => { ans.note = note.value.trim(); logEvent('rate', { game, ...ans, ...extra }); closeSheet(); toast('Thanks! Tomorrow gets tuned to that.'); } }, 'Send')));
}

/* ---------------- on-screen keyboard ---------------- */
function keyboard(onKey, colors = {}) {
  const rows = ['QWERTYUIOP', 'ASDFGHJKL', '⏎ZXCVBNM⌫'];
  const kb = h('div', { class: 'kb', role: 'group', 'aria-label': 'Keyboard' }, rows.map(r => h('div', { class: 'kr' }, [...r].map(k => {
    const b = h('button', { class: (k === '⏎' || k === '⌫') ? 'wide' : '', 'data-k': k, 'aria-label': k === '⏎' ? 'Enter' : k === '⌫' ? 'Delete letter' : k, onpointerdown: (e) => { e.preventDefault(); onKey(k === '⏎' ? 'Enter' : k === '⌫' ? 'Backspace' : k); } }, k === '⏎' ? 'ENTER' : k === '⌫' ? icon('bksp') : k);
    if (colors[k]) b.classList.add(colors[k]); return b; }))));
  document.body.classList.add('haskb');
  return kb;
}
let keyHandler = null;
document.addEventListener('keydown', e => { if (!keyHandler || e.metaKey || e.ctrlKey || e.altKey) return; if ($('#sheet').classList.contains('show')) return; if (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return; keyHandler(e); });

/* ---------------- add-ons ----------------
   The newer games live in their own files (daily.js, trivia.js, boards.js, kids.js, social.js) and plug in here:
   routes for their screens, cards for the home page (each a function of the family state that returns cards),
   and hooks the core screens call. */
const HOME = { yours: [], daily: [], family: [], week: [], kids: [], fam: [], together: [] };   // yours: "Your move" on Today; family/week/kids: Play; fam and together: Family
const HOOK = { reactBar: () => null, together: null, datesRows: null, datesToday: null };   // datesRows/datesToday: anniversaries from family.js
const TODAY_LBL = { crossword: 'Crossword', wordle: 'Wordle', groups: 'Groups', honeycomb: 'Honeycomb', chesspuzzle: 'Chess puzzle', trivia: 'Trivia' };
const pillDone = (txt) => h('span', { class: 'pill go' }, icon('check'), txt);
const sectHead = (t, more) => h('div', { class: 'sect' + (more ? ' withmore' : '') }, t, more || '');
function chipRow(label, opts, get, set) {   // a labelled row of choice chips, one on at a time
  return [h('div', { class: 'q sm' }, label), h('div', { class: 'chips', role: 'group', 'aria-label': label }, opts.map(([v, l]) => h('button', { class: 'chip' + (get() === v ? ' on' : ''), 'aria-pressed': String(get() === v),
    onclick: e => { set(v); e.currentTarget.parentNode.querySelectorAll('.chip').forEach(c => { c.classList.toggle('on', c === e.currentTarget); c.setAttribute('aria-pressed', String(c === e.currentTarget)); }); } }, l)))];
}
const shuffle = (a, rnd = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const seeded = seed => { let x = 0; for (const ch of String(seed)) x = (x * 31 + ch.charCodeAt(0)) >>> 0; x = x || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };
const dayNum = (iso = today()) => Math.floor(new Date(iso + 'T12:00:00Z').getTime() / 864e5);

/* ---------------- HOME ---------------- */
function gameCard({ ic, tone, title, sub, status, onclick, off }) {
  return h('button', { class: 'card game' + (off ? ' off' : ''), onclick: off ? null : onclick, 'aria-disabled': off ? 'true' : null, type: 'button' },
    h('div', { class: 'gi ' + tone + (off ? ' dim' : '') }, icon(ic)), h('div', { class: 'meta' }, h('b', {}, title), h('div', { class: 'small muted' }, sub)),
    status || (off ? null : icon('chev', 'chev')));
}
const skCard = () => h('div', { class: 'card game off', 'aria-hidden': 'true' }, h('div', { class: 'sk', style: 'width:48px;height:48px;border-radius:14px' }),
  h('div', { class: 'meta' }, h('div', { class: 'sk', style: 'height:14px;width:55%' }), h('div', { class: 'sk', style: 'height:11px;width:35%;margin-top:8px' })));
/* The four tabs along the bottom: Today (daily puzzles and anything waiting on you), Play (family games, the
   Sunday tournament and, if you turn it on, the kids' corner), Family (birthdays, the board, the leaderboard and
   the family list) and Sports (brackets and fantasy leagues, only while their seasons are on). */
const TABS = [['home', 'Today', 'sun'], ['play', 'Play', 'knight'], ['fam', 'Family', 'users'], ['sports', 'Sports', 'ball']];
function paintTabs(base) {
  const nav = $('#tabs'); if (!nav) return; const on = TABS.some(t => t[0] === base) && me() && !document.body.classList.contains('setup');
  document.body.classList.toggle('tabbed', !!on); if (!on) return; LS.set('tab', base);
  nav.replaceChildren(...TABS.map(([r, l, ic]) => h('button', { class: 'tab' + (r === base ? ' on' : ''), type: 'button', 'aria-current': r === base ? 'page' : null, onclick: () => { if (r === base) window.scrollTo({ top: 0, behavior: 'smooth' }); else go(r); } }, icon(ic), h('span', {}, l))));
}
const runCards = (arr, st) => arr.flatMap(f => { try { const r = f(st); return r == null ? [] : [].concat(r); } catch (e) { console.warn(e); return []; } });
/* Birthdays: asked once of everyone signed in with an email (and of each new account right after its first sign-in). */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const bdayTxt = b => b ? `${MONTHS[b.m - 1].slice(0, 3)} ${b.d}${b.y ? ', ' + b.y : ''}` : '';
function daysTo(b) {   // days until the next birthday, 0 on the day (Feb 29 birthdays fall on Feb 28 in other years)
  const n = new Date(); const t0 = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  const on = y => { const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0); return new Date(y, b.m - 1, b.m === 2 && b.d === 29 && !leap ? 28 : b.d); };
  let d = on(t0.getFullYear()); if (d < t0) d = on(t0.getFullYear() + 1); return Math.round((d - t0) / 864e5);
}
function bdayFields(b = {}, idp = 'bd') {
  const m = h('select', { id: idp + 'M', 'aria-label': 'Month' }, h('option', { value: '' }, 'Month'), MONTHS.map((nm, i) => h('option', { value: i + 1, selected: b.m === i + 1 }, nm)));
  const d = h('select', { id: idp + 'D', 'aria-label': 'Day' }, h('option', { value: '' }, 'Day'), Array.from({ length: 31 }, (_, i) => h('option', { value: i + 1, selected: b.d === i + 1 }, String(i + 1))));
  const y = h('input', { type: 'number', id: idp + 'Y', inputmode: 'numeric', min: 1900, max: new Date().getFullYear(), placeholder: 'Year', value: b.y || '', 'aria-label': 'Year, optional' });
  const el = h('div', { class: 'bdrow' }, m, d, y);
  return { el, val: () => ({ m: +m.value || 0, d: +d.value || 0, y: y.value ? +y.value : '' }) };
}
function bdayGate(st) {   // a required step: returns true when it took over the screen
  if (!st || !st.needBday || !sess()) return false;
  screen('Your birthday', true); document.body.classList.remove('tabbed'); $('#btnSettings').style.visibility = 'hidden';
  const f = bdayFields(); const btn = h('button', { class: 'btn pri block', style: 'margin-top:14px', onclick: save }, 'Save my birthday');
  view.append(h('div', { class: 'hero center' }, h('div', { class: 'gi gold', style: 'width:64px;height:64px;margin:6px auto 12px;border-radius:18px' }, icon('cake')), h('h1', { class: 'h1' }, `When's your birthday, ${me().name}?`),
    h('div', { class: 'sub' }, 'So the family never misses it.')), h('div', { class: 'card' }, h('label', { style: 'margin-top:0' }, 'Birthday'), f.el,
    h('div', { class: 'small muted', style: 'margin-top:8px' }, 'Everyone in the family sees the month and day. The year is optional, and only you and the organizer see it.'), btn));
  async function save() { const v = f.val(); if (!v.m || !v.d) { toast('Pick the month and day'); return; } btn.disabled = true;
    try { const r = await api('birthday', v); if (!r.ok) { btn.disabled = false; toast('That date doesn\'t look right'); return; } toast('Saved. Thanks!'); go(LS.get('tab', 'home')); }
    catch (e) { btn.disabled = false; toast('Couldn\'t save: ' + e.message); } }
  return true;
}
async function home() {   // the Today tab
  keyHandler = null; const tok = screen('Daycrest Play', true);
  if (!me()) return setup();
  const hero = h('div', { class: 'hero' }, h('div', { class: 'date' }, new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })),
    h('h1', {}, `${greet()}, ${me().name}`), h('div', { class: 'sub' }, 'Your daily puzzles'));
  const list = h('div', { 'aria-busy': 'true' }, h('div', { class: 'sect' }, 'Today\'s puzzles'), skCard(), skCard(), skCard());
  view.append(hero, list);
  await loadDay(); if (tok !== navTok) return;
  const d = today(); const ws = DAY && DAY.wordle ? LS.get('wd-' + DAY.date, {}) : LS.get('wd-' + d, {});
  const st = await fetchState();
  if (tok !== navTok) return; if (bdayGate(st)) return;
  const XI = { daycrest: ['grid', 'green'], classic: ['paper', 'ink'], mini: ['mini', 'blue'] };
  let total = 0, solved = 0;
  const xwCards = XWS().map(x => { const s = LS.get(xwKey(x.id), {}); total++; if (s.solved) solved++; const [ic, tone] = XI[x.id] || ['grid', 'green'];
    return gameCard({ ic, tone, title: x.name || 'Crossword', sub: x.title || '', onclick: () => go('crossword-' + x.id),
      status: s.solved ? h('span', { class: 'pill go' }, icon('check'), s.revealed ? 'Revealed' : (s.secs ? fmt(s.secs) : 'Solved')) : null }); });
  if (DAY && DAY.wordle) { total++; if (ws.done) solved++; }
  const daily = runCards(HOME.daily, st); daily.forEach(c => { if (c.dataset.daily) { total++; if (c.dataset.done === '1') solved++; } });
  // Your move: every family game waiting on you, plus anything the add-ons add (a tournament match, a draft pick)
  const pid = me().id; const turnGames = (st && st.games || []).filter(g => !g.over && g.turn === pid && KINDS[g.kind]).sort((a, b) => new Date(a.updated) - new Date(b.updated));
  const yours = [...turnGames.map(g => { const T = KINDS[g.kind]; const opp = g.players.find(p => p !== pid);
    const fresh = g.updated && Date.now() - new Date(g.updated).getTime() < 30 * 864e5 && opp !== 'ai';
    return gameCard({ ic: T.icon, tone: T.tone, title: T.short || T.title, sub: `Against ${opp === 'ai' ? 'the computer' : nameOf(opp)}${fresh ? ' · ' + ago(g.updated) : ''}`, onclick: () => go(g.kind + '-' + g.id), status: h('span', { class: 'pill turn' }, 'Your turn') }); }),
    ...runCards(HOME.yours, st)];
  const tSect = h('div', { class: 'sect' }, 'Today\'s puzzles');
  list.replaceChildren(...(yours.length ? [h('div', { class: 'sect' }, 'Your move'), ...yours] : []), tSect,
    ...(xwCards.length ? xwCards : [gameCard({ ic: 'grid', tone: 'green', title: 'Crosswords', sub: 'Today\'s puzzles aren\'t posted yet', off: true })]),
    DAY && DAY.wordle ? gameCard({ ic: 'tiles', tone: 'gold', title: 'Daycrest Wordle', sub: DAY.wordle.hint ? `Theme: ${DAY.wordle.hint}` : 'Six tries, five letters', onclick: () => go('wordle'),
      status: ws.done ? h('span', { class: 'pill go' }, ws.won ? `${ws.rows.length}/6` : 'X/6') : null })
      : gameCard({ ic: 'tiles', tone: 'gold', title: 'Daycrest Wordle', sub: 'Today\'s word isn\'t posted yet', off: true }),
    ...daily);
  list.removeAttribute('aria-busy');
  if (DAY && DAY.date !== d) list.insertBefore(h('div', { class: 'note' }, icon('info'), `Today's puzzles aren't out yet. Showing the latest set, from ${longDate(DAY.date)}.`), tSect.nextSibling);
  $('.sub', hero).textContent = !total ? 'New puzzles come with the morning pages' : solved === total ? `All ${total} solved. Nicely done.` : `${solved} of ${total} solved` + (yours.length ? ` · ${yours.length} waiting on you` : '');
  const bdToday = players().filter(p => p.b && daysTo(p.b) === 0);
  if (bdToday.length) view.insertBefore(h('div', { class: 'note bday' }, icon('cake'), bdToday.some(p => p.id === pid) ? `Happy birthday, ${me().name}! 🎂` : `It's ${bdToday.map(p => p.name).join(' and ')}'s birthday today 🎂`), list);
  (HOOK.datesToday ? HOOK.datesToday(st) : []).forEach(t => view.insertBefore(h('div', { class: 'note bday' }, icon('star'), t), list));
  if (fam() && !sess() && linked() && st && st.v2) view.insertBefore(h('div', { class: 'card upgrade' }, h('div', { class: 'row', style: 'flex-wrap:nowrap;align-items:flex-start;gap:12px' }, h('div', { class: 'gi gold', style: 'width:40px;height:40px;border-radius:12px' }, icon('mail')),
      h('div', {}, h('div', { class: 'q' }, 'Add your email'), h('div', { class: 'small muted' }, `Sign in with your email from now on, so you can play on any phone. Your games and scores stay with you, ${me().name}.`))),
    h('button', { class: 'btn pri block', style: 'margin-top:12px', onclick: linkEmail }, 'Add my email')), list);
  view.append(h('div', { class: 'sect' }, 'Shape tomorrow'), h('div', { class: 'card' }, h('div', { class: 'q' }, 'Teach the system'), h('div', { class: 'small muted', style: 'margin-top:2px' }, 'Your answers shape tomorrow\'s crossword, Wordle word and questions.'),
    h('div', { class: 'row', style: 'margin-top:12px' }, h('button', { class: 'btn', onclick: () => ask('home') }, 'Answer a question'), h('button', { class: 'btn', onclick: () => ask('home', { id: 'free-' + Date.now(), q: 'Tell the system something you love (a band, show, food, hobby…)', kind: 'text' }) }, 'Tell it something'))));
  if (!LS.get('pushOn', false) && 'Notification' in window) view.append(h('div', { class: 'card' }, h('div', { class: 'row', style: 'flex-wrap:nowrap;align-items:flex-start;gap:12px' }, h('div', { class: 'gi green', style: 'width:40px;height:40px;border-radius:12px' }, icon('bell')),
    h('div', {}, h('div', { class: 'q' }, 'Notifications'), h('div', { class: 'small muted' }, 'A daily reminder plus a ping when it\'s your turn.' + (isIOS() && !standalone() ? ' On iPhone: Share → Add to Home Screen first, then open it from there.' : '')))),
    h('button', { class: 'btn pri block', style: 'margin-top:12px', onclick: enablePush }, 'Turn on notifications')));
  flushOutbox();
}
const kidsOn = () => !!(linked() ? profOf(me().id).k : LS.get('myprof', {}).k) || LS.get('kidsLocal', false);
async function play() {   // the Play tab
  keyHandler = null; const tok = screen('Play', true); if (!me()) return setup();
  const list = h('div', { 'aria-busy': 'true' }, h('div', { class: 'sect' }, 'Family games'), skCard(), skCard(), skCard()); view.append(list);
  const st = await fetchState(); if (tok !== navTok) return; if (bdayGate(st)) return;
  const twoCard = (kind) => { const T = KINDS[kind]; const gs = (st && st.games || []).filter(x => x.kind === kind);
    const mine = gs.filter(x => !x.over && x.turn === me().id).length, live = gs.filter(x => !x.over).length;
    const sub = !linked() ? T.pitch : mine ? (mine === 1 ? `Your move against ${nameOf(gs.find(x => !x.over && x.turn === me().id).players.find(p => p !== me().id))}` : `Your move in ${mine} games`)
      : live ? `${live} game${live > 1 ? 's' : ''} going · waiting on ${live > 1 ? 'the others' : nameOf(gs.find(x => !x.over).turn)}` : T.pitch;
    return gameCard({ ic: T.icon, tone: T.tone, title: T.title, sub, onclick: () => go(kind), status: mine ? h('span', { class: 'pill turn' }, mine > 1 ? `${mine} turns` : 'Your turn') : null }); };
  list.replaceChildren(h('div', { class: 'sect' }, 'Family games'), ...Object.keys(KINDS).filter(k => !KINDS[k].hidden).map(twoCard), ...runCards(HOME.family, st));
  const week = runCards(HOME.week, st); if (week.length) list.append(h('div', { class: 'sect' }, 'This week'), ...week);
  if (kidsOn()) { const kids = runCards(HOME.kids, st); if (kids.length) list.append(h('div', { class: 'sect' }, 'Kids\' corner'), ...kids); }
  else list.append(h('div', { class: 'small muted hintline' }, 'Kids\' games are hidden. ', h('button', { class: 'linkbtn', onclick: () => go(linked() ? 'profile' : 'settings') }, 'Turn on the kids\' corner')));
  list.removeAttribute('aria-busy');
}
async function famTab() {   // the Family tab
  keyHandler = null; const tok = screen('Family', true); if (!me()) return setup();
  if (!linked()) { view.append(h('div', { class: 'card center' }, icon('users'), h('h2', {}, 'Play with your family'), h('div', { class: 'muted' }, 'Sign in with your email to see the family, their birthdays and the leaderboard.'), h('button', { class: 'btn pri', style: 'margin-top:12px', onclick: () => { LS.set('me', null); go('home'); } }, 'Sign in'))); return; }
  const box = h('div', { 'aria-busy': 'true' }, skCard(), skCard()); view.append(box);
  const st = await fetchState(); if (tok !== navTok) return; if (bdayGate(st)) return;
  const pid = me().id; const ps = players();
  const out = [];
  // birthdays: everyone's next one, soonest first
  const withB = ps.filter(p => p.b).map(p => ({ ...p, n: daysTo(p.b) })).sort((a, b) => a.n - b.n), noB = ps.filter(p => !p.b);
  const dRows = HOOK.datesRows ? HOOK.datesRows(st, pid) : [];
  if (withB.length || noB.length || dRows.length) {
    const when = n => n === 0 ? 'Today 🎂' : n === 1 ? 'Tomorrow' : n < 14 ? `In ${n} days` : '';
    const age = p => { if (!p.b.y) return ''; const n = new Date(); let a = n.getFullYear() - p.b.y; if (p.n > 0) a = a + 1; return ` · turns ${a}`; };
    const bRows = withB.map(p => ({ n: p.n, el: () => h('div', { class: 'li' + (p.n === 0 ? ' me' : '') }, avatar(p.id, p.name), h('div', { class: 'lt' }, h('b', {}, p.id === pid ? `${p.name} (you)` : p.name),
      h('span', { class: 'small muted' }, MONTHS[p.b.m - 1] + ' ' + p.b.d + (p.n === 0 ? '' : age(p)))), when(p.n) ? h('span', { class: 'pill' + (p.n === 0 ? ' go' : '') }, when(p.n)) : '',
      p.id === pid ? h('button', { class: 'btn quiet', onclick: () => bdaySheet(p) }, 'Change') : '') }));
    out.push(h('div', { class: 'sect withmore' }, dRows.length || routes.dates ? 'Birthdays and dates' : 'Birthdays', routes.dates && st && st.v23 ? h('button', { class: 'linkbtn', onclick: () => go('dates') }, dRows.length ? 'Edit dates' : 'Add an anniversary') : ''),
      h('div', { class: 'list' }, bRows.concat(dRows).sort((a, b) => a.n - b.n).map(r => r.el(r.n))),
      noB.length ? h('div', { class: 'small muted hintline' }, `No birthday yet for ${noB.map(p => p.id === pid ? 'you' : p.name).join(', ')}. ${noB.some(p => p.id !== pid) ? 'They\'ll be asked next time they open the app.' : ''}`) : '');
  }
  const today = st && st.today && Object.keys(st.today).length ? st.today : null;
  if (today) { const order = ps.slice().sort((a, b) => (today[b.id] ? 1 : 0) - (today[a.id] ? 1 : 0));
    out.push(h('div', { class: 'sect' }, 'Today on the board'), h('div', { class: 'card' }, h('div', { class: 'board-today' }, order.map(p => { const r = today[p.id] || {};
      const bits = Object.keys(TODAY_LBL).filter(k => r[k]).map(k => [TODAY_LBL[k] + ' ', r[k]]);
      return h('div', { class: 'who' }, avatar(p.id, p.name), h('div', { class: 'res' }, h('b', {}, p.id === pid ? 'You' : p.name), ' · ',
        bits.length ? bits.map(([k, v], j) => [j ? ' · ' : '', k, h('b', {}, v)]).flat() : 'not yet')); })))); }
  const tog = runCards(HOME.together, st); if (tog.length) out.push(h('div', { class: 'sect' }, 'Together'), ...tog);
  const more = runCards(HOME.fam, st);
  out.push(h('div', { class: 'sect' }, 'The family'), ...more, h('button', { class: 'card game', type: 'button', onclick: () => go('family') },
    h('div', { class: 'faces' }, ps.slice(0, 5).map(p => avatar(p.id, p.name))), h('div', { class: 'meta' }, h('b', {}, 'Your family'), h('div', { class: 'small muted' }, ps.length > 1 ? `${ps.length} players · add someone` : 'Add your family')), icon('chev', 'chev')),
    routes.profile ? gameCard({ ic: 'star', tone: 'wine', title: 'Your profile', sub: 'Picture, colour, tagline and the kids\' corner', onclick: () => go('profile') }) : '');
  box.replaceChildren(...out); box.removeAttribute('aria-busy');
  function bdaySheet(p) { const f = bdayFields(p.b, 'cb'); const btn = h('button', { class: 'btn pri block', onclick: async () => { const v = f.val(); if (!v.m || !v.d) { toast('Pick the month and day'); return; } btn.disabled = true;
      try { const r = await api('birthday', v); if (!r.ok) { btn.disabled = false; toast('That date doesn\'t look right'); return; } closeSheet(); toast('Saved'); famTab(); } catch (e) { btn.disabled = false; toast('Couldn\'t save: ' + e.message); } } }, 'Save');
    openSheet('Your birthday', h('div', { class: 'q' }, 'Your birthday'), f.el, h('div', { class: 'small muted', style: 'margin:8px 0' }, 'The year is optional, and only you and the organizer see it.'), h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: closeSheet }, 'Cancel'), btn)); }
}

/* ---------------- CROSSWORD ---------------- */
function crossword(id, room) {   // room: a "solve together" game from the server; letters sync with everyone in it
  const all = XWS(); const X = all.find(x => x.id === id) || (room ? null : all[0]);
  screen(X ? (X.name || 'Crossword') + (room ? ' · together' : '') : 'Crossword', false, room ? 'home' : 'home');
  if (!X) { view.append(h('div', { class: 'card center' }, icon('grid'), h('h2', {}, room ? 'That puzzle has moved on' : 'Not posted yet'), h('div', { class: 'muted' }, room ? `This room was for ${room.name || 'a crossword'} on ${longDate(room.date)}, and the app now has a newer set.` : 'Today\'s crossword goes up with the morning pages.'))); return; }
  const R = X.R, C = X.C, S = dec(X.s), key = room ? 'xr-' + room.id : xwKey(X.id);
  const st = room ? { fill: { ...(room.fill || {}) }, t0: room.created || Date.now(), solved: !!room.over, secs: room.secs, revealed: room.revealed, votes: LS.get(key, {}).votes || {} }
    : LS.get(key, { fill: {}, t0: Date.now(), solved: false, votes: {} }); if (!st.t0) st.t0 = Date.now();
  const save = () => room ? LS.set(key, { votes: st.votes }) : LS.set(key, st);
  let queue = {}, flushT = null, ver = room ? room.version || 0 : 0, by = room ? room.by || {} : {};
  async function flush(extra = {}) {   // send our letters; take everyone else's back
    clearTimeout(flushT); flushT = null; const cells = queue; queue = {};
    try { const r = await api('xfill', { id: room.id, cells, ...extra }); if (r.version) ver = r.version; merge(r.fill || {}, r.by || {}); if (r.over && !st.solved) finishTogether(); }
    catch (e) { Object.assign(queue, cells, queue); toast('Couldn\'t sync. Trying again…'); flushT = setTimeout(flush, 5000); }
  }
  function merge(fill, nb) { by = nb; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const k = r + ',' + c; if (!open(r, c) || k in queue) continue; const ch = fill[k] || '';
    if ((st.fill[k] || '') !== ch) { st.fill[k] = ch; els[r * C + c].querySelector('.v').textContent = ch; } els[r * C + c].dataset.by = by[k] && by[k] !== me().id ? avClass(by[k]).split(' ')[1] : ''; } paint(); }
  function finishTogether() { st.solved = true; view.classList.add('solved'); document.body.classList.remove('haskb'); view.prepend(banner()); paint(); }
  const open = (r, c) => r >= 0 && c >= 0 && r < R && c < C && S[r * C + c] !== '.';
  const sol = (r, c) => S[r * C + c];
  let dir = 'A', pos = null;
  const wordAt = (r, c, d) => { const [dr, dc] = d === 'A' ? [0, 1] : [1, 0]; if (!open(r, c) || !(open(r - dr, c - dc) || open(r + dr, c + dc))) return null; while (open(r - dr, c - dc)) { r -= dr; c -= dc; } const o = []; while (open(r, c)) { o.push([r, c]); r += dr; c += dc; } return o; };
  const numAt = (r, c) => X.n[r + ',' + c];
  const clueOf = (w, d) => { const n = numAt(w[0][0], w[0][1]); const x = X.cl[d].find(q => q[0] == n); return { n, d, t: x ? x[1] : '', L: w.length }; };
  const allWords = []; ['A', 'D'].forEach(d => X.cl[d].forEach(([n]) => { const k = Object.keys(X.n).find(k => X.n[k] == n); if (!k) return; const [r, c] = k.split(',').map(Number); const w = wordAt(r, c, d); if (w) allWords.push({ d, n, w }); }));
  const cell = Math.min(60, Math.max(16, Math.floor(Math.min(Math.min(window.innerWidth - 40, 560) / C, (window.innerHeight - 360) / R))));
  const dense = [...S].filter(ch => ch !== '.').length / (R * C) > 0.6;
  const grid = h('div', { class: 'xw' + (dense ? ' dense' : ''), role: 'grid', 'aria-label': `${X.name || 'Crossword'}, ${R} by ${C}`, style: `grid-template-columns:repeat(${C},${cell}px);grid-auto-rows:${cell}px;font-size:${Math.round(cell * .56)}px` });
  const els = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const e = h('div', { class: 'c' + (open(r, c) ? '' : ' b') }); if (open(r, c)) { const n = numAt(r, c); if (n) e.append(h('span', { class: 'n' }, n)); e.append(h('span', { class: 'v' }, st.fill[r + ',' + c] || ''));
      e.addEventListener('click', () => { if (pos && pos[0] === r && pos[1] === c) { const o = dir === 'A' ? 'D' : 'A'; if (wordAt(r, c, o)) dir = o; } else { pos = [r, c]; if (!wordAt(r, c, dir)) dir = dir === 'A' ? 'D' : 'A'; } paint(); }); }
    els.push(e); grid.append(e);
  }
  const clueText = h('div', { class: 't', role: 'button', tabindex: '0', 'aria-live': 'polite', onclick: () => { const o = dir === 'A' ? 'D' : 'A'; if (pos && wordAt(pos[0], pos[1], o)) { dir = o; paint(); } } }, 'Tap a square to start');
  const bar = h('div', { class: 'cluebar' }, h('button', { onclick: () => jump(-1), 'aria-label': 'Previous clue' }, icon('left')), clueText, h('button', { onclick: () => jump(1), 'aria-label': 'Next clue' }, icon('chev')));
  const list = h('div', { class: 'cluelist' });
  const timer = h('span', { class: 'timer', id: 'xwTime', 'aria-label': 'Time' }, icon('clock'), h('span', {}, ''));
  const tools = h('div', { class: 'tools' }, h('button', { class: 'btn', onclick: check }, 'Check'), timer, h('button', { class: 'btn', id: 'xwRev', onclick: reveal }, 'Reveal'));
  const together = !room && linked() && HOOK.together ? h('button', { class: 'btn block quiet together', onclick: () => HOOK.together(X, st) }, icon('users'), 'Solve this one together') : '';
  const roomBar = room ? h('div', { class: 'roombar' }, h('div', { class: 'faces' }, room.players.map(p => avatar(p))), h('div', { class: 'small' }, h('b', {}, 'Solving together'), h('br', {}),
    room.players.filter(p => p !== me().id).map(nameOf).join(', ') + ' · letters show up for everyone')) : '';
  const voteLbl = { up: 'Good clue', down: 'Weak clue', hard: 'Too hard' };
  ['A', 'D'].forEach(d => { list.append(h('h3', {}, d === 'A' ? 'Across' : 'Down')); X.cl[d].forEach(([n, t, L]) => {
    const vid = n + d; const vb = (v, lab) => h('button', { class: (st.votes[vid] === v ? 'on' : ''), 'aria-label': voteLbl[v], title: voteLbl[v], onclick: (e) => { st.votes[vid] = v; save(); e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.classList.remove('on')); e.currentTarget.classList.add('on'); logEvent('vote', { game: 'crossword', id: X.id, clue: vid, text: t, answer: answerOf(d, n), vote: v }); } }, lab);
    list.append(h('div', { class: 'cl', id: 'cl' + vid }, h('div', { class: 'tx', onclick: () => { const w = allWords.find(x => x.d === d && x.n == n); if (w) { dir = d; pos = w.w[0]; paint(); window.scrollTo({ top: 0, behavior: 'smooth' }); } } }, h('span', { class: 'num' }, n), `${t} (${L})`),
      h('div', { class: 'vote' }, vb('up', '👍'), vb('down', '👎'), vb('hard', '🤯'))));
  }); });
  const answerOf = (d, n) => { const w = allWords.find(x => x.d === d && x.n == n); return w ? w.w.map(([r, c]) => sol(r, c)).join('') : ''; };
  const banner = () => h('div', { class: 'banner', role: 'status' }, icon('trophy'), h('div', {}, h('b', {}, st.revealed ? 'Answers revealed' : room ? 'Solved together' + (st.secs ? ` in ${fmt(st.secs)}` : '') : `Solved in ${fmt(st.secs || 0)}`), h('div', { class: 'small' }, 'Rate any clue below with 👍 👎 or 🤯.')));
  const kb = keyboard(k => type(k));
  view.append(st.solved ? banner() : '', roomBar, bar, h('div', { class: 'xw-wrap' }, grid), tools, together, list, h('div', { style: 'height:12px' }), kb);
  if (room) { merge(st.fill, by); const poll = setInterval(async () => { if (document.hidden || flushT) return; try { const s2 = await api('game', { id: room.id }); if ((s2.version || 0) !== ver) { ver = s2.version; merge(s2.game.fill || {}, s2.game.by || {}); if (s2.game.over && !st.solved) finishTogether(); } } catch (e) {} }, 4000);
    screen.leave.push(() => { clearInterval(poll); if (flushT) flush(); }); }
  if (st.solved) { view.classList.add('solved'); document.body.classList.remove('haskb'); } else view.classList.remove('solved');
  function v(r, c) { return st.fill[r + ',' + c] || ''; }
  function set(r, c, ch) { st.fill[r + ',' + c] = ch; const e = els[r * C + c]; e.querySelector('.v').textContent = ch; e.dataset.by = ''; if (ch) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } save();
    if (room) { queue[r + ',' + c] = ch; if (!flushT) flushT = setTimeout(flush, 700); } }
  function paint() {
    els.forEach(e => e.classList.remove('cur', 'w')); list.querySelectorAll('.cl').forEach(e => e.classList.remove('on'));
    allWords.forEach(({ d, n, w }) => { const el = $('#cl' + n + d, list); if (el) el.classList.toggle('done', w.every(([r, c]) => v(r, c))); });
    if (!pos) return; const w = wordAt(pos[0], pos[1], dir); if (w) { w.forEach(([r, c]) => els[r * C + c].classList.add('w')); const q = clueOf(w, dir); clueText.replaceChildren(h('span', { class: 'num' }, `${q.n} ${dir === 'A' ? 'Across' : 'Down'}`), `${q.t} (${q.L})`); const el = $('#cl' + q.n + dir, list); if (el) el.classList.add('on'); }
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
    if (w && w.every(([r, c]) => v(r, c))) { const right = w.every(([r, c]) => v(r, c) === sol(r, c)); if (right && !st['done' + w[0]]) { st['done' + w[0]] = 1; save(); w.forEach(([r, c]) => { const e = els[r * C + c]; e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash'); }); } }
    const full = allWords.every(({ w }) => w.every(([r, c]) => v(r, c)));
    if (full) { const ok = allWords.every(({ w }) => w.every(([r, c]) => v(r, c) === sol(r, c)));
      if (ok && !st.solved) { st.solved = true; st.secs = Math.round((Date.now() - st.t0) / 1000); save(); view.classList.add('solved'); document.body.classList.remove('haskb'); const tm = fmt(st.secs);
        view.prepend(banner()); window.scrollTo({ top: 0, behavior: 'smooth' });
        if (room) { flush({ solved: true, secs: st.secs }); toast('Solved together!', 3000); return; }
        logEvent('solved', { game: 'crossword', id: X.id, name: X.name, secs: st.secs, time: tm }); toast(`Solved in ${tm}! Vote on clues below (👍 👎 🤯).`, 4000); setTimeout(() => rateGame(X.name || 'crossword', { id: X.id, secs: st.secs }), 1400); }
      else if (!ok) toast('Grid is full, but something is off. Try Check.'); }
  }
  function check() { let bad = 0; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (open(r, c) && v(r, c)) { const good = v(r, c) === sol(r, c); els[r * C + c].classList.add(good ? 'good' : 'bad'); if (!good) bad++; }
    logEvent('check', { game: 'crossword', id: X.id, bad }); setTimeout(() => els.forEach(e => e.classList.remove('good', 'bad')), 2200); toast(bad ? `${bad} letter${bad > 1 ? 's' : ''} to fix` : 'All filled letters are right'); }
  const unlocked = () => { const t = new Date(DAY.date + 'T00:00:00'); t.setHours(REVEAL()); return new Date() >= t; };
  async function reveal() { if (!unlocked()) { toast(`Answers unlock at ${REVEAL() % 12 || 12} ${REVEAL() < 12 ? 'AM' : 'PM'}`); return; }
    if (!st.solved && !(await confirmSheet('Reveal the answers?', 'This fills in the whole grid and ends today\'s solve.', 'Reveal'))) return;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (open(r, c)) set(r, c, sol(r, c)); logEvent('reveal', { game: 'crossword', id: X.id }); const was = st.solved; if (room && !was) flush({ solved: true, revealed: true, secs: Math.round((Date.now() - st.t0) / 1000) }); if (!was) st.secs = Math.round((Date.now() - st.t0) / 1000); st.solved = true; st.revealed = true; save(); view.classList.add('solved'); document.body.classList.remove('haskb'); if (!was) view.prepend(banner()); paint(); }
  $('#xwRev').disabled = !unlocked();
  const tick = () => { const s = st.solved ? (st.secs || 0) : Math.round((Date.now() - st.t0) / 1000); const el = $('#xwTime span'); if (el) el.textContent = fmt(s); };
  clearInterval(crossword._t); crossword._t = setInterval(tick, 1000); tick();
  keyHandler = e => { if (e.key.startsWith('Arrow')) { e.preventDefault(); const m = { ArrowRight: [0, 1, 'A'], ArrowLeft: [0, -1, 'A'], ArrowDown: [1, 0, 'D'], ArrowUp: [-1, 0, 'D'] }[e.key]; if (!pos) return jump(1); if (dir !== m[2] && wordAt(pos[0], pos[1], m[2])) { dir = m[2]; } else { let r = pos[0] + m[0], c = pos[1] + m[1]; while (r >= 0 && c >= 0 && r < R && c < C) { if (open(r, c)) { pos = [r, c]; break; } r += m[0]; c += m[1]; } } paint(); return; }
    if (e.key === 'Tab') { e.preventDefault(); jump(e.shiftKey ? -1 : 1); return; } if (e.key === ' ') { e.preventDefault(); const o = dir === 'A' ? 'D' : 'A'; if (pos && wordAt(pos[0], pos[1], o)) { dir = o; paint(); } return; }
    if (e.key === 'Backspace' || e.key === 'Enter') { e.preventDefault(); type(e.key); return; } if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); type(e.key.toUpperCase()); } };
  jump(1);
}
const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/* ---------------- WORDLE ---------------- */
async function wordle() {
  const tok = screen('Wordle');
  if (!DAY || !DAY.wordle) { view.append(h('div', { class: 'card center' }, icon('tiles'), h('h2', {}, 'Not posted yet'), h('div', { class: 'muted' }, 'Today\'s word goes up with the morning pages.'))); return; }
  const ANS = dec(DAY.wordle.a).toUpperCase(), key = 'wd-' + DAY.date; const st = LS.get(key, { rows: [], done: false, won: false });
  let cur = ''; const D = await dict(); if (tok !== navTok) return;
  const board = h('div', { class: 'wd', role: 'grid', 'aria-label': 'Wordle board' }); const rows = [];
  for (let i = 0; i < 6; i++) { const r = h('div', { class: 'r', role: 'row' }); const ts = []; for (let j = 0; j < 5; j++) { const t = h('div', { class: 't', role: 'gridcell' }); ts.push(t); r.append(t); } rows.push({ r, ts }); board.append(r); }
  const msg = h('div', { class: 'wd-hint' }, DAY.wordle.hint ? [h('b', {}, 'Theme'), DAY.wordle.hint] : '');
  const colorsOf = g => { const res = Array(5).fill('x'), a = ANS.split(''); for (let i = 0; i < 5; i++) if (g[i] === a[i]) { res[i] = 'g'; a[i] = null; } for (let i = 0; i < 5; i++) if (res[i] !== 'g') { const k = a.indexOf(g[i]); if (k >= 0) { res[i] = 'y'; a[k] = null; } } return res; };
  const kcol = () => { const m = {}; st.rows.forEach(g => colorsOf(g).forEach((c, i) => { const L = g[i]; if (m[L] === 'g') return; if (c === 'g' || (c === 'y' && m[L] !== 'g') || !m[L]) m[L] = c; })); return m; };
  const nameOfC = { g: 'correct', y: 'in the word', x: 'not in the word' };
  let busy = false;
  let kb = st.done ? resultCard() : keyboard(onKey, kcol());
  view.append(msg, board, kb);
  function resultCard() {
    const sts = LS.get('wdStats', { played: 0, won: 0, streak: 0, max: 0 });
    const stat = (n, l) => h('div', {}, h('b', {}, n), h('span', {}, l));
    return h('div', { class: 'card result' },
      h('h2', {}, st.won ? `Solved in ${st.rows.length}/6` : `The word was ${ANS}`),
      h('div', { class: 'muted small' }, 'A new word comes with tomorrow\'s pages.'),
      h('div', { class: 'stats' }, stat(sts.played, 'Played'), stat(sts.played ? Math.round(sts.won / sts.played * 100) : 0, 'Win %'), stat(sts.streak, 'Streak'), stat(sts.max, 'Best')),
      h('div', { class: 'acts' }, h('button', { class: 'btn pri', onclick: share }, icon('share'), 'Share result'), h('button', { class: 'btn quiet', onclick: () => go('home') }, 'Back to puzzles')));
  }
  function paintRow(i, g, partial) {
    const { ts } = rows[i]; const cols = g ? colorsOf(g) : null;
    ts.forEach((t, j) => { t.className = 't'; t.textContent = ''; t.removeAttribute('aria-label');
      if (g) { t.textContent = g[j]; t.classList.add(cols[j]); t.setAttribute('aria-label', `${g[j]}, ${nameOfC[cols[j]]}`); }
      else if (partial != null) { t.textContent = partial[j] || ''; if (partial[j]) t.classList.add('f'); } });
  }
  function render() { rows.forEach((_, i) => { if (i < st.rows.length) paintRow(i, st.rows[i]); else paintRow(i, null, i === st.rows.length ? cur : null); }); }
  function typeTile() { const t = rows[st.rows.length] && rows[st.rows.length].ts[cur.length - 1]; if (!t) return; t.textContent = cur[cur.length - 1]; t.className = 't f'; }
  function revealRow(i, done) {   // flip each tile in turn, then show its colour
    const g = st.rows[i], cols = colorsOf(g), { ts } = rows[i]; const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; const gap = reduce ? 0 : 260;
    ts.forEach((t, j) => setTimeout(() => { t.classList.add('flip'); setTimeout(() => { t.classList.remove('f'); t.classList.add(cols[j]); t.setAttribute('aria-label', `${g[j]}, ${nameOfC[cols[j]]}`); }, reduce ? 0 : 250); }, j * gap));
    setTimeout(done, reduce ? 50 : 4 * gap + 560);
  }
  function refreshKb() { const n = st.done ? resultCard() : keyboard(onKey, kcol()); kb.replaceWith(n); kb = n; if (st.done) { document.body.classList.remove('haskb'); n.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } }
  function onKey(k) {
    if (st.done || busy) return;
    if (k === 'Backspace') { cur = cur.slice(0, -1); paintRow(st.rows.length, null, cur); return; }
    if (k === 'Enter') { if (cur.length < 5) { toast('Not enough letters'); shake(); return; } if (!D.has(cur) && cur !== ANS) { toast('Not in word list'); shake(); return; }
      st.rows.push(cur); const won = cur === ANS; cur = ''; if (won || st.rows.length === 6) { st.done = true; st.won = won; } LS.set(key, st);
      const i = st.rows.length - 1;
      logEvent('guess', { game: 'wordle', n: st.rows.length, guess: st.rows[i], colors: colorsOf(st.rows[i]).join('') });
      let res;
      if (st.done) { res = won ? `${st.rows.length}/6` : 'X/6';
        logEvent('solved', { game: 'wordle', result: res, won }); const sts = LS.get('wdStats', { played: 0, won: 0, streak: 0, max: 0 }); sts.played++; if (won) { sts.won++; sts.streak++; sts.max = Math.max(sts.max, sts.streak); } else sts.streak = 0; LS.set('wdStats', sts); }
      busy = true;
      revealRow(i, () => { busy = false; refreshKb();
        if (st.done) { if (won) rows[i].ts.forEach((t, j) => setTimeout(() => { t.classList.add('win'); }, j * 90));
          toast(won ? ['Genius!', 'Magnificent!', 'Impressive!', 'Splendid!', 'Great!', 'Phew!'][st.rows.length - 1] : `The word was ${ANS}`, 3000);
          setTimeout(() => rateGame('wordle', { result: res, word: ANS }), 1600); }
        else if (st.rows.length === 2 || st.rows.length === 4) setTimeout(() => ask('wordle'), 600); });
      return; }
    if (/^[A-Z]$/.test(k) && cur.length < 5) { cur += k; typeTile(); }
  }
  function shake() { const r = rows[st.rows.length]; if (!r) return; r.r.classList.remove('shake'); void r.r.offsetWidth; r.r.classList.add('shake'); }
  function share() { const em = { g: '🟩', y: '🟨', x: '⬛' }; const txt = `Daycrest Wordle ${DAY.date} ${st.won ? st.rows.length : 'X'}/6\n` + st.rows.map(g => colorsOf(g).map(c => em[c]).join('')).join('\n');
    if (navigator.share) navigator.share({ text: txt }).catch(() => {}); else { navigator.clipboard?.writeText(txt); toast('Copied'); } }
  keyHandler = e => { if (e.key === 'Enter' || e.key === 'Backspace') { e.preventDefault(); onKey(e.key); } else if (/^[a-z]$/i.test(e.key)) onKey(e.key.toUpperCase()); };
  render();
}

/* ---------------- DAYCREST WORDS (two-player) ---------------- */
/* ---------------- DAYCREST WORDS (two-player) ---------------- */
const LV = { A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10, '?': 0 };
const DIST = { A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4, M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1, Y: 2, Z: 1, '?': 2 };
const PREM = (() => { const m = Array(225).fill(''); const put = (t, list) => list.forEach(([r, c]) => { [[r, c], [r, 14 - c], [14 - r, c], [14 - r, 14 - c], [c, r], [c, 14 - r], [14 - c, r], [14 - c, 14 - r]].forEach(([a, b]) => m[a * 15 + b] = t); });
  put('TW', [[0, 0], [0, 7]]); put('DW', [[1, 1], [2, 2], [3, 3], [4, 4]]); put('TL', [[1, 5], [5, 5]]); put('DL', [[0, 3], [2, 6], [3, 7], [6, 6]]); m[112] = 'ST'; return m; })();
/* Each new game deals its own premium-square layout (same for both players, stored with the game).
   Symmetric like a real board, standard counts (8 TW, 16 DW, 12 TL, 24 DL), star always in the center.
   Older games without a layout keep the classic board. */
const PCODE = { TW: 't', DW: 'd', TL: 'l', DL: 'e', ST: 's', '': '.' }, PDEC = Object.fromEntries(Object.entries(PCODE).map(([k, v]) => [v, k]));
function randomPrem() {
  const orbits = [], seen = new Set();
  for (let r = 0; r < 15; r++) for (let c = 0; c < 15; c++) { const i = r * 15 + c; if (seen.has(i) || i === 112) continue;
    const o = [...new Set([[r, c], [r, 14 - c], [14 - r, c], [14 - r, 14 - c], [c, r], [c, 14 - r], [14 - c, r], [14 - c, 14 - r]].map(([a, b]) => a * 15 + b))]; o.forEach(x => seen.add(x)); orbits.push(o); }
  const dist = i => Math.max(Math.abs(Math.floor(i / 15) - 7), Math.abs(i % 15 - 7));
  const plan = [['TW', 8, 5], ['DW', 16, 2], ['TL', 12, 1], ['DL', 24, 1]];   // type, how many squares, min distance from center
  for (let tries = 0; tries < 400; tries++) {
    const m = Array(225).fill(''); m[112] = 'ST'; let ok = true;
    const order = orbits.slice(); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const [t, n, dmin] of plan) { let left = n;
      for (const o of order) { if (!left) break; if (o.length > left || o.some(i => m[i] || dist(i) < dmin)) continue;
        if (o.some(i => [-15, 15, -1, 1].some(d => { const j = i + d; if (j < 0 || j > 224 || (Math.abs(d) === 1 && Math.floor(j / 15) !== Math.floor(i / 15))) return false; return !!m[j]; }))) continue;   // no two bonus squares side by side
        o.forEach(i => m[i] = t); left -= o.length; }
      if (left) { ok = false; break; } }
    if (ok) return m;
  }
  return PREM.slice();
}
const premOf = g => (g && typeof g.prem === 'string' && g.prem.length === 225) ? [...g.prem].map(ch => PDEC[ch] || '') : PREM;
function newBag() { const b = []; for (const [l, n] of Object.entries(DIST)) for (let i = 0; i < n; i++) b.push(l); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
function newGame(first, opp) { const bag = newBag(); const ids = [first, opp]; const racks = {}; ids.forEach(id => racks[id] = bag.splice(0, 7));
  return { id: 'g' + Date.now(), kind: 'words', prem: randomPrem().map(t => PCODE[t]).join(''), players: ids, board: Array(225).fill(null), racks, bag, scores: Object.fromEntries(ids.map(i => [i, 0])), turn: first || ids[0], moves: [], zeros: 0, over: false, created: Date.now() }; }
function evaluate(g, placed, D) {   // placed: [{i, l, blank}]
  if (!placed.length) return { err: 'Place some tiles first' };
  const PM = premOf(g);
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
    let s = 0, wm = 1; w.forEach(i => { const t = at(i); let v = t.blank ? 0 : LV[t.l]; if (t.n) { const pm = PM[i]; if (pm === 'DL') v *= 2; if (pm === 'TL') v *= 3; if (pm === 'DW' || pm === 'ST') wm *= 2; if (pm === 'TW') wm *= 3; } s += v; });
    out.push({ w: txt, s: s * wm }); total += s * wm; }
  if (placed.length === 7) total += 35;
  return { score: total, words: out, bingo: placed.length === 7 };
}
function pickLetter() {   // blank tile: choose its letter in a sheet instead of window.prompt
  return new Promise(res => { let done = false; const fin = v => { if (done) return; done = true; closeSheet.onclose = null; closeSheet(); res(v); };
    openSheet('Choose a letter', h('div', { class: 'q' }, 'Blank tile'), h('div', { class: 'small muted', style: 'margin-bottom:12px' }, 'Pick the letter it stands for. It scores 0.'),
      h('div', { class: 'letters' }, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(L => h('button', { 'aria-label': L, onclick: () => fin(L) }, L))),
      h('div', { class: 'acts' }, h('button', { class: 'btn quiet block', onclick: () => fin(null) }, 'Cancel')));
    closeSheet.onclose = () => { if (!done) { done = true; res(null); } }; });
}
function pickSwap(rack) {   // choose tiles to swap
  return new Promise(res => { let done = false; const on = new Set(); const fin = v => { if (done) return; done = true; closeSheet.onclose = null; closeSheet(); res(v); };
    const go2 = h('button', { class: 'btn pri block', disabled: true, onclick: () => fin([...on].map(k => rack[k])) }, 'Swap tiles');
    const grid = h('div', { class: 'letters' }, rack.map((l, k) => h('button', { 'aria-label': l === '?' ? 'Blank' : l, 'aria-pressed': 'false', onclick: e => { on.has(k) ? on.delete(k) : on.add(k); e.currentTarget.classList.toggle('on', on.has(k)); e.currentTarget.setAttribute('aria-pressed', on.has(k)); go2.disabled = !on.size; go2.textContent = on.size ? `Swap ${on.size} tile${on.size > 1 ? 's' : ''}` : 'Swap tiles'; } }, l === '?' ? '' : l)));
    openSheet('Swap tiles', h('div', { class: 'q' }, 'Swap tiles'), h('div', { class: 'small muted', style: 'margin-bottom:12px' }, 'Pick the tiles to trade back into the bag. You give up this turn.'), grid,
      h('div', { class: 'acts' }, go2, h('button', { class: 'btn quiet block', onclick: () => fin(null) }, 'Cancel')));
    closeSheet.onclose = () => { if (!done) { done = true; res(null); } }; });
}
async function words(id) {
  if (!id) return lobby('words');
  const tok = screen('Daycrest Words', false, 'words');
  view.append(h('div', { class: 'score' }, h('div', { class: 'pl' }, h('div', { class: 'sk', style: 'height:38px;width:100%' })), h('div', { class: 'pl' }, h('div', { class: 'sk', style: 'height:38px;width:100%' }))), h('div', { class: 'sk', style: 'aspect-ratio:1;border-radius:10px' }));
  let S, D; try { [S, D] = await Promise.all([api('game', { id }), dict()]); } catch (e) { if (tok !== navTok) return; view.replaceChildren(h('div', { class: 'card center' }, icon('info'), h('h2', {}, e.message === 'nogame' ? 'That game isn\'t here' : 'Couldn\'t reach the game'), h('div', { class: 'muted' }, e.message === 'nogame' ? 'It may have been someone else\'s game.' : 'Check your connection and try again.'), h('button', { class: 'btn', style: 'margin-top:12px', onclick: () => e.message === 'nogame' ? go('words') : words(id) }, e.message === 'nogame' ? 'See your games' : 'Try again'))); return; }
  if (tok !== navTok) return;
  let g = S.game, ver = S.version || 0; const pid = me().id; const oppId = g.players.find(x => x !== pid); const opp = { id: oppId, name: nameOf(oppId) };
  setTitle(`Words · ${opp.name}`);
  if (g.over) {
    view.replaceChildren(gameOverCard(g), h('div', { class: 'card center' }, icon('words'), h('h2', {}, 'Rematch?'), h('div', { class: 'muted' }, `A fresh board against ${opp.name}. 35-point bonus for using all seven.`),
      h('button', { class: 'btn pri', style: 'margin-top:14px', onclick: e => { e.currentTarget.disabled = true; startGame('words', oppId); } }, 'Start a new game (you go first)')),
      h('button', { class: 'btn quiet block', onclick: () => go('words') }, 'All your Words games'));
    return;
  }
  let placed = [], sel = null, zoom = LS.get('wzoom', false), sending = false;
  const rack = g.racks[pid].slice();
  view.replaceChildren();
  const myTurn = g.turn === pid;
  const score = h('div', { class: 'score' }, g.players.map((id, k) => h('div', { class: 'pl' + (g.turn === id ? ' turn' : '') }, avatar(id), h('div', { style: 'min-width:0' }, h('div', { class: 'nm' }, id === pid ? 'You' : nameOf(id)), h('b', {}, g.scores[id])))),
    h('div', { class: 'bag' }, h('b', {}, g.bag.length), 'in bag'));
  const bd = h('div', { class: 'bd' + (zoom ? ' zoom' : ''), role: 'grid', 'aria-label': 'Game board' }); const sq = [];
  const lastMove = g.moves.length ? (g.moves[g.moves.length - 1].cells || []) : [];
  const PM = premOf(g); const PL = { TW: 'Triple word', DW: 'Double word', TL: 'Triple letter', DL: 'Double letter', ST: 'Center star' };
  for (let i = 0; i < 225; i++) { const s = h('div', { class: 's ' + PM[i], 'aria-label': PL[PM[i]] || undefined }, PM[i] ? h('span', { class: 'pm' }, PM[i] === 'ST' ? '★' : PM[i]) : ''); s.addEventListener('click', () => tapSquare(i)); sq.push(s); bd.append(s); }
  const rk = h('div', { class: 'rack', 'aria-label': 'Your tiles' }); const hint = h('div', { class: 'hint', 'aria-live': 'polite' });
  const zb = h('button', { class: 'btn', 'aria-label': zoom ? 'Zoom out' : 'Zoom in', onclick: () => { zoom = !zoom; LS.set('wzoom', zoom); bd.classList.toggle('zoom', zoom); zb.setAttribute('aria-label', zoom ? 'Zoom out' : 'Zoom in'); } }, icon('zoom'));
  const playBtn = h('button', { class: 'btn pri', id: 'wPlay', onclick: play }, 'Play');
  const btns = h('div', { class: 'wbtns' },
    h('button', { class: 'btn', onclick: shuffle }, 'Shuffle'), h('button', { class: 'btn', onclick: recall }, 'Recall'), playBtn,
    h('button', { class: 'btn', onclick: swap, disabled: !myTurn }, 'Swap'), h('button', { class: 'btn', onclick: pass, disabled: !myTurn }, 'Pass'), zb, h('button', { class: 'btn quiet', onclick: resign }, 'Resign'));
  const mvText = m => m.type === 'play' ? m.words.map(w => w.w).join(', ') + (m.bingo ? ' · bingo' : '') : (m.type === 'pass' ? 'Passed' : m.type === 'resigned' ? 'Resigned' : String(m.type || '').replace(/^swapped/, 'Swapped'));
  const log = g.moves.length ? h('div', {}, h('div', { class: 'sect' }, 'Recent moves'), h('div', { class: 'log card' }, g.moves.slice(-12).reverse().map(m => h('div', { class: 'mv' }, avatar(m.p, m.p === pid ? me().name : nameOf(m.p)), h('div', { class: 'w' }, mvText(m)), h('div', { class: 'pts' }, m.type === 'play' ? '+' + m.score : ''))))) : '';
  const RXB = HOOK.reactBar(id, S, () => g.moves.length);
  view.append(score, h('div', { class: 'bd-wrap' }, bd), hint, rk, btns, RXB || '', log);
  function draw() {
    for (let i = 0; i < 225; i++) { const s = sq[i]; const t = g.board[i] || placed.find(p => p.i === i); s.querySelectorAll('.tl').forEach(x => x.remove()); s.classList.toggle('has', !!t);
      if (t) { const isP = !g.board[i]; s.append(h('div', { class: 'tl' + (isP ? ' p' : '') + (t.blank ? ' blank' : '') + (!isP && lastMove.includes(i) ? ' last' : '') }, t.l, h('sub', {}, t.blank ? '' : LV[t.l]))); } }
    rk.replaceChildren(); rack.forEach((l, k) => rk.append(h('div', { class: 'slot' }, l == null ? '' : h('div', { class: 'tl' + (sel === k ? ' sel' : ''), role: 'button', 'aria-label': l === '?' ? 'Blank tile' : `${l}, ${LV[l]} points`, onclick: () => { sel = sel === k ? null : k; draw(); } }, l === '?' ? '' : l, h('sub', {}, LV[l] || '')))));
    hint.className = 'hint';
    if (placed.length) { const ev = evaluate(g, placed, D); if (ev.err) { hint.textContent = ev.err; hint.classList.add('err'); } else { hint.textContent = `${ev.words.map(w => w.w).join(', ')} · ${ev.score} points${ev.bingo ? ' · bingo!' : ''}`; hint.classList.add('live'); } }
    else hint.textContent = myTurn ? 'Your turn. Tap a tile, then a square.' : `Waiting on ${nameOf(g.turn)}. You'll get a ping when it's your turn.`;
    playBtn.disabled = !myTurn || sending;
  }
  async function tapSquare(i) {
    if (!myTurn) return; const p = placed.findIndex(x => x.i === i);
    if (p >= 0) { const t = placed[p]; const slot = rack.indexOf(null); rack[slot] = t.blank ? '?' : t.l; placed.splice(p, 1); draw(); return; }
    if (g.board[i] || sel == null) return; const k = sel; let l = rack[k], blank = false;
    if (l === '?') { const c = await pickLetter(); if (!c) return; l = c; blank = true; }
    if (rack[k] == null || g.board[i] || placed.some(x => x.i === i)) return;
    placed.push({ i, l, blank }); rack[k] = null; sel = rack.findIndex(x => x != null); if (sel < 0) sel = null; draw();
  }
  function recall() { placed.forEach(t => { const s = rack.indexOf(null); rack[s] = t.blank ? '?' : t.l; }); placed = []; draw(); }
  function shuffle() { recall(); for (let i = rack.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rack[i], rack[j]] = [rack[j], rack[i]]; } sel = null; draw(); }
  async function commit(ng, summary) {
    sending = true; draw();
    try { const r = await api('move', { id: g.id, game: ng, version: ver, summary }); if (!r.ok) { toast('The game changed. Reloading…'); return words(id); }
      logEvent('words-move', { summary, opp: oppId }); toast('Sent. ' + (ng.over ? 'Game over.' : `${nameOf(ng.turn)}'s turn.`)); setTimeout(() => ask('words'), 500); words(id); } catch (e) { sending = false; draw(); toast('Couldn\'t send: ' + e.message); }
  }
  function endCheck(ng, mover) { const opp2 = ng.players.find(x => x !== mover);
    if (ng.bag.length === 0 && ng.racks[mover].length === 0) { const left = ng.racks[opp2].reduce((a, l) => a + LV[l], 0); ng.scores[mover] += left; ng.scores[opp2] -= left; ng.over = true; }
    if (ng.zeros >= 6) ng.over = true; return ng; }
  async function play() {
    if (!myTurn || sending) return; const ev = evaluate(g, placed, D); if (ev.err) { toast(ev.err); return; }
    const ng = JSON.parse(JSON.stringify(g)); placed.forEach(p => ng.board[p.i] = { l: p.l, blank: p.blank, by: pid });
    const keep = rack.filter(x => x != null); while (keep.length < 7 && ng.bag.length) keep.push(ng.bag.shift()); ng.racks[pid] = keep;
    ng.scores[pid] += ev.score; ng.zeros = 0; ng.moves.push({ p: pid, type: 'play', words: ev.words, score: ev.score, bingo: ev.bingo, cells: placed.map(p => p.i), ts: Date.now() });
    ng.turn = ng.players.find(x => x !== pid); endCheck(ng, pid);
    await commit(ng, `${me().name} played ${ev.words[0].w} for ${ev.score}${ev.bingo ? ' (bingo!)' : ''}`);
  }
  async function pass() { if (!myTurn || sending) return; if (!(await confirmSheet('Pass this turn?', 'You score nothing this turn.', 'Pass'))) return; recall(); const ng = JSON.parse(JSON.stringify(g)); ng.zeros++; ng.moves.push({ p: pid, type: 'pass', ts: Date.now() }); ng.turn = ng.players.find(x => x !== pid); endCheck(ng, pid); await commit(ng, `${me().name} passed`); }
  async function swap() { if (!myTurn || sending) return; recall(); if (g.bag.length < 7) { toast('Not enough tiles in the bag to swap'); return; }
    const pick = await pickSwap(g.racks[pid].slice()); if (!pick || !pick.length) return;
    const r2 = g.racks[pid].slice(); const out = []; for (const ch of pick) { const k = r2.indexOf(ch); if (k < 0) { toast(`You don't have ${ch}`); return; } out.push(r2.splice(k, 1)[0]); }
    const ng = JSON.parse(JSON.stringify(g)); while (r2.length < 7) r2.push(ng.bag.shift()); ng.bag.push(...out); for (let i = ng.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ng.bag[i], ng.bag[j]] = [ng.bag[j], ng.bag[i]]; }
    ng.racks[pid] = r2; ng.zeros++; ng.moves.push({ p: pid, type: `swapped ${out.length}`, ts: Date.now() }); ng.turn = ng.players.find(x => x !== pid); endCheck(ng, pid); await commit(ng, `${me().name} swapped tiles`); }
  async function resign() { if (sending) return; if (!(await confirmSheet('Resign this game?', `${opp.name} wins, and you can start a new game.`, 'Resign', true))) return; const ng = JSON.parse(JSON.stringify(g)); ng.over = true; ng.resigned = pid; ng.moves.push({ p: pid, type: 'resigned', ts: Date.now() }); await commit(ng, `${me().name} resigned`); }
  draw();
  clearInterval(words._poll); words._poll = setInterval(async () => { if (document.hidden || !document.body.contains(bd)) return; try { const s2 = await api('game', { id }); if ((s2.version || 0) !== ver && !placed.length && !$('#sheet').classList.contains('show')) words(id); else if (RXB) RXB.update(s2); } catch (e) {} }, 15000);
}
function gameOverCard(g) { const pid = me().id; const [a, b] = g.players; const win = g.resigned ? g.players.find(x => x !== g.resigned) : g.scores[a] === g.scores[b] ? null : (g.scores[a] > g.scores[b] ? a : b);
  return h('div', { class: 'card center' }, icon('trophy'), h('div', { class: 'sect', style: 'margin:4px 0' }, 'Last game'),
    h('h2', {}, win ? (win === pid ? 'You won!' : `${nameOf(win)} won`) : 'A tie!'),
    h('div', { class: 'muted' }, `${a === pid ? 'You' : nameOf(a)} ${g.scores[a]} · ${b === pid ? 'You' : nameOf(b)} ${g.scores[b]}`),
    h('button', { class: 'btn', style: 'margin-top:12px', onclick: () => rateGame('words') }, 'Rate that game')); }

/* ---------------- push notifications ---------------- */
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
function b64ToU8(s) { const p = '='.repeat((4 - s.length % 4) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...b].map(c => c.charCodeAt(0))); }
async function enablePush() {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) { toast(isIOS() ? 'On iPhone, add this app to your Home Screen first (Share, then Add to Home Screen), then open it from there.' : 'This browser can\'t do push notifications.', 5000); return; }
    const perm = await Notification.requestPermission(); if (perm !== 'granted') { toast('Notifications are off. You can turn them on in Settings.'); return; }
    const reg = await navigator.serviceWorker.ready; const key = LS.get('vapid', null) || (fam() && fam().vapid) || CONFIG.vapid;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(key) });
    await api('sub', { sub: sub.toJSON(), ua: navigator.userAgent.slice(0, 120) }); LS.set('pushOn', true); toast('Notifications on'); go('home');
  } catch (e) { toast('Couldn\'t turn on notifications: ' + e.message, 4000); }
}
async function saveSWConfig() { try { if (!('caches' in window)) return; const c = await caches.open('dcp-cfg'); await c.put('cfg.json', new Response(JSON.stringify({ backend: CONFIG.backend, t: sess()?.t, code: sess() ? undefined : fam()?.code, p: me()?.id }))); } catch (e) {} }

/* ---------------- family games: shared state, lobbies, opponents ---------------- */
const KINDS = {
  words: { title: 'Daycrest Words', short: 'Words', icon: 'words', tone: 'wine', pitch: 'Take turns on a word board with anyone in the family' },
  chess: { title: 'Daycrest Chess', short: 'Chess', icon: 'knight', tone: 'ink', pitch: 'Play anyone in the family, or the computer' } };
async function fetchState() {
  if (!linked()) return null;
  try { const st = await api('state', { v2: true }); if (st.players) rememberPlayers(st.players); if (st.games) { st.v2 = true; LS.set('gstate', st); } return st; }
  catch (e) { const c = LS.get('gstate', null); return c ? { ...c, stale: true } : null; }
}
const ago = ts => { if (!ts) return ''; const m = Math.round((Date.now() - new Date(ts).getTime()) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : m < 2880 ? 'yesterday' : `${Math.round(m / 1440)} days ago`; };
async function startGame(kind, opp, opts = {}) {
  const pid = me().id; const T = KINDS[kind]; const g = T.make ? T.make(pid, opp, opts) : kind === 'words' ? newGame(pid, opp) : newChess(pid, opp, opts.color);
  if (opts.tourney) g.tourney = opts.tourney;
  try { const r = await api('newgame', { game: g });
    if (r.ok) { logEvent(kind + '-new', { opp }); closeSheet(); go(kind + '-' + r.id); }
    else if (r.reason === 'active' && r.id) { closeSheet(); toast(`You already have a game going with ${nameOf(opp)}`); go(kind + '-' + r.id); }
    else toast('Couldn\'t start that game. Try again.'); }
  catch (e) { toast('Couldn\'t start: ' + e.message); }
}
function pickOpponent(kind, games) {
  const others = players().filter(p => p.id !== me().id); let color = 'random';
  const live = id => games.find(g => !g.over && g.players.includes(id));
  const rows = others.map(p => { const g = live(p.id);
    return h('button', { class: 'btn block pick', onclick: e => { if (g) { closeSheet(); go(kind + '-' + g.id); return; } e.currentTarget.disabled = true; e.currentTarget.lastChild.textContent = 'Starting…'; startGame(kind, p.id, { color }); } },
      avatar(p.id, p.name), h('span', { class: 'pn' }, p.name), h('span', { class: 'small muted' }, g ? 'Game going · open' : 'Start')); });
  const colorRow = kind === 'chess' ? [h('div', { class: 'q sm' }, 'You play'), h('div', { class: 'chips', role: 'group', 'aria-label': 'Your colour' }, [['random', 'Random'], ['w', 'White'], ['b', 'Black']].map(([v, l]) =>
    h('button', { class: 'chip' + (v === color ? ' on' : ''), 'aria-pressed': String(v === color), onclick: e => { color = v; e.currentTarget.parentNode.querySelectorAll('.chip').forEach(c => { c.classList.toggle('on', c === e.currentTarget); c.setAttribute('aria-pressed', String(c === e.currentTarget)); }); } }, l)))] : [];
  openSheet('New game', h('div', { class: 'kick' }, KINDS[kind].title), h('div', { class: 'q' }, 'Who do you want to play?'), ...colorRow,
    others.length ? h('div', { class: 'picks' }, rows) : h('div', { class: 'muted', style: 'margin:8px 0' }, 'No one else in the family has joined yet.'),
    h('div', { class: 'acts' }, h('button', { class: 'btn quiet block', onclick: () => { closeSheet(); go('family'); } }, icon('users'), 'Add someone to the family')));
}
function gameRow(g) {
  const pid = me().id, opp = g.players.find(x => x !== pid), T = KINDS[g.kind]; let sub = '', pill = null;
  if (g.kind === 'words') sub = `You ${g.scores?.[pid] ?? 0} · ${nameOf(opp)} ${g.scores?.[opp] ?? 0}`;
  else if (T.row) { sub = T.row(g, pid); if (g.over) pill = h('span', { class: 'pill' + (g.winner === pid ? ' go' : '') }, g.winner === pid ? 'Won' : g.winner === 'draw' ? 'Draw' : 'Lost'); }
  else { const white = g.players[0] === pid; sub = g.over ? chessResultText(g.result, g.reason, white ? 'w' : 'b') : `You're ${white ? 'White' : 'Black'} · ${g.n ? 'move ' + (Math.floor(g.n / 2) + 1) : 'no moves yet'}${g.drawOffer && g.drawOffer !== pid ? ' · draw offered' : ''}`; }
  if (!g.over && g.turn === pid) pill = h('span', { class: 'pill turn' }, 'Your turn');
  else if (g.over && g.kind === 'words') { const won = g.resigned ? g.resigned !== pid : (g.scores[pid] > g.scores[opp]); const tie = !g.resigned && g.scores[pid] === g.scores[opp]; pill = h('span', { class: 'pill' + (won ? ' go' : '') }, tie ? 'Tie' : won ? 'Won' : 'Lost'); }
  return h('button', { class: 'card game', type: 'button', onclick: () => go(g.kind + '-' + g.id) }, avatar(opp),
    h('div', { class: 'meta' }, h('b', {}, `vs ${nameOf(opp)}`), h('div', { class: 'small muted' }, sub + (g.updated ? ` · ${ago(g.updated)}` : ''))), pill || icon('chev', 'chev'));
}
async function lobby(kind) {
  const T = KINDS[kind]; const tok = screen(T.title); keyHandler = null;
  const top = h('div', { class: 'card center lobby-top' }, h('div', { class: 'gi ' + T.tone, style: 'width:56px;height:56px;margin:2px auto 10px;border-radius:16px' }, icon(T.icon)), h('h2', {}, T.title), h('div', { class: 'muted' }, T.pitch));
  view.append(top);
  if (kind === 'chess') view.append(aiCard()); else if (T.aiCard) view.append(T.aiCard());
  if (T.extra) view.append(T.extra());
  if (!linked()) { top.append(h('button', { class: 'btn pri', style: 'margin-top:14px', onclick: () => { LS.set('me', null); go('home'); } }, 'Sign in to play the family')); return; }
  const box = h('div', { 'aria-busy': 'true' }, skCard(), skCard()); view.append(box);
  const st = await fetchState(); if (tok !== navTok) return;
  if (!st || !st.v2) { box.replaceChildren(h('div', { class: 'note' }, icon('info'), st ? 'Family games are waiting on the Daycrest Play server update.' : 'Couldn\'t reach the family games. Check your connection.')); return; }
  const gs = st.games.filter(g => g.kind === kind && !g.tourney); const pid = me().id;
  top.append(h('button', { class: 'btn pri', style: 'margin-top:14px', onclick: () => pickOpponent(kind, gs) }, 'New game'));
  const yours = gs.filter(g => !g.over && g.turn === pid), theirs = gs.filter(g => !g.over && g.turn !== pid), done = gs.filter(g => g.over).slice(0, 6);
  box.replaceChildren(...[
    yours.length ? [h('div', { class: 'sect' }, 'Your move'), ...yours.map(gameRow)] : [],
    theirs.length ? [h('div', { class: 'sect' }, 'Their move'), ...theirs.map(gameRow)] : [],
    !yours.length && !theirs.length ? [h('div', { class: 'note' }, icon('info'), 'No games going. Tap New game and pick someone.')] : [],
    done.length ? [h('div', { class: 'sect' }, 'Finished'), ...done.map(gameRow)] : []].flat());
  box.removeAttribute('aria-busy');
  if (st.stale) box.prepend(h('div', { class: 'note' }, icon('info'), 'Offline. Showing your games as of the last check.'));
}

/* ---------------- CHESS ---------------- */
(function pieceStyles() { if (!window.DPIECES) return; const css = Object.entries(DPIECES).map(([k, svg]) => `.pc.${k}{background-image:url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")}`).join('\n');
  document.head.append(h('style', {}, css)); })();
const PNAME = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' };
function newChess(first, opp, color = 'random') { const meWhite = color === 'w' ? true : color === 'b' ? false : Math.random() < .5; const players = meWhite ? [first, opp] : [opp, first];
  return { id: 'c' + Date.now(), kind: 'chess', players, moves: [], history: [], turn: players[0], over: false, result: null, reason: null, drawOffer: null, created: Date.now() }; }
function chessResultText(result, reason, myColor) {
  if (!result) return '';
  if (result === '1/2-1/2') return `Draw${reason ? ' by ' + reason : ''}`;
  const won = (result === '1-0') === (myColor === 'w');
  return (won ? 'You won' : 'You lost') + (reason ? ' by ' + reason : '');
}
let chessWorker = null, thinkId = 0;
function computerMove(fen, level, recent) {
  return new Promise(res => {
    try { if (!chessWorker) chessWorker = new Worker('chess-worker.js'); const id = ++thinkId;
      const on = e => { if (e.data.id !== id) return; chessWorker.removeEventListener('message', on); res(e.data.res); };
      chessWorker.addEventListener('message', on); chessWorker.postMessage({ fen, level, recent, id }); }
    catch (e) { setTimeout(() => res(DChess.think(fen, level, recent)), 30); }
  });
}
function aiCard() {
  const s = LS.get('chess-ai', null); const live = s && s.moves && !s.over;
  return h('button', { class: 'card game', type: 'button', onclick: () => live ? go('chess-ai') : aiSetup() }, h('div', { class: 'gi green' }, icon('cpu')),
    h('div', { class: 'meta' }, h('b', {}, 'Play the computer'), h('div', { class: 'small muted' }, live ? `Game in progress · ${['', 'Easy', 'Medium', 'Hard'][s.level]} · move ${Math.floor(s.moves.length / 2) + 1}` : 'Easy, medium or hard, any time')), icon('chev', 'chev'));
}
function aiSetup() {
  let level = LS.get('chess-ai-level', 2), color = 'w';
  const chips = (label, opts, get, set) => [h('div', { class: 'q sm' }, label), h('div', { class: 'chips', role: 'group', 'aria-label': label }, opts.map(([v, l]) => h('button', { class: 'chip' + (get() === v ? ' on' : ''), 'aria-pressed': String(get() === v),
    onclick: e => { set(v); e.currentTarget.parentNode.querySelectorAll('.chip').forEach(c => { c.classList.toggle('on', c === e.currentTarget); c.setAttribute('aria-pressed', String(c === e.currentTarget)); }); } }, l)))];
  openSheet('Play the computer', h('div', { class: 'kick' }, 'Daycrest Chess'), h('div', { class: 'q' }, 'Play the computer'),
    ...chips('Level', [[1, 'Easy'], [2, 'Medium'], [3, 'Hard']], () => level, v => level = v),
    ...chips('You play', [['w', 'White'], ['b', 'Black'], ['random', 'Random']], () => color, v => color = v),
    h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: closeSheet }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => {
      const human = color === 'random' ? (Math.random() < .5 ? 'w' : 'b') : color; LS.set('chess-ai-level', level);
      LS.set('chess-ai', { moves: [], human, level, over: false, started: Date.now() }); closeSheet(); go('chess-ai'); } }, 'Start')));
}
async function chessGame(id) {
  if (!id) return lobby('chess');
  const ai = id === 'ai'; const tok = screen(ai ? 'Chess · Computer' : 'Daycrest Chess', false, 'chess'); keyHandler = null;
  const pid = linked() ? me().id : 'me';
  let g, ver = 0, RXB = null;
  if (ai) { const s = LS.get('chess-ai', null); if (!s) return aiSetup(), lobby('chess');
    g = { id: 'ai', kind: 'chess', players: s.human === 'w' ? [pid, 'ai'] : ['ai', pid], moves: s.moves, over: s.over, result: s.result, reason: s.reason, level: s.level }; }
  else {
    view.append(h('div', { class: 'sk', style: 'height:44px;margin:6px 0' }), h('div', { class: 'sk', style: 'aspect-ratio:1;border-radius:10px' }));
    try { const S = await api('game', { id }); g = S.game; ver = S.version || 0; RXB = HOOK.reactBar(id, S, () => g.moves.length); }
    catch (e) { if (tok !== navTok) return; view.replaceChildren(h('div', { class: 'card center' }, icon('info'), h('h2', {}, e.message === 'nogame' ? 'That game isn\'t here' : 'Couldn\'t reach the game'), h('div', { class: 'muted' }, 'Check your connection and try again.'), h('button', { class: 'btn', style: 'margin-top:12px', onclick: () => chessGame(id) }, 'Try again'))); return; }
    if (tok !== navTok) return;
  }
  const myColor = g.players[0] === pid ? 'w' : 'b'; const oppId = g.players.find(x => x !== pid);
  if (!ai) setTitle(`Chess · ${nameOf(oppId)}`);
  let R; try { R = DChess.replay(g.moves); } catch (e) { view.replaceChildren(h('div', { class: 'card center' }, icon('info'), h('h2', {}, 'This game has a problem'), h('div', { class: 'muted' }, 'One of its moves doesn\'t check out.'))); return; }
  let flip = LS.get('chess-flip', false), sel = null, pending = null, sending = false, thinking = false;
  const bottom = () => (myColor === 'w') !== flip ? 'w' : 'b';
  const view2 = () => {
    const over = g.over || R.over; const turnColor = R.state.turn; const myTurn = !over && turnColor === myColor && !pending;
    const bar = (color) => { const id = g.players[color === 'w' ? 0 : 1]; const cap = DChess.captured(R.state)[color === 'w' ? 'b' : 'w'];
      const adv = (() => { const V = { Q: 9, R: 5, B: 3, N: 3, P: 1 }; const c = DChess.captured(R.state); const mine = c[color === 'w' ? 'b' : 'w'].reduce((a, t) => a + V[t], 0), theirs = c[color].reduce((a, t) => a + V[t], 0); return mine - theirs; })();
      return h('div', { class: 'cbar' + (!over && turnColor === color ? ' turn' : '') }, id === 'ai' ? h('div', { class: 'av c3', 'aria-hidden': 'true' }, icon('cpu')) : avatar(id, id === pid ? me()?.name || 'You' : nameOf(id)),
        h('div', { class: 'nm' }, h('b', {}, id === pid ? 'You' : id === 'ai' ? `Computer · ${['', 'Easy', 'Medium', 'Hard'][g.level]}` : nameOf(id)), h('span', { class: 'small muted' }, color === 'w' ? 'White' : 'Black')),
        h('div', { class: 'caps', 'aria-label': `Captured: ${cap.length ? cap.map(t => PNAME[t]).join(', ') : 'nothing'}` }, cap.map(t => h('i', { class: `pc ${color === 'w' ? 'b' : 'w'}${t}` })), adv > 0 ? h('span', { class: 'small muted' }, '+' + adv) : ''),
        !over && turnColor === color ? h('span', { class: 'pill turn' }, thinking && id === 'ai' ? 'Thinking…' : 'To move') : ''); };
    const st = pending ? pending.R : R; const shown = st.state.b;
    const targets = sel != null && !pending ? R.legal.filter(m => m.from === sel) : [];
    const ksq = st.check ? shown.indexOf(st.state.turn + 'K') : -1;
    const lm = st.last ? [st.last.from, st.last.to] : [];
    const bd = h('div', { class: 'cb', role: 'grid', 'aria-label': 'Chess board' });
    for (let k = 0; k < 64; k++) {
      const i = bottom() === 'w' ? k : 63 - k; const r = i >> 3, f = i & 7; const p = shown[i];
      const tgt = targets.find(m => m.to === i);
      const cls = 'sq ' + ((r + f) % 2 ? 'dk' : 'lt') + (lm.includes(i) ? ' lm' : '') + (sel === i && !pending ? ' sel' : '') + (i === ksq ? ' chk' : '') + (tgt ? (p || tgt.ep ? ' cap' : ' dot') : '');
      const label = `${DChess.sqName(i)}${p ? ', ' + (p[0] === 'w' ? 'white ' : 'black ') + PNAME[p[1]] : ''}`;
      const s = h('div', { class: cls, role: 'gridcell', 'aria-label': label, onclick: () => tap(i) }, p ? h('i', { class: 'pc ' + p }) : '');
      if ((bottom() === 'w' ? f === 0 : f === 7)) s.append(h('span', { class: 'rk' }, String(8 - r)));
      if ((bottom() === 'w' ? r === 7 : r === 0)) s.append(h('span', { class: 'fl' }, 'abcdefgh'[f]));
      bd.append(s);
    }
    const hist = (pending ? pending.R : R).history; const pairs = [];
    for (let i = 0; i < hist.length; i += 2) pairs.push(h('span', { class: 'mp' }, h('em', {}, (i / 2 + 1) + '.'), ' ', hist[i].san, hist[i + 1] ? ' ' + hist[i + 1].san : ''));
    const movesEl = h('div', { class: 'cmoves', 'aria-label': 'Moves' }, pairs.length ? pairs : h('span', { class: 'muted' }, 'No moves yet. White starts.'));
    let status;
    if (over) { const o = g.over ? { result: g.result, reason: g.reason } : R.over; status = h('div', { class: 'hint live' }, chessResultText(o.result, o.reason, myColor) + '.'); }
    else if (pending) status = h('div', { class: 'hint live' }, `${pending.san}. Send it, or undo and pick again.`);
    else if (myTurn) status = h('div', { class: 'hint' + (R.check ? ' err' : '') }, R.check ? 'Check! Get your king to safety.' : sel != null ? 'Tap a highlighted square.' : 'Your move. Tap a piece.');
    else status = h('div', { class: 'hint' }, ai ? 'The computer is thinking…' : `Waiting on ${nameOf(oppId)}. You'll get a ping when it's your move.`);
    const offer = !ai && !over && g.drawOffer && g.drawOffer !== pid;
    const btns = h('div', { class: 'cbtns' },
      pending ? [h('button', { class: 'btn', onclick: () => { pending = null; sel = null; draw(); } }, 'Undo'), h('button', { class: 'btn pri', disabled: sending, onclick: () => send() }, sending ? 'Sending…' : 'Send move')] : [
        h('button', { class: 'btn', 'aria-label': 'Flip the board', onclick: () => { flip = !flip; LS.set('chess-flip', flip); draw(); } }, icon('flip'), 'Flip'),
        ai && !over ? h('button', { class: 'btn', disabled: thinking || g.moves.length < 1, onclick: takeBack }, 'Take back') : '',
        !ai && !over && !offer ? h('button', { class: 'btn', disabled: g.drawOffer === pid || sending, onclick: offerDraw }, g.drawOffer === pid ? 'Draw offered' : 'Offer draw') : '',
        !over ? h('button', { class: 'btn quiet', onclick: resign }, 'Resign') : '',
        over ? h('button', { class: 'btn pri', onclick: () => ai ? aiSetup() : startGame('chess', oppId, { color: myColor === 'w' ? 'b' : 'w' }) }, ai ? 'New game' : 'Rematch') : '',
        over && !ai ? h('button', { class: 'btn', onclick: () => rateGame('chess') }, 'Rate it') : '']);
    const offerCard = offer ? h('div', { class: 'card offer' }, h('div', { class: 'q' }, `${nameOf(oppId)} offers a draw`), h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { class: 'btn', onclick: () => answerDraw(false) }, 'Keep playing'), h('button', { class: 'btn pri', onclick: () => answerDraw(true) }, 'Accept the draw'))) : '';
    view.replaceChildren(bar(bottom() === 'w' ? 'b' : 'w'), h('div', { class: 'cb-wrap' }, bd), bar(bottom()), status, offerCard, btns, RXB || '', h('div', { class: 'sect' }, 'Moves'), movesEl);
    movesEl.scrollLeft = movesEl.scrollWidth;
  };
  const draw = view2;
  async function tap(i) {
    if (pending || sending || thinking) return; const over = g.over || R.over; if (over || R.state.turn !== myColor) return;
    const p = R.state.b[i];
    if (sel != null) { const ms = R.legal.filter(m => m.from === sel && m.to === i);
      if (ms.length) { let m = ms[0]; if (ms.length > 1) { const pr = await pickPromotion(myColor); if (!pr) return; m = ms.find(x => x.promo === pr); } return choose(m); } }
    sel = p && p[0] === myColor && sel !== i ? i : null; draw();
  }
  function choose(m) {
    const u = DChess.uci(m); const nR = DChess.replay(g.moves.concat(u)); const san = nR.history[nR.history.length - 1].san;
    sel = null;
    if (ai) { g.moves = g.moves.concat(u); R = nR; saveAI(); draw(); if (!R.over) aiTurn(); return; }
    pending = { u, R: nR, san }; draw();
  }
  function saveAI() { const o = R.over; LS.set('chess-ai', { moves: g.moves, human: myColor, level: g.level, over: !!o || !!g.over, result: g.result || (o && o.result) || null, reason: g.reason || (o && o.reason) || null });
    if (o && !g.logged) { g.logged = 1; logEvent('chess-ai', { level: g.level, result: o.result, reason: o.reason, color: myColor }); } }
  async function aiTurn() {
    thinking = true; draw(); const t0 = Date.now();
    const keys = []; { let s = DChess.parseFen(DChess.START); keys.push(DChess.posKey(s)); }
    const res = await computerMove(R.fen, g.level, R.history.length ? [] : keys);
    await new Promise(r => setTimeout(r, Math.max(0, 450 - (Date.now() - t0))));
    if (tok !== navTok) return; thinking = false;
    if (!res) { draw(); return; }
    g.moves = g.moves.concat(res.uci); R = DChess.replay(g.moves); saveAI(); draw();
  }
  function takeBack() { if (thinking) return; const n = R.state.turn === myColor ? 2 : 1; g.moves = g.moves.slice(0, Math.max(0, g.moves.length - n)); g.over = false; g.result = g.reason = null; R = DChess.replay(g.moves); saveAI(); draw(); }
  async function commit(ng, summary) {
    sending = true; draw();
    try { const r = await api('move', { id: g.id, game: ng, version: ver, summary }); if (!r.ok) { toast('The game changed. Reloading…'); return chessGame(id); }
      logEvent('chess-move', { opp: oppId, n: ng.moves.length, over: ng.over || false }); toast(ng.over ? 'Sent. Game over.' : `Sent. ${nameOf(oppId)}'s move.`); chessGame(id); }
    catch (e) { sending = false; draw(); toast('Couldn\'t send: ' + e.message); }
  }
  function send() {
    if (!pending || sending) return; const ng = JSON.parse(JSON.stringify(g)); ng.moves.push(pending.u); ng.history = pending.R.history.map(x => x.san); ng.drawOffer = null;
    ng.turn = ng.players[pending.R.state.turn === 'w' ? 0 : 1]; ng.fen = pending.R.fen;
    if (pending.R.over) { ng.over = true; ng.result = pending.R.over.result; ng.reason = pending.R.over.reason; }
    const summary = `${me().name} played ${pending.san}` + (pending.R.over ? ` · ${pending.R.over.reason === 'checkmate' ? 'Checkmate!' : 'Draw by ' + pending.R.over.reason}` : pending.R.check ? ' · Check!' : '');
    commit(ng, summary);
  }
  async function resign() {
    if (!(await confirmSheet('Resign this game?', ai ? 'The computer wins this one.' : `${nameOf(oppId)} wins, and you can start a rematch.`, 'Resign', true))) return;
    const result = myColor === 'w' ? '0-1' : '1-0';
    if (ai) { g.over = true; g.result = result; g.reason = 'resignation'; LS.set('chess-ai', { ...LS.get('chess-ai', {}), over: true, result, reason: 'resignation' }); logEvent('chess-ai', { level: g.level, result, reason: 'resignation', color: myColor }); draw(); return; }
    const ng = JSON.parse(JSON.stringify(g)); ng.over = true; ng.result = result; ng.reason = 'resignation'; ng.drawOffer = null; commit(ng, `${me().name} resigned`);
  }
  async function offerDraw() { if (!(await confirmSheet('Offer a draw?', `${nameOf(oppId)} can accept it or keep playing.`, 'Offer draw'))) return; const ng = JSON.parse(JSON.stringify(g)); ng.drawOffer = pid; commit(ng, `${me().name} offers a draw`); }
  function answerDraw(yes) { const ng = JSON.parse(JSON.stringify(g)); ng.drawOffer = null; if (yes) { ng.over = true; ng.result = '1/2-1/2'; ng.reason = 'agreement'; } commit(ng, yes ? `${me().name} accepted the draw` : `${me().name} wants to keep playing`); }
  draw();
  if (ai && !R.over && !g.over && R.state.turn !== myColor) aiTurn();
  if (!ai) { clearInterval(chessGame._poll); chessGame._poll = setInterval(async () => { if (document.hidden || pending || sending || $('#sheet').classList.contains('show')) return; try { const s2 = await api('game', { id }); if ((s2.version || 0) !== ver) chessGame(id); else if (RXB) RXB.update(s2); } catch (e) {} }, 15000); }
}
function pickPromotion(color) {
  return new Promise(res => { let done = false; const fin = v => { if (done) return; done = true; closeSheet.onclose = null; closeSheet(); res(v); };
    openSheet('Promote your pawn', h('div', { class: 'q' }, 'Promote your pawn to'), h('div', { class: 'promo' }, ['Q', 'R', 'B', 'N'].map(t => h('button', { 'aria-label': PNAME[t], onclick: () => fin(t) }, h('i', { class: `pc ${color}${t}` }), h('span', {}, PNAME[t])))),
      h('div', { class: 'acts' }, h('button', { class: 'btn quiet block', onclick: () => fin(null) }, 'Cancel')));
    closeSheet.onclose = () => { if (!done) { done = true; res(null); } }; });
}

/* ---------------- sign-in (emailed code), joining, family ---------------- */
const SIGNIN_MSG = { bademail: 'That email doesn\'t look right', slowdown: 'Too many codes for now. Wait a bit and try again.', name: 'Type your name first', claimtaken: 'That player already has an email. Pick another.',
  wrong: 'That code isn\'t right', expired: 'That code ran out. Send a new one.', toomany: 'Too many tries. Send a new code.', nocode: 'Send a code first', notmember: 'You\'re not on the family list yet', badcode: 'That family code didn\'t work' };
async function serverVersion() { try { const r = await fetch(CONFIG.backend, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ a: 'ping' }) }); const j = await r.json(); return j.v || 1; } catch (e) { return 2; } }
function finishSignin(r, email) {
  LS.set('session', { t: r.token, me: r.me, email }); LS.set('me', r.me); rememberPlayers(r.players); if (r.vapid) LS.set('vapid', r.vapid);
  LS.set('family', null); saveSWConfig(); logEvent('hello', { ua: navigator.userAgent.slice(0, 80), via: 'email' });
}
function codeForm(email, onCode, onResend, onBack) {   // the 6-digit step, shared by sign-in and "add your email"
  const inp = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 6, pattern: '[0-9]*', id: 'otp', class: 'otp', placeholder: '000000', 'aria-label': '6-digit code' });
  const btn = h('button', { class: 'btn pri block', onclick: () => submit() }, 'Sign in'); let busy = false;
  async function submit() { if (busy) return; const v = inp.value.replace(/\D/g, ''); if (v.length !== 6) { inp.focus(); toast('Type the 6-digit code from the email'); return; }
    busy = true; btn.disabled = true; btn.textContent = 'Checking…'; const ok = await onCode(v); busy = false; if (!ok) { btn.disabled = false; btn.textContent = 'Sign in'; inp.select(); } }
  const again = h('button', { class: 'btn quiet' }, 'Send a new code');
  const wait = secs => { again.disabled = true; const t = setInterval(() => { if (!document.body.contains(again)) return clearInterval(t); if (--secs <= 0) { clearInterval(t); again.disabled = false; again.textContent = 'Send a new code'; } else again.textContent = `Send a new code (${secs})`; }, 1000); again.textContent = `Send a new code (${secs})`; };
  again.onclick = async () => { if (again.disabled) return; again.disabled = true; again.textContent = 'Sending…'; await onResend(); if (document.body.contains(again)) wait(45); };
  wait(45);
  inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); if (inp.value.length === 6) submit(); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
  setTimeout(() => inp.focus({ preventScroll: true }), 350);
  return [h('div', { class: 'q', style: 'margin-top:0' }, 'Check your email'), h('div', { class: 'small muted', style: 'margin:2px 0 12px' }, 'We sent a 6-digit code to ', h('b', {}, email), '. It works for 10 minutes. It can take a minute to arrive, so check spam too. If you get more than one email, any of the codes works.'), inp,
    h('div', { style: 'display:grid;gap:8px;margin-top:14px' }, btn, h('div', { class: 'row', style: 'justify-content:space-between' }, again, onBack ? h('button', { class: 'btn quiet', onclick: onBack }, 'Different email') : ''))];
}
async function setup() {
  const tok = screen('Welcome'); keyHandler = null; $('#btnSettings').style.visibility = 'hidden'; $('#btnHome').style.visibility = 'hidden';
  const box = h('div', { class: 'card' });
  view.append(h('div', { class: 'hero center' }, h('div', { class: 'gi green', style: 'width:64px;height:64px;margin:6px auto 12px;border-radius:18px' }, icon('crest')), h('h1', { class: 'h1' }, 'Daycrest Play'), h('div', { class: 'sub' }, 'Daily puzzles, plus Words and chess with your family.')), box);
  const solo = h('button', { class: 'btn quiet block', onclick: () => { LS.set('me', { id: 'solo', name: 'Me' }); go('home'); } }, 'Play without signing in');
  if (CONFIG.backend && (await serverVersion()) < 2) { if (tok === navTok) legacySetup(box, solo); return; }
  let email = '', extra = {};
  stepEmail();
  function stepEmail() {
    const inp = h('input', { type: 'email', id: 'em', inputmode: 'email', autocomplete: 'email', autocapitalize: 'off', spellcheck: 'false', placeholder: 'you@example.com', value: email });
    const btn = h('button', { class: 'btn pri block', onclick: go1 }, 'Email me a code');
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go1(); });
    box.replaceChildren(h('label', { for: 'em', style: 'margin-top:0' }, 'Your email'), inp, h('div', { class: 'small muted', style: 'margin-top:6px' }, 'We\'ll email you a 6-digit code to sign in. No password to remember.'),
      h('div', { style: 'display:grid;gap:8px;margin-top:14px' }, btn, solo));
    async function go1() { email = inp.value.trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { inp.focus(); toast('Type your email address'); return; }
      extra = {}; btn.disabled = true; btn.textContent = 'Sending…'; await send(); if (document.body.contains(btn)) { btn.disabled = false; btn.textContent = 'Email me a code'; } }
  }
  async function send() {
    let r; try { r = await api('signin', { email, ...extra }); } catch (e) { toast('Couldn\'t reach Daycrest Play. Check your connection.'); return; }
    if (r.ok) { if (r.recent) toast('We just sent you a code. Check your email.', 3500); else if (box.querySelector('#otp')) toast('New code sent', 2500); return stepCode(); }
    if (r.reason === 'notmember') return stepJoin(extra.join ? 'That family code didn\'t work.' : '');
    if (r.reason === 'claim') return stepClaim(r.claimable);
    toast(SIGNIN_MSG[r.reason] || 'Something went wrong. Try again.');
  }
  function stepJoin(err) {
    const nm = h('input', { type: 'text', id: 'jn', autocomplete: 'given-name', placeholder: 'First name', value: extra.name || '', maxlength: 24 });
    const fc = h('input', { type: 'text', id: 'jc', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', placeholder: 'Family code' });
    const btn = h('button', { class: 'btn pri block', onclick: async () => { if (!nm.value.trim()) { nm.focus(); toast('Type your name'); return; } if (!fc.value.trim()) { fc.focus(); toast('Type the family code'); return; }
      extra = { name: nm.value.trim(), join: fc.value.trim() }; btn.disabled = true; btn.textContent = 'Sending…'; await send(); if (document.body.contains(btn)) { btn.disabled = false; btn.textContent = 'Join the family'; } } }, 'Join the family');
    box.replaceChildren(h('div', { class: 'q', style: 'margin-top:0' }, 'First time signing in?'), h('div', { class: 'small muted', style: 'margin:2px 0 4px' }, 'Welcome! Type the family code once to connect ', h('b', {}, email), ' to the family. After that, your email is all you need. No code handy? Ask someone in the family to add your email under Family.'),
      err ? h('div', { class: 'hint err', style: 'margin:8px 0 0' }, err) : '',
      h('label', { for: 'jn' }, 'Your name'), nm, h('label', { for: 'jc' }, 'Family code'), fc,
      h('div', { style: 'display:grid;gap:8px;margin-top:14px' }, btn, h('button', { class: 'btn quiet block', onclick: stepEmail }, 'Use a different email')));
    setTimeout(() => (extra.name ? fc : nm).focus({ preventScroll: true }), 300);
  }
  function stepClaim(list) {
    const pick = async (b, claim) => { if (box.dataset.busy) return; box.dataset.busy = '1'; box.querySelectorAll('button').forEach(x => x.disabled = true); const lbl = b.querySelector('.pn') || b; const was = lbl.textContent; lbl.textContent = 'Sending your code…';
      extra.claim = claim; await send(); delete box.dataset.busy; if (document.body.contains(b)) { box.querySelectorAll('button').forEach(x => x.disabled = false); lbl.textContent = was; } };
    box.replaceChildren(h('div', { class: 'q', style: 'margin-top:0' }, 'Already playing on another phone?'), h('div', { class: 'small muted', style: 'margin:2px 0 12px' }, 'Pick yourself to keep your games and scores. Otherwise you\'ll join as someone new.'),
      h('div', { class: 'picks' }, list.map(p => h('button', { class: 'btn block pick', onclick: e => pick(e.currentTarget, p.id) }, avatar(p.id, p.name), h('span', { class: 'pn' }, `I'm ${p.name}`)))),
      h('div', { style: 'display:grid;gap:8px;margin-top:10px' }, h('button', { class: 'btn block', onclick: e => pick(e.currentTarget, 'new') }, `No, I'm new${extra.name ? ' (' + extra.name + ')' : ''}`), h('button', { class: 'btn quiet block', onclick: stepEmail }, 'Start over')));
  }
  function stepCode() {
    box.replaceChildren(...codeForm(email, async (otp) => {
      let r; try { r = await api('verify', { email, otp, ua: navigator.userAgent.slice(0, 120) }); } catch (e) { toast('Couldn\'t reach Daycrest Play. Try again.'); return false; }
      if (!r.ok) { toast(r.reason === 'wrong' && r.left ? `That code isn't right. ${r.left} tr${r.left === 1 ? 'y' : 'ies'} left.` : (SIGNIN_MSG[r.reason] || 'That didn\'t work.'), 3500); if (r.reason === 'expired' || r.reason === 'toomany') stepCode(); return false; }
      finishSignin(r, email); toast(`Welcome, ${r.me.name}!`); go('home'); return true;
    }, () => send(), stepEmail));
  }
}
function legacySetup(box, solo) {   // the server hasn't had the family update yet: connect with the family code, as before
  const code = h('input', { type: 'text', id: 'famCode', placeholder: 'Family code', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' });
  const connectBtn = h('button', { class: 'btn pri block', onclick: connect }, 'Connect');
  box.replaceChildren(h('label', { for: 'famCode', style: 'margin-top:0' }, 'Family code'), code, h('div', { class: 'small muted', style: 'margin-top:6px' }, 'Connecting lets you take turns in Daycrest Words and sends your feedback to Life OS.'),
    h('div', { style: 'display:grid;gap:8px;margin-top:14px' }, connectBtn, solo));
  code.addEventListener('keydown', e => { if (e.key === 'Enter') connect(); });
  async function connect() {
    if (!code.value.trim()) { code.focus(); toast('Enter your family code'); return; }
    connectBtn.disabled = true; connectBtn.textContent = 'Connecting…';
    try { const r = await api('hello', { code: code.value.trim() }); LS.set('family', { code: code.value.trim(), players: r.players, vapid: r.vapid });
      box.replaceChildren(h('div', { class: 'q', style: 'margin-top:0' }, 'Who\'s playing on this device?'), h('div', { class: 'picks', style: 'margin-top:10px' }, r.players.map(p => h('button', { class: 'btn block pick', onclick: () => { LS.set('me', p); saveSWConfig(); logEvent('hello', { ua: navigator.userAgent.slice(0, 80) }); go('home'); } }, avatar(p.id, p.name), h('span', { class: 'pn' }, p.name)))));
    } catch (e) { connectBtn.disabled = false; connectBtn.textContent = 'Connect'; toast(e.message === 'badcode' ? 'That code didn\'t work' : 'Couldn\'t connect: ' + e.message); }
  }
}
function linkEmail() {   // a phone set up with the family code adds an email, keeping the same player
  const f = fam(), m = me(); if (!f || !m) return;
  const inp = h('input', { type: 'email', id: 'lem', inputmode: 'email', autocomplete: 'email', autocapitalize: 'off', spellcheck: 'false', placeholder: 'you@example.com' });
  let email = '';
  const send = async () => { let r; try { r = await api('signin', { email, join: f.code, claim: m.id }); } catch (e) { toast('Couldn\'t reach Daycrest Play'); return; }
    if (!r.ok) { toast(SIGNIN_MSG[r.reason] || 'That didn\'t work.'); return; }
    openSheet('Add your email', ...codeForm(email, async otp => { let v; try { v = await api('verify', { email, otp, ua: navigator.userAgent.slice(0, 120) }); } catch (e) { toast('Couldn\'t reach Daycrest Play'); return false; }
      if (!v.ok) { toast(v.reason === 'wrong' && v.left ? `That code isn't right. ${v.left} tr${v.left === 1 ? 'y' : 'ies'} left.` : (SIGNIN_MSG[v.reason] || 'That didn\'t work.'), 3500); return false; }
      finishSignin(v, email); closeSheet(); toast('Done. You can sign in with your email on any phone now.', 3500); go('home'); return true; }, send)); };
  const btn = h('button', { class: 'btn pri block', onclick: async () => { email = inp.value.trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { inp.focus(); toast('Type your email address'); return; } btn.disabled = true; btn.textContent = 'Sending…'; await send(); btn.disabled = false; btn.textContent = 'Email me a code'; } }, 'Email me a code');
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') btn.click(); });
  openSheet('Add your email', h('div', { class: 'kick' }, 'Sign in anywhere'), h('div', { class: 'q' }, `Add your email, ${m.name}`), h('div', { class: 'small muted', style: 'margin-bottom:10px' }, 'We\'ll email a code to check it\'s yours. Your games and scores stay the same.'), inp,
    h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: closeSheet }, 'Not now'), btn));
}
async function family() {
  const tok = screen('Family'); keyHandler = null;
  if (!linked()) { view.append(h('div', { class: 'card center' }, icon('users'), h('h2', {}, 'Play with your family'), h('div', { class: 'muted' }, 'Sign in with your email to see the family and play them.'), h('button', { class: 'btn pri', style: 'margin-top:12px', onclick: () => { LS.set('me', null); go('home'); } }, 'Sign in'))); return; }
  const listBox = h('div', { class: 'list', 'aria-busy': 'true' }, h('div', { class: 'li' }, h('div', { class: 'sk', style: 'height:30px;width:100%' })));
  const nm = h('input', { type: 'text', id: 'invName', placeholder: 'Their first name', maxlength: 24, autocomplete: 'off' });
  const em = h('input', { type: 'email', id: 'invEmail', placeholder: 'Their email', inputmode: 'email', autocapitalize: 'off', spellcheck: 'false', autocomplete: 'off' });
  const addBtn = h('button', { class: 'btn pri block', style: 'margin-top:12px', onclick: invite }, 'Add to the family'); const invB = bdayFields({}, 'ib');
  const myName = h('input', { type: 'text', id: 'myName', value: me().name, maxlength: 24 });
  view.append(h('div', { class: 'sect' }, 'Family'), listBox,
    h('div', { class: 'sect' }, 'Add someone'), h('div', { class: 'card' }, h('div', { class: 'small muted', style: 'margin-bottom:4px' }, 'Add their email, then tell them to open Daycrest Play and sign in with it. They\'ll get a code by email. Nothing is sent until they ask for it.'),
      h('label', { for: 'invName' }, 'Name'), nm, h('label', { for: 'invEmail' }, 'Email'), em, h('label', {}, 'Birthday ', h('span', { class: 'muted', style: 'font-weight:400' }, '(optional, they\'ll be asked if you skip it)')), invB.el, addBtn),
    h('div', { class: 'sect' }, 'You'), h('div', { class: 'card' }, h('label', { for: 'myName', style: 'margin-top:0' }, 'Your name in games'), h('div', { class: 'row', style: 'flex-wrap:nowrap' }, myName, h('button', { class: 'btn', onclick: rename }, 'Save')),
      sess() ? h('button', { class: 'btn quiet block', style: 'margin-top:10px', onclick: signOut }, 'Sign out on this phone') : h('button', { class: 'btn block', style: 'margin-top:10px', onclick: linkEmail }, icon('mail'), 'Add your email')));
  let r; try { r = await api('members'); } catch (e) { if (tok === navTok) listBox.replaceChildren(h('div', { class: 'li' }, h('span', { class: 'muted' }, 'Couldn\'t load the family list.'))); return; }
  if (tok !== navTok) return;
  rememberPlayers(r.members.filter(m => m.status === 'active').map(m => ({ id: m.id, name: m.name, p: m.p || {} })));
  listBox.replaceChildren(...r.members.map(m => h('div', { class: 'li' }, avatar(m.id, m.name), h('div', { class: 'lt' }, h('b', {}, m.id === me().id ? `${m.name} (you)` : m.name),
    h('span', { class: 'small muted' }, [m.status === 'invited' ? 'Invited · hasn\'t signed in yet' : m.id === me().id && m.email ? m.email : !m.hasEmail ? 'Plays on a phone set up with the family code' : m.admin ? 'Organizer' : 'Playing', m.b ? '🎂 ' + bdayTxt(m.b) : ''].filter(Boolean).join(' · '))),
    r.admin && m.id !== me().id ? h('button', { class: 'btn quiet', onclick: () => editMember(m) }, 'Edit') : '')));
  listBox.removeAttribute('aria-busy');
  function editMember(m) {   // organizers: set someone's birthday, or take them off the list
    const f = bdayFields(m.b || {}, 'eb'); const save = h('button', { class: 'btn pri block', onclick: async () => { const v = f.val(); if (!v.m || !v.d) { toast('Pick the month and day'); return; } save.disabled = true;
      try { const x = await api('birthday', { id: m.id, ...v }); if (!x.ok) { save.disabled = false; toast('That date doesn\'t look right'); return; } closeSheet(); toast('Saved'); family(); } catch (e) { save.disabled = false; toast('Couldn\'t save: ' + e.message); } } }, 'Save birthday');
    openSheet(m.name, h('div', { class: 'kick' }, 'Family'), h('div', { class: 'q' }, m.name), h('label', {}, 'Birthday'), f.el, h('div', { class: 'acts' }, save),
      h('button', { class: 'btn quiet block danger', style: 'margin-top:10px', onclick: async () => { closeSheet(); if (!(await confirmSheet(`Remove ${m.name}?`, 'They\'ll be signed out and taken off the family list. Finished games stay.', 'Remove', true))) return; try { await api('remove', { id: m.id }); toast(`${m.name} removed`); family(); } catch (e) { toast('Couldn\'t remove: ' + e.message); } } }, `Remove ${m.name} from the family`));
  }
  async function invite() {
    const name = nm.value.trim(), email = em.value.trim().toLowerCase(); const bv = invB.val(); if ((bv.m || bv.d) && !(bv.m && bv.d)) { toast('Pick both the month and day, or leave the birthday blank'); return; }
    if (!name) { nm.focus(); toast('Type their name'); return; } if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { em.focus(); toast('Type their email address'); return; }
    addBtn.disabled = true; let res; try { res = await api('invite', { name, email, ...(bv.m ? { bm: bv.m, bd: bv.d, by: bv.y } : {}) }); } catch (e) { addBtn.disabled = false; toast('Couldn\'t add them: ' + e.message); return; } addBtn.disabled = false;
    if (!res.ok) { toast(res.reason === 'exists' ? `${res.name} already has that email` : res.reason === 'bday' ? 'That birthday doesn\'t look right' : 'Check the name and email'); return; }
    const url = location.origin + location.pathname; const text = `Come play Daycrest Play with us! Open ${url} and sign in with ${email}.`;
    openSheet('Added', h('div', { class: 'kick' }, 'Added to the family'), h('div', { class: 'q' }, `Now tell ${name}`), h('div', { class: 'muted', style: 'margin-bottom:12px' }, `Have them open Daycrest Play and sign in with ${email}. They'll get a code by email.`),
      h('div', { class: 'acts' }, navigator.share ? h('button', { class: 'btn pri block', onclick: () => navigator.share({ title: 'Daycrest Play', text, url }).catch(() => {}) }, icon('share'), 'Send them the link') :
        h('button', { class: 'btn pri block', onclick: () => navigator.clipboard?.writeText(text).then(() => toast('Copied. Paste it in a text to them.'), () => toast(url)) }, 'Copy an invite message'), h('button', { class: 'btn quiet block', onclick: closeSheet }, 'Done')));
    nm.value = ''; em.value = ''; family();
  }
  async function rename() { const n = myName.value.trim(); if (!n) return; try { const x = await api('rename', { name: n }); const s = sess(); if (s) LS.set('session', { ...s, me: { ...s.me, name: x.name } }); LS.set('me', { ...me(), name: x.name }); toast('Saved'); family(); } catch (e) { toast('Couldn\'t save: ' + e.message); } }
  async function signOut() { if (!(await confirmSheet('Sign out on this phone?', 'Your games stay. Sign in again with your email any time.', 'Sign out'))) return; try { await api('signout'); } catch (e) {} LS.set('session', null); LS.set('me', null); LS.set('gstate', null); saveSWConfig(); go('home'); }
}
function settings() {
  screen('Settings'); keyHandler = null;
  const prefs = LS.get('prefs', { hour: 7, turns: true, solved: true, fam: true });
  const sw = (checked, label) => { const i = h('input', { type: 'checkbox', role: 'switch', 'aria-label': label }); i.checked = !!checked; return [h('label', { class: 'sw', style: 'margin:0' }, i, h('i', {})), i]; };
  const hour = h('select', { 'aria-label': 'Daily reminder time' }, Array.from({ length: 18 }, (_, i) => i + 5).map(x => h('option', { value: x, selected: x === prefs.hour }, `${x % 12 || 12}:00 ${x < 12 ? 'AM' : 'PM'}`)));
  const [turnsSw, turns] = sw(prefs.turns, 'Ping me when it\'s my turn'); const [solvedSw, solvedOn] = sw(prefs.solved !== false, 'Family puzzle news'); const [famSw, famOn] = sw(prefs.fam !== false, 'Family news'); const [askSw, askOff] = sw(LS.get('askOff', false), 'Pause the quick questions'); const [kidsSw, kidsLocal] = sw(LS.get('kidsLocal', false), 'Show the kids\' corner');
  kidsLocal.addEventListener('change', () => { LS.set('kidsLocal', kidsLocal.checked); toast(kidsLocal.checked ? 'Kids\' corner on' : 'Kids\' corner hidden'); });
  const sts = LS.get('wdStats', { played: 0, won: 0, streak: 0, max: 0 });
  const li = (title, sub, ctl) => h('div', { class: 'li' }, h('div', { class: 'lt' }, title, sub ? h('span', { class: 'small muted' }, sub) : ''), ctl || '');
  const save = async () => { const p = { hour: +hour.value, turns: turns.checked, solved: solvedOn.checked, fam: famOn.checked }; LS.set('prefs', p); try { await api('prefs', { prefs: p }); toast('Saved'); } catch (e) { toast('Saved on this device'); } };
  const pushOn = LS.get('pushOn', false); const m = me(); const s = sess();
  const stat = (n, l) => h('div', {}, h('b', {}, n), h('span', {}, l));
  const who = s ? `Signed in${s.email ? ' as ' + s.email : ''}` : fam() ? 'Connected with the family code' : 'Playing on this phone only';
  view.append(
    h('div', { class: 'sect' }, 'Player'),
    h('div', { class: 'list' }, h('div', { class: 'li' }, avatar(m?.id, m?.name), h('div', { class: 'lt' }, h('b', {}, m?.name || 'Not set'), h('span', { class: 'small muted' }, who)),
      linked() ? h('button', { class: 'btn quiet', onclick: () => go('family') }, 'Family') : h('button', { class: 'btn quiet', onclick: () => { LS.set('me', null); go('home'); } }, 'Sign in')),
      fam() && !s && linked() ? h('div', { class: 'li' }, h('button', { class: 'btn block pri', onclick: linkEmail }, icon('mail'), 'Add your email to sign in anywhere')) : '',
      linked() && routes.profile ? li('Your profile', 'Picture, colour, tagline and favourite game', h('button', { class: 'btn quiet', onclick: () => go('profile') }, 'Edit')) : '',
      linked() && routes.board ? li('Leaderboard', 'Points, streaks and records for the family', h('button', { class: 'btn quiet', onclick: () => go('board') }, 'Open')) : ''),
    h('div', { class: 'sect' }, 'Notifications'),
    h('div', { class: 'list' },
      li('Daily reminder', 'When today\'s puzzles are ready', hour),
      li('Your turn', 'A ping when it\'s your move in a family game', turnsSw),
      li('Family puzzle news', 'When someone solves today\'s crossword or Wordle', solvedSw),
      li('Family news', 'New prayer requests, recipes, game nights and the photo of the week', famSw),
      h('div', { class: 'li' }, h('button', { class: 'btn block' + (pushOn ? '' : ' pri'), onclick: enablePush }, icon('bell'), pushOn ? 'Re-register this device' : 'Turn on notifications on this device'))),
    h('div', { class: 'sect' }, 'Quick questions'),
    h('div', { class: 'list' }, li('Pause the quick questions', 'They help Life OS learn what you like', askSw),
      linked() ? '' : li('Show the kids\' corner', 'Tic-tac-toe and the other kids\' games, on the Play tab', kidsSw)),
    h('div', { class: 'sect' }, 'Wordle'),
    h('div', { class: 'list' }, h('div', { class: 'stats' }, stat(sts.played, 'Played'), stat(sts.played ? Math.round(sts.won / sts.played * 100) : 0, 'Win %'), stat(sts.streak, 'Streak'), stat(sts.max, 'Best'))),
    h('div', { class: 'foot' }, 'Daycrest Play', h('br', {}), 'Word list from atebits/Words (MIT, via sindresorhus/word-list)', h('br', {}), 'Chess pieces by Colin M.L. Burnett (GPLv2+)', h('br', {}), 'Trivia, Groups, Honeycomb and chess puzzles made for Daycrest Play'));
  askOff.addEventListener('change', () => { LS.set('askOff', askOff.checked); toast(askOff.checked ? 'Questions paused' : 'Questions back on'); });
  turns.addEventListener('change', save); hour.addEventListener('change', save); solvedOn.addEventListener('change', save); famOn.addEventListener('change', save);
}

/* ---------------- router ---------------- */
const routes = { home, play, fam: famTab, crossword: id => crossword(id), wordle, words: id => words(id), chess: id => chessGame(id), family, settings };
async function go(name) {
  closeSheet.onclose = null; closeSheet(); clearInterval(crossword._t); view.classList.remove('solved');
  $('#btnSettings').style.visibility = ''; $('#btnHome').style.visibility = '';
  if (location.hash.slice(1) !== name) history.replaceState(null, '', '#' + name);
  if (!DAY && name !== 'home') await loadDay();
  const [base, ...rest] = name.split('-'); const arg = rest.join('-');
  paintTabs(routes[base] ? base : 'home');
  (routes[base] || home)(arg || undefined); window.scrollTo(0, 0); }
$('#btnHome').onclick = () => { const b = screen.back || 'home'; go(b === 'home' ? LS.get('tab', 'home') : b); }; $('#btnSettings').onclick = () => go('settings');
$('#btnSettings').replaceChildren(icon('gear')); $('#btnHome').replaceChildren(icon('crest'));
window.addEventListener('hashchange', () => go(location.hash.slice(1) || 'home'));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(saveSWConfig).catch(() => {});
document.addEventListener('visibilitychange', () => { if (!document.hidden) flushOutbox(); });
// start once every script has had its turn to add screens and cards
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => go(location.hash.slice(1) || 'home')); else setTimeout(() => go(location.hash.slice(1) || 'home'));
