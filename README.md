# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/mhamhoed/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/mhamhoed/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar. It reads a sealed DeFiLlama snapshot, finds the protocols whose token does not exist yet, estimates each one's implied launch value, ranks them, and hands you a concrete farm plan for every protocol on the board.

The model ("radar-2") prices each pre-token protocol as TVL × category multiple × growth factor × tenure factor × breadth factor. The category multiple is calibrated from the snapshot's own live-token peers: the median market-cap/TVL of each category, winsorised and shrunk toward the global median by peer count, so a category with one peer cannot set a wild price on its own. Growth uses damped 7-day TVL change, so a single outlier week cannot mint a valuation. Tenure rewards protocols that have run longer without a token, and breadth adds a small bonus per extra chain. Wrapped, staked, and exchange-branded products are screened off the board. The board covers all 40 watchlist protocols plus every early-stage protocol under the value floor — 259 ranked rows, each with a 6-step farm plan that carries a cost and a time per step, built from the protocol's own category playbook and its primary chain.

The dashboard is a static, offline "radar scope" page: a sortable ranking table with value bars and watchlist marks, search and category/value/watchlist filters, a live-token calibration tab, a per-protocol detail drawer that shows the model's arithmetic step by step next to the exact farm plan the board carries, and a methodology panel stating the formula and its calibration constants.

## Run it

The grader mounts the sealed snapshot at `/input/snapshot.json` and runs the entrypoint:

```sh
node main.ts
# writes /output/board.json, /output/data.js, the dashboard, and /output/dossier.json
```

To run it locally against your own copy of the snapshot:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <path/to/snapshot.json>
```

The snapshot is competition input supplied at run time; it is deliberately not committed to this repository.

---

<sub>Entered on [make.fun](https://make.fun/?ref=mha-mh0ed&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
