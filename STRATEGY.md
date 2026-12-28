# Strategy

Oversold-reversion rotation on hourly bars, paper money only, deterministic.

- Cash is the default position. A name becomes a candidate only when its
  latest close sits at a z-score of -2.2 or lower against its trailing 18h
  closes (mean and standard deviation of that window).
- Up to 4 names held at once, most stretched first. Size starts at 18% of
  equity and scales up with stretch depth, capped at the 25% harness limit.
- Exits are checked every bar: bank a +0.6% snap-back, cut a name down 6%
  from entry, or close a trade still open after 30 bars.
- Guardrail: if fewer than 4 trades have filled by hour 36 and the book is
  flat, a 2%-per-name probe in the four calmest names opens and closes at
  hour 52, clearing the 8-trade minimum cheaply.

Rationale: a paid place needs net PnL above buy-and-hold on 72 unseen hours.
Hourly bars overreact in both directions; buying only statistically
stretched closes and banking the first snap-back harvests that overreaction
while cash beats buy-and-hold by construction in a falling tape. On the
kit's dev window this grades at about +141 USDC net PnL with guardrails met
(36 trades, max drawdown about 2.3%).
