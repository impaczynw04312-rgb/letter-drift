// The renderer: turns game state into DOM. Tiles are real <button> elements
// (mouse and keyboard focus both work) showing the letter, its point value,
// the letter it drifts into next, and a badge when it is special. Around the
// board: HUD, live word bar with score breakdown, path line, quest card,
// NEXT BOARD drift preview, words found, floaters/particles/banners, and the
// title / game-over overlay cards.
import {
  BOARD_SIZE, LETTER_VALUES, SPECIALS, VOWELS, questReward, streakMultiplier,
} from './config.js';
import { driftedLetter, previewLetters } from './board.js';
import { SCREEN_OVER, SCREEN_TITLE, roundSummary, wordStatus } from './game.js';
import { isMuted } from './audio.js';

const $ = (id) => document.getElementById(id);
const PARTICLE_COLORS = ['#ffd166', '#57d977', '#7dd3fc', '#ff8fb8', '#c9bfff'];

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
  $('btn-shuffle').addEventListener('click', callbacks.onShuffle);
  $('btn-sound').addEventListener('click', callbacks.onSound);

  // NEXT BOARD preview cells, built once.
  const previewEl = $('preview');
  const previewCells = [];
  for (let i = 0; i < BOARD_SIZE * BOARD_SIZE; i += 1) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    previewEl.appendChild(cell);
    previewCells.push(cell);
  }

  let last = {};
  let bannerTimer = null;

  function renderTiles() {
    const pathIndex = new Map(game.path.map((cell, i) => [`${cell.row},${cell.col}`, i + 1]));
    const hintSet = new Set((game.hint ?? []).map((cell) => `${cell.row},${cell.col}`));
    for (let row = 0; row < BOARD_SIZE; row += 1) {
      for (let col = 0; col < BOARD_SIZE; col += 1) {
        const tile = game.board.tiles[row][col];
        const el = tiles[row * BOARD_SIZE + col];
        const selected = pathIndex.get(`${row},${col}`);
        const isVowel = VOWELS.has(tile.letter);
        const badge = tile.special ? SPECIALS[tile.special].icon : '';
        const html = (badge ? `<span class="badge">${badge}</span>` : '')
          + `<span class="letter">${tile.letter}</span>`
          + `<span class="value">${LETTER_VALUES[tile.letter]}</span>`
          + (isVowel ? '' : `<span class="next">→${driftedLetter(tile.letter)}</span>`)
          + (selected ? `<span class="order">${selected}</span>` : '');
        if (el._html !== html) {
          el.innerHTML = html;
          el._html = html;
          if (tile.drifted) {
            el.classList.remove('drifted');
            void el.offsetWidth; // restart the flip animation
            el.classList.add('drifted');
            el.style.animationDelay = `${col * 45}ms`;
          }
        }
        el.className = 'tile'
          + (isVowel ? ' vowel' : '')
          + (tile.special ? ` special-${tile.special}` : '')
          + (selected ? ' selected' : '')
          + (game.cursor.row === row && game.cursor.col === col && game.screen === 'play' ? ' cursor' : '')
          + (hintSet.has(`${row},${col}`) ? ' hint' : '')
          + (el.classList.contains('drifted') ? ' drifted' : '')
          + (el.classList.contains('shake') ? ' shake' : '');
        el.setAttribute('aria-label',
          `Tile ${tile.letter}, ${LETTER_VALUES[tile.letter]} points`
          + (tile.special ? `, ${SPECIALS[tile.special].name} special: ${SPECIALS[tile.special].blurb}` : '')
          + (isVowel ? ', vowel anchor' : `, drifts to ${driftedLetter(tile.letter)}`)
          + `, row ${row + 1} column ${col + 1}`
          + (selected ? `, letter ${selected} of your word` : ''));
      }
    }
    renderPathLine();
  }

  function renderPathLine() {
    const key = game.path.map((cell) => `${cell.row},${cell.col}`).join(' ');
    if (last.pathKey === key) return;
    last.pathKey = key;
    const svg = $('path-line');
    if (game.path.length < 2) {
      svg.innerHTML = '';
      return;
    }
    const points = game.path
      .map((cell) => `${cell.col * 100 + 50},${cell.row * 100 + 50}`)
      .join(' ');
    const dots = game.path
      .map((cell) => `<circle cx="${cell.col * 100 + 50}" cy="${cell.row * 100 + 50}" r="9" fill="#231a05" opacity="0.85"/>`)
      .join('');
    svg.innerHTML = `<polyline points="${points}" fill="none" stroke="#231a05" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" opacity="0.55"/>`
      + `<polyline points="${points}" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>`
      + dots;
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
    if (last.streak !== streak) { $('stat-streak').textContent = `×${streak}`; last.streak = streak; }
    if (last.level !== game.level) { $('stat-level').textContent = game.level; last.level = game.level; }
    if (last.best !== game.best) { $('stat-best').textContent = game.best; last.best = game.best; }
    const sound = isMuted() ? '🔇' : '🔊';
    if (last.sound !== sound) { $('btn-sound').textContent = sound; last.sound = sound; }
    const hintLabel = `Hint (H) · ${game.hintsLeft}`;
    if (last.hintLabel !== hintLabel) { $('btn-hint').textContent = hintLabel; last.hintLabel = hintLabel; }
    const shuffleLabel = `Shuffle (S) · ${game.shufflesLeft}`;
    if (last.shuffleLabel !== shuffleLabel) {
      $('btn-shuffle').textContent = shuffleLabel;
      last.shuffleLabel = shuffleLabel;
    }
  }

  function renderWordBar() {
    const status = wordStatus(game);
    const key = `${status.word}|${status.state}|${game.streak}`;
    if (last.wordKey !== key) {
      last.wordKey = key;
      const current = $('word-current');
      const points = $('word-points');
      if (status.state === 'empty') {
        current.textContent = 'Pick touching tiles…';
        current.className = 'word-empty';
        points.textContent = '';
      } else if (status.state === 'word') {
        const s = status.score;
        current.textContent = `✓ ${status.word}`;
        current.className = 'word-valid';
        points.innerHTML = `${s.letters} pts ×${s.length} length`
          + (s.streak > 1 ? ` ×${s.streak} streak` : '')
          + (s.star > 1 ? ` ×${s.star} ★` : '')
          + ` = <b>${s.points}</b>`;
      } else if (status.state === 'prefix') {
        current.textContent = status.word;
        current.className = '';
        points.textContent = 'keep going…';
      } else if (status.state === 'dead') {
        current.textContent = status.word;
        current.className = 'word-dead';
        points.textContent = '✗ no word starts like this';
      } else {
        current.textContent = status.word;
        current.className = '';
        points.textContent = '3+ letters';
      }
    }
    if (last.feedback !== game.feedback + game.feedbackKind) {
      const el = $('feedback');
      el.textContent = game.feedback;
      el.className = game.feedbackKind;
      last.feedback = game.feedback + game.feedbackKind;
    }
  }

  function renderQuest() {
    const quest = game.quest;
    const key = quest
      ? `${quest.text}|${quest.progress}|${quest.need}|${game.level}|${game.questsDone}`
      : 'none';
    if (last.questKey === key) return;
    last.questKey = key;
    $('quest-count').textContent = game.questsDone > 0 ? `· ${game.questsDone} done` : '';
    if (!quest) {
      $('quest-text').textContent = '🎯 First quest deals at round start.';
      $('quest-progress-fill').style.width = '0%';
      $('quest-reward').textContent = '';
      return;
    }
    const reward = questReward(game.level);
    $('quest-text').textContent = `${quest.icon} ${quest.text}`;
    $('quest-progress-fill').style.width = `${Math.min(100, (quest.progress / quest.need) * 100)}%`;
    $('quest-reward').textContent = `Reward +${reward.points} pts · +${reward.seconds}s`
      + (quest.need > 1 ? ` · ${quest.progress}/${quest.need}` : '');
  }

  function renderPreview() {
    const { grid, frozen } = previewLetters(game.board, game.path);
    const key = grid.flat().join('') + (frozen ? 'F' : '') + game.path.length;
    if (last.previewKey === key) return;
    last.previewKey = key;
    for (let row = 0; row < BOARD_SIZE; row += 1) {
      for (let col = 0; col < BOARD_SIZE; col += 1) {
        const cell = previewCells[row * BOARD_SIZE + col];
        const letter = grid[row][col];
        const now = game.board.tiles[row][col].letter;
        cell.textContent = letter;
        cell.className = 'cell'
          + (letter === '·' ? ' gone' : '')
          + (letter !== '·' && VOWELS.has(letter) ? ' anchor' : '')
          + (letter !== '·' && letter !== now ? ' changed' : '');
      }
    }
    $('preview-caption').textContent = frozen
      ? '❄ FROST in your word — the board will NOT drift.'
      : game.path.length > 0
        ? 'Blue letters are what consonants drift into. · = tiles you spend.'
        : 'Bank a word and every consonant drifts to its blue letter.';
  }

  function renderFound() {
    if (last.found === game.wordsFound.length) return;
    last.found = game.wordsFound.length;
    const list = $('found-list');
    $('found-count').textContent = game.wordsFound.length;
    if (game.wordsFound.length === 0) {
      list.innerHTML = '<li class="empty">None yet — your words land here.</li>';
    } else {
      list.innerHTML = [...game.wordsFound].reverse()
        .map((entry) => {
          const badges = (entry.specials ?? []).map((kind) => SPECIALS[kind].icon).join('');
          return `<li><span>${entry.word}${badges ? ` ${badges}` : ''}</span><span class="pts">+${entry.points}</span></li>`;
        })
        .join('');
    }
  }

  function showBanner(text, kind = '') {
    const banner = $('banner');
    banner.textContent = text;
    banner.className = `show ${kind}`;
    window.clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(() => { banner.className = ''; }, 2100);
  }

  function spawnFloater(text, xPct, yPct, small = false) {
    const el = document.createElement('div');
    el.className = `floater${small ? ' small' : ''}`;
    el.textContent = text;
    el.style.left = `${xPct}%`;
    el.style.top = `${yPct}%`;
    $('fx').appendChild(el);
    window.setTimeout(() => el.remove(), 1300);
  }

  function spawnParticles(xPct, yPct) {
    const fx = $('fx');
    for (let i = 0; i < 20; i += 1) {
      const el = document.createElement('div');
      el.className = 'particle';
      const angle = (i / 20) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 55 + Math.random() * 85;
      el.style.left = `${xPct}%`;
      el.style.top = `${yPct}%`;
      el.style.background = PARTICLE_COLORS[i % PARTICLE_COLORS.length];
      el.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      el.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
      fx.appendChild(el);
      window.setTimeout(() => el.remove(), 800);
    }
  }

  /** Drain game.events into floaters, particles and banners. */
  function renderEvents() {
    if (game.events.length === 0) return;
    const events = game.events.splice(0, game.events.length);
    for (const event of events) {
      if (event.type === 'points') {
        const cells = event.path?.length ? event.path : [{ row: 2, col: 2 }];
        const x = cells.reduce((sum, c) => sum + c.col, 0) / cells.length;
        const y = cells.reduce((sum, c) => sum + c.row, 0) / cells.length;
        spawnFloater(`+${event.points}`, (x + 0.5) * 20, Math.max(7, (y + 0.5) * 20 - 9));
        spawnParticles((x + 0.5) * 20, (y + 0.5) * 20);
      } else if (event.type === 'quest') {
        showBanner(`🎯 QUEST DONE! +${event.points} pts · +${event.seconds}s`);
      } else if (event.type === 'level') {
        showBanner(`⬆ LEVEL ${event.level}! Specials rain faster · +${event.seconds}s`, 'level');
      } else if (event.type === 'clock') {
        spawnFloater(`⏱ +${event.seconds}s`, 50, 12, true);
      } else if (event.type === 'frost') {
        spawnFloater('❄ FROZEN — no drift!', 50, 88, true);
      } else if (event.type === 'star') {
        spawnFloater(`★ ×${2 ** event.stars}`, 50, 20, true);
      }
    }
  }

  function renderOverlay() {
    const key = `${game.screen}|${game.score}|${game.best}|${game.mode}`;
    if (last.overlayKey === key) return;
    last.overlayKey = key;
    const overlay = $('overlay');
    if (game.screen === SCREEN_TITLE) {
      overlay.innerHTML = `<div class="card">
        <h2>LETTER DRIFT</h2>
        <h3>Every word you spell rewrites the board</h3>
        <p class="twist"><b>The twist:</b> after every word, each consonant drifts to the next consonant — <b>B → C → D → F … Z → B</b> — while vowels are anchors and never move. The <b>→X</b> on each tile and the <b>NEXT BOARD</b> preview show the future: the letter you need will not be there after your next word.</p>
        <ol>
          <li>Click touching tiles to spell a word, 3 letters or more.</li>
          <li><b>Enter</b> banks it: letter points × length × streak (up to <b>×3</b>).</li>
          <li>Chain <b>quests</b> for bonus points and seconds; level up every 4 words.</li>
          <li><b>90 seconds</b> on the clock. Chase the <b>S grade</b> (16,000+)!</li>
        </ol>
        <div class="specials-line">
          <span>★ STAR ×2 points</span><span>⏱ CLOCK +4s</span><span>❄ FROST no drift</span>
        </div>
        <p>Keyboard: arrows move · <b>Space</b> pick · <b>Enter</b> submit · <b>Backspace</b> undo · <b>Esc</b> clear · <b>H</b> hint · <b>S</b> shuffle · <b>M</b> mute</p>
        <div class="mode-buttons">
          <button type="button" id="btn-start">▶ &nbsp;Play — 90 seconds</button>
          <button type="button" id="btn-daily" class="secondary">📅 &nbsp;Daily Drift</button>
        </div>
        ${game.best > 0 ? `<p class="stats-line" style="margin-top:10px">Best score so far: <b>${game.best}</b></p>` : ''}
      </div>`;
      overlay.classList.add('show');
      $('btn-start').addEventListener('click', () => callbacks.onStart('classic'));
      $('btn-daily').addEventListener('click', () => callbacks.onStart('daily'));
      $('btn-start').focus();
    } else if (game.screen === SCREEN_OVER) {
      const s = roundSummary(game);
      const chips = game.wordsFound.length
        ? game.wordsFound.map((entry) => `<span>${entry.word} <b>+${entry.points}</b></span>`).join('')
        : '<span>No words banked</span>';
      overlay.innerHTML = `<div class="card">
        <h2>TIME'S UP!</h2>
        <h3>${game.mode === 'daily' ? 'Daily Drift complete' : 'The board drifted away'} — you spelled ${s.words} word${s.words === 1 ? '' : 's'} and finished ${s.questsDone} quest${s.questsDone === 1 ? '' : 's'}</h3>
        <div class="grade-row">
          <div class="grade" title="Grade">${s.grade}</div>
          <div>
            <div class="score-label">FINAL SCORE</div>
            <div class="big-score">${s.score}</div>
            <div class="stats-line">Best: <b>${game.best}</b>${s.score >= game.best && s.score > 0 ? ' · new record! 🏆' : ''}</div>
          </div>
        </div>
        <div class="stats-grid">
          <div class="cell"><span class="num">${s.longestWord}</span><span class="cap">LONGEST WORD</span></div>
          <div class="cell"><span class="num">${s.bestWord} +${s.bestWordPoints}</span><span class="cap">BEST WORD</span></div>
          <div class="cell"><span class="num">×${Math.min(s.maxStreak, 3)} (${s.maxStreak})</span><span class="cap">MAX STREAK</span></div>
          <div class="cell"><span class="num">${s.accuracy}%</span><span class="cap">ACCURACY</span></div>
          <div class="cell"><span class="num">${s.questsDone}</span><span class="cap">QUESTS DONE</span></div>
          <div class="cell"><span class="num">${s.specialsUsed}</span><span class="cap">SPECIALS USED</span></div>
          <div class="cell"><span class="num">${s.level}</span><span class="cap">LEVEL REACHED</span></div>
          <div class="cell"><span class="num">${s.words}</span><span class="cap">WORDS BANKED</span></div>
        </div>
        <div class="word-chips">${chips}</div>
        <div class="mode-buttons">
          <button type="button" id="btn-again">↻ &nbsp;Play again</button>
          <button type="button" id="btn-daily-again" class="secondary">📅 &nbsp;Daily Drift</button>
        </div>
      </div>`;
      overlay.classList.add('show');
      $('btn-again').addEventListener('click', () => callbacks.onStart('classic'));
      $('btn-daily-again').addEventListener('click', () => callbacks.onStart('daily'));
      $('btn-again').focus();
    } else {
      overlay.classList.remove('show');
      overlay.innerHTML = '';
    }
  }

  return {
    draw() {
      renderEvents();
      renderTiles();
      renderHud();
      renderWordBar();
      renderQuest();
      renderPreview();
      renderFound();
      renderOverlay();
    },
    showBanner,
    shakePath() {
      for (const cell of game.path) {
        tiles[cell.row * BOARD_SIZE + cell.col].classList.add('shake');
      }
      window.setTimeout(() => {
        for (const el of tiles) el.classList.remove('shake');
      }, 340);
    },
  };
}
