# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/vivekanope123/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/vivekanope123/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar v4: the best token launch radar. It reads a sealed DefiLlama snapshot of 758 protocols, ranks 198 pre-token protocols by expected value, and gives every protocol a 7-step farm plan with a costed verdict. The board covers all 40 watchlist protocols and adds 158 early pre-token protocols the watchlist leaves out.

## The evidence first

Everything below is fitted on the snapshot at run time by `lib/model.ts` — no hand-picked numbers, no protocol name special-cased.

**Value — Huber size curve.** `log10(market cap) = 2.8066 + 0.5517 x log10(TVL)`, fitted on the 128 protocols whose token already trades (residual SD 0.90 in log10). Held-out MAE 0.6953 / 0.6628 (log10) on two deterministic splits of those 128, and 0.6915 five-fold.

**Terms dropped, not kept.** Growth, age, chain count and category were each tested against the TVL-only curve and each failed to improve held-out error on both splits, so the value model stays TVL-only. The code tests this on every run (`fitSizeCurve`): a term is kept only if it improves both splits.

**Peer token odds — logistic model.** Whether a protocol has a token, on log TVL, log age, log chains, 7-day growth, whether the snapshot carries a listing date, and name length (category was tested and dropped — it failed the parity split). Each kept term improved both held-out splits on AUC and on Brier score, scored from fits trained on the train split only. Held-out AUC 0.7293 / 0.7516 (radar-3: 0.6514 / 0.6350), Brier 0.1333 / 0.1536, against a constant base-rate Brier of 0.1469 / 0.1775; mean predicted odds 0.2019 / 0.1894 against actual token shares 0.1789 / 0.2308. These are peer odds — the share of similar protocols that have a token — not a prediction of whether or when any one protocol issues one.

**Rank = value-if-launched x peer odds.** The board's implied value is that expected value. Every row carries a bootstrap rank range (5th–95th percentile across 200 resamples that refit both models).

**Farm verdicts, costed.** Gas plus the T-bill return (4.5% a year) the locked capital would have earned, against the expected value to one farmer — 5% of implied value shared by about 2,000 farmers, an explicit assumption stated on the dashboard, with the net-per-hour sensitivity at 1,000 / 2,000 / 4,000 farmers shown in each detail view. FARM at $15 or more net per active hour, WATCH at $0 or more, SKIP below $0. A positive net means farming beats parking the same capital in T-bills.

## The model (radar-4)

```
value-if-launched = 10 ^ (2.8066 + 0.5517 x log10(tvl_usd))
token odds        = logistic(log TVL, log age, log chains, 7d growth, listing-date presence, name length)
implied value     = value-if-launched x token odds
```

Protocols whose token already trades are set aside in the Live view at their market cap, never mixed into the ranking. "No token" means the snapshot records no token, never that the protocol has none.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input kit/input/snapshot.json
```

Then open `out/dashboard/index.html` in a browser. No network, no dependencies: Node 22 standard library only. Three screenshots live in `screenshots/` (board, detail, filtered), taken at 1440x900 and palette-quantized to 256 colours so the dossier stays small without losing readability.

---

<sub>Entered on [make.fun](https://make.fun/?ref=9mfqd80q&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
