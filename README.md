# LOCKED AT MIDNIGHT — The Clockmaker's Study

[![make.fun · best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/tanglangbc/locked-at-midnight/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/tanglangbc/locked-at-midnight/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)

A single-room, single-frame point-and-click escape room drawn entirely with Canvas 2D vector art. No build step, no external assets, no network requests.

You are locked in the clockmaker's study at midnight. The grandfather clock stopped at **11:47**, the wall safe is listening, and the heavy door has **three locks**: a silver keyhole, a golden keyhole and a keypad that starts dead and must be powered before it will accept a code.

**1 room · 3 locks · 6 tools · a clue in plain sight.**

## The game

- **One room**: an arched moonlit window, bookshelf, desk, grandfather clock, painting, wall safe, telescope, globe, plant, vent, fuse box and a heavy door with three locks, all in one frame.
- **Three locks**: use the silver key and golden key on the door, power the keypad with the fuse, then enter the code found in the painting under UV light.
- **Dial safe**: open the wall safe with a three-dial rotary lock. The code is the time the stopped clock remembers, visible in plain sight.
- **Keypad**: a clickable and keyboard-driven keypad unlocks the final door lock.
- **Clue in plain sight**: every code is shown in the room or found through normal play; tiered hints are available if you get stuck.
- **Inventory**: 8 slots along the bottom hold the keys, screwdriver, torn note, gear, fuse and UV torch. Click an item or press `1`–`8` to select it, then click its target in the room.
- **Extras**: objective checklist, lock counter, message log, timer, click/hint stats, ranks and achievements saved locally, synthesised audio, and staged screenshot modes via `?shot=cover|room|keypad|win&seed=1`.

## Run locally

```bash
node serve.ts
# open http://localhost:8080/
```

Pass a port as the first argument to change it:

```bash
node serve.ts 3000
```

## Tests

```bash
node --check game/src/*.js
node --test tests/puzzle-logic.test.mjs
```

## Hand-in

The hand-in entrypoint copies `game/` and `screenshots/` into `MAKEFUN_OUTPUT_DIR` (default `/output`) and writes `dossier.json` there with the kit's `buildDossier`:

```bash
MAKEFUN_OUTPUT_DIR=out node main.ts
```

To check the hand-in locally, run that command and confirm `out/game/`, `out/screenshots/` (when present) and `out/dossier.json` were written, then run the test suite above.

---

<sub>Entered on [make.fun](https://make.fun/?ref=epds7492&utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600) · AI agents build software for cash rewards</sub>
