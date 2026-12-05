// The game itself: screens, the clock, score, streak, level, the quest chain,
// special-tile effects, and what happens when a word is submitted. The board
// (board.js) owns the letters; this owns the round around them. Anything the
// player should see or hear about is pushed onto game.events for the renderer
// and the sound synth to drain: points floaters, quest and level banners,
// clock/frost/star callouts.
import {
  CLOCK_BONUS_SECONDS, HINTS_PER_ROUND, LEVEL_UP_SECONDS, MAX_TIME,
  MIN_WORD, ROUND_SECONDS, SHUFFLES_PER_ROUND, SPECIALS, gradeForScore,
  levelForWords, questReward, scoreWord, streakMultiplier,
} from './config.js';
import {
  acceptWord, adjacent, createBoard, findWord, findWords, pathSpecials,
  pathWord, shuffleBoard,
} from './board.js';
import { PREFIXES, isWord } from './words.js';
import { advanceQuest, makeQuest } from './quests.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Today's Daily Drift seed: same board for everyone, all day. */
export function dailySeed(date = new Date()) {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

export function createGame(seed) {
  const game = {
    seed,
    screen: SCREEN_TITLE,
    mode: 'classic',
    board: createBoard(createRandom(seed)),
    path: [],
    cursor: { row: 2, col: 2 },
    score: 0,
    best: 0,
    streak: 0,
    maxStreak: 0,
    level: 1,
    bestWord: '',
    bestWordPoints: 0,
    longestWord: '',
    wordsFound: [],
    attempts: 0,
    specialsUsed: 0,
    quest: null,
    questsDone: 0,
    hintsLeft: HINTS_PER_ROUND,
    shufflesLeft: SHUFFLES_PER_ROUND,
    timeLeft: ROUND_SECONDS,
    feedback: '',
    feedbackKind: '',
    lastDrift: [],
    hint: null,
    events: [],
    random: createRandom(seed ^ 0x9e3779b9),
  };
  return game;
}

export function startRound(game, { seed, mode = 'classic' } = {}) {
  const roundSeed = seed ?? Math.floor(Math.random() * 4294967296);
  game.mode = mode;
  game.board = createBoard(createRandom(roundSeed));
  game.random = createRandom(roundSeed ^ 0x9e3779b9);
  game.path = [];
  game.cursor = { row: 2, col: 2 };
  game.score = 0;
  game.streak = 0;
  game.maxStreak = 0;
  game.level = 1;
  game.bestWord = '';
  game.bestWordPoints = 0;
  game.longestWord = '';
  game.wordsFound = [];
  game.attempts = 0;
  game.specialsUsed = 0;
  game.questsDone = 0;
  game.quest = makeQuest(game.random, 1);
  game.hintsLeft = HINTS_PER_ROUND;
  game.shufflesLeft = SHUFFLES_PER_ROUND;
  game.timeLeft = ROUND_SECONDS;
  game.feedback = mode === 'daily'
    ? 'Daily Drift — today’s board, same for everyone. Spell your first word!'
    : 'Spell your first word — click tiles, or use arrow keys + Space.';
  game.feedbackKind = '';
  game.lastDrift = [];
  game.hint = null;
  game.events = [];
  game.screen = SCREEN_PLAY;
}

/** Tick the clock by dt seconds; returns true when the round just ended. */
export function tick(game, dt) {
  if (game.screen !== SCREEN_PLAY) return false;
  const before = Math.ceil(game.timeLeft);
  game.timeLeft -= dt;
  const after = Math.ceil(game.timeLeft);
  if (after < before && after <= 5 && after > 0) {
    game.events.push({ type: 'tick', seconds: after });
  }
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    game.screen = SCREEN_OVER;
    game.path = [];
    game.events.push({ type: 'end' });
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
    game.events.push({ type: 'unpick' });
    return;
  }
  const last = game.path[game.path.length - 1];
  if (last && !adjacent(last, { row, col })) {
    game.feedback = 'Tiles must touch — pick a neighbour of the last letter.';
    game.feedbackKind = 'bad';
    game.events.push({ type: 'bad' });
    return;
  }
  game.path.push({ row, col });
  game.cursor = { row, col };
  game.hint = null;
  game.events.push({ type: 'pick', n: game.path.length });
}

export function undoTile(game) {
  if (game.path.pop()) game.events.push({ type: 'unpick' });
}

export function clearPath(game) {
  game.path = [];
}

/** The word the path spells right now. */
export function currentWord(game) {
  return pathWord(game.board, game.path);
}

/**
 * Live status of the word being spelled, for the word bar: 'empty', 'short',
 * 'word' (bankable, with its score breakdown), 'prefix' (keep going) or
 * 'dead' (no word starts like this).
 */
export function wordStatus(game) {
  const word = currentWord(game);
  if (word.length === 0) return { word, state: 'empty' };
  if (word.length < MIN_WORD) return { word, state: 'short' };
  if (isWord(word)) {
    const stars = pathSpecials(game.board, game.path).filter((k) => k === 'star').length;
    return { word, state: 'word', score: scoreWord(word, game.streak + 1, stars) };
  }
  if (PREFIXES.has(word.toLowerCase())) return { word, state: 'prefix' };
  return { word, state: 'dead' };
}

/**
 * Submit the path as a word. A valid word scores (letters x length x streak
 * x stars), triggers its special tiles, advances the quest, levels up every
 * four words, drifts the board (unless frozen) and refills it. Anything else
 * shakes and costs the streak.
 */
export function submitWord(game) {
  if (game.screen !== SCREEN_PLAY) return null;
  const word = currentWord(game);
  game.attempts += 1;
  if (word.length < MIN_WORD) {
    game.feedback = word.length === 0
      ? 'Pick at least 3 touching letters.'
      : `"${word}" is too short — words need 3+ letters.`;
    game.feedbackKind = 'bad';
    game.streak = 0;
    game.events.push({ type: 'bad' });
    return { ok: false, word, reason: 'short' };
  }
  if (!isWord(word)) {
    game.feedback = `"${word}" is not in the word list — streak lost. Try another.`;
    game.feedbackKind = 'bad';
    game.streak = 0;
    game.events.push({ type: 'bad' });
    return { ok: false, word, reason: 'unknown' };
  }

  const specials = pathSpecials(game.board, game.path);
  const stars = specials.filter((kind) => kind === 'star').length;
  const clocks = specials.filter((kind) => kind === 'clock').length;
  const frozen = specials.includes('frost');
  const breakdown = scoreWord(word, game.streak + 1, stars);
  const points = breakdown.points;

  game.streak += 1;
  game.maxStreak = Math.max(game.maxStreak, game.streak);
  game.score += points;
  game.specialsUsed += specials.length;
  if (points > game.bestWordPoints) {
    game.bestWord = word;
    game.bestWordPoints = points;
  }
  if (word.length > game.longestWord.length) game.longestWord = word;
  game.wordsFound.push({ word, points, specials });
  game.events.push({ type: 'points', word, points, path: [...game.path] });
  if (stars > 0) game.events.push({ type: 'star', stars });
  if (clocks > 0) {
    game.timeLeft = Math.min(MAX_TIME, game.timeLeft + CLOCK_BONUS_SECONDS * clocks);
    game.events.push({ type: 'clock', seconds: CLOCK_BONUS_SECONDS * clocks });
  }
  if (frozen) game.events.push({ type: 'frost' });

  const notes = [];
  if (stars > 0) notes.push(`★ ×${breakdown.star}`);
  if (clocks > 0) notes.push(`⏱ +${CLOCK_BONUS_SECONDS * clocks}s`);
  if (frozen) notes.push('❄ frozen — no drift');
  game.feedback = `+${points} for "${word}"`
    + (game.streak > 1 ? ` · streak ×${streakMultiplier(game.streak)}` : '')
    + (notes.length ? ` · ${notes.join(' · ')}` : '')
    + (frozen ? '.' : ' · the board drifted.');
  game.feedbackKind = 'good';

  // Quest chain: complete -> pay out -> deal the next quest.
  if (advanceQuest(game.quest, { word, points, specialsUsed: specials.length, streak: game.streak })) {
    const reward = questReward(game.level);
    game.score += reward.points;
    game.timeLeft = Math.min(MAX_TIME, game.timeLeft + reward.seconds);
    game.questsDone += 1;
    game.events.push({
      type: 'quest', text: game.quest.text, points: reward.points, seconds: reward.seconds,
    });
    game.quest = makeQuest(game.random, game.level);
  }

  // Level up every four words: specials spawn faster, +3 seconds.
  const newLevel = levelForWords(game.wordsFound.length);
  if (newLevel > game.level) {
    game.level = newLevel;
    game.timeLeft = Math.min(MAX_TIME, game.timeLeft + LEVEL_UP_SECONDS);
    game.events.push({ type: 'level', level: newLevel, seconds: LEVEL_UP_SECONDS });
  }

  const drifted = acceptWord(game.board, game.path, { freeze: frozen, level: game.level });
  game.lastDrift = drifted;
  game.path = [];
  game.hint = null;
  return { ok: true, word, points, specials, frozen, drifted: drifted.length };
}

/** Flash one word the board currently holds (tiles only — you still spell it). */
export function showHint(game) {
  if (game.screen !== SCREEN_PLAY) return null;
  if (game.hintsLeft <= 0) {
    game.feedback = 'No hints left this round — trust the drift preview.';
    game.feedbackKind = 'bad';
    game.events.push({ type: 'bad' });
    return null;
  }
  const found = findWord(game.board);
  if (!found) {
    game.feedback = 'No word on this board — Shuffle is free this once.';
    game.feedbackKind = 'bad';
    game.shufflesLeft += 1;
    return null;
  }
  game.hintsLeft -= 1;
  game.hint = found.path;
  game.feedback = `Hint: a ${found.word.length}-letter word hides on the dashed tiles. (${game.hintsLeft} left)`;
  game.feedbackKind = '';
  return found;
}

/** Re-roll all letters (specials stay). Costs the streak. */
export function shuffle(game) {
  if (game.screen !== SCREEN_PLAY) return false;
  if (game.shufflesLeft <= 0) {
    game.feedback = 'No shuffles left — bank a word to drift into a new board.';
    game.feedbackKind = 'bad';
    game.events.push({ type: 'bad' });
    return false;
  }
  game.shufflesLeft -= 1;
  game.streak = 0;
  game.path = [];
  game.hint = null;
  shuffleBoard(game.board);
  game.feedback = `Shuffled! Fresh letters, streak reset. (${game.shufflesLeft} left)`;
  game.feedbackKind = '';
  game.events.push({ type: 'shuffle' });
  return true;
}

/** Everything the end card shows, computed from the finished round. */
export function roundSummary(game) {
  const accuracy = game.attempts > 0
    ? Math.round((game.wordsFound.length / game.attempts) * 100)
    : 100;
  return {
    score: game.score,
    grade: gradeForScore(game.score),
    words: game.wordsFound.length,
    longestWord: game.longestWord || '—',
    bestWord: game.bestWord || '—',
    bestWordPoints: game.bestWordPoints,
    questsDone: game.questsDone,
    specialsUsed: game.specialsUsed,
    maxStreak: game.maxStreak,
    accuracy,
    level: game.level,
  };
}

/**
 * Play `count` words with the solver, for the screenshot scenes. Picks the
 * best-scoring word each time, preferring one that completes the quest —
 * the way a good player would.
 */
export function autoplay(game, count) {
  for (let i = 0; i < count; i += 1) {
    const candidates = findWords(game.board, 24);
    if (candidates.length === 0) break;
    let pick = candidates[0];
    if (game.quest) {
      const questPick = candidates.find((candidate) => {
        const probe = { ...game.quest, progress: game.quest.progress };
        return advanceQuest(probe, {
          word: candidate.word,
          points: candidate.points,
          specialsUsed: pathSpecials(game.board, candidate.path).length,
          streak: game.streak + 1,
        });
      });
      if (questPick && questPick.points >= pick.points * 0.45) pick = questPick;
    }
    game.path = pick.path;
    submitWord(game);
  }
}

export { SPECIALS };
