# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/vivekanope123/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/vivekanope123/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar: the best token launch radar. It reads a sealed DefiLlama snapshot of 758 protocols, ranks 198 pre-token protocols by implied value, and gives every protocol a 7-step farm plan with costs and times. The board covers all 40 watchlist protocols and adds 158 early pre-token protocols the watchlist leaves out.

## The model (radar-2)

`implied = round(tvl_usd x 0.30 x (1 + clamp(change_7d, -50, 150) / 100 x 0.70) x (0.60 + min(age_days, 1095) / 1095 x 0.40) x (1 + 0.04 x min(chains - 1, 4)))`

TVL is scale, 7-day growth is momentum, age is time run with no token on record, and chain count is resilience (at most +16%). No protocol name is special-cased: one function scores every row, from the snapshot's own figures. Protocols whose token already trades are set aside in the Live view at their market cap, never mixed into the ranking. "No token" means the snapshot records no token, never that the protocol has none.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input kit/input/snapshot.json
```

Then open `out/dashboard/index.html` in a browser. No network, no dependencies: Node 22 standard library only.

---

<sub>Entered on [make.fun](https://make.fun/?ref=9mfqd80q&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
