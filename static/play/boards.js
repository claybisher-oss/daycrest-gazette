/* Daycrest Play — Checkers, Connect Four, and Dots and Boxes.
   Each game is a small set of rules (start, legal moves, apply, game over, a computer player, a board drawing)
   and one shared screen runs them: against the family through the server, or against the computer on this phone. */
(function () {
  const other = t => 1 - t;

  /* ---------- Checkers (American rules: jumps are required, multi-jumps continue, kings move both ways) ---------- */
  const CK = {
    start() { let b = ''; for (let i = 0; i < 64; i++) { const r = i >> 3, c = i & 7; b += (r + c) % 2 ? (r < 3 ? 'b' : r > 4 ? 'a' : '.') : '.'; } return { b, t: 0, quiet: 0, n: 0 }; },
    own: (t, p) => p !== '.' && (t === 0 ? 'aA' : 'bB').includes(p),
    dirs: p => p === 'a' ? [[-1, -1], [-1, 1]] : p === 'b' ? [[1, -1], [1, 1]] : [[-1, -1], [-1, 1], [1, -1], [1, 1]],
    moves(st) {
      const b = st.b, t = st.t, caps = [], steps = [];
      const jumps = (path, bd, piece) => {
        const at = path[path.length - 1], r = at >> 3, c = at & 7; let more = false;
        for (const [dr, dc] of CK.dirs(piece)) { const mr = r + dr, mc = c + dc, lr = r + 2 * dr, lc = c + 2 * dc; if (lr < 0 || lr > 7 || lc < 0 || lc > 7) continue;
          const mid = mr * 8 + mc, land = lr * 8 + lc; if (bd[land] !== '.' || bd[mid] === '.' || bd[mid] === 'x' || CK.own(t, bd[mid])) continue;
          more = true; const nb = bd.slice(0, mid) + 'x' + bd.slice(mid + 1);
          const crown = (piece === 'a' && lr === 0) || (piece === 'b' && lr === 7);
          if (crown) caps.push(path.concat(land)); else jumps(path.concat(land), nb, piece); }
        if (!more && path.length > 1) caps.push(path);
      };
      for (let i = 0; i < 64; i++) { if (!CK.own(t, b[i])) continue; const bd = b.slice(0, i) + '.' + b.slice(i + 1); jumps([i], bd, b[i]);
        const r = i >> 3, c = i & 7; for (const [dr, dc] of CK.dirs(b[i])) { const nr = r + dr, nc = c + dc; if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[nr * 8 + nc] === '.') steps.push([i, nr * 8 + nc]); } }
      return caps.length ? caps : steps;
    },
    apply(st, path) {
      const b = st.b.split(''); let p = b[path[0]]; b[path[0]] = '.'; let took = 0;
      for (let k = 1; k < path.length; k++) { const a = path[k - 1], z = path[k]; if (Math.abs((z >> 3) - (a >> 3)) === 2) { b[(a + z) / 2] = '.'; took++; } }
      const end = path[path.length - 1], row = end >> 3; let crowned = false;
      if (p === 'a' && row === 0) { p = 'A'; crowned = true; } if (p === 'b' && row === 7) { p = 'B'; crowned = true; }
      b[end] = p; return { b: b.join(''), t: other(st.t), quiet: took || crowned ? 0 : st.quiet + 1, n: st.n + 1, last: path, took, crowned };
    },
    over(st) { if (!CK.moves(st).length) return { w: other(st.t), reason: 'no moves left' }; if (st.quiet >= 80) return { w: 'draw', reason: '40 moves with no jump' }; return null; },
    count: (st, t) => [...st.b].filter(p => CK.own(t, p)).length,
    evalFor(st, t) { let s = 0; for (let i = 0; i < 64; i++) { const p = st.b[i]; if (p === '.') continue; const r = i >> 3, c = i & 7;
      let v = p === 'A' || p === 'B' ? 165 : 100 + 4 * (p === 'a' ? 7 - r : r); if (c > 1 && c < 6 && r > 1 && r < 6) v += 4; if ((p === 'a' && r === 7) || (p === 'b' && r === 0)) v += 6;
      s += CK.own(t, p) ? v : -v; } return s; },
    ai(st, level) {
      const ms = CK.moves(st); if (level === 1 && Math.random() < .45) return ms[Math.floor(Math.random() * ms.length)];
      const depth = level === 1 ? 2 : level === 2 ? 4 : 7, me = st.t; let nodes = 0;
      const neg = (s, d, a, b) => { nodes++; const mv = CK.moves(s); if (!mv.length) return -100000 + (20 - d); if (d === 0 || nodes > 220000) return CK.evalFor(s, s.t);
        let best = -Infinity; for (const m of mv) { const v = -neg(CK.apply(s, m), d - 1, -b, -a); if (v > best) best = v; if (best > a) a = best; if (a >= b) break; } return best; };
      let best = null, bv = -Infinity; for (const m of shuffle(ms)) { const v = -neg(CK.apply(st, m), depth - 1, -Infinity, -bv); if (v > bv) { bv = v; best = m; } }
      return best || ms[0];
    },
    say(before, after, moves) { const took = moves.reduce((a, m, k) => a, 0); const n = CK.count(before, other(before.t)) - CK.count(after, other(before.t));
      return n ? `jumped ${n} piece${n > 1 ? 's' : ''}${after.crowned ? ' and got a king' : ''}` : after.crowned ? 'got a king' : 'moved'; },
    colors: ['Black', 'Red'],
    board(cur, ui) {
      const flip = ui.meIdx === 1; const ms = ui.canMove ? CK.moves(cur) : []; const from = ui.sel;
      const targets = from != null ? ms.filter(m => m[0] === from) : []; const movable = new Set(ms.map(m => m[0]));
      const last = cur.last || []; const bd = h('div', { class: 'ckb', role: 'grid', 'aria-label': 'Checkers board' });
      for (let k = 0; k < 64; k++) { const i = flip ? 63 - k : k; const r = i >> 3, c = i & 7; const p = cur.b[i]; const tg = targets.find(m => m[m.length - 1] === i);
        const cls = 'sq ' + ((r + c) % 2 ? 'dk' : 'lt') + (last.includes(i) ? ' lm' : '') + (from === i ? ' sel' : '') + (tg ? ' dot' : '') + (ui.canMove && movable.has(i) && from == null ? ' can' : '');
        const label = `row ${8 - r} column ${'abcdefgh'[c]}${p !== '.' ? ', ' + (CK.own(0, p) ? 'black' : 'red') + (p === 'A' || p === 'B' ? ' king' : ' piece') : ''}`;
        bd.append(h('div', { class: cls, role: 'gridcell', 'aria-label': label, onclick: () => {
          if (!ui.canMove) return; if (tg) { const all = targets.filter(m => m[m.length - 1] === i).sort((x, y) => y.length - x.length); ui.move(all[0]); return; }
          ui.select(movable.has(i) && from !== i ? i : null); } }, p !== '.' ? h('i', { class: 'ck ' + (CK.own(0, p) ? 'p0' : 'p1') + (p === 'A' || p === 'B' ? ' k' : '') }) : '')); }
      return bd;
    },
    hint(cur, ui) { if (ui.sel != null) return 'Tap a highlighted square.'; const ms = CK.moves(cur); return ms[0] && ms[0].length > 1 && Math.abs((ms[0][1] >> 3) - (ms[0][0] >> 3)) === 2 ? 'You have a jump, and jumps are required.' : 'Your move. Tap a piece.'; }
  };

  /* ---------- Connect Four (7 columns, 6 rows) ---------- */
  const C4 = {
    start: () => ({ b: '.'.repeat(42), t: 0, n: 0 }),
    moves: st => [3, 2, 4, 1, 5, 0, 6].filter(c => st.b[c] === '.'),
    apply(st, c) { let r = 5; while (st.b[r * 7 + c] !== '.') r--; const i = r * 7 + c; return { b: st.b.slice(0, i) + st.t + st.b.slice(i + 1), t: other(st.t), n: st.n + 1, last: i }; },
    line(st, i) { const p = st.b[i]; if (p === '.') return null; const r = Math.floor(i / 7), c = i % 7;
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) { const cells = [i]; for (const s of [1, -1]) { let rr = r + dr * s, cc = c + dc * s; while (rr >= 0 && rr < 6 && cc >= 0 && cc < 7 && st.b[rr * 7 + cc] === p) { cells.push(rr * 7 + cc); rr += dr * s; cc += dc * s; } }
        if (cells.length >= 4) return cells; } return null; },
    over(st) { if (st.last != null && C4.line(st, st.last)) return { w: other(st.t), reason: 'four in a row', cells: C4.line(st, st.last) }; if (!st.b.includes('.')) return { w: 'draw', reason: 'board full' }; return null; },
    score(st, t) { const me = String(t), op = String(other(t)); let s = 0; const W = (a) => { const m = a.filter(x => x === me).length, o = a.filter(x => x === op).length;
        if (m && o) return 0; return m === 3 ? 6 : m === 2 ? 2 : o === 3 ? -7 : o === 2 ? -2 : 0; };
      for (let r = 0; r < 6; r++) { if (st.b[r * 7 + 3] === me) s += 3; else if (st.b[r * 7 + 3] === op) s -= 3; }
      for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) { const er = r + 3 * dr, ec = c + 3 * dc; if (er < 0 || er > 5 || ec < 0 || ec > 6) continue;
        s += W([0, 1, 2, 3].map(k => st.b[(r + k * dr) * 7 + c + k * dc])); } return s; },
    ai(st, level) {
      const ms = C4.moves(st); if (level === 1 && Math.random() < .35) return ms[Math.floor(Math.random() * ms.length)];
      const depth = level === 1 ? 2 : level === 2 ? 5 : 7;
      const neg = (s, d, a, b) => { const o = C4.over(s); if (o) return o.w === 'draw' ? 0 : -10000 - d; if (d === 0) return C4.score(s, s.t);
        let best = -Infinity; for (const m of C4.moves(s)) { const v = -neg(C4.apply(s, m), d - 1, -b, -a); if (v > best) best = v; if (best > a) a = best; if (a >= b) break; } return best; };
      let best = ms[0], bv = -Infinity; for (const m of ms) { const v = -neg(C4.apply(st, m), depth - 1, -Infinity, -bv) + (level === 1 ? Math.random() * 4 : 0); if (v > bv) { bv = v; best = m; } } return best;
    },
    say: (b, a, moves) => `dropped a piece in column ${moves[0] + 1}`,
    colors: ['Green', 'Gold'],
    board(cur, ui) {
      const o = C4.over(cur); const win = new Set(o && o.cells || []); const ms = ui.canMove ? C4.moves(cur) : [];
      const bd = h('div', { class: 'c4b', role: 'grid', 'aria-label': 'Connect Four board' });
      for (let i = 0; i < 42; i++) { const c = i % 7, p = cur.b[i];
        bd.append(h('div', { class: 'c4c' + (ms.includes(c) ? ' can' : ''), role: 'gridcell', 'aria-label': `column ${c + 1}${p !== '.' ? ', ' + C4.colors[+p].toLowerCase() : ''}`, onclick: () => { if (ms.includes(c)) ui.move(c); } },
          p !== '.' ? h('i', { class: 'p' + p + (cur.last === i ? ' new' : '') + (win.has(i) ? ' win' : '') }) : '')); }
      return bd;
    },
    hint: () => 'Your move. Tap a column.'
  };

  /* ---------- Dots and Boxes (4 by 4 boxes; finishing a box earns another line) ---------- */
  const N = 4, NH = (N + 1) * N, NL = NH + N * (N + 1);
  const hL = (r, c) => r * N + c, vL = (r, c) => NH + r * (N + 1) + c;
  const sides = (r, c) => [hL(r, c), hL(r + 1, c), vL(r, c), vL(r, c + 1)];
  const boxesOf = l => { const o = []; if (l < NH) { const r = Math.floor(l / N), c = l % N; if (r > 0) o.push([r - 1, c]); if (r < N) o.push([r, c]); }
    else { const k = l - NH, r = Math.floor(k / (N + 1)), c = k % (N + 1); if (c > 0) o.push([r, c - 1]); if (c < N) o.push([r, c]); } return o; };
  const DB = {
    start: () => ({ l: '0'.repeat(NL), x: '.'.repeat(N * N), s: [0, 0], t: 0, n: 0 }),
    moves: st => [...st.l].map((v, i) => v === '0' ? i : -1).filter(i => i >= 0),
    apply(st, l) {
      const L = st.l.slice(0, l) + '1' + st.l.slice(l + 1); let x = st.x; const s = st.s.slice(); let got = 0;
      boxesOf(l).forEach(([r, c]) => { if (sides(r, c).every(k => L[k] === '1') && x[r * N + c] === '.') { x = x.slice(0, r * N + c) + st.t + x.slice(r * N + c + 1); s[st.t]++; got++; } });
      return { l: L, x, s, t: got ? st.t : other(st.t), n: st.n + 1, last: l, got };
    },
    over(st) { if (st.l.includes('0')) return null; return { w: st.s[0] === st.s[1] ? 'draw' : st.s[0] > st.s[1] ? 0 : 1, reason: 'every box taken' }; },
    sidesDone: (st, r, c) => sides(r, c).filter(k => st.l[k] === '1').length,
    completes: (st, l) => boxesOf(l).some(([r, c]) => DB.sidesDone(st, r, c) === 3),
    gives: (st, l) => boxesOf(l).some(([r, c]) => DB.sidesDone(st, r, c) === 2),
    greedyRun(st) { let s = st, n = 0; const t = st.t; while (!DB.over(s) && s.t === t) { const m = DB.moves(s).find(l => DB.completes(s, l)); if (m == null) break; s = DB.apply(s, m); n++; } return n; },
    ai(st, level) {
      const ms = DB.moves(st); const take = ms.filter(l => DB.completes(st, l));
      if (take.length && (level > 1 || Math.random() < .75)) return take[0];
      const safe = ms.filter(l => !DB.gives(st, l) && !DB.completes(st, l));
      if (safe.length) return safe[Math.floor(Math.random() * safe.length)];
      if (level === 1) return ms[Math.floor(Math.random() * ms.length)];
      let best = ms[0], bv = Infinity; for (const l of ms) { const s2 = DB.apply(st, l); const v = s2.t === st.t ? -1 : DB.greedyRun(s2); if (v < bv) { bv = v; best = l; } } return best;
    },
    say(b, a, moves) { const got = a.s[b.t] - b.s[b.t]; return got ? `took ${got} box${got > 1 ? 'es' : ''}` : 'drew a line'; },
    colors: ['Green', 'Gold'],
    board(cur, ui) {
      const G = 64, P = 22, W = P * 2 + G * N; const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${W}`); svg.setAttribute('class', 'dbb'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Dots and boxes board');
      const el = (t, a) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const o = cur.x[r * N + c]; if (o === '.') continue;
        svg.append(el('rect', { x: P + c * G + 3, y: P + r * G + 3, width: G - 6, height: G - 6, rx: 6, class: 'bx p' + o }));
        const tx = el('text', { x: P + c * G + G / 2, y: P + r * G + G / 2 + 7, 'text-anchor': 'middle', class: 'bxl' }); tx.textContent = initials(ui.names[+o]); svg.append(tx); }
      for (let l = 0; l < NL; l++) { let x1, y1, x2, y2; if (l < NH) { const r = Math.floor(l / N), c = l % N; x1 = P + c * G; y1 = P + r * G; x2 = x1 + G; y2 = y1; } else { const k = l - NH, r = Math.floor(k / (N + 1)), c = k % (N + 1); x1 = P + c * G; y1 = P + r * G; x2 = x1; y2 = y1 + G; }
        const on = cur.l[l] === '1'; const ln = el('line', { x1, y1, x2, y2, class: 'ln' + (on ? ' on' : '') + (cur.last === l ? ' new' : '') }); svg.append(ln);
        if (!on && ui.canMove) { const hit = el('line', { x1, y1, x2, y2, class: 'hit', tabindex: 0, role: 'button', 'aria-label': `Line ${l + 1}` }); hit.addEventListener('click', () => ui.move(l));
          hit.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ui.move(l); } }); svg.append(hit); } }
      for (let r = 0; r <= N; r++) for (let c = 0; c <= N; c++) svg.append(el('circle', { cx: P + c * G, cy: P + r * G, r: 5.5, class: 'dt' }));
      return h('div', { class: 'db-wrap' }, svg);
    },
    hint: (cur, ui) => ui.pending ? 'You finished a box, so go again.' : 'Your move. Tap a line between two dots.'
  };

  const RULES = { checkers: CK, connect4: C4, dots: DB };
  const LV = ['', 'Easy', 'Medium', 'Hard'];
  Object.assign(KINDS, {
    checkers: { title: 'Checkers', short: 'Checkers', icon: 'checkers', tone: 'wine', pitch: 'Jump, crown and corner each other', make: (a, b) => make('checkers', a, b), row: (g, pid) => rowText('checkers', g, pid), aiCard: () => aiCard('checkers') },
    connect4: { title: 'Connect Four', short: 'Connect Four', icon: 'c4', tone: 'gold', pitch: 'Four in a row wins', make: (a, b) => make('connect4', a, b), row: (g, pid) => rowText('connect4', g, pid), aiCard: () => aiCard('connect4') },
    dots: { title: 'Dots and Boxes', short: 'Dots', icon: 'dots', tone: 'blue', pitch: 'Close a box, go again', make: (a, b) => make('dots', a, b), row: (g, pid) => rowText('dots', g, pid), aiCard: () => aiCard('dots') } });
  function make(kind, a, b) { const players = Math.random() < .5 ? [a, b] : [b, a]; return { kind, players, s: RULES[kind].start(), moves: [], turn: players[0], over: false, created: Date.now() }; }
  function rowText(kind, g, pid) { const i = g.players.indexOf(pid);
    if (kind === 'dots' && g.scores) return `Boxes: you ${g.scores[pid] || 0} · ${nameOf(g.players[1 - i])} ${g.scores[g.players[1 - i]] || 0}`;
    if (g.over) return g.winner === 'draw' ? 'Draw' : g.winner === pid ? 'You won' + (g.reason === 'resignation' ? ' (they resigned)' : '') : 'They won';
    return `You're ${RULES[kind].colors[i]} · ${g.n ? g.n + ' moves in' : 'no moves yet'}`; }
  function aiCard(kind) { const s = LS.get('ai-' + kind, null); const live = s && !s.over;
    return h('button', { class: 'card game', type: 'button', onclick: () => live ? go(kind + '-ai') : aiSetup(kind) }, h('div', { class: 'gi green' }, icon('cpu')),
      h('div', { class: 'meta' }, h('b', {}, 'Play the computer'), h('div', { class: 'small muted' }, live ? `Game in progress · ${LV[s.level]}` : 'Easy, medium or hard, any time')), icon('chev', 'chev')); }
  function aiSetup(kind) { let level = LS.get('ai-level-' + kind, 2), first = 'me';
    openSheet('Play the computer', h('div', { class: 'kick' }, KINDS[kind].title), h('div', { class: 'q' }, 'Play the computer'),
      ...chipRow('Level', [[1, 'Easy'], [2, 'Medium'], [3, 'Hard']], () => level, v => level = v),
      ...chipRow('Who goes first', [['me', 'Me'], ['ai', 'Computer'], ['random', 'Random']], () => first, v => first = v),
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: closeSheet }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => {
        const meFirst = first === 'random' ? Math.random() < .5 : first === 'me'; const pid = linked() ? me().id : 'me'; LS.set('ai-level-' + kind, level);
        const players = meFirst ? [pid, 'ai'] : ['ai', pid]; LS.set('ai-' + kind, { kind, players, s: RULES[kind].start(), moves: [], turn: players[0], level, over: false, created: Date.now() }); closeSheet(); go(kind + '-ai'); } }, 'Start'))); }

  async function turnGame(kind, id) {
    const T = KINDS[kind], RU = RULES[kind];
    if (!id) return lobby(kind);
    const ai = id === 'ai'; const tok = screen(ai ? `${T.short} · Computer` : T.title, false, kind); keyHandler = null;
    const pid = linked() ? me().id : 'me'; let g, ver = 0, RXB = null;
    if (ai) { g = LS.get('ai-' + kind, null); if (!g) { lobby(kind); aiSetup(kind); return; } }
    else {
      view.append(h('div', { class: 'sk', style: 'height:44px;margin:6px 0' }), h('div', { class: 'sk', style: 'aspect-ratio:1;border-radius:10px' }));
      try { const S = await api('game', { id }); g = S.game; ver = S.version || 0; RXB = HOOK.reactBar(id, S, () => g.moves.length); }
      catch (e) { if (tok !== navTok) return; view.replaceChildren(h('div', { class: 'card center' }, icon('info'), h('h2', {}, e.message === 'nogame' ? 'That game isn\'t here' : 'Couldn\'t reach the game'), h('div', { class: 'muted' }, 'Check your connection and try again.'), h('button', { class: 'btn', style: 'margin-top:12px', onclick: () => turnGame(kind, id) }, 'Try again'))); return; }
      if (tok !== navTok) return;
    }
    const meIdx = g.players.indexOf(pid), oppId = g.players[1 - meIdx]; const names = g.players.map(p => p === pid ? 'You' : p === 'ai' ? 'Computer' : nameOf(p));
    if (!ai) setTitle(`${T.short} · ${nameOf(oppId)}`);
    let pending = [], sel = null, sending = false, thinking = false;
    const cur = () => pending.reduce((s, m) => RU.apply(s, m), g.s);
    const overOf = s => g.over ? { w: g.winner === 'draw' ? 'draw' : g.players.indexOf(g.winner), reason: g.reason } : RU.over(s);
    function draw() {
      const s = cur(); const o = overOf(s); const myTurn = !o && s.t === meIdx && !sending && !thinking;
      const canMove = myTurn && (pending.length === 0 || kind === 'dots');
      const ui = { meIdx, canMove, sel, names, pending: pending.length, select: i => { sel = i; draw(); }, move: m => choose(m) };
      const bar = i => { const id2 = g.players[i]; const score = kind === 'dots' ? s.s[i] : kind === 'checkers' ? CK.count(s, i) : null;
        return h('div', { class: 'cbar' + (!o && s.t === i ? ' turn' : '') }, id2 === 'ai' ? h('div', { class: 'av c3', 'aria-hidden': 'true' }, icon('cpu')) : avatar(id2),
          h('div', { class: 'nm' }, h('b', {}, id2 === 'ai' ? `Computer · ${LV[g.level]}` : names[i]), h('span', { class: 'small muted' }, h('i', { class: 'swatch p' + i }), RU.colors[i])),
          score != null ? h('div', { class: 'scr', 'aria-label': kind === 'dots' ? 'Boxes' : 'Pieces left' }, String(score), h('span', { class: 'small muted' }, kind === 'dots' ? ' boxes' : ' left')) : '',
          !o && s.t === i ? h('span', { class: 'pill turn' }, thinking && id2 === 'ai' ? 'Thinking…' : 'To move') : ''); };
      let status;
      if (o) status = h('div', { class: 'hint live' }, o.w === 'draw' ? `Draw: ${o.reason}.` : `${o.w === meIdx ? 'You win' : (g.players[o.w] === 'ai' ? 'The computer wins' : nameOf(g.players[o.w]) + ' wins')}: ${o.reason}.`);
      else if (pending.length && !canMove) status = h('div', { class: 'hint live' }, 'Send it, or undo and try again.');
      else if (myTurn) status = h('div', { class: 'hint' }, RU.hint(s, ui));
      else status = h('div', { class: 'hint' }, ai ? 'The computer is thinking…' : sending ? 'Sending…' : `Waiting on ${nameOf(oppId)}. You'll get a ping when it's your move.`);
      const btns = h('div', { class: 'cbtns' }, pending.length && !ai ? [h('button', { class: 'btn', onclick: () => { pending = []; sel = null; draw(); } }, 'Undo'),
          h('button', { class: 'btn pri', disabled: sending || canMove && !o, onclick: send }, sending ? 'Sending…' : 'Send move')] : [
        ai && !o ? h('button', { class: 'btn', disabled: thinking || !g.moves.length, onclick: takeBack }, 'Take back') : '',
        !o ? h('button', { class: 'btn quiet', onclick: resign }, 'Resign') : '',
        o ? h('button', { class: 'btn pri', onclick: () => ai ? aiSetup(kind) : g.tourney ? go('tourney-' + g.tourney.id) : startGame(kind, oppId) }, ai ? 'New game' : g.tourney ? 'Back to the bracket' : 'Rematch') : '',
        o && !ai ? h('button', { class: 'btn', onclick: () => rateGame(T.title) }, 'Rate it') : '']);
      const tag = g.tourney ? h('div', { class: 'note' }, icon('crown'), 'A match in this week\'s family tournament.') : '';
      view.replaceChildren(tag, bar(1 - meIdx), h('div', { class: 'tb-wrap ' + kind }, RU.board(s, ui)), bar(meIdx), status, btns, RXB || '');
    }
    function choose(m) {
      sel = null;
      if (ai) { g.s = RU.apply(g.s, m); g.moves.push(m); finishLocal(); draw(); if (!RU.over(g.s) && g.s.t !== meIdx) aiTurn(); return; }
      pending.push(m); draw();
    }
    function finishLocal() { const o = RU.over(g.s); g.turn = g.players[g.s.t]; if (o && !g.over) { g.over = true; g.winner = o.w === 'draw' ? 'draw' : g.players[o.w]; g.reason = o.reason;
      logEvent(kind + '-ai', { level: g.level, result: o.w === 'draw' ? 'draw' : o.w === meIdx ? 'win' : 'loss' }); } LS.set('ai-' + kind, g); }
    async function aiTurn() {
      thinking = true; draw(); const t0 = Date.now();
      while (!RU.over(g.s) && g.s.t !== meIdx) { await new Promise(r => setTimeout(r, 30)); const m = RU.ai(g.s, g.level); g.s = RU.apply(g.s, m); g.moves.push(m);
        if (kind === 'dots') { await new Promise(r => setTimeout(r, 350)); if (tok !== navTok) return; draw(); } }
      await new Promise(r => setTimeout(r, Math.max(0, 500 - (Date.now() - t0)))); if (tok !== navTok) return;
      thinking = false; finishLocal(); draw();
    }
    function takeBack() { if (thinking) return; const s0 = RU.start(); let keep = g.moves.slice(); const pop = () => { keep.pop(); };
      // go back to the last time it was my move with nothing of mine undone
      do { pop(); var s = keep.reduce((a, m) => RU.apply(a, m), s0); } while (keep.length && s.t !== meIdx);
      if (s.t !== meIdx) { keep = []; s = s0; } g.moves = keep; g.s = s; g.over = false; g.winner = g.reason = null; finishLocal(); draw(); if (g.s.t !== meIdx) aiTurn(); }
    async function commit(ng, summary, quiet) {
      sending = true; draw();
      try { const r = await api('move', { id: g.id, game: ng, version: ver, summary, quiet }); if (!r.ok) { toast('The game changed. Reloading…'); return turnGame(kind, id); }
        logEvent(kind + '-move', { opp: oppId, n: ng.moves.length, over: ng.over || false }); toast(ng.over ? 'Sent. Game over.' : `Sent. ${nameOf(oppId)}'s move.`); turnGame(kind, id); }
      catch (e) { sending = false; draw(); toast('Couldn\'t send: ' + e.message); }
    }
    function send() {
      if (!pending.length || sending) return; const before = g.s, after = cur(); const ng = JSON.parse(JSON.stringify(g)); ng.s = after; ng.moves = g.moves.concat(pending); ng.turn = g.players[after.t];
      const o = RU.over(after); if (o) { ng.over = true; ng.winner = o.w === 'draw' ? 'draw' : g.players[o.w]; ng.reason = o.reason; }
      if (kind === 'dots') ng.scores = { [g.players[0]]: after.s[0], [g.players[1]]: after.s[1] };
      commit(ng, `${me().name} ${RU.say(before, after, pending)}` + (o ? (o.w === 'draw' ? ' · Draw' : ` · ${o.w === meIdx ? me().name : nameOf(oppId)} wins!`) : ''));
    }
    async function resign() {
      if (!(await confirmSheet('Resign this game?', ai ? 'The computer wins this one.' : `${nameOf(oppId)} wins, and you can start a rematch.`, 'Resign', true))) return;
      if (ai) { g.over = true; g.winner = 'ai'; g.reason = 'resignation'; LS.set('ai-' + kind, g); draw(); return; }
      const ng = JSON.parse(JSON.stringify(g)); ng.over = true; ng.winner = oppId; ng.reason = 'resignation'; commit(ng, `${me().name} resigned`);
    }
    draw();
    if (ai && !RU.over(g.s) && !g.over && g.s.t !== meIdx) aiTurn();
    if (!ai) { const poll = setInterval(async () => { if (document.hidden || pending.length || sending || $('#sheet').classList.contains('show')) return; try { const s2 = await api('game', { id }); if ((s2.version || 0) !== ver) turnGame(kind, id); else if (RXB) RXB.update(s2); } catch (e) {} }, 15000);
      screen.leave.push(() => clearInterval(poll)); }
  }
  Object.keys(RULES).forEach(k => { routes[k] = id => turnGame(k, id); });
  window.DBOARDS = RULES;   // for tests
})();
