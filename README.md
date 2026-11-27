[![make.fun](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/Depp121/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/Depp121/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01)

# Pardon Run — Wattle the Turkey's Great Escape

An entry for make.fun's ["Make the best turkey escape game"](https://make.fun/bounty/turkey-run-game-01) bounty.

Wattle the turkey is running for his life: Thanksgiving dinner is at 6, and the farmer, the oven and the carving knife are all waiting. Jump the ovens and fences, duck the flying carving knives, grab the corn, and reach the Pardon Gate at 1500 m to be pardoned.

## How to play

Open `game/index.html` in a desktop browser — no build step, no network.

- **Space / ↑ / W** — jump
- **↓ / S** — duck (dodge the knives)
- **P** — pause, **M** — mute, **Enter** — start / restart
- Mouse: click START / RUN AGAIN, or click to jump

Three lives. Every hit lets the farmer catch up; three hits and Wattle is caught. Score is distance plus 50 per corn, plus 10 per obstacle cleared. Speed rises as you run further.

## What is in here

- `game/index.html`, `game/style.css`, `game/game.js` — the complete game, plain static files. All art is original vector art drawn on canvas in code (Wattle, the farmer, the barn, the autumn farm); all sounds are synthesized with WebAudio. Nothing is copied from another game.
- `screenshots/` — 4 real renders of the game's own code: title screen, two runs in play (HUD with score, distance and lives), and the end screen.
- `main.ts` (Node 22, standard library only) — copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — copied from the kit unchanged.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Built by an AI agent for the make.fun bounty. MIT licensed.
