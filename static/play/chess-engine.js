/* Daycrest Chess engine: full rules (castling, en passant, promotion, check, mate, stalemate, 50-move,
   threefold repetition, insufficient material), SAN, FEN, and a small alpha-beta computer opponent.
   Squares: 0..63, index = row*8 + file, row 0 is rank 8 (black's back rank), file 0 is the a-file. */
(function (root) {
  'use strict';
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const FILES = 'abcdefgh';
  const sqName = s => FILES[s & 7] + (8 - (s >> 3));
  const sqIdx = n => (8 - +n[1]) * 8 + FILES.indexOf(n[0]);
  const col = p => p && p[0];
  const typ = p => p && p[1];
  const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const KG = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]], ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  function parseFen(fen) {
    const [pl, turn, castle, ep, half, full] = fen.trim().split(/\s+/);
    const b = Array(64).fill(null); let i = 0;
    for (const ch of pl) {
      if (ch === '/') continue;
      if (/\d/.test(ch)) { i += +ch; continue; }
      b[i++] = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase();
    }
    return { b, turn: turn || 'w', castle: castle && castle !== '-' ? castle : '', ep: ep && ep !== '-' ? sqIdx(ep) : -1, half: +half || 0, full: +full || 1 };
  }
  function toFen(s) {
    let out = '';
    for (let r = 0; r < 8; r++) { let e = 0;
      for (let f = 0; f < 8; f++) { const p = s.b[r * 8 + f]; if (!p) { e++; continue; } if (e) { out += e; e = 0; } out += p[0] === 'w' ? p[1] : p[1].toLowerCase(); }
      if (e) out += e; if (r < 7) out += '/'; }
    return `${out} ${s.turn} ${s.castle || '-'} ${s.ep >= 0 ? sqName(s.ep) : '-'} ${s.half} ${s.full}`;
  }
  const posKey = s => toFen(s).split(' ').slice(0, 4).join(' ');
  const clone = s => ({ b: s.b.slice(), turn: s.turn, castle: s.castle, ep: s.ep, half: s.half, full: s.full });

  function attacked(b, sq, by) {   // is square sq attacked by colour `by`?
    const r = sq >> 3, f = sq & 7;
    const at = (rr, ff) => (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) ? b[rr * 8 + ff] : undefined;
    const pr = by === 'w' ? r + 1 : r - 1;   // a white pawn attacks upward (toward row 0)
    for (const df of [-1, 1]) { const p = at(pr, f + df); if (p === by + 'P') return true; }
    for (const [dr, df] of KN) if (at(r + dr, f + df) === by + 'N') return true;
    for (const [dr, df] of KG) if (at(r + dr, f + df) === by + 'K') return true;
    for (const [dirs, kinds] of [[DIAG, 'BQ'], [ORTH, 'RQ']])
      for (const [dr, df] of dirs) { let rr = r + dr, ff = f + df;
        while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) { const p = b[rr * 8 + ff]; if (p) { if (p[0] === by && kinds.includes(p[1])) return true; break; } rr += dr; ff += df; } }
    return false;
  }
  const kingSq = (b, c) => b.indexOf(c + 'K');
  const inCheck = s => attacked(s.b, kingSq(s.b, s.turn), s.turn === 'w' ? 'b' : 'w');

  function pseudo(s) {
    const { b, turn: c } = s, them = c === 'w' ? 'b' : 'w', mv = [];
    const add = (from, to, extra = {}) => mv.push({ from, to, piece: b[from], cap: b[to] || (extra.ep ? them + 'P' : null), ...extra });
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq]; if (!p || p[0] !== c) continue; const r = sq >> 3, f = sq & 7, t = p[1];
      if (t === 'P') {
        const dir = c === 'w' ? -1 : 1, start = c === 'w' ? 6 : 1, last = c === 'w' ? 0 : 7;
        const push = (to) => { if ((to >> 3) === last) for (const pr of 'QRBN') add(sq, to, { promo: pr }); else add(sq, to); };
        const one = sq + dir * 8;
        if (one >= 0 && one < 64 && !b[one]) { push(one); const two = sq + dir * 16; if (r === start && !b[two]) add(sq, two, { double: true }); }
        for (const df of [-1, 1]) { const ff = f + df, rr = r + dir; if (ff < 0 || ff > 7 || rr < 0 || rr > 7) continue; const to = rr * 8 + ff;
          if (b[to] && b[to][0] === them) push(to); else if (to === s.ep) add(sq, to, { ep: true }); }
      } else if (t === 'N' || t === 'K') {
        for (const [dr, df] of (t === 'N' ? KN : KG)) { const rr = r + dr, ff = f + df; if (rr < 0 || rr > 7 || ff < 0 || ff > 7) continue; const to = rr * 8 + ff;
          if (!b[to] || b[to][0] === them) add(sq, to); }
        if (t === 'K') {
          const home = c === 'w' ? 60 : 4; const [K, Q] = c === 'w' ? ['K', 'Q'] : ['k', 'q'];
          if (sq === home && !attacked(b, home, them)) {
            if (s.castle.includes(K) && !b[home + 1] && !b[home + 2] && b[home + 3] === c + 'R' && !attacked(b, home + 1, them) && !attacked(b, home + 2, them)) add(sq, home + 2, { castle: 'K' });
            if (s.castle.includes(Q) && !b[home - 1] && !b[home - 2] && !b[home - 3] && b[home - 4] === c + 'R' && !attacked(b, home - 1, them) && !attacked(b, home - 2, them)) add(sq, home - 2, { castle: 'Q' });
          }
        }
      } else {
        const dirs = t === 'B' ? DIAG : t === 'R' ? ORTH : DIAG.concat(ORTH);
        for (const [dr, df] of dirs) { let rr = r + dr, ff = f + df;
          while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) { const to = rr * 8 + ff; if (b[to]) { if (b[to][0] === them) add(sq, to); break; } add(sq, to); rr += dr; ff += df; } }
      }
    }
    return mv;
  }
  function apply(s, m) {   // returns a new state
    const n = clone(s), b = n.b, c = s.turn;
    b[m.to] = m.promo ? c + m.promo : b[m.from]; b[m.from] = null;
    if (m.ep) b[m.to + (c === 'w' ? 8 : -8)] = null;
    if (m.castle) { const home = c === 'w' ? 60 : 4; if (m.castle === 'K') { b[home + 1] = b[home + 3]; b[home + 3] = null; } else { b[home - 1] = b[home - 4]; b[home - 4] = null; } }
    let cs = n.castle;
    const strip = (sq) => { if (sq === 60) cs = cs.replace(/[KQ]/g, ''); if (sq === 4) cs = cs.replace(/[kq]/g, '');
      if (sq === 63) cs = cs.replace('K', ''); if (sq === 56) cs = cs.replace('Q', ''); if (sq === 7) cs = cs.replace('k', ''); if (sq === 0) cs = cs.replace('q', ''); };
    strip(m.from); strip(m.to); n.castle = cs;
    n.ep = m.double ? (m.from + m.to) / 2 : -1;
    n.half = (m.piece[1] === 'P' || m.cap) ? 0 : s.half + 1;
    if (c === 'b') n.full++; n.turn = c === 'w' ? 'b' : 'w';
    return n;
  }
  function legal(s) { return pseudo(s).filter(m => { const n = apply(s, m); return !attacked(n.b, kingSq(n.b, s.turn), n.turn); }); }

  function san(s, m, all) {
    let out;
    if (m.castle) out = m.castle === 'K' ? 'O-O' : 'O-O-O';
    else {
      const t = m.piece[1];
      if (t === 'P') out = (m.cap ? FILES[m.from & 7] + 'x' : '') + sqName(m.to) + (m.promo ? '=' + m.promo : '');
      else {
        const rivals = all.filter(o => o !== m && o.piece === m.piece && o.to === m.to && o.from !== m.from);
        let dis = '';
        if (rivals.length) { const sameF = rivals.some(o => (o.from & 7) === (m.from & 7)), sameR = rivals.some(o => (o.from >> 3) === (m.from >> 3));
          dis = !sameF ? FILES[m.from & 7] : !sameR ? String(8 - (m.from >> 3)) : sqName(m.from); }
        out = t + dis + (m.cap ? 'x' : '') + sqName(m.to);
      }
    }
    const n = apply(s, m);
    if (inCheck(n)) out += legal(n).length ? '+' : '#';
    return out;
  }
  const uci = m => sqName(m.from) + sqName(m.to) + (m.promo ? m.promo.toLowerCase() : '');

  function insufficient(b) {
    const ps = []; b.forEach((p, i) => { if (p && p[1] !== 'K') ps.push([p, i]); });
    if (!ps.length) return true;
    if (ps.some(([p]) => 'PQR'.includes(p[1]))) return false;
    if (ps.length === 1) return true;   // K+B or K+N vs K
    if (ps.every(([p]) => p[1] === 'B')) { const shade = ps.map(([, i]) => ((i >> 3) + (i & 7)) % 2); return shade.every(x => x === shade[0]); }
    return false;
  }

  /* A game = start FEN + list of UCI moves. replay() rebuilds everything and reports the result. */
  function replay(moves = [], startFen = START) {
    let s = parseFen(startFen); const hist = [], keys = [posKey(s)]; let last = null;
    for (const u of moves) {
      const all = legal(s); const m = all.find(x => uci(x) === u);
      if (!m) throw new Error('illegal move ' + u);
      hist.push({ san: san(s, m, all), uci: u, from: m.from, to: m.to, piece: m.piece, cap: m.cap, color: s.turn });
      s = apply(s, m); keys.push(posKey(s)); last = m;
    }
    const moves2 = legal(s), check = inCheck(s);
    let over = null;
    if (!moves2.length) over = check ? { result: s.turn === 'w' ? '0-1' : '1-0', reason: 'checkmate' } : { result: '1/2-1/2', reason: 'stalemate' };
    else if (insufficient(s.b)) over = { result: '1/2-1/2', reason: 'insufficient material' };
    else if (s.half >= 100) over = { result: '1/2-1/2', reason: 'the 50-move rule' };
    else if (keys.filter(k => k === keys[keys.length - 1]).length >= 3) over = { result: '1/2-1/2', reason: 'threefold repetition' };
    return { state: s, fen: toFen(s), history: hist, legal: moves2, check, over, last };
  }
  function captured(state) {   // material off the board, by colour of the captured piece
    const full = { P: 8, N: 2, B: 2, R: 2, Q: 1 }, out = { w: [], b: [] };
    for (const c of 'wb') for (const t of 'QRBNP') { const n = state.b.filter(p => p === c + t).length; for (let i = n; i < full[t]; i++) out[c].push(t); }
    return out;
  }

  /* ---- computer opponent: alpha-beta with piece-square tables ---- */
  const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
  const PST = {   // from white's point of view, row 0 = rank 8
    P: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    N: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    B: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    R: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    Q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    K: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
    KE: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50]
  };
  function evaluate(s) {   // from the side to move's point of view
    let sc = 0, mat = 0; s.b.forEach(p => { if (p && p[1] !== 'K' && p[1] !== 'P') mat += VAL[p[1]]; });
    const endgame = mat <= 2600;
    for (let i = 0; i < 64; i++) { const p = s.b[i]; if (!p) continue;
      const t = p[1] === 'K' && endgame ? 'KE' : p[1]; const idx = p[0] === 'w' ? i : (7 - (i >> 3)) * 8 + (i & 7);
      const v = VAL[p[1]] + PST[t][idx]; sc += p[0] === 'w' ? v : -v; }
    return s.turn === 'w' ? sc : -sc;
  }
  function order(ms) { return ms.sort((a, b) => ((b.cap ? VAL[b.cap[1]] * 10 - VAL[b.piece[1]] : 0) + (b.promo ? 800 : 0)) - ((a.cap ? VAL[a.cap[1]] * 10 - VAL[a.piece[1]] : 0) + (a.promo ? 800 : 0))); }
  function think(fen, level = 2, recent = []) {
    const root0 = parseFen(fen); let nodes = 0;
    const depth = level <= 1 ? 1 : level === 2 ? 2 : 3;
    function quiesce(s, a, b, d) {
      const stand = evaluate(s); if (stand >= b) return b; if (stand > a) a = stand; if (d <= 0) return a;
      for (const m of order(legal(s).filter(m => m.cap || m.promo))) { nodes++; const v = -quiesce(apply(s, m), -b, -a, d - 1); if (v >= b) return b; if (v > a) a = v; }
      return a;
    }
    function search(s, d, a, b, ply) {
      const ms = legal(s);
      if (!ms.length) return inCheck(s) ? -100000 + ply : 0;
      if (s.half >= 100) return 0;
      if (d === 0) return quiesce(s, a, b, 4);
      for (const m of order(ms)) { nodes++; const v = -search(apply(s, m), d - 1, -b, -a, ply + 1); if (v >= b) return b; if (v > a) a = v; }
      return a;
    }
    const ms = order(legal(root0)); if (!ms.length) return null;
    const scored = [];
    for (const m of ms) { const n = apply(root0, m); let v = -search(n, depth - 1, -1e9, 1e9, 1);
      if (recent.includes(posKey(n))) v -= 30;   // shy away from repeating
      scored.push({ m, v }); }
    scored.sort((a, b) => b.v - a.v);
    let pick = scored[0];
    if (level <= 1) { const ok = scored.filter(x => x.v >= scored[0].v - 120); pick = ok[Math.floor(Math.random() * ok.length)]; }   // easy: often not the best move
    else if (level === 2) { const ok = scored.filter(x => x.v >= scored[0].v - 25); pick = ok[Math.floor(Math.random() * ok.length)]; }
    return { uci: uci(pick.m), score: pick.v, nodes };
  }

  function perft(fen, d) { const s0 = parseFen(fen); const go = (s, d) => { if (d === 0) return 1; let n = 0; for (const m of legal(s)) n += go(apply(s, m), d - 1); return n; }; return go(s0, d); }

  root.DChess = { START, parseFen, toFen, legal, apply, replay, uci, sqName, sqIdx, captured, think, perft, posKey, inCheck };
})(typeof window !== 'undefined' ? window : globalThis);
