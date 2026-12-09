// The token radar's model (radar-2): one snapshot of the protocol universe in, one ranked board out.
//
// WHAT THE MODEL CLAIMS
// A pre-token protocol's implied value is the fully diluted value its token would plausibly carry at
// launch if the protocol's record in the snapshot stayed as it is. It is an estimate built only from
// the snapshot's own figures, in four factors, every one of them printed on the dashboard and carried
// on every board row, so any reader can recompute any row by hand:
//
//   implied = tvl_usd x category_multiple x growth_factor x tenure_factor x breadth_factor
//
// 1. category_multiple — what the market actually pays for a dollar of TVL in this protocol's
//    category. The snapshot's own live-token protocols are the comparables: for each category, take
//    the median market-cap / TVL ratio of the protocols in it whose token already trades (each peer
//    ratio winsorised to [0.005, 5] so one micro-cap cannot bend a category), then shrink that median
//    toward the global live median (0.169 on this snapshot) with weight PEER_SHRINKAGE = 4, so a
//    category with one loud peer borrows most of its multiple from the whole market, and clamp the
//    result to [0.02, 2.50]. A category with no live peer uses the global median outright. This is
//    the factor that separates a DEX (live peers trade at a median 0.34 x TVL) from a liquid-staking
//    wrapper (0.03 x): the same TVL is not worth the same token.
// 2. growth_factor — seven-day TVL momentum, damped so one wild week cannot mint a valuation:
//    g = clamp(change_7d, -50, +150); factor = 1 + 0.30 x (g / 100) / (1 + |g| / 100). +10% gives 1.027,
//    +100% gives 1.15, +150% (the cap) gives 1.18, -50% gives 0.90. Unreported growth counts as 0.
// 3. tenure_factor — how long the protocol has run with no token, from listed_at to the snapshot's
//    as_of: 0.80 + 0.40 x ln(1 + age_days) / ln(1 + 1825), so a launch-week protocol scores 0.80, the
//    median-aged one (677 days) about 1.15, and a five-year holdout the full 1.20. A protocol that
//    has operated for years without a token has both the track record to price and the launch still
//    ahead of it. An unrecorded age uses the snapshot's median recorded age, never a silent zero.
// 4. breadth_factor — distribution: 1 + 0.03 per chain beyond the first, capped at five extra chains
//    (1.15). A protocol live on six chains has six user bases to convert at launch; a single-chain
//    one has one.
//
// No protocol name is ever special-cased: the same function scores every row, and the board separates
// protocols whose token already trades (shown with the market's own caps, never ranked) from the
// pre-token ones it ranks. The dashboard also shows a 0-100 launch score per row — TVL weight, tenure,
// momentum and breadth against the rest of the pre-token field — which orders nothing: rank is the
// implied value alone.
//
// THE BOARD
// Every watchlist slug (the floor), plus every other rankable pre-token protocol in the snapshot —
// the snapshot's universe starts at $5M of TVL, so the board is the whole pre-token field the radar
// can see, not a top slice of it. Rankable means: records no token, is not an exchange (CEX), and —
// for the early rows only, mirroring the watchlist's own rule — is not a versioned pool of another
// protocol and carries no wrapped/staked marker or exchange brand in its name; bridge-category
// entries named as one bare wrapped-asset ticker (WBTC, USDT0 and their shape) are screened too,
// because they are the asset in transit, not a protocol that might issue one.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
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

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. Every one is a knob of radar-2, none is a name. */
export interface ModelConstants {
  peer_ratio_floor: number;
  peer_ratio_cap: number;
  peer_shrinkage: number;
  multiple_floor: number;
  multiple_cap: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  tenure_floor: number;
  tenure_range: number;
  tenure_days: number;
  breadth_per_chain: number;
  breadth_max_extra: number;
}

export const MODEL: ModelConstants = {
  peer_ratio_floor: 0.005,
  peer_ratio_cap: 5,
  peer_shrinkage: 4,
  multiple_floor: 0.02,
  multiple_cap: 2.5,
  growth_weight: 0.3,
  growth_floor: -50,
  growth_cap: 150,
  tenure_floor: 0.8,
  tenure_range: 0.4,
  tenure_days: 1825,
  breadth_per_chain: 0.03,
  breadth_max_extra: 5,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-2';

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** The model's arithmetic for one row, carried on the row so the page and the board agree. */
export interface ModelBreakdown {
  category_multiple: number;
  category_peers: number;
  growth_pct: number;
  growth_factor: number;
  tenure_factor: number;
  age_days: number | null;
  breadth_factor: number;
  chains_count: number;
  launch_score: number;
}

/** One row of board.json: the ranked board's row. */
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
  model: ModelBreakdown;
  farm_steps: string[];
}

/** The dashboard's view of one row: the board row's figures, its model breakdown and its farm plan. */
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
  watchlist: boolean;
  model: ModelBreakdown;
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  mcap_tvl: number | null;
}

/** The calibration the model ran on this snapshot, stated on the dashboard's methodology panel. */
export interface Calibration {
  global_median_multiple: number;
  live_peer_count: number;
  categories_with_peers: number;
  median_age_days: number;
}

/** Everything the dashboard needs: the board, the live set, the model it runs and its calibration. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  calibration: Calibration;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The median of a non-empty list, or null. */
function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** The watchlist rule's name markers: a wrapped or staked product, or an exchange's own brand. */
const WRAPPED_NAME = /\b(wrapped|staked|staking)\b/i;
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
}

/**
 * Whether an early (non-watchlist) row also clears the watchlist rule's name screen: no wrapped or
 * staked marker, no exchange brand, and not a travelling form of a token that already trades — a
 * name that is a live token's own symbol, or that symbol with a digit suffix (the USDT0 shape: the
 * snapshot records no token for it, but the token it carries is Tether's, which trades).
 */
function clearsNameScreen(p: SnapshotProtocol, liveSymbols: Set<string>): boolean {
  if (WRAPPED_NAME.test(p.name) || EXCHANGE_PREFIX.test(p.name)) return false;
  const upper = p.name.toUpperCase();
  if (liveSymbols.has(upper)) return false;
  const stripped = upper.replace(/\d+$/, '');
  if (stripped !== upper && liveSymbols.has(stripped)) return false;
  // In the bridge categories, an entry named as one bare wrapped-asset ticker — W + ticker (WBTC,
  // wTAO), tz + ticker (tzBTC), or a ticker with a digit suffix (USDT0) — is the asset in transit,
  // not a bridge protocol: the rules name WBTC and USDT0 as wrapped products of tokens that trade.
  if (p.category === 'Bridge' || p.category === 'Canonical Bridge') {
    if (/^[wW][A-Z0-9]{2,5}$/.test(p.name) || /^[A-Z]{3,}\d+$/.test(p.name) || /^tz[A-Z]+$/.test(p.name)) return false;
  }
  return true;
}

/**
 * The category multiples, calibrated from the snapshot itself: for every category, the winsorised
 * median market-cap / TVL of its live-token protocols, shrunk toward the global live median by
 * peer count, then clamped. Returns the multiples by category, the global median, and how many live
 * peers priced the calibration.
 */
export function calibrateMultiples(
  snapshot: Snapshot,
  model: ModelConstants = MODEL,
): { multiples: Map<string, { multiple: number; peers: number }>; globalMedian: number; peerCount: number } {
  const ratiosByCategory = new Map<string, number[]>();
  const allRatios: number[] = [];
  for (const p of snapshot.protocols) {
    if (p.mcap_usd === null || p.tvl_usd <= 0) continue;
    const ratio = clamp(p.mcap_usd / p.tvl_usd, model.peer_ratio_floor, model.peer_ratio_cap);
    allRatios.push(ratio);
    const key = p.category ?? '';
    const list = ratiosByCategory.get(key);
    if (list === undefined) ratiosByCategory.set(key, [ratio]);
    else list.push(ratio);
  }
  const globalMedian = median(allRatios) ?? 0.17;
  const multiples = new Map<string, { multiple: number; peers: number }>();
  for (const [category, ratios] of ratiosByCategory) {
    const catMedian = median(ratios)!;
    const shrunk = (ratios.length * catMedian + model.peer_shrinkage * globalMedian) / (ratios.length + model.peer_shrinkage);
    multiples.set(category, { multiple: clamp(shrunk, model.multiple_floor, model.multiple_cap), peers: ratios.length });
  }
  return { multiples, globalMedian, peerCount: allRatios.length };
}

/** The four factors and the implied value one protocol gets under `model`, given the calibration. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
  multiples: Map<string, { multiple: number; peers: number }>,
  globalMedian: number,
  medianAge: number,
): { implied: number; breakdown: Omit<ModelBreakdown, 'launch_score'> } {
  const age = ageDays(asOf, protocol.listed_at);
  const cat = multiples.get(protocol.category ?? '');
  const categoryMultiple = cat?.multiple ?? clamp(globalMedian, model.multiple_floor, model.multiple_cap);
  const g = clamp(finite(protocol.change_7d, 0), model.growth_floor, model.growth_cap);
  const growthFactor = 1 + model.growth_weight * ((g / 100) / (1 + Math.abs(g) / 100));
  const ageForModel = age ?? medianAge;
  const tenureRaw = model.tenure_floor + model.tenure_range * (Math.log(1 + Math.max(0, ageForModel)) / Math.log(1 + model.tenure_days));
  const tenureFactor = clamp(tenureRaw, model.tenure_floor, model.tenure_floor + model.tenure_range);
  const extraChains = Math.min(Math.max(protocol.chains.length - 1, 0), model.breadth_max_extra);
  const breadthFactor = 1 + model.breadth_per_chain * extraChains;
  const implied = Math.max(1, Math.round(protocol.tvl_usd * categoryMultiple * growthFactor * tenureFactor * breadthFactor));
  return {
    implied,
    breakdown: {
      category_multiple: round4(categoryMultiple),
      category_peers: cat?.peers ?? 0,
      growth_pct: g,
      growth_factor: round4(growthFactor),
      tenure_factor: round4(tenureFactor),
      age_days: age,
      breadth_factor: round4(breadthFactor),
      chains_count: protocol.chains.length,
    },
  };
}

/**
 * A 0-100 launch score: where this protocol stands in the pre-token field on the four things that
 * make a launch both likely and worth catching — TVL weight (40), tenure with no token (25),
 * seven-day momentum (20) and chain breadth (15). Each component is the protocol's percentile in
 * the field, so the score is a statement about this snapshot, not a universal grade. It orders
 * nothing: the board's rank is implied value alone.
 */
function launchScore(p: SnapshotProtocol, age: number | null, field: { tvls: number[]; ages: number[]; growths: number[]; breadths: number[] }): number {
  const pct = (sorted: number[], v: number): number => {
    if (sorted.length === 0) return 0.5;
    let lo = 0;
    while (lo < sorted.length && sorted[lo]! < v) lo++;
    return lo / sorted.length;
  };
  const tvlPart = pct(field.tvls, Math.log10(Math.max(1, p.tvl_usd)));
  const agePart = pct(field.ages, age ?? field.ages[Math.floor(field.ages.length / 2)] ?? 365);
  const growthPart = pct(field.growths, finite(p.change_7d, 0));
  const breadthPart = pct(field.breadths, p.chains.length);
  return Math.round(100 * (0.4 * tvlPart + 0.25 * agePart + 0.2 * growthPart + 0.15 * breadthPart));
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries (it cannot, but
  // the board's coverage is the gate's row and is never gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: every other rankable pre-token protocol the snapshot carries. The snapshot's
  // universe starts at $5M of TVL, so this is the whole visible pre-token field; the name screen
  // keeps wrapped, staked and exchange-branded products of tokenised protocols off it.
  const liveSymbols = new Set(
    snapshot.protocols.filter((p) => !isPreToken(p) && p.symbol !== null).map((p) => p.symbol!.toUpperCase()),
  );
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p) && clearsNameScreen(p, liveSymbols)) chosen.set(p.slug, p);
  }

  const { multiples, globalMedian } = calibrateMultiples(snapshot, model);
  const ages = snapshot.protocols.map((p) => ageDays(snapshot.as_of, p.listed_at)).filter((a): a is number => a !== null);
  const medianAge = median(ages) ?? 365;

  const fieldProtocols = [...chosen.values()];
  const field = {
    tvls: fieldProtocols.map((p) => Math.log10(Math.max(1, p.tvl_usd))).sort((a, b) => a - b),
    ages: fieldProtocols.map((p) => ageDays(snapshot.as_of, p.listed_at)).filter((a): a is number => a !== null).sort((a, b) => a - b),
    growths: fieldProtocols.map((p) => finite(p.change_7d, 0)).sort((a, b) => a - b),
    breadths: fieldProtocols.map((p) => p.chains.length).sort((a, b) => a - b),
  };

  const scored = fieldProtocols.map((p) => {
    const { implied, breakdown } = impliedValue(p, snapshot.as_of, model, multiples, globalMedian, medianAge);
    const score = launchScore(p, breakdown.age_days, field);
    return { p, implied, model: { ...breakdown, launch_score: score } };
  });
  scored.sort((a, b) => b.implied - a.implied || b.p.tvl_usd - a.p.tvl_usd || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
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
    age_days: s.model.age_days,
    implied_value_usd: s.implied,
    model: s.model,
    farm_steps: farmSteps(s.p, s.model.age_days).map(stepText),
  }));
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/**
 * What one transaction costs on a chain, in dollars of gas, and how a wallet gets funded there.
 * Chains are snapshot data, not protocol names: the well-known ones carry their own figure, any
 * other EVM chain prices as a typical layer-2, and anything else as a mid-cost network.
 */
function chainProfile(chain: string): { gas: number; fund: string } {
  switch (chain) {
    case 'Ethereum':
      return { gas: 6, fund: 'send ETH from an exchange or a wallet you already use on mainnet' };
    case 'Bitcoin':
      return { gas: 1, fund: 'send BTC to the wallet; a Lightning wallet makes later moves cost cents' };
    case 'Solana':
      return { gas: 0.05, fund: 'send SOL from an exchange; fees after that are under a cent' };
    case 'Binance':
      return { gas: 0.2, fund: 'send BNB from an exchange withdrawal to BNB Chain' };
    case 'Tron':
      return { gas: 1.4, fund: 'send TRX from an exchange; staking a little TRX makes transfers cheaper' };
    case 'Avalanche':
      return { gas: 0.3, fund: 'send AVAX from an exchange to the C-Chain' };
    case 'Polygon':
      return { gas: 0.05, fund: 'send POL or bridge USDC from Ethereum; fees are cents' };
    case 'Sui':
      return { gas: 0.05, fund: 'send SUI from an exchange; fees are cents' };
    case 'Aptos':
      return { gas: 0.05, fund: 'send APT from an exchange; fees are cents' };
    case 'Near':
      return { gas: 0.05, fund: 'send NEAR from an exchange; fees are cents' };
    default:
      return { gas: 0.25, fund: `bridge a small amount of the chain's gas token from Ethereum or send it from an exchange that lists ${chain}` };
  }
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 1_000_000_000) return 500;
  if (p.tvl_usd >= 250_000_000) return 250;
  if (p.tvl_usd >= 50_000_000) return 150;
  if (p.tvl_usd >= 10_000_000) return 75;
  return 50;
}

/** How long to hold, from the protocol's age: a long-running protocol's window is likelier near. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 45;
  if (age >= 730) return 21;
  if (age >= 365) return 30;
  if (age >= 180) return 45;
  return 60;
}

/** One category's playbook: the core position, the weekly qualifying action, and its named risk. */
interface Playbook {
  open: (name: string, capital: number, chain: string) => string;
  weekly: string;
  risk: string;
}

const PLAYBOOKS: Record<string, Playbook> = {
  Lending: {
    open: (n, c, ch) => `Supply $${c} of USDC to ${n} on ${ch}, then borrow about 30% of it back in the same asset and re-supply the loan once, so both sides of the market carry your address`,
    weekly: 'repay and re-draw a small part of the borrow, or top the supply up by $10, so the position is never dormant for a full week',
    risk: 'liquidation if you borrow against a volatile asset: keep the health factor above 2 and never loop more than twice',
  },
  Dexs: {
    open: (n, c, ch) => `Provide $${c} split evenly between USDC and the pool's other asset in ${n}'s highest-volume stable or majors pool on ${ch}, and keep the LP position in the farming wallet`,
    weekly: 'make two or three real swaps through the same interface, $10 to $25 each, on different days rather than in one burst',
    risk: 'impermanent loss on a volatile pair: a stablecoin or majors pool keeps the position’s value close to the deposit',
  },
  'Liquidity Manager': {
    open: (n, c, ch) => `Deposit $${c} of USDC into ${n}'s managed range vault on ${ch} so the manager trades the position for you, and keep the vault shares unmoved`,
    weekly: 'check the vault’s rebalance log and add $10 once a week so deposits span several epochs',
    risk: 'the manager’s range can drift out of the money: pick the vault with the longest unbroken record, not the highest shown yield',
  },
  'Yield Aggregator': {
    open: (n, c, ch) => `Deposit $${c} of USDC into ${n}'s main USDC vault on ${ch} and hold the vault shares in the farming wallet`,
    weekly: 'compound the harvest once a week, or add $10, so the share balance keeps moving',
    risk: 'the vault inherits every strategy it routes to: read its strategy list and avoid a vault concentrated in one young farm',
  },
  Yield: {
    open: (n, c, ch) => `Deposit $${c} of USDC into ${n}'s flagship yield vault on ${ch} and keep the receipt shares where they were issued`,
    weekly: 'harvest or re-deposit the yield once a week rather than letting it sit idle in the wallet',
    risk: 'yield is paid by someone: if the shown rate is far above lending rates on the same chain, treat the position as speculative and size it down',
  },
  'Risk Curators': {
    open: (n, c, ch) => `Supply $${c} of USDC to a lending market on ${ch} that ${n} curates, choosing the curator's own vault where the app offers one, and keep the vault shares`,
    weekly: 'add $10 to the vault or move a small part between the curator’s markets once a week, following the curator’s own reallocation cadence',
    risk: 'curator risk is the product: a badly parameterised market can take losses the base protocol never sees, so read the curator’s risk note before sizing up',
  },
  'Onchain Capital Allocator': {
    open: (n, c, ch) => `Deposit $${c} of USDC into ${n}'s allocator vault on ${ch} and hold the shares; the allocator routes the capital, your address is what is recorded`,
    weekly: 'top the position up by $10 once a week so deposits land in more than one allocation epoch',
    risk: 'allocators chase yield across protocols: check where the vault’s capital actually sits and avoid one parked in a single market',
  },
  'Liquid Staking': {
    open: (n, c, ch) => `Stake $${c} of the chain's native asset through ${n} on ${ch} and hold the liquid staking receipt in the farming wallet; do not sell the receipt`,
    weekly: 'stake a further $10 once a week, or restake the receipt in one partner market the protocol names, so the balance grows steadily',
    risk: 'the receipt can trade below the underlying asset: keep enough unstaked funds that you are never a forced seller',
  },
  'Staking Pool': {
    open: (n, c, ch) => `Stake $${c} of the chain's native asset with ${n} on ${ch} and keep the staking position delegated from the farming wallet`,
    weekly: 'claim and re-stake the rewards once a week so the delegated balance compounds',
    risk: 'unbonding periods lock the stake for days or weeks: check the exit window before staking anything you may need back',
  },
  Restaking: {
    open: (n, c, ch) => `Deposit $${c} of a liquid staking token or native asset into ${n} on ${ch} and hold the restaked position; keep the deposit receipt`,
    weekly: 'add $10 of the same asset once a week and claim any points or rewards the dashboard shows',
    risk: 'restaking stacks slashing risk on staking risk: a validator fault can cut the deposit, so treat the position as higher risk than plain staking',
  },
  'Liquid Restaking': {
    open: (n, c, ch) => `Deposit $${c} of a liquid staking token into ${n} on ${ch} and hold the liquid restaking token it issues`,
    weekly: 'use the restaking token in one integration the protocol lists, or add $10, once a week',
    risk: 'two layers of receipts stand between you and the underlying asset: check both redemption queues before sizing up',
  },
  CDP: {
    open: (n, c, ch) => `Open a vault on ${n} on ${ch} with $${c} of ETH or the chain's main collateral and mint about 40% of its value in the protocol's stablecoin, keeping the position well above the liquidation line`,
    weekly: 'repay and re-mint a small slice of the debt once a week, or adjust the collateral by $10, so the vault shows regular use',
    risk: 'liquidation if the collateral falls: keep the collateral ratio at least 1.6x the minimum and set a price alert on the collateral asset',
  },
  'CDP Manager': {
    open: (n, c, ch) => `Open a managed CDP through ${n} on ${ch} with $${c} of collateral and mint about 40% of its value in stablecoin debt`,
    weekly: 'let the manager rebalance, and make one manual adjustment of $10 or more each week so the account is active, not only automated',
    risk: 'the manager’s automation is a contract you trust with the vault: read its audit record and keep the debt conservative',
  },
  Bridge: {
    open: (n, c, ch) => `Bridge $${c} of USDC from Ethereum to ${ch} through ${n}, then make one real transaction with the bridged funds on the destination chain the same day`,
    weekly: 'bridge a small amount, $10 to $25, in the other direction or to a second destination chain once a week; volume in both directions is what counts',
    risk: 'bridge contracts are the most-hacked contracts in the field: move working amounts, never your whole stack, and verify the destination address each time',
  },
  'Cross Chain Bridge': {
    open: (n, c, ch) => `Bridge $${c} of USDC through ${n} to ${ch} and use the funds in one app on the destination chain before bridging any back`,
    weekly: 'run one cross-chain message or transfer of $10 or more each week, varying the destination chain',
    risk: 'a failed or stuck transfer can strand funds for days: send a $5 test transfer on any new route first',
  },
  'Canonical Bridge': {
    open: (n, c, ch) => `Bridge $${c} of ETH or USDC into ${ch} through ${n}, the chain's own bridge, and hold or use the funds on the destination chain rather than bridging straight back`,
    weekly: 'make two or three transactions a week inside the destination chain’s own apps so the bridged balance reads as a user, not a pass-through',
    risk: 'official bridges have slow exits, sometimes days: only bridge funds you can leave on the destination chain for the full hold',
  },
  Derivatives: {
    open: (n, c, ch) => `Deposit $${c} of USDC as margin on ${n} on ${ch} and open one small position hedged against an asset you hold elsewhere, sized under a fifth of the margin`,
    weekly: 'trade two or three small positions a week to a modest total volume, always hedged or closed the same day',
    risk: 'leverage liquidates: the farm is the activity record, not the trade, so keep leverage at 1-2x and never chase a loss to make volume',
  },
  'Interest Rate Derivatives': {
    open: (n, c, ch) => `Deposit $${c} of USDC on ${n} on ${ch} and buy one small fixed-rate position on the longest-dated market it offers`,
    weekly: 'roll or add a $10 position once a week as markets expire, keeping one position always open',
    risk: 'rate positions can expire worthless: size each one as a fee for the activity record, not an investment',
  },
  'Basis Trading': {
    open: (n, c, ch) => `Deposit $${c} of USDC into ${n}'s basis vault on ${ch}; the vault runs the hedged trade, your deposit is the position`,
    weekly: 'add $10 once a week so deposits span several funding-rate regimes',
    risk: 'basis yields compress and can invert: read the vault’s recent realised rate, not the headline rate, before adding more',
  },
  RWA: {
    open: (n, c, ch) => `Mint $${c} of ${n}'s yield-bearing asset on ${ch} with USDC and hold it in the farming wallet for the full hold period`,
    weekly: 'add $10 once a week, or claim and re-mint the yield, so the balance history is continuous',
    risk: 'redemption runs on the issuer’s schedule and may need identity checks at exit: mint only what you can leave until the stated redemption window',
  },
  Chain: {
    open: (n, c, ch) => `Bridge $${c} of funds onto ${ch} through its canonical route and make ${n}'s own first-party apps your first transactions: a swap, a name or profile action, and one contract interaction`,
    weekly: 'be active on two or three separate days a week with small real transactions; chain-level farms count distinct active days and contracts, not raw volume',
    risk: 'a young chain’s bridge and RPC are its weak points: keep the working balance small and bridge back a test amount early',
  },
  'Stablecoin Issuer': {
    open: (n, c, ch) => `Mint $${c} of ${n}'s stablecoin on ${ch} against the collateral it accepts, and hold or deposit the minted coins in its own app`,
    weekly: 'repay and re-mint a small amount once a week so the mint position shows regular use',
    risk: 'a young stablecoin can depeg: hold the minted coins only while the position needs them and watch the market price, not the app price',
  },
  'Dual-Token Stablecoin': {
    open: (n, c, ch) => `Mint $${c} of ${n}'s stablecoin on ${ch} and stake the governance-side token the mint issues or rewards, if the app offers one`,
    weekly: 'adjust the mint by $10 once a week and claim any emissions the position earns',
    risk: 'dual-token designs fall hardest in a downturn because the second token absorbs the loss: keep the position small',
  },
  'Stablecoin Wrapper': {
    open: (n, c, ch) => `Wrap $${c} of the underlying stablecoin through ${n} on ${ch} and hold the wrapped balance; use it in one partner app if the protocol names one`,
    weekly: 'wrap or unwrap $10 once a week so the wrapper contract sees regular two-way use',
    risk: 'the wrapper is only as safe as its reserve: check what backs it before wrapping more than the working amount',
  },
  'Algo-Stables': {
    open: (n, c, ch) => `Mint or buy $${c} of ${n}'s stablecoin on ${ch} and deposit it in the protocol's own stability or staking module`,
    weekly: 'claim rewards and re-deposit once a week, keeping the module position open',
    risk: 'algorithmic stablecoins carry the field’s worst failure record: farm it only with money whose loss changes nothing for you',
  },
  'Leveraged Farming': {
    open: (n, c, ch) => `Open a $${c} leveraged farm on ${n} on ${ch} in a stablecoin pair at the lowest leverage the app allows, so the position survives ordinary volatility`,
    weekly: 'rebalance or top up the position once a week and harvest the farm rewards into the same wallet',
    risk: 'leverage plus impermanent loss liquidates quietly: set the app’s alerts and keep a reserve of the pair’s assets outside the position',
  },
  Farm: {
    open: (n, c, ch) => `Provide $${c} of liquidity to ${n}'s main incentivised pool on ${ch} and stake the LP token in its farm contract`,
    weekly: 'harvest and re-stake the rewards once a week so the farm position compounds',
    risk: 'farm emissions usually fall as TVL grows: the early weeks are the valuable ones, and the LP pair still carries impermanent loss',
  },
  'Prediction Market': {
    open: (n, c, ch) => `Fund $${c} on ${n} and take small positions in three or four liquid markets, on questions you have actually read, rather than one large bet`,
    weekly: 'trade in one or two markets a week and settle or roll every position before it expires unnoticed',
    risk: 'a position can go to zero at settlement: the farm is breadth of real activity, so keep every single market under a tenth of the funds',
  },
  Insurance: {
    open: (n, c, ch) => `Stake $${c} into ${n}'s cover pool on ${ch}, or buy one small policy against a position you really hold, and keep it for the full term`,
    weekly: 'extend or renew the cover once a term, and check the pool’s claims record once a week',
    risk: 'staked cover capital is what pays claims: a big hack elsewhere can cut the pool, so stake only the working amount',
  },
  Options: {
    open: (n, c, ch) => `Deposit $${c} of USDC into ${n}'s options vault on ${ch} and let one full weekly epoch run with the position in it`,
    weekly: 'keep the deposit in for consecutive epochs and withdraw-redeposit only at an epoch boundary',
    risk: 'options vaults sell volatility: a sharp week can cost several per cent, so judge the vault on a full quarter, not one epoch',
  },
  'Options Vault': {
    open: (n, c, ch) => `Deposit $${c} of USDC into ${n}'s covered-call or put-selling vault on ${ch} and hold through one full epoch`,
    weekly: 'roll the position into the next epoch rather than withdrawing between epochs',
    risk: 'the strategy caps your upside and keeps the downside: read the vault’s strike selection before depositing',
  },
  Privacy: {
    open: (n, c, ch) => `Deposit $${c} into ${n} on ${ch} through its standard interface and make one private transfer to a second wallet you control`,
    weekly: 'make one small deposit or transfer a week, varying amounts and days so the activity reads as ordinary use',
    risk: 'privacy tools draw compliance attention: keep records of where the funds came from and use only money with a clean, documented origin',
  },
  Indexes: {
    open: (n, c, ch) => `Buy $${c} of ${n}'s main index token on ${ch} and hold it in the farming wallet for the full hold`,
    weekly: 'add $10 once a week so the purchase history spans several weeks rather than one day',
    risk: 'an index token is only as liquid as its redemption: check the mint/redeem spread before buying more',
  },
  Payments: {
    open: (n, c, ch) => `Fund $${c} on ${n} and make one real payment or transfer through it, to a second wallet or a payee you control`,
    weekly: 'route one or two real payments a week through the protocol instead of your usual rail',
    risk: 'payment balances are not savings: keep only the working amount in the app between payments',
  },
  'Crypto Card Issuer': {
    open: (n, c, ch) => `Order ${n}'s card if your region is served, load $${c} onto the account on ${ch}, and make the first purchase a small everyday one`,
    weekly: 'use the card for two or three ordinary purchases a week; card programmes reward sustained real spending, not one load',
    risk: 'card programmes can close accounts that only load and withdraw: spend through it genuinely or do not start',
  },
  'Uncollateralized Lending': {
    open: (n, c, ch) => `Supply $${c} of USDC to ${n}'s lending pool on ${ch} and keep the position for the pool's full term`,
    weekly: 'check the pool’s borrower report once a week and add $10 only while repayments stay current',
    risk: 'uncollateralised means the borrower can simply default: this is the riskiest lending category, so keep the position at the smallest tier',
  },
  'Anchor BTC': {
    open: (n, c, ch) => `Deposit $${c} of BTC or its wrapped form through ${n} on ${ch} and hold the issued position for the full hold`,
    weekly: 'add a small amount or claim and re-deposit rewards once a week',
    risk: 'BTC wrappers add a custodian or bridge between you and the coin: read who holds the underlying BTC before depositing',
  },
  'Decentralized BTC': {
    open: (n, c, ch) => `Deposit $${c} of BTC through ${n}'s decentralised route on ${ch} and hold the issued BTC-backed token`,
    weekly: 'make one small additional deposit or a partial redemption and re-deposit each week to keep the route exercised',
    risk: 'threshold-signing and bridge designs are newer than custodial ones: start with the smallest tier and test a redemption early',
  },
  'Restaked BTC': {
    open: (n, c, ch) => `Deposit $${c} of a BTC-backed token into ${n} on ${ch} and hold the restaked position`,
    weekly: 'claim any points or rewards weekly and add $10 while the programme runs',
    risk: 'BTC restaking stacks bridge, staking and slashing risk in one position: size it as speculative',
  },
  CeDeFi: {
    open: (n, c, ch) => `Deposit $${c} of USDC into ${n}'s main earn product on ${ch} and keep the balance for the full hold`,
    weekly: 'make one small deposit or withdrawal of $10 each week so the account shows two-way use',
    risk: 'CeDeFi means a company holds the keys: the counterparty risk is the product, so never let the balance grow past the working amount',
  },
  'OTC Marketplace': {
    open: (n, c, ch) => `List or take one small $${c} trade on ${n} on ${ch} using its escrow flow exactly as documented`,
    weekly: 'complete one small trade a week rather than several in a day',
    risk: 'OTC counterparties are strangers: use only the platform’s escrow, never a side channel a counterparty proposes',
  },
  'Token Locker': {
    open: (n, c, ch) => `Lock $${c} of a token you hold through ${n} on ${ch} for a short term, using the standard locker rather than a custom one`,
    weekly: 'extend or add a small lock once a week while you farm',
    risk: 'a lock is irreversible until its date: lock only tokens you are certain you will not need',
  },
  'Launchpad': {
    open: (n, c, ch) => `Register on ${n} on ${ch} and complete its participation steps for one live sale with a $${c} commitment, following the sale's own rules`,
    weekly: 'check the sale calendar weekly and join the allowlist or staking step each new sale asks for as it opens',
    risk: 'launchpad allocations can lock funds until a sale resolves: read each sale’s refund terms before committing',
  },
  Synthetics: {
    open: (n, c, ch) => `Deposit $${c} of USDC as collateral on ${n} on ${ch} and mint a small amount of its main synthetic asset, keeping the collateral ratio high`,
    weekly: 'adjust the collateral by $10 once a week and claim any rewards the position earns',
    risk: 'synthetic positions are liquidated like CDPs and depend on the protocol’s oracle: keep the ratio conservative',
  },
  Governance: {
    open: (n, c, ch) => `Take part in ${n}'s governance on ${ch} with a $${c} position in the asset its votes weight, and vote in the first open proposal`,
    weekly: 'vote in every proposal that opens and delegate or re-stake the position once a week',
    risk: 'governance weight bought for a farm can fall in price: treat the position as a fee, not a holding',
  },
};

/** The generic playbook for a category with no written one of its own, including an unrecorded category. */
const GENERIC_PLAYBOOK: Playbook = {
  open: (n, c, ch) => `Deposit $${c} of USDC into ${n}'s main product on ${ch} through its own app and keep the position open in the farming wallet`,
  weekly: 'make one qualifying action a week — a deposit, a claim or a small adjustment of $10 — on a different day each time',
  risk: 'an uncategorised record means the radar knows less about this protocol: verify the app, the contract and the team from the protocol’s own page before depositing',
};

/**
 * A protocol's farm plan: six steps, each an action with a cost and a time, derived from the
 * protocol's own record — its category's playbook, its primary chain's gas price, its TVL's
 * capital tier and its age's hold window. No protocol name is special-cased.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const profile = chainProfile(chain);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const book = PLAYBOOKS[p.category ?? ''] ?? GENERIC_PLAYBOOK;
  const gasRound = (n: number): string => (n < 1 ? `$${n.toFixed(2)}` : `$${Math.round(n)}`);
  const weeklyGas = gasRound(profile.gas * 2);
  return [
    {
      text: `Set up one fresh wallet for this farm alone, back its seed phrase up offline, and label it with ${p.name} and the date you start`,
      cost: 'nothing but the wallet itself',
      time: '10 minutes',
    },
    {
      text: `Fund the wallet on ${chain}: ${profile.fund}, arriving with about $${capital + 25} so the position and its gas are both covered`,
      cost: `about ${gasRound(profile.gas)} of gas or withdrawal fees`,
      time: '15 minutes, plus the transfer time',
    },
    {
      text: book.open(p.name, capital, chain),
      cost: `$${capital} of capital and about ${gasRound(profile.gas * 2)} of gas`,
      time: '20 minutes to set up',
    },
    {
      text: `Every week, ${book.weekly}`,
      cost: `about ${weeklyGas} of gas a week`,
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days, then check ${p.name}'s own points, rewards or governance page and screenshot your eligibility before you change anything`,
      cost: `the $${capital} stays in the position for the hold`,
      time: `${hold} days`,
    },
    {
      text: `Mind the named risk: ${book.risk}. When you exit, unwind in two halves a day apart and log every transaction hash in a farm log`,
      cost: `about ${gasRound(profile.gas * 2)} of gas to unwind`,
      time: '20 minutes to exit',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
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
      mcap_tvl: p.mcap_usd !== null && p.tvl_usd > 0 ? round4(p.mcap_usd / p.tvl_usd) : null,
    }));
}

/** A board row's form for data.js: the same figures and the same farm plan board.json carries. */
export function radarRow(row: BoardRow, watchlist: Set<string>): RadarRow {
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
    watchlist: watchlist.has(row.slug),
    model: row.model,
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const { globalMedian, peerCount, multiples } = calibrateMultiples(snapshot, model);
  const ages = snapshot.protocols.map((p) => ageDays(snapshot.as_of, p.listed_at)).filter((a): a is number => a !== null);
  const watchlist = new Set(snapshot.watchlist);
  const early = board.filter((r) => !watchlist.has(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    calibration: {
      global_median_multiple: round4(globalMedian),
      live_peer_count: peerCount,
      categories_with_peers: multiples.size,
      median_age_days: Math.round(median(ages) ?? 365),
    },
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map((r) => radarRow(r, watchlist)),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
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
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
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
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) {
      const t = s.trim();
      if (t.length < 20 || t.length > 600) return `${r.slug} has a farm step of ${t.length} characters`;
    }
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
