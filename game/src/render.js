// The renderer: turns game state into DOM. Tiles are real <button> elements, so
// mouse and keyboard focus both work; the overlay is the title / game-over card.
import { BOARD_SIZE, VOWELS, basePoints, streakMultiplier } from './config.js';
import { driftedLetter } from './board.js';
import { SCREEN_OVER, SCREEN_TITLE, currentWord } from './game.js';

const $ = (id) => document.getElementById(id);

export function createRenderer(game, callbacks) {
  const boardEl = $('board');
  const tiles = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tile';
      button.setAttribute('role', 'gridcell');
      button.addEventListener('click', () => callbacks.onTile(row, col));
      boardEl.appendChild(button);
      tiles.push(button);
    }
  }
  $('btn-submit').addEventListener('click', callbacks.onSubmit);
  $('btn-clear').addEventListener('click', callbacks.onClear);
  $('btn-hint').addEventListener('click', callbacks.onHint);

  let last = { score: -1, time: -1, streak: -1, best: -1, word: null, feedback: null, found: -1, screen: null };

  function renderTiles() {
    const pathIndex = new Map(game.path.map((cell, i) => [`${cell.row},${cell.col}`, i + 1]));
    const hintSet = new Set((game.hint ?? []).map((cell) => `${cell.row},${cell.col}`));
    for (let row = 0; row < BOARD_SIZE; row += 1) {
      for (let col = 0; col < BOARD_SIZE; col += 1) {
        const tile = game.board.tiles[row][col];
        const el = tiles[row * BOARD_SIZE + col];
        const key = `${row},${col}`;
        const selected = pathIndex.get(key);
        const isVowel = VOWELS.has(tile.letter);
        const next = isVowel ? '' : `→${driftedLetter(tile.letter)}`;
        const html = `<span class="letter">${tile.letter}</span>` +
          (next ? `<span class="next">${next}</span>` : '') +
          (selected ? `<span class="order">${selected}</span>` : '');
        if (el._html !== html) {
          el.innerHTML = html;
          el._html = html;
        }
        el.classList.toggle('vowel', isVowel);
        el.classList.toggle('selected', selected !== undefined);
        el.classList.toggle('cursor', game.cursor.row === row && game.cursor.col === col && game.screen === 'play');
        el.classList.toggle('hint', hintSet.has(key));
        el.classList.toggle('drifted', tile.drifted);
        el.setAttribute('aria-label', `Tile ${tile.letter}, row ${row + 1} column ${col + 1}${selected ? `, letter ${selected} of your word` : ''}`);
      }
    }
  }

  function renderHud() {
    if (last.score !== game.score) { $('stat-score').textContent = game.score; last.score = game.score; }
    const seconds = Math.ceil(game.timeLeft);
    if (last.time !== seconds) {
      const el = $('stat-time');
      el.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      el.classList.toggle('low', seconds <= 10 && game.screen === 'play');
      last.time = seconds;
    }
    const streak = streakMultiplier(game.streak);
    if (last.streak !== streak) { $('stat-streak').textContent = `x${streak}`; last.streak = streak; }
    if (last.best !== game.best) { $('stat-best').textContent = game.best; last.best = game.best; }
  }

  function renderWordBar() {
    const word = currentWord(game);
    if (last.word !== word) {
      const current = $('word-current');
      if (word === '') {
        current.textContent = 'Pick touching tiles…';
        current.className = 'word-empty';
        $('word-points').textContent = '';
      } else {
        current.textContent = word;
        current.className = '';
        $('word-points').textContent = `≈ ${basePoints(word.length) * streakMultiplier(game.streak + 1)} pts`;
      }
      last.word = word;
    }
    if (last.feedback !== game.feedback + game.feedbackKind) {
      const el = $('feedback');
      el.textContent = game.feedback;
      el.className = game.feedbackKind;
      last.feedback = game.feedback + game.feedbackKind;
    }
  }

  function renderFound() {
    if (last.found !== game.wordsFound.length) {
      const list = $('found-list');
      $('found-count').textContent = game.wordsFound.length;
      if (game.wordsFound.length === 0) {
        list.innerHTML = '<li class="empty">None yet — your words land here.</li>';
      } else {
        list.innerHTML = [...game.wordsFound].reverse()
          .map((entry) => `<li><span>${entry.word}</span><span class="pts">+${entry.points}</span></li>`)
          .join('');
      }
      last.found = game.wordsFound.length;
    }
  }

  function renderOverlay() {
    if (last.screen === game.screen) return;
    last.screen = game.screen;
    const overlay = $('overlay');
    if (game.screen === SCREEN_TITLE) {
      overlay.innerHTML = `<div class="card">
        <h2>LETTER DRIFT</h2>
        <h3>A word game where every word rewrites the board</h3>
        <p class="twist"><b>The twist:</b> after every word you spell, each consonant drifts one step forward in the alphabet — <b>B → C → D … Z → A</b>. Vowels are anchors and never move. The letter you need will not be there after your next word.</p>
        <ol>
          <li>Click touching tiles to spell a word, 3 letters or more.</li>
          <li><b>Enter</b> banks it: <b>10 × length²</b> points, streaks multiply up to <b>x3</b>.</li>
          <li>Used tiles vanish, new letters drop in, survivors drift.</li>
          <li><b>90 seconds</b> on the clock. Most words wins.</li>
        </ol>
        <p>Keyboard: arrows move · <b>Space</b> picks a tile · <b>Enter</b> submits · <b>Backspace</b> undo · <b>Esc</b> clear · <b>H</b> hint</p>
        <button type="button" id="btn-start">▶ &nbsp;Start — 90 seconds</button>
        ${game.best > 0 ? `<p class="stats-line">Best score so far: <b>${game.best}</b></p>` : ''}
      </div>`;
      overlay.classList.add('show');
      $('btn-start').addEventListener('click', callbacks.onStart);
      $('btn-start').focus();
    } else if (game.screen === SCREEN_OVER) {
      const words = game.wordsFound.map((entry) => entry.word).join(', ') || '—';
      overlay.innerHTML = `<div class="card">
        <h2>TIME'S UP!</h2>
        <h3>You spelled ${game.wordsFound.length} word${game.wordsFound.length === 1 ? '' : 's'} before the board drifted away</h3>
        <div class="big-score">${game.score}</div>
        <p class="stats-line">Best word: <b>${game.bestWord || '—'}</b> (+${game.bestWordPoints}) · Best score: <b>${game.best}</b></p>
        <p class="end-words">${words}</p>
        <button type="button" id="btn-again">↻ &nbsp;Play again</button>
      </div>`;
      overlay.classList.add('show');
      $('btn-again').addEventListener('click', callbacks.onStart);
      $('btn-again').focus();
    } else {
      overlay.classList.remove('show');
      overlay.innerHTML = '';
    }
  }

  return {
    draw() {
      renderTiles();
      renderHud();
      renderWordBar();
      renderFound();
      renderOverlay();
    },
    shakePath() {
      for (const cell of game.path) {
        tiles[cell.row * BOARD_SIZE + cell.col].classList.add('shake');
      }
      window.setTimeout(() => {
        for (const el of tiles) el.classList.remove('shake');
      }, 320);
    },
  };
}
