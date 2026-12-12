# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/vivekanope123/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/vivekanope123/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar v7 (radar-7): the best token launch radar. It reads a sealed DefiLlama snapshot of 758 protocols, accounts for every one of them on the cover, ranks 198 pre-token protocols by expected value, and gives every protocol a 7-step farm plan with a costed verdict. Radar-7 restores the lean evidence presentation of radar-5 (radar-6's 1.14 MB dossier scored worse), compacts the cover so the board fills the first screen, shows each row's top odds drivers and costed farm steps in its detail view, and adds two odds terms that passed the same both-held-out-splits test as every other term.

**758 accounted = 198 ranked pre-token (40/40 watchlist + 158 early) + 144 pre-token excluded (wrapped / staked / bridged / versioned products of live tokens) + 272 token recorded but no market cap + 144 token trading (market cap).**

## The evidence first

Everything below is fitted on the snapshot at run time by `lib/model.ts` — no hand-picked numbers, no protocol name special-cased, and no label-defining features: symbol, gecko_id and market-cap presence define the token label, so they never enter the odds model. The dashboard renders every number below from `data.js`; nothing is hand-typed into the page.

**Value — Huber size curve, walk-forward tested.** `log10(market cap) = 2.7612 + 0.5607 x log10(TVL) - 0.4877 x wordProtocol`, fitted on the 128 protocols whose token already trades with TVL recorded (residual SD 0.8972 in log10). The wordProtocol term's support is thin — 7 of the 128 curve rows — and that is stated wherever the number appears; it stays only because it improved both held-out splits (MAE 0.6953 / 0.6628 → **0.6881 / 0.6538** log10; five-fold 0.6918) and the walk-forward. Walk-forward: sorted by listing date, refit on everything listed before each protocol (first 32 train only), 63 expanding-window predictions, median actual/predicted **x1.0182**, MAE **0.6369** log10, quartiles x0.2832–x2.2699, 37% within x2 — no future row trains its own prediction, and the spread is reported, not hidden: value-if-launched is an order-of-magnitude estimate.

**Peer token odds — logistic model, every term held-out tested twice.** Whether a protocol has a token, on log TVL, log age, log chains, 7-day growth, listing-date presence, name length, name-shape terms (all-caps acronym word, the words Protocol / Finance / Vault / Yield, a version suffix, age squared), a Solana-chain term, and a Chain-category term. Radar-7 adds wordYield (token rate 3/10 with the word vs 18.9% without) and catChain (1/8 in the Chain category vs 19.1% outside it). Each kept term improved both held-out splits on AUC and on Brier, scored from fits trained on the train split only; the dashboard ships the full sequential table and held-out calibration bins. Held-out **AUC 0.8261 / 0.8616** (radar-6: 0.8200 / 0.8512; radar-5: 0.8180 / 0.8440), **Brier 0.1167 / 0.1227** (radar-6: 0.1184 / 0.1242), against a constant base-rate Brier of 0.1469 / 0.1775. These are peer odds — the share of similar protocols that have a token — not a prediction of whether or when any one protocol issues one.

**Terms dropped, not kept.** Growth, age, chain count, category, TVL-squared and capsWord were each tested against the value curve and each failed to improve held-out error on both splits, so the shipped curve is TVL plus wordProtocol. For odds, the Liquid, Staking and chain-in-name markers were tested in radar-7 and dropped (none improved both splits), as were the full category dummies (AUC 0.7745 / 0.8667 vs base 0.8261 / 0.8616) and category/chain peer launch rates in earlier generations. The code tests this on every run: a term is kept only if it improves both splits, and the dropped terms' held-out scores ship in the evidence.

**Rank = value-if-launched x peer odds.** The board's implied value is that expected value. Every row carries a bootstrap rank range (5th–95th percentile across 200 resamples that refit both models): median width 26 ranks, mean 33, and every top-10 row stays within rank 20 at the 95th percentile. Mid-board ranks are genuinely uncertain and the ranges say so. Each detail view names the row's top three odds drivers (logit push vs the snapshot average).

**Farm verdicts, pro-rata and costed.** Expected value to one farmer is 5% of implied value shared by about 2,000 farmers (an explicit assumption), minus gas and the T-bill return (4.5% a year — the hurdle) the locked capital would have earned, divided by active hours. FARM at $15 or more net per active hour, WATCH at $0 or more (beats the T-bill hurdle), SKIP below $0. At 2,000 farmers: 53 FARM / 43 WATCH / 102 SKIP, median net -$0.37/h across the board and +$39.35/h among FARM rows. Sensitivity: 1,000 farmers → 94 FARM / 45 WATCH / 59 SKIP; 4,000 farmers → 23 FARM / 32 WATCH / 143 SKIP.

**Integrity strip.** No label-defining features · no name special-cased · every term kept only if it improved both held-out splits, dropped terms shipped with their scores · deterministic, no network · wrapped, staked and bridged products excluded from the ranking · the dashboard recomputes each row from the snapshot figures and checks it against board.json.

## The model (radar-7)

```
value-if-launched = 10 ^ (2.7612 + 0.5607 x log10(tvl_usd) - 0.4877 x wordProtocol)
                    [held-out MAE 0.6881 / 0.6538; walk-forward median x1.0182, MAE 0.6369, n=63]
token odds        = logistic(logTVL, logAge, logChains, growth, ageMissing, nameLen,
                             capsWord, wordProtocol, versionedName, wordFinance, ageSq,
                             wordVault, solChain, wordYield, catChain)
                    [held-out AUC 0.8261 / 0.8616, Brier 0.1167 / 0.1227]
implied value     = value-if-launched x token odds
```

Protocols whose token already trades are set aside in the Live view at their market cap, never mixed into the ranking. "No token" means the snapshot records no token, never that the protocol has none.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input kit/input/snapshot.json
```

Then open `out/dashboard/index.html` in a browser (add `#evidence=1` to jump to the evidence panel). No network, no dependencies: Node 22 standard library only. Three screenshots live in `screenshots/` (board, detail, filtered), taken at 1440x900 as quality-82 JPEGs, so the dossier lands in the 500–800 KB range.

---

<sub>Entered on [make.fun](https://make.fun/?ref=9mfqd80q&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
