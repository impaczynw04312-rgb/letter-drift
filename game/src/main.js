// Boot and the one loop: input is read as it arrives, the clock ticks in the
// animation frame, and the renderer paints what is there. The game moves between
// three screens: title, play and game over.
//
// ?seed=N fixes the board. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, clearPath, createGame, showHint, startRound, submitWord, tick, toggleTile, undoTile } from './game.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const status = document.getElementById('status');
const game = createGame(seed);
game.best = readBest();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, game);
  const renderer = createRenderer(game, {
    onTile: () => {},
    onSubmit: () => {},
    onClear: () => {},
    onHint: () => {},
    onStart: () => {},
  });
  let painted = 0;
  function paint() {
    renderer.draw();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
  announce(scene);
}

function runGame() {
  const renderer = createRenderer(game, {
    onTile(row, col) {
      if (game.screen !== SCREEN_PLAY) return;
      toggleTile(game, row, col);
    },
    onSubmit() {
      if (game.screen !== SCREEN_PLAY) return;
      const result = submitWord(game);
      if (result && !result.ok) renderer.shakePath();
      else if (result) announce(`+${result.points} for ${result.word}. Score ${game.score}.`);
    },
    onClear() {
      clearPath(game);
    },
    onHint() {
      if (game.screen !== SCREEN_PLAY) return;
      showHint(game);
    },
    onStart() {
      if (game.score > game.best) {
        game.best = game.score;
        saveBest(game.best);
      }
      startRound(game);
      announce('Playing. 90 seconds. Spell words from touching tiles.');
    },
  });

  document.addEventListener('keydown', (event) => {
    if (game.screen === SCREEN_TITLE || game.screen === SCREEN_OVER) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        document.querySelector('#overlay button')?.click();
      }
      return;
    }
    if (game.screen !== SCREEN_PLAY) return;
    const cursor = game.cursor;
    if (event.key.startsWith('Arrow')) {
      event.preventDefault();
      const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      const [dr, dc] = moves[event.key];
      game.cursor = {
        row: Math.min(4, Math.max(0, cursor.row + dr)),
        col: Math.min(4, Math.max(0, cursor.col + dc)),
      };
    } else if (event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      toggleTile(game, cursor.row, cursor.col);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const result = submitWord(game);
      if (result && !result.ok) renderer.shakePath();
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      undoTile(game);
    } else if (event.key === 'Escape') {
      clearPath(game);
    } else if (event.key === 'h' || event.key === 'H') {
      showHint(game);
    }
  });

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    if (tick(game, dt)) {
      if (game.score > game.best) {
        game.best = game.score;
        saveBest(game.best);
      }
      announce(`Time's up. Score ${game.score}. Best ${game.best}.`);
    }
    renderer.draw();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) last = performance.now();
  });

  announce('Letter Drift. Press Enter or click Start to play.');
  requestAnimationFrame(frame);
}

// A small handle for automated checks: the live game and its word finder.
import { findWord } from './board.js';
window.__drift = { game, findWord };

if (shot) runShot(shot);
else runGame();
