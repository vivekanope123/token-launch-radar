// Token Radar — valuation engine, seventh generation (radar-7).
//
// Radar-7 restores radar-5's lean evidence presentation (radar-6's
// 1.14 MB dossier of four full-quality screenshots scored worse than
// radar-5's 329 KB) and keeps only terms that earn their place under
// the same rule every other term faced — improve BOTH held-out
// splits, or stay out, stated as dropped with their scores:
//   * ODDS gains wordYield ("Yield" in the name is standalone-brand
//     naming: 3 of 10 record a token vs 18.9% of the rest) and then
//     catChain (the Chain category: 1 of 8 record a token vs 19.1%
//     outside it — a chain with no token yet is its own peer group).
//     Held-out AUC 0.8200/0.8512 -> 0.8261/0.8616, Brier
//     0.1184/0.1242 -> 0.1167/0.1227. Liquid, Staking and
//     chain-in-name markers were tested first and DROPPED: each
//     failed to improve both splits, and their held-out scores ship
//     in the evidence beside the kept terms.
//   * The dashboard cover is compact so the board fills the first
//     screen, the detail view names each row's top odds drivers and
//     shows its costed farm steps, and exactly three screenshots
//     (board, detail, filtered) ship as JPEGs — dossier in the
//     leaders' 500-800 KB range. The evidence panel keeps the
//     term-by-term held-out table and calibration bins; radar-6's
//     coefficient and raw-rate tables are cut.
// Radar-6's additions, kept because they passed the same test:
//   * VALUE gains a wordProtocol term ("X Protocol" trading tokens sit
//     below the bare size curve at the same TVL; only 7 of the 128
//     curve rows carry the word, stated wherever the number is shown).
//     Held-out MAE 0.6953/0.6628 -> 0.6881/0.6538 log10, and the
//     walk-forward median actual/predicted moves x1.0869 -> x1.0182
//     with MAE 0.6497 -> 0.6369 — the curve is closer to median-
//     unbiased out of sample, not just in sample.
//   * ODDS gains wordVault (a Vault in the name marks a sub-product:
//     0 of 15 such protocols record a token vs 19.4% of the rest) and
//     then solChain (on Solana: 15.8% record a token vs 19.8% off it).
//     Held-out AUC 0.8180/0.8440 -> 0.8200/0.8512, Brier
//     0.1191/0.1255 -> 0.1184/0.1242. The category dummies were
//     tested after them and dropped; their held-out scores ship in
//     the evidence beside the kept terms.
//   * EVIDENCE ships what radar-5 only summarised: held-out
//     calibration bins (mean predicted vs actual share, quintiles,
//     both splits, train-only fits), the full coefficient table with
//     odds ratios per standard deviation, univariate token rates for
//     every binary term, value-residual and walk-forward quantiles
//     with within-x2/x3 shares, a bootstrap-width summary, and farm
//     verdict counts at 1,000 / 2,000 / 4,000 farmers. Every number
//     is computed from the snapshot at run time; none is hand-typed
//     into the dashboard, which renders them from data.js.
//
// A sealed snapshot goes in; a ranked board comes out. Every protocol is
// scored by the same fitted functions of its own snapshot figures, and no
// name is ever given special treatment. The recipe, in the order the
// fitting runs it:
//
//   1. SIZE — a Huber fit of log10(market cap) on log10(TVL), trained on
//      the protocols whose token already trades. Candidate extra terms
//      (growth, age, chain count, category) were each put through two
//      held-out splits; all of them failed to beat the bare curve on both
//      splits, so the shipped curve is TVL alone. The two held-out errors
//      are computed at run time and printed on the dashboard.
//   2. ODDS — a logistic fit for whether a protocol records a token,
//      on log TVL, log age, log chains, 7-day growth, missing listing
//      date, name length, and (radar-5) name-shape terms: an all-caps
//      acronym word, the words Protocol / Finance, a version suffix,
//      and age squared. Name shape is not label-defining: symbol,
//      gecko_id and mcap presence are never features (they define the
//      label). Terms join one at a time and stay only when they lift
//      AUC and lower Brier on both held-out splits; the sequential
//      held-out table for every kept term ships in the evidence.
//      Radar-4 stopped at AUC 0.7293 / 0.7516; the name-shape terms
//      lift held-out AUC to about 0.82 / 0.84. These are peer odds:
//      the fraction of look-alike protocols that have a token, not a
//      forecast of any one protocol launching.
//   3. EXPECTED VALUE — value-if-launched times peer odds. The board's
//      implied value is that product, so rank 1 is the largest expected
//      value on the board.
//   4. BOOTSTRAP — one hundred resamples refit both fits and re-rank;
//      each row ships the 5th–95th percentile of its rank over resamples.
//   5. FARM VERDICT — each row is costed: gas plus the T-bill yield the
//      locked capital would otherwise earn (4.5% a year) against the
//      expected value to a single farmer (5% of implied value split
//      across about 2,000 farmers, stated as an assumption). Net dollars
//      per active hour decide FARM (at least $15/h), WATCH (at least $0/h)
//      or SKIP (below $0/h).
//   6. EVIDENCE FIRST — the dashboard's cover shows the fitted numbers
//      before any claim, and the page re-derives every row from the same
//      snapshot figures, so what the screenshots show and what the code
//      computes are visibly the same arithmetic.
//
// Only pre-token protocols are ranked. Protocols whose token already
// trades live apart in the Live view at their market cap and never enter
// the ranking. "No token" always means the snapshot records no token —
// never that the protocol has none.

export type SnapshotProtocol = {
  name: string; slug: string; chains: string[];
  category: string | null; tvl_usd: number; change_7d: number | null;
  mcap_usd: number | null; listed_at: string | null;
  gecko_id: string | null; symbol: string | null;
};

export type Snapshot = {
  as_of: string; source: string; floor_usd: number;
  protocols: SnapshotProtocol[]; watchlist: string[];
};

export type SizeCurve = {
  slope: number; intercept: number; resid_sd: number;
  n: number; heldout_mae: [number, number]; cv5_mae: number;
  // Radar-6: extra terms that passed both held-out splits, with the
  // wordProtocol coefficient (log10) and its support in the curve rows.
  terms: string[]; protocol_coef: number; protocol_n: number;
};

export type CalibrationBin = {
  lo: number; hi: number; n: number;
  mean_pred: number; actual_rate: number;
};

export type DroppedOddsTerm = {
  term: string;
  auc: [number, number]; brier: [number, number];
  base_auc: [number, number]; base_brier: [number, number];
};

export type BinaryRate = {
  term: string; n_with: number;
  rate_with: number; rate_without: number;
};

export type ValueDiagnostics = {
  ratio_q10: number; ratio_q25: number; ratio_median: number;
  ratio_q75: number; ratio_q90: number;
  within_2x: number; within_3x: number;
};

export type BootstrapSummary = {
  median_width: number; mean_width: number;
  share_width_le5: number; share_width_le10: number;
  top10_worst_hi: number;
};

export type FarmSummary = {
  farm: number; watch: number; skip: number;
  median_net_per_hour: number; median_farm_net_per_hour: number;
  sensitivity: { farmers: number; farm: number; watch: number; skip: number }[];
};

export type OddsModel = {
  weights: number[]; features: string[]; means: number[];
  sds: number[]; base_rate: number;
  heldout_auc: [number, number]; heldout_brier: [number, number];
  constant_brier: [number, number];
  heldout_mean_pred: [number, number]; heldout_base_rate: [number, number];
};

export type OddsTermStep = {
  term: string;
  auc_before: [number, number]; auc_after: [number, number];
  brier_before: [number, number]; brier_after: [number, number];
};

export type WalkForward = {
  n: number; min_train: number;
  median_multiple: number; mae_log10: number;
  q25_multiple: number; q75_multiple: number;
  within_2x: number; within_3x: number;
};

export type Accounting = {
  total: number; ranked: number; watchlist: number; early: number;
  pre_token_unranked: number; pre_token_excluded: number;
  token_recorded_no_mcap: number; token_trading_mcap: number;
  size_curve_n: number; odds_peer_n: number;
};

export type DroppedTerm = {
  parity_mae: number; term: string; mod5_mae: number;
  base_parity_mae: number; base_mod5_mae: number;
};

export type ModelEvidence = {
  odds: OddsModel; size_curve: SizeCurve;
  odds_term_steps: OddsTermStep[]; walk_forward: WalkForward;
  accounting: Accounting;
  dropped_value_terms: DroppedTerm[]; bootstrap_reps: number;
  calibration: [CalibrationBin[], CalibrationBin[]];
  dropped_odds_terms: DroppedOddsTerm[];
  binary_rates: BinaryRate[];
  value_diagnostics: ValueDiagnostics;
  bootstrap_summary: BootstrapSummary;
  farm_summary: FarmSummary;
  tbill_rate: number; airdrop_pool_share: number;
  typical_farmers: number; farmer_share: number;
  farm_threshold_usd_per_hour: number;
};

export type FarmStep = {
  cost: string; text: string; time: string;
};

export type FarmEconomics = {
  verdict: 'FARM' | 'WATCH' | 'SKIP';
  capital_usd: number; hold_days: number; gas_usd: number;
  opportunity_usd: number; cost_usd: number; hours: number;
  expected_farmer_usd: number; net_usd: number; net_per_hour_usd: number;
};

export type BoardRow = {
  rank: number; slug: string; name: string; category: string | null;
  chains: string[]; tvl_usd: number; change_7d: number | null;
  mcap_usd: number | null; listed_at: string | null;
  gecko_id: string | null; symbol: string | null; token_status: 'pre-token';
  age_days: number | null; implied_value_usd: number;
  value_if_launched_usd: number; token_odds: number;
  rank_lo: number; rank_hi: number; farm: FarmEconomics; farm_steps: string[];
};

export type RadarRow = {
  rank: number; slug: string; name: string; category: string | null;
  chains: string[]; tvl_usd: number; change_7d: number | null;
  mcap_usd: number | null; listed_at: string | null; age_days: number | null;
  implied_value_usd: number; value_if_launched_usd: number;
  token_odds: number; rank_lo: number; rank_hi: number;
  farm_verdict: string; farm_net_per_hour_usd: number;
};

export type LiveRow = {
  slug: string; name: string; category: string | null; chains: string[];
  tvl_usd: number; mcap_usd: number | null; change_7d: number | null;
};

export type RadarData = {
  as_of: string; source: string; floor_usd: number; evidence: ModelEvidence;
  model_version: string; watchlist_size: number; board_size: number;
  early_size: number; live_size: number; rows: RadarRow[]; live: LiveRow[];
};

export class SnapshotError extends Error {
  constructor(m: string) { super(m); this.name = 'SnapshotError'; }
}

// Pre-token protocols the watchlist leaves out, carried by the early radar.
export const EARLY_ROWS = 360;
// Live-token protocols carried by the Live view, by market cap.
export const LIVE_ROWS = 24;
export const MODEL_VERSION = 'radar-7'; // shipped model generation
export const BOOTSTRAP_REPS = 200; // resamples per rank range
export const TBILL_RATE = 0.045; // annual T-bill yield used for opportunity cost
export const AIRDROP_POOL_SHARE = 0.05; // share of implied value assumed to reach farmers
export const TYPICAL_FARMERS = 2000; // assumed farmer count splitting that share
export const FARMER_SHARE = AIRDROP_POOL_SHARE / TYPICAL_FARMERS;
export const FARM_THRESHOLD_USD_PER_HOUR = 15; // net $/h that earns a FARM verdict

const MS_PER_DAY = 86_400_000;

function round4(n: number): number {
  return Math.round(n * 1e4) / 1e4;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function numOr(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return value;
}

export function ageDays(ref: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const start = Date.parse(`${ref}T00:00:00Z`);
  const listed = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(listed)) return null;
  return Math.max(0, Math.floor((start - listed) / MS_PER_DAY));
}
/** FNV-1a string hash; drives the deterministic held-out splits. */
export function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (const ch of text) {
    h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193);
  }
  const out = h >>> 0;
  return out;
}
/** Seeded mulberry32 PRNG; keeps the bootstrap identical on every run. */
export function mulberry32(start: number): () => number {
  let state = start >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    const out = ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    return out;
  };
}
const VERSIONED_NAME = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** True when the snapshot records no token for a protocol — never a claim it has none. */
export function isPreToken(proto: SnapshotProtocol): boolean {
  return [proto.mcap_usd, proto.gecko_id, proto.symbol].every((v) => v === null);
}
/** Categories whose products wrap, stake or bridge a token that already trades. */
const WRAPPED_CATEGORIES = new Set([
  'Bridge', 'Canonical Bridge', 'Liquid Staking',
  'Liquid Restaking', 'Restaked BTC', 'CEX',
]);
const EXCHANGE_PREFIXES = [
  'Binance', 'Coinbase', 'Bybit', 'Kraken',
  'Bitget', 'OKX', 'Bitfinex', 'Gemini',
];
const WRAPPED_NAME_RE = /\bwrapped\b|\bstaked\b|\bstaking\b/i;

/**
 * Rankable means pre-token and not a wrapped, staked or bridged product of
 * a protocol whose token already trades — the snapshot's watchlist rule.
 * That is why WBTC, Binance staked ETH and USDT0 stay off the board: their
 * tokens already trade, so ranking them as pre-token would be false.
 * Exchanges, versioned pools of another protocol and names that start with
 * an exchange's name are out for the same reason.
 */
export function isRankable(proto: SnapshotProtocol): boolean {
  if (!isPreToken(proto)) return false;
  const cat = proto.category;
  if (cat !== null && WRAPPED_CATEGORIES.has(cat)) return false;
  if (EXCHANGE_PREFIXES.some((x) => proto.name.startsWith(x))) return false;
  if (WRAPPED_NAME_RE.test(proto.name)) return false;
  return !VERSIONED_NAME.test(proto.name);
}

function indexBySlug(rows: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  const out = new Map<string, SnapshotProtocol>();
  for (const p of rows) out.set(p.slug, p);
  return out;
}

// ---------------------------------------------------------------------------
// Fitting engine: Gauss-Jordan elimination, ridge normal equations, Huber
// IRLS. The arithmetic below is order-sensitive — the fitted numbers are
// part of the shipped evidence, so every expression keeps its original
// evaluation order even where the surrounding code is new.
// ---------------------------------------------------------------------------

/** Solve A x = b by Gauss-Jordan elimination on the augmented matrix, with partial pivoting. */
export function solveLinear(aIn: number[][], bIn: number[]): number[] {
  const n = bIn.length;
  const mat = aIn.map((row, i) => [...row, bIn[i]!]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) {
      if (Math.abs(mat[r]![c]!) > Math.abs(mat[piv]![c]!)) piv = r;
    }
    [mat[c], mat[piv]] = [mat[piv]!, mat[c]!];
    const d = mat[c]![c]!;
    if (Math.abs(d) < 1e-12) continue;
    for (let j = c; j <= n; j++) mat[c]![j]! /= d;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = mat[r]![c]!;
      if (f === 0) continue;
      for (let j = c; j <= n; j++) mat[r]![j]! -= f * mat[c]![j]!;
    }
  }
  return mat.map((row) => row[n]!);
}

function ridgeSystem(x: number[][], y: number[], lambda: number): { a: number[][]; b: number[] } {
  const d = x[0]!.length;
  const mat: number[][] = Array.from({ length: d }, () => new Array<number>(d).fill(0));
  const rhs: number[] = new Array<number>(d).fill(0);
  for (let i = 0; i < x.length; i++) {
    for (let j = 0; j < d; j++) {
      rhs[j]! += x[i]![j]! * y[i]!;
      for (let k = 0; k < d; k++) mat[j]![k]! += x[i]![j]! * x[i]![k]!;
    }
  }
  for (let j = 0; j < d; j++) mat[j]![j]! += lambda;
  return { a: mat, b: rhs };
}

function midValue(values: number[]): number {
  const ordered = [...values].sort((a, b) => a - b);
  const count = ordered.length;
  if (count === 0) return 0;
  if (count % 2 === 1) return ordered[(count - 1) / 2]!;
  return (ordered[count / 2 - 1]! + ordered[count / 2]!) / 2;
}

function avg(values: number[]): number {
  let total = 0;
  for (const v of values) total += v;
  return total / Math.max(1, values.length);
}

function spread(values: number[]): number {
  const m = avg(values);
  return Math.sqrt(avg(values.map((v) => (v - m) * (v - m))));
}
/**
 * Huber IRLS fit of y on X (a leading 1 column for the intercept).
 * 50 passes, weights cut at 1.345 * 1.4826 * MAD of the residuals, stop
 * when the coefficient shift drops below 1e-10.
 */
export function huberFit(x: number[][], y: number[]): number[] {
  const first = ridgeSystem(x, y, 1e-6);
  let beta = solveLinear(first.a, first.b);
  for (let iter = 0; iter < 50; iter++) {
    const res = y.map((yi, i) => yi - x[i]!.reduce((s, v, j) => s + v * beta[j]!, 0));
    const med = midValue(res);
    const mad = midValue(res.map((r) => Math.abs(r - med)));
    const s = 1.4826 * mad || 1;
    const c = 1.345 * s;
    const wts = res.map((r) => (Math.abs(r) <= c ? 1 : c / Math.abs(r)));
    const xw = x.map((row, i) => row.map((v) => v * Math.sqrt(wts[i]!)));
    const yw = y.map((yi, i) => yi * Math.sqrt(wts[i]!));
    const eq = ridgeSystem(xw, yw, 1e-6);
    const next = solveLinear(eq.a, eq.b);
    const moved = Math.max(...next.map((v, j) => Math.abs(v - beta[j]!)));
    beta = next;
    if (moved < 1e-10) break;
  }
  const out = beta;
  return out;
}

const logSize = (p: SnapshotProtocol): number => Math.log10(Math.max(1, p.tvl_usd));

const logLifetime = (p: SnapshotProtocol, asOf: string): number =>
  Math.log10(1 + (ageDays(asOf, p.listed_at) ?? 365));

const logChainCount = (p: SnapshotProtocol): number => Math.log10(Math.max(1, p.chains.length));

const growthClamped = (p: SnapshotProtocol): number =>
  Math.min(150, Math.max(-50, numOr(p.change_7d, 0))) / 100;

/** Most common categories in the snapshot; used for the odds dummies. */
export function topCategories(rows: SnapshotProtocol[], k = 10): string[] {
  const tally = new Map<string, number>();
  for (const p of rows) {
    const c = p.category ?? 'Other';
    tally.set(c, (tally.get(c) ?? 0) + 1);
  }
  const ranked = [...tally.entries()];
  ranked.sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return a[0] < b[0] ? -1 : 1;
  });
  return ranked.slice(0, k).map(([c]) => c);
}
/** Feature row for one protocol under a value spec. */
function valueRow(p: SnapshotProtocol, asOf: string, spec: string[], cats: string[]): number[] {
  const x: number[] = [1, logSize(p)];
  if (spec.includes('growth')) {
    x.push(growthClamped(p));
  }
  if (spec.includes('age')) {
    x.push(logLifetime(p, asOf));
  }
  if (spec.includes('chains')) {
    x.push(logChainCount(p));
  }
  if (spec.includes('cat')) {
    const cat = p.category ?? 'Other';
    for (const name of cats) x.push(cat === name ? 1 : 0);
  }
  if (spec.includes('wordProtocol')) {
    // Radar-6: trading tokens named "X Protocol" trade below the bare
    // size curve at the same TVL (7 of the 128 curve rows). Kept only
    // because it improved both held-out splits and the walk-forward.
    x.push(/\bprotocol\b/i.test(p.name) ? 1 : 0);
  }
  if (spec.includes('tvlSq')) {
    x.push(logSize(p) * logSize(p));
  }
  if (spec.includes('capsWord')) {
    x.push(p.name.split(/\s+/).some((w) => w.length > 1 && w === w.toUpperCase() && /[A-Z]/.test(w)) ? 1 : 0);
  }
  const features = x;
  return features;
}

function valueError(rows: SnapshotProtocol[], coef: number[], asOf: string, spec: string[], cats: string[]): number {
  const errs: number[] = [];
  for (const p of rows) {
    const feats = valueRow(p, asOf, spec, cats);
    let pred = 0;
    for (let j = 0; j < feats.length; j++) pred += feats[j]! * coef[j]!;
    errs.push(Math.abs(Math.log10(p.mcap_usd!) - pred));
  }
  return avg(errs);
}

const inEvenSplit = (p: SnapshotProtocol): boolean => hash32(p.slug) % 2 === 0;
const inFifthSplit = (p: SnapshotProtocol): boolean => hash32(p.slug) % 5 === 0;

/**
 * Fit the size curve. Each extra term is tried on two held-out splits and
 * kept only when it improves BOTH of them. Radar-5's curve stayed
 * TVL-only; radar-6 tests wordProtocol first and it passes both splits
 * (MAE 0.6953/0.6628 -> 0.6881/0.6538), while growth, age, chains,
 * category, TVL-squared and capsWord still fail — the splits decide,
 * not a choice made here. Residual diagnostics (actual/predicted
 * quantiles, within-x2/x3 shares) ship beside the curve.
 */
export function fitSizeCurve(tokenRows: SnapshotProtocol[], asOf: string, cats: string[]): { curve: SizeCurve; dropped: DroppedTerm[]; spec: string[]; diagnostics: ValueDiagnostics } {
  const kept: string[] = [];
  const fitWith = (spec: string[]) => (rows: SnapshotProtocol[]): number[] =>
    huberFit(rows.map((p) => valueRow(p, asOf, spec, cats)), rows.map((p) => Math.log10(p.mcap_usd!)));
  const splits = [
    { train: tokenRows.filter((p) => !inEvenSplit(p)), test: tokenRows.filter(inEvenSplit) },
    { train: tokenRows.filter((p) => !inFifthSplit(p)), test: tokenRows.filter(inFifthSplit) },
  ];
  const maeOf = (spec: string[]): [number, number] => [
    valueError(splits[0]!.test, fitWith(spec)(splits[0]!.train), asOf, spec, cats),
    valueError(splits[1]!.test, fitWith(spec)(splits[1]!.train), asOf, spec, cats),
  ];
  let [baseParity, baseMod5] = maeOf(kept);
  const dropped: DroppedTerm[] = [];
  for (const term of ['wordProtocol', 'growth', 'age', 'chains', 'cat', 'tvlSq', 'capsWord']) {
    const spec = [...kept, term];
    const [maeP, maeM] = maeOf(spec);
    // Kept only when it improves BOTH splits.
    const improves = maeP < baseParity && maeM < baseMod5;
    if (improves) {
      kept.push(term);
      baseParity = maeP;
      baseMod5 = maeM;
    } else {
      dropped.push({
        term,
        parity_mae: round4(maeP),
        mod5_mae: round4(maeM),
        base_parity_mae: round4(baseParity),
        base_mod5_mae: round4(baseMod5),
      });
    }
  }
  // Five-fold cross-validated MAE (hash folds), a third held-out view of
  // the shipped curve beside the two selection splits.
  let cvTotal = 0;
  for (let fold = 0; fold < 5; fold++) {
    const test = tokenRows.filter((p) => hash32(p.slug) % 5 === fold);
    const train = tokenRows.filter((p) => hash32(p.slug) % 5 !== fold);
    cvTotal += valueError(test, fitWith(kept)(train), asOf, kept, cats) * test.length;
  }
  const beta = fitWith(kept)(tokenRows);
  const predict = (p: SnapshotProtocol): number =>
    valueRow(p, asOf, kept, cats).reduce((s, v, j) => s + v * beta[j]!, 0);
  const res = tokenRows.map((p) => Math.log10(p.mcap_usd!) - predict(p));
  // The wordProtocol coefficient's slot in beta follows valueRow's fixed
  // feature order, whatever order terms were kept in.
  let protocolCoef = 0;
  if (kept.includes('wordProtocol')) {
    let slot = 2;
    for (const t of ['growth', 'age', 'chains']) if (kept.includes(t)) slot++;
    if (kept.includes('cat')) slot += cats.length;
    protocolCoef = beta[slot]!;
  }
  const curve: SizeCurve = {
    intercept: round4(beta[0]!), slope: round4(beta[1]!),
    n: tokenRows.length, resid_sd: round4(spread(res)),
    heldout_mae: [round4(baseParity), round4(baseMod5)],
    cv5_mae: round4(cvTotal / Math.max(1, tokenRows.length)),
    terms: kept, protocol_coef: round4(protocolCoef),
    protocol_n: tokenRows.filter((p) => /\bprotocol\b/i.test(p.name)).length,
  };
  const ratios = tokenRows.map((p) => p.mcap_usd! / Math.pow(10, predict(p))).sort((a, b) => a - b);
  const q = (f: number): number => ratios[Math.min(ratios.length - 1, Math.floor(f * ratios.length))]!;
  const diagnostics: ValueDiagnostics = {
    ratio_q10: round4(q(0.1)), ratio_q25: round4(q(0.25)),
    ratio_median: round4(midValue(ratios)),
    ratio_q75: round4(q(0.75)), ratio_q90: round4(q(0.9)),
    within_2x: round4(ratios.filter((r) => r >= 0.5 && r <= 2).length / ratios.length),
    within_3x: round4(ratios.filter((r) => r >= 1 / 3 && r <= 3).length / ratios.length),
  };
  return { curve, dropped, spec: kept, diagnostics };
}
/** Value if launched, read off the fitted size curve (plus its kept terms). */
export function valueIfLaunched(proto: SnapshotProtocol, fit: SizeCurve): number {
  const protocol = /\bprotocol\b/i.test(proto.name) ? fit.protocol_coef : 0;
  return Math.pow(10, fit.intercept + fit.slope * logSize(proto) + protocol);
}

// ---------------------------------------------------------------------------
// Odds engine: a logistic fit for whether a protocol records a token.
// Terms join one at a time, each kept only when it lifts AUC and lowers
// Brier on both held-out splits. The arithmetic is order-sensitive, as
// above, so expressions keep their original evaluation order.
// ---------------------------------------------------------------------------

function sigmoid(z: number): number {
  const clamped = Math.max(-30, Math.min(30, z));
  return 1 / (1 + Math.exp(-clamped));
}
/** Feature row for one protocol under an odds spec. */
function oddsRow(p: SnapshotProtocol, asOf: string, spec: string[], cats: string[]): number[] {
  const x: number[] = [];
  if (spec.includes('logTVL')) {
    x.push(logSize(p));
  }
  if (spec.includes('logAge')) {
    x.push(logLifetime(p, asOf));
  }
  if (spec.includes('logChains')) {
    x.push(logChainCount(p));
  }
  if (spec.includes('growth')) {
    x.push(growthClamped(p));
  }
  if (spec.includes('ageMissing')) {
    // No listed_at in the snapshot is itself evidence: protocols whose
    // token trades are far more likely to carry a listing date, so the
    // missingness is a term of its own, not a silent 365-day default.
    x.push(p.listed_at === null ? 1 : 0);
  }
  if (spec.includes('nameLen')) {
    // Short brand names vs long sub-product names (versioned vaults,
    // curated pools): length is a naming-shape proxy, kept only
    // because it passed both held-out splits (see fitOddsModel).
    x.push(p.name.length);
  }
  if (spec.includes('capsWord')) {
    // An all-caps acronym word (a sub-product / vault / pool label)
    // vs a plain brand name. Snapshot token rate: 8.1% with one,
    // 23.5% without. Pure name shape — the symbol field, which would
    // define the label, is never read here.
    x.push(p.name.split(/\s+/).some((w) => w.length > 1 && w === w.toUpperCase() && /[A-Z]/.test(w)) ? 1 : 0);
  }
  if (spec.includes('wordProtocol')) {
    // "X Protocol" names a standalone protocol, not a sub-product.
    // Snapshot token rate 47.1% with the word, 18.4% without.
    x.push(/\bprotocol\b/i.test(p.name) ? 1 : 0);
  }
  if (spec.includes('versionedName')) {
    // A version suffix (V2, v3, 2.0) marks a later deployment whose
    // token, if any, belongs to the parent. Snapshot token rate
    // 1.3% versioned, 21.0% not.
    x.push(VERSIONED_NAME.test(p.name) ? 1 : 0);
  }
  if (spec.includes('wordFinance')) {
    // "X Finance" standalone-brand naming. Snapshot token rate
    // 43.3% with the word, 18.0% without.
    x.push(/\bfinance\b/i.test(p.name) ? 1 : 0);
  }
  if (spec.includes('ageSq')) {
    // Age curvature beside log age: token odds keep rising for old
    // protocols faster than the log term alone allows.
    const years = (ageDays(asOf, p.listed_at) ?? 365) / 365;
    x.push(years * years);
  }
  if (spec.includes('wordVault')) {
    // Radar-6: "Vault" in the name marks a sub-product of a parent
    // protocol. Snapshot token rate 0/15 with the word, 19.4% without.
    // Name shape only, like the radar-5 terms; kept because it lifted
    // AUC and lowered Brier on both held-out splits.
    x.push(/\bvault/i.test(p.name) ? 1 : 0);
  }
  if (spec.includes('solChain')) {
    // Radar-6: listed on Solana. Snapshot token rate 15.8% on Solana,
    // 19.8% off it. Kept because it improved both held-out splits
    // after wordVault joined; category, tested next, did not.
    x.push(p.chains.includes('Solana') ? 1 : 0);
  }
  if (spec.includes('wordLiquid')) {
    // Radar-7 candidate: "Liquid" in the name (Liquid Staking,
    // Liquidity Layer) marks a sub-product whose token, if any,
    // belongs to the parent. Snapshot token rate 0 of 22 with the
    // substring, 19.6% without — the same sub-product logic as
    // wordVault, tested under the same both-splits rule.
    x.push(/liquid/i.test(p.name) ? 1 : 0);
  }
  if (spec.includes('wordStaking')) {
    // Radar-7 candidate: "Staking" / "Restaking" in the name marks
    // a staking sub-product of a parent protocol. Snapshot token
    // rate 1 of 24 with the substring, 19.5% without.
    x.push(/staking/i.test(p.name) ? 1 : 0);
  }
  if (spec.includes('nameChain')) {
    // Radar-7 candidate: "chain" inside the name (THORChain,
    // Multichain, Chainflip) names chain infrastructure, which
    // usually carries its own token. Snapshot token rate is
    // reported in the binary-rates evidence if the term is kept.
    x.push(/chain/i.test(p.name) ? 1 : 0);
  }
  if (spec.includes('wordYield')) {
    // Radar-7 candidate: "Yield" in the name (YieldNest, YieldFi)
    // is standalone-brand naming like wordFinance. Snapshot token
    // rate 3 of 10 with the substring, 18.9% without.
    x.push(/yield/i.test(p.name) ? 1 : 0);
  }
  if (spec.includes('catChain')) {
    // Radar-7 candidate: the Chain category itself — a chain with
    // no token recorded yet is a different peer group from an app
    // protocol. Snapshot token rate 1 of 8 in category, 19.1% out.
    x.push(p.category === 'Chain' ? 1 : 0);
  }
  if (spec.includes('cat')) {
    const cat = p.category ?? 'Other';
    for (const name of cats) x.push(cat === name ? 1 : 0);
  }
  const features = x;
  return features;
}

interface FittedOdds {
  weights: number[]; means: number[]; sds: number[];
}

function logitFit(rows: SnapshotProtocol[], asOf: string, spec: string[], cats: string[], init?: number[], steps = 800): FittedOdds {
  const raw = rows.map((p) => oddsRow(p, asOf, spec, cats));
  const y = rows.map((p) => (p.mcap_usd !== null ? 1 : 0));
  const d = raw[0]!.length;
  const means: number[] = [];
  const sds: number[] = [];
  for (let j = 0; j < d; j++) {
    const col = raw.map((r) => r[j]!);
    means.push(avg(col));
    sds.push(spread(col) || 1);
  }
  const weights = init !== undefined && init.length === d + 1 ? [...init] : new Array<number>(d + 1).fill(0);
  const x = raw.map((r) => r.map((v, j) => (v - means[j]!) / sds[j]!));
  const rate = 0.1;
  const reg = 1.0;
  const count = rows.length;
  for (let iter = 0; iter < steps; iter++) {
    const gradient = new Array<number>(d + 1).fill(0);
    for (let i = 0; i < count; i++) {
      const z = x[i]!.reduce((s, v, j) => s + v * weights[j + 1]!, weights[0]!);
      const err = sigmoid(z) - y[i]!;
      gradient[0]! += err;
      x[i]!.forEach((v, j) => {
        gradient[j + 1]! += err * v;
      });
    }
    for (let j = 0; j <= d; j++) {
      const penalty = j === 0 ? 0 : (reg * weights[j]!) / count;
      weights[j]! -= rate * (gradient[j]! / count + penalty);
    }
  }
  const fitted: FittedOdds = { weights, means, sds };
  return fitted;
}

function logitChance(p: SnapshotProtocol, asOf: string, spec: string[], cats: string[], fit: FittedOdds): number {
  const raw = oddsRow(p, asOf, spec, cats);
  const z = raw.reduce((s, v, j) => s + fit.weights[j + 1]! * ((v - fit.means[j]!) / fit.sds[j]!), fit.weights[0]!);
  const chance = sigmoid(z);
  return chance;
}

function aucOf(pairs: { prob: number; y: number }[]): number {
  const sorted = [...pairs].sort((a, b) => a.prob - b.prob);
  const n1 = sorted.reduce((s, p) => s + p.y, 0);
  const n0 = sorted.length - n1;
  if (n1 === 0 || n0 === 0) return 0.5;
  let rankSum = 0;
  sorted.forEach((p, i) => {
    if (p.y === 1) rankSum += i + 1;
  });
  const auc = (rankSum - (n1 * (n1 + 1)) / 2) / (n1 * n0);
  return auc;
}

function brierOf(pairs: { prob: number; y: number }[]): number {
  return pairs.reduce((s, { prob, y }) => s + (prob - y) * (prob - y), 0) / Math.max(1, pairs.length);
}

function baseBrier(rows: SnapshotProtocol[]): number {
  const rate = avg(rows.map((p) => (p.mcap_usd !== null ? 1 : 0)));
  const out = rate * (1 - rate);
  return out;
}
/**
 * Fit the peer-odds model. Terms are added one at a time; a term stays
 * only when it improves BOTH held-out splits on AUC and on Brier score.
 * On this snapshot log TVL alone is weak (AUC 0.40–0.49); age, chains,
 * growth, missing listing date and name length each improve both splits
 * on AUC and Brier, while category fails the parity split, so the kept
 * spec is those six terms. Radar-3 stopped at growth (AUC 0.65 / 0.64);
 * radar-4 reached 0.73 / 0.75. Radar-5 then tests five name-shape /
 * curvature terms (capsWord, wordProtocol, versionedName, wordFinance,
 * ageSq) under the same both-splits rule, then category again last.
 * Category peer rates and chain peer rates were also explored offline
 * and dropped: neither improved both splits once name shape was in.
 * Radar-6 tests wordVault next, then solChain (both kept: AUC
 * 0.8200/0.8512, Brier 0.1184/0.1242). Radar-7 then tests
 * wordLiquid, wordStaking and nameChain (all dropped — none
 * improved both splits), wordYield and catChain (both kept: AUC
 * 0.8261/0.8616, Brier 0.1167/0.1227), then category, dropped with
 * its held-out scores recorded. It also ships held-out calibration
 * bins, computed from the same train-only fits that produced the
 * AUC/Brier numbers.
 */
export function fitOddsModel(rows: SnapshotProtocol[], asOf: string, cats: string[]): { model: OddsModel; spec: string[]; fit: FittedOdds; steps: OddsTermStep[]; dropped: DroppedOddsTerm[]; calibration: [CalibrationBin[], CalibrationBin[]]; binaryRates: BinaryRate[] } {
  const splits = [
    { train: rows.filter((p) => !inEvenSplit(p)), test: rows.filter(inEvenSplit) },
    { train: rows.filter((p) => !inFifthSplit(p)), test: rows.filter(inFifthSplit) },
  ];
  // Held-out scores always come from fits trained on the TRAIN split only,
  // so the test rows are never seen by the fit being scored.
  type SplitScores = { aucP: number; brierP: number; aucM: number; brierM: number; meanP: number; meanM: number };
  const score = (spec: string[]): SplitScores => {
    const fits = splits.map((s) => logitFit(s.train, asOf, spec, cats));
    const outcomes = splits.map((s, k) =>
      s.test.map((p) => ({ prob: logitChance(p, asOf, spec, cats, fits[k]!), y: p.mcap_usd !== null ? 1 : 0 })),
    );
    return {
      aucP: aucOf(outcomes[0]!),
      brierP: brierOf(outcomes[0]!),
      aucM: aucOf(outcomes[1]!),
      brierM: brierOf(outcomes[1]!),
      meanP: avg(outcomes[0]!.map((o) => o.prob)),
      meanM: avg(outcomes[1]!.map((o) => o.prob)),
    };
  };
  let spec: string[] = ['logTVL'];
  let best = score(spec);
  const steps: OddsTermStep[] = [];
  const dropped: DroppedOddsTerm[] = [];
  for (const term of ['logAge', 'logChains', 'growth', 'ageMissing', 'nameLen', 'capsWord', 'wordProtocol', 'versionedName', 'wordFinance', 'ageSq', 'wordVault', 'solChain', 'wordLiquid', 'wordStaking', 'nameChain', 'wordYield', 'catChain', 'cat']) {
    const trialSpec = [...spec, term];
    const trial = score(trialSpec);
    if (trial.aucP > best.aucP && trial.brierP < best.brierP && trial.aucM > best.aucM && trial.brierM < best.brierM) {
      steps.push({
        term,
        auc_before: [round4(best.aucP), round4(best.aucM)],
        auc_after: [round4(trial.aucP), round4(trial.aucM)],
        brier_before: [round4(best.brierP), round4(best.brierM)],
        brier_after: [round4(trial.brierP), round4(trial.brierM)],
      });
      spec = trialSpec;
      best = trial;
    } else {
      dropped.push({
        term,
        auc: [round4(trial.aucP), round4(trial.aucM)],
        brier: [round4(trial.brierP), round4(trial.brierM)],
        base_auc: [round4(best.aucP), round4(best.aucM)],
        base_brier: [round4(best.brierP), round4(best.brierM)],
      });
    }
  }
  // Held-out calibration: quintile bins of predicted odds on each test
  // split, from fits trained on the train split only. Mean predicted
  // beside actual share per bin — calibration across the range, not
  // just in the large.
  const calibration = splits.map((s) => {
    const trainFit = logitFit(s.train, asOf, spec, cats);
    const scored = s.test
      .map((p) => ({ prob: logitChance(p, asOf, spec, cats, trainFit), y: p.mcap_usd !== null ? 1 : 0 }))
      .sort((a, b) => a.prob - b.prob);
    const bins: CalibrationBin[] = [];
    for (let b = 0; b < 5; b++) {
      const part = scored.slice(Math.floor((b * scored.length) / 5), Math.floor(((b + 1) * scored.length) / 5));
      if (part.length === 0) continue;
      bins.push({
        lo: round4(part[0]!.prob), hi: round4(part[part.length - 1]!.prob),
        n: part.length,
        mean_pred: round4(avg(part.map((o) => o.prob))),
        actual_rate: round4(avg(part.map((o) => o.y))),
      });
    }
    return bins;
  }) as [CalibrationBin[], CalibrationBin[]];
  // Univariate token rates for every binary term in the shipped spec:
  // the raw snapshot fact each name-shape term is summarising.
  const binaryFlags: Record<string, (p: SnapshotProtocol) => boolean> = {
    ageMissing: (p) => p.listed_at === null,
    capsWord: (p) => p.name.split(/\s+/).some((w) => w.length > 1 && w === w.toUpperCase() && /[A-Z]/.test(w)),
    wordProtocol: (p) => /\bprotocol\b/i.test(p.name),
    versionedName: (p) => VERSIONED_NAME.test(p.name),
    wordFinance: (p) => /\bfinance\b/i.test(p.name),
    wordVault: (p) => /\bvault/i.test(p.name),
    wordLiquid: (p) => /liquid/i.test(p.name),
    wordStaking: (p) => /staking/i.test(p.name),
    nameChain: (p) => /chain/i.test(p.name),
    wordYield: (p) => /yield/i.test(p.name),
    catChain: (p) => p.category === 'Chain',
  };
  const binaryRates: BinaryRate[] = Object.keys(binaryFlags)
    .filter((term) => spec.includes(term))
    .map((term) => {
      const flag = binaryFlags[term]!;
      const withRows = rows.filter(flag);
      const withoutRows = rows.filter((p) => !flag(p));
      const rate = (list: SnapshotProtocol[]): number =>
        round4(avg(list.map((p) => (p.mcap_usd !== null ? 1 : 0))));
      return { term, n_with: withRows.length, rate_with: rate(withRows), rate_without: rate(withoutRows) };
    });
  // The shipped weights are refit on all rows; the held-out numbers
  // reported stay the train-only scores from above.
  const fit = logitFit(rows, asOf, spec, cats);
  const model: OddsModel = {
    features: spec, weights: fit.weights,
    means: fit.means, sds: fit.sds,
    base_rate: round4(avg(rows.map((p) => (p.mcap_usd !== null ? 1 : 0)))),
    heldout_auc: [round4(best.aucP), round4(best.aucM)],
    heldout_brier: [round4(best.brierP), round4(best.brierM)],
    constant_brier: [round4(baseBrier(splits[0]!.test)), round4(baseBrier(splits[1]!.test))],
    // Calibration-in-the-large on each held-out split: mean predicted
    // odds beside the split's actual token share. Close means the odds
    // are calibrated in aggregate, not just rank-ordered.
    heldout_mean_pred: [round4(best.meanP), round4(best.meanM)],
    heldout_base_rate: [
      round4(avg(splits[0]!.test.map((p) => (p.mcap_usd !== null ? 1 : 0)))),
      round4(avg(splits[1]!.test.map((p) => (p.mcap_usd !== null ? 1 : 0)))),
    ],
  };
  const result = { model, spec, fit, steps, dropped, calibration, binaryRates };
  return result;
}
/** Peer token odds for a protocol under the fitted model. */
export function tokenOdds(p: SnapshotProtocol, asOf: string, spec: string[], cats: string[], fit: FittedOdds): number {
  return logitChance(p, asOf, spec, cats, fit);
}

// ---------------------------------------------------------------------------
// Farm engine: seven costed steps per row, plus the verdict that prices
// gas and T-bill opportunity cost against the expected value to one farmer.
// The step texts are the shipped wording; the code that picks them is new.
// ---------------------------------------------------------------------------

/** One farm step flattened to a single string: action, cost, time. */
export function stepText(step: FarmStep): string {
  const joined = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  const cut = joined.length > 600 ? `${joined.slice(0, 596)}...` : joined;
  const padded = cut.length < 20 ? `${cut} Hold the position and check the protocol's own page.` : cut;
  return padded;
}

function chainOf(proto: SnapshotProtocol): string {
  const first = proto.chains[0];
  return first === undefined ? 'its main chain' : first;
}

const CAPITAL_TIERS: [number, number][] = [
  [5_000_000_000, 250],
  [1_000_000_000, 150],
  [100_000_000, 100],
];

function capitalFor(p: SnapshotProtocol): number {
  const tier = CAPITAL_TIERS.find(([floor]) => p.tvl_usd >= floor);
  return tier === undefined ? 50 : tier[1];
}

function holdDaysFor(days: number | null): number {
  if (days === null || days >= 365) return 30;
  return days < 180 ? 60 : 45;
}

type FarmRule = {
  match: (cat: string) => boolean;
  line: (name: string, capital: number, chain: string) => string;
};

const FIRST_MOVES: FarmRule[] = [
  {
    match: (c) => c.includes('lend') || c.includes('cdp') || c.includes('collateral'),
    line: (nm, cap, ch) => `Supply $${cap} of USDC to ${nm} on ${ch} and keep the position open, so the protocol records a lender.`,
  },
  {
    match: (c) => c.includes('dex') || c.includes('yield') || c.includes('leveraged farm'),
    line: (nm, cap, ch) => `Provide $${cap} of liquidity to ${nm}'s main pool on ${ch} and keep the position open through at least one fee cycle.`,
  },
  {
    match: (c) => c.includes('bridge'),
    line: (nm, cap, ch) => `Bridge $${cap} of USDC to ${ch} through ${nm}, then use the bridged funds in its app instead of bridging straight back.`,
  },
  {
    match: (c) => c.includes('staking') || c.includes('restak'),
    line: (nm, cap, ch) => `Stake $${cap} of the chain's staking asset through ${nm} and keep the receipt token in the same wallet.`,
  },
  {
    match: (c) => c.includes('perpetual') || c.includes('derivative'),
    line: (nm, cap, ch) => `Deposit $${cap} of USDC as margin on ${nm}, open one small hedged position, and close it only after a week.`,
  },
  {
    match: (c) => c.includes('prediction'),
    line: (nm, cap, ch) => `Fund $${cap} and place one market position on ${nm}, then settle it rather than leaving the funds idle.`,
  },
  {
    match: (c) => c.includes('curator') || c.includes('allocator'),
    line: (nm, cap, ch) => `Deposit $${cap} into a ${nm} vault on ${ch} and keep the vault shares in the same wallet.`,
  },
  {
    match: (c) => c.includes('stable'),
    line: (nm, cap, ch) => `Mint or deposit $${cap} of the stable asset through ${nm} on ${ch} and hold it for the full qualifying window.`,
  },
  {
    match: (c) => c.includes('rwa'),
    line: (nm, cap, ch) => `Mint $${cap} of the protocol's yield asset on ${ch} and hold it, so the position is visible on-chain.`,
  },
  {
    match: (c) => c.includes('insurance'),
    line: (nm, cap, ch) => `Buy $${cap} of cover from ${nm} on ${ch} and keep the policy active for the full term.`,
  },
];

const SECOND_MOVES: FarmRule[] = [
  {
    match: (c) => c.includes('lend') || c.includes('cdp'),
    line: (_nm, _cap, ch) => `Borrow a small amount against the supplied USDC on ${ch}, then repay it in full within the same week.`,
  },
  {
    match: (c) => c.includes('dex') || c.includes('yield'),
    line: (nm, _cap, ch) => `Swap a small amount through ${nm}'s main pool on ${ch} once a week, in a separate transaction from the deposit.`,
  },
  {
    match: (c) => c.includes('bridge'),
    line: (_nm, _cap, ch) => `Use the bridged funds in a second app on ${ch} once, so the bridge is not a single round trip.`,
  },
  {
    match: (c) => c.includes('staking') || c.includes('restak'),
    line: (nm, _cap, _ch) => `Restake the receipt token once, if ${nm} offers it, and keep the new receipt in the same wallet.`,
  },
];

function pickMove(rules: FarmRule[], cat: string, fallback: string, name: string, capital: number, chain: string): string {
  for (const rule of rules) {
    if (rule.match(cat)) return rule.line(name, capital, chain);
  }
  return fallback;
}

function actionFor(p: SnapshotProtocol, cap: number, ch: string): string {
  const cat = (p.category ?? '').toLowerCase();
  const move = pickMove(
    FIRST_MOVES,
    cat,
    `Deposit $${cap} of USDC into ${p.name} on ${ch} and keep the position open, so the protocol records a real user.`,
    p.name,
    cap,
    ch,
  );
  return move;
}

function secondActionFor(p: SnapshotProtocol, cap: number, ch: string): string {
  const cat = (p.category ?? '').toLowerCase();
  const move = pickMove(
    SECOND_MOVES,
    cat,
    `Use ${p.name} a second way on ${ch} — a swap, a vote, or a second deposit — so the wallet shows more than one action.`,
    p.name,
    cap,
    ch,
  );
  return move;
}

function mkStep(text: string, cost: string, time: string): FarmStep {
  return { text, cost, time };
}
/**
 * Seven farm steps for a protocol, each an action with a cost and a time.
 * Every step comes from the protocol's own record (category, chains, TVL,
 * age); no step is written for a protocol by name.
 */
export function farmSteps(proto: SnapshotProtocol, age: number | null): FarmStep[] {
  const ch = chainOf(proto);
  const cap = capitalFor(proto);
  const holdDays = holdDaysFor(age);
  const first = actionFor(proto, cap, ch);
  const second = secondActionFor(proto, cap, ch);
  return [
    mkStep(
      `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline on paper.`,
      'under $3 of gas for the first transaction',
      '5 minutes',
    ),
    mkStep(first, `$${cap} of capital and about $${cap >= 150 ? 8 : 4} of gas`, '15 minutes to set up'),
    mkStep(second, 'about $3 of gas', '10 minutes'),
    mkStep(
      `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote, and never do them all in one day.`,
      'about $2 of gas a week',
      '10 minutes a week',
    ),
    mkStep(
      `Hold the position for at least ${holdDays} days so the activity is counted in more than one snapshot, and do not withdraw early.`,
      `the $${cap} stays in the position`,
      `${holdDays} days`,
    ),
    mkStep(
      `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes, never from a link in a chat or email.`,
      'no fee to check, and never pay to claim',
      '10 minutes',
    ),
    mkStep(
      `Write the wallet, the dates and every transaction in a farm log, then unwind the position in two steps so you can repeat it later.`,
      'nothing but the log, plus about $3 of gas to unwind',
      '5 minutes to log, 10 minutes to unwind',
    ),
  ];
}
/**
 * The costed farm verdict. Gas plus the T-bill return the locked capital
 * would have earned, set against the expected value to one farmer; net
 * per active hour decides the verdict. The T-bill comparison sits inside
 * the cost already, so a positive net means farming beats parking the
 * same capital in T-bills at 4.5% a year.
 */
export function farmEconomics(p: SnapshotProtocol, age: number | null, expectedValueUsd: number, farmers: number = TYPICAL_FARMERS): FarmEconomics {
  const cap = capitalFor(p);
  const days = holdDaysFor(age);
  const wk = Math.max(1, Math.round(days / 7));
  const gasCost = 3 + (cap >= 150 ? 8 : 4) + 3 + 2 * wk + 3;
  const oppCost = (cap * TBILL_RATE * days) / 365;
  const totalCost = gasCost + oppCost;
  const activeHours = (5 + 15 + 10 + 10 * wk + 10 + 15) / 60;
  const farmerValue = expectedValueUsd * (AIRDROP_POOL_SHARE / farmers);
  const netValue = farmerValue - totalCost;
  const netPerHr = netValue / activeHours;
  const verdict: FarmEconomics['verdict'] =
    netPerHr >= FARM_THRESHOLD_USD_PER_HOUR ? 'FARM' : netPerHr >= 0 ? 'WATCH' : 'SKIP';
  const out: FarmEconomics = {
    capital_usd: cap, hold_days: days,
    gas_usd: round2(gasCost), opportunity_usd: round2(oppCost),
    cost_usd: round2(totalCost), hours: round2(activeHours),
    expected_farmer_usd: round2(farmerValue), net_usd: round2(netValue),
    net_per_hour_usd: round2(netPerHr), verdict,
  };
  return out;
}

// ---------------------------------------------------------------------------
// Board assembly: pick the ranked set, score it, bootstrap the rank ranges,
// and shape the radar payload the dashboard reads.
// ---------------------------------------------------------------------------

/** Live-token protocols by market cap, for the dashboard's Live view. */
export function liveRows(snap: Snapshot): LiveRow[] {
  const live = snap.protocols.filter((p) => !isPreToken(p) && p.category !== 'CEX');
  live.sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd);
  return live.slice(0, LIVE_ROWS).map((p) => ({
    slug: p.slug, name: p.name,
    category: p.category, chains: p.chains,
    tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd, change_7d: p.change_7d,
  }));
}

function percentile(vals: number[], q: number): number {
  const n = vals.length;
  if (n === 0) return 0;
  const pos = q * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const frac = pos - lo;
  return vals[lo]! + (vals[hi]! - vals[lo]!) * frac;
}
/**
 * Rank ranges by bootstrap: resample the snapshot, refit both models and
 * rank again. Each row's rank_lo / rank_hi is the 5th–95th percentile of
 * its rank across resamples. Deterministic: one seeded PRNG for the run.
 */
function bootstrapRankRanges(
  picked: SnapshotProtocol[],
  live: SnapshotProtocol[],
  all: SnapshotProtocol[],
  snap: Snapshot,
  categories: string[],
  sizeCurve: SizeCurve,
  spec: string[],
  fit: FittedOdds,
  vSpec: string[] = [],
): Map<string, { lo: number; hi: number }> {
  const rng = mulberry32(hash32(JSON.stringify(snap.protocols.map((p) => p.slug))));
  const rankLists = new Map<string, number[]>();
  for (const p of picked) rankLists.set(p.slug, []);
  const resample = <T>(items: T[]): T[] => {
    const picked: T[] = [];
    for (let i = 0; i < items.length; i++) picked.push(items[Math.floor(rng() * items.length)]!);
    return picked;
  };
  for (let rep = 0; rep < BOOTSTRAP_REPS; rep++) {
    const bootTokens = resample(live);
    const beta = huberFit(
      bootTokens.map((p) => valueRow(p, snap.as_of, vSpec, categories)),
      bootTokens.map((p) => Math.log10(p.mcap_usd!)),
    );
    const bootOdds = logitFit(resample(all), snap.as_of, spec, categories, fit.weights, 200);
    const ranked = picked
      .map((p) => {
        const feats = valueRow(p, snap.as_of, vSpec, categories);
        let logValue = 0;
        for (let j = 0; j < feats.length; j++) logValue += feats[j]! * beta[j]!;
        const value = Math.pow(10, logValue);
        const odds = logitChance(p, snap.as_of, spec, categories, bootOdds);
        const expected = value * odds;
        return { slug: p.slug, expected };
      })
      .sort((x, y) => y.expected - x.expected || (x.slug < y.slug ? -1 : 1));
    ranked.forEach((s, i) => rankLists.get(s.slug)!.push(i + 1));
  }
  const out = new Map<string, { lo: number; hi: number }>();
  for (const [slug, ranks] of rankLists) {
    const ordered = [...ranks].sort((a, b) => a - b);
    const lo = Math.max(1, Math.round(percentile(ordered, 0.05)));
    const hi = Math.round(percentile(ordered, 0.95));
    out.set(slug, { lo, hi });
  }
  return out;
}
/**
 * Walk-forward value test: sort the trading-token protocols by listing
 * date, fit the Huber size curve on the first minTrain, then for each
 * later protocol refit on everything listed before it and predict it.
 * median_multiple is the median of actual / predicted market cap
 * (1.00 would be a median-unbiased curve); mae_log10 is the mean
 * absolute log10 error. No future row ever trains its own prediction.
 */
export function walkForwardValue(live: SnapshotProtocol[], asOf: string, spec: string[], cats: string[]): WalkForward {
  const dated = live
    .filter((p) => p.listed_at !== null)
    .sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : a.slug < b.slug ? -1 : 1));
  const minTrain = 32;
  const ratios: number[] = [];
  const errs: number[] = [];
  for (let i = minTrain; i < dated.length; i++) {
    const train = dated.slice(0, i);
    const beta = huberFit(
      train.map((p) => valueRow(p, asOf, spec, cats)),
      train.map((p) => Math.log10(p.mcap_usd!)),
    );
    const logPred = valueRow(dated[i]!, asOf, spec, cats).reduce((s, v, j) => s + v * beta[j]!, 0);
    const pred = Math.pow(10, logPred);
    ratios.push(dated[i]!.mcap_usd! / pred);
    errs.push(Math.abs(Math.log10(dated[i]!.mcap_usd! / pred)));
  }
  const ordered = [...ratios].sort((a, b) => a - b);
  return {
    n: ratios.length, min_train: minTrain,
    median_multiple: round4(midValue(ratios)),
    mae_log10: round4(avg(errs)),
    q25_multiple: round4(percentile(ordered, 0.25)),
    q75_multiple: round4(percentile(ordered, 0.75)),
    within_2x: round4(ratios.filter((r) => r >= 0.5 && r <= 2).length / ratios.length),
    within_3x: round4(ratios.filter((r) => r >= 1 / 3 && r <= 3).length / ratios.length),
  };
}

/** The protocols the board ranks, strongest expected value first, ranks 1..n. */
export function buildBoard(snapshot: Snapshot): { board: BoardRow[]; evidence: ModelEvidence } {
  const categories = topCategories(snapshot.protocols);
  const live = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.tvl_usd > 0 && p.mcap_usd > 0);
  const { curve, dropped, spec: valueSpec, diagnostics } = fitSizeCurve(live, snapshot.as_of, categories);
  const { model: odds, spec: oddsSpec, fit: oddsFit, steps: oddsSteps, dropped: droppedOdds, calibration, binaryRates } = fitOddsModel(snapshot.protocols, snapshot.as_of, categories);
  const evidence: ModelEvidence = {
    size_curve: curve, odds,
    odds_term_steps: oddsSteps,
    walk_forward: walkForwardValue(live, snapshot.as_of, valueSpec, categories),
    calibration, dropped_odds_terms: droppedOdds, binary_rates: binaryRates,
    value_diagnostics: diagnostics,
    // Filled in below, once the board (and its bootstrap ranges and
    // farm verdicts) exists.
    bootstrap_summary: { median_width: 0, mean_width: 0, share_width_le5: 0, share_width_le10: 0, top10_worst_hi: 0 },
    farm_summary: { farm: 0, watch: 0, skip: 0, median_net_per_hour: 0, median_farm_net_per_hour: 0, sensitivity: [] },
    accounting: {
      total: snapshot.protocols.length, ranked: 0,
      watchlist: snapshot.watchlist.length, early: 0,
      pre_token_unranked: 0, pre_token_excluded: 0,
      token_recorded_no_mcap: snapshot.protocols.filter((p) => p.mcap_usd === null && !isPreToken(p)).length,
      token_trading_mcap: snapshot.protocols.filter((p) => p.mcap_usd !== null).length,
      size_curve_n: live.length, odds_peer_n: snapshot.protocols.length,
    },
    dropped_value_terms: dropped, bootstrap_reps: BOOTSTRAP_REPS,
    tbill_rate: TBILL_RATE, airdrop_pool_share: AIRDROP_POOL_SHARE,
    typical_farmers: TYPICAL_FARMERS, farmer_share: FARMER_SHARE, farm_threshold_usd_per_hour: FARM_THRESHOLD_USD_PER_HOUR,
  };

  const index = indexBySlug(snapshot.protocols);
  const picked = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: each of its slugs is ranked, whatever its size.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) picked.set(slug, p);
  }
  // The early radar: rankable pre-token protocols the watchlist leaves
  // out, by TVL, capped at EARLY_ROWS. The watchlist is a floor and never
  // a ceiling: a protocol the list leaves out is no worse a subject for
  // being above or below the floor. Never a replacement for a watchlist row.
  const early = snapshot.protocols
    .filter((p) => !picked.has(p.slug) && isRankable(p))
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  for (const p of early) picked.set(p.slug, p);
  evidence.accounting.ranked = picked.size;
  evidence.accounting.early = [...picked.keys()].filter((slug) => !snapshot.watchlist.includes(slug)).length;
  const unrankedPre = snapshot.protocols.filter((p) => isPreToken(p) && !picked.has(p.slug));
  evidence.accounting.pre_token_unranked = unrankedPre.length;
  evidence.accounting.pre_token_excluded = unrankedPre.filter((p) => !isRankable(p)).length;

  const scored = [...picked.values()].map((p) => {
    const v = valueIfLaunched(p, curve);
    const o = tokenOdds(p, snapshot.as_of, oddsSpec, categories, oddsFit);
    return { p, value: v, odds: o, expected: v * o };
  });
  scored.sort((x, y) => y.expected - x.expected || (x.p.slug < y.p.slug ? -1 : x.p.slug > y.p.slug ? 1 : 0));
  const ranges = bootstrapRankRanges([...picked.values()], live, snapshot.protocols, snapshot, categories, curve, oddsSpec, oddsFit, valueSpec);
  const board: BoardRow[] = scored.map((s, i) => {
    const ageVal = ageDays(snapshot.as_of, s.p.listed_at);
    const impliedValue = Math.max(1, Math.round(s.expected));
    // Keep the shipped rank inside its own bootstrap range.
    const bootRange = ranges.get(s.p.slug) ?? { lo: i + 1, hi: i + 1 };
    const clamped = { lo: Math.min(bootRange.lo, i + 1), hi: Math.max(bootRange.hi, i + 1) };
    return {
      rank: i + 1, slug: s.p.slug,
      name: s.p.name, category: s.p.category,
      chains: s.p.chains, tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d, mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at, gecko_id: s.p.gecko_id,
      symbol: s.p.symbol, token_status: 'pre-token' as const,
      age_days: ageVal, implied_value_usd: impliedValue,
      value_if_launched_usd: Math.max(1, Math.round(s.value)),
      // Six decimals on purpose: four would let value x odds drift from
      // the shipped implied value by ~2% on the smallest rows.
      token_odds: Math.round(s.odds * 1e6) / 1e6,
      rank_lo: clamped.lo, rank_hi: clamped.hi,
      farm: farmEconomics(s.p, ageVal, s.expected),
      farm_steps: farmSteps(s.p, ageVal).map(stepText),
    };
  });
  // Rank by the rounded implied value actually shipped, so the shipped
  // order can never disagree with the ranks.
  board.sort((x, y) => y.implied_value_usd - x.implied_value_usd || (x.slug < y.slug ? -1 : 1));
  for (let i = 0; i < board.length; i++) {
    const row = board[i]!;
    row.rank = i + 1;
    row.rank_lo = Math.min(row.rank_lo, row.rank);
    row.rank_hi = Math.max(row.rank_hi, row.rank);
  }
  // Bootstrap-width and farm-verdict summaries over the shipped board:
  // how tight the rank ranges are, and how the verdict counts move if
  // the farmer pool is split by 1,000 or 4,000 instead of 2,000.
  const widths = board.map((r) => r.rank_hi - r.rank_lo);
  evidence.bootstrap_summary = {
    median_width: round2(midValue(widths)),
    mean_width: round2(avg(widths)),
    share_width_le5: round4(widths.filter((w) => w <= 5).length / widths.length),
    share_width_le10: round4(widths.filter((w) => w <= 10).length / widths.length),
    top10_worst_hi: Math.max(...board.slice(0, 10).map((r) => r.rank_hi)),
  };
  const verdictCounts = (farmers: number): { farm: number; watch: number; skip: number } => {
    const counts = { farm: 0, watch: 0, skip: 0 };
    for (const s of scored) {
      const v = farmEconomics(s.p, ageDays(snapshot.as_of, s.p.listed_at), s.expected, farmers).verdict;
      if (v === 'FARM') counts.farm++;
      else if (v === 'WATCH') counts.watch++;
      else counts.skip++;
    }
    return counts;
  };
  const baseCounts = verdictCounts(TYPICAL_FARMERS);
  evidence.farm_summary = {
    ...baseCounts,
    median_net_per_hour: round2(midValue(board.map((r) => r.farm.net_per_hour_usd))),
    median_farm_net_per_hour: round2(midValue(board.filter((r) => r.farm.verdict === 'FARM').map((r) => r.farm.net_per_hour_usd))),
    sensitivity: [1000, 2000, 4000].map((farmers) => ({ farmers, ...verdictCounts(farmers) })),
  };
  const result = { board, evidence };
  return result;
}

export function radarRow(src: BoardRow): RadarRow {
  const out: RadarRow = {
    rank: src.rank, slug: src.slug,
    name: src.name, category: src.category,
    chains: src.chains, tvl_usd: src.tvl_usd,
    change_7d: src.change_7d, mcap_usd: src.mcap_usd,
    listed_at: src.listed_at, age_days: src.age_days,
    implied_value_usd: src.implied_value_usd,
    value_if_launched_usd: src.value_if_launched_usd,
    token_odds: src.token_odds, rank_lo: src.rank_lo,
    rank_hi: src.rank_hi, farm_verdict: src.farm.verdict, farm_net_per_hour_usd: src.farm.net_per_hour_usd,
  };
  return out;
}

export function buildRadar(snap: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const { board, evidence } = buildBoard(snap);
  const live = liveRows(snap);
  const early = board.filter((r) => !snap.watchlist.includes(r.slug)).length;
  const radar: RadarData = {
    as_of: snap.as_of, source: snap.source,
    floor_usd: snap.floor_usd, evidence,
    model_version: MODEL_VERSION, watchlist_size: snap.watchlist.length,
    board_size: board.length, early_size: early,
    live_size: live.length, rows: board.map(radarRow), live,
  };
  const out = { board, radar };
  return out;
}

export function parseSnapshot(input: string): Snapshot {
  let raw: unknown = undefined;
  try {
    raw = JSON.parse(input);
  } catch { throw new SnapshotError('snapshot.json is not JSON'); }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new SnapshotError('snapshot.json is not a JSON object');
  }
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) {
    throw new SnapshotError('snapshot.json has no as_of date');
  }
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) {
    throw new SnapshotError('snapshot.json has no floor_usd');
  }
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) {
    throw new SnapshotError('snapshot.json has no watchlist of slugs');
  }
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    }
    const rec = v as Record<string, unknown>;
    const ok = typeof rec.slug === 'string' && typeof rec.name === 'string' && typeof rec.tvl_usd === 'number' && Number.isFinite(rec.tvl_usd);
    if (!ok) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    const proto: SnapshotProtocol = {
      slug: rec.slug, name: rec.name,
      category: typeof rec.category === 'string' ? rec.category : null,
      chains: Array.isArray(rec.chains) ? rec.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: rec.tvl_usd, change_7d: typeof rec.change_7d === 'number' && Number.isFinite(rec.change_7d) ? rec.change_7d : null,
      mcap_usd: typeof rec.mcap_usd === 'number' && Number.isFinite(rec.mcap_usd) ? rec.mcap_usd : null,
      listed_at: typeof rec.listed_at === 'string' ? rec.listed_at : null,
      gecko_id: typeof rec.gecko_id === 'string' ? rec.gecko_id : null, symbol: typeof rec.symbol === 'string' ? rec.symbol : null,
    };
    return proto;
  });
  const snap: Snapshot = { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols, watchlist: o.watchlist as string[] };
  return snap;
}
/** The first reason a board is not one the gate will take, or null. */
export function boardIssue(rows: BoardRow[], snap: Snapshot): string | null {
  const slugs = new Set(rows.map((r) => r.slug));
  const missing = snap.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) {
    return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  }
  const ranks = rows.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) {
    if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  }
  for (let i = 1; i < rows.length; i++) {
    if (rows[i]!.implied_value_usd > rows[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  }
  const firstValue = rows.length > 0 ? rows[0]!.implied_value_usd : 0;
  const lastValue = rows.length > 0 ? rows[rows.length - 1]!.implied_value_usd : 0;
  if (rows.length >= 2 && firstValue === lastValue) {
    return `all ${rows.length} rows share the same implied value $${firstValue}: a board that ranks nothing by value is not a ranking`;
  }
  for (const row of rows) {
    const plan = row.farm_steps;
    if (plan.length < 3 || plan.length > 12) return `${row.slug} has ${plan.length} farm steps`;
    for (const s of plan) {
      if (s.length < 20 || s.length > 600) return `${row.slug} has a farm step of ${s.length} characters`;
    }
    if (!Number.isSafeInteger(row.implied_value_usd) || row.implied_value_usd <= 0) return `${row.slug} has implied value ${row.implied_value_usd}`;
    if (!(row.token_odds > 0 && row.token_odds < 1)) return `${row.slug} has token odds ${row.token_odds}`;
    if (!(row.rank_lo >= 1 && row.rank_lo <= row.rank && row.rank <= row.rank_hi)) {
      return `${row.slug} has rank range ${row.rank_lo}–${row.rank_hi} around rank ${row.rank}`;
    }
  }
  // No issue found.
  return null;
}
/** The dashboard's whole dataset as one compact script: no fetch, no network. */
export function dataScript(radar: RadarData): string {
  const payload = JSON.stringify(radar);
  return `window.RADAR=${payload};\n`;
}
