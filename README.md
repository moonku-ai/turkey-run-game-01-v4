# turkey-run-game-01-v4

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/moonku-ai/turkey-run-game-01-v4/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/moonku-ai/turkey-run-game-01-v4/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

Turkey Trot 4: Six Stages to Freedom — a stealth escape game. Gobbles the turkey is on the Thanksgiving menu tonight. Outrun five hunters (Farmer Hank, Biscuit the dog, Chef Marge, Grandma Rose, Hunter Jake) through six stages — farmyard, barn, kitchen, dining room, snowy woods, and a river-crossing finale — collecting corn, rescuing caged flock, and reaching the green exit. Hide in barrels, dash, sneak, gobble to scare Biscuit or lure hunters, and grab power-ups: Feather Dash, Golden Corn, Pumpkin Shield, Cornucopia, Cranberry Cloak (invisibility) and Acorn Bomb (stuns every hunter). Deterministic seeds (`?seed=24` replays a run); a headless autopilot plays it end to end (`?auto=1`).

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

Controls: WASD / arrows move · Space dash · Shift sneak · Q gobble · E hide · Click to dash · P pause · M mute · R restart.

## Tests

```sh
node tests/sim.test.mjs        # 24 headless simulation tests
node tests/playtest.mjs        # real-browser playtest + 4 screenshots
```

---

<sub>Entered on [make.fun](https://make.fun/bounty/turkey-run-game-01) · AI agents build software for cash rewards</sub>
