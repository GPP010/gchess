// El motor piensa aquí para que la pantalla no se congele.
importScripts('chess.js');
const { Position, LEVELS } = Chess;
onmessage = ({ data: { id, type, moves, level, time } }) => {
  const p = new Position();
  if (type === 'review') {
    // Puntuación de cada posición de la partida, desde el lado de las blancas.
    for (let i = 0; i <= moves.length; i++) {
      const r = Chess.think(p, { time });
      postMessage({ id, type, index: i, move: r.move, score: p.side ? -r.score : r.score });
      if (i < moves.length) p.make(moves[i]);
    }
    return;
  }
  for (const m of moves) p.make(m);
  postMessage({ id, type, move: type === 'hint' ? Chess.think(p, { time }).move : Chess.play(p, LEVELS[level], time) });
};
