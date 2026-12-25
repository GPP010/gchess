// Reglas y motor de ajedrez. Se usa en la pantalla y en el worker.
// Tablero 0x88: casilla = fila * 16 + columna, con la fila 0 en la octava (a8 = 0).
const Chess = (() => {
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6, BLACK = 8;
  const DOUBLE = 1, EP = 2, CASTLE = 3;
  const KNIGHT = [-33, -31, -18, -14, 14, 18, 31, 33];
  const DIAG = [-17, -15, 15, 17], ORTHO = [-16, -1, 1, 16], ALL = [...DIAG, ...ORTHO];
  const DIRS = [null, null, KNIGHT, DIAG, ORTHO, ALL, ALL];
  const MATE = 30000, INF = 32000;
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -';

  // Valores y tablas por casilla para medio juego y final (tablas PeSTO, de dominio público).
  const MG = [0, 82, 337, 365, 477, 1025, 0], EG = [0, 94, 281, 297, 512, 936, 0];
  const PHASE = [0, 0, 1, 1, 2, 4, 0];
  const T_MG = [null,
    [0,0,0,0,0,0,0,0, 98,134,61,95,68,126,34,-11, -6,7,26,31,65,56,25,-20, -14,13,6,21,23,12,17,-23, -27,-2,-5,12,17,6,10,-25, -26,-4,-4,-10,3,3,33,-12, -35,-1,-20,-23,-15,24,38,-22, 0,0,0,0,0,0,0,0],
    [-167,-89,-34,-49,61,-97,-15,-107, -73,-41,72,36,23,62,7,-17, -47,60,37,65,84,129,73,44, -9,17,19,53,37,69,18,22, -13,4,16,13,28,19,21,-8, -23,-9,12,10,19,17,25,-16, -29,-53,-12,-3,-1,18,-14,-19, -105,-21,-58,-33,-17,-28,-19,-23],
    [-29,4,-82,-37,-25,-42,7,-8, -26,16,-18,-13,30,59,18,-47, -16,37,43,40,35,50,37,-2, -4,5,19,50,37,37,7,-2, -6,13,13,26,34,12,10,4, 0,15,15,15,14,27,18,10, 4,15,16,0,7,21,33,1, -33,-3,-14,-21,-13,-12,-39,-21],
    [32,42,32,51,63,9,31,43, 27,32,58,62,80,67,26,44, -5,19,26,36,17,45,61,16, -24,-11,7,26,24,35,-8,-20, -36,-26,-12,-1,9,-7,6,-23, -45,-25,-16,-17,3,0,-5,-33, -44,-16,-20,-9,-1,11,-6,-71, -19,-13,1,17,16,7,-37,-26],
    [-28,0,29,12,59,44,43,45, -24,-39,-5,1,-16,57,28,54, -13,-17,7,8,29,56,47,57, -27,-27,-16,-16,-1,17,-2,1, -9,-26,-9,-10,-2,-4,3,-3, -14,2,-11,-2,-5,2,14,5, -35,-8,11,2,8,15,-3,1, -1,-18,-9,10,-15,-25,-31,-50],
    [-65,23,16,-15,-56,-34,2,13, 29,-1,-20,-7,-8,-4,-38,-29, -9,24,2,-16,-20,6,22,-22, -17,-20,-12,-27,-30,-25,-14,-36, -49,-1,-27,-39,-46,-44,-33,-51, -14,-14,-22,-46,-44,-30,-15,-27, 1,7,-8,-64,-43,-16,9,8, -15,36,12,-54,8,-28,24,14]];
  const T_EG = [null,
    [0,0,0,0,0,0,0,0, 178,173,158,134,147,132,165,187, 94,100,85,67,56,53,82,84, 32,24,13,5,-2,4,17,17, 13,9,-3,-7,-7,-8,3,-1, 4,7,-6,1,0,-5,-1,-8, 13,8,8,10,13,0,2,-7, 0,0,0,0,0,0,0,0],
    [-58,-38,-13,-28,-31,-27,-63,-99, -25,-8,-25,-2,-9,-25,-24,-52, -24,-20,10,9,-1,-9,-19,-41, -17,3,22,22,22,11,8,-18, -18,-6,16,25,16,17,4,-18, -23,-3,-1,15,10,-3,-20,-22, -42,-20,-10,-5,-2,-20,-23,-44, -29,-51,-23,-15,-22,-18,-50,-64],
    [-14,-21,-11,-8,-7,-9,-17,-24, -8,-4,7,-12,-3,-13,-4,-14, 2,-8,0,-1,-2,6,0,4, -3,9,12,9,14,10,3,2, -6,3,13,19,7,10,-3,-9, -12,-3,8,10,13,3,-7,-15, -14,-18,-7,-1,4,-9,-15,-27, -23,-9,-23,-5,-9,-16,-5,-17],
    [13,10,18,15,12,12,8,5, 11,13,13,11,-3,3,8,3, 7,7,7,5,4,-3,-5,-3, 4,3,13,1,2,1,-1,2, 3,5,8,4,-5,-6,-8,-11, -4,0,-5,-1,-7,-12,-8,-16, -6,-6,0,2,-9,-9,-11,-3, -9,2,3,-1,-5,-13,4,-20],
    [-9,22,22,27,27,19,10,20, -17,20,32,41,58,25,30,0, -20,6,9,49,47,35,19,9, 3,22,24,45,57,40,57,36, -18,28,19,47,31,34,39,23, -16,-27,15,6,9,17,10,5, -22,-23,-30,-16,-16,-23,-36,-32, -33,-28,-22,-43,-5,-32,-20,-41],
    [-74,-35,-18,-18,-11,15,4,-17, -12,17,14,17,17,38,23,11, 10,17,23,15,20,45,44,13, -8,22,24,27,26,33,26,3, -18,-4,21,24,27,23,9,-11, -19,-3,11,21,23,16,7,-9, -27,-11,4,13,14,4,-5,-17, -53,-34,-21,-11,-28,-14,-24,-43]];

  // Aportación de cada pieza en cada casilla, positiva para blancas.
  const MGV = new Int32Array(16 * 128), EGV = new Int32Array(16 * 128);
  const ZL = new Int32Array(16 * 128), ZH = new Int32Array(16 * 128);
  let seed = 20261225;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  for (let t = P; t <= K; t++) for (let i = 0; i < 64; i++) {
    const w = t << 7 | (i >> 3) << 4 | (i & 7), b = (t | BLACK) << 7 | (i >> 3) << 4 | (i & 7);
    MGV[w] = MG[t] + T_MG[t][i]; EGV[w] = EG[t] + T_EG[t][i];
    MGV[b] = -(MG[t] + T_MG[t][i ^ 56]); EGV[b] = -(EG[t] + T_EG[t][i ^ 56]);
    ZL[w] = rnd(); ZH[w] = rnd(); ZL[b] = rnd(); ZH[b] = rnd();
  }
  const list = n => Int32Array.from({ length: n }, rnd);
  const CL = list(16), CH = list(16), EL = list(8), EH = list(8), SL = rnd(), SH = rnd();
  const CASTLE_MASK = new Uint8Array(128).fill(15);
  CASTLE_MASK[0x74] = 12; CASTLE_MASK[0x77] = 14; CASTLE_MASK[0x70] = 13;
  CASTLE_MASK[0x04] = 3; CASTLE_MASK[0x07] = 11; CASTLE_MASK[0x00] = 7;

  const from = m => m & 127, to = m => m >> 7 & 127, promo = m => m >> 14 & 7, flag = m => m >> 17;
  const sq64 = s => (s >> 4) * 8 + (s & 7);
  const name = s => 'abcdefgh'[s & 7] + (8 - (s >> 4));
  const uci = m => name(from(m)) + name(to(m)) + (promo(m) ? ' nbrq'[promo(m) - 1] : '');

  class Position {
    constructor(fen = START) {
      this.b = new Uint8Array(128);
      this.n = 0;
      this.st = Array.from({ length: 10 }, () => new Int32Array(2048));
      this.king = [0, 0];
      this.lo = this.hi = this.mg = this.eg = this.phase = 0;
      const [rows, side, castle, ep, half] = fen.split(' ');
      let r = 0, c = 0;
      for (const ch of rows) {
        if (ch === '/') { r++; c = 0; } else if (ch > '0' && ch < '9') c += +ch;
        else { this.put(r << 4 | c, 'pnbrqk'.indexOf(ch.toLowerCase()) + 1 | (ch === ch.toLowerCase() ? BLACK : 0)); c++; }
      }
      this.side = side === 'w' ? 0 : BLACK;
      this.castle = [...'KQkq'].reduce((a, ch, i) => a | (castle.includes(ch) ? 1 << i : 0), 0);
      this.ep = ep && ep !== '-' ? 8 - +ep[1] << 4 | 'abcdefgh'.indexOf(ep[0]) : -1;
      this.half = +half || 0;
      if (this.side) { this.lo ^= SL; this.hi ^= SH; }
      this.lo ^= CL[this.castle]; this.hi ^= CH[this.castle];
      if (this.ep >= 0) { this.lo ^= EL[this.ep & 7]; this.hi ^= EH[this.ep & 7]; }
    }
    put(s, p) {
      const k = p << 7 | s;
      this.b[s] = p; this.lo ^= ZL[k]; this.hi ^= ZH[k];
      this.mg += MGV[k]; this.eg += EGV[k]; this.phase += PHASE[p & 7];
      if ((p & 7) === K) this.king[p >> 3] = s;
    }
    take(s) {
      const p = this.b[s], k = p << 7 | s;
      this.b[s] = 0; this.lo ^= ZL[k]; this.hi ^= ZH[k];
      this.mg -= MGV[k]; this.eg -= EGV[k]; this.phase -= PHASE[p & 7];
      return p;
    }
    attacked(s, by) {
      const b = this.b, d = by ? -16 : 16;
      let t = s + d - 1; if (!(t & 0x88) && b[t] === (P | by)) return true;
      t = s + d + 1; if (!(t & 0x88) && b[t] === (P | by)) return true;
      for (let i = 0; i < 8; i++) { t = s + KNIGHT[i]; if (!(t & 0x88) && b[t] === (N | by)) return true; }
      for (let i = 0; i < 8; i++) {
        const dir = ALL[i], slider = i < 4 ? B : R;
        t = s + dir;
        if (!(t & 0x88) && b[t] === (K | by)) return true;
        while (!(t & 0x88)) {
          const p = b[t];
          if (p) { if (p === (slider | by) || p === (Q | by)) return true; break; }
          t += dir;
        }
      }
      return false;
    }
    inCheck() { return this.attacked(this.king[this.side >> 3], this.side ^ BLACK); }

    gen(caps = false) {
      const b = this.b, me = this.side, foe = me ^ BLACK, out = [];
      for (let s = 0; s < 120; s++) {
        if (s & 0x88) { s += 7; continue; }
        const p = b[s];
        if (!p || (p & BLACK) !== me) continue;
        const t = p & 7;
        if (t === P) {
          const d = me ? 16 : -16, row = s >> 4, last = row === (me ? 6 : 1);
          let to = s + d;
          if (!b[to]) {
            if (last) for (let q = Q; q >= (caps ? Q : N); q--) out.push(s | to << 7 | q << 14);
            else if (!caps) {
              out.push(s | to << 7);
              if (row === (me ? 1 : 6) && !b[to + d]) out.push(s | to + d << 7 | DOUBLE << 17);
            }
          }
          for (let k = -1; k < 2; k += 2) {
            to = s + d + k;
            if (to & 0x88) continue;
            if (b[to] && (b[to] & BLACK) === foe) {
              if (last) for (let q = Q; q >= N; q--) out.push(s | to << 7 | q << 14);
              else out.push(s | to << 7);
            } else if (to === this.ep) out.push(s | to << 7 | EP << 17);
          }
          continue;
        }
        const dirs = DIRS[t], slide = t > N && t < K;
        for (let i = 0; i < dirs.length; i++) {
          let to = s + dirs[i];
          while (!(to & 0x88)) {
            const x = b[to];
            if (x) { if ((x & BLACK) === foe) out.push(s | to << 7); break; }
            if (!caps) out.push(s | to << 7);
            if (!slide) break;
            to += dirs[i];
          }
        }
        if (t === K && !caps) {
          const rights = this.castle >> (me ? 2 : 0) & 3;
          if (rights && !this.attacked(s, foe)) {
            if (rights & 1 && !b[s + 1] && !b[s + 2] && !this.attacked(s + 1, foe)) out.push(s | s + 2 << 7 | CASTLE << 17);
            if (rights & 2 && !b[s - 1] && !b[s - 2] && !b[s - 3] && !this.attacked(s - 1, foe)) out.push(s | s - 2 << 7 | CASTLE << 17);
          }
        }
      }
      return out;
    }

    // Devuelve false (y deja el movimiento hecho) si el rey propio queda en jaque.
    make(m) {
      const f = m & 127, t = m >> 7 & 127, pr = m >> 14 & 7, fl = m >> 17, me = this.side, n = this.n++, st = this.st;
      st[0][n] = m; st[2][n] = this.castle; st[3][n] = this.ep; st[4][n] = this.half;
      st[5][n] = this.lo; st[6][n] = this.hi; st[7][n] = this.mg; st[8][n] = this.eg; st[9][n] = this.phase;
      if (this.ep >= 0) { this.lo ^= EL[this.ep & 7]; this.hi ^= EH[this.ep & 7]; }
      const cap = fl === EP ? this.take(t + (me ? -16 : 16)) : this.b[t] ? this.take(t) : 0;
      st[1][n] = cap;
      const p = this.take(f);
      this.put(t, pr ? pr | me : p);
      if (fl === CASTLE) { if (t > f) this.put(t - 1, this.take(t + 1)); else this.put(t + 1, this.take(t - 2)); }
      this.ep = -1;
      if (fl === DOUBLE) {
        // Solo cuenta si un peón rival puede capturar al paso; así las repeticiones se comparan bien.
        const foe = P | me ^ BLACK;
        if (!(t - 1 & 0x88) && this.b[t - 1] === foe || !(t + 1 & 0x88) && this.b[t + 1] === foe) {
          this.ep = f + t >> 1; this.lo ^= EL[t & 7]; this.hi ^= EH[t & 7];
        }
      }
      const c = this.castle & CASTLE_MASK[f] & CASTLE_MASK[t];
      if (c !== this.castle) { this.lo ^= CL[this.castle] ^ CL[c]; this.hi ^= CH[this.castle] ^ CH[c]; this.castle = c; }
      this.half = cap || (p & 7) === P ? 0 : this.half + 1;
      this.side ^= BLACK; this.lo ^= SL; this.hi ^= SH;
      return !this.attacked(this.king[me >> 3], this.side);
    }
    unmake() {
      const n = --this.n, st = this.st, m = st[0][n], f = m & 127, t = m >> 7 & 127, fl = m >> 17, cap = st[1][n], b = this.b;
      this.side ^= BLACK;
      const me = this.side;
      b[f] = m >> 14 & 7 ? P | me : b[t];
      b[t] = 0;
      if (fl === EP) b[t + (me ? -16 : 16)] = cap; else b[t] = cap;
      if (fl === CASTLE) { if (t > f) { b[t + 1] = b[t - 1]; b[t - 1] = 0; } else { b[t - 2] = b[t + 1]; b[t + 1] = 0; } }
      if ((b[f] & 7) === K) this.king[me >> 3] = f;
      this.castle = st[2][n]; this.ep = st[3][n]; this.half = st[4][n];
      this.lo = st[5][n]; this.hi = st[6][n]; this.mg = st[7][n]; this.eg = st[8][n]; this.phase = st[9][n];
    }
    makeNull() {
      const n = this.n++, st = this.st;
      st[0][n] = 0; st[1][n] = 0; st[2][n] = this.castle; st[3][n] = this.ep; st[4][n] = this.half;
      st[5][n] = this.lo; st[6][n] = this.hi; st[7][n] = this.mg; st[8][n] = this.eg; st[9][n] = this.phase;
      if (this.ep >= 0) { this.lo ^= EL[this.ep & 7]; this.hi ^= EH[this.ep & 7]; this.ep = -1; }
      this.half = 0; this.side ^= BLACK; this.lo ^= SL; this.hi ^= SH;
    }
    unmakeNull() {
      const n = --this.n, st = this.st;
      this.side ^= BLACK; this.ep = st[3][n]; this.half = st[4][n]; this.lo = st[5][n]; this.hi = st[6][n];
    }
    legal() { return this.gen().filter(m => { const ok = this.make(m); this.unmake(); return ok; }); }
    repeats() {
      let count = 0;
      for (let i = this.n - 2, end = Math.max(0, this.n - this.half); i >= end; i -= 2)
        if (this.st[5][i] === this.lo && this.st[6][i] === this.hi) count++;
      return count;
    }
    // Material con el que nadie puede dar mate.
    dead() {
      let minors = 0, colors = 0, knights = 0;
      for (let s = 0; s < 120; s++) {
        if (s & 0x88) { s += 7; continue; }
        const t = this.b[s] & 7;
        if (t === P || t === R || t === Q) return false;
        if (t === N) { knights++; minors++; }
        if (t === B) { minors++; colors |= (s >> 4) + s & 1 ? 1 : 2; }
      }
      return minors < 2 || !knights && colors !== 3;
    }
    // ¿Le queda a este bando algo más que el rey? (para la caída de bandera)
    bare(color) { return !this.b.some(p => p && (p & BLACK) === color && (p & 7) !== K); }
    result() {
      if (!this.legal().length) return this.inCheck() ? { winner: this.side ? 'w' : 'b', reason: 'mate' } : { winner: null, reason: 'ahogado' };
      if (this.dead()) return { winner: null, reason: 'material' };
      if (this.half >= 100) return { winner: null, reason: '50' };
      if (this.repeats() >= 2) return { winner: null, reason: 'repeticion' };
      return null;
    }
    san(m, letters = 'CATDR') {
      const f = from(m), t = to(m), p = this.b[f] & 7;
      let s = '';
      if (flag(m) === CASTLE) s = t > f ? 'O-O' : 'O-O-O';
      else {
        const cap = this.b[t] || flag(m) === EP;
        if (p === P) s = cap ? name(f)[0] : '';
        else {
          s = letters[p - 2];
          const same = this.legal().filter(x => to(x) === t && from(x) !== f && this.b[from(x)] === this.b[f]);
          if (same.length) {
            if (!same.some(x => (from(x) & 7) === (f & 7))) s += name(f)[0];
            else if (!same.some(x => from(x) >> 4 === f >> 4)) s += name(f)[1];
            else s += name(f);
          }
        }
        s += (cap ? 'x' : '') + name(t) + (promo(m) ? '=' + letters[promo(m) - 2] : '');
      }
      this.make(m);
      if (this.inCheck()) s += this.legal().length ? '+' : '#';
      this.unmake();
      return s;
    }

    evaluate() {
      const b = this.b, ph = Math.min(this.phase, 24);
      let mg = this.mg, eg = this.eg, wb = 0, bb = 0, pieces = 0;
      WP.fill(0); BP.fill(0); WMAX.fill(-1); BMIN.fill(8);
      // Peones por columna: cuántos hay y cuál es el más retrasado de cada bando.
      for (let s = 16; s < 112; s++) {
        if (s & 0x88) { s += 7; continue; }
        const f = (s & 7) + 1, r = s >> 4;
        if (b[s] === P) { WP[f]++; if (r > WMAX[f]) WMAX[f] = r; }
        else if (b[s] === (P | BLACK)) { BP[f]++; if (r < BMIN[f]) BMIN[f] = r; }
      }
      for (let s = 0; s < 120; s++) {
        if (s & 0x88) { s += 7; continue; }
        const p = b[s];
        if (!p) continue;
        const t = p & 7, f = (s & 7) + 1, r = s >> 4;
        if (t !== K) pieces += p & BLACK ? 1 : 100;
        if (p === P) {
          if (!WP[f - 1] && !WP[f + 1]) { mg -= 12; eg -= 14; }
          if (WP[f] > 1) { mg -= 5; eg -= 12; }
          if (BMIN[f - 1] >= r && BMIN[f] >= r && BMIN[f + 1] >= r) { mg += PASSED[7 - r] >> 1; eg += PASSED[7 - r]; }
        } else if (p === (P | BLACK)) {
          if (!BP[f - 1] && !BP[f + 1]) { mg += 12; eg += 14; }
          if (BP[f] > 1) { mg += 5; eg += 12; }
          if (WMAX[f - 1] <= r && WMAX[f] <= r && WMAX[f + 1] <= r) { mg -= PASSED[r] >> 1; eg -= PASSED[r]; }
        } else if (t === B || t === R) {
          const sg = p & BLACK ? -1 : 1, dirs = DIRS[t];
          let mob = 0;
          for (let i = 0; i < 4; i++) for (let x = s + dirs[i]; !(x & 0x88); x += dirs[i]) { mob++; if (b[x]) break; }
          if (t === B) { if (sg > 0) wb++; else bb++; mg += sg * (mob - 6) * 4; eg += sg * (mob - 6) * 4; }
          else {
            mg += sg * (mob - 6) * 2; eg += sg * (mob - 6) * 4;
            const own = sg > 0 ? WP : BP, foe = sg > 0 ? BP : WP;
            if (!own[f]) mg += sg * (foe[f] ? 12 : 28);
          }
        } else if (t === K && ph > 8) {
          // Escudo de peones delante del rey.
          const sg = p & BLACK ? -1 : 1, own = P | p & BLACK;
          for (let k = -1; k < 2; k++) {
            const a = s - 16 * sg + k, c = a - 16 * sg;
            if (a & 0x88) continue;
            if (b[a] === own) mg += sg * 12; else if (!(c & 0x88) && b[c] === own) mg += sg * 6;
            else if (!(sg > 0 ? WP : BP)[(a & 7) + 1]) mg -= sg * 14;
          }
        }
      }
      if (wb > 1) { mg += 25; eg += 45; }
      if (bb > 1) { mg -= 25; eg -= 45; }
      let v = (mg * ph + eg * (24 - ph)) / 24;
      // Final contra rey solo: llevarlo al borde y acercar el rey propio.
      if (pieces && (pieces < 100 || pieces % 100 === 0)) {
        const win = pieces >= 100 ? 1 : -1, a = this.king[0], c = this.king[1], lose = win > 0 ? c : a;
        const edge = Math.abs((lose >> 4) - 3.5) + Math.abs((lose & 7) - 3.5);
        const dist = Math.abs((a >> 4) - (c >> 4)) + Math.abs((a & 7) - (c & 7));
        v += win * (edge * 20 + (14 - dist) * 10);
      }
      return (this.side ? -v : v) + 10 | 0;
    }
  }
  const WP = new Int32Array(10), BP = new Int32Array(10), WMAX = new Int32Array(10), BMIN = new Int32Array(10);
  const PASSED = [0, 5, 10, 20, 35, 60, 90, 0];

  // ---------- Búsqueda ----------
  const BITS = 18, SIZE = 1 << BITS;
  const tLo = new Int32Array(SIZE), tHi = new Int32Array(SIZE), tMove = new Int32Array(SIZE);
  const tScore = new Int16Array(SIZE), tInfo = new Uint8Array(SIZE); // profundidad << 2 | tipo
  const history = new Int32Array(16 * 128), killers = new Int32Array(256);
  const VAL = [0, 100, 320, 330, 500, 900, 2000];
  const STOP = Symbol('stop');
  let pos, nodes, deadline;

  function tick() { if ((++nodes & 1023) === 0 && Date.now() > deadline) throw STOP; }

  function scoreMoves(moves, hash, ply) {
    const s = new Int32Array(moves.length), b = pos.b;
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i], cap = b[m >> 7 & 127] & 7, pr = m >> 14 & 7;
      s[i] = m === hash ? 1e9 : cap || pr ? 1e8 + (VAL[cap] + VAL[pr]) * 16 - VAL[b[m & 127] & 7]
        : m >> 17 === EP ? 1e8 + 1500 : m === killers[ply * 2] ? 9e7 : m === killers[ply * 2 + 1] ? 8e7
        : history[b[m & 127] << 7 | m >> 7 & 127];
    }
    return s;
  }
  function pick(moves, s, i) {
    let k = i;
    for (let j = i + 1; j < moves.length; j++) if (s[j] > s[k]) k = j;
    const m = moves[k], v = s[k];
    moves[k] = moves[i]; s[k] = s[i]; moves[i] = m; s[i] = v;
    return m;
  }

  function quiesce(alpha, beta, ply) {
    tick();
    const check = ply < 60 && pos.inCheck();
    let best = -INF;
    if (!check) {
      best = pos.evaluate();
      if (best >= beta) return best;
      if (best > alpha) alpha = best;
    }
    const stand = best, moves = pos.gen(!check), s = scoreMoves(moves, 0, Math.min(ply, 127));
    let any = false;
    for (let i = 0; i < moves.length; i++) {
      const m = pick(moves, s, i);
      if (!check && !(m >> 14 & 7) && stand + VAL[pos.b[m >> 7 & 127] & 7] + 200 < alpha) continue;
      if (!pos.make(m)) { pos.unmake(); continue; }
      any = true;
      const v = -quiesce(-beta, -alpha, ply + 1);
      pos.unmake();
      if (v > best) { best = v; if (v > alpha) { alpha = v; if (v >= beta) break; } }
    }
    return check && !any ? -MATE + ply : best;
  }

  function search(depth, alpha, beta, ply, canNull) {
    if (ply && (pos.half >= 100 || pos.repeats() || pos.phase < 3 && pos.dead())) return 0;
    const check = pos.inCheck();
    if (check) depth++;
    if (depth <= 0 || ply > 100) return quiesce(alpha, beta, ply);
    tick();
    const pv = beta - alpha > 1, slot = pos.lo & SIZE - 1;
    let hash = 0;
    if (tLo[slot] === pos.lo && tHi[slot] === pos.hi) {
      hash = tMove[slot];
      let v = tScore[slot];
      const kind = tInfo[slot] & 3;
      if (v > MATE - 500) v -= ply; else if (v < -MATE + 500) v += ply;
      if (!pv && tInfo[slot] >> 2 >= depth && (kind === 3 || kind === 1 && v >= beta || kind === 2 && v <= alpha)) return v;
    }
    if (!pv && !check) {
      const e = pos.evaluate();
      if (depth < 4 && e - 110 * depth >= beta && beta > -MATE + 500) return e;
      const own = pos.phase > 4;
      if (canNull && depth > 2 && own && e >= beta) {
        pos.makeNull();
        const v = -search(depth - 3 - (depth / 5 | 0), -beta, -beta + 1, ply + 1, false);
        pos.unmakeNull();
        if (v >= beta) return v > MATE - 500 ? beta : v;
      }
    }
    const moves = pos.gen(), s = scoreMoves(moves, hash, ply), start = alpha;
    let best = -INF, bestMove = 0, count = 0;
    for (let i = 0; i < moves.length; i++) {
      const m = pick(moves, s, i), quiet = s[i] < 1e8, piece = pos.b[m & 127];
      if (!pos.make(m)) { pos.unmake(); continue; }
      count++;
      let v;
      if (count === 1) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      else {
        let red = 0;
        if (depth > 2 && count > 3 && quiet && !check) red = Math.min(depth - 2, 1 + (count > 10 ? 1 : 0) + (depth > 6 ? 1 : 0));
        v = -search(depth - 1 - red, -alpha - 1, -alpha, ply + 1, true);
        if (red && v > alpha) v = -search(depth - 1, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && v < beta) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      }
      pos.unmake();
      if (v > best) {
        best = v; bestMove = m;
        if (v > alpha) alpha = v;
        if (v >= beta) {
          if (quiet) {
            if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; }
            const h = piece << 7 | m >> 7 & 127;
            history[h] += depth * depth;
            if (history[h] > 5e7) for (let j = 0; j < history.length; j++) history[j] >>= 1;
          }
          break;
        }
      }
    }
    if (!count) return check ? -MATE + ply : 0;
    tLo[slot] = pos.lo; tHi[slot] = pos.hi; tMove[slot] = bestMove;
    tScore[slot] = best > MATE - 500 ? best + ply : best < -MATE + 500 ? best - ply : best;
    tInfo[slot] = Math.min(depth, 63) << 2 | (best >= beta ? 1 : best > start ? 3 : 2);
    return best;
  }

  function begin(p, ms) { pos = p; nodes = 0; deadline = Date.now() + ms; history.fill(0); killers.fill(0); }

  // Mejor jugada profundizando hasta agotar profundidad o tiempo.
  function think(p, { depth = 64, time = 1000 } = {}) {
    begin(p, time);
    const moves = p.legal(), root = p.n, t0 = Date.now();
    let best = moves[0] || 0, score = 0, reached = 0;
    if (!best) return { move: 0, score: p.inCheck() ? -MATE : 0, depth: 0, nodes };
    try {
      for (let d = 1; d <= depth; d++) {
        let alpha = -INF, bm = 0;
        for (const m of moves) {
          p.make(m);
          let v;
          if (!bm) v = -search(d - 1, -INF, INF, 1, true);
          else {
            v = -search(d - 1, -alpha - 1, -alpha, 1, true);
            if (v > alpha) v = -search(d - 1, -INF, -alpha, 1, true);
          }
          p.unmake();
          if (v > alpha) { alpha = v; bm = m; if (d > 1 || !best) { best = m; score = v; } }
        }
        best = bm; score = alpha; reached = d;
        moves.splice(moves.indexOf(bm), 1); moves.unshift(bm);
        if (Math.abs(score) > MATE - 500 && MATE - Math.abs(score) <= d) break;
        if (Date.now() - t0 > time * .55) break;
      }
    } catch (e) { if (e !== STOP) throw e; while (p.n > root) p.unmake(); }
    return { move: best, score, depth: reached, nodes };
  }

  // Niveles. "noise" es el error típico (en centésimas de peón) con que el rival valora cada
  // jugada, y "blind" la probabilidad de no mirar la respuesta a una jugada.
  const LEVELS = [
    { elo: 400, name: 'Primeros pasos', depth: 1, noise: 150, blind: .55 },
    { elo: 600, name: 'Principiante', depth: 1, noise: 110, blind: .3 },
    { elo: 800, name: 'Aprendiz', depth: 1, noise: 80, blind: .15 },
    { elo: 1000, name: 'Aficionado', depth: 1, noise: 55, blind: .06 },
    { elo: 1200, name: 'Jugador casual', depth: 2, noise: 80, blind: .03 },
    { elo: 1400, name: 'Jugador de club', depth: 2, noise: 52, blind: .01 },
    { elo: 1600, name: 'Club avanzado', depth: 3, noise: 52, blind: 0 },
    { elo: 1800, name: 'Experto', depth: 4, noise: 44, blind: 0 },
    { elo: 2000, name: 'Candidato a maestro', depth: 5, noise: 32, blind: 0 },
    { elo: 2200, name: 'Máximo', depth: 64, noise: 0, blind: 0 },
  ];
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

  function play(p, level, time = 1200) {
    if (!level.noise) return think(p, { time }).move;
    begin(p, 4000);
    const root = p.n;
    let best = 0, top = -Infinity;
    const moves = p.legal();
    try {
      for (const m of moves) {
        p.make(m);
        let v = Math.random() < level.blind
          ? (p.legal().length ? -p.evaluate() : p.inCheck() ? MATE : 0)
          : -search(level.depth - 1, -INF, INF, 1, true);
        p.unmake();
        v = Math.max(-2500, Math.min(2500, v)) + gauss() * level.noise;
        if (v > top) { top = v; best = m; }
      }
    } catch (e) { if (e !== STOP) throw e; while (p.n > root) p.unmake(); }
    return best || moves[0];
  }

  return { Position, think, play, LEVELS, MATE, BLACK, CASTLE, EP, from, to, promo, flag, sq64, name, uci };
})();
if (typeof module !== 'undefined') module.exports = Chess;
