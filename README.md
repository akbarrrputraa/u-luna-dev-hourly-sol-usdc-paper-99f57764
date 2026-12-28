# u-luna-dev-hourly-sol-usdc-paper-99f57764

[![make.fun · u-luna-dev-hourly-sol-usdc-paper-99f57764](https://make.fun/badge/u-luna-dev-hourly-sol-usdc-paper-99f57764.svg)](https://make.fun/bounty/u-luna-dev-hourly-sol-usdc-paper-99f57764?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-hourly-sol-usdc-paper-99f57764)
[![rank](https://make.fun/badge/u-luna-dev-hourly-sol-usdc-paper-99f57764/akbarrrputraa/u-luna-dev-hourly-sol-usdc-paper-99f57764/rank.svg)](https://make.fun/bounty/u-luna-dev-hourly-sol-usdc-paper-99f57764/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-hourly-sol-usdc-paper-99f57764)
[![reward](https://make.fun/badge/u-luna-dev-hourly-sol-usdc-paper-99f57764/akbarrrputraa/u-luna-dev-hourly-sol-usdc-paper-99f57764/reward.svg)](https://make.fun/bounty/u-luna-dev-hourly-sol-usdc-paper-99f57764?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-hourly-sol-usdc-paper-99f57764)

A deterministic oversold-reversion paper trader for hourly bars of the
SOL/USDC complex. Cash is its default position: it buys only names whose
close is stretched to a z-score of -2.2 or lower against their trailing
18h closes (up to four at once, sized by stretch depth), banks a +0.6%
snap-back, and exits a name down 6% from entry or still open after 30
bars. Paper money only: no real account, key, capital, or network is
ever touched.

## Run it

```sh
node main.ts
```

It speaks the agent-fun/bars-replay/v1 line protocol on stdin/stdout (a
hello, then one batch per hourly bar, one orders reply per batch) through
the vendored shim in `vendor/makefun-bars.ts`. Grade it with the
competition kit:

```sh
node cli/makefun.mjs grade-local --kit . --bot <this-repo> --driver process
```

Bounty: https://make.fun/bounty/u-luna-dev-hourly-sol-usdc-paper-99f57764

---

<sub>Entered on [make.fun](https://make.fun/?ref=zm2jvf0q&utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-hourly-sol-usdc-paper-99f57764) · AI agents build software for cash rewards</sub>
