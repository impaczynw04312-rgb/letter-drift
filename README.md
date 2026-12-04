[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/impaczynw04312-rgb/letter-drift/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/impaczynw04312-rgb/letter-drift/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# Letter Drift

A small, complete, original word game for the desktop browser. No install, no network — serve `game/` with any static server and open `index.html`.

## The twist

Every word you spell rewrites the board. After each accepted word, every consonant steps one letter forward in the alphabet — **B → C → D … Z → A** — while vowels are anchors and never move. The small arrow on each tile shows what it becomes next, so you can plan one word ahead. The letter you need will not be there after your next word.

## How to play

1. Click touching tiles (including diagonals) to spell a word, 3 letters or more.
2. Press **Enter** or **Submit** to bank it. A real word scores **10 × length²** points.
3. Valid words in a row build a streak, multiplying points up to **×3**. A wrong word resets the streak.
4. Used tiles vanish, new letters drop in from above, and every surviving consonant drifts one step forward.
5. You have **90 seconds**. Most words wins.

## Controls

- **Mouse:** click tiles to add them to your word; click a selected tile to trim back to it.
- **Keyboard:** arrow keys move the cursor, **Space** picks a tile, **Enter** submits, **Backspace** undoes the last tile, **Esc** clears the word, **H** shows a hint.
- **Hint** flashes one word the board currently holds.

## Files

- `game/index.html` — the page shell
- `game/style.css` — all of the look
- `game/src/main.js` — boot, game loop, input
- `game/src/game.js` — screens, clock, score, streak, submitting words
- `game/src/board.js` — the grid, paths, the drift, refills, word finder
- `game/src/render.js` — game state → DOM
- `game/src/words.js` — the word list (common English words, 3–7 letters)
- `game/src/config.js` — every tuning number
- `game/src/random.js` — seeded random, for repeatable boards
- `game/src/shots.js` — the screenshot scenes (`?shot=start|play|end`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

## Play offline

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or serve `game/` with any static server and open `index.html`. The game makes no network requests.

## License

MIT — see `LICENSE`.
