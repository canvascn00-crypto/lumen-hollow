# Lumen Hollow

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/canvascn00-crypto/lumen-hollow/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/canvascn00-crypto/lumen-hollow/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A lantern-lit maze descent, built for the
[make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).

Carry your lantern down **five maze depths**. Every floor hides a green exit
portal; deeper doors are locked behind a key, and violet wraiths hunt you
along the corridors. Your lantern only lights what is near — but the sidebar
map fills in as you explore, so a wrong turn is never wasted.

## How to play

- **Move:** WASD / arrow keys, or click a cell and walk there (pathfound)
- **Goal:** reach the green ▼ exit portal on every depth
- **Score:** embers (+25), the key (+100), clearing a depth (+200 + ember bonus)
- **Danger:** wraiths cost a heart and 50 points on contact — three hearts total
- **Keys:** `M` mute · `R` restart depth · `P` pause

Depths grow from 15×11 to 31×19 cells, the lantern radius shrinks, and the
wraiths get faster. The run is timed and your steps are counted in the HUD.

## Run it

Static files, no build step, no network:

```sh
node serve.ts          # then open http://localhost:8080
```

Or open `game/index.html` through any static file server.

## Layout

- `game/index.html` — the page (1280×720 canvas)
- `game/src/main.js` — game state, movement, wraiths, pickups, input
- `game/src/maze.js` — maze generation (recursive backtracker + braiding) and BFS pathfinding
- `game/src/render.js` — lantern-lit maze, explored minimap, HUD
- `game/src/audio.js` — synthesized WebAudio sound effects
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — real renders of the game (`?shot=play|deep|title|win&seed=7`)

## License

MIT — see [LICENSE](LICENSE).
