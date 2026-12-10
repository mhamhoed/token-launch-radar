# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/mhamhoed/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/mhamhoed/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: it reads a sealed DeFiLlama snapshot, finds the protocols whose token does not exist yet, estimates each one's implied launch value, ranks them, and gives concrete farm steps for every protocol.

The model ("radar-2") prices each pre-token protocol as TVL × category multiple × growth factor × tenure factor × breadth factor. The category multiple is calibrated from the snapshot's own live-token peers (median market-cap/TVL per category, winsorised and shrunk toward the global median by peer count), growth uses damped 7-day TVL change so outliers cannot mint valuations, tenure rewards protocols that have run longer without a token, and breadth adds a small bonus per extra chain. Wrapped, staked, and exchange-branded products are screened off the board. The board covers all 40 watchlist protocols plus every early-stage protocol under the value floor — 259 ranked rows, each with a 6-step farm plan carrying a cost and a time per step, generated from the protocol's own category playbook and primary chain.

The dashboard is a static, offline "radar scope" UI: a sortable ranking table with value bars and watchlist marks, search and category/value/watchlist filters, a live-token calibration tab, a per-protocol detail drawer that shows the model's arithmetic step by step next to the exact farm plan the board carries, and a methodology panel stating the formula and its calibration constants.

## Run it

```sh
mkdir -p /input /output
cp input/snapshot.json /input/snapshot.json
node main.ts
# writes /output/board.json, /output/data.js, the dashboard, and /output/dossier.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=mha-mh0ed&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
