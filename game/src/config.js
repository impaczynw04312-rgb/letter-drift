// Every tuning number in one place. The game is a 5x5 board of letter tiles played
// against a 90-second clock; the numbers below are the whole ruleset.
export const BOARD_SIZE = 5;
export const MIN_WORD = 3;
export const MAX_WORD = 7;
export const ROUND_SECONDS = 90;

/** Points for a word of length n before the streak multiplier: 10 * n^2. */
export function basePoints(length) {
  return 10 * length * length;
}

/** Streak multiplier: consecutive valid words, capped at x3. */
export function streakMultiplier(streak) {
  return Math.min(Math.max(streak, 1), 3);
}

/** Vowels are anchors: they never drift. Every other letter steps +1 each word. */
export const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

/** Weighted letter bag for new tiles: common letters show up far more often. */
export const LETTER_BAG =
  'EEEEEEEEEEEEAAAAAAAAAIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'letter-drift.best';

export const PALETTE = {
  backdrop: '#141a2e',
  panel: '#1d2540',
  panelEdge: '#2c3760',
  tile: '#2b3a6b',
  tileHot: '#3d5296',
  selected: '#f2b544',
  selectedText: '#231a05',
  text: '#eef1f8',
  muted: '#9aa6c7',
  good: '#57d977',
  bad: '#ff6b6b',
  accent: '#7dd3fc',
  vowel: '#8be0c8',
};
