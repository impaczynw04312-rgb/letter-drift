// The board: a 5x5 grid of letter tiles, the paths a player draws across it, the
// drift that rewrites it after every word, and the refill that drops new letters
// in. A tile is { letter, id, drifted } — drifted marks tiles the last word moved,
// so the renderer can flash them.
import { BOARD_SIZE, LETTER_BAG, MAX_WORD, MIN_WORD, VOWELS } from './config.js';
import { PREFIXES, WORDS } from './words.js';
import { pickFrom } from './random.js';

let nextId = 1;

export function createBoard(random) {
  const tiles = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    const line = [];
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      line.push({ letter: pickFrom(random, LETTER_BAG), id: nextId, drifted: false });
      nextId += 1;
    }
    tiles.push(line);
  }
  return { tiles, random };
}

export function letterAt(board, row, col) {
  return board.tiles[row][col].letter;
}

/** The letter a consonant becomes after one drift step (A->B ... Z->A). */
export function driftedLetter(letter) {
  if (VOWELS.has(letter)) return letter;
  return letter === 'Z' ? 'A' : String.fromCharCode(letter.charCodeAt(0) + 1);
}

/** Adjacent means one step in any of the 8 directions (diagonals count). */
export function adjacent(a, b) {
  return Math.abs(a.row - b.row) <= 1 && Math.abs(a.col - b.col) <= 1 && !(a.row === b.row && a.col === b.col);
}

/** The word spelled by a path of {row, col} cells, or '' when the path is empty. */
export function pathWord(board, path) {
  return path.map((cell) => board.tiles[cell.row][cell.col].letter).join('');
}

/**
 * Remove the path's tiles, drift every surviving consonant one step forward, then
 * drop new letters into the gaps from above. Returns the letters that drifted,
 * so the game can tell the player what changed.
 */
export function acceptWord(board, path) {
  const used = new Set(path.map((cell) => `${cell.row},${cell.col}`));
  const drifted = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const tile = board.tiles[row][col];
      tile.drifted = false;
      if (used.has(`${row},${col}`)) continue;
      const next = driftedLetter(tile.letter);
      if (next !== tile.letter) {
        tile.letter = next;
        tile.drifted = true;
        drifted.push({ row, col, letter: next });
      }
    }
  }
  // Collapse each column, then fill the top with fresh letters.
  for (let col = 0; col < BOARD_SIZE; col += 1) {
    const kept = [];
    for (let row = BOARD_SIZE - 1; row >= 0; row -= 1) {
      if (!used.has(`${row},${col}`)) kept.push(board.tiles[row][col]);
    }
    while (kept.length < BOARD_SIZE) {
      kept.push({ letter: pickFrom(board.random, LETTER_BAG), id: nextId, drifted: false });
      nextId += 1;
    }
    kept.reverse();
    for (let row = 0; row < BOARD_SIZE; row += 1) board.tiles[row][col] = kept[row];
  }
  return drifted;
}

/**
 * Find a word on the board: depth-first over adjacent cells, pruning on prefixes.
 * Returns { word, path } for the longest word found (up to MAX_WORD), or null.
 * The screenshot autopilot and the in-game hint both use it.
 */
export function findWord(board, minLength = MIN_WORD) {
  let best = null;
  const seen = new Set();
  function visit(row, col, path, word) {
    // Tiles spell in capitals; the word list is lowercase.
    const lower = word.toLowerCase();
    if (word.length >= minLength && WORDS.has(lower)) {
      if (!best || word.length > best.word.length) best = { word, path: [...path] };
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
      const letter = board.tiles[row][col].letter;
      seen.add(`${row},${col}`);
      visit(row, col, [{ row, col }], letter);
      seen.delete(`${row},${col}`);
    }
  }
  return best;
}
