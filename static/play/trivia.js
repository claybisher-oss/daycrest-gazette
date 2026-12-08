/* Daycrest Trivia — our own family quiz game.
   Family match: spin the wheel for a category, answer to keep your turn, three right in a row earns a crest round,
   and the first to win all six crests takes the match. Also: solo practice, a 60-second sprint and the daily ten. */
(function () {
  const CATS = { bible: ['Bible', '📖', 'c0'], history: ['History', '🏛️', 'c1'], science: ['Science & Nature', '🔬', 'c2'], geo: ['Geography', '🌍', 'c3'],
    sports: ['Sports', '🏅', 'c4'], arts: ['Arts & Books', '🎨', 'c5'], food: ['Food & Farm', '🌾', 'c6'], gen: ['Brain teasers', '🧩', 'c7'] };
  const WHEEL = ['bible', 'history', 'science', 'geo', 'sports', 'arts', 'pick'];   // six crests plus a "your pick" slot
  const CREST = WHEEL.slice(0, 6), SECS = 20, METER = 3, ROUNDS = 25;
  let BANK = null;
  async function bank() { if (BANK) return BANK; const r = await fetch('banks/trivia.json'); BANK = await r.json(); BANK.by = {}; BANK.q.forEach(q => (BANK.by[q.c] = BANK.by[q.c] || []).push(q)); return BANK; }
  const catLabel = c => CATS[c] ? CATS[c][0] : 'Your pick';
  const catChip = c => h('span', { class: 'tcat ' + (CATS[c] ? CATS[c][2] : 'c7') }, CATS[c] ? CATS[c][1] + ' ' : '★ ', catLabel(c));

  // the week's memory verse becomes two Bible questions
  function verseQs() {
    const v = DAY && DAY.verse || (LS.get('gstate', {}) || {}).verse; if (!v || !v.text) return [];
    const words = v.text.replace(/[“”"]/g, '').split(/\s+/); const cand = words.map((w, i) => [w.replace(/[^A-Za-z']/g, ''), i]).filter(([w]) => w.length >= 5);
    const out = []; if (cand.length >= 4) { const rnd = seeded(v.text); const [w, i] = cand[Math.floor(rnd() * cand.length)]; const others = shuffle(cand.filter(x => x[0].toLowerCase() !== w.toLowerCase()), rnd).slice(0, 3).map(x => x[0]);
      if (others.length === 3) out.push({ id: 'verse-w', c: 'bible', q: `This week's memory verse: "${words.slice(Math.max(0, i - 7), i).join(' ')} ___ ${words.slice(i + 1, i + 5).join(' ')}…" Which word fills the blank?`, a: [w, ...others] }); }
    const book = (v.ref || '').replace(/\s*\d.*$/, ''); const BOOKS = ['Genesis', 'Psalms', 'Proverbs', 'Isaiah', 'Matthew', 'Mark', 'Luke', 'John', 'Romans', 'Ephesians', 'Philippians', 'Hebrews', 'James', '1 Corinthians'];
    if (book) out.push({ id: 'verse-b', c: 'bible', q: `Which book is this week's memory verse from? "${v.text.slice(0, 80)}${v.text.length > 80 ? '…' : ''}"`, a: [book, ...shuffle(BOOKS.filter(b => b !== book), seeded(book)).slice(0, 3)] });
    return out;
  }
  function pickQ(B, cat, seed, seen = []) {
    const rnd = seeded(seed); const pool = (B.by[cat] || []).filter(q => !seen.includes(q.id)); const all = pool.length ? pool : B.by[cat] || B.q;
    if (cat === 'bible') { const vq = verseQs().filter(q => !seen.includes(q.id)); if (vq.length && rnd() < .25) return vq[0]; }
    return all[Math.floor(rnd() * all.length)];
  }

  // one question card: the answers come shuffled the same way every time it's shown
  function question(q, { secs = SECS, onDone, tag }) {
    const opts = shuffle(q.a.map((t, i) => ({ t, ok: i === 0 })), seeded(q.id + q.q)); let done = false, left = secs * 10;
    const bar = h('div', { class: 'tbar' }, h('i', {})); const btns = opts.map(o => h('button', { class: 'tans', onclick: () => answer(o) }, o.t));
    const box = h('div', { class: 'card tq' }, h('div', { class: 'row', style: 'justify-content:space-between' }, catChip(q.c), tag || ''), h('div', { class: 'tqq' }, q.q), secs ? bar : '', h('div', { class: 'tanswers' }, btns));
    const t = secs ? setInterval(() => { if (done) return; left--; bar.firstChild.style.width = (left / (secs * 10) * 100) + '%'; bar.classList.toggle('low', left < 50); if (left <= 0) answer(null); }, 100) : null;
    if (t) screen.leave.push(() => clearInterval(t));
    function answer(o) { if (done) return; done = true; clearInterval(t);
      btns.forEach((b, i) => { b.disabled = true; if (opts[i].ok) b.classList.add('right'); else if (opts[i] === o) b.classList.add('wrong'); });
      if (!o) box.append(h('div', { class: 'hint err' }, 'Time\'s up.'));
      onDone(!!(o && o.ok), opts.findIndex(x => x === o)); }
    return box;
  }

  /* ---------- the wheel ---------- */
  function wheel() {
    const n = WHEEL.length; const seg = 360 / n; const cols = ['var(--wa)', 'var(--wb)', 'var(--wc)', 'var(--wd)', 'var(--we)', 'var(--wf)', 'var(--gold)'];
    const disc = h('div', { class: 'wheel', style: `background:conic-gradient(${WHEEL.map((c, i) => `${cols[i]} ${i * seg}deg ${(i + 1) * seg}deg`).join(',')})` },
      WHEEL.map((c, i) => h('span', { class: 'wl', style: `transform:rotate(${i * seg + seg / 2}deg)` }, c === 'pick' ? '★' : CATS[c][1])));
    const box = h('div', { class: 'wheelbox', 'aria-hidden': 'true' }, h('div', { class: 'wptr' }), disc, h('div', { class: 'whub' }, icon('crest')));
    box.spinTo = (i) => new Promise(res => { const turns = 4 + Math.floor(Math.random() * 2); const target = 360 * turns + (360 - (i * seg + seg / 2));
      disc.style.transition = 'none'; disc.style.transform = 'rotate(0deg)'; void disc.offsetWidth; disc.style.transition = 'transform 2.4s cubic-bezier(.17,.67,.2,1)'; disc.style.transform = `rotate(${target}deg)`;
      setTimeout(res, matchMedia('(prefers-reduced-motion: reduce)').matches ? 200 : 2500); });
    return box;
  }

  /* ---------- family match ---------- */
  KINDS.trivia = { title: 'Daycrest Trivia', short: 'Trivia', icon: 'spin', tone: 'gold', pitch: 'Spin, answer, and win all six crests',
    make(a, b) { const players = Math.random() < .5 ? [a, b] : [b, a]; return { kind: 'trivia', players, turn: players[0], crests: { [a]: [], [b]: [] }, meter: { [a]: 0, [b]: 0 }, round: 1, log: [], over: false, created: Date.now() }; },
    row(g, pid) { const o = g.players.find(x => x !== pid); const c = g.crests || {}; return `Crests: you ${(c[pid] || []).length} · ${nameOf(o)} ${(c[o] || []).length} · round ${g.round || 1}`; },
    extra: () => h('div', {}, h('div', { class: 'sect' }, 'More ways to play'), modeCards()) };
  function modeCards() {
    const d = LS.get('tv-daily-' + today(), null), best = LS.get('tv-sprint-best', 0);
    return [gameCard({ ic: 'star', tone: 'gold', title: 'The daily ten', sub: d ? `Today: ${d.n}/10` : 'Ten questions, same for the whole family', status: d ? pillDone(d.n + '/10') : null, onclick: () => go('trivia-daily') }),
      gameCard({ ic: 'clock', tone: 'wine', title: '60-second sprint', sub: best ? `Your best: ${best}` : 'As many as you can in a minute', onclick: () => go('trivia-sprint') }),
      gameCard({ ic: 'spin', tone: 'green', title: 'Solo practice', sub: 'Pick a category or spin, no clock', onclick: () => go('trivia-solo') })];
  }
  const crestRow = (g, p) => h('div', { class: 'crests', 'aria-label': `${(g.crests[p] || []).length} of 6 crests` }, CREST.map(c => h('span', { class: 'crest ' + CATS[c][2] + ((g.crests[p] || []).includes(c) ? ' on' : ''), title: catLabel(c) }, CATS[c][1])));
  async function match(id) {
    const tok = screen('Daycrest Trivia', false, 'trivia'); keyHandler = null;
    view.append(h('div', { class: 'sk', style: 'height:90px;margin:6px 0' }), h('div', { class: 'sk', style: 'height:260px' }));
    let S, B; try { [S, B] = await Promise.all([api('game', { id }), bank()]); } catch (e) { if (tok !== navTok) return; view.replaceChildren(h('div', { class: 'card center' }, icon('info'), h('h2', {}, 'Couldn\'t reach the game'), h('button', { class: 'btn', style: 'margin-top:12px', onclick: () => match(id) }, 'Try again'))); return; }
    if (tok !== navTok) return;
    let g = S.game, ver = S.version || 0, sending = false; const pid = me().id, opp = g.players.find(x => x !== pid); const RXB = HOOK.reactBar(id, S, () => g.log.length);
    setTitle(`Trivia · ${nameOf(opp)}`); g.crests = g.crests || {}; g.meter = g.meter || {}; g.log = g.log || [];
    const stepKey = 'tq-' + g.id + '-' + g.log.length;
    function head() {
      return h('div', { class: 'tmatch' }, g.players.map(p => h('div', { class: 'tpl' + (!g.over && g.turn === p ? ' turn' : '') }, avatar(p),
        h('div', { class: 'nm' }, h('b', {}, p === pid ? 'You' : nameOf(p)), crestRow(g, p),
          h('div', { class: 'meter', 'aria-label': `${g.meter[p] || 0} of ${METER} toward a crest round` }, Array.from({ length: METER }, (_, i) => h('i', { class: i < (g.meter[p] || 0) ? 'on' : '' })))))),
        h('div', { class: 'small muted center' }, `Round ${Math.min(g.round || 1, ROUNDS)} of ${ROUNDS}`));
    }
    function recent() { const L = g.log.slice(-4).reverse(); if (!L.length) return ''; return h('div', { class: 'list tlog' }, L.map(x => h('div', { class: 'li' }, avatar(x.p), h('div', { class: 'lt' },
      h('span', {}, `${x.p === pid ? 'You' : nameOf(x.p)} ${x.ok ? 'got' : 'missed'} ${x.k === 'crest' ? 'the crest question for ' : 'a question in '}${catLabel(x.c)}${x.k === 'crest' && x.ok ? ' 🏅' : ''}`))))); }
    function render(mid) { view.replaceChildren(head(), mid, RXB || '', recent()); }
    function idle() {
      if (g.over) { const w = g.winner; render(h('div', { class: 'card center' }, icon('trophy'), h('h2', {}, w === 'draw' ? 'A draw!' : w === pid ? 'You win!' : `${nameOf(w)} wins`), h('div', { class: 'muted' }, g.reason || ''),
        h('div', { class: 'row', style: 'justify-content:center;margin-top:12px' }, h('button', { class: 'btn pri', onclick: () => startGame('trivia', opp) }, 'Rematch'), h('button', { class: 'btn', onclick: () => rateGame('Daycrest Trivia') }, 'Rate it')))); return; }
      if (g.turn !== pid) { render(h('div', { class: 'card center' }, h('h2', {}, `${nameOf(opp)}'s turn`), h('div', { class: 'muted' }, 'You\'ll get a ping when it\'s your turn.'))); return; }
      if ((g.meter[pid] || 0) >= METER) return crestPick();
      const wh = wheel(); const btn = h('button', { class: 'btn pri block', onclick: spin }, 'Spin');
      render(h('div', { class: 'card center' }, wh, btn));
      async function spin() { btn.disabled = true; const rnd = seeded(stepKey); const i = Math.floor(rnd() * WHEEL.length); await wh.spinTo(i); if (tok !== navTok) return;
        const c = WHEEL[i]; if (c === 'pick') return pickAny(); ask(c, 'spin'); }
    }
    function pickAny() { render(h('div', { class: 'card' }, h('div', { class: 'q' }, 'Your pick! Choose a category.'), h('div', { class: 'tcats' }, CREST.map(c => h('button', { class: 'btn', onclick: () => ask(c, 'spin') }, catChip(c)))))); }
    function crestPick() { const have = g.crests[pid] || []; const saved = LS.get(stepKey, null); if (saved) return ask(saved.c, 'crest');
      render(h('div', { class: 'card' }, h('div', { class: 'kick' }, 'Crest round'), h('div', { class: 'q' }, 'Three in a row! Pick a crest to play for.'), h('div', { class: 'small muted' }, 'Get it right and the crest is yours.'),
        h('div', { class: 'tcats' }, CREST.filter(c => !have.includes(c)).map(c => h('button', { class: 'btn', onclick: () => { LS.set(stepKey, { c }); ask(c, 'crest'); } }, catChip(c)))))); }
    function ask(c, k) {
      const q = pickQ(B, c, stepKey + c, g.log.map(x => x.q));
      render(question(q, { tag: k === 'crest' ? h('span', { class: 'pill turn' }, 'For the crest') : '', onDone: ok => setTimeout(() => answered(c, k, q, ok), 1300) }));
    }
    async function answered(c, k, q, ok) {
      if (sending) return; sending = true; const ng = JSON.parse(JSON.stringify(g)); ng.log.push({ p: pid, c, q: q.id, ok, k, ts: Date.now() });
      ng.meter[pid] = ng.meter[pid] || 0; ng.crests[pid] = ng.crests[pid] || []; let say;
      if (k === 'crest') { ng.meter[pid] = 0; if (ok) { ng.crests[pid].push(c); say = `won the ${catLabel(c)} crest`; } else say = `missed the ${catLabel(c)} crest question`; }
      else { if (ok) { ng.meter[pid] = Math.min(METER, ng.meter[pid] + 1); say = `got a ${catLabel(c)} question right`; } else say = `missed a ${catLabel(c)} question`; }
      if (ng.crests[pid].length >= CREST.length) { ng.over = true; ng.winner = pid; ng.reason = 'All six crests'; }
      if (!ok && !ng.over) { ng.turn = opp; if (pid === ng.players[1]) ng.round = (ng.round || 1) + 1;
        if (ng.round > ROUNDS) { const a = ng.crests[ng.players[0]].length, b = ng.crests[ng.players[1]].length; ng.over = true; ng.winner = a === b ? 'draw' : a > b ? ng.players[0] : ng.players[1]; ng.reason = `Most crests after ${ROUNDS} rounds`; } }
      try { const r = await api('move', { id: g.id, game: ng, version: ver, quiet: ok && !ng.over, summary: `${me().name} ${say}` + (ng.over ? '' : ok ? '' : ' · Your turn!') });
        if (!r.ok) { toast('The game changed. Reloading…'); return match(id); } logEvent('trivia-answer', { c, ok, k, q: q.id }); }
      catch (e) { sending = false; toast('Couldn\'t send: ' + e.message); return; }
      if (tok !== navTok) return; match(id);
    }
    idle();
    const poll = setInterval(async () => { if (document.hidden || sending || g.turn === pid && !g.over) return; try { const s2 = await api('game', { id }); if ((s2.version || 0) !== ver) match(id); else if (RXB) RXB.update(s2); } catch (e) {} }, 12000);
    screen.leave.push(() => clearInterval(poll));
  }

  /* ---------- solo modes ---------- */
  async function solo() {
    const tok = screen('Trivia practice', false, 'trivia'); keyHandler = null; const B = await bank(); if (tok !== navTok) return;
    const st = LS.get('tv-solo', { n: 0, ok: 0, best: 0, by: {} }); let streak = 0, cat = 'spin';
    const pick = () => { const c = cat === 'spin' ? Object.keys(CATS)[Math.floor(Math.random() * 8)] : cat; return pickQ(B, c, Date.now() + Math.random(), st.seen || []); };
    function next() {
      const q = pick(); const box = h('div', {});
      const head = h('div', { class: 'card' }, h('div', { class: 'small muted' }, 'Category'), h('div', { class: 'chips' }, [['spin', '🎲 Mix']].concat(Object.keys(CATS).map(c => [c, CATS[c][1] + ' ' + CATS[c][0]])).map(([v, l]) =>
        h('button', { class: 'chip' + (cat === v ? ' on' : ''), onclick: () => { cat = v; next(); } }, l))), h('div', { class: 'stats' }, h('div', {}, h('b', {}, streak), h('span', {}, 'In a row')), h('div', {}, h('b', {}, st.best), h('span', {}, 'Best run')), h('div', {}, h('b', {}, st.n ? Math.round(st.ok / st.n * 100) + '%' : '–'), h('span', {}, 'Right'))));
      box.append(question(q, { secs: 0, onDone: ok => { st.n++; if (ok) { st.ok++; streak++; st.best = Math.max(st.best, streak); } else streak = 0; st.by[q.c] = st.by[q.c] || [0, 0]; st.by[q.c][0]++; if (ok) st.by[q.c][1]++;
        st.seen = (st.seen || []).concat(q.id).slice(-150); LS.set('tv-solo', st); box.append(h('button', { class: 'btn pri block', style: 'margin-top:10px', onclick: next }, 'Next question')); } }));
      view.replaceChildren(head, box);
    }
    next();
  }
  async function sprint() {
    const tok = screen('60-second sprint', false, 'trivia'); keyHandler = null; const B = await bank(); if (tok !== navTok) return;
    const best = LS.get('tv-sprint-best', 0);
    view.append(h('div', { class: 'card center' }, icon('clock'), h('h2', {}, '60-second sprint'), h('div', { class: 'muted' }, 'Answer as many as you can before the clock runs out. A wrong answer costs 3 seconds.'),
      best ? h('div', { class: 'small', style: 'margin-top:6px' }, `Your best: ${best}`) : '', h('button', { class: 'btn pri', style: 'margin-top:14px', onclick: go2 }, 'Start')));
    function go2() {
      let left = 600, score = 0, seen = [], live = true; const clock = h('div', { class: 'tbar big' }, h('i', {})); const sc = h('div', { class: 'sprint-score' }, '0'); const box = h('div', {});
      view.replaceChildren(h('div', { class: 'row', style: 'justify-content:space-between;align-items:center' }, h('b', {}, 'Right answers'), sc), clock, box);
      const t = setInterval(() => { left--; clock.firstChild.style.width = Math.max(0, left / 6) + '%'; clock.classList.toggle('low', left < 100); if (left <= 0) end(); }, 100); screen.leave.push(() => clearInterval(t));
      function next() { if (!live) return; const cs = Object.keys(CATS); const q = pickQ(B, cs[Math.floor(Math.random() * cs.length)], Math.random(), seen); seen.push(q.id);
        box.replaceChildren(question(q, { secs: 0, onDone: ok => { if (ok) { score++; sc.textContent = score; } else left = Math.max(1, left - 30); setTimeout(next, ok ? 350 : 900); } })); }
      function end() { if (!live) return; live = false; clearInterval(t); const nb = score > LS.get('tv-sprint-best', 0); if (nb) LS.set('tv-sprint-best', score); logEvent('trivia-sprint', { score });
        view.replaceChildren(h('div', { class: 'card center' }, icon('trophy'), h('h2', {}, `${score} right`), h('div', { class: 'muted' }, nb ? 'A new best!' : `Your best is ${LS.get('tv-sprint-best', 0)}.`),
          h('div', { class: 'row', style: 'justify-content:center;margin-top:12px' }, h('button', { class: 'btn pri', onclick: go2 }, 'Go again'), h('button', { class: 'btn', onclick: () => go('trivia') }, 'Done')))); }
      next();
    }
  }
  async function daily() {
    const tok = screen('The daily ten', false, 'trivia'); keyHandler = null; const B = await bank(); if (tok !== navTok) return;
    const d = today(), key = 'tv-daily-' + d, done = LS.get(key, null);
    // the same ten for everyone today: two Bible (one from the memory verse when there is one), then one from each other category
    const rnd = seeded('daily' + d); const vq = verseQs(); const qs = [];
    const take = c => { const pool = shuffle(B.by[c] || [], rnd); const q = pool.find(x => !qs.includes(x)); if (q) qs.push(q); };
    if (vq.length) qs.push(vq[0]); else take('bible'); take('bible'); ['history', 'science', 'geo', 'sports', 'arts', 'food', 'gen', 'history'].forEach(take);
    if (done) return result(done);
    const prog = LS.get(key + '-p', { i: 0, ok: [] });
    function step() { if (prog.i >= qs.length) { const n = prog.ok.filter(Boolean).length; const r = { n, ok: prog.ok }; LS.set(key, r); logEvent('solved', { game: 'trivia', id: 'daily', result: `${n}/10`, pts: Math.ceil(n / 2) }); return result(r); }
      const q = qs[prog.i]; view.replaceChildren(h('div', { class: 'tdots' }, qs.map((_, i) => h('i', { class: i < prog.i ? (prog.ok[i] ? 'ok' : 'no') : i === prog.i ? 'cur' : '' }))),
        question(q, { tag: h('span', { class: 'small muted' }, `${prog.i + 1} of 10`), onDone: ok => { prog.ok.push(ok); prog.i++; LS.set(key + '-p', prog); setTimeout(step, 1300); } })); }
    function result(r) { view.replaceChildren(h('div', { class: 'card center' }, icon('star'), h('h2', {}, `${r.n} of 10`), h('div', { class: 'tdots' }, r.ok.map(x => h('i', { class: x ? 'ok' : 'no' }))),
      h('div', { class: 'muted' }, r.n >= 9 ? 'Outstanding.' : r.n >= 7 ? 'Strong showing.' : r.n >= 5 ? 'Not bad at all.' : 'Tomorrow\'s a new ten.'), h('div', { class: 'small muted', style: 'margin-top:4px' }, 'New questions tomorrow. See how the family did on the home page.'),
      h('div', { class: 'row', style: 'justify-content:center;margin-top:12px' }, h('button', { class: 'btn pri', onclick: () => go('trivia') }, 'More trivia'), h('button', { class: 'btn', onclick: () => rateGame('trivia', { mode: 'daily' }) }, 'Rate it')))); }
    step();
  }

  routes.trivia = id => !id ? lobby('trivia') : id === 'solo' ? solo() : id === 'sprint' ? sprint() : id === 'daily' ? daily() : match(id);
  HOME.daily.push(() => { const d = LS.get('tv-daily-' + today(), null);
    const c = gameCard({ ic: 'star', tone: 'gold', title: 'Trivia: the daily ten', sub: d ? 'Done for today' : 'Ten questions, the same for everyone', onclick: () => go('trivia-daily'), status: d ? pillDone(d.n + '/10') : null });
    c.dataset.daily = '1'; c.dataset.done = d ? '1' : '0'; return c; });
  window.DTRIVIA = { CATS, verseQs, pickQ };
})();
