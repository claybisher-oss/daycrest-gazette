/* Daycrest Play — the family layer: reactions on moves, solving a crossword together, profiles, the leaderboard
   and streaks, the Sunday tournament, the March Madness bracket challenge, and fantasy leagues. */
(function () {
  const REACTS = ['👍', '🔥', '😮', '😂', '😬', '👏', '❤️', '🤔'];
  const who = id => id === me()?.id ? 'You' : nameOf(id);
  const needSignIn = (what) => h('div', { class: 'card center' }, icon('users'), h('h2', {}, 'Sign in to play the family'), h('div', { class: 'muted' }, `${what} needs you signed in with your email.`),
    h('button', { class: 'btn pri', style: 'margin-top:12px', onclick: () => { LS.set('me', null); go('home'); } }, 'Sign in'));
  const fail = (what, again) => h('div', { class: 'card center' }, icon('info'), h('h2', {}, `Couldn't load ${what}`), h('div', { class: 'muted' }, 'Check your connection and try again.'), h('button', { class: 'btn', style: 'margin-top:12px', onclick: again }, 'Try again'));
  const serverOld = () => h('div', { class: 'note' }, icon('info'), 'This part is waiting on the Daycrest Play server update.');

  /* ---------------- reactions on moves ---------------- */
  HOOK.reactBar = function (gid, S, moveNo) {
    if (!linked() || !S || !('reacts' in S)) return null;
    let rx = S.reacts || [], rv = S.rv || 0;
    const feed = h('div', { class: 'rxfeed', 'aria-live': 'polite' }); const el = h('div', { class: 'rxbar' }, feed,
      h('div', { class: 'rxbtns', role: 'group', 'aria-label': 'React' }, REACTS.map(e => h('button', { class: 'rx', 'aria-label': 'React ' + e, onclick: () => send(e) }, e)),
        h('button', { class: 'rx note', 'aria-label': 'Say something', onclick: say }, icon('mail'))));
    function paint() { const L = rx.slice(-3); feed.replaceChildren(...(L.length ? L.map(x => h('div', { class: 'rxi' }, avatar(x.p), h('span', {}, h('b', {}, who(x.p)), ' ', x.e || '', x.note ? ` "${x.note}"` : ''), h('span', { class: 'small muted' }, ago(x.ts))))
      : [h('div', { class: 'small muted' }, 'React to the game, or say something.')])); }
    async function send(e, note) { try { const r = await api('react', { id: gid, emoji: e || '', note: note || '', n: moveNo() }); if (r.ok) { rx = r.reacts; rv = r.rv; paint(); toast('Sent'); } else toast('Couldn\'t send that'); } catch (x) { toast('Couldn\'t send: ' + x.message); } }
    function say() { const i = h('input', { type: 'text', maxlength: 60, placeholder: 'Nice move! / Ouch / Good game', id: 'rxNote' });
      openSheet('Say something', h('div', { class: 'q' }, 'Say something'), i, h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: closeSheet }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => { const t = i.value.trim(); if (!t) return; closeSheet(); send('', t); } }, 'Send')));
      setTimeout(() => i.focus(), 50); }
    el.update = S2 => { if (S2 && 'rv' in S2 && S2.rv !== rv) { rx = S2.reacts || []; rv = S2.rv; paint(); } };
    paint(); return el;
  };

  /* ---------------- crossword together ---------------- */
  HOOK.together = async function (X, st) {
    const others = players().filter(p => p.id !== me().id); const chosen = new Set();
    if (!others.length) { toast('Add someone to the family first'); return; }
    const rows = others.map(p => h('button', { class: 'btn block pick', 'aria-pressed': 'false', onclick: e => { const on = !chosen.has(p.id); on ? chosen.add(p.id) : chosen.delete(p.id); e.currentTarget.classList.toggle('on', on); e.currentTarget.setAttribute('aria-pressed', String(on)); e.currentTarget.lastChild.textContent = on ? '✓ Joining' : 'Add'; } },
      avatar(p.id, p.name), h('span', { class: 'pn' }, p.name), h('span', { class: 'small muted' }, 'Add')));
    const startBtn = h('button', { class: 'btn pri', onclick: start }, 'Start');
    openSheet('Solve together', h('div', { class: 'kick' }, X.name || 'Crossword'), h('div', { class: 'q' }, 'Who do you want to solve with?'), h('div', { class: 'small muted' }, 'Everyone fills the same grid, and letters show up for everyone. Your letters so far come along.'),
      h('div', { class: 'picks' }, rows), h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: closeSheet }, 'Cancel'), startBtn));
    async function start() {
      if (!chosen.size) { toast('Pick at least one person'); return; } startBtn.disabled = true; startBtn.textContent = 'Starting…';
      const cells = [...dec(X.s)].filter(ch => ch !== '.').length; const fill = {}; Object.keys(st.fill || {}).forEach(k => { if (st.fill[k]) fill[k] = st.fill[k]; });
      const g = { kind: 'xword', players: [me().id, ...chosen], puzzle: X.id, name: X.name || 'Crossword', date: DAY.date, cells, fill, by: {}, turn: null, over: false, created: Date.now() };
      try { const r = await api('newgame', { game: g }); closeSheet();
        if (r.ok || (r.reason === 'active' && r.id)) { logEvent('xword-together', { n: chosen.size + 1 }); go('xroom-' + r.id); } else toast('Couldn\'t start that. Try again.'); }
      catch (e) { startBtn.disabled = false; startBtn.textContent = 'Start'; toast('Couldn\'t start: ' + e.message); }
    }
  };
  async function xroom(id) {
    const tok = screen('Crossword together'); keyHandler = null;
    if (!id || !linked()) { view.append(needSignIn('Solving together')); return; }
    view.append(h('div', { class: 'sk', style: 'height:300px' }));
    let S; try { S = await api('game', { id }); await loadDay(); } catch (e) { if (tok === navTok) view.replaceChildren(fail('that crossword', () => xroom(id))); return; }
    if (tok !== navTok) return; const g = S.game; crossword(g.puzzle, { ...g, id, version: S.version || 0 });
  }
  const roomCards = st => (st && st.games || []).filter(g => g.kind === 'xword' && !g.over && DAY && g.date === DAY.date).map(g => gameCard({ ic: 'users', tone: 'green', title: `${g.name} together`,
    sub: `With ${g.players.filter(p => p !== me().id).map(nameOf).join(', ')} · ${g.filled || 0} of ${g.cells || '?'} squares`, onclick: () => go('xroom-' + g.id) }));
  HOME.daily.push(st => roomCards(st));

  /* ---------------- leaderboard and streaks ---------------- */
  const PTS_NOTE = 'Points: crossword 3; Wordle, Groups, Honeycomb, chess puzzle and the daily trivia 2 each; kids\' games 1; a family game win 3, a draw 1; a crossword solved together 2 each; a tournament win 5; a weekly family challenge 2; a game night win 2. Streaks count days with at least one daily puzzle.';
  async function getBoard() { const b = await api('board'); if (b && b.rows) LS.set('board', b); return b; }
  const GAMES = { words: 'Words', chess: 'Chess', checkers: 'Checkers', connect4: 'Connect Four', dots: 'Dots', trivia: 'Trivia', gamenight: 'Game night' };
  async function board() {
    const tok = screen('Leaderboard'); keyHandler = null; if (!linked()) { view.append(needSignIn('The leaderboard')); return; }
    const box = h('div', {}, h('div', { class: 'sk', style: 'height:220px' })); view.append(box); let B, tab = 'week';
    try { B = await getBoard(); } catch (e) { const c = LS.get('board', null); if (!c) { if (tok === navTok) box.replaceChildren(fail('the leaderboard', board)); return; } B = { ...c, stale: true }; }
    if (tok !== navTok) return; if (!B.rows) { box.replaceChildren(serverOld()); return; }
    function draw() {
      const rows = B.rows.slice().sort((a, b) => (b[tab] - a[tab]) || (b.streak - a.streak)); const prof = id => profOf(id) || {};
      box.replaceChildren(h('div', { class: 'chips', role: 'tablist' }, [['week', 'This week'], ['all', 'All time']].map(([v, l]) => h('button', { class: 'chip' + (tab === v ? ' on' : ''), role: 'tab', 'aria-selected': String(tab === v), onclick: () => { tab = v; draw(); } }, l))),
        h('div', { class: 'list lb' }, rows.map((r, i) => h('div', { class: 'li' + (r.id === me().id ? ' me' : '') }, h('span', { class: 'rank' }, i === 0 && r[tab] ? '🏆' : String(i + 1)), avatar(r.id),
          h('div', { class: 'lt' }, h('b', {}, who(r.id)), h('span', { class: 'small muted' }, prof(r.id).t || (r.today ? 'Played today' : 'Not yet today'))),
          h('div', { class: 'lbr' }, h('b', {}, String(r[tab])), h('span', { class: 'small muted' }, 'pts')), h('div', { class: 'streak' + (r.streak ? ' on' : ''), 'aria-label': `${r.streak} day streak` }, icon('fire'), String(r.streak))))),
        h('div', { class: 'sect' }, 'Records'), h('div', { class: 'list' }, rows.map(r => { const w = Object.keys(GAMES).filter(k => r.wins[k]).map(k => `${GAMES[k]} ${r.wins[k]}`).join(' · ');
          return h('div', { class: 'li' }, avatar(r.id), h('div', { class: 'lt' }, h('b', {}, who(r.id)), h('span', { class: 'small muted' }, `${r.played} games · ${r.played - r.losses - r.draws} won${r.draws ? ` · ${r.draws} drawn` : ''}${w ? ' · ' + w : ''}`),
            h('span', { class: 'small muted' }, `${r.solved} puzzles · best streak ${r.best} day${r.best === 1 ? '' : 's'}${r.champs ? ` · 🏆 ${r.champs} tournament${r.champs > 1 ? 's' : ''}` : ''}${r.chal ? ` · ${r.chal} challenge${r.chal > 1 ? 's' : ''}` : ''}`))); })),
        h('div', { class: 'small muted', style: 'margin-top:12px' }, PTS_NOTE), B.stale ? h('div', { class: 'note' }, icon('info'), 'Offline. Showing the last leaderboard.') : '');
    }
    draw();
  }
  HOME.fam.push(st => { if (!linked() || !st || !st.v21) return null; const c = LS.get('board', null);
    const sub = r => { if (!r) return 'Points and streaks for the whole family'; const rows = c.rows.slice().sort((a, b) => b.week - a.week); const i = rows.findIndex(x => x.id === me().id);
      return (r.week ? `You're ${['first', 'second', 'third'][i] || '#' + (i + 1)} this week with ${r.week} points` : 'No points yet this week. Solve a puzzle to start') + (r.streak ? ` · ${r.streak}-day streak` : ''); };
    const r0 = c && c.rows.find(x => x.id === me().id);
    const card = gameCard({ ic: 'trophy', tone: 'gold', title: 'Leaderboard', sub: sub(r0), onclick: () => go('board'), status: r0 && r0.streak ? h('span', { class: 'pill streakpill' }, icon('fire'), String(r0.streak)) : null });
    getBoard().then(b => { if (!b || !b.rows || !document.body.contains(card)) return; const r = b.rows.find(x => x.id === me().id); const fresh = gameCard({ ic: 'trophy', tone: 'gold', title: 'Leaderboard', sub: (() => { const rows = b.rows.slice().sort((a, b2) => b2.week - a.week); const i = rows.findIndex(x => x.id === me().id);
      return (r.week ? `You're ${['first', 'second', 'third'][i] || '#' + (i + 1)} this week with ${r.week} points` : 'No points yet this week. Solve a puzzle to start') + (r.streak ? ` · ${r.streak}-day streak` : ''); })(), onclick: () => go('board'), status: r && r.streak ? h('span', { class: 'pill streakpill' }, icon('fire'), String(r.streak)) : null }); card.replaceWith(fresh); }).catch(() => {});
    return card; });

  /* ---------------- profile ---------------- */
  const EMOJI = ['🦊', '🐻', '🐼', '🦁', '🐯', '🐸', '🐙', '🦉', '🐝', '🐢', '🐳', '🦄', '🐶', '🐱', '🐰', '🐨', '🌻', '🌵', '🍀', '🌙', '⭐', '🔥', '🌊', '⚡', '🍕', '🍩', '🍓', '☕', '🎸', '🎨', '📚', '⚽', '🏀', '🏈', '⚾', '🎣', '🚀', '🧩', '♟️', '🎲', '👑', '😎'];
  const FAVS = [['', 'None'], ['crossword', 'Crossword'], ['wordle', 'Wordle'], ['groups', 'Groups'], ['honeycomb', 'Honeycomb'], ['chesspuzzle', 'Chess puzzle'], ['trivia', 'Trivia'], ['words', 'Words'], ['chess', 'Chess'], ['checkers', 'Checkers'], ['connect4', 'Connect Four'], ['dots', 'Dots and Boxes']];
  async function profile() {
    const tok = screen('Your profile'); keyHandler = null; if (!linked()) { view.append(needSignIn('Your profile')); return; }
    const p = { ...profOf(me().id) }; const prev = h('div', { class: 'profprev' });
    const paint = () => { const fake = h('div', { class: 'av c' + (p.c >= 0 ? p.c : 0) + (p.e ? ' emo' : ''), 'aria-hidden': 'true' }, p.e || initials(me().name)); prev.replaceChildren(fake, h('div', {}, h('b', {}, me().name), h('div', { class: 'small muted' }, p.t || 'No tagline yet'))); };
    const emo = h('div', { class: 'emogrid', role: 'group', 'aria-label': 'Picture' }, h('button', { class: 'em' + (!p.e ? ' on' : ''), onclick: e => pickE('', e) }, initials(me().name)), EMOJI.map(e => h('button', { class: 'em' + (p.e === e ? ' on' : ''), 'aria-label': e, onclick: ev => pickE(e, ev) }, e)));
    function pickE(e, ev) { p.e = e; emo.querySelectorAll('.em').forEach(b => b.classList.toggle('on', b === ev.currentTarget)); paint(); }
    const cols = h('div', { class: 'colgrid', role: 'group', 'aria-label': 'Colour' }, Array.from({ length: 8 }, (_, i) => h('button', { class: 'av c' + i + (p.c === i ? ' on' : ''), 'aria-label': 'Colour ' + (i + 1), onclick: ev => { p.c = i; cols.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === ev.currentTarget)); paint(); } })));
    const tag = h('input', { type: 'text', maxlength: 40, value: p.t || '', placeholder: 'Crossword before coffee', id: 'pTag', oninput: () => { p.t = tag.value; paint(); } });
    const fav = h('select', { id: 'pFav' }, FAVS.map(([v, l]) => h('option', { value: v, selected: (p.f || '') === v }, l)));
    const kidsIn = h('input', { type: 'checkbox', role: 'switch', 'aria-label': 'Show the kids\' corner' }); kidsIn.checked = !!p.k;
    const kidsRow = h('div', { class: 'li', style: 'padding:12px 0 0;border:0' }, h('div', { class: 'lt' }, h('b', {}, 'Kids\' corner'), h('span', { class: 'small muted' }, 'Show tic-tac-toe and the other kids\' games on your Play tab')), h('label', { class: 'sw', style: 'margin:0' }, kidsIn, h('i', {})));
    const saveBtn = h('button', { class: 'btn pri block', style: 'margin-top:14px', onclick: save }, 'Save');
    const stats = h('div', {});
    view.append(h('div', { class: 'card' }, prev), h('div', { class: 'sect' }, 'Picture'), h('div', { class: 'card' }, emo), h('div', { class: 'sect' }, 'Colour'), h('div', { class: 'card' }, cols),
      h('div', { class: 'card' }, h('label', { for: 'pTag', style: 'margin-top:0' }, 'Tagline'), tag, h('label', { for: 'pFav' }, 'Favourite game'), fav, kidsRow, saveBtn), stats);
    paint();
    async function save() { p.f = fav.value || undefined; p.t = tag.value.trim(); p.k = kidsIn.checked ? 1 : undefined; saveBtn.disabled = true;
      try { const r = await api('profile', { profile: p }); if (!r.ok) throw new Error('not saved'); LS.set('myprof', r.profile); rememberPlayers(players().map(x => x.id === me().id ? { ...x, p: r.profile } : x)); toast('Saved'); go(LS.get('tab', 'home')); }
      catch (e) { saveBtn.disabled = false; toast('Couldn\'t save: ' + e.message); } }
    try { const b = await getBoard(); if (tok !== navTok || !b.rows) return; const r = b.rows.find(x => x.id === me().id); if (!r) return;
      stats.append(h('div', { class: 'sect' }, 'Your record'), h('div', { class: 'list' }, h('div', { class: 'stats' }, h('div', {}, h('b', {}, r.streak), h('span', {}, 'Streak')), h('div', {}, h('b', {}, r.best), h('span', {}, 'Best streak')),
        h('div', {}, h('b', {}, r.all), h('span', {}, 'Points')), h('div', {}, h('b', {}, r.played - r.losses - r.draws), h('span', {}, 'Games won'))))); } catch (e) {}
  }

  /* ---------------- the Sunday family tournament ---------------- */
  const TK = [['chess', 'Chess'], ['checkers', 'Checkers'], ['connect4', 'Connect Four'], ['dots', 'Dots and Boxes'], ['words', 'Words']];
  const roundName = (r, n) => n - r === 1 ? 'Final' : n - r === 2 ? 'Semifinals' : n - r === 3 ? 'Quarterfinals' : `Round ${r + 1}`;
  function myMatch(t, pid) { for (let r = 0; r < t.rounds.length; r++) for (let m = 0; m < t.rounds[r].length; m++) { const M = t.rounds[r][m]; if (!M.w && M.a && M.b && (M.a === pid || M.b === pid)) return { r, m, M }; } return null; }
  async function tourney(id) {
    const tok = screen('Family tournament'); keyHandler = null; if (!linked()) { view.append(needSignIn('The tournament')); return; }
    const box = h('div', {}, h('div', { class: 'sk', style: 'height:260px' })); view.append(box); let t, list;
    try { if (id) { const r = await api('tourney', { id }); if (r.error) throw new Error(r.error); t = r.t; } else { const r = await api('tourneys'); if (!r.list) { box.replaceChildren(serverOld()); return; } list = r.list; t = list.find(x => x.week === r.week) || null; } }
    catch (e) { if (tok === navTok) box.replaceChildren(fail('the tournament', () => tourney(id))); return; }
    if (tok !== navTok) return;
    if (!t) return startForm(list || []);
    const pid = me().id, n = t.rounds.length, mine = myMatch(t, pid);
    const pl = (x, M) => h('div', { class: 'tpl2' + (M.w && M.w === x ? ' w' : M.w && x ? ' l' : '') }, x ? avatar(x) : h('div', { class: 'av c7 ghost', 'aria-hidden': 'true' }, '?'), h('span', {}, x ? who(x) : M.bye ? 'Bye' : 'To be decided'), M.w === x && x ? icon('check') : '');
    const cols = t.rounds.map((R, r) => h('div', { class: 'tcol' }, h('div', { class: 'small muted tcolh' }, roundName(r, n)), R.map((M, m) => h('div', { class: 'tmc' + (mine && mine.r === r && mine.m === m ? ' mine' : '') }, pl(M.a, M), M.bye ? '' : pl(M.b, M),
      M.draws ? h('div', { class: 'small muted' }, `${M.draws} draw${M.draws > 1 ? 's' : ''}, replaying`) : '', M.g && !M.w ? h('button', { class: 'btn quiet sm', onclick: () => go(t.kind + '-' + M.g) }, 'Watch') : ''))));
    const head = h('div', { class: 'card center' }, icon(t.over ? 'trophy' : 'crown'), h('h2', {}, t.over ? `${who(t.champ)} ${t.champ === pid ? 'win' : 'wins'} the ${KINDS[t.kind].title} tournament!` : `This week: ${KINDS[t.kind].title}`),
      h('div', { class: 'muted' }, t.over ? 'A new tournament starts Sunday.' : `${t.players.length} players. Win your match to move on. A drawn match gets a replay.`),
      mine ? h('button', { class: 'btn pri', style: 'margin-top:12px', onclick: () => mine.M.g ? go(t.kind + '-' + mine.M.g) : startGame(t.kind, mine.M.a === pid ? mine.M.b : mine.M.a, { tourney: { id: t.id, r: mine.r, m: mine.m } }) },
        mine.M.g ? `Open your match with ${nameOf(mine.M.a === pid ? mine.M.b : mine.M.a)}` : `Start your match with ${nameOf(mine.M.a === pid ? mine.M.b : mine.M.a)}`) : '');
    box.replaceChildren(head, h('div', { class: 'tbracket' }, cols), h('div', { class: 'small muted', style: 'margin-top:10px' }, 'The tournament champion gets 5 leaderboard points.'));
  }
  function startForm(list) {
    let kind = TK[(Math.floor(dayNum() / 7)) % TK.length][0]; const ps = new Set(players().map(p => p.id));
    const champs = list.filter(x => x.champ).slice(0, 6);
    view.replaceChildren(h('div', { class: 'card center' }, icon('crown'), h('h2', {}, 'The Sunday family tournament'), h('div', { class: 'muted' }, 'Each Sunday morning a bracket starts on its own, in a different game each week. You can also start this week\'s now.')),
      h('div', { class: 'card' }, ...chipRow('Game', TK, () => kind, v => kind = v), h('div', { class: 'q sm' }, 'Players'),
        h('div', { class: 'chips' }, players().map(p => h('button', { class: 'chip on', 'aria-pressed': 'true', onclick: e => { const on = !ps.has(p.id); on ? ps.add(p.id) : ps.delete(p.id); e.currentTarget.classList.toggle('on', on); e.currentTarget.setAttribute('aria-pressed', String(on)); } }, p.name))),
        h('button', { class: 'btn pri block', style: 'margin-top:14px', onclick: async e => { if (ps.size < 2) { toast('Pick at least two players'); return; } e.currentTarget.disabled = true;
          try { const r = await api('newtourney', { kind, players: [...ps] }); if (r.ok || r.reason === 'exists') { toast(r.ok ? 'Tournament started. Everyone gets a ping.' : 'This week\'s already started'); go('tourney-' + r.t.id); } else { e.currentTarget.disabled = false; toast('Couldn\'t start it'); } }
          catch (x) { e.currentTarget.disabled = false; toast('Couldn\'t start: ' + x.message); } } }, 'Start this week\'s tournament')),
      champs.length ? h('div', { class: 'sect' }, 'Past champions') : '', champs.length ? h('div', { class: 'list' }, champs.map(x => h('div', { class: 'li' }, avatar(x.champ), h('div', { class: 'lt' }, h('b', {}, who(x.champ)), h('span', { class: 'small muted' }, `${KINDS[x.kind]?.title || x.kind} · week of ${longDate(x.week)}`)), icon('trophy')))) : '');
  }
  HOME.yours.push(st => { if (!linked() || !st || !st.tourney || st.tourney.over) return null; const t = st.tourney; const mine = myMatch(t, me().id); if (!mine) return null;
    return gameCard({ ic: 'crown', tone: 'wine', title: 'Tournament match', sub: `${KINDS[t.kind].short || KINDS[t.kind].title} against ${nameOf(mine.M.a === me().id ? mine.M.b : mine.M.a)}`, onclick: () => go('tourney-' + t.id), status: h('span', { class: 'pill turn' }, 'Your match') }); });
  HOME.week.push(st => { if (!linked() || !st || !st.v21) return null; const t = st.tourney; const pid = me().id;
    if (!t) return gameCard({ ic: 'crown', tone: 'wine', title: 'Sunday tournament', sub: new Date().getDay() === 0 ? 'Starting soon, or start it yourself' : 'A family bracket starts each Sunday', onclick: () => go('tourney') });
    const mine = myMatch(t, pid);
    return gameCard({ ic: 'crown', tone: 'wine', title: `${KINDS[t.kind].title} tournament`, sub: t.over ? `${who(t.champ)} won this week` : mine ? `Your match: vs ${nameOf(mine.M.a === pid ? mine.M.b : mine.M.a)}` : 'You\'re through or waiting for the next round',
      onclick: () => go('tourney-' + t.id), status: mine && !t.over ? h('span', { class: 'pill turn' }, 'Your match') : null }); });

  /* ---------------- March Madness bracket challenge ---------------- */
  const OFF = [0, 32, 48, 56, 60, 62], PTS = [1, 2, 4, 8, 16, 32], RN = ['First round', 'Second round', 'Sweet 16', 'Elite 8', 'Final Four', 'Championship'];
  const rOf = gi => { for (let r = 5; r >= 0; r--) if (gi >= OFF[r]) return r; return 0; };
  const feeds = gi => { const r = rOf(gi); if (!r) return null; const j = gi - OFF[r]; return [OFF[r - 1] + 2 * j, OFF[r - 1] + 2 * j + 1]; };
  const SEED_ORDER = [1, 16, 8, 9, 5, 12, 4, 13, 6, 11, 3, 14, 7, 10, 2, 15];
  function sidesOf(gi, picks) { const f = feeds(gi); return f ? [picks[f[0]], picks[f[1]]] : [2 * gi, 2 * gi + 1]; }
  function clearDown(gi, picks) { let g = gi; while (g < 62) { const r = rOf(g), j = g - OFF[r]; const next = OFF[r + 1] + (j >> 1); const [a, b] = sidesOf(next, picks); if (picks[next] != null && picks[next] !== a && picks[next] !== b) { picks[next] = null; } g = next; } }
  async function brackets(arg) {
    const tok = screen('Bracket challenge'); keyHandler = null; if (!linked()) { view.append(needSignIn('The bracket challenge')); return; }
    const box = h('div', {}, h('div', { class: 'sk', style: 'height:240px' })); view.append(box); let D, admin = false;
    try { [D] = await Promise.all([api('brackets')]); try { admin = (await api('members')).admin; } catch (e) {} } catch (e) { if (tok === navTok) box.replaceChildren(fail('the brackets', () => brackets(arg))); return; }
    if (tok !== navTok) return; if (!D.list) { box.replaceChildren(serverOld()); return; }
    const women = /women/.test(arg || ''); const B = D.list.find(x => !!x.women === women);   // the men's and the women's tournaments
    const tourChips = h('div', { class: 'chips' }, h('button', { class: 'chip' + (women ? '' : ' on'), onclick: () => go('brackets') }, 'Men\'s'), h('button', { class: 'chip' + (women ? ' on' : ''), onclick: () => go('brackets-women') }, 'Women\'s'));
    if (!B || /setup/.test(arg || '')) return setup(B, admin);
    const pid = me().id; const mineE = B.entries.find(e => e.id === pid); let picks = (mineE && mineE.picks ? mineE.picks.slice() : Array(63).fill(null)), tb = mineE ? mineE.tb : '', region = 0;
    const team = i => i == null ? null : B.teams[i]; const tName = i => { const t = team(i); return t ? `${t.s} ${t.n}` : 'TBD'; };
    function drawPick() {
      const regionGames = r => { const out = []; for (let rd = 0; rd < 4; rd++) { const per = 8 >> rd; for (let j = 0; j < per; j++) out.push(OFF[rd] + r * per + j); } return out; };
      const games = region < 4 ? regionGames(region) : [60, 61, 62];
      const made = picks.filter(x => x != null).length;
      const byRound = {}; games.forEach(gi => (byRound[rOf(gi)] = byRound[rOf(gi)] || []).push(gi));
      const lockTxt = B.locked ? 'Picks are locked.' : `Picks lock ${new Date(B.lock).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.`;
      box.replaceChildren(tourChips, h('div', { class: 'card' }, h('b', {}, B.name), h('div', { class: 'small muted' }, `${made} of 63 picks · ${lockTxt} Points double each round: 1, 2, 4, 8, 16, 32.`)),
        h('div', { class: 'chips' }, [...B.regions, 'Final Four'].map((nm, i) => h('button', { class: 'chip' + (region === i ? ' on' : ''), onclick: () => { region = i; drawPick(); } }, nm))),
        ...Object.keys(byRound).map(rd => h('div', {}, h('div', { class: 'sect' }, RN[rd]), h('div', { class: 'brgames' }, byRound[rd].map(gi => { const [a, b] = sidesOf(gi, picks); const res = B.results[gi];
          const btn = x => h('button', { class: 'brt' + (picks[gi] != null && picks[gi] === x ? ' on' : '') + (res != null && x === res ? ' won' : '') + (res != null && picks[gi] === x && x !== res ? ' bust' : ''), disabled: B.locked || x == null,
            onclick: () => { picks[gi] = x; clearDown(gi, picks); drawPick(); } }, tName(x));
          return h('div', { class: 'brg' }, btn(a), btn(b)); })))),
        region === 4 ? h('div', { class: 'card' }, h('label', { for: 'brTb', style: 'margin-top:0' }, 'Tiebreaker: total points in the championship game'), h('input', { type: 'number', id: 'brTb', min: 0, max: 400, value: tb, disabled: B.locked, oninput: e => tb = e.target.value })) : '',
        B.locked ? '' : h('button', { class: 'btn pri block', style: 'margin-top:12px', onclick: save }, made === 63 ? 'Save my bracket' : `Save (${63 - made} left)`),
        standings(), admin ? h('button', { class: 'btn quiet block', style: 'margin-top:12px', onclick: () => go(women ? 'brackets-setupwomen' : 'brackets-setup') }, 'Organizer: edit the field or enter results') : '');
    }
    function standings() { if (!B.entries.length) return h('div', { class: 'small muted', style: 'margin-top:12px' }, 'No brackets saved yet.');
      return h('div', {}, h('div', { class: 'sect' }, 'Standings'), h('div', { class: 'list' }, B.entries.map((e, i) => h('div', { class: 'li' }, h('span', { class: 'rank' }, String(i + 1)), avatar(e.id), h('div', { class: 'lt' }, h('b', {}, who(e.id)), h('span', { class: 'small muted' }, `${e.n}/63 picks${e.champ != null ? ' · champion: ' + (team(e.champ)?.n || '?') : ''}`)), h('b', {}, String(e.score)))))); }
    async function save() { try { const r = await api('bpick', { id: B.id, picks, tb: Number(tb) || 0 }); if (r.ok) { toast('Bracket saved'); logEvent('bracket-save', { n: picks.filter(x => x != null).length }); } else toast(r.reason === 'locked' ? 'Picks are locked' : 'Couldn\'t save that bracket'); } catch (e) { toast('Couldn\'t save: ' + e.message); } }
    drawPick();
    function setup(B0, isAdmin) {
      const tName2 = women ? 'women\'s' : 'men\'s';
      if (!isAdmin) { box.replaceChildren(tourChips, h('div', { class: 'card center' }, icon('bracket'), h('h2', {}, `The ${tName2} March Madness bracket challenge`), h('div', { class: 'muted' }, 'Once the field is set on Selection Sunday, the family organizer adds the 64 teams here. Then everyone fills out a bracket before the first tip-off.'))); return; }
      const ta = h('textarea', { rows: 12, id: 'brTeams', placeholder: 'East, 1, Team name\nEast, 16, Team name\n… 16 teams in each of the four regions' });
      if (B0) { const byR = B0.regions.map(() => []); B0.teams.forEach((t, i) => byR[Math.floor(i / 16)].push(t)); ta.value = byR.flatMap((ts, r) => ts.slice().sort((a, b) => a.s - b.s).map(t => `${B0.regions[r]}, ${t.s}, ${t.n}`)).join('\n'); }
      const lock = h('input', { type: 'datetime-local', id: 'brLock', value: B0 ? new Date(new Date(B0.lock).getTime() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '' });
      const res = B0 ? h('textarea', { rows: 4, id: 'brRes', placeholder: 'Winners so far, one team name per line, in any order' }) : '';
      box.replaceChildren(tourChips, h('div', { class: 'card' }, h('b', {}, B0 ? `Edit the ${tName2} field` : `Set up this year's ${tName2} bracket`), h('div', { class: 'small muted' }, 'One line per team: region, seed, name. Four regions of 16 teams (seeds 1 to 16). Paste them from the official bracket on Selection Sunday.'),
          h('label', { for: 'brTeams' }, 'Teams'), ta, h('label', { for: 'brLock' }, 'Picks lock at (first tip-off)'), lock,
          h('button', { class: 'btn pri block', style: 'margin-top:12px', disabled: B0 && B0.locked, onclick: saveField }, B0 ? 'Save the field' : 'Open the bracket challenge')),
        B0 ? h('div', { class: 'card' }, h('b', {}, 'Enter results'), h('div', { class: 'small muted' }, 'Type the winners of finished games, one team name per line. Each name moves that team one round further; type a team once for each game it has won.'), res,
          h('button', { class: 'btn block', style: 'margin-top:10px', onclick: () => saveResults(B0, res.value) }, 'Save results')) : '',
        h('button', { class: 'btn quiet block', style: 'margin-top:12px', onclick: () => go(women ? 'brackets-women' : 'brackets') }, 'Back'));
      async function saveField() {
        const lines = ta.value.split('\n').map(l => l.split(',').map(x => x.trim())).filter(x => x.length >= 3 && x[2]);
        const regions = [...new Set(lines.map(x => x[0]))]; if (regions.length !== 4) { toast(`Need exactly 4 regions (found ${regions.length})`); return; }
        const teams = []; for (const r of regions) { const ts = lines.filter(x => x[0] === r); if (ts.length !== 16) { toast(`${r} has ${ts.length} teams, not 16`); return; }
          for (const s of SEED_ORDER) { const t = ts.find(x => Number(x[1]) === s); if (!t) { toast(`${r} is missing seed ${s}`); return; } teams.push({ s, n: t.slice(2).join(', '), r: regions.indexOf(r) }); } }
        if (!lock.value) { toast('Set when picks lock'); return; }
        try { const r = await api('bset', { teams, regions, women, lock: new Date(lock.value).toISOString(), year: new Date(lock.value).getFullYear() }); if (r.ok) { toast('Bracket is open. Tell the family!'); go(women ? 'brackets-women' : 'brackets'); } else toast('Couldn\'t save: ' + r.reason); } catch (e) { toast('Couldn\'t save: ' + e.message); }
      }
      async function saveResults(B1, text) {
        const results = (B1.results || Array(63).fill(null)).slice(); const names = text.split('\n').map(x => x.trim().toLowerCase()).filter(Boolean);
        for (const nm of names) { const ti = B1.teams.findIndex(t => t.n.toLowerCase() === nm); if (ti < 0) { toast(`No team called "${nm}"`); return; }
          let placed = false; for (let gi = 0; gi < 63 && !placed; gi++) { if (results[gi] != null) continue; const [a, b] = sidesOf(gi, results); if (a === ti || b === ti) { results[gi] = ti; placed = true; } }
          if (!placed) { toast(`${B1.teams[ti].n} has no open game`); return; } }
        try { const r = await api('bresult', { id: B1.id, results }); if (r.ok) { toast('Results saved'); go(women ? 'brackets-women' : 'brackets'); } else toast('Couldn\'t save: ' + r.reason); } catch (e) { toast('Couldn\'t save: ' + e.message); }
      }
    }
  }

  /* ---------------- fantasy leagues ---------------- */
  // Pro and college football, baseball and men's college basketball draft real players and score each morning from free stats feeds.
  // Pro basketball drafts NBA teams and counts their wins. Women's college basketball is the women's March Madness bracket.
  const STAT = { forming: 'Sign-ups', drafting: 'Drafting', active: 'In season', done: 'Season over' };
  const pts = x => (Math.round((x || 0) * 10) / 10).toLocaleString();
  const upOf = L => { const n = L.order.length, k = L.pick, rd = Math.floor(k / n), i = k % n; return L.order[rd % 2 === 0 ? i : n - 1 - i]; };
  const pickTxt = L => L.status === 'drafting' ? `Pick ${L.pick + 1} of ${L.total}` : '';
  const keyNote = L => L.needsKey ? h('div', { class: 'note' }, icon('info'), L.canRun ? 'College stats need a free key from CollegeFootballData.com (one key covers football and men\'s basketball). Sign up there, then paste the key into the Daycrest Play Sheet\'s config tab as cfbd_key.' : 'Waiting on the organizer to connect college stats.') : '';
  const isTeams = L => L.sport === 'nba', weekly = L => L.sport === 'cfb' || L.sport === 'nfl', needsKeySport = L => L.sport === 'cfb' || L.sport === 'mcbb';
  HOME.yours.push(st => (st && st.ups || []).map(u => gameCard({ ic: 'ball', tone: 'green', title: 'Draft pick', sub: `You're up in the ${(u.name || 'fantasy league').replace(/^Family /, '')}`, onclick: () => go('league-' + u.id), status: h('span', { class: 'pill turn' }, 'Your pick') })));

  /* ---------------- seasons: each sport shows from about a month before its season until it ends ---------------- */
  const SEASONS = { nfl: ['08-01', '02-15'], cfb: ['07-25', '01-25'], mlb: ['02-20', '11-05'], nba: ['09-20', '06-25'], mcbb: ['10-05', '04-10'] };
  const md = d => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const inWin = (from, to, d = new Date()) => { const x = md(d); return from <= to ? x >= from && x <= to : x >= from || x <= to; };
  const nextFrom = (from, d = new Date()) => { const [m, dd] = from.split('-').map(Number); let n = new Date(d.getFullYear(), m - 1, dd); if (n < d) n = new Date(d.getFullYear() + 1, m - 1, dd); return n; };
  function madness(y) {   // Selection Sunday to the final: the final is the first Monday on or after April 5; Selection Sunday is 22 days before
    const f = new Date(y, 3, 5); while (f.getDay() !== 1) f.setDate(f.getDate() + 1); const sel = new Date(f); sel.setDate(f.getDate() - 22); const end = new Date(f); end.setDate(f.getDate() + 1); return { sel, end };
  }
  const shortDate = d => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  function bracketSeason(BL) {   // on while the tournament runs, or while this year's bracket is set up and not finished
    const n = new Date(); const t0 = new Date(n.getFullYear(), n.getMonth(), n.getDate()); const M = madness(n.getFullYear());
    const live = (BL || []).some(B => B.year === n.getFullYear() && B.results[62] == null);
    const on = live || (t0 >= M.sel && t0 <= M.end); const next = t0 > M.end ? madness(n.getFullYear() + 1).sel : M.sel; return { on, next };
  }

  async function sports() {   // the Sports tab
    const tok = screen('Sports', true); keyHandler = null; if (!me()) return; if (!linked()) { view.append(needSignIn('Brackets and fantasy leagues')); return; }
    const box = h('div', {}, h('div', { class: 'sk', style: 'height:240px' })); view.append(box); let D, BR = null;
    try { [D, BR] = await Promise.all([api('leagues'), api('brackets').catch(() => null)]); } catch (e) { if (tok === navTok) box.replaceChildren(fail('the leagues', sports)); return; } if (tok !== navTok) return; if (!D.sports) { box.replaceChildren(serverOld()); return; }
    const pid = me().id; const leagueOf = sp => D.leagues.find(l => l.sport === sp.id && l.status !== 'done');
    const isOn = sp => { const L = leagueOf(sp); return (SEASONS[sp.id] && inWin(...SEASONS[sp.id])) || (L && (L.status !== 'forming' || L.members.length)); };
    const live = D.sports.filter(s => s.live && isOn(s)), later = D.sports.filter(s => s.live && !isOn(s));
    const BS = bracketSeason(BR && BR.list);
    const join = (sp, inIt) => async e => { e.currentTarget.disabled = true; try { const r = await api('leaguejoin', { sport: sp.id, join: !inIt }); if (r.ok) { toast(inIt ? 'Taken off the list' : (sp.live ? 'You\'re in the league' : 'You\'re in. We\'ll ping you when it starts.')); sports(); } else { toast(r.reason === 'started' ? 'That draft has already started' : 'Couldn\'t save that'); sports(); } } catch (x) { toast('Couldn\'t save: ' + x.message); sports(); } };
    const start = L => async e => { if (!await confirmSheet('Start the draft?', `${L.members.length} people are in. Nobody else can join once it starts, and the draft order is drawn at random.`, 'Start the draft')) return;
      const b = e.target; b.disabled = true; b.textContent = 'Loading players…';
      try { const r = await api('leaguestart', { id: L.id }); if (r.ok) { toast('The draft is on'); go('league-' + L.id); }
        else { toast({ two: 'A draft needs at least two people', nokey: 'This league needs its stats key first', toomany: 'Too many people for one team each', feed: 'Couldn\'t load players from the stats feed. Try again later.', organizer: 'Only the organizer can start the draft' }[r.reason] || 'Couldn\'t start the draft', 4000); sports(); } } catch (x) { toast('Couldn\'t start: ' + x.message); sports(); } };
    const row = sp => {
      const L = D.leagues.find(l => l.sport === sp.id && l.status !== 'done'); const ms = L ? L.members : []; const inIt = ms.includes(pid);
      const sub = !L || L.status === 'forming' ? `${!sp.live ? 'Coming later' : sp.teams ? 'Draft NBA teams, a point per win' : 'Real players, points each morning'} · ${sp.season}${ms.length ? ` · ${ms.length} in` : ''}` : `${STAT[L.status]}${L.status === 'drafting' ? ' · ' + pickTxt(L) + ' · ' + who(L.up) + (L.up === pid ? ' are up' : ' is up') : ''}`;
      const btns = [];
      if (!L || L.status === 'forming') { btns.push(h('button', { class: 'btn' + (inIt ? ' quiet' : ' pri'), onclick: join(sp, inIt) }, inIt ? 'Leave' : 'I\'m in')); }
      else btns.push(h('button', { class: 'btn' + (L.status === 'drafting' && L.up === pid ? ' pri' : ''), onclick: () => go('league-' + L.id) }, L.status === 'drafting' && L.up === pid ? 'Pick' : 'Open'));
      return h('div', {}, h('div', { class: 'li' }, h('div', { class: 'gi ' + (inIt ? 'green' : 'ink'), style: 'width:40px;height:40px;border-radius:12px' }, icon('ball')), h('div', { class: 'lt' }, h('b', {}, sp.name), h('span', { class: 'small muted' }, sub),
          ms.length ? h('div', { class: 'faces sm' }, ms.slice(0, 6).map(id => avatar(id))) : ''), ...btns),
        L && L.status === 'forming' && L.canRun && sp.live ? h('div', { class: 'li fsub' }, needsKeySport(L) && L.needsKey ? keyNote(L) : h('button', { class: 'btn block', disabled: ms.length < 2, onclick: start(L) }, ms.length < 2 ? 'Start the draft (needs two people)' : 'Start the draft')) : '',
        L && L.status === 'forming' && !L.canRun && sp.live && needsKeySport(L) ? h('div', { class: 'li fsub' }, keyNote(L)) : ''); };
    const back = [...later.map(sp => ({ name: sp.name, when: nextFrom(SEASONS[sp.id][0]) })), ...(BS.on ? [] : [{ name: 'March Madness brackets', when: BS.next }])].sort((a, b) => a.when - b.when);
    const bracketCard = BS.on ? gameCard({ ic: 'bracket', tone: 'blue', title: 'March Madness brackets', sub: (BR && BR.list || []).some(B => B.year === new Date().getFullYear()) ? 'Men\'s and women\'s, against the family' : 'Men\'s and women\'s · the organizer sets up the field', onclick: () => go('brackets') }) : '';
    box.replaceChildren(
      bracketCard ? h('div', { class: 'sect' }, 'Brackets') : '', bracketCard,
      h('div', { class: 'sect' }, 'Fantasy leagues'), live.length ? h('div', { class: 'list' }, live.map(row)) : h('div', { class: 'card small muted' }, 'No sport is in season right now.'),
      live.length ? h('div', { class: 'small muted hintline' }, 'Join, draft in turn, and points come in each morning from the games before. Everyone on your team scores, so there\'s no lineup to set.') : '',
      back.length ? h('details', { class: 'card comeback', style: 'margin-top:16px' }, h('summary', {}, h('div', { class: 'gi ink', style: 'width:36px;height:36px;border-radius:10px' }, icon('clock')), h('div', {}, h('b', {}, 'Coming back'), h('div', { class: 'small muted' }, back.map(x => x.name).join(', '))), icon('chev', 'chev')),
        h('div', { class: 'list', style: 'margin-top:10px;box-shadow:none;background:none' }, back.map(x => h('div', { class: 'li' }, h('div', { class: 'lt' }, h('b', {}, x.name), h('span', { class: 'small muted' }, `Shows up here ${shortDate(x.when)}`)))))) : '',
      h('div', { class: 'small muted', style: 'margin:14px 4px' }, 'Pro football stats come from nflverse\'s open data, posted the night after each game day. Baseball stats come from MLB. College stats come from CollegeFootballData.com and CollegeBasketballData.com. NBA wins are typed in by the organizer, or come from balldontlie.io once its free key is added.'));
  }
  async function league(id) {
    const tok = screen('Fantasy league', false, 'sports'); keyHandler = null; if (!linked()) { view.append(needSignIn('Fantasy leagues')); return; }
    const box = h('div', {}, h('div', { class: 'sk', style: 'height:240px' })); view.append(box); let D, tab = 'stand', team = me().id, q = '', pos = '', dropId = null, poll = null;
    const pid = me().id;
    async function load() { try { D = await api('league', { id }); } catch (e) { if (tok === navTok) box.replaceChildren(fail('the league', () => league(id))); return false; } if (tok !== navTok) return false; if (D.error) { box.replaceChildren(fail('the league', () => go('sports'))); return false; } return true; }
    if (!await load()) return;
    function stopPoll() { clearInterval(poll); poll = null; }
    function draw() {
      const L = D.league; const mine = L.members.includes(pid);
      const head = h('div', { class: 'card' }, h('b', {}, L.name), h('div', { class: 'small muted' }, [STAT[L.status], L.status === 'drafting' ? pickTxt(L) : '', D.lastScored && L.status !== 'drafting' ? (isTeams(L) && !L.autoWins ? 'wins updated ' : 'scored through ') + (weekly(L) ? wkName(D.lastScored) : shortDay(D.lastScored)) : ''].filter(Boolean).join(' · ')),
        h('details', { class: 'fdet' }, h('summary', {}, 'How scoring works'), h('div', { class: 'small muted' }, D.scoring)));
      const body = [head];
      if (L.feedError) body.push(h('div', { class: 'note' }, icon('info'), /nokey/.test(L.feedError.msg) ? 'Scoring is paused: the stats key is missing from the config tab.' : 'The stats feed didn\'t answer this morning. Scoring catches up on its own.'));
      if (L.status === 'drafting') body.push(...drafting(L, mine));
      else {
        body.push(h('div', { class: 'chips' }, [['stand', 'Standings'], ['team', 'Teams'], mine && L.status === 'active' && !isTeams(L) ? ['swap', 'Swap a player'] : null, isTeams(L) && !L.autoWins && L.canRun && L.status === 'active' ? ['wins', 'Enter wins'] : null].filter(Boolean).map(([k, t]) => h('button', { class: 'chip' + (tab === k ? ' on' : ''), onclick: () => { tab = k; dropId = null; q = ''; draw(); } }, t))));
        if (tab === 'stand') body.push(standings(L)); if (tab === 'team') body.push(...teamView(L)); if (tab === 'swap') body.push(...swapView(L)); if (tab === 'wins') body.push(...winsView(L));
        if (L.canRun && L.status === 'active') body.push(h('button', { class: 'btn quiet block', style: 'margin-top:14px', onclick: endSeason }, 'Organizer: end the season'));
      }
      box.replaceChildren(...body);
      stopPoll(); if (L.status === 'drafting' && L.up !== pid) poll = setInterval(async () => { if (tok !== navTok) return stopPoll(); const before = D.league.pick; if (await load() && D.league.pick !== before) draw(); }, 15000);
    }
    const wkName = p => { const m = String(p).match(/-(w|p)(\d+)$/); return m ? (m[1] === 'p' ? 'the bowls' : 'week ' + Number(m[2])) : p; };
    const shortDay = d => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    function slotsList(L, mid, withPts) { const ro = L.rosters[mid] || []; const tp = D.teams && D.teams[mid] || {};
      return h('div', { class: 'list' }, L.slots.map((s, i) => { const p = ro[i]; const pp = p && tp[p.id];
        return h('div', { class: 'li' }, h('span', { class: 'fslot' }, s), p ? h('div', { class: 'lt' }, h('b', {}, p.name), h('span', { class: 'small muted' }, [isTeams(L) ? '' : p.pos, p.team, withPts && !isTeams(L) && pp && pp.last && pp.last.line ? `last: ${pp.last.line}` : ''].filter(Boolean).join(' · '))) : h('div', { class: 'lt muted' }, 'Open'),
          withPts && p ? h('b', {}, pts(pp ? pp.pts : 0)) : ''); })); }
    function drafting(L, mine) {
      const myTurn = L.up === pid; const out = [];
      out.push(h('div', { class: 'card fup' + (myTurn ? ' me' : '') }, avatar(L.up), h('div', {}, h('b', {}, myTurn ? 'You\'re up' : `${who(L.up)} is up`), h('div', { class: 'small muted' }, `Round ${Math.floor(L.pick / L.order.length) + 1} of ${L.slots.length}. ${myTurn ? (isTeams(L) ? 'Pick any team that\'s left.' : 'Pick anyone who fits an open spot on your team.') : 'This screen updates on its own.'}`)),
        !myTurn && L.canRun ? h('button', { class: 'btn quiet', onclick: () => auto(`Pick for ${who(L.up)}?`, isTeams(L) ? 'This takes a random team that\'s left.' : 'This takes the best player left who fits their team.') }, 'Pick for them') : ''));
      if (myTurn) out.push(...poolView(L, null));
      if (mine) out.push(h('div', { class: 'sect' }, 'Your team'), slotsList(L, pid, false));
      const recent = (L.picks || []).slice(-8).reverse();
      out.push(h('div', { class: 'sect' }, 'Draft so far'), recent.length ? h('div', { class: 'list' }, recent.map(x => h('div', { class: 'li' }, h('span', { class: 'rank' }, String(x.k + 1)), avatar(x.by), h('div', { class: 'lt' }, h('b', {}, x.name), h('span', { class: 'small muted' }, `${who(x.by)}${isTeams(L) ? '' : ' · ' + x.pos + (x.team ? ' · ' + x.team : '')}${x.auto ? ' · picked for them' : ''}`)))))
        : h('div', { class: 'small muted', style: 'margin:0 4px' }, 'No picks yet. The order is ' + L.order.map(who).join(', ') + ', then back the other way.'));
      return out;
    }
    function openPos(L, mid) { const ro = L.rosters[mid] || []; return [...new Set(L.slots.filter((s, i) => !ro[i]))]; }
    function poolView(L, slot) {   // slot set: swapping, so only that slot's positions
      const posList = slot ? [slot] : openPos(L, pid); if (!pos || !posList.includes(pos)) pos = posList[0] || '';
      const list = h('div', { class: 'list' }, h('div', { class: 'li muted' }, 'Loading players…'));
      const search = h('input', { type: 'search', id: 'fq', placeholder: isTeams(L) ? 'Search teams' : 'Search by name or team', value: q, 'aria-label': 'Search players', oninput: e => { q = e.target.value; clearTimeout(search._t); search._t = setTimeout(fill, 300); } });
      async function fill() { let r; try { r = await api('leaguepool', { id: L.id, pos, q }); } catch (e) { list.replaceChildren(h('div', { class: 'li muted' }, 'Couldn\'t load players. ' + e.message)); return; }
        if (tok !== navTok) return; if (!r.players || !r.players.length) { list.replaceChildren(h('div', { class: 'li muted' }, 'No players match.')); return; }
        list.replaceChildren(...r.players.map(p => h('div', { class: 'li' }, h('span', { class: 'rank' }, String(p.rank)), h('div', { class: 'lt' }, h('b', {}, p.name), h('span', { class: 'small muted' }, isTeams(L) ? p.team : `${p.pos}${p.team ? ' · ' + p.team : ''} · ${pts(p.prev)} last season`)),
          h('button', { class: 'btn pri', onclick: e => slot ? swap(p, e) : pick(p, e) }, slot ? 'Swap in' : 'Draft')))); }
      setTimeout(fill);
      return [h('div', { class: 'sect' }, slot ? `Free players for ${slot}` : isTeams(L) ? 'Teams left' : 'Players left'), isTeams(L) ? '' : h('div', { class: 'chips' }, posList.map(ps => h('button', { class: 'chip' + (pos === ps ? ' on' : ''), onclick: () => { pos = ps; draw(); } }, ps))), search, list,
        slot ? '' : h('button', { class: 'btn quiet block', style: 'margin-top:10px', onclick: () => auto('Pick for me?', isTeams(L) ? 'This takes a random team that\'s left.' : 'This takes the best player left who fits an open spot.') }, 'Pick for me')];
    }
    async function pick(p, e) { e.currentTarget.disabled = true; try { const r = await api('leaguepick', { id, player: p.id, k: D.league.pick }); if (r.ok) { toast(`You drafted ${p.name}`); q = ''; logEvent('fantasy-pick', { sport: D.league.sport }); await load(); draw(); } else { toast({ turn: 'It isn\'t your turn any more', taken: 'Someone just took that player', full: 'No open spot fits that player' }[r.reason] || 'Couldn\'t draft that player'); await load(); draw(); } } catch (x) { toast('Couldn\'t draft: ' + x.message); } }
    async function auto(title, body) { if (!await confirmSheet(title, body, 'Pick')) return; try { const r = await api('leaguepick', { id, auto: true, k: D.league.pick }); if (r.ok) { const last = r.league.picks[r.league.picks.length - 1]; toast(`${who(last.by)} took ${last.name}`); } else toast('Couldn\'t make that pick'); await load(); draw(); } catch (x) { toast('Couldn\'t pick: ' + x.message); } }
    function standings(L) {
      if (!D.standings.length) return h('div', { class: 'small muted' }, 'No teams yet.');
      const any = D.standings.some(s => s.total);
      return h('div', {}, h('div', { class: 'list' }, D.standings.map((s, i) => h('div', { class: 'li', onclick: () => { team = s.id; tab = 'team'; draw(); }, style: 'cursor:pointer' }, h('span', { class: 'rank' }, String(i + 1)), avatar(s.id), h('div', { class: 'lt' }, h('b', {}, who(s.id)), h('span', { class: 'small muted' }, isTeams(L) && !L.autoWins ? `${L.rosters[s.id] ? L.rosters[s.id].length : 0} teams` : `${pts(s.week)} ${weekly(L) ? 'in ' + (D.week ? wkName(D.week) : 'the latest week') : 'this week'}`)), h('b', {}, pts(s.total))))),
        any ? '' : h('div', { class: 'small muted', style: 'margin:10px 4px' }, L.status === 'done' ? 'No points were scored.' : isTeams(L) && !L.autoWins ? 'Points show once the organizer enters each team\'s wins.' : 'Points start with the first games after the draft. They come in each morning.'));
    }
    function teamView(L) { if (!L.members.includes(team)) team = L.members[0];
      return [h('div', { class: 'chips' }, L.members.map(m => h('button', { class: 'chip' + (team === m ? ' on' : ''), onclick: () => { team = m; draw(); } }, who(m)))), slotsList(L, team, true),
        (L.moves || []).length ? h('div', {}, h('div', { class: 'sect' }, 'Recent swaps'), h('div', { class: 'list' }, L.moves.slice(-5).reverse().map(m => h('div', { class: 'li small' }, avatar(m.by), h('div', { class: 'lt' }, `${who(m.by)} dropped ${m.drop} for ${m.add}`), h('span', { class: 'small muted' }, ago(m.ts)))))) : ''];
    }
    function swapView(L) { const ro = L.rosters[pid] || [];
      if (!dropId) return [h('div', { class: 'small muted', style: 'margin:0 4px 8px' }, 'Pick a player to drop. Their points so far stay on your team.'), h('div', { class: 'list' }, L.slots.map((s, i) => { const p = ro[i]; return p ? h('div', { class: 'li', style: 'cursor:pointer', onclick: () => { dropId = p.id; q = ''; pos = s; draw(); } }, h('span', { class: 'fslot' }, s), h('div', { class: 'lt' }, h('b', {}, p.name), h('span', { class: 'small muted' }, `${p.pos} · ${p.team}`)), h('span', { class: 'small muted' }, 'Drop')) : ''; }))];
      const i = ro.findIndex(p => p && p.id === dropId); const p = ro[i];
      return [h('div', { class: 'card' }, h('div', { class: 'small muted' }, 'Dropping'), h('b', {}, `${p.name} (${L.slots[i]})`), h('button', { class: 'btn quiet', style: 'margin-left:auto', onclick: () => { dropId = null; draw(); } }, 'Change')), ...poolView(L, L.slots[i])];
    }
    async function swap(p, e) { const old = D.league.rosters[pid].find(x => x && x.id === dropId); if (!await confirmSheet(`Drop ${old.name} for ${p.name}?`, 'Nobody else can pick up the player you drop until you\'ve swapped.', 'Swap')) return;
      try { const r = await api('leagueswap', { id, drop: dropId, add: p.id }); if (r.ok) { toast(`${p.name} is on your team`); dropId = null; tab = 'team'; team = pid; await load(); draw(); } else toast({ taken: 'Someone just took that player', slot: 'That player doesn\'t fit this spot' }[r.reason] || 'Couldn\'t swap'); } catch (x) { toast('Couldn\'t swap: ' + x.message); } }
    function winsView(L) {   // pro basketball without a scores key: the organizer copies each drafted team's wins from the standings
      const drafted = Object.values(L.rosters).flat().filter(Boolean).sort((a, b) => a.name.localeCompare(b.name)); const cur = D.manualWins || {}; const vals = {};
      const num = (k, f, v) => h('input', { type: 'number', min: 0, max: f === 'w' ? 82 : 16, value: v || 0, style: 'width:72px;margin:0', 'aria-label': f === 'w' ? 'Wins' : 'Playoff wins', oninput: e => { (vals[k] = vals[k] || Object.assign({ w: 0, p: 0 }, cur[k] || {}))[f] = e.target.value; } });
      return [h('div', { class: 'small muted', style: 'margin:0 4px 8px' }, 'Type each team\'s wins from the NBA standings. A regular-season win is 1 point; a playoff win is 2.'),
        h('div', { class: 'list' }, drafted.map(t => h('div', { class: 'li', style: 'flex-wrap:wrap;row-gap:8px' }, h('div', { class: 'lt' }, h('b', {}, t.name), h('span', { class: 'small muted' }, who(Object.keys(L.rosters).find(m => L.rosters[m].some(x => x && x.id === t.id))))),
          h('div', { style: 'display:flex;align-items:center;gap:8px;width:100%' }, h('span', { class: 'small muted' }, 'Wins'), num(t.id, 'w', (cur[t.id] || {}).w), h('span', { class: 'small muted', style: 'margin-left:8px' }, 'Playoff wins'), num(t.id, 'p', (cur[t.id] || {}).p))))),
        h('button', { class: 'btn pri block', style: 'margin-top:12px', onclick: async e => { e.currentTarget.disabled = true; const wins = Object.assign({}, cur, vals);
          try { const r = await api('leaguewins', { id, wins }); if (r.ok) { toast('Wins saved'); tab = 'stand'; await load(); draw(); } else { toast(r.reason === 'auto' ? 'Wins now come in on their own' : 'Couldn\'t save the wins'); e.target.disabled = false; } } catch (x) { toast('Couldn\'t save: ' + x.message); e.target.disabled = false; } } }, 'Save wins')];
    }
    async function endSeason() { if (!await confirmSheet('End the season?', 'Standings freeze and scoring stops. A new league can start after this.', 'End the season', true)) return;
      try { const r = await api('leagueend', { id }); if (r.ok) { toast('Season over'); await load(); draw(); } } catch (x) { toast('Couldn\'t end it: ' + x.message); } }
    draw();
  }

  Object.assign(routes, { xroom, board, profile, tourney, brackets, leagues: sports, sports, league });
})();
