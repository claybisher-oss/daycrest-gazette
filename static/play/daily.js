/* Daycrest Play — three more daily puzzles, the same for the whole family each day:
   Groups (sort sixteen words into four groups of four), Honeycomb (make words from seven letters)
   and the chess puzzle (mate in two). */
(function () {
  const banks = {};
  async function bank(name) { if (!banks[name]) banks[name] = fetch(`banks/${name}.json`).then(r => { if (!r.ok) throw new Error('bank'); return r.json(); }).catch(e => { delete banks[name]; throw e; }); return banks[name]; }
  const day = () => (DAY && DAY.date) || today();
  const daily = (c, done) => { c.dataset.daily = '1'; c.dataset.done = done ? '1' : '0'; return c; };
  const failCard = (what) => h('div', { class: 'card center' }, icon('info'), h('h2', {}, `Couldn't load ${what}`), h('div', { class: 'muted' }, 'Check your connection and try again.'), h('button', { class: 'btn', style: 'margin-top:12px', onclick: () => go(location.hash.slice(1)) }, 'Try again'));

  /* ---------------- GROUPS ---------------- */
  const TIER = ['gold', 'green', 'blue', 'wine'], TIER_NAME = ['Easiest', 'Medium', 'Harder', 'Trickiest'];
  async function groupsFor(date) {
    if (DAY && DAY.date === date && Array.isArray(DAY.groups) && DAY.groups.length === 4) return DAY.groups.map((g, i) => ({ t: g.t || i + 1, n: g.n, w: g.w.map(x => String(x).toUpperCase()) }));
    const all = await bank('groups'); const rnd = seeded('groups' + date); const out = [], used = new Set();
    for (const t of [1, 2, 3, 4]) { const pool = shuffle(all.filter(g => g.t === t), rnd); const g = pool.find(g => g.w.every(w => !used.has(w))) || pool[0]; g.w.forEach(w => used.add(w)); out.push(g); }
    return out;
  }
  async function groups() {
    const tok = screen('Daycrest Groups'); keyHandler = null; const date = day(); let G;
    try { G = await groupsFor(date); } catch (e) { if (tok === navTok) view.append(failCard('today\'s groups')); return; } if (tok !== navTok) return;
    const key = 'gr-' + date; const st = LS.get(key, { found: [], miss: 0, tries: [], done: false });
    let order = shuffle(G.flatMap(g => g.w), seeded('order' + date)); let sel = [];
    const tierOf = w => G.findIndex(g => g.w.includes(w));
    function draw(msg) {
      const left = order.filter(w => !st.found.includes(tierOf(w)));
      const solved = st.found.map(i => h('div', { class: 'grp ' + TIER[i] }, h('b', {}, G[i].n), h('span', {}, G[i].w.join(', '))));
      const grid = h('div', { class: 'grgrid', role: 'group', 'aria-label': 'Words' }, left.map(w => h('button', { class: 'grw' + (sel.includes(w) ? ' on' : '') + (w.length > 7 ? ' long' : ''), 'aria-pressed': String(sel.includes(w)),
        disabled: st.done, onclick: () => { if (sel.includes(w)) sel = sel.filter(x => x !== w); else if (sel.length < 4) sel.push(w); draw(); } }, w)));
      const lives = h('div', { class: 'lives', 'aria-label': `${4 - st.miss} mistakes left` }, 'Mistakes left ', Array.from({ length: 4 }, (_, i) => h('i', { class: i < 4 - st.miss ? 'on' : '' })));
      const btns = st.done ? h('div', { class: 'row', style: 'justify-content:center' }, h('button', { class: 'btn', onclick: () => rateGame('Groups') }, 'Rate it'), h('button', { class: 'btn', onclick: share }, icon('share'), 'Share'))
        : h('div', { class: 'row', style: 'justify-content:center' }, h('button', { class: 'btn', onclick: () => { order = shuffle(order); draw(); } }, 'Shuffle'), h('button', { class: 'btn', disabled: !sel.length, onclick: () => { sel = []; draw(); } }, 'Clear'), h('button', { class: 'btn pri', disabled: sel.length !== 4, onclick: guess }, 'Submit'));
      const top = st.done ? h('div', { class: 'banner', role: 'status' }, icon('trophy'), h('div', {}, h('b', {}, st.won ? (st.miss ? `Solved with ${st.miss} mistake${st.miss > 1 ? 's' : ''}` : 'Perfect!') : 'Out of mistakes'), h('div', { class: 'small' }, 'New groups tomorrow.')))
        : h('div', { class: 'small muted center', style: 'margin:2px 0 10px' }, 'Find four groups of four. Tap four words, then Submit.');
      view.replaceChildren(top, ...solved, st.done ? '' : grid, msg ? h('div', { class: 'hint live center' }, msg) : '', st.done ? '' : lives, btns, h('div', { class: 'small muted center', style: 'margin-top:14px' }, 'Colours run from easiest (gold) to trickiest (wine).'));
    }
    function guess() {
      const key2 = sel.slice().sort().join(','); if (st.tries.some(t => t.slice().sort().join(',') === key2)) { draw('You already tried that one.'); return; }
      st.tries.push(sel.slice()); const tiers = sel.map(tierOf); const counts = {}; tiers.forEach(t => counts[t] = (counts[t] || 0) + 1); const most = Math.max(...Object.values(counts));
      let msg = '';
      if (most === 4) { st.found.push(tiers[0]); sel = []; if (st.found.length === 4) finish(true); }
      else { st.miss++; msg = most === 3 ? 'One away…' : 'Not a group.'; const els = [...view.querySelectorAll('.grw.on')]; els.forEach(e => { e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); });
        if (st.miss >= 4) { G.forEach((g, i) => { if (!st.found.includes(i)) st.found.push(i); }); finish(false); } }
      LS.set(key, st); setTimeout(() => draw(msg), most === 4 ? 0 : 380);
    }
    function finish(won) { st.done = true; st.won = won; sel = []; LS.set(key, st);
      logEvent('solved', { game: 'groups', id: date, result: won ? (st.miss ? `${st.miss} miss${st.miss > 1 ? 'es' : ''}` : 'perfect') : 'missed', pts: won ? 2 : 1 }); }
    function share() { const rows = st.tries.map(t => t.map(w => ['🟨', '🟩', '🟦', '🟪'][tierOf(w)]).join('')).join('\n'); const text = `Daycrest Groups ${date}\n${rows}`;
      if (navigator.share) navigator.share({ text }).catch(() => {}); else navigator.clipboard?.writeText(text).then(() => toast('Copied')); }
    draw();
  }

  /* ---------------- HONEYCOMB ---------------- */
  const RANKS = [['Getting started', 0], ['Warming up', .05], ['Good', .12], ['Solid', .2], ['Nice', .3], ['Great', .4], ['Amazing', .55], ['Hive master', .7]];
  const SOLVED_AT = .2;   // reaching "Solid" counts as today's solve
  async function hiveFor(date) {
    if (DAY && DAY.date === date && DAY.honeycomb && DAY.honeycomb.l) return { l: DAY.honeycomb.l.toUpperCase(), c: DAY.honeycomb.c.toUpperCase() };
    const all = await bank('honeycomb'); const p = all[((dayNum(date) % all.length) + all.length) % all.length]; return { l: p.l.toUpperCase(), c: p.c.toUpperCase() };
  }
  const wscore = (w, set) => (w.length === 4 ? 1 : w.length) + (set.every(ch => w.includes(ch)) ? 7 : 0);
  const NOPE = new Set(dec('eWdybyx5eGVzLGhjdG9yYyx0dW1zLHNpemFuLGl6YW4sc3BtaXAscG1pcCxyZWtvb2gsbGFuYSxzbXVjLHp6aWosc25vb2Msbm9vYyx0c2lwYXIsZGVwYXIsZXBhcix5bnJvaCxvbnJvcCxucm9wLHNvZGxpZCxvZGxpZCx5dHRpdCxzdGl0LHNib29iLGJvb2IscmVub2IscmVrbmF3LGtuYXcsc2Vsb2hzc2EsZWxvaHNzYSxlbG9oZXNyYSxlc3JhLHNkcmF0c2FiLGRyYXRzYWIsZGVzc2lwLHNzaXAseW5uYXJ0LHNkcmF0ZXIsZHJhdGVyLGtjYWJ0ZXcsc2tvb2csa29vZyxza25paGMsa25paGMsc2NpcHMsY2lwcyxzZWtpayxla2lrLHNla3lkLGVreWQsdG9nYWYsc3RvZ2dhZix0b2dnYWYsYWdnaW4sc3JlZ2dpbixyZWdnaW4sc3R1bHMsdHVscyxzZXJvaHcsZXJvaHcsc3Rhd3QsdGF3dCx5c3N1cCxza2NvYyxrY29jLHNrY2lkLGtjaWQsc3RudWMsdG51YyxzZWhjdGliLGhjdGliLHl0dGlocyxzdGlocyx0aWhzLHNrY3VmLGduaWtjdWYsZGVrY3VmLHJla2N1ZixrY3Vm').toUpperCase().split(','));   // words left out of a family word game
  async function answersFor(P) { const D = await dict(); const set = [...P.l, P.c]; const ok = new Set(set); const out = [];
    for (const w of D) if (w.length >= 4 && w.includes(P.c) && !NOPE.has(w) && [...w].every(ch => ok.has(ch))) out.push(w); return out.sort(); }
  async function honeycomb() {
    const tok = screen('Honeycomb'); const date = day(); let P, A;
    try { P = await hiveFor(date); A = await answersFor(P); } catch (e) { if (tok === navTok) view.append(failCard('today\'s honeycomb')); return; } if (tok !== navTok) return;
    const set = [...P.l, P.c]; const max = A.reduce((s, w) => s + wscore(w, set), 0) || 1; const key = 'hc-' + date;
    const st = LS.get(key, { found: [], logged: false }); let outer = P.l.split(''), word = '';
    const score = () => st.found.reduce((s, w) => s + wscore(w, set), 0);
    const rank = () => { const f = score() / max; let r = RANKS[0]; for (const x of RANKS) if (f >= x[1]) r = x; return r; };
    const wordEl = h('div', { class: 'hcword', 'aria-live': 'polite' }); const msgEl = h('div', { class: 'hint center hcmsg' });
    const rankEl = h('div', { class: 'hcrank' }); const foundEl = h('div', { class: 'hcfound' });
    const hex = (ch, mid) => h('button', { class: 'hx' + (mid ? ' mid' : ''), 'aria-label': ch, onclick: () => add(ch) }, ch);
    const comb = h('div', { class: 'hcomb' });
    function drawComb() { comb.replaceChildren(hex(P.c, true), ...outer.map(ch => hex(ch))); }
    function drawWord() { wordEl.replaceChildren(...[...word].map(ch => h('span', { class: ch === P.c ? 'mid' : set.includes(ch) ? '' : 'bad' }, ch)), h('i', { class: 'caret' })); }
    function drawInfo() { const r = rank(), s = score(); const nxt = RANKS[RANKS.indexOf(r) + 1];
      rankEl.replaceChildren(h('b', {}, r[0]), h('div', { class: 'hcbar' }, RANKS.map(x => h('i', { class: score() / max >= x[1] ? 'on' : '' }))), h('span', { class: 'small muted' }, `${s} points${nxt ? ` · ${Math.ceil(nxt[1] * max) - s} to ${nxt[0]}` : ''}`));
      foundEl.replaceChildren(h('div', { class: 'small muted' }, `You've found ${st.found.length} word${st.found.length === 1 ? '' : 's'}`), h('div', { class: 'hclist' }, st.found.slice().sort().map(w => h('span', { class: set.every(ch => w.includes(ch)) ? 'pg' : '' }, w.toLowerCase())))); }
    function add(ch) { if (word.length < 19) { word += ch; drawWord(); msgEl.textContent = ''; } }
    function say(t, good) { msgEl.textContent = t; msgEl.className = 'hint center hcmsg' + (good ? ' live' : ' err'); }
    function enter() {
      const w = word; word = ''; drawWord(); if (!w) return;
      if (w.length < 4) return say('Too short. Four letters or more.'); if (!w.includes(P.c)) return say(`Every word needs ${P.c}.`);
      if (![...w].every(ch => set.includes(ch))) return say('Only the letters in the honeycomb.'); if (st.found.includes(w)) return say('Already found.');
      if (!A.includes(w)) return say('Not in the word list.');
      st.found.push(w); const pts = wscore(w, set); const pg = set.every(ch => w.includes(ch)); say(pg ? `Pangram! +${pts}` : `+${pts}${pts >= 7 ? ' Lovely.' : pts >= 5 ? ' Nice.' : ''}`, true);
      if (!st.logged && score() / max >= SOLVED_AT) { st.logged = true; logEvent('solved', { game: 'honeycomb', id: date, result: `${rank()[0]} · ${score()}`, pts: 2 }); toast('That counts as today\'s solve. Keep going!'); }
      LS.set(key, st); drawInfo();
    }
    const kb = h('div', { class: 'row', style: 'justify-content:center;margin-top:12px' }, h('button', { class: 'btn', onclick: () => { word = word.slice(0, -1); drawWord(); } }, 'Delete'),
      h('button', { class: 'btn', 'aria-label': 'Shuffle letters', onclick: () => { outer = shuffle(outer); drawComb(); } }, 'Shuffle'), h('button', { class: 'btn pri', onclick: enter }, 'Enter'));
    const yBtn = h('button', { class: 'btn quiet block', style: 'margin-top:12px', onclick: yesterday }, 'Yesterday\'s words');
    view.append(rankEl, wordEl, msgEl, comb, kb, foundEl, yBtn);
    drawComb(); drawWord(); drawInfo();
    keyHandler = e => { if (e.key === 'Enter') { e.preventDefault(); enter(); } else if (e.key === 'Backspace') { e.preventDefault(); word = word.slice(0, -1); drawWord(); } else if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); add(e.key.toUpperCase()); } else if (e.key === ' ') { e.preventDefault(); outer = shuffle(outer); drawComb(); } };
    async function yesterday() { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() - 1); const y = d.toISOString().slice(0, 10); const Y = await hiveFor(y); const YA = await answersFor(Y); const ys = [...Y.l, Y.c];
      const mine = LS.get('hc-' + y, { found: [] }).found;
      openSheet('Yesterday\'s words', h('div', { class: 'kick' }, 'Yesterday\'s honeycomb'), h('div', { class: 'q' }, `${Y.c} with ${Y.l.split('').join(' ')}`), h('div', { class: 'small muted' }, `${YA.length} words. The ones you found are ticked.`),
        h('div', { class: 'hclist big' }, YA.map(w => h('span', { class: (ys.every(ch => w.includes(ch)) ? 'pg ' : '') + (mine.includes(w) ? 'got' : '') }, (mine.includes(w) ? '✓ ' : '') + w.toLowerCase()))),
        h('div', { class: 'acts' }, h('button', { class: 'btn block', onclick: closeSheet }, 'Close'))); }
  }

  /* ---------------- CHESS PUZZLE: mate in two ---------------- */
  async function puzzleFor(date) { if (DAY && DAY.date === date && DAY.chesspuzzle && DAY.chesspuzzle.fen) return DAY.chesspuzzle; const all = await bank('chesspuzzles'); return all[((dayNum(date) % all.length) + all.length) % all.length]; }
  const mates = (s) => DChess.legal(s).length === 0 && DChess.inCheck(s);
  function forcesMate(s) { const rep = DChess.legal(s); if (!rep.length) return DChess.inCheck(s); return rep.every(r => { const s2 = DChess.apply(s, r); return DChess.legal(s2).some(m => mates(DChess.apply(s2, m))); }); }
  async function chesspuzzle() {
    const tok = screen('Chess puzzle'); keyHandler = null; const date = day(); let P;
    try { P = await puzzleFor(date); } catch (e) { if (tok === navTok) view.append(failCard('today\'s puzzle')); return; } if (tok !== navTok) return;
    const key = 'cp-' + date; const st = LS.get(key, { tries: 0, done: false, gaveUp: false, hint: false });
    const s0 = DChess.parseFen(P.fen); const side = s0.turn; let s = s0, moves = [], sel = null, phase = st.done ? 'done' : 'first', msg = '';
    function draw() {
      const flip = side === 'b'; const legal = phase === 'first' || phase === 'second' ? DChess.legal(s) : []; const targets = sel != null ? legal.filter(m => m.from === sel) : [];
      const ksq = DChess.inCheck(s) ? s.b.indexOf(s.turn + 'K') : -1; const last = moves.length ? moves[moves.length - 1] : null;
      const hintSq = st.hint && phase === 'first' ? DChess.legal(s0).find(m => DChess.uci(m) === P.first)?.from : -1;
      const bd = h('div', { class: 'cb', role: 'grid', 'aria-label': 'Puzzle board' });
      for (let k = 0; k < 64; k++) { const i = flip ? 63 - k : k; const r = i >> 3, f = i & 7; const p = s.b[i]; const tg = targets.find(m => m.to === i);
        const cls = 'sq ' + ((r + f) % 2 ? 'dk' : 'lt') + (last && (last.from === i || last.to === i) ? ' lm' : '') + (sel === i ? ' sel' : '') + (i === ksq ? ' chk' : '') + (tg ? (p ? ' cap' : ' dot') : '') + (i === hintSq ? ' hintsq' : '');
        const sq = h('div', { class: cls, role: 'gridcell', 'aria-label': DChess.sqName(i) + (p ? `, ${p[0] === 'w' ? 'white' : 'black'} ${PNAME[p[1]]}` : ''), onclick: () => tap(i, legal, targets) }, p ? h('i', { class: 'pc ' + p }) : '');
        if (flip ? f === 7 : f === 0) sq.append(h('span', { class: 'rk' }, String(8 - r))); if (flip ? r === 0 : r === 7) sq.append(h('span', { class: 'fl' }, 'abcdefgh'[f])); bd.append(sq); }
      const head = phase === 'done' ? h('div', { class: 'banner', role: 'status' }, icon('trophy'), h('div', {}, h('b', {}, st.gaveUp ? 'Here\'s how it goes' : st.tries <= 1 ? 'Solved on the first try!' : `Solved in ${st.tries} tries`), h('div', { class: 'small' }, `Solution: ${solution()}`)))
        : h('div', { class: 'card tight' }, h('b', {}, `${side === 'w' ? 'White' : 'Black'} to play and mate in two`), h('div', { class: 'small muted' }, 'Find the first move. The computer answers, then you finish it.'));
      const btns = phase === 'done' ? h('div', { class: 'cbtns' }, h('button', { class: 'btn', onclick: () => rateGame('chess puzzle') }, 'Rate it'), h('button', { class: 'btn', onclick: () => { s = s0; moves = []; phase = 'replay'; draw(); replay(); } }, 'Watch it again'))
        : h('div', { class: 'cbtns' }, h('button', { class: 'btn', disabled: st.hint, onclick: () => { st.hint = true; LS.set(key, st); draw(); } }, 'Hint'), h('button', { class: 'btn', disabled: !moves.length || phase === 'wait', onclick: reset }, 'Start over'), h('button', { class: 'btn quiet', onclick: giveUp }, 'Show me'));
      view.replaceChildren(head, h('div', { class: 'cb-wrap' }, bd), h('div', { class: 'hint' + (msg ? ' live' : '') }, msg || (phase === 'second' ? 'Now finish it: checkmate in one.' : phase === 'first' ? 'Your move. Tap a piece.' : phase === 'wait' ? 'The computer is answering…' : ' ')), btns);
    }
    function solution() { try { return DChess.replay(P.line, P.fen).history.map((x, i) => (i === 0 ? '1. ' : i === 2 ? ' 2. ' : ' ') + x.san).join(''); } catch (e) { return P.line.join(' '); } }
    async function tap(i, legal, targets) {
      if (phase !== 'first' && phase !== 'second') return; const tg = targets.filter(m => m.to === i);
      if (tg.length) { let m = tg[0]; if (tg.length > 1) { const pr = await pickPromotion(side); if (!pr) return; m = tg.find(x => x.promo === pr); } sel = null; return play(m); }
      const p = s.b[i]; sel = p && p[0] === side && sel !== i ? i : null; msg = ''; draw();
    }
    function play(m) {
      const s1 = DChess.apply(s, m); moves.push(m); s = s1;
      if (mates(s1)) return solved();
      if (phase === 'second') { msg = 'Not quite mate. Try again from the start.'; st.tries++; LS.set(key, st); phase = 'wait'; draw(); setTimeout(reset, 1400); return; }
      if (!forcesMate(s1)) { msg = 'Close, but that lets them escape. Try again.'; st.tries++; LS.set(key, st); phase = 'wait'; draw(); setTimeout(reset, 1400); return; }
      phase = 'wait'; msg = ''; draw();
      setTimeout(() => { if (tok !== navTok) return; const rs = DChess.legal(s); const want = DChess.uci(m) === P.first ? rs.find(r => DChess.uci(r) === P.line[1]) : null;
        const r = want || rs.find(r => { const s2 = DChess.apply(s, r); return DChess.legal(s2).some(mm => mates(DChess.apply(s2, mm))); }) || rs[0];
        s = DChess.apply(s, r); moves.push(r); phase = 'second'; draw(); }, 650);
    }
    function reset() { s = s0; moves = []; sel = null; phase = 'first'; msg = ''; draw(); }
    function solved() { st.tries++; st.done = true; phase = 'done'; msg = ''; LS.set(key, st); draw();
      logEvent('solved', { game: 'chesspuzzle', id: date, result: st.tries === 1 ? (st.hint ? 'with a hint' : '1st try') : `${st.tries} tries`, pts: st.hint || st.tries > 2 ? 1 : 2 }); toast('Checkmate!'); }
    async function giveUp() { if (!(await confirmSheet('Show the answer?', 'This ends today\'s puzzle without the points.', 'Show me'))) return; st.done = true; st.gaveUp = true; LS.set(key, st); phase = 'replay'; s = s0; moves = []; draw(); replay(); }
    function replay() { const ms = P.line.slice(); let k = 0; const step = () => { if (tok !== navTok || phase !== 'replay') return; if (k >= ms.length) { phase = 'done'; draw(); return; }
      const m = DChess.legal(s).find(x => DChess.uci(x) === ms[k]); if (!m) { phase = 'done'; draw(); return; } s = DChess.apply(s, m); moves.push(m); k++; draw(); setTimeout(step, 900); }; setTimeout(step, 600); }
    draw();
  }

  /* ---------------- home cards and screens ---------------- */
  HOME.daily.push(() => { const s = LS.get('gr-' + day(), null); return daily(gameCard({ ic: 'groups', tone: 'blue', title: 'Daycrest Groups', sub: 'Sort sixteen words into four groups', onclick: () => go('groups'),
    status: s && s.done ? pillDone(s.won ? (s.miss ? `${4 - s.miss} left` : 'Perfect') : 'Missed') : null }), s && s.done); });
  HOME.daily.push(() => { const s = LS.get('hc-' + day(), null); return daily(gameCard({ ic: 'hex', tone: 'gold', title: 'Honeycomb', sub: s && s.found.length ? `${s.found.length} words so far` : 'Make words from seven letters', onclick: () => go('honeycomb'),
    status: s && s.logged ? pillDone('Solid+') : null }), s && s.logged); });
  HOME.daily.push(() => { const s = LS.get('cp-' + day(), null); return daily(gameCard({ ic: 'knight', tone: 'ink', title: 'Chess puzzle', sub: 'Mate in two', onclick: () => go('chesspuzzle'),
    status: s && s.done ? pillDone(s.gaveUp ? 'Shown' : s.tries <= 1 ? '1st try' : `${s.tries} tries`) : null }), s && s.done && !s.gaveUp); });
  Object.assign(routes, { groups, honeycomb, chesspuzzle });
  window.DDAILY = { groupsFor, hiveFor, answersFor, puzzleFor, forcesMate };
})();
