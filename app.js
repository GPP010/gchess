const { Position, LEVELS, BLACK, MATE } = Chess;
const $ = id => document.getElementById(id);
const el = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e; };
const KEYS = ' pnbrqk';
const REASONS = { mate: 'mate', ahogado: 'stalemate', material: 'material', 50: 'fifty', repeticion: 'repetition', tiempo: 'timeout', rendicion: 'resignation' };

// ---------- Datos guardados ----------
const load = (key, base) => { try { return { ...base, ...JSON.parse(localStorage.getItem(key)) }; } catch { return base; } };
const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
const settings = load('ajedrez-ajustes', { theme: 'nogal', sound: true, vibrate: true, dots: true, coords: true, autoflip: false, lang: '' });
const profile = load('ajedrez-perfil', { rating: 800, w: 0, d: 0, l: 0, curve: [800] });
const setup = load('ajedrez-nueva', { mode: 'bot', color: 'w', clock: '0', level: 2 });
const blank = () => ({ moves: [], mode: 'bot', level: 2, human: 'w', clock: null, times: [0, 0], result: null, assisted: false, flip: false, review: null, change: null });
let game = load('ajedrez-partida', blank());

// ---------- Idioma ----------
// Sin elección guardada se usa el primer idioma del móvil que tengamos; si no, inglés.
const lang = () => (STRINGS[settings.lang] ? settings.lang : (navigator.languages || [navigator.language]).map(l => l.slice(0, 2).toLowerCase()).find(l => STRINGS[l]) || 'en');
const t = (key, vars = {}) => STRINGS[lang()][key].replace(/\{(\w+)\}/g, (_, k) => vars[k]);
const pieceName = type => STRINGS[lang()].pieces[type - 1];
const decimal = text => (lang() === 'en' ? text : text.replace('.', ','));
const san = (p, m) => p.san(m, STRINGS[lang()].san);

let pos = new Position(), sans = [], view = 0, shown = pos;   // shown: posición en pantalla
let selected = -1, arrow = null, waiting = null, request = 0, lastTick = 0, drag = null;

function rebuild() {
  pos = new Position(); sans = [];
  for (const m of game.moves) { sans.push(san(pos, m)); pos.make(m); }
  setView(game.moves.length);
}
function setView(n) {
  view = Math.max(0, Math.min(game.moves.length, n));
  shown = new Position();
  for (let i = 0; i < view; i++) shown.make(game.moves[i]);
  selected = -1; arrow = null;
}
const save = () => store('ajedrez-partida', game);
const turn = () => (pos.side ? 'b' : 'w');
// Cada nivel lleva una pieza como retrato, de peón a rey.
const face = level => PIECES('ppnnbbrrqk'[level], level % 2 ? 'b' : 'w');
const live = () => view === game.moves.length;
const botTurn = () => game.mode === 'bot' && !game.result && turn() !== game.human;
const canMove = () => live() && !game.result && !botTurn();

// ---------- Motor en segundo plano ----------
let worker;
function resetWorker() {
  if (worker) worker.terminate();
  request++; waiting = null;
  worker = new Worker('worker.js');
  worker.onmessage = ({ data }) => { if (data.id === request) handlers[data.type](data); };
}
function ask(type, extra) { waiting = type; worker.postMessage({ id: ++request, type, moves: game.moves, ...extra }); }
const handlers = {
  move({ move }) { waiting = null; if (botTurn()) play(move); },
  hint({ move }) { waiting = null; if (live()) arrow = move; render(); },
  review({ index, move, score }) {
    const r = game.review;
    r.scores[index] = score; r.best[index] = move;
    if (index === game.moves.length) { waiting = null; r.done = true; summarize(r); save(); setView(view); }
    render();
  },
};

function bookMove() {
  if (LEVELS[game.level].elo < 1000) return 0;
  const line = game.moves.map(Chess.uci).join(' ');
  const next = OPENINGS.filter(([, o]) => o.length > line.length && o.startsWith(line) && (!line || o[line.length] === ' '))
    .map(([, o]) => o.slice(line.length).trim().split(' ')[0]);
  const choice = next[Math.random() * next.length | 0];
  return choice ? pos.legal().find(m => Chess.uci(m) === choice) || 0 : 0;
}
function botMove() {
  if (!botTurn() || waiting) return;
  const id = request, book = bookMove(), began = Date.now();
  const left = game.clock ? game.times[turn() === 'w' ? 0 : 1] : Infinity;
  // Una pausa corta hace que la respuesta se siga mejor con la vista.
  waiting = 'move';
  setTimeout(() => {
    if (id !== request || !botTurn()) return;
    if (book) { waiting = null; play(book); } else ask('move', { level: game.level, time: Math.min(1200, left / 30) });
  }, left < 20000 ? 80 : 420);
}

// ---------- Partida ----------
function play(m) {
  const mover = pos.side ? 1 : 0, capture = pos.b[Chess.to(m)] || Chess.flag(m) === Chess.EP;
  if (game.clock) { tick(); if (game.result) return; if (game.moves.length) game.times[mover] += game.clock.inc * 1000; }
  sans.push(san(pos, m)); pos.make(m); game.moves.push(m);
  if (waiting === 'hint') { request++; waiting = null; }
  setView(game.moves.length);
  lastTick = Date.now();
  const end = pos.result();
  if (end) finish(end);
  else sound(pos.inCheck() ? 'check' : capture ? 'capture' : 'move');
  if (settings.autoflip && game.mode === 'two' && !end) game.flip = pos.side === BLACK;
  save(); render(); botMove();
}

function finish(result) {
  if (game.result) return;
  game.result = result;
  request++; waiting = null;
  if (game.mode === 'bot' && !game.assisted && game.moves.length > 1) {
    const s = !result.winner ? .5 : result.winner === game.human ? 1 : 0;
    const total = profile.w + profile.d + profile.l;
    const expected = 1 / (1 + 10 ** ((LEVELS[game.level].elo - profile.rating) / 400));
    const before = profile.rating;
    profile.rating = Math.max(100, Math.round(before + (total < 15 ? 48 : 24) * (s - expected)));
    profile[s === 1 ? 'w' : s ? 'd' : 'l']++;
    profile.curve = [...profile.curve, profile.rating].slice(-60);
    game.change = profile.rating - before;
    store('ajedrez-perfil', profile);
  }
  save(); sound('end');
  setTimeout(() => { if (game.result) showEnd(); }, 700);
}

function newGame(opts) {
  resetWorker();
  const human = opts.color === 'r' ? 'wb'[Math.random() * 2 | 0] : opts.color;
  const [base, inc] = opts.clock.split('+').map(Number);
  game = { ...blank(), mode: opts.mode, level: opts.level, human, flip: opts.mode === 'bot' && human === 'b',
    clock: base ? { base, inc } : null, times: [base * 60000, base * 60000] };
  rebuild(); save(); render(); botMove();
}

// El reloj empieza con la primera jugada y se para en la pantalla de inicio o al cerrar la app.
function tick() {
  const now = Date.now(), gone = now - lastTick;
  lastTick = now;
  if (!game.clock || game.result || !game.moves.length || !$('home').hidden) return;
  const i = pos.side ? 1 : 0;
  game.times[i] -= gone;
  if (game.times[i] <= 0) {
    game.times[i] = 0;
    finish({ winner: pos.bare(pos.side ^ BLACK) ? null : i ? 'w' : 'b', reason: 'tiempo' });
    render();
  } else drawClocks();
}
setInterval(tick, 200);
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

// ---------- Análisis ----------
const winChance = cp => 100 / (1 + Math.exp(-0.00368 * Math.max(-1500, Math.min(1500, cp))));
function summarize(r) {
  r.marks = []; const sum = [0, 0], n = [0, 0];
  game.moves.forEach((m, i) => {
    const sign = i % 2 ? -1 : 1;
    const loss = m === r.best[i] ? 0 : Math.max(0, winChance(sign * r.scores[i]) - winChance(sign * r.scores[i + 1]));
    r.marks[i] = loss > 20 ? '??' : loss > 10 ? '?' : loss > 5 ? '?!' : '';
    sum[i % 2] += Math.max(0, Math.min(100, 103.17 * Math.exp(-0.04354 * loss) - 3.17)); n[i % 2]++;
  });
  r.accuracy = sum.map((s, i) => (n[i] ? Math.round(s / n[i]) : null));
}
function startReview() {
  $('dlg-end').close();
  if (!game.review || !game.review.done) {
    resetWorker();
    game.review = { scores: [], best: [], done: false };
    ask('review', { time: 250 });
  }
  setView(game.moves.length); render();
}

// ---------- Dibujo ----------
const cells = [], pieceEls = new Map();   // casilla 0-63 → { p, node }
const board = $('board');
for (let i = 0; i < 64; i++) {
  const b = el('button', 'sq');
  b.onclick = e => { if (e.detail === 0) tap(+b.dataset.sq); };   // teclado; el dedo va por pointer
  cells.push(b); board.append(b);
}
const arrowBox = el('div'); board.append(arrowBox);
const visual = i => (game.flip ? 63 - i : i);
const to88 = i => i >> 3 << 4 | i & 7;
const place = (node, i) => { const v = visual(i); node.style.transform = `translate(${(v & 7) * 100}%, ${(v >> 3) * 100}%)`; };

function drawPieces() {
  const want = new Map();
  for (let i = 0; i < 64; i++) { const p = shown.b[to88(i)]; if (p) want.set(i, p); }
  const free = [];
  for (const [i, x] of pieceEls) if (want.get(i) !== x.p) { free.push([i, x]); pieceEls.delete(i); }
  for (const [i, p] of want) {
    if (pieceEls.has(i)) { place(pieceEls.get(i).node, i); continue; }
    // Reutiliza la misma pieza de otra casilla para que se vea el movimiento.
    let k = free.findIndex(([, x]) => x.p === p);
    if (k < 0) k = free.findIndex(([, x]) => x.p >> 3 === p >> 3 && ((x.p & 7) === 1 || (p & 7) === 1));
    let node;
    if (k >= 0) node = free.splice(k, 1)[0][1].node;
    else { node = el('div', 'piece'); board.append(node); }
    if (node.dataset.p !== String(p)) { node.dataset.p = p; node.innerHTML = PIECES(KEYS[p & 7], p & BLACK ? 'b' : 'w'); }
    place(node, i); pieceEls.set(i, { p, node });
  }
  for (const [, x] of free) x.node.remove();
}

function drawBoard() {
  const last = view ? game.moves[view - 1] : 0, targets = new Set();
  if (selected >= 0) for (const m of pos.legal()) if (Chess.sq64(Chess.from(m)) === selected) targets.add(Chess.sq64(Chess.to(m)));
  const check = shown.inCheck() ? Chess.sq64(shown.king[shown.side >> 3]) : -1;
  for (let i = 0; i < 64; i++) {
    const c = cells[i], v = visual(i), p = shown.b[to88(i)], name = Chess.name(to88(i));
    c.dataset.sq = i;
    c.style.left = (v & 7) * 12.5 + '%'; c.style.top = (v >> 3) * 12.5 + '%';
    c.className = 'sq c' + v + ((i >> 3) + i & 1 ? ' dark' : '') +
      (last && (Chess.sq64(Chess.from(last)) === i || Chess.sq64(Chess.to(last)) === i) ? ' last' : '') +
      (i === selected ? ' sel' : '') + (i === check ? ' check' : '') +
      (settings.dots && targets.has(i) ? p ? ' dot cap' : ' dot' : '');
    c.innerHTML = settings.coords ? ((v & 7) === 0 ? `<i class="r">${name[1]}</i>` : '') + (v >> 3 === 7 ? `<i class="f">${name[0]}</i>` : '') : '';
    c.setAttribute('aria-label', name + (p ? `, ${t(p & BLACK ? 'sqBlack' : 'sqWhite', { p: pieceName(p & 7) })}` : '') + (targets.has(i) ? `, ${t('legal')}` : ''));
  }
  const best = game.review && game.review.done && view < game.moves.length ? game.review.best[view] : 0;
  const a = arrow || (best && best !== game.moves[view] ? best : 0);
  arrowBox.innerHTML = a ? drawArrow(a) : '';
  drawPieces();
}
function drawArrow(m) {
  const at = s => { const v = visual(Chess.sq64(s)); return [(v & 7) + .5, (v >> 3) + .5]; };
  const [x1, y1] = at(Chess.from(m)), [x2, y2] = at(Chess.to(m)), d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
  const bx = x2 - ux * .42, by = y2 - uy * .42;
  return `<svg id="arrow" viewBox="0 0 8 8"><path d="M${x1} ${y1}L${bx} ${by}" stroke="#2f7d5b" stroke-width=".17" stroke-linecap="round"/><path d="M${x2} ${y2}L${bx - uy * .25} ${by + ux * .25}L${bx + uy * .25} ${by - ux * .25}z" fill="#2f7d5b"/></svg>`;
}

const clockText = ms => {
  if (ms < 10000) return decimal((Math.ceil(ms / 100) / 10).toFixed(1));
  const s = Math.ceil(ms / 1000); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`;
};
function drawClocks() {
  for (const c of document.querySelectorAll('.clock')) {
    const left = game.times[+c.dataset.i]; c.textContent = clockText(left); c.classList.toggle('low', left < 20000);
  }
}
function drawPlayers() {
  const count = [0, 0].map(() => Array(7).fill(0));
  for (const p of shown.b) if (p) count[p >> 3][p & 7]++;
  const worth = c => c[1] + c[2] * 3 + c[3] * 3 + c[4] * 5 + c[5] * 9, diff = worth(count[0]) - worth(count[1]);
  for (const [id, color] of [['top', game.flip ? 0 : 1], ['bottom', game.flip ? 1 : 0]]) {
    const c = 'wb'[color], isBot = game.mode === 'bot' && c !== game.human;
    const name = game.mode === 'two' ? t(color ? 'black' : 'white') : t(isBot ? 'phone' : 'you');
    const elo = game.mode === 'two' ? '' : isBot ? LEVELS[game.level].elo : profile.rating;
    const foe = count[color ^ 1], lead = color ? -diff : diff;
    const taken = [1, 2, 3, 4, 5].map(t => PIECES(KEYS[t], 'wb'[color ^ 1]).repeat(Math.max(0, [0, 8, 2, 2, 2, 1][t] - foe[t]))).join('');
    const acc = game.review && game.review.done && game.review.accuracy[color] !== null ? `<span>${t('precision', { n: t('pct', { n: game.review.accuracy[color] }) })}</span>` : '';
    $(id).className = 'player' + (!game.result && turn() === c ? ' on' : '');
    $(id).innerHTML = `<div class="disc${isBot && waiting === 'move' ? ' busy' : ''}">${isBot ? PIECES('ppnnbbrrqk'[game.level], c) : PIECES('k', c)}</div><div class="who"><b>${name}<span>${elo}</span>${acc}</b><div class="taken">${taken}${lead > 0 ? `<em>+${lead}</em>` : ''}</div></div>` +
      (game.clock ? `<div class="clock" data-i="${color}"></div>` : '');
  }
  drawClocks();
}

function drawMoves() {
  const box = $('moves'), marks = game.review && game.review.marks || [];
  const rows = [];
  sans.forEach((s, i) => {
    const b = el('button', view === i + 1 ? 'cur' : '', s + (marks[i] ? `<small class="${marks[i] === '?!' ? 'meh' : 'bad'}">${marks[i]}</small>` : ''));
    b.onclick = () => { setView(i + 1); render(); };
    if (!(i % 2)) rows.push(el('div', '', `<span>${i / 2 + 1}</span>`));
    rows[rows.length - 1].append(b);
  });
  box.replaceChildren(...rows);
  if (!sans.length) box.append(el('p', '', t('noMoves')));
  const cur = box.querySelector('.cur');
  box.scrollTop = cur ? cur.offsetTop - box.offsetTop - box.clientHeight / 2 + cur.offsetHeight / 2 : 0;
}

function drawReview() {
  const r = game.review, on = !!(r && r.done);
  document.body.classList.toggle('review', on);
  $('evalbar').hidden = $('graph').hidden = !on;
  if (!on) return;
  const s = r.scores[view], w = winChance(s), mate = MATE - Math.abs(s);
  $('evalbar').firstChild.style.transform = `scaleX(${w / 100})`;
  $('evalbar').lastChild.textContent = mate < 500 ? (mate ? t('mateIn', { n: Math.ceil(mate / 2) }) : t('mateShort')) : (s >= 5 ? '+' : '') + decimal((Math.abs(s) < 5 ? 0 : s / 100).toFixed(1));
  const n = Math.max(1, r.scores.length - 1), pts = r.scores.map((v, i) => `${i / n * 100},${100 - winChance(v)}`).join(' ');
  $('graph').innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="${t('graph')}"><polygon points="0,100 ${pts} 100,100" fill="#fbf6ea"/><path d="M0 50H100" stroke="#8a8a80" vector-effect="non-scaling-stroke"/><path d="M${view / n * 100} 0V100" stroke="#e6b450" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`;
}

function opening() {
  const line = game.moves.map(Chess.uci).join(' ') + ' ';
  let best = -1;
  OPENINGS.forEach(([, o], i) => { if (line.startsWith(o + ' ') && (best < 0 || o.length > OPENINGS[best][1].length)) best = i; });
  if (best < 0) return t('app');
  return STRINGS[lang()].openings?.[best] || OPENINGS[best][0];
}
function statusText() {
  if (game.review && !game.review.done) return t('analysing', { n: t('pct', { n: Math.round(game.review.scores.length / (game.moves.length + 1) * 100) }) });
  if (!live()) return t('moveOf', { a: view, b: game.moves.length });
  if (game.result) return outcome();
  if (waiting === 'hint') return t('hinting');
  if (botTurn()) return t('thinking');
  return (pos.inCheck() ? t('check') + ' ' : '') + t(game.mode === 'two' ? (pos.side ? 'blackToMove' : 'whiteToMove') : 'yourTurn');
}
const winnerText = w => t(w === 'w' ? 'whiteWins' : w === 'b' ? 'blackWins' : 'draw');
const outcome = () => winnerText(game.result.winner) + ' · ' + t(REASONS[game.result.reason]);

function render() {
  $('title').textContent = opening(); $('status').textContent = statusText();
  drawBoard(); drawPlayers(); drawMoves(); drawReview();
  $('undo').disabled = !game.moves.length || !!game.result || !!game.clock || game.mode === 'bot' && game.human === 'b' && game.moves.length < 2;
  $('resign').disabled = !!game.result || !game.moves.length;
  $('hint').disabled = game.result ? game.moves.length < 2 || !!(game.review) : !canMove() || !!waiting;
  $('hint').lastChild.textContent = t(game.result ? 'analyse' : 'hint');
  $('prev').disabled = !view; $('next').disabled = live();
}

// ---------- Tocar y arrastrar ----------
function tryMove(target) {
  const options = pos.legal().filter(m => Chess.sq64(Chess.from(m)) === selected && Chess.sq64(Chess.to(m)) === target);
  if (!options.length) return false;
  if (options.length === 1) { play(options[0]); return true; }
  const box = $('dlg-promo').firstElementChild;
  box.replaceChildren(...options.map(m => {
    const b = el('button', '', PIECES(KEYS[Chess.promo(m)], pos.side ? 'b' : 'w'));
    b.setAttribute('aria-label', pieceName(Chess.promo(m)));
    b.onclick = () => { $('dlg-promo').close(); if (canMove()) play(m); };
    return b;
  }));
  $('dlg-promo').showModal();
  return true;
}
const mine = i => { const p = pos.b[to88(i)]; return p && (p & BLACK) === pos.side; };
function tap(i) {
  if (!live()) { setView(game.moves.length); render(); return; }
  if (!canMove()) return;
  if (selected >= 0 && selected !== i && tryMove(i)) return;
  selected = mine(i) && selected !== i ? i : -1;
  render();
}
function squareAt(e) {
  const r = board.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
  return x < 0 || y < 0 || x > 7 || y > 7 ? -1 : visual(y * 8 + x);
}
board.addEventListener('pointerdown', e => {
  if (e.button || drag) return;
  const i = squareAt(e);
  if (i < 0) return;
  drag = { id: e.pointerId, i, x: e.clientX, y: e.clientY, on: false, again: selected === i, piece: canMove() && mine(i) ? pieceEls.get(i).node : null };
  board.setPointerCapture(e.pointerId);
  if (drag.piece) { selected = i; arrow = null; drawBoard(); }
});
board.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id || !drag.piece) return;
  if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
  drag.on = true;
  const r = board.getBoundingClientRect(), s = r.width / 8;
  drag.piece.classList.add('drag');
  drag.piece.style.transform = `translate(${e.clientX - r.left - s / 2}px, ${e.clientY - r.top - s / 2}px)`;
  const over = squareAt(e);
  cells.forEach((c, i) => c.classList.toggle('over', i === over));
});
function drop(e, cancelled) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag, i = squareAt(e); drag = null;
  if (d.piece) d.piece.classList.remove('drag');
  if (cancelled) { selected = -1; render(); return; }
  if (d.on) { if (!canMove() || i < 0 || i === d.i || !tryMove(i)) { selected = -1; render(); } else if ($('dlg-promo').open) render(); return; }
  if (d.piece) { if (d.again) selected = -1; render(); } else tap(d.i);
}
board.addEventListener('pointerup', e => drop(e, false));
board.addEventListener('pointercancel', e => drop(e, true));
addEventListener('keydown', e => {
  if (!$('home').hidden || document.querySelector('dialog[open]') || e.target.closest('#moves')) return;
  if (e.key === 'ArrowLeft') { setView(view - 1); render(); }
  if (e.key === 'ArrowRight') { setView(view + 1); render(); }
});

// ---------- Sonido ----------
let audio;
function sound(kind) {
  if (settings.vibrate && navigator.vibrate) navigator.vibrate(kind === 'move' ? 12 : 30);
  if (!settings.sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume();
    const t = audio.currentTime;
    const note = (f, at, len, vol, type) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t + at); if (type === 'triangle') o.frequency.exponentialRampToValueAtTime(f * .55, t + at + len);
      g.gain.setValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(.001, t + at + len);
      o.connect(g).connect(audio.destination); o.start(t + at); o.stop(t + at + len);
    };
    if (kind === 'move') note(330, 0, .08, .3, 'triangle');
    if (kind === 'capture') { note(240, 0, .1, .4, 'triangle'); note(420, .02, .06, .2, 'triangle'); }
    if (kind === 'check') { note(620, 0, .12, .15, 'sine'); note(830, .09, .16, .15, 'sine'); }
    if (kind === 'end') [392, 494, 587].forEach((f, i) => note(f, i * .11, .4, .13, 'sine'));
  } catch {}
}

// ---------- Ventanas ----------
let toastTimer;
function toast(text, action, run) {
  const t = $('toast'); t.textContent = text;
  if (action) { const b = el('button', '', action); b.onclick = run; t.append(b); }
  t.classList.add('show'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), action ? 12000 : 2600);
}
function confirmBox(title, text, yes, run) {
  const d = $('dlg-ask');
  d.querySelector('h2').textContent = title; d.querySelector('p').textContent = text; d.querySelector('[value=yes]').textContent = yes;
  d.querySelector('[value=yes]').onclick = () => { d.close(); run(); };
  d.querySelector('[value=no]').onclick = () => d.close();
  d.showModal();
}
for (const d of document.querySelectorAll('dialog')) {
  d.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) return d.close();
    const r = d.getBoundingClientRect();
    if (e.target === d && e.detail && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)) d.close();
  });
}

function drawSetup() {
  for (const seg of document.querySelectorAll('.seg')) for (const b of seg.children) b.setAttribute('aria-pressed', String(setup[seg.dataset.key] === b.dataset.v));
  $('bot-options').hidden = setup.mode !== 'bot';
  const l = LEVELS[setup.level], odds = Math.round(100 / (1 + 10 ** ((l.elo - profile.rating) / 400)));
  $('elo').max = LEVELS.length - 1; $('elo').value = setup.level;
  $('elo').style.setProperty('--fill', setup.level / (LEVELS.length - 1) * 100 + '%');
  $('elo').setAttribute('aria-valuetext', `${l.elo}, ${STRINGS[lang()].levels[setup.level]}`);
  $('elo-face').innerHTML = face(setup.level); $('elo-num').textContent = l.elo; $('elo-name').textContent = STRINGS[lang()].levels[setup.level];
  $('elo-odds').textContent = t(odds > 85 ? 'veryEasy' : odds > 62 ? 'easy' : odds > 38 ? 'even' : odds > 15 ? 'hard' : 'veryHard', { n: profile.rating });
}
for (const seg of document.querySelectorAll('.seg')) seg.onclick = e => { const b = e.target.closest('button'); if (b) { setup[seg.dataset.key] = b.dataset.v; drawSetup(); } };
$('elo').oninput = e => { setup.level = +e.target.value; drawSetup(); };
$('start').onclick = () => { store('ajedrez-nueva', setup); $('dlg-new').close(); showHome(false); newGame(setup); };
const openSetup = mode => { if (mode) setup.mode = mode; drawSetup(); $('dlg-new').showModal(); };
$('new').onclick = () => openSetup();

function showEnd() {
  const w = game.result.winner;
  // El rey ganador de pie; el del perdedor, tumbado.
  const mineColor = game.mode === 'two' ? w || 'w' : game.human;
  $('end-art').className = !w ? 'draw' : w === mineColor ? 'win' : 'loss';
  $('end-art').innerHTML = PIECES('k', mineColor) + (w ? '' : PIECES('k', mineColor === 'w' ? 'b' : 'w'));
  $('end-title').textContent = !w || game.mode === 'two' ? winnerText(w) : t(w === game.human ? 'won' : 'lost');
  $('end-text').textContent = t(REASONS[game.result.reason]) + (game.mode === 'bot' && game.change === null ? '. ' + t(game.assisted ? 'noRatingHelp' : 'noRating') : '');
  $('end-rating').innerHTML = game.change === null ? '' : `${profile.rating}<small class="${game.change < 0 ? 'down' : 'up'}">${game.change < 0 ? '−' : '+'}${Math.abs(game.change)}</small>`;
  $('review').hidden = game.moves.length < 2;
  if ($('home').hidden && !document.querySelector('dialog[open]')) $('dlg-end').showModal();
}
$('review').onclick = startReview;
$('rematch').onclick = () => {
  $('dlg-end').close();
  newGame({ mode: game.mode, level: game.level, color: game.mode === 'bot' && game.human === 'w' ? 'b' : 'w', clock: game.clock ? `${game.clock.base}+${game.clock.inc}` : '0' });
};

$('undo').onclick = () => {
  resetWorker();
  do { game.moves.pop(); } while (game.moves.length && botTurnAfterPop());
  if (game.mode === 'bot') game.assisted = true;
  rebuild(); save(); render(); botMove();
};
const botTurnAfterPop = () => game.mode === 'bot' && 'wb'[game.moves.length % 2] !== game.human;
$('hint').onclick = () => {
  if (game.result) return startReview();
  if (game.mode === 'bot') game.assisted = true;
  ask('hint', { time: 900 }); render();
};
$('resign').onclick = () => confirmBox(t('resignQ'), t(game.mode === 'two' ? (pos.side ? 'blackLoses' : 'whiteLoses') : 'countsLoss'), t('resign'), () => {
  if (game.result) return;
  const loser = game.mode === 'two' ? turn() : game.human;
  resetWorker(); finish({ winner: loser === 'w' ? 'b' : 'w', reason: 'rendicion' }); render();
});
$('prev').onclick = () => { setView(view - 1); render(); };
$('next').onclick = () => { setView(view + 1); render(); };

const TOGGLES = ['sound', 'vibrate', 'dots', 'coords', 'autoflip'];
function curveSvg() {
  const c = profile.curve, lo = Math.min(...c) - 20, hi = Math.max(...c) + 20;
  if (c.length < 3) return '';
  const pts = c.map((v, i) => `${i / (c.length - 1) * 100},${96 - (v - lo) / (hi - lo) * 92}`).join(' ');
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="${t('eloCurve')}"><polygon points="0,100 ${pts} 100,100" fill="#e6b450" opacity=".14"/><polyline fill="none" stroke="#e6b450" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke" points="${pts}"/></svg>`;
}
function drawSettings() {
  $('stats').innerHTML = [['yourElo', profile.rating], ['wins', profile.w], ['draws', profile.d], ['losses', profile.l]].map(([a, b]) => `<div><b>${b}</b><span>${t(a)}</span></div>`).join('') + curveSvg();
  $('themes').replaceChildren(...[['nogal', 'walnut'], ['verde', 'green'], ['azul', 'blue'], ['grafito', 'graphite']].map(([id, key]) => {
    const b = el('button', '', `<i></i>${t(key)}`); b.dataset.theme = id; b.setAttribute('aria-pressed', String(settings.theme === id));
    if (id === 'nogal') b.firstChild.style.cssText = '--light:#ead9b8;--dark:#a9764e';
    b.onclick = () => { settings.theme = id; applySettings(); }; return b;
  }));
  $('toggles').replaceChildren(...TOGGLES.filter(k => k !== 'vibrate' || navigator.vibrate).map(k => {
    const l = el('label', 'toggle', `<span>${t(k)}</span><input type="checkbox">`), i = l.lastChild;
    i.checked = settings[k]; i.onchange = () => { settings[k] = i.checked; store('ajedrez-ajustes', settings); render(); }; return l;
  }));
}
function applySettings() { board.dataset.theme = settings.theme; store('ajedrez-ajustes', settings); drawSettings(); }
$('open-settings').onclick = () => { drawSettings(); $('dlg-settings').showModal(); };
$('copy').onclick = async () => {
  const p = new Position(), r = game.result, score = !r ? '*' : !r.winner ? '1/2-1/2' : r.winner === 'w' ? '1-0' : '0-1';
  const who = c => (game.mode === 'two' ? '?' : c === game.human ? t('me') : `${t('phone')} ${LEVELS[game.level].elo}`);
  const text = game.moves.map((m, i) => { const s = p.san(m, 'NBRQK'); p.make(m); return (i % 2 ? '' : `${i / 2 + 1}. `) + s; }).join(' ');
  let ok = true;
  try { await navigator.clipboard.writeText(`[White "${who('w')}"]\n[Black "${who('b')}"]\n[Result "${score}"]\n\n${text} ${score}`); } catch { ok = false; }
  $('dlg-settings').close(); toast(t(ok ? 'copied' : 'copyFail'));
};

// ---------- Pantalla de inicio ----------
function showHome(on) {
  $('home').hidden = !on; $('app').inert = on;
  lastTick = Date.now();
  if (!on) return;
  const going = game.moves.length && !game.result, n = profile.w + profile.d + profile.l;
  $('resume').hidden = !game.moves.length;
  $('resume').className = going ? 'main' : 'ghost';
  $('resume').textContent = t('lastGame');
  $('play-bot').className = going ? 'ghost' : 'main';
  if (going) $('resume').innerHTML = `${t('resume')}<small>${game.mode === 'two' ? t('two') : t('rivalOf', { n: LEVELS[game.level].elo })} · ${t('moveN', { n: Math.ceil(game.moves.length / 2) })}</small>`;
  $('home-stats').innerHTML = `<span>${t('yourElo')}</span><b>${profile.rating}</b>${curveSvg()}<em>${n ? t('record', profile) : t('winToRise')}</em>`;
}
$('go-home').onclick = () => { save(); showHome(true); };
$('resume').onclick = () => { showHome(false); render(); };
$('play-bot').onclick = () => openSetup('bot');
$('play-two').onclick = () => openSetup('two');
$('home-stats').onclick = () => { drawSettings(); $('dlg-settings').showModal(); };

// ---------- Cambio de idioma ----------
function applyLang() {
  document.documentElement.lang = lang();
  document.title = t('app');
  document.querySelector('meta[name=apple-mobile-web-app-title]').content = t('app');
  for (const e of document.querySelectorAll('[data-i18n]')) e.textContent = t(e.dataset.i18n);
  for (const e of document.querySelectorAll('[data-i18n-label]')) e.setAttribute('aria-label', t(e.dataset.i18nLabel));
  for (const select of document.querySelectorAll('.lang')) select.value = lang();
}
for (const select of document.querySelectorAll('.lang')) {
  select.replaceChildren(...Object.entries(LANGUAGES).map(([id, name]) => new Option(name, id)));
  select.onchange = () => {
    settings.lang = select.value; store('ajedrez-ajustes', settings);
    const at = view;
    applyLang(); rebuild(); setView(at); render(); drawSettings();
    if (!$('home').hidden) showHome(true);
  };
}

// ---------- Inicio ----------
if (game.review && !game.review.done) game.review = null;
resetWorker(); applyLang(); applySettings(); rebuild(); lastTick = Date.now(); render();
showHome(true);
if (game.moves.length) botMove();

if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast(t('newVersion'), t('update'), () => { save(); location.reload(); }); });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
