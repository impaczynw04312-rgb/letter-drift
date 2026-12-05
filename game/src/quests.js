// Quests: one active mission at a time, chained all round. Finishing one pays
// bonus points and seconds and immediately deals the next, so there is always
// a reason to spell one particular kind of word instead of any word.
import { VOWELS } from './config.js';

const QUEST_LETTERS = 'RSTNLCDMPBG';

/**
 * Deal a quest. Kinds: long (5+ letters), letter (contains X), special (use a
 * ★/⏱/❄ tile), vowelStart, twoVowels, big (one word worth N+), words (bank
 * N words, with progress), streak (reach a x3 streak, with progress).
 */
export function makeQuest(random, level) {
  const kinds = ['long', 'letter', 'special', 'vowelStart', 'twoVowels', 'big', 'words'];
  if (level >= 2) kinds.push('streak', 'long');
  const kind = kinds[Math.floor(random() * kinds.length)];
  switch (kind) {
    case 'letter': {
      const letter = QUEST_LETTERS[Math.floor(random() * QUEST_LETTERS.length)];
      return { kind, letter, icon: '🎯', text: `Spell a word containing ${letter}`, need: 1, progress: 0 };
    }
    case 'long':
      return { kind, icon: '🐍', text: 'Spell a word of 5+ letters', need: 1, progress: 0 };
    case 'special':
      return { kind, icon: '✨', text: 'Use a ★, ⏱ or ❄ special tile', need: 1, progress: 0 };
    case 'vowelStart':
      return { kind, icon: '⚓', text: 'Start a word on a vowel anchor', need: 1, progress: 0 };
    case 'twoVowels':
      return { kind, icon: '🌊', text: 'Spell a word with 2+ vowels', need: 1, progress: 0 };
    case 'big': {
      const target = 900 + 250 * level;
      return { kind, target, icon: '💥', text: `Bank one word worth ${target}+ pts`, need: 1, progress: 0 };
    }
    case 'words':
      return { kind, icon: '📚', text: 'Bank 3 words', need: 3, progress: 0 };
    case 'streak':
      return { kind, icon: '🔥', text: 'Reach a ×3 streak', need: 3, progress: 0 };
    default:
      return { kind: 'words', icon: '📚', text: 'Bank 3 words', need: 3, progress: 0 };
  }
}

/**
 * Feed a banked word to the quest. `ctx` is { word, points, specialsUsed,
 * streak }. Mutates quest.progress; returns true when the quest completes.
 */
export function advanceQuest(quest, ctx) {
  if (!quest) return false;
  const word = ctx.word;
  switch (quest.kind) {
    case 'long':
      if (word.length >= 5) quest.progress = 1;
      break;
    case 'letter':
      if (word.includes(quest.letter)) quest.progress = 1;
      break;
    case 'special':
      if (ctx.specialsUsed > 0) quest.progress = 1;
      break;
    case 'vowelStart':
      if (VOWELS.has(word[0])) quest.progress = 1;
      break;
    case 'twoVowels': {
      let vowels = 0;
      for (const letter of word) if (VOWELS.has(letter)) vowels += 1;
      if (vowels >= 2) quest.progress = 1;
      break;
    }
    case 'big':
      if (ctx.points >= quest.target) quest.progress = 1;
      break;
    case 'words':
      quest.progress += 1;
      break;
    case 'streak':
      quest.progress = Math.max(quest.progress, Math.min(ctx.streak, 3));
      break;
    default:
      break;
  }
  return quest.progress >= quest.need;
}
