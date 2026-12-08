/* Daycrest Play — Kids' corner: tic-tac-toe and memory match. Big buttons, no clock pressure, no sign-in needed. */
(function () {
  const markKids = () => { const k = 'kids-' + today(); if (!LS.get(k, false)) { LS.set(k, true); logEvent('solved', { game: 'kids', id: today(), result: 'played', pts: 1 }); } };

  /* ---------------- tic-tac-toe ---------------- */
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const won = b => { for (const L of LINES) if (b[L[0]] && b[L[0]] === b[L[1]] && b[L[0]] === b[L[2]]) return { w: b[L[0]], L }; return b.every(Boolean) ? { w: 'draw' } : null; };
  function best(b, me) { const op = me === 'X' ? 'O' : 'X';
    const mm = (bb, turn, d) => { const o = won(bb); if (o) return o.w === 'draw' ? 0 : o.w === me ? 10 - d : d - 10;
      let v = turn === me ? -99 : 99; bb.forEach((x, i) => { if (x) return; bb[i] = turn; const s = mm(bb, turn === me ? op : me, d + 1); bb[i] = null; v = turn === me ? Math.max(v, s) : Math.min(v, s); }); return v; };
    let bi = -1, bv = -99; shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).forEach(i => { if (b[i]) return; b[i] = me; const s = mm(b, op, 1); b[i] = null; if (s > bv) { bv = s; bi = i; } }); return bi; }
  function easy(b, me) { const op = me === 'X' ? 'O' : 'X'; const free = b.map((x, i) => x ? -1 : i).filter(i => i >= 0);
    if (Math.random() < .6) for (const who of [me, op]) for (const i of free) { b[i] = who; const o = won(b); b[i] = null; if (o && o.w === who) return i; }
    return free[Math.floor(Math.random() * free.length)]; }
  function ttt() {
    screen('Tic-tac-toe'); keyHandler = null;
    let mode = LS.get('ttt-mode', 'easy'), b = Array(9).fill(null), turn = 'X', over = null, score = LS.get('ttt-score', { you: 0, cpu: 0, x: 0, o: 0, draw: 0 });
    const vsCpu = () => mode !== 'two';
    function draw() {
      const o = won(b); over = o; const cells = b.map((x, i) => h('button', { class: 'tc' + (x ? ' ' + x.toLowerCase() : '') + (o && o.L && o.L.includes(i) ? ' win' : ''), 'aria-label': `Square ${i + 1}${x ? ', ' + x : ''}`, disabled: !!x || !!o || (vsCpu() && turn === 'O'), onclick: () => play(i) }, x || ''));
      const msg = o ? (o.w === 'draw' ? 'It\'s a tie!' : vsCpu() ? (o.w === 'X' ? 'You win! 🎉' : 'The computer wins this time.') : `${o.w} wins! 🎉`) : vsCpu() ? (turn === 'X' ? 'Your turn. You\'re X.' : 'Computer is thinking…') : `${turn}'s turn`;
      view.replaceChildren(h('div', { class: 'card tight' }, ...chipRow('Play', [['easy', 'Computer (easy)'], ['hard', 'Computer (hard)'], ['two', 'Two players']], () => mode, v => { mode = v; LS.set('ttt-mode', v); reset(); })),
        h('div', { class: 'kidmsg', 'aria-live': 'polite' }, msg), h('div', { class: 'tttb' }, cells),
        h('div', { class: 'stats' }, vsCpu() ? [h('div', {}, h('b', {}, score.you), h('span', {}, 'You')), h('div', {}, h('b', {}, score.draw), h('span', {}, 'Ties')), h('div', {}, h('b', {}, score.cpu), h('span', {}, 'Computer'))]
          : [h('div', {}, h('b', {}, score.x), h('span', {}, 'X')), h('div', {}, h('b', {}, score.draw), h('span', {}, 'Ties')), h('div', {}, h('b', {}, score.o), h('span', {}, 'O'))]),
        o ? h('button', { class: 'btn pri block big', onclick: reset }, 'Play again') : '');
    }
    function play(i) { if (b[i] || over) return; b[i] = turn; turn = turn === 'X' ? 'O' : 'X'; end(); draw(); if (!over && vsCpu() && turn === 'O') setTimeout(() => { const j = mode === 'hard' ? best(b, 'O') : easy(b, 'O'); b[j] = 'O'; turn = 'X'; end(); draw(); }, 550); }
    function end() { const o = won(b); if (!o) return; if (o.w === 'draw') score.draw++; else if (vsCpu()) o.w === 'X' ? score.you++ : score.cpu++; else o.w === 'X' ? score.x++ : score.o++; LS.set('ttt-score', score); markKids(); }
    function reset() { b = Array(9).fill(null); turn = 'X'; over = null; draw(); }
    draw();
  }

  /* ---------------- memory match ---------------- */
  const SETS = { animals: ['🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🐸', '🐵', '🦁', '🐮', '🐷', '🐔'], food: ['🍎', '🍌', '🍇', '🍓', '🥕', '🌽', '🍪', '🧁', '🍉', '🥨', '🍋', '🥦'], fun: ['⚽', '🏀', '🎈', '🚂', '🚀', '⭐', '🌈', '🎨', '🧸', '🪁', '🛶', '🎺'] };
  function memory() {
    screen('Memory match'); keyHandler = null;
    let size = LS.get('mm-size', 6), theme = LS.get('mm-theme', 'animals'); let cards, open, matched, moves, t0, lock;
    function deal() { const pick = shuffle(SETS[theme]).slice(0, size); cards = shuffle(pick.concat(pick)); open = []; matched = new Set(); moves = 0; t0 = null; lock = false; draw(); }
    function draw() {
      const done = matched.size === cards.length; const bestK = `mm-best-${size}`; const best = LS.get(bestK, null);
      const cols = size <= 6 ? 3 : 4;
      view.replaceChildren(h('div', { class: 'card tight' }, ...chipRow('Cards', [[6, '12'], [8, '16'], [10, '20']], () => size, v => { size = v; LS.set('mm-size', v); deal(); }),
          ...chipRow('Pictures', [['animals', '🐶 Animals'], ['food', '🍎 Food'], ['fun', '🎈 Fun']], () => theme, v => { theme = v; LS.set('mm-theme', v); deal(); })),
        h('div', { class: 'kidmsg', 'aria-live': 'polite' }, done ? `All matched in ${moves} turns! 🎉` : `Turns: ${moves}${best ? ` · best ${best}` : ''}`),
        h('div', { class: 'mmb', style: `grid-template-columns:repeat(${cols},1fr)` }, cards.map((e, i) => { const up = open.includes(i) || matched.has(i);
          return h('button', { class: 'mmc' + (up ? ' up' : '') + (matched.has(i) ? ' got' : ''), 'aria-label': up ? e : 'Hidden card', disabled: matched.has(i), onclick: () => flip(i) }, h('span', { class: 'f' }, e), h('span', { class: 'b' }, '?')); })),
        done ? h('button', { class: 'btn pri block big', onclick: deal }, 'Play again') : '');
    }
    function flip(i) { if (lock || open.includes(i) || matched.has(i)) return; if (!t0) t0 = Date.now(); open.push(i); draw();
      if (open.length === 2) { moves++; const [a, b2] = open; if (cards[a] === cards[b2]) { matched.add(a); matched.add(b2); open = []; setTimeout(draw, 250);
          if (matched.size === cards.length) { const k = `mm-best-${size}`; const bst = LS.get(k, null); if (!bst || moves < bst) LS.set(k, moves); markKids(); setTimeout(draw, 300); } }
        else { lock = true; setTimeout(() => { open = []; lock = false; draw(); }, 900); } } }
    deal();
  }

  HOME.kids.push(() => [gameCard({ ic: 'ttt', tone: 'green', title: 'Tic-tac-toe', sub: 'Play the computer or each other', onclick: () => go('ttt') }),
    gameCard({ ic: 'cards', tone: 'wine', title: 'Memory match', sub: 'Flip two cards, find the pairs', onclick: () => go('memory') })]);
  Object.assign(routes, { ttt, memory });
})();
