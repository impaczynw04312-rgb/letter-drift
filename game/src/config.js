// Every tuning number in one place. Letter Drift v2: a 5x5 board against a
// 90-second clock, where every word you bank drifts every consonant one step
// forward in the alphabet (skipping vowels, which are anchors), special tiles
// bend the rules, and a chain of quests pays bonus points and seconds.
export const BOARD_SIZE = 5;
export const MIN_WORD = 3;
export const MAX_WORD = 8;
export const ROUND_SECONDS = 90;
export const MAX_TIME = 120;
export const HINTS_PER_ROUND = 3;
export const SHUFFLES_PER_ROUND = 2;

/** Vowels are anchors: they never drift. Consonants march past them. */
export const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

/** The consonant ladder, in drift order: B -> C -> D -> F -> ... -> Z -> B. */
export const CONSONANTS = 'BCDFGHJKLMNPQRSTVWXYZ';

/** Weighted letter bag for new tiles: common letters show up far more often. */
export const LETTER_BAG =
  'EEEEEEEEAAAAAAAIIIIIIOOOOOONNNNNRRRRRTTTTTTLLLLSSSSUUUUDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';

/** Points printed on each tile: rare letters are worth chasing. */
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4,
  X: 8, Y: 4, Z: 10,
};

/** Longer words multiply harder: letter sum x this x streak x specials. */
export const LENGTH_MULTIPLIER = { 3: 2, 4: 3, 5: 5, 6: 7, 7: 10, 8: 14 };

export function letterSum(word) {
  let sum = 0;
  for (const letter of word) sum += LETTER_VALUES[letter] ?? 1;
  return sum;
}

/** Streak multiplier: consecutive valid words, capped at x3. */
export function streakMultiplier(streak) {
  return Math.min(Math.max(streak, 1), 3);
}

/**
 * The full score breakdown for a word, so the word bar can show its working:
 * (letter sum x length multiplier x streak x star) x 10.
 */
export function scoreWord(word, streak, starCount = 0) {
  const letters = letterSum(word);
  const length = LENGTH_MULTIPLIER[word.length] ?? 2;
  const streakMult = streakMultiplier(streak);
  const starMult = starCount > 0 ? 2 ** starCount : 1;
  return {
    letters,
    length,
    streak: streakMult,
    star: starMult,
    points: letters * length * streakMult * starMult * 10,
  };
}

/** Special tiles: the three rule-benders that spawn on the board. */
export const SPECIALS = {
  star: { icon: '★', name: 'STAR', blurb: 'word scores ×2' },
  clock: { icon: '⏱', name: 'CLOCK', blurb: '+4 seconds' },
  frost: { icon: '❄', name: 'FROST', blurb: 'board does not drift' },
};
export const CLOCK_BONUS_SECONDS = 4;

/** Chance a fresh tile spawns special; levels make specials rain faster. */
export function specialChance(level) {
  return Math.min(0.1 + 0.02 * (level - 1), 0.22);
}
export const MAX_SPECIALS_ON_BOARD = 4;

/** Level rises every four banked words. */
export function levelForWords(words) {
  return 1 + Math.floor(words / 4);
}
export const LEVEL_UP_SECONDS = 3;

/** Quest reward grows with level: points plus a few seconds back. */
export function questReward(level) {
  return { points: 300 + 100 * level, seconds: 3 };
}

/** End-of-round grade, by final score. */
export function gradeForScore(score) {
  if (score >= 16000) return 'S';
  if (score >= 12000) return 'A';
  if (score >= 8500) return 'B';
  if (score >= 5500) return 'C';
  return 'D';
}

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'letter-drift.best';
export const MUTE_KEY = 'letter-drift.muted';
