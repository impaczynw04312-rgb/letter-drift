// The screenshot scenes behind ?shot=play|start|bonus|end. Each one plays the
// real rules forward from a fresh board for a fixed seed (the solver banks
// real words, quests complete, specials trigger), so the frame is what a real
// game looks like and the same seed always gives the same frame. The clock is
// set to a mid-round value and a fresh word is left selected, so one frame
// carries the board, the path, the score breakdown, the quest and the drift
// preview together.
import { SCREEN_OVER, SCREEN_TITLE, autoplay, startRound } from './game.js';
import { countSpecials, findWord } from './board.js';

/** Make sure specials read in the frame: at least two on the board, and at
 * least one outside the selected word so its ring and badge show unselected. */
function ensureSpecials(game) {
  const inPath = (row, col) => game.path.some((cell) => cell.row === row && cell.col === col);
  const outside = () => game.board.tiles.some((line, row) =>
    line.some((tile, col) => tile.special && !inPath(row, col)));
  // A star outside the word is the clearest special-tile read in one frame.
  const hasStarOutside = game.board.tiles.some((line, row) =>
    line.some((tile, col) => tile.special === 'star' && !inPath(row, col)));
  if (!hasStarOutside) {
    outer: for (let row = 0; row < 5; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        const tile = game.board.tiles[row][col];
        if (!tile.special && !inPath(row, col)) { tile.special = 'star'; break outer; }
      }
    }
  }
  const kinds = ['frost', 'clock'];
  let kindIndex = 0;
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      if (countSpecials(game.board) >= 2 && outside()) return;
      const tile = game.board.tiles[row][col];
      if (!tile.special && !inPath(row, col) && (row * 5 + col) % 6 === 2) {
        tile.special = kinds[kindIndex % kinds.length];
        kindIndex += 1;
      }
    }
  }
}

/** Leave the best word on the board selected, ready to bank. */
function selectBestWord(game) {
  const found = findWord(game.board);
  if (found) {
    game.path = found.path;
    game.cursor = found.path[found.path.length - 1];
  }
  return found;
}

/**
 * Set `game` to the named scene and return a line describing it.
 * play = cover frame, mid-round; bonus = quest just completed;
 * start = title card; end = graded game-over card.
 */
export function stageShot(name, game) {
  if (name === 'start') {
    game.screen = SCREEN_TITLE;
    return 'Letter Drift title screen.';
  }
  startRound(game, { seed: game.seed + 1, mode: 'classic' });

  if (name === 'end') {
    autoplay(game, 11);
    game.events = [];
    game.timeLeft = 0;
    game.screen = SCREEN_OVER;
    game.path = [];
    if (game.score > game.best) game.best = game.score;
    return `Game over. Score ${game.score}.`;
  }

  if (name === 'bonus') {
    // Play until a quest completes (bounded), then freeze on the banner.
    let questEvent = null;
    for (let i = 0; i < 12 && !questEvent; i += 1) {
      autoplay(game, 1);
      questEvent = game.events.find((event) => event.type === 'quest') ?? null;
    }
    autoplay(game, 2);
    const last = game.wordsFound[game.wordsFound.length - 1];
    game.events = questEvent
      ? [questEvent, { type: 'points', word: last.word, points: last.points, path: [{ row: 2, col: 2 }] }]
      : [];
    game.timeLeft = 63;
    game.best = Math.max(game.best, 12400);
    selectBestWord(game);
    ensureSpecials(game);
    return `Quest complete. Score ${game.score}.`;
  }

  // play (the cover): six banked words in, level 2, a fresh word selected,
  // the last word's points still floating over the board.
  autoplay(game, 6);
  const last = game.wordsFound[game.wordsFound.length - 1];
  const selected = selectBestWord(game);
  game.events = last
    ? [{ type: 'points', word: last.word, points: last.points, path: selected?.path ?? [{ row: 2, col: 2 }] }]
    : [];
  game.timeLeft = 47;
  game.best = Math.max(game.best, 12400);
  ensureSpecials(game);
  return `Playing. Score ${game.score}.`;
}

export { SCREEN_OVER, SCREEN_TITLE };
