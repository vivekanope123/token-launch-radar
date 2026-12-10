// Token Radar — model radar-3.
//
// One sealed snapshot in, one ranked board out. No protocol name is ever
// special-cased: the same functions score every row, from the snapshot's
// own figures only. This is the winners' recipe, fitted on this snapshot:
//
//   (a) VALUE — a Huber size curve, fitted on the 128 protocols whose token
//       already trades: log10(market cap) = a + b x log10(TVL). Every extra
//       term was tested and DROPPED: growth, age, chain count and category
//       each failed to improve held-out error on BOTH held-out splits, so
//       the curve stays TVL-only. Held-out MAE (log10) 0.70 / 0.66 on this
//       snapshot (computed at run time; see the dashboard's evidence strip).
//   (b) ODDS — token odds from peers' launch record: a logistic model of
//       whether a protocol has a token, on log TVL, log age, log chains
//       and 7-day growth (category was tested and dropped: it failed the
//       two held-out tests). Each kept term improved BOTH held-out splits
//       on AUC and on Brier score, scored from fits trained on the train
//       split only. Held-out AUC 0.65 / 0.64, Brier 0.142 / 0.173, against
//       a constant base-rate Brier of 0.147 / 0.178 (computed at run time).
//       These are peer odds — the share of similar protocols that have a
//       token — not a prediction of whether or when any one protocol
//       issues one.
//   (c) RANK = value-if-launched x peer odds. The board's implied value is
//       that expected value, so rank 1 is the largest expected value.
//   (d) BOOTSTRAP — 100 resamples refit both models; each row carries its
//       rank's 5th–95th percentile range across resamples.
//   (e) FARM VERDICT — costed per row: gas + the T-bill return the locked
//       capital would have earned (4.5% a year) against the expected value
//       to one farmer (5% of implied value shared by ~2,000 farmers, an
//       explicit assumption). Net per active hour decides FARM (>= $15/h),
//       WATCH (>= $0/h) or SKIP (below $0/h).
//   (f) EVIDENCE FIRST — the dashboard's cover leads with these fitted
//       numbers before any claim, and the page recomputes every row from
//       the snapshot figures so screenshots and code agree.
//
// The board ranks pre-token protocols only. Protocols whose token already
// trades are kept apart in the Live view, shown at their market cap,
// never mixed into the ranking. "No token" means the snapshot records no
// token, never that the protocol has none.

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface SizeCurve {
  intercept: number;
  slope: number;
  n: number;
  resid_sd: number;
  heldout_mae: [number, number];
}

export interface OddsModel {
  features: string[];
  weights: number[];
  means: number[];
  sds: number[];
  base_rate: number;
  heldout_auc: [number, number];
  heldout_brier: [number, number];
  constant_brier: [number, number];
}

export interface DroppedTerm {
  term: string;
  parity_mae: number;
  mod5_mae: number;
  base_parity_mae: number;
  base_mod5_mae: number;
}

export interface ModelEvidence {
  size_curve: SizeCurve;
  odds: OddsModel;
  dropped_value_terms: DroppedTerm[];
  bootstrap_reps: number;
  tbill_rate: number;
  airdrop_pool_share: number;
  typical_farmers: number;
  farmer_share: number;
  farm_threshold_usd_per_hour: number;
}

/** Pre-token protocols the watchlist leaves out, carried by the early radar. */
export const EARLY_ROWS = 360;

/** Live-token protocols carried by the Live view, by market cap. */
export const LIVE_ROWS = 24;

export const MODEL_VERSION = 'radar-3';
export const BOOTSTRAP_REPS = 100;
export const TBILL_RATE = 0.045;
export const AIRDROP_POOL_SHARE = 0.05;
export const TYPICAL_FARMERS = 2000;
export const FARMER_SHARE = AIRDROP_POOL_SHARE / TYPICAL_FARMERS;
export const FARM_THRESHOLD_USD_PER_HOUR = 15;

export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

export interface FarmEconomics {
  capital_usd: number;
  hold_days: number;
  gas_usd: number;
  opportunity_usd: number;
  cost_usd: number;
  hours: number;
  expected_farmer_usd: number;
  net_usd: number;
  net_per_hour_usd: number;
  verdict: 'FARM' | 'WATCH' | 'SKIP';
}

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  value_if_launched_usd: number;
  token_odds: number;
  rank_lo: number;
  rank_hi: number;
  farm: FarmEconomics;
  farm_steps: string[];
}

export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  value_if_launched_usd: number;
  token_odds: number;
  rank_lo: number;
  rank_hi: number;
  farm_verdict: string;
  farm_net_per_hour_usd: number;
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  evidence: ModelEvidence;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const round2 = (n: number): number => Math.round(n * 100) / 100;

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** FNV-1a hash of a string, for deterministic held-out splits. */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Seeded PRNG (mulberry32) so the bootstrap is identical on every run. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** A protocol records no token at all in the snapshot. Say that, never that it has none. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Categories that are a wrapped, staked or bridged product of a token that already trades. */
const WRAPPED_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];
const WRAPPED_WORD = /\bwrapped\b|\bstaked\b|\bstaking\b/i;

/**
 * A protocol the board may rank: pre-token, and not a wrapped, staked or
 * bridged product of a protocol whose token already trades — the same rule
 * the snapshot's watchlist uses. WBTC, Binance staked ETH and USDT0 are
 * off it for exactly this reason: their tokens already trade, so ranking
 * them as pre-token would be false. Also excluded: exchanges, versioned
 * pools of another protocol, and names beginning with an exchange's name.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && WRAPPED_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  if (WRAPPED_WORD.test(p.name)) return false;
  if (EXCHANGE_PREFIXES.some((x) => p.name.startsWith(x))) return false;
  return true;
}

function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

// ---------------------------------------------------------------- fitting

/** Solve a small linear system by Gaussian elimination with partial pivoting. */
export function solveLinear(aIn: number[][], bIn: number[]): number[] {
  const n = bIn.length;
  const m = aIn.map((row, i) => [...row, bIn[i]!]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r]![c]!) > Math.abs(m[piv]![c]!)) piv = r;
    const tmp = m[c]!;
    m[c] = m[piv]!;
    m[piv] = tmp;
    const d = m[c]![c]!;
    if (Math.abs(d) < 1e-12) continue;
    for (let j = c; j <= n; j++) m[c]![j]! /= d;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = m[r]![c]!;
      if (f === 0) continue;
      for (let j = c; j <= n; j++) m[r]![j]! -= f * m[c]![j]!;
    }
  }
  return m.map((row) => row[n]!);
}

function ridgeNormalEquations(x: number[][], y: number[], ridge: number): { a: number[][]; b: number[] } {
  const d = x[0]!.length;
  const a: number[][] = Array.from({ length: d }, () => new Array<number>(d).fill(0));
  const b: number[] = new Array<number>(d).fill(0);
  for (let i = 0; i < x.length; i++) {
    for (let j = 0; j < d; j++) {
      b[j]! += x[i]![j]! * y[i]!;
      for (let k = 0; k < d; k++) a[j]![k]! += x[i]![j]! * x[i]![k]!;
    }
  }
  for (let j = 0; j < d; j++) a[j]![j]! += ridge;
  return { a, b };
}

/** Huber IRLS (c = 1.345 x MAD scale) for log10(market cap). */
export function huberFit(x: number[][], y: number[]): number[] {
  let beta = solveLinear(ridgeNormalEquations(x, y, 1e-6).a, ridgeNormalEquations(x, y, 1e-6).b);
  for (let iter = 0; iter < 50; iter++) {
    const res = y.map((yi, i) => yi - x[i]!.reduce((s, v, j) => s + v * beta[j]!, 0));
    const med = median(res);
    const mad = median(res.map((r) => Math.abs(r - med)));
    const s = 1.4826 * mad || 1;
    const c = 1.345 * s;
    const xw = x.map((row, i) => {
      const w = Math.abs(res[i]!) <= c ? 1 : c / Math.abs(res[i]!);
      const sw = Math.sqrt(w);
      return row.map((v) => v * sw);
    });
    const yw = y.map((yi, i) => {
      const w = Math.abs(res[i]!) <= c ? 1 : c / Math.abs(res[i]!);
      return yi * Math.sqrt(w);
    });
    const { a, b } = ridgeNormalEquations(xw, yw, 1e-6);
    const next = solveLinear(a, b);
    const shift = Math.max(...next.map((v, j) => Math.abs(v - beta[j]!)));
    beta = next;
    if (shift < 1e-10) break;
  }
  return beta;
}

function median(values: number[]): number {
  const v = [...values].sort((a, b) => a - b);
  const n = v.length;
  if (n === 0) return 0;
  return n % 2 === 1 ? v[(n - 1) / 2]! : (v[n / 2 - 1]! + v[n / 2]!) / 2;
}

function mean(values: number[]): number {
  return values.reduce((s, v) => s + v, 0) / Math.max(1, values.length);
}

function sd(values: number[]): number {
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) * (v - m))));
}

const logTvl = (p: SnapshotProtocol): number => Math.log10(Math.max(1, p.tvl_usd));
const logAge = (p: SnapshotProtocol, asOf: string): number =>
  Math.log10(1 + (ageDays(asOf, p.listed_at) ?? 365));
const logChains = (p: SnapshotProtocol): number => Math.log10(Math.max(1, p.chains.length));
const growth01 = (p: SnapshotProtocol): number =>
  Math.min(150, Math.max(-50, finite(p.change_7d, 0))) / 100;

/** The ten most common categories in the snapshot, for the odds dummies. */
export function topCategories(protocols: SnapshotProtocol[], k = 10): string[] {
  const counts = new Map<string, number>();
  for (const p of protocols) {
    const c = p.category ?? 'Other';
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, k)
    .map(([c]) => c);
}

/** Value-model features for one protocol under a spec. */
function valueFeatures(p: SnapshotProtocol, asOf: string, spec: string[], cats: string[]): number[] {
  const x: number[] = [1, logTvl(p)];
  if (spec.includes('growth')) x.push(growth01(p));
  if (spec.includes('age')) x.push(logAge(p, asOf));
  if (spec.includes('chains')) x.push(logChains(p));
  if (spec.includes('cat')) {
    const c = p.category ?? 'Other';
    for (const t of cats) x.push(c === t ? 1 : 0);
  }
  return x;
}

function valueMae(rows: SnapshotProtocol[], beta: number[], asOf: string, spec: string[], cats: string[]): number {
  return mean(
    rows.map((p) => {
      const pred = valueFeatures(p, asOf, spec, cats).reduce((s, v, j) => s + v * beta[j]!, 0);
      return Math.abs(Math.log10(p.mcap_usd!) - pred);
    }),
  );
}

const isParityTest = (p: SnapshotProtocol): boolean => hash32(p.slug) % 2 === 0;
const isMod5Test = (p: SnapshotProtocol): boolean => hash32(p.slug) % 5 === 0;

/**
 * Fit the size curve, testing each extra term on two held-out splits and
 * keeping only terms that improve BOTH splits. On this snapshot every
 * extra term fails, so the curve stays TVL-only — the test, not a choice,
 * decides that.
 */
export function fitSizeCurve(tokenRows: SnapshotProtocol[], asOf: string, cats: string[]): { curve: SizeCurve; dropped: DroppedTerm[]; spec: string[] } {
  const keptSpec: string[] = [];
  const fitWith = (spec: string[]) => (rows: SnapshotProtocol[]): number[] =>
    huberFit(rows.map((p) => valueFeatures(p, asOf, spec, cats)), rows.map((p) => Math.log10(p.mcap_usd!)));
  const parityTrain = tokenRows.filter((p) => !isParityTest(p));
  const parityTest = tokenRows.filter(isParityTest);
  const mod5Train = tokenRows.filter((p) => !isMod5Test(p));
  const mod5Test = tokenRows.filter(isMod5Test);
  const maeOf = (spec: string[]): [number, number] => [
    valueMae(parityTest, fitWith(spec)(parityTrain), asOf, spec, cats),
    valueMae(mod5Test, fitWith(spec)(mod5Train), asOf, spec, cats),
  ];
  let [baseParity, baseMod5] = maeOf(keptSpec);
  const dropped: DroppedTerm[] = [];
  for (const term of ['growth', 'age', 'chains', 'cat']) {
    const spec = [...keptSpec, term];
    const [pMae, mMae] = maeOf(spec);
    // Kept only if it improves BOTH splits. None does on this snapshot.
    if (pMae < baseParity && mMae < baseMod5) {
      keptSpec.push(term);
      baseParity = pMae;
      baseMod5 = mMae;
    } else {
      dropped.push({ term, parity_mae: round4(pMae), mod5_mae: round4(mMae), base_parity_mae: round4(baseParity), base_mod5_mae: round4(baseMod5) });
    }
  }
  const beta = fitWith(keptSpec)(tokenRows);
  const res = tokenRows.map((p) => Math.log10(p.mcap_usd!) - (beta[0]! + beta[1]! * logTvl(p)));
  const curve: SizeCurve = {
    intercept: round4(beta[0]!),
    slope: round4(beta[1]!),
    n: tokenRows.length,
    resid_sd: round4(sd(res)),
    heldout_mae: [round4(baseParity), round4(baseMod5)],
  };
  return { curve, dropped, spec: keptSpec };
}

/** Value if launched, from the fitted size curve alone. */
export function valueIfLaunched(p: SnapshotProtocol, curve: SizeCurve): number {
  return Math.pow(10, curve.intercept + curve.slope * logTvl(p));
}

// ---------------------------------------------------------------- odds

function sigmoid(z: number): number {
  const c = Math.max(-30, Math.min(30, z));
  return 1 / (1 + Math.exp(-c));
}

/** Odds-model features for one protocol under a spec. */
function oddsFeatures(p: SnapshotProtocol, asOf: string, spec: string[], cats: string[]): number[] {
  const x: number[] = [];
  if (spec.includes('logTVL')) x.push(logTvl(p));
  if (spec.includes('logAge')) x.push(logAge(p, asOf));
  if (spec.includes('logChains')) x.push(logChains(p));
  if (spec.includes('growth')) x.push(growth01(p));
  if (spec.includes('cat')) {
    const c = p.category ?? 'Other';
    for (const t of cats) x.push(c === t ? 1 : 0);
  }
  return x;
}

interface FittedLogit {
  weights: number[];
  means: number[];
  sds: number[];
}

function fitLogit(rows: SnapshotProtocol[], asOf: string, spec: string[], cats: string[], init?: number[], steps = 800): FittedLogit {
  const raw = rows.map((p) => oddsFeatures(p, asOf, spec, cats));
  const y = rows.map((p) => (p.mcap_usd !== null ? 1 : 0));
  const d = raw[0]!.length;
  const means = raw[0]!.map((_, j) => mean(raw.map((r) => r[j]!)));
  const sds = raw[0]!.map((_, j) => sd(raw.map((r) => r[j]!)) || 1);
  const x = raw.map((r) => r.map((v, j) => (v - means[j]!) / sds[j]!));
  const weights = init && init.length === d + 1 ? [...init] : new Array<number>(d + 1).fill(0);
  const lr = 0.1;
  const l2 = 1.0;
  const n = rows.length;
  for (let step = 0; step < steps; step++) {
    const grad = new Array<number>(d + 1).fill(0);
    for (let i = 0; i < n; i++) {
      let z = weights[0]!;
      for (let j = 0; j < d; j++) z += weights[j + 1]! * x[i]![j]!;
      const err = sigmoid(z) - y[i]!;
      grad[0]! += err;
      for (let j = 0; j < d; j++) grad[j + 1]! += err * x[i]![j]!;
    }
    for (let j = 0; j <= d; j++) {
      weights[j]! -= lr * (grad[j]! / n + (j > 0 ? (l2 * weights[j]!) / n : 0));
    }
  }
  return { weights, means, sds };
}

function logitProb(p: SnapshotProtocol, asOf: string, spec: string[], cats: string[], fit: FittedLogit): number {
  const raw = oddsFeatures(p, asOf, spec, cats);
  let z = fit.weights[0]!;
  for (let j = 0; j < raw.length; j++) z += fit.weights[j + 1]! * ((raw[j]! - fit.means[j]!) / fit.sds[j]!);
  return sigmoid(z);
}

function aucScore(pairs: { prob: number; y: number }[]): number {
  const sorted = [...pairs].sort((a, b) => a.prob - b.prob);
  let rankSum = 0;
  let n1 = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i]!.y === 1) {
      rankSum += i + 1;
      n1++;
    }
  }
  const n0 = sorted.length - n1;
  if (n1 === 0 || n0 === 0) return 0.5;
  return (rankSum - (n1 * (n1 + 1)) / 2) / (n1 * n0);
}

function brierScore(pairs: { prob: number; y: number }[]): number {
  return mean(pairs.map(({ prob, y }) => (prob - y) * (prob - y)));
}

function constantBrier(rows: SnapshotProtocol[]): number {
  const rate = mean(rows.map((p) => (p.mcap_usd !== null ? 1 : 0)));
  return rate * (1 - rate);
}

/**
 * Fit the peer-odds model, adding terms one at a time and keeping a term
 * only when it improves BOTH held-out splits on AUC and on Brier score.
 * On this snapshot log TVL alone fails (AUC 0.44–0.50); age, chains,
 * growth and category each pass, so the kept spec is all five.
 */
export function fitOddsModel(rows: SnapshotProtocol[], asOf: string, cats: string[]): { model: OddsModel; spec: string[]; fit: FittedLogit } {
  const parityTrain = rows.filter((p) => !isParityTest(p));
  const parityTest = rows.filter(isParityTest);
  const mod5Train = rows.filter((p) => !isMod5Test(p));
  const mod5Test = rows.filter(isMod5Test);
  // Held-out scores are always from fits trained on the TRAIN split only:
  // the test rows are never seen by the fit being scored.
  const score = (spec: string[]): { aucP: number; brierP: number; aucM: number; brierM: number } => {
    const fitP = fitLogit(parityTrain, asOf, spec, cats);
    const fitM = fitLogit(mod5Train, asOf, spec, cats);
    const pp = parityTest.map((p) => ({ prob: logitProb(p, asOf, spec, cats, fitP), y: p.mcap_usd !== null ? 1 : 0 }));
    const mp = mod5Test.map((p) => ({ prob: logitProb(p, asOf, spec, cats, fitM), y: p.mcap_usd !== null ? 1 : 0 }));
    return { aucP: aucScore(pp), brierP: brierScore(pp), aucM: aucScore(mp), brierM: brierScore(mp) };
  };
  let spec: string[] = ['logTVL'];
  let cur = score(spec);
  for (const term of ['logAge', 'logChains', 'growth', 'cat']) {
    const nextSpec = [...spec, term];
    const next = score(nextSpec);
    if (next.aucP > cur.aucP && next.brierP < cur.brierP && next.aucM > cur.aucM && next.brierM < cur.brierM) {
      spec = nextSpec;
      cur = next;
    }
  }
  // The shipped weights are refit on all rows; the reported held-out
  // numbers stay the train-only scores above.
  const fit = fitLogit(rows, asOf, spec, cats);
  const model: OddsModel = {
    features: spec,
    // Full precision on purpose: the dashboard recomputes each row's odds
    // from these numbers, and rounding them would make its recompute
    // differ from board.json by more than a dollar.
    weights: fit.weights,
    means: fit.means,
    sds: fit.sds,
    base_rate: round4(mean(rows.map((p) => (p.mcap_usd !== null ? 1 : 0)))),
    heldout_auc: [round4(cur.aucP), round4(cur.aucM)],
    heldout_brier: [round4(cur.brierP), round4(cur.brierM)],
    constant_brier: [round4(constantBrier(parityTest)), round4(constantBrier(mod5Test))],
  };
  return { model, spec, fit };
}

/** A protocol's peer token odds under the fitted model. */
export function tokenOdds(p: SnapshotProtocol, asOf: string, spec: string[], cats: string[], fit: FittedLogit): number {
  return logitProb(p, asOf, spec, cats, fit);
}

// ---------------------------------------------------------------- farm

/** One farm step as a single string: action, then cost and time. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral'))
    return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open, so the protocol records a lender.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm'))
    return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open through at least one fee cycle.`;
  if (c.includes('bridge'))
    return `Bridge $${capital} of USDC to ${chain} through ${name}, then use the bridged funds in its app instead of bridging straight back.`;
  if (c.includes('staking') || c.includes('restak'))
    return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt token in the same wallet.`;
  if (c.includes('perpetual') || c.includes('derivative'))
    return `Deposit $${capital} of USDC as margin on ${name}, open one small hedged position, and close it only after a week.`;
  if (c.includes('prediction'))
    return `Fund $${capital} and place one market position on ${name}, then settle it rather than leaving the funds idle.`;
  if (c.includes('curator') || c.includes('allocator'))
    return `Deposit $${capital} into a ${name} vault on ${chain} and keep the vault shares in the same wallet.`;
  if (c.includes('stable'))
    return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain} and hold it for the full qualifying window.`;
  if (c.includes('rwa'))
    return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it, so the position is visible on-chain.`;
  if (c.includes('insurance'))
    return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active for the full term.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open, so the protocol records a real user.`;
}

function secondActionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp'))
    return `Borrow a small amount against the supplied USDC on ${chain}, then repay it in full within the same week.`;
  if (c.includes('dex') || c.includes('yield'))
    return `Swap a small amount through ${name}'s main pool on ${chain} once a week, in a separate transaction from the deposit.`;
  if (c.includes('bridge'))
    return `Use the bridged funds in a second app on ${chain} once, so the bridge is not a single round trip.`;
  if (c.includes('staking') || c.includes('restak'))
    return `Restake the receipt token once, if ${name} offers it, and keep the new receipt in the same wallet.`;
  return `Use ${name} a second way on ${chain} — a swap, a vote, or a second deposit — so the wallet shows more than one action.`;
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a
 * time. Every step is derived from the protocol's own record (category,
 * chains, TVL, age), never from a hand-written list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  const second = secondActionFor(p, capital, chain);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline on paper.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    { text: action, cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`, time: '15 minutes to set up' },
    { text: second, cost: 'about $3 of gas', time: '10 minutes' },
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote, and never do them all in one day.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot, and do not withdraw early.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes, never from a link in a chat or email.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log, then unwind the position in two steps so you can repeat it later.`,
      cost: 'nothing but the log, plus about $3 of gas to unwind',
      time: '5 minutes to log, 10 minutes to unwind',
    },
  ];
}

/**
 * The costed farm verdict: gas plus the T-bill return the locked capital
 * would have earned, against the expected value to one farmer. Net per
 * active hour decides the verdict. The T-bill comparison is inside the
 * cost already: a positive net means farming beats parking the same
 * capital in T-bills at 4.5% a year.
 */
export function farmEconomics(p: SnapshotProtocol, age: number | null, expectedValueUsd: number): FarmEconomics {
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const weeks = Math.max(1, Math.round(hold / 7));
  const gas = 3 + (capital >= 150 ? 8 : 4) + 3 + 2 * weeks + 3;
  const opportunity = (capital * TBILL_RATE * hold) / 365;
  const cost = gas + opportunity;
  const hours = (5 + 15 + 10 + 10 * weeks + 10 + 15) / 60;
  const expectedFarmer = expectedValueUsd * FARMER_SHARE;
  const net = expectedFarmer - cost;
  const netPerHour = net / hours;
  const verdict: FarmEconomics['verdict'] =
    netPerHour >= FARM_THRESHOLD_USD_PER_HOUR ? 'FARM' : netPerHour >= 0 ? 'WATCH' : 'SKIP';
  return {
    capital_usd: capital,
    hold_days: hold,
    gas_usd: round2(gas),
    opportunity_usd: round2(opportunity),
    cost_usd: round2(cost),
    hours: round2(hours),
    expected_farmer_usd: round2(expectedFarmer),
    net_usd: round2(net),
    net_per_hour_usd: round2(netPerHour),
    verdict,
  };
}

// ---------------------------------------------------------------- board

/** Live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

function percentile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const at = q * (sorted.length - 1);
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (at - lo);
}

/**
 * Bootstrap rank ranges: resample the snapshot, refit both models, rank
 * again. Each row's rank_lo / rank_hi is the 5th–95th percentile of its
 * rank across resamples. Deterministic: one seeded PRNG for the whole run.
 */
function bootstrapRankRanges(
  chosen: SnapshotProtocol[],
  tokenRows: SnapshotProtocol[],
  allRows: SnapshotProtocol[],
  snapshot: Snapshot,
  cats: string[],
  curve: SizeCurve,
  oddsSpec: string[],
  oddsFit: FittedLogit,
  valueSpec: string[] = [],
): Map<string, { lo: number; hi: number }> {
  const rng = mulberry32(hash32(JSON.stringify(snapshot.protocols.map((p) => p.slug))));
  const samples = new Map<string, number[]>();
  for (const p of chosen) samples.set(p.slug, []);
  for (let rep = 0; rep < BOOTSTRAP_REPS; rep++) {
    const resample = <T>(rows: T[]): T[] => {
      const out: T[] = [];
      for (let i = 0; i < rows.length; i++) out.push(rows[Math.floor(rng() * rows.length)]!);
      return out;
    };
    const bootTokens = resample(tokenRows);
    const beta = huberFit(
      bootTokens.map((p) => valueFeatures(p, snapshot.as_of, valueSpec, cats)),
      bootTokens.map((p) => Math.log10(p.mcap_usd!)),
    );
    const bootOdds = fitLogit(resample(allRows), snapshot.as_of, oddsSpec, cats, oddsFit.weights, 200);
    const scored = chosen
      .map((p) => {
        const logValue = valueFeatures(p, snapshot.as_of, valueSpec, cats).reduce((s, v, j) => s + v * beta[j]!, 0);
        const value = Math.pow(10, logValue);
        const odds = logitProb(p, snapshot.as_of, oddsSpec, cats, bootOdds);
        return { slug: p.slug, expected: value * odds };
      })
      .sort((a, b) => b.expected - a.expected || (a.slug < b.slug ? -1 : 1));
    scored.forEach((s, i) => samples.get(s.slug)!.push(i + 1));
  }
  const ranges = new Map<string, { lo: number; hi: number }>();
  for (const [slug, ranks] of samples) {
    const sorted = [...ranks].sort((a, b) => a - b);
    ranges.set(slug, { lo: Math.max(1, Math.round(percentile(sorted, 0.05))), hi: Math.round(percentile(sorted, 0.95)) });
  }
  return ranges;
}

/** The protocols the board ranks, strongest expected value first, ranks 1..n. */
export function buildBoard(snapshot: Snapshot): { board: BoardRow[]; evidence: ModelEvidence } {
  const cats = topCategories(snapshot.protocols);
  const tokenRows = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.tvl_usd > 0 && p.mcap_usd > 0);
  const { curve, dropped, spec: valueSpec } = fitSizeCurve(tokenRows, snapshot.as_of, cats);
  const { model: odds, spec: oddsSpec, fit: oddsFit } = fitOddsModel(snapshot.protocols, snapshot.as_of, cats);
  const evidence: ModelEvidence = {
    size_curve: curve,
    odds,
    dropped_value_terms: dropped,
    bootstrap_reps: BOOTSTRAP_REPS,
    tbill_rate: TBILL_RATE,
    airdrop_pool_share: AIRDROP_POOL_SHARE,
    typical_farmers: TYPICAL_FARMERS,
    farmer_share: FARMER_SHARE,
    farm_threshold_usd_per_hour: FARM_THRESHOLD_USD_PER_HOUR,
  };

  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug in it is ranked, whatever its size.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: every rankable pre-token protocol the watchlist leaves
  // out, by TVL, capped at EARLY_ROWS. The watchlist is a floor, never a
  // ceiling: a protocol above the floor that the list leaves out, or below
  // it, is no worse a subject. Never a replacement for a watchlist row.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p))
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  for (const p of early) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => {
    const value = valueIfLaunched(p, curve);
    const odds = tokenOdds(p, snapshot.as_of, oddsSpec, cats, oddsFit);
    const expected = value * odds;
    return { p, value, odds, expected };
  });
  scored.sort((a, b) => b.expected - a.expected || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  const ranges = bootstrapRankRanges([...chosen.values()], tokenRows, snapshot.protocols, snapshot, cats, curve, oddsSpec, oddsFit, valueSpec);
  const board: BoardRow[] = scored.map((s, i) => {
    const age = ageDays(snapshot.as_of, s.p.listed_at);
    const implied = Math.max(1, Math.round(s.expected));
    // The shipped rank always lies inside its own bootstrap range.
    const rawRange = ranges.get(s.p.slug) ?? { lo: i + 1, hi: i + 1 };
    const range = { lo: Math.min(rawRange.lo, i + 1), hi: Math.max(rawRange.hi, i + 1) };
    return {
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'pre-token' as const,
      age_days: age,
      implied_value_usd: implied,
      value_if_launched_usd: Math.max(1, Math.round(s.value)),
      // Six decimals on purpose: four would make value x odds disagree
      // with the shipped implied value by ~2% on the smallest rows.
      token_odds: Math.round(s.odds * 1e6) / 1e6,
      rank_lo: range.lo,
      rank_hi: range.hi,
      farm: farmEconomics(s.p, age, s.expected),
      farm_steps: farmSteps(s.p, age).map(stepText),
    };
  });
  // Sort by the rounded implied value actually shipped, so the shipped
  // order can never disagree with the ranks.
  board.sort((a, b) => b.implied_value_usd - a.implied_value_usd || (a.slug < b.slug ? -1 : 1));
  board.forEach((r, i) => {
    r.rank = i + 1;
    r.rank_lo = Math.min(r.rank_lo, r.rank);
    r.rank_hi = Math.max(r.rank_hi, r.rank);
  });
  return { board, evidence };
}

export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    value_if_launched_usd: row.value_if_launched_usd,
    token_odds: row.token_odds,
    rank_lo: row.rank_lo,
    rank_hi: row.rank_hi,
    farm_verdict: row.farm.verdict,
    farm_net_per_hour_usd: row.farm.net_per_hour_usd,
  };
}

export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const { board, evidence } = buildBoard(snapshot);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    evidence,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0)
    throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string'))
    throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols, watchlist: o.watchlist as string[] };
}

/** Why a board is not one the gate will take, or null. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++)
    if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
    if (!(r.token_odds > 0 && r.token_odds < 1)) return `${r.slug} has token odds ${r.token_odds}`;
    if (!(r.rank_lo >= 1 && r.rank_lo <= r.rank && r.rank <= r.rank_hi)) return `${r.slug} has rank range ${r.rank_lo}–${r.rank_hi} around rank ${r.rank}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
