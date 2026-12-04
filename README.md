# Orison Reach

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/banglento/orison-reach/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/banglento/orison-reach/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A space exploration game about doing a job properly. Nine worlds hang in the Orison sector and nobody has ever landed on any of them. You fly the survey ship. Scan a world, read what the scan says, set down at the marked site, and write down what you find. Get to **150 data** and the sector is charted. Run the tanks dry first and the ship just drifts — log unfinished, mission over.

Fuel is the whole argument of the game. Every burn costs some. Ice and volcanic worlds let you siphon a little back, and Kestrel Depot, the station near the middle of the sector, will top you up for free if you can reach it. So the route matters: sweep the near worlds first, or gamble on a long leg to a rich one?

## What is out there

- **9 worlds**, each with its own look and temper: the ocean world Vespera, ringed Brass Hollow, the crystal spires of Murmur, frozen Ione's Tear, and five more.
- **12 landing sites** with their own findings — the Listening Dunes, a Subglacial Vault that stays at room temperature, a Signal Garden whose metal flowers were already facing the ship when it landed.
- **6 drifting relics** worth 6 data each, if you spot them between worlds.
- A **survey log** that fills as you play. Every scan, landing and recovery gets an entry, and the log is half the game: it is the record you are out there to write.

## Controls

| Input | What it does |
| --- | --- |
| WASD / arrow keys | Thrust |
| Hold the mouse | Steer and thrust toward the cursor |
| E | Scan the world you are near (costs 2 fuel) |
| F | Land, when you are close to a scanned world and moving slowly |
| P / Esc | Pause |
| Enter / Space / R | Launch, confirm, fly again |

Landing pays 16–28 data depending on the world. Winning takes about seven landings, so a couple of relic pickups or one well-timed depot stop usually decide the run. One warning from playtesting: coasting is free and thrust is not, so the fastest-looking route — burning the whole way — is the one that strands you.

## Running it

The game is plain static files — no build step, no network, nothing to install.

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Open that address in a desktop browser and press Enter. Node 22 or later is all you need; `serve.ts` is a small development server that ships with the entry. The game itself is `game/index.html` and the ES modules under `game/src/`, and it plays the same opened straight from disk by any static host.

`main.ts` is the hand-in program: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored library in `vendor/makefun-game.ts`.

## Layout

- `game/src/world.js` — the sector, the ship, fuel, scanning, landing, the log
- `game/src/render.js` — canvas drawing: nebulae, worlds, HUD, minimap, log panel
- `game/src/input.js` — keyboard and pointer, held keys plus one-shot actions
- `game/src/shots.js` — the staged scenes behind the screenshots in `screenshots/`
- `game/src/config.js` — every tuning number and colour in one place
- `game/src/main.js` — the boot, the fixed-step loop, the four screens, the sound

## License

MIT — see `LICENSE`.
