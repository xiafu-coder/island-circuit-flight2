# Island Circuit

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/xiafu-coder/island-circuit-flight2/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/xiafu-coder/island-circuit-flight2/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

Island Circuit is a golden-hour chase-view flight game over island water. Fly a light
propeller aircraft through a slalom of golden rings, haul cargo beacons down to the
coastal airstrip, or photograph recon flags low over the ridges — with fuel to manage,
a hull that punishes scrapes, stall and overspeed limits, analog airspeed and altitude
tapes, a heading ribbon, and a synthesised engine hum.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

The game is plain static ES modules under `game/` (no build step, no network): 
`node main.ts` hands the entry in (it copies `game/` and `screenshots/` and writes the
dossier with the kit's vendored library).

Controls: WASD or arrow keys fly, Shift/Ctrl or the mouse wheel sets the throttle,
M mutes. Press 1, 2 or 3 on the title screen to pick a mission.

---

<sub>[make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
