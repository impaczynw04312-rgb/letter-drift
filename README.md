[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/impaczynw04312-rgb/letter-drift/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/impaczynw04312-rgb/letter-drift/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# Letter Drift

A small, complete, original word game for the desktop browser. No install, no network — serve `game/` with any static server and open `index.html`.

## The twist

Every word you spell rewrites the board. After each accepted word, every consonant steps to the next consonant in the alphabet — **B → C → D → F … Z → B** — while vowels are anchors and never move. The **→X** on each tile shows what it becomes next, and the **NEXT BOARD** preview shows the whole board as your word will leave it, so you can plan one word ahead. The letter you need will not be there after your next word.

## How to play

1. Click touching tiles (including diagonals) to spell a word, 3 letters or more. The word bar checks it live and shows the score breakdown.
2. Press **Enter** or **Submit** to bank it: **letter points × length multiplier × streak** (streaks up to **×3**; a wrong word resets the streak).
3. Used tiles vanish, new letters drop in, and every surviving consonant drifts one step forward. The board always holds at least one real word.
4. You have **90 seconds**. Chase the **S grade** (16,000+); A is 12,000+, B 8,500+, C 5,500+.

## Systems

- **Special tiles** spawn as you play (faster at higher levels): **★ STAR** doubles the word, **⏱ CLOCK** adds 4 seconds, **❄ FROST** freezes the drift for that word.
- **Quest chain** — one mission at a time (spell a 5+ letter word, use a special tile, bank a 1,150+ point word…); finishing one pays bonus points and seconds and deals the next.
- **Levels** — every 4 banked words you level up: +3 seconds and specials spawn faster.
- **Hint ×3** flashes a word hiding on the board (tiles only — you still spell it). **Shuffle ×2** re-rolls every letter at the cost of your streak.
- **Daily Drift** — a date-seeded board, the same for everyone all day, next to the classic random mode.
- **Sound** is synthesized live with WebAudio (tile picks climb a scale, quests chime); **M** mutes. No audio files.
- The end card grades your round (S/A/B/C/D) with longest word, best word, max streak, accuracy, quests, specials and a chip for every word banked.

## Controls

- **Mouse:** click tiles to add them to your word; click a selected tile to trim back to it.
- **Keyboard:** arrow keys move the cursor, **Space** picks a tile, **Enter** submits, **Backspace** undoes the last tile, **Esc** clears the word, **H** hint, **S** shuffle, **M** mute.

## Files

- `game/index.html` — the page shell
- `game/style.css` — all of the look
- `game/src/main.js` — boot, game loop, input, event sounds
- `game/src/game.js` — screens, clock, score, streak, level, submitting words
- `game/src/board.js` — the grid, paths, the drift, specials, refills, word finder, drift preview
- `game/src/quests.js` — the quest chain
- `game/src/render.js` — game state → DOM (tiles, path line, quest card, preview, floaters, banners)
- `game/src/audio.js` — WebAudio synth sound effects
- `game/src/words.js` — the word list (common English words, 3–8 letters, with plurals and verb forms)
- `game/src/config.js` — every tuning number
- `game/src/random.js` — seeded random, for repeatable boards and the Daily Drift
- `game/src/shots.js` — the screenshot scenes (`?shot=play|start|bonus|end`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

## Play offline

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or serve `game/` with any static server and open `index.html`. The game makes no network requests.

## License

MIT — see `LICENSE`.
