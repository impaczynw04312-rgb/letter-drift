// The board: a 5x5 grid of letter tiles, the paths a player draws across it,
// the drift that rewrites it after every word, special tiles, and the refill
// that drops new letters in. A tile is { letter, id, drifted, special } —
// drifted marks tiles the last word moved, special is null or one of
// 'star' | 'clock' | 'frost'.
import {
  BOARD_SIZE, CONSONANTS, LETTER_BAG, MAX_SPECIALS_ON_BOARD, MAX_WORD,
  MIN_WORD, VOWELS, scoreWord, specialChance,
} from './config.js';
import { PREFIXES, WORDS } from './words.js';
import { pickFrom } from './random.js';

let nextId = 1;

function makeTile(random, special = null) {
  const tile = { letter: pickFrom(random, LETTER_BAG), id: nextId, drifted: false, special };
  nextId += 1;
  return tile;
}

/** Roll a special kind for a fresh tile, or null. Stars are the commonest. */
function rollSpecial(random, level, specialsOnBoard) {
  if (specialsOnBoard >= MAX_SPECIALS_ON_BOARD) return null;
  if (random() >= specialChance(level)) return null;
  const roll = random();
  if (roll < 0.45) return 'star';
  if (roll < 0.75) return 'clock';
  return 'frost';
}

export function countSpecials(board) {
  let count = 0;
  for (const line of board.tiles) for (const tile of line) if (tile.special) count += 1;
  return count;
}

export function createBoard(random) {
  const tiles = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    const line = [];
    for (let col = 0; col < BOARD_SIZE; col += 1) line.push(makeTile(random));
    tiles.push(line);
  }
  const board = { tiles, random };
  // Every round opens with two specials on the board, so the system is visible
  // from the first word: one star, one of clock/frost.
  const spots = new Set();
  const kinds = ['star', random() < 0.5 ? 'clock' : 'frost'];
  for (const kind of kinds) {
    let key = '';
    do {
      key = `${Math.floor(random() * BOARD_SIZE)},${Math.floor(random() * BOARD_SIZE)}`;
    } while (spots.has(key));
    spots.add(key);
    const [row, col] = key.split(',').map(Number);
    tiles[row][col].special = kind;
  }
  settleBoard(board);
  return board;
}

/**
 * The letter a tile becomes after one drift step. Vowels are anchors and stay;
 * consonants step to the next consonant, skipping vowels (D -> F, T -> V,
 * Z -> B), so drifting never floods the board with frozen vowels.
 */
export function driftedLetter(letter) {
  if (VOWELS.has(letter)) return letter;
  const index = CONSONANTS.indexOf(letter);
  return CONSONANTS[(index + 1) % CONSONANTS.length];
}

/** Adjacent means one step in any of the 8 directions (diagonals count). */
export function adjacent(a, b) {
  return Math.abs(a.row - b.row) <= 1 && Math.abs(a.col - b.col) <= 1 && !(a.row === b.row && a.col === b.col);
}

/** The word spelled by a path of {row, col} cells, or '' when the path is empty. */
export function pathWord(board, path) {
  return path.map((cell) => board.tiles[cell.row][cell.col].letter).join('');
}

/** Special kinds used by a path, in path order. */
export function pathSpecials(board, path) {
  const kinds = [];
  for (const cell of path) {
    const special = board.tiles[cell.row][cell.col].special;
    if (special) kinds.push(special);
  }
  return kinds;
}

/**
 * What the board will look like after banking `path`: used cells blank ('·'),
 * survivors drifted one step (or held still when a frost tile freezes the
 * drift). This is the NEXT BOARD preview — plan one word ahead, for real.
 */
export function previewLetters(board, path) {
  const used = new Set(path.map((cell) => `${cell.row},${cell.col}`));
  const frozen = pathSpecials(board, path).includes('frost');
  const grid = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    const line = [];
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const tile = board.tiles[row][col];
      if (used.has(`${row},${col}`)) line.push('·');
      else line.push(frozen ? tile.letter : driftedLetter(tile.letter));
    }
    grid.push(line);
  }
  return { grid, frozen };
}

/**
 * Remove the path's tiles, drift every surviving consonant one step forward
 * (unless frozen by a frost tile in the word), then drop new letters — some
 * of them special — into the gaps from above. Returns the tiles that drifted.
 */
export function acceptWord(board, path, { freeze = false, level = 1 } = {}) {
  const used = new Set(path.map((cell) => `${cell.row},${cell.col}`));
  const drifted = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const tile = board.tiles[row][col];
      tile.drifted = false;
      if (used.has(`${row},${col}`) || freeze) continue;
      const next = driftedLetter(tile.letter);
      if (next !== tile.letter) {
        tile.letter = next;
        tile.drifted = true;
        drifted.push({ row, col, letter: next });
      }
    }
  }
  // Collapse each column, then fill the top with fresh letters.
  let specials = countSpecials(board) - pathSpecials(board, path).length;
  for (let col = 0; col < BOARD_SIZE; col += 1) {
    const kept = [];
    for (let row = BOARD_SIZE - 1; row >= 0; row -= 1) {
      if (!used.has(`${row},${col}`)) kept.push(board.tiles[row][col]);
    }
    while (kept.length < BOARD_SIZE) {
      const special = rollSpecial(board.random, level, specials);
      if (special) specials += 1;
      kept.push(makeTile(board.random, special));
    }
    kept.reverse();
    for (let row = 0; row < BOARD_SIZE; row += 1) board.tiles[row][col] = kept[row];
  }
  settleBoard(board);
  return drifted;
}

/** Re-roll every letter in place (specials stay put), for the Shuffle button. */
export function shuffleBoard(board) {
  for (const line of board.tiles) {
    for (const tile of line) {
      tile.letter = pickFrom(board.random, LETTER_BAG);
      tile.drifted = true;
    }
  }
  settleBoard(board);
}

/**
 * Keep the board playable: vowel count in a sane band, and at least one real
 * word hiding on it. Nudges random tiles until both hold. Runs after every
 * refill, so a dead board can never strand the player.
 */
export function settleBoard(board) {
  const random = board.random;
  for (let guard = 0; guard < 60; guard += 1) {
    let vowels = 0;
    for (const line of board.tiles) {
      for (const tile of line) if (VOWELS.has(tile.letter)) vowels += 1;
    }
    if (vowels < 6) {
      const tile = randomTile(board);
      if (!VOWELS.has(tile.letter)) tile.letter = pickFrom(random, 'EEEAAIIOOU');
      continue;
    }
    if (vowels > 11) {
      const tile = randomTile(board);
      if (VOWELS.has(tile.letter)) tile.letter = pickFrom(random, 'RSTNLCDMP');
      continue;
    }
    if (findWord(board)) return;
    // No word at all: seed a common letter and try again.
    randomTile(board).letter = pickFrom(random, 'EAIONRSTLCD');
  }
}

function randomTile(board) {
  const row = Math.floor(board.random() * BOARD_SIZE);
  const col = Math.floor(board.random() * BOARD_SIZE);
  return board.tiles[row][col];
}

/**
 * Find words on the board: depth-first over adjacent cells, pruning on
 * prefixes. Returns up to `limit` distinct { word, path } results, best
 * scoring first (letter values, length and star tiles all count). The hint,
 * the screenshot autopilot and the playability check all use it.
 */
export function findWords(board, limit = 24) {
  const found = new Map();
  const seen = new Set();
  function visit(row, col, path, word) {
    const lower = word.toLowerCase();
    if (word.length >= MIN_WORD && WORDS.has(lower) && !found.has(word)) {
      const stars = pathSpecials(board, path).filter((kind) => kind === 'star').length;
      found.set(word, { word, path: [...path], points: scoreWord(word, 1, stars).points });
    }
    if (word.length >= MAX_WORD) return;
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const nr = row + dr;
        const nc = col + dc;
        if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE) continue;
        const key = `${nr},${nc}`;
        if (seen.has(key)) continue;
        const next = word + board.tiles[nr][nc].letter;
        const nextLower = next.toLowerCase();
        if (!PREFIXES.has(nextLower) && !WORDS.has(nextLower)) continue;
        seen.add(key);
        path.push({ row: nr, col: nc });
        visit(nr, nc, path, next);
        path.pop();
        seen.delete(key);
      }
    }
  }
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      seen.add(`${row},${col}`);
      visit(row, col, [{ row, col }], board.tiles[row][col].letter);
      seen.delete(`${row},${col}`);
    }
  }
  return [...found.values()].sort((a, b) => b.points - a.points).slice(0, limit);
}

/** The single best-scoring word on the board, or null. */
export function findWord(board) {
  return findWords(board, 1)[0] ?? null;
}
