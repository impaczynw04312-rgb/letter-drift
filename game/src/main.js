// Boot and the one loop: input is read as it arrives, the clock ticks in the
// animation frame, the renderer paints what is there, and game.events are
// turned into synthesized sound. Three screens: title, play, game over; two
// modes: classic (random board) and Daily Drift (today's seed, same for all).
//
// ?seed=N fixes the board. ?shot=play|start|bonus|end (with &seed=N) stages
// that scene instead of running the loop, paints it and sets __shotReady.
import { BEST_KEY } from './config.js';
import {
  SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, clearPath, createGame, dailySeed,
  showHint, shuffle, startRound, submitWord, tick, toggleTile, undoTile,
} from './game.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { sfx, toggleMute } from './audio.js';
import { findWord } from './board.js';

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

/** Turn the events the game queued into sound (the renderer draws its own).
 * Each event object is heard once, however often this peeks at the queue. */
const heardEvents = new WeakSet();
function playEventSounds(events) {
  for (const event of events) {
    if (heardEvents.has(event)) continue;
    heardEvents.add(event);
    if (event.type === 'pick') sfx.pick(event.n);
    else if (event.type === 'unpick') sfx.unpick();
    else if (event.type === 'points') sfx.submit(event.word.length);
    else if (event.type === 'bad') sfx.bad();
    else if (event.type === 'quest') sfx.quest();
    else if (event.type === 'level') sfx.levelUp();
    else if (event.type === 'clock') sfx.clock();
    else if (event.type === 'frost') sfx.frost();
    else if (event.type === 'tick') sfx.tick();
    else if (event.type === 'end') sfx.end();
  }
}

function runShot(name) {
  const scene = stageShot(name, game);
  const renderer = createRenderer(game, {
    onTile: () => {},
    onSubmit: () => {},
    onClear: () => {},
    onHint: () => {},
    onShuffle: () => {},
    onSound: () => {},
    onStart: () => {},
  });
  let painted = 0;
  function paint() {
    renderer.draw();
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
  announce(scene);
}

function runGame() {
  let renderer;
  function drainSounds() {
    // Peek, don't drain: the renderer drains events for floaters/banners.
    playEventSounds(game.events);
  }
  function bankBest() {
    if (game.score > game.best) {
      game.best = game.score;
      saveBest(game.best);
    }
  }
  function doSubmit() {
    if (game.screen !== SCREEN_PLAY) return;
    const result = submitWord(game);
    drainSounds();
    if (result && !result.ok) renderer.shakePath();
    else if (result) announce(`+${result.points} for ${result.word}. Score ${game.score}.`);
  }

  renderer = createRenderer(game, {
    onTile(row, col) {
      if (game.screen !== SCREEN_PLAY) return;
      toggleTile(game, row, col);
      drainSounds();
    },
    onSubmit: doSubmit,
    onClear() {
      clearPath(game);
    },
    onHint() {
      if (game.screen !== SCREEN_PLAY) return;
      showHint(game);
      drainSounds();
    },
    onShuffle() {
      if (game.screen !== SCREEN_PLAY) return;
      shuffle(game);
      drainSounds();
    },
    onSound() {
      toggleMute();
    },
    onStart(mode) {
      bankBest();
      if (mode === 'daily') startRound(game, { seed: dailySeed(), mode: 'daily' });
      else startRound(game, { mode: 'classic' });
      sfx.start();
      announce(mode === 'daily'
        ? 'Daily Drift. 90 seconds. Spell words from touching tiles.'
        : 'Playing. 90 seconds. Spell words from touching tiles.');
    },
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'm' || event.key === 'M') {
      toggleMute();
      return;
    }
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
      drainSounds();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      doSubmit();
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      undoTile(game);
      drainSounds();
    } else if (event.key === 'Escape') {
      clearPath(game);
    } else if (event.key === 'h' || event.key === 'H') {
      showHint(game);
      drainSounds();
    } else if (event.key === 's' || event.key === 'S') {
      shuffle(game);
      drainSounds();
    }
  });

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    if (tick(game, dt)) {
      bankBest();
      announce(`Time's up. Score ${game.score}. Best ${game.best}.`);
    }
    drainSounds();
    renderer.draw();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) last = performance.now();
  });

  announce('Letter Drift. Press Enter or click Play to start.');
  requestAnimationFrame(frame);
}

// A small handle for automated checks: the live game and its word finder.
window.__drift = { game, findWord };

if (shot) runShot(shot);
else runGame();
