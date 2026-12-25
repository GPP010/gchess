// Reglas de ajedrez. Tablero de 64 casillas: 0 = a8, 63 = h1. Blancas en mayúscula.
const Chess = (() => {
  const color = p => (p ? (p === p.toUpperCase() ? 'w' : 'b') : null);
  const other = c => (c === 'w' ? 'b' : 'w');
  const KNIGHT = [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
  const DIAG = [[1,1],[1,-1],[-1,1],[-1,-1]];
  const ORTHO = [[1,0],[-1,0],[0,1],[0,-1]];
  const ALL = DIAG.concat(ORTHO);
  const inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

  function initial() {
    return {
      board: ('rnbqkbnr' + 'pppppppp' + '.'.repeat(32) + 'PPPPPPPP' + 'RNBQKBNR')
        .split('').map(x => (x === '.' ? '' : x)),
      turn: 'w', castle: 'KQkq', ep: -1, half: 0,
    };
  }

  function attacked(b, sq, by) {
    const r = sq >> 3, c = sq & 7;
    const is = (rr, cc, t) => {
      if (!inside(rr, cc)) return false;
      const p = b[rr * 8 + cc];
      return p && color(p) === by && p.toLowerCase() === t;
    };
    const pr = by === 'w' ? r + 1 : r - 1;
    if (is(pr, c - 1, 'p') || is(pr, c + 1, 'p')) return true;
    if (KNIGHT.some(([dr, dc]) => is(r + dr, c + dc, 'n'))) return true;
    if (ALL.some(([dr, dc]) => is(r + dr, c + dc, 'k'))) return true;
    for (const [dirs, type] of [[DIAG, 'b'], [ORTHO, 'r']]) {
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (inside(rr, cc)) {
          const p = b[rr * 8 + cc];
          if (p) {
            const t = p.toLowerCase();
            if (color(p) === by && (t === type || t === 'q')) return true;
            break;
          }
          rr += dr; cc += dc;
        }
      }
    }
    return false;
  }

  const inCheck = (s, who = s.turn) =>
    attacked(s.board, s.board.indexOf(who === 'w' ? 'K' : 'k'), other(who));

  function pseudo(s) {
    const b = s.board, me = s.turn, out = [];
    for (let from = 0; from < 64; from++) {
      const p = b[from];
      if (color(p) !== me) continue;
      const t = p.toLowerCase(), r = from >> 3, c = from & 7;
      if (t === 'p') {
        const d = me === 'w' ? -1 : 1, start = me === 'w' ? 6 : 1, last = me === 'w' ? 0 : 7;
        const push = (to, extra) => {
          if (to >> 3 === last) for (const promo of 'qrbn') out.push({ from, to, promo });
          else out.push({ from, to, ...extra });
        };
        const one = from + d * 8;
        if (!b[one]) {
          push(one);
          if (r === start && !b[one + d * 8]) out.push({ from, to: one + d * 8, double: true });
        }
        for (const dc of [-1, 1]) {
          if (!inside(r + d, c + dc)) continue;
          const to = one + dc;
          if (color(b[to]) === other(me)) push(to);
          else if (to === s.ep) out.push({ from, to, enpassant: true });
        }
        continue;
      }
      const dirs = t === 'n' ? KNIGHT : t === 'b' ? DIAG : t === 'r' ? ORTHO : ALL;
      const slides = t === 'b' || t === 'r' || t === 'q';
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (inside(rr, cc)) {
          const to = rr * 8 + cc;
          if (color(b[to]) === me) break;
          out.push({ from, to });
          if (b[to] || !slides) break;
          rr += dr; cc += dc;
        }
      }
      if (t === 'k') {
        const home = me === 'w' ? 60 : 4, foe = other(me), rook = me === 'w' ? 'R' : 'r';
        const [ks, qs] = me === 'w' ? ['K', 'Q'] : ['k', 'q'];
        if (from !== home || attacked(b, home, foe)) continue;
        if (s.castle.includes(ks) && b[home + 3] === rook && !b[home + 1] && !b[home + 2] &&
            !attacked(b, home + 1, foe) && !attacked(b, home + 2, foe))
          out.push({ from, to: home + 2, castle: 'k' });
        if (s.castle.includes(qs) && b[home - 4] === rook && !b[home - 1] && !b[home - 2] && !b[home - 3] &&
            !attacked(b, home - 1, foe) && !attacked(b, home - 2, foe))
          out.push({ from, to: home - 2, castle: 'q' });
      }
    }
    return out;
  }

  function apply(s, m) {
    const b = s.board.slice();
    const p = b[m.from], captured = b[m.to];
    b[m.to] = m.promo ? (s.turn === 'w' ? m.promo.toUpperCase() : m.promo) : p;
    b[m.from] = '';
    if (m.enpassant) b[m.to + (s.turn === 'w' ? 8 : -8)] = '';
    if (m.castle === 'k') { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = ''; }
    if (m.castle === 'q') { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = ''; }
    let castle = s.castle;
    const lose = { 60: 'KQ', 4: 'kq', 63: 'K', 56: 'Q', 7: 'k', 0: 'q' };
    for (const sq of [m.from, m.to])
      for (const ch of lose[sq] || '') castle = castle.replace(ch, '');
    return {
      board: b, turn: other(s.turn), castle,
      ep: m.double ? (m.from + m.to) / 2 : -1,
      half: p.toLowerCase() === 'p' || captured || m.enpassant ? 0 : s.half + 1,
    };
  }

  const moves = s => pseudo(s).filter(m => !inCheck(apply(s, m), s.turn));

  // Clave de posición para la triple repetición.
  const key = s => {
    const ep = s.ep >= 0 && moves(s).some(m => m.enpassant) ? s.ep : -1;
    return s.board.map(x => x || '.').join('') + s.turn + s.castle + ep;
  };

  function deadPosition(b) {
    const rest = [];
    b.forEach((p, i) => { if (p && p.toLowerCase() !== 'k') rest.push([p.toLowerCase(), ((i >> 3) + i) & 1]); });
    if (rest.length === 0) return true;
    if (rest.length === 1) return 'nb'.includes(rest[0][0]);
    return rest.every(([t, sq]) => t === 'b' && sq === rest[0][1]);
  }

  // Rival sencillo: minimax con poda alfa-beta.
  const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  function evaluate(s) {
    let score = 0;
    s.board.forEach((p, i) => {
      if (!p) return;
      const t = p.toLowerCase(), r = i >> 3, c = i & 7;
      const center = 6 - (Math.abs(r - 3.5) + Math.abs(c - 3.5));
      let v = VALUE[t];
      if (t === 'n' || t === 'b') v += center * 6;
      if (t === 'p') v += (color(p) === 'w' ? 6 - r : r - 1) * 8 + center * 2;
      score += color(p) === s.turn ? v : -v;
    });
    return score;
  }

  function search(s, depth, alpha, beta) {
    const list = moves(s);
    if (!list.length) return inCheck(s) ? -100000 - depth : 0;
    if (s.half >= 100) return 0;
    if (depth === 0) return quiet(s, alpha, beta, 4);
    order(s, list);
    for (const m of list) {
      const v = -search(apply(s, m), depth - 1, -beta, -alpha);
      if (v >= beta) return beta;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }

  // Sigue mirando las capturas para no dejar piezas regaladas en el último nivel.
  function quiet(s, alpha, beta, left) {
    const stand = evaluate(s);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (!left) return alpha;
    const caps = moves(s).filter(m => s.board[m.to] || m.promo);
    order(s, caps);
    for (const m of caps) {
      const v = -quiet(apply(s, m), -beta, -alpha, left - 1);
      if (v >= beta) return beta;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }

  function order(s, list) {
    const w = m => (s.board[m.to] ? 10 * VALUE[s.board[m.to].toLowerCase()] - VALUE[s.board[m.from].toLowerCase()] + 1000 : 0) + (m.promo ? VALUE[m.promo] : 0);
    list.sort((a, b) => w(b) - w(a));
  }

  function best(s, depth, seen = []) {
    let bestScore = -Infinity, pick = null;
    for (const m of moves(s)) {
      const next = apply(s, m);
      let v = -search(next, depth - 1, -1e9, 1e9);
      if (seen.includes(key(next))) v = Math.min(v, 0);
      v += Math.random() * (depth === 1 ? 60 : 8);
      if (v > bestScore) { bestScore = v; pick = m; }
    }
    return pick;
  }

  return { initial, moves, apply, inCheck, key, deadPosition, best, color };
})();
if (typeof module !== 'undefined') module.exports = Chess;
