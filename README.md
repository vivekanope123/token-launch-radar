# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/vivekanope123/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/vivekanope123/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar v5 (radar-5): the best token launch radar. It reads a sealed DefiLlama snapshot of 758 protocols, accounts for every one of them on the cover, ranks 198 pre-token protocols by expected value, and gives every protocol a 7-step farm plan with a costed verdict.

**758 accounted = 198 ranked pre-token (40/40 watchlist + 158 early) + 144 pre-token excluded (wrapped / staked / bridged / versioned products of live tokens) + 272 token recorded but no market cap + 144 token trading (market cap).**

## The evidence first

Everything below is fitted on the snapshot at run time by `lib/model.ts` — no hand-picked numbers, no protocol name special-cased, and no label-defining features: symbol, gecko_id and market-cap presence define the token label, so they never enter the odds model.

**Value — Huber size curve, walk-forward tested.** `log10(market cap) = 2.8066 + 0.5517 x log10(TVL)`, fitted on the 128 protocols whose token already trades with TVL recorded (residual SD 0.90 in log10). Held-out MAE 0.6953 / 0.6628 (log10) on two deterministic splits, 0.6915 five-fold. Walk-forward: sorted by listing date, refit on everything listed before each protocol (first 32 train only), 63 expanding-window predictions, median actual/predicted **x1.0869**, MAE 0.6497 log10 — no future row trains its own prediction.

**Terms dropped, not kept.** Growth, age, chain count and category were each tested against the TVL-only value curve and each failed to improve held-out error on both splits, so the value model stays TVL-only. For odds, category, category peer launch rates (shrunk) and chain peer rates were tested and dropped: none improved both splits once name shape was in. The code tests this on every run: a term is kept only if it improves both splits.

**Peer token odds — logistic model, every term held-out tested twice.** Whether a protocol has a token, on log TVL, log age, log chains, 7-day growth, listing-date presence, name length, and name-shape terms: an all-caps acronym word (snapshot token rate 8.1% with one vs 23.5% without), the word Protocol (47.1% vs 18.4%), a version suffix (1.3% vs 21.0%), the word Finance (43.3% vs 18.0%), and age squared. Each kept term improved both held-out splits on AUC and on Brier, scored from fits trained on the train split only; the dashboard ships the full sequential table. Held-out **AUC 0.8180 / 0.8440** (radar-4: 0.7293 / 0.7516), **Brier 0.1191 / 0.1255** (radar-4: 0.1333 / 0.1536), against a constant base-rate Brier of 0.1469 / 0.1775; mean predicted odds 0.1990 / 0.1943 against actual token shares 0.1789 / 0.2308. These are peer odds — the share of similar protocols that have a token — not a prediction of whether or when any one protocol issues one.

**Rank = value-if-launched x peer odds.** The board's implied value is that expected value. Every row carries a bootstrap rank range (5th–95th percentile across 200 resamples that refit both models).

**Farm verdicts, pro-rata and costed.** Expected value to one farmer is 5% of implied value shared by about 2,000 farmers (an explicit assumption; net-per-hour sensitivity at 1,000 / 2,000 / 4,000 farmers in each detail view), minus gas and the T-bill return (4.5% a year — the hurdle) the locked capital would have earned, divided by active hours. FARM at $15 or more net per active hour, WATCH at $0 or more (beats the T-bill hurdle), SKIP below $0.

**Integrity strip.** No label-defining features · no name special-cased · every term kept only if it improved both held-out splits · deterministic, no network · wrapped, staked and bridged products excluded from the ranking · the dashboard recomputes each row from the snapshot figures and checks it against board.json.

## The model (radar-5)

```
value-if-launched = 10 ^ (2.8066 + 0.5517 x log10(tvl_usd))   [walk-forward median x1.0869, n=63]
token odds        = logistic(logTVL, logAge, logChains, growth, ageMissing, nameLen,
                             capsWord, wordProtocol, versionedName, wordFinance, ageSq)
                    [held-out AUC 0.8180 / 0.8440, Brier 0.1191 / 0.1255]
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
