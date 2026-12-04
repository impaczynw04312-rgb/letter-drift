// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh board for a fixed seed, so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, autoplay, startRound } from './game.js';
import { findWord } from './board.js';

const PLAY_WORDS = 3;
const END_WORDS = 6;

/**
 * Set `game` to the named scene (start, play or end; any other name is start) and
 * return a line describing it for the status announcer.
 */
export function stageShot(name, game) {
  if (name !== 'play' && name !== 'end') {
    game.screen = SCREEN_TITLE;
    return 'Letter Drift title screen.';
  }
  startRound(game, game.seed + 1);
  autoplay(game, name === 'end' ? END_WORDS : PLAY_WORDS);
  if (name === 'end') {
    // Run the clock out so the game-over card shows the real totals.
    game.timeLeft = 0;
    game.screen = SCREEN_OVER;
    game.path = [];
    if (game.score > game.best) game.best = game.score;
    return `Game over. Score ${game.score}.`;
  }
  // Mid-play: leave a fresh word half-spelled on the board, over the last
  // word's feedback, so the frame shows a word being formed and one scored.
  const found = findWord(game.board);
  if (found) game.path = found.path.slice(0, Math.min(3, found.path.length));
  return `Playing. Score ${game.score}.`;
}

export { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE };
