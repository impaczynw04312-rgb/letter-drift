// The game itself: screens, the clock, the score, the streak, and what happens
// when a word is submitted. The board (board.js) owns the letters; this owns the
// round around them.
import { BOARD_SIZE, MIN_WORD, ROUND_SECONDS, basePoints, streakMultiplier } from './config.js';
import { acceptWord, adjacent, createBoard, findWord, pathWord } from './board.js';
import { isWord } from './words.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export function createGame(seed) {
  const random = createRandom(seed);
  const game = {
    seed,
    screen: SCREEN_TITLE,
    board: createBoard(random),
    path: [],
    cursor: { row: 2, col: 2 },
    score: 0,
    streak: 0,
    bestWord: '',
    bestWordPoints: 0,
    wordsFound: [],
    timeLeft: ROUND_SECONDS,
    feedback: '',
    feedbackKind: '',
    lastDrift: [],
    hint: null,
    startedAt: 0,
  };
  return game;
}

export function startRound(game, seedOverride) {
  const seed = seedOverride ?? game.seed + Math.floor(Math.random() * 100000);
  const random = createRandom(seed);
  game.board = createBoard(random);
  game.path = [];
  game.score = 0;
  game.streak = 0;
  game.bestWord = '';
  game.bestWordPoints = 0;
  game.wordsFound = [];
  game.timeLeft = ROUND_SECONDS;
  game.feedback = 'Spell your first word — click tiles, or use arrow keys + Space.';
  game.feedbackKind = '';
  game.lastDrift = [];
  game.hint = null;
  game.screen = SCREEN_PLAY;
  game.startedAt = performance.now();
}

/** Tick the clock by dt seconds; returns true when the round just ended. */
export function tick(game, dt) {
  if (game.screen !== SCREEN_PLAY) return false;
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    game.screen = SCREEN_OVER;
    game.path = [];
    return true;
  }
  return false;
}

/** Toggle a tile in the current path: click a selected tile to trim back to it. */
export function toggleTile(game, row, col) {
  if (game.screen !== SCREEN_PLAY) return;
  const index = game.path.findIndex((cell) => cell.row === row && cell.col === col);
  if (index >= 0) {
    game.path = game.path.slice(0, index);
    return;
  }
  const last = game.path[game.path.length - 1];
  if (last && !adjacent(last, { row, col })) {
    game.feedback = 'Tiles must touch — pick a neighbour of the last letter.';
    game.feedbackKind = 'bad';
    return;
  }
  game.path.push({ row, col });
  game.cursor = { row, col };
}

/** Drop the last tile from the path. */
export function undoTile(game) {
  game.path.pop();
}

/** Clear the whole path. */
export function clearPath(game) {
  game.path = [];
}

/** The word the path spells right now. */
export function currentWord(game) {
  return pathWord(game.board, game.path);
}

/**
 * Submit the path as a word. A valid word scores, drifts the board and refills
 * it; anything else shakes the path and costs the streak.
 */
export function submitWord(game) {
  if (game.screen !== SCREEN_PLAY) return null;
  const word = currentWord(game);
  if (word.length < MIN_WORD) {
    game.feedback = word.length === 0 ? 'Pick at least 3 touching letters.' : `"${word}" is too short — words need 3+ letters.`;
    game.feedbackKind = 'bad';
    game.streak = 0;
    return { ok: false, word, reason: 'short' };
  }
  if (!isWord(word)) {
    game.feedback = `"${word}" is not in the word list — try another.`;
    game.feedbackKind = 'bad';
    game.streak = 0;
    return { ok: false, word, reason: 'unknown' };
  }
  const points = basePoints(word.length) * streakMultiplier(game.streak + 1);
  game.streak += 1;
  game.score += points;
  if (points > game.bestWordPoints) {
    game.bestWord = word;
    game.bestWordPoints = points;
  }
  game.wordsFound.push({ word, points });
  const drifted = acceptWord(game.board, game.path);
  game.lastDrift = drifted;
  game.feedback = `+${points} for "${word}"${game.streak > 1 ? ` — streak x${streakMultiplier(game.streak)}!` : ''} The board drifted: ${drifted.length} letters stepped forward.`;
  game.feedbackKind = 'good';
  game.path = [];
  return { ok: true, word, points, drifted: drifted.length };
}

/** Flash one word the board currently holds, for the hint button. */
export function showHint(game) {
  const found = findWord(game.board);
  if (!found) {
    game.feedback = 'No word on this board — submit anything to drift it into a new one.';
    game.feedbackKind = 'bad';
    game.hint = null;
    return null;
  }
  game.hint = found.path;
  game.feedback = `Hint: "${found.word}" is on the board — ${found.path.length} touching tiles.`;
  game.feedbackKind = '';
  return found;
}

/** Play `count` words with the solver, for the screenshot scenes. */
export function autoplay(game, count) {
  for (let i = 0; i < count; i += 1) {
    const found = findWord(game.board);
    if (!found) break;
    game.path = found.path;
    submitWord(game);
  }
}
