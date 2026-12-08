/* Daycrest Play — the family layer: reactions on moves, solving a crossword together, profiles, the leaderboard
   and streaks, the Sunday tournament, the March Madness bracket challenge, and fantasy league sign-ups. */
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
  const PTS_NOTE = 'Points: crossword 3; Wordle, Groups, Honeycomb, chess puzzle and the daily trivia 2 each; kids\' games 1; a family game win 3, a draw 1; a crossword solved together 2 each; a tournament win 5. Streaks count days with at least one daily puzzle.';
  async function getBoard() { const b = await api('board'); if (b && b.rows) LS.set('board', b); return b; }
  const GAMES = { words: 'Words', chess: 'Chess', checkers: 'Checkers', connect4: 'Connect Four', dots: 'Dots', trivia: 'Trivia' };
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
            h('span', { class: 'small muted' }, `${r.solved} puzzles · best streak ${r.best} day${r.best === 1 ? '' : 's'}${r.champs ? ` · 🏆 ${r.champs} tournament${r.champs > 1 ? 's' : ''}` : ''}`))); })),
        h('div', { class: 'small muted', style: 'margin-top:12px' }, PTS_NOTE), B.stale ? h('div', { class: 'note' }, icon('info'), 'Offline. Showing the last leaderboard.') : '');
    }
    draw();
  }
  HOME.week.push(st => { if (!linked() || !st || !st.v21) return null; const c = LS.get('board', null);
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
    const tok = screen('Your profile', false, 'settings'); keyHandler = null; if (!linked()) { view.append(needSignIn('Your profile')); return; }
    const p = { ...profOf(me().id) }; const prev = h('div', { class: 'profprev' });
    const paint = () => { const fake = h('div', { class: 'av c' + (p.c >= 0 ? p.c : 0) + (p.e ? ' emo' : ''), 'aria-hidden': 'true' }, p.e || initials(me().name)); prev.replaceChildren(fake, h('div', {}, h('b', {}, me().name), h('div', { class: 'small muted' }, p.t || 'No tagline yet'))); };
    const emo = h('div', { class: 'emogrid', role: 'group', 'aria-label': 'Picture' }, h('button', { class: 'em' + (!p.e ? ' on' : ''), onclick: e => pickE('', e) }, initials(me().name)), EMOJI.map(e => h('button', { class: 'em' + (p.e === e ? ' on' : ''), 'aria-label': e, onclick: ev => pickE(e, ev) }, e)));
    function pickE(e, ev) { p.e = e; emo.querySelectorAll('.em').forEach(b => b.classList.toggle('on', b === ev.currentTarget)); paint(); }
    const cols = h('div', { class: 'colgrid', role: 'group', 'aria-label': 'Colour' }, Array.from({ length: 8 }, (_, i) => h('button', { class: 'av c' + i + (p.c === i ? ' on' : ''), 'aria-label': 'Colour ' + (i + 1), onclick: ev => { p.c = i; cols.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === ev.currentTarget)); paint(); } })));
    const tag = h('input', { type: 'text', maxlength: 40, value: p.t || '', placeholder: 'Crossword before coffee', id: 'pTag', oninput: () => { p.t = tag.value; paint(); } });
    const fav = h('select', { id: 'pFav' }, FAVS.map(([v, l]) => h('option', { value: v, selected: (p.f || '') === v }, l)));
    const saveBtn = h('button', { class: 'btn pri block', style: 'margin-top:14px', onclick: save }, 'Save');
    const stats = h('div', {});
    view.append(h('div', { class: 'card' }, prev), h('div', { class: 'sect' }, 'Picture'), h('div', { class: 'card' }, emo), h('div', { class: 'sect' }, 'Colour'), h('div', { class: 'card' }, cols),
      h('div', { class: 'card' }, h('label', { for: 'pTag', style: 'margin-top:0' }, 'Tagline'), tag, h('label', { for: 'pFav' }, 'Favourite game'), fav, saveBtn), stats);
    paint();
    async function save() { p.f = fav.value || undefined; p.t = tag.value.trim(); saveBtn.disabled = true;
      try { const r = await api('profile', { profile: p }); if (!r.ok) throw new Error('not saved'); LS.set('myprof', r.profile); rememberPlayers(players().map(x => x.id === me().id ? { ...x, p: r.profile } : x)); toast('Saved'); go('settings'); }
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
    const B = D.list[0];
    if (!B || arg === 'setup') return setup(B, admin);
    const pid = me().id; const mineE = B.entries.find(e => e.id === pid); let picks = (mineE && mineE.picks ? mineE.picks.slice() : Array(63).fill(null)), tb = mineE ? mineE.tb : '', region = 0;
    const team = i => i == null ? null : B.teams[i]; const tName = i => { const t = team(i); return t ? `${t.s} ${t.n}` : 'TBD'; };
    function drawPick() {
      const regionGames = r => { const out = []; for (let rd = 0; rd < 4; rd++) { const per = 8 >> rd; for (let j = 0; j < per; j++) out.push(OFF[rd] + r * per + j); } return out; };
      const games = region < 4 ? regionGames(region) : [60, 61, 62];
      const made = picks.filter(x => x != null).length;
      const byRound = {}; games.forEach(gi => (byRound[rOf(gi)] = byRound[rOf(gi)] || []).push(gi));
      const lockTxt = B.locked ? 'Picks are locked.' : `Picks lock ${new Date(B.lock).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.`;
      box.replaceChildren(h('div', { class: 'card' }, h('b', {}, B.name), h('div', { class: 'small muted' }, `${made} of 63 picks · ${lockTxt} Points double each round: 1, 2, 4, 8, 16, 32.`)),
        h('div', { class: 'chips' }, [...B.regions, 'Final Four'].map((nm, i) => h('button', { class: 'chip' + (region === i ? ' on' : ''), onclick: () => { region = i; drawPick(); } }, nm))),
        ...Object.keys(byRound).map(rd => h('div', {}, h('div', { class: 'sect' }, RN[rd]), h('div', { class: 'brgames' }, byRound[rd].map(gi => { const [a, b] = sidesOf(gi, picks); const res = B.results[gi];
          const btn = x => h('button', { class: 'brt' + (picks[gi] != null && picks[gi] === x ? ' on' : '') + (res != null && x === res ? ' won' : '') + (res != null && picks[gi] === x && x !== res ? ' bust' : ''), disabled: B.locked || x == null,
            onclick: () => { picks[gi] = x; clearDown(gi, picks); drawPick(); } }, tName(x));
          return h('div', { class: 'brg' }, btn(a), btn(b)); })))),
        region === 4 ? h('div', { class: 'card' }, h('label', { for: 'brTb', style: 'margin-top:0' }, 'Tiebreaker: total points in the championship game'), h('input', { type: 'number', id: 'brTb', min: 0, max: 400, value: tb, disabled: B.locked, oninput: e => tb = e.target.value })) : '',
        B.locked ? '' : h('button', { class: 'btn pri block', style: 'margin-top:12px', onclick: save }, made === 63 ? 'Save my bracket' : `Save (${63 - made} left)`),
        standings(), admin ? h('button', { class: 'btn quiet block', style: 'margin-top:12px', onclick: () => brackets('setup') }, 'Organizer: edit the field or enter results') : '');
    }
    function standings() { if (!B.entries.length) return h('div', { class: 'small muted', style: 'margin-top:12px' }, 'No brackets saved yet.');
      return h('div', {}, h('div', { class: 'sect' }, 'Standings'), h('div', { class: 'list' }, B.entries.map((e, i) => h('div', { class: 'li' }, h('span', { class: 'rank' }, String(i + 1)), avatar(e.id), h('div', { class: 'lt' }, h('b', {}, who(e.id)), h('span', { class: 'small muted' }, `${e.n}/63 picks${e.champ != null ? ' · champion: ' + (team(e.champ)?.n || '?') : ''}`)), h('b', {}, String(e.score)))))); }
    async function save() { try { const r = await api('bpick', { id: B.id, picks, tb: Number(tb) || 0 }); if (r.ok) { toast('Bracket saved'); logEvent('bracket-save', { n: picks.filter(x => x != null).length }); } else toast(r.reason === 'locked' ? 'Picks are locked' : 'Couldn\'t save that bracket'); } catch (e) { toast('Couldn\'t save: ' + e.message); } }
    drawPick();
    function setup(B0, isAdmin) {
      if (!isAdmin) { box.replaceChildren(h('div', { class: 'card center' }, icon('bracket'), h('h2', {}, 'March Madness bracket challenge'), h('div', { class: 'muted' }, 'Once the field is set on Selection Sunday, the family organizer adds the 64 teams here. Then everyone fills out a bracket before the first tip-off.'))); return; }
      const ta = h('textarea', { rows: 12, id: 'brTeams', placeholder: 'East, 1, Team name\nEast, 16, Team name\n… 16 teams in each of the four regions' });
      if (B0) { const byR = B0.regions.map(() => []); B0.teams.forEach((t, i) => byR[Math.floor(i / 16)].push(t)); ta.value = byR.flatMap((ts, r) => ts.slice().sort((a, b) => a.s - b.s).map(t => `${B0.regions[r]}, ${t.s}, ${t.n}`)).join('\n'); }
      const lock = h('input', { type: 'datetime-local', id: 'brLock', value: B0 ? new Date(new Date(B0.lock).getTime() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '' });
      const res = B0 ? h('textarea', { rows: 4, id: 'brRes', placeholder: 'Winners so far, one team name per line, in any order' }) : '';
      box.replaceChildren(h('div', { class: 'card' }, h('b', {}, B0 ? 'Edit the field' : 'Set up this year\'s bracket'), h('div', { class: 'small muted' }, 'One line per team: region, seed, name. Four regions of 16 teams (seeds 1 to 16). Paste them from the official bracket on Selection Sunday.'),
          h('label', { for: 'brTeams' }, 'Teams'), ta, h('label', { for: 'brLock' }, 'Picks lock at (first tip-off)'), lock,
          h('button', { class: 'btn pri block', style: 'margin-top:12px', disabled: B0 && B0.locked, onclick: saveField }, B0 ? 'Save the field' : 'Open the bracket challenge')),
        B0 ? h('div', { class: 'card' }, h('b', {}, 'Enter results'), h('div', { class: 'small muted' }, 'Type the winners of finished games, one team name per line. Each name moves that team one round further; type a team once for each game it has won.'), res,
          h('button', { class: 'btn block', style: 'margin-top:10px', onclick: () => saveResults(B0, res.value) }, 'Save results')) : '',
        h('button', { class: 'btn quiet block', style: 'margin-top:12px', onclick: () => brackets() }, 'Back'));
      async function saveField() {
        const lines = ta.value.split('\n').map(l => l.split(',').map(x => x.trim())).filter(x => x.length >= 3 && x[2]);
        const regions = [...new Set(lines.map(x => x[0]))]; if (regions.length !== 4) { toast(`Need exactly 4 regions (found ${regions.length})`); return; }
        const teams = []; for (const r of regions) { const ts = lines.filter(x => x[0] === r); if (ts.length !== 16) { toast(`${r} has ${ts.length} teams, not 16`); return; }
          for (const s of SEED_ORDER) { const t = ts.find(x => Number(x[1]) === s); if (!t) { toast(`${r} is missing seed ${s}`); return; } teams.push({ s, n: t.slice(2).join(', '), r: regions.indexOf(r) }); } }
        if (!lock.value) { toast('Set when picks lock'); return; }
        try { const r = await api('bset', { teams, regions, lock: new Date(lock.value).toISOString(), year: new Date(lock.value).getFullYear() }); if (r.ok) { toast('Bracket is open. Tell the family!'); brackets(); } else toast('Couldn\'t save: ' + r.reason); } catch (e) { toast('Couldn\'t save: ' + e.message); }
      }
      async function saveResults(B1, text) {
        const results = (B1.results || Array(63).fill(null)).slice(); const names = text.split('\n').map(x => x.trim().toLowerCase()).filter(Boolean);
        for (const nm of names) { const ti = B1.teams.findIndex(t => t.n.toLowerCase() === nm); if (ti < 0) { toast(`No team called "${nm}"`); return; }
          let placed = false; for (let gi = 0; gi < 63 && !placed; gi++) { if (results[gi] != null) continue; const [a, b] = sidesOf(gi, results); if (a === ti || b === ti) { results[gi] = ti; placed = true; } }
          if (!placed) { toast(`${B1.teams[ti].n} has no open game`); return; } }
        try { const r = await api('bresult', { id: B1.id, results }); if (r.ok) { toast('Results saved'); brackets(); } else toast('Couldn\'t save: ' + r.reason); } catch (e) { toast('Couldn\'t save: ' + e.message); }
      }
    }
  }

  /* ---------------- fantasy leagues (sign-ups for now) ---------------- */
  async function leagues() {
    const tok = screen('Fantasy leagues'); keyHandler = null; if (!linked()) { view.append(needSignIn('Fantasy leagues')); return; }
    const box = h('div', {}, h('div', { class: 'sk', style: 'height:240px' })); view.append(box); let D;
    try { D = await api('leagues'); } catch (e) { if (tok === navTok) box.replaceChildren(fail('the leagues', leagues)); return; } if (tok !== navTok) return; if (!D.sports) { box.replaceChildren(serverOld()); return; }
    const pid = me().id;
    box.replaceChildren(h('div', { class: 'card' }, h('b', {}, 'Family fantasy leagues are coming'), h('div', { class: 'small muted' }, 'Sign up for the sports you\'d play. Drafts, rosters and weekly scoring switch on once a live sports stats feed is connected, and everyone who signed up gets a ping.')),
      h('div', { class: 'list' }, D.sports.map(sp => { const L = D.leagues.find(l => l.sport === sp.id && l.status !== 'done'); const ms = L ? L.members : []; const inIt = ms.includes(pid);
        return h('div', { class: 'li' }, h('div', { class: 'gi ' + (inIt ? 'green' : 'ink'), style: 'width:40px;height:40px;border-radius:12px' }, icon('ball')), h('div', { class: 'lt' }, h('b', {}, sp.name), h('span', { class: 'small muted' }, `Season: ${sp.season}${ms.length ? ` · ${ms.length} signed up` : ''}`),
            ms.length ? h('div', { class: 'faces sm' }, ms.slice(0, 6).map(id => avatar(id))) : ''),
          h('button', { class: 'btn' + (inIt ? ' quiet' : ' pri'), onclick: async e => { e.currentTarget.disabled = true; try { const r = await api('leaguejoin', { sport: sp.id, join: !inIt }); if (r.ok) { toast(inIt ? 'Taken off the list' : 'You\'re in. We\'ll ping you when it starts.'); leagues(); } } catch (x) { toast('Couldn\'t save: ' + x.message); leagues(); } } }, inIt ? 'Leave' : 'I\'m in')); })));
  }
  HOME.more.push(st => { if (!linked() || !st || !st.v21) return null; return [gameCard({ ic: 'bracket', tone: 'blue', title: 'March Madness bracket', sub: 'Fill out a bracket against the family', onclick: () => go('brackets') }),
    gameCard({ ic: 'ball', tone: 'green', title: 'Fantasy leagues', sub: 'Sign up for the sports you\'d play', onclick: () => go('leagues') })]; });

  Object.assign(routes, { xroom, board, profile, tourney, brackets, leagues });
})();
