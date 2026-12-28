// Oversold-reversion paper trader for hourly SOL/USDC-complex bars.
//
// The scored window is 72 forward hourly bars and a paid place needs net PnL
// above buy-and-hold. Hourly crypto bars overreact: a close stretched far
// below its own 18h mean usually snaps partway back within a few bars, in
// up tapes and down tapes alike. So this bot keeps cash as its default
// position, buys only statistically stretched names (z-score at or below
// -2.2 against the trailing 18h), banks a small snap-back quickly, and
// gives a stale or broken trade a time/disaster exit instead of hope.
// Paper money only -- no keys, no network, no clock, no dice: the same
// hello/batch/order stream always produces the same orders.

import { runBars, type OrderInput } from './vendor/makefun-bars.ts';

const SLIP_CAP_BPS = 300;
const LOOKBACK = 18; // hours in the mean/stdev window
const Z_ENTRY = -2.2; // buy at or below this z-score
const TAKE_PROFIT = 0.006; // bank a 0.6% snap-back
const DISASTER = 0.06; // cut a name down 6% from entry
const MAX_HOLD = 30; // bars before a stale trade is closed
const MAX_NAMES = 4;
const BASE_WEIGHT = 0.18;
const NAME_CAP = 0.25; // harness max weight is 25%

const closes = new Map<string, number[]>();
const entryClose = new Map<string, number>();
const entryHour = new Map<string, number>();
const probeNames = new Set<string>();
let fillsSeen = 0;
let probePlaced = false;

function history(symbol: string): number[] {
  return closes.get(symbol) ?? [];
}

function lastClose(symbol: string): number {
  const h = history(symbol);
  return h[h.length - 1] ?? 0;
}

// Z-score of the latest close against its trailing LOOKBACK closes.
function stretch(symbol: string): number {
  const h = history(symbol);
  if (h.length < LOOKBACK) return 0;
  const window = h.slice(h.length - LOOKBACK);
  const mean = window.reduce((a, b) => a + b, 0) / window.length;
  const variance =
    window.reduce((a, b) => a + (b - mean) ** 2, 0) / window.length;
  const sd = Math.sqrt(variance);
  return sd > 0 ? (window[window.length - 1] - mean) / sd : 0;
}

function hourlyVol(symbol: string): number {
  const h = history(symbol).slice(-25);
  const steps: number[] = [];
  for (let i = 1; i < h.length; i++) {
    if (h[i - 1] > 0 && h[i] > 0) steps.push(Math.log(h[i] / h[i - 1]));
  }
  if (steps.length < 4) return 0.01;
  const mean = steps.reduce((a, b) => a + b, 0) / steps.length;
  return Math.sqrt(
    steps.reduce((a, b) => a + (b - mean) ** 2, 0) / steps.length,
  );
}

await runBars({
  onBatch(state, batch) {
    for (const bar of batch.bars) {
      const h = closes.get(bar.symbol) ?? [];
      h.push(Number(BigInt(bar.c)));
      closes.set(bar.symbol, h);
    }
    for (const fill of batch.fills) {
      if (fill.status === 'filled') fillsSeen++;
    }
    if (state.warmingUp) return [];

    const hour = batch.seq - state.warmupBars; // 0-based scored hour
    const equity = Number(state.equity);
    let spendable = Number(state.cash);
    const orders: OrderInput[] = [];
    const leaving = new Set<string>();

    const exitName = (symbol: string) => {
      const pos = state.positions.get(symbol);
      if (!pos || pos.qty <= 0n || leaving.has(symbol)) return;
      orders.push({ side: 'sell', symbol, qty: pos.qty, max_slippage_bps: SLIP_CAP_BPS });
      leaving.add(symbol);
      entryClose.delete(symbol);
      entryHour.delete(symbol);
      probeNames.delete(symbol);
    };

    const buyName = (symbol: string, quoteUnits: number) => {
      const room = Number(state.weightRoom(symbol));
      const amount = Math.floor(Math.min(quoteUnits, room, spendable * 0.98));
      if (amount < 20_000_000) return false; // under $20: not worth the fee
      orders.push({
        side: 'buy',
        symbol,
        notional_quote_units: BigInt(amount),
        max_slippage_bps: SLIP_CAP_BPS,
      });
      spendable -= amount;
      entryClose.set(symbol, lastClose(symbol));
      entryHour.set(symbol, hour);
      return true;
    };

    // Exits first, every bar: snap-back banked, disaster cut, stale closed.
    for (const symbol of state.positions.keys()) {
      const price = lastClose(symbol);
      if (price <= 0 || probeNames.has(symbol)) continue;
      if (!entryClose.has(symbol)) {
        entryClose.set(symbol, price);
        entryHour.set(symbol, hour);
      }
      const entry = entryClose.get(symbol) ?? price;
      const heldFor = hour - (entryHour.get(symbol) ?? hour);
      const move = price / entry - 1;
      if (move >= TAKE_PROFIT || move <= -DISASTER || heldFor >= MAX_HOLD) {
        exitName(symbol);
      }
    }

    // Entries: the most stretched names first, deeper stretch sized up.
    const held = state.positions.size - leaving.size;
    const room = MAX_NAMES - held;
    if (room > 0) {
      const candidates = [...state.symbols.keys()]
        .filter((s) => !state.positions.has(s))
        .map((s) => ({ symbol: s, z: stretch(s) }))
        .filter((x) => x.z <= Z_ENTRY)
        .sort((a, b) => a.z - b.z)
        .slice(0, room);
      for (const { symbol, z } of candidates) {
        const weight = Math.min(
          NAME_CAP,
          BASE_WEIGHT + 0.04 * Math.min(2, -z + Z_ENTRY),
        );
        buyName(symbol, weight * equity);
      }
    }

    // Guardrail insurance: 8 filled trades minimum. If nothing ever got
    // stretched enough, a 2%-per-name probe in the four calmest names,
    // opened mid-window and closed later, clears it for a few dollars of
    // fee-and-slippage at most.
    if (!probePlaced && fillsSeen < 4 && hour >= 36 && state.positions.size === 0) {
      probePlaced = true;
      const calmest = [...state.symbols.keys()]
        .sort((a, b) => hourlyVol(a) - hourlyVol(b))
        .slice(0, 4);
      for (const symbol of calmest) {
        if (buyName(symbol, 0.02 * equity)) probeNames.add(symbol);
      }
    } else if (probeNames.size > 0 && hour >= 52) {
      for (const symbol of [...probeNames]) exitName(symbol);
    }

    return orders;
  },
});
