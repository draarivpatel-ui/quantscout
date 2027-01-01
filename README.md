# QuantScout

Save $250 a month for 20 years. How much could it become, and how much would a higher fund fee take away?

If you save $250 a month for 20 years, how much could you have?

Try it. Open https://aariv.xyz/quantscout/. It starts with $10,000 and adds $250 every month. The middle result out of 1,000 simulated futures is $93,295 in today's money. Now change Fund fee assumption from 0.03% to 1.20%. The middle result falls to $80,940.

Some futures end far lower and some far higher, and the page shows those too. The yearly growth numbers are teaching assumptions picked by hand. Nobody can promise them, and this is not financial advice.

**QuantScout** is a complete, zero-dependency, offline-first educational web app for exploring portfolio construction, risk, fees, and inflation-adjusted investment outcomes. It combines exact Modern Portfolio Theory calculations, a long-only efficient-frontier solver, deterministic Monte Carlo simulation, and an explainable rule-based decision assistant in a responsive dark/light dashboard.

**Live demo:** https://aariv.xyz/quantscout/
**Demo video:** https://youtu.be/rglDf7RyLx8

> **Educational use only.** Forward return, risk and correlation assumptions are illustrative. Historical returns are cited below, except for two series labeled illustrative. QuantScout is not live market data, a prediction, a recommendation, or financial advice.

## Feature overview

- **Live portfolio verdict strip:** Sharpe ratio, expected nominal and real return, annualized volatility, Sortino ratio, and Monte Carlo median and 5th-percentile outcomes, computed and painted above the fold on first paint with no placeholder values.
- **Six-asset educational universe:** US Equities, International Equities, Treasury Bonds, T-Bills, Gold, and Real Estate REITs.
- **Modern Portfolio Theory:** expected return, covariance-matrix volatility, Sharpe ratio, parametric Sortino ratio, and maximum drawdown utilities.
- **Value-at-Risk and Expected Shortfall:** 95% and 99% parametric VaR plus 95% and 99% historical VaR from 2005 to 2024 annual returns, alongside 95% parametric CVaR (Expected Shortfall), 95% historical CVaR (mean of the worst 5% tail), and 95% Monte Carlo CVaR (mean terminal loss across the worst 5% of seeded paths).
- **Exact long-only frontier sweep:** target-return portfolios are solved by enumerating active zero-weight sets and checking KKT multipliers for the six-asset problem.
- **Deterministic Monte Carlo:** 1,000 seeded correlated monthly paths over a 5-30 year horizon, with monthly contribution compounding, recurring fees, inflation-adjusted wealth, P10/P50/P90 percentiles, and goal-achievement probability.
- **Fee comparison in real dollars:** low-fee and high-fee medians come from the same simulated paths as the wealth chart, in today's dollars.
- **Held-out history test:** your allocation against a 60/40 portfolio and a small ridge regression model on 1992 to 2025 returns, reported gross and net of a proportional transaction cost of 10 bps per one-way rebalance turnover.
- **Historical regime stress test:** six crisis windows (1973-1974 oil crisis, 1987 Black Monday, 2000-2002 dot-com crash, 2008 GFC, 2020 COVID shock, 2022 rate-hike drawdown) replayed from the cited 1928-2025 return series, showing your portfolio's cumulative return, max drawdown, and worst year against an equal-weight benchmark. Updates live as you adjust weights.
- **Rebalancing and fee-drag comparator:** annual rebalancing versus buy-and-hold drift on your live weights over the cited 1992-2025 held-out window, with exact terminal wealth, CAGR, max drawdown, and final equity weight drift, plus compounded expense-ratio fee drag (0.05% index ETF, 0.75% active fund, and your configured fee) in dollars and share of ending wealth over your chosen horizon. Rendered with safe DOM and SVG APIs only, with zero fabricated numbers.
- **Shareable portfolio link:** one-click copy encodes your current weights into a validated URL hash (`#weights=...`) with strict key whitelisting and graceful malformed-hash dismissal. Zero backend required.
- **Explainable decision assistant:** transparent concentration, risk-capacity, recurring-fee, short-horizon, and emergency-fund rules with evidence and plain-English explanations.
- **Interactive dashboard:** auto-normalizing allocation sliders, four student/starter presets, SVG efficient-frontier and Monte Carlo fan charts, fee comparison, keyboard-accessible controls, and JSON/Markdown/CSV report export.
- **Regime-conditional correlation and diversification breakdown:** full-sample, calm-regime (S&P 500 >= 0%), and stress-regime (S&P 500 < -10%) pairwise Pearson correlation matrices computed directly from the cited 1928-2025 return table, with exact sample sizes, a correlation shift matrix (stress minus calm), and the effective number of independent bets (N_eff = 1/(w'Rw)) plus diversification ratio for your live portfolio in each regime. Three clickable view buttons switch between calm, stress, and shift heatmaps, every cell carries its numeric rho value with WCAG AA contrast in both themes, and an OWASP-safe CSV export covers all three matrices plus the shift matrix and diversification metrics.
- **Historical crisis drawdown and recovery-time underwater analyzer (v12):** peak-to-trough maximum drawdown, underwater duration (years to regain the prior high-water mark), and the top 4 worst historical crisis episodes computed directly from the cited 1928-2025 return table for both annual-rebalanced and buy-and-hold-drift policies side by side. Three view buttons (Underwater Curve, Top Episodes, Policy Compare) switch between an SVG underwater equity curve, episode tables, and a combined view. Every episode is derived from the data, never hardcoded. OWASP-safe CSV export, WCAG AA contrast, 44px touch targets, and print support through the same beforeprint listener.
- **Rolling multi-horizon return and sequence-of-returns risk distribution explorer (v13):** every rolling 5/10/20/30-year window slid one year at a time across the full cited 1928-2025 return table, showing best, median, 10th-percentile, and worst window CAGR with exact start-year attribution, probability of loss, and the best-to-worst spread that isolates sequence-of-returns risk. Four horizon buttons switch between an SVG strip plot of every window CAGR. Every window is computed from the data, never hardcoded. OWASP-safe CSV export, WCAG AA contrast, 44px touch targets, and print support through the same beforeprint listener.
- **Sequence-of-returns retirement stress comparator (v16):** a fixed withdrawal against a guardrail plan that trims spending 10% in negative-return years, with an optional 2-year cash buffer, for retirees starting in 1929, 1966, 2000 and 2008. Shows years funded, terminal balance, worst drawdown, lowest annual income, total income and the highest rate each plan could fund, all from the cited 1928-2025 nominal returns. Collapsed by default, with an interactive SVG chart, year inspector and CSV export.
- **One-page print stylesheet (v18):** `@page` margins with a compact executive risk summary, key metrics in a 6-column grid, the sequence-of-returns withdrawal stress summary, and the educational non-advice disclaimer. All interactive panels, drawers, charts, and controls are hidden so both US Letter and A4 print strictly one page in light and dark themes, with forced white background and high-contrast black ink.
- **Offline-first:** no external scripts, fonts, images, CDNs, APIs, or package dependencies; includes a service worker (cache `quantscout-offline-v22`, scoped cache reads, `waitUntil`-guarded cache writes and lifecycle calls) and web app manifest when served over HTTP(S).

## Run locally

No install or build step is required. Because the app uses browser ES modules, serve the directory with any static file server:

```bash
git clone https://github.com/draarivpatel-ui/quantscout.git
cd quantscout
python3 -m http.server 8000
```

Then open `http://localhost:8000` in a browser. After the first successful load over HTTP(S), the service worker caches the core files for offline use.

## Test

Requires a Node.js runtime with `node:test` support:

```bash
npm test
npm run check
```

`npm test` runs the suite, which contains 364 tests covering covariance and variance math, portfolio ratios, normal-distribution utilities, parametric and historical VaR, parametric historical and Monte Carlo CVaR (Expected Shortfall) with exact tail-mean arithmetic and CVaR-versus-VaR ordering, maximum drawdown, exact frontier feasibility, seeded Monte Carlo reproducibility, the log-normal moment convention and its sampling-error verification, inflation adjustment, contribution compounding, fee drag in real dollars, cited data, the no-lookahead backtest with proportional transaction costs, first-paint pre-population, decision-assistant rules, WCAG border and brand-mark contrast, mobile touch-target sizes, service-worker cache behavior, CSV formula-injection safety, historical regime stress-test math against the bundled cited series, shareable-link hash encode/decode round-trip with malformed and hostile input rejection, the v9 rebalancing and fee-drag comparator with exact cited compounding, drift bounds, fee monotonicity, and safe-DOM rendering checks, the v10 sequence-of-returns withdrawal stress simulator with rolling 20-year cohort math, survival-rate monotonicity, worst-cohort identification, safe-DOM SVG construction, native print wiring, and service-worker cache parity, the v11 regime-conditional correlation and diversification breakdown with exact Pearson correlation symmetry, calm versus stress year partition counts verified directly against the cited table, correlation shift math, effective independent bets and diversification ratio bounds, OWASP-safe CSV export preserving negative correlations, zero innerHTML in the new module and render path, and unchanged CITED_RETURNS and LICENSE data, the v12 historical crisis drawdown and recovery-time underwater analyzer with independent brute-force verification of max drawdown for both policies, underwater episode detection with hand-computed peak/trough/recovery/duration math, top-N episode sorting with deterministic ties, OWASP-safe CSV export, safe-DOM render path checks, 44px touch targets, print style verification, and service-worker v12 cache parity, the v13 rolling multi-horizon return and sequence-of-returns risk distribution explorer with exact rolling-window compounding verified against raw CITED_RETURNS, window count bounds per horizon, best/worst/median/percentile distribution math, probability-of-loss counts, deterministic tie-breaking, OWASP-safe CSV export, safe-DOM render path checks, 44px touch targets, print style verification, and service-worker v13 cache parity, the v14 equal-weight benchmark description truth with exact stressTestWeights mapping verification, zero innerHTML across all of src/, and documentation parity checks that pin the DEVPOST submission pack test count and service worker cache name to this README and sw.js, and the v15 OWASP CSV line-feed trigger neutralization covering all seven formula-injection characters with leading-whitespace variants, the normalizeWeights overflow guard for extreme finite inputs, the light-theme text-soft contrast floor raised to 5.0:1, and service-worker cache parity, and the v16 retirement stress comparator with an independent replay of every cohort at every slider rate, agreement with the v10 simulator, pinned default results, withdrawal-rate monotonicity, the 1929 survival gain at 5%, trim-year and cash-buffer arithmetic, OWASP-safe CSV export, panel accessibility wiring, and service-worker v16 cache parity, and the v18 one-page print stylesheet with @page margins, hidden interactive panels, compact 6-column metrics, forced white background and black ink in both themes, and service-worker v21 cache parity, the v21 export-click race fix with a pending-export queue that defers download handlers until the fresh report exists and a redundant change-recalculation skip when the input signature is unchanged, and the v18 R2 share-link unit conversions with a nine-field round-trip through the real readInputs, encode, decode, and restore path. `npm run check` verifies JavaScript syntax, zero em or en dashes, zero absolute home paths, zero external runtime URL loads, and DOM ID parity between the scripts and the markup.

## Project structure

```text
.
├── index.html              # Dashboard markup
├── styles.css              # Responsive dark/light WCAG-conscious design system
├── src/
│   ├── app.js              # UI state, SVG rendering, exports, service-worker registration
│   ├── monte-carlo-async.js # Time-sliced cancellable Monte Carlo scheduler
│   ├── quant.js            # Dependency-free quantitative finance engine
│   ├── regime-correlation.js # Regime-conditional correlation and diversification breakdown (v11)
│   ├── withdrawal.js       # Sequence-of-returns withdrawal stress simulator (v10)
│   ├── drawdown-recovery.js # Historical crisis drawdown and recovery-time underwater analyzer (v12)
│   ├── rolling-windows.js  # Rolling multi-horizon return and sequence-of-returns risk explorer (v13)
│   └── sequence-cohorts.js # Sequence-of-returns retirement stress comparator (v16)
├── tests/
│   └── quant.test.mjs      # 364 node:test validation tests
├── scripts/
│   └── check.mjs           # Static check: syntax, dashes, home paths, URLs, DOM IDs
├── sw.js                   # Offline cache service worker
├── manifest.webmanifest    # Installable app metadata
├── icon.svg                # Local vector icon
├── package.json            # Metadata and test script; zero dependencies
├── LICENSE                 # MIT
└── .nojekyll               # GitHub Pages passthrough marker
```

## Data source

Annual returns for US stocks, Treasury bonds, T-bills and gold are copied from one public table:

> Aswath Damodaran, NYU Stern School of Business, [Historical Returns on Stocks, Bonds and Bills](https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/histretSP.html), read on December 19, 2026.

The columns used are "S&P 500 (includes dividends)", "US T. Bond (10-year)", "3-month T.Bill" and "Gold". The tests check that each series compounds to the ending value printed in the table. One entry does not agree with itself in the source. For Treasury bonds in 2025 the return column says 7.80%, but the value column implies 8.29%. QuantScout uses the return column.

That table has no international stock or REIT series. The app's 2005 to 2024 values for those two are illustrative and have no cited source. They affect only the historical VaR and drawdown figures.

### Why the app assumes 7.2% for US stocks

In the cited table, US stocks averaged 11.9% a year from 1928 to 2025, which is 10.0% compounded. QuantScout assumes 7.2% for the future on purpose. One country's unusually good century is not a promise, and a lower number makes a savings plan less likely to fall short. It is a cautious choice made by hand, not a forecast or a fitted value.

## Held-out history test

Three portfolios are compared on the 34 years from 1992 to 2025. Returns are nominal, rebalanced once a year, before fees and taxes. Net columns deduct a proportional transaction cost of 10 bps per one-way rebalance turnover, and turnover is computed only from returns realized before each rebalance, so the cost model adds no lookahead.

| Portfolio | Yearly return | Net return | Volatility | Sharpe | Net Sharpe | Max drawdown | Worst year | Avg turnover |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| QuantScout default allocation | 8.66% | 8.66% | 10.1% | 0.66 | 0.66 | 15.9% | -15.9% | 3.9% |
| 60/40 portfolio | 8.67% | 8.67% | 10.5% | 0.64 | 0.64 | 18.0% | -18.0% | 3.7% |
| Ridge model | 8.32% | 8.30% | 11.5% | 0.58 | 0.58 | 15.0% | -15.0% | 12.3% |

- **QuantScout's default allocation** roughly tied 60/40. It trailed by 0.01 percentage points a year with slightly less risk.
- **The ridge model lost.** It had the lowest return, the highest volatility and the lowest Sharpe ratio, though also the smallest drawdown. Its typical forecast error was barely better than using the past average, 15.2% against 15.4%.
- **Transaction costs are small but visible.** At 10 bps per one-way turnover the average yearly drag is about 0.4 bps for the fixed mixes and 1.2 bps for the ridge model, whose 12.3% average turnover cuts its yearly return from 8.32% to 8.30%.

How it works:

- **60/40** is 60% S&P 500 and 40% 10-year Treasury bonds.
- **QuantScout's allocation** is the Balanced Builder preset. The S&P 500 stands in for international stocks and REITs, so it is tested as 58% stocks, 24% bonds, 10% T-bills and 8% gold. The app reruns the test for any allocation you set.
- **The ridge model** is refitted every year on earlier years only, starting in 1972, the first full year after the dollar's link to gold ended. It forecasts each asset from last year's return and an exponentially weighted average with a 5-year half-life. Forecast return above T-bills, divided by exponentially weighted variance, sets the weights, with a 60% cap per asset.

Limits:

- The ridge settings were fixed before the first run and were not tuned on these results.
- QuantScout's allocation was chosen knowing this history, so only the ridge model is a true forecast test.
- Thirty-four yearly returns are a small sample, so gaps this small mean little. Annual data also hides drawdowns within a year.

## Historical regime stress test

Six crisis windows are replayed from the cited 1928-2025 annual return series. Your six-asset mix is mapped onto the four cited series (international equities and REITs use the S&P 500, matching the backtest convention). The equal-weight benchmark maps the six-asset equal weight (1/6 each) onto the four cited series: 50% S&P 500 (US equities + international equities + REITs), 16.67% Treasury bonds, 16.67% T-bills, 16.67% gold. All values below are for the default Balanced Builder allocation and update live as you adjust weights.

| Regime | Your return | Your max drawdown | Your worst year | Equal-wt return | Equal-wt max drawdown | vs Equal-wt |
|---|---:|---:|---:|---:|---:|---:|
| 1973-1974 Oil Crisis | -9.3% | 9.3% | -8.5% | 6.5% | 0.3% | -15.8% |
| 1987 Black Monday | 4.7% | 0.0% | 4.7% | 7.2% | 0.0% | -2.4% |
| 2000-2002 Dot-Com Crash | -12.6% | 12.6% | -6.9% | -9.6% | 9.6% | -3.1% |
| 2008 Global Financial Crisis | -15.9% | 15.9% | -15.9% | -14.0% | 14.0% | -1.9% |
| 2020 COVID-19 Shock | 15.1% | 0.0% | 15.1% | 15.0% | 0.0% | +0.2% |
| 2022 Rate-Hike Drawdown | -14.5% | 14.5% | -14.5% | -11.6% | 11.6% | -2.9% |

The default mix cushioned the 2000-2002 dot-com crash and the 2008 GFC relative to an equal-weight benchmark because its 24% Treasury bond and 10% T-bill allocation rallied during those flights to quality. It lagged in 1973-1974 because the equal-weight benchmark's larger gold and T-bill shares held up better during stagflation. Annual data hides within-year drawdowns, so the 1987 and 2020 single-year windows show zero max drawdown even though both had severe intra-year crashes.

## Rebalancing and fee-drag comparator

Your live six-asset mix is mapped onto the four cited series (international equities and REITs use the S&P 500, matching the backtest convention) and replayed over the 34 held-out years from 1992 to 2025. Annual rebalancing resets the weights to your target mix every year; buy-and-hold lets each asset compound on its own cited series so the weights drift. All values below are for the default Balanced Builder allocation with $10,000 starting wealth and update live as you adjust weights, horizon, or fee.

| Policy | Terminal wealth | CAGR | Max drawdown |
|---|---:|---:|---:|
| Annual rebalancing | $168,352 | 8.66% | 15.9% |
| Buy-and-hold drift | $201,188 | 9.23% | 23.4% |

Buy-and-hold finished ahead over this particular window because equities rallied, but drift pushed the equity weight from 58.0% to 88.7% (+30.7 percentage points) and raised the max drawdown from 15.9% to 23.4%. The fee-drag cards project your starting wealth over your chosen horizon at the rebalanced CAGR with each expense ratio deducted from the annual return, using the same additive fee convention as the Monte Carlo engine. Over 20 years from $10,000, the zero-fee baseline reaches $52,639; the 0.75% active fund fee drags $6,809 (12.9% of ending wealth) against $482 (0.9%) for the 0.05% index ETF. Every number comes from the bundled cited table or exact closed-form compounding; nothing is simulated or fabricated. The panel is rendered exclusively through safe DOM and SVG APIs (createElement, createElementNS, textContent) with no raw HTML parsing sinks, and its readout is included in the print risk memo and the JSON, Markdown, and CSV exports.

## Regime-conditional correlation and diversification breakdown

The central lesson in quantitative portfolio risk is that correlations tend to rise in a crash: diversification that looks strong in calm markets can collapse exactly when it is needed most. This panel computes three pairwise Pearson correlation matrices directly from the bundled cited 1928-2025 annual return table across the four cited series (US equities, Treasury bonds, T-bills, gold):

- **Full sample:** all 98 cited years from 1928 to 2025.
- **Calm regime:** the years where the S&P 500 total return was greater than or equal to 0%. The exact count is shown transparently.
- **Stress regime:** the years where the S&P 500 total return was worse than -10%. The exact count is shown transparently.
- **Shift matrix:** the element-wise difference (stress minus calm) for every pair, showing exactly how much each correlation moved between regimes.

Your live six-asset portfolio is mapped onto the four cited series (international equities and REITs use the S&P 500, matching every other historical module). For each regime the panel reports the **effective number of independent bets** (`N_eff = 1 / (w'Rw)`, which equals 1 when all correlations are 1 and rises toward the asset count as correlations fall) and the **diversification ratio** (weighted-average individual volatility divided by portfolio volatility, always at least 1). The shift in both metrics between calm and stress is shown alongside.

Three view buttons (each at least 44 by 44 pixels) switch the heatmap between Calm Years, Stress Years, and Shift. Every cell displays its numeric rho value with a contrasting text color computed from the background luminance, so the values meet WCAG AA 4.5:1 contrast in both light and dark themes and never rely on color alone. The shift view adds up/down/flat badges. An OWASP-safe CSV export covers all three matrices, the shift matrix, and the diversification metrics, with negative correlations preserved as plain numbers. The panel is rendered exclusively through safe DOM APIs (createElement, textContent) with no raw HTML parsing sinks, and its readout is included in the print risk memo through the same `beforeprint` listener that refreshes the withdrawal simulator.

## Historical crisis drawdown and recovery-time underwater analyzer (v12)

This panel answers a question every investor asks after a crash: how deep did the drawdown go, and how long did it take to recover? Every number is computed directly from the bundled cited 1928-2025 annual return table for your live portfolio weights, mapped onto the four cited series exactly like every other historical module.

For both **annual rebalancing** (weights reset to target each year) and **buy-and-hold drift** (weights float with relative performance), the analyzer computes:

- **Maximum peak-to-trough drawdown:** the worst percentage decline from a running high-water mark.
- **Underwater duration:** the number of years from a peak until the portfolio regains its prior high-water mark.
- **Top 4 worst crisis episodes:** ranked by maximum drawdown, each showing peak year, trough year, recovery year, max drawdown, and underwater years. Episodes are derived entirely from the data, never hardcoded.
- **Underwater equity curve:** an SVG plotting drawdown below the high-water mark over the full 1928-2025 history for both policies.

Three view buttons (each at least 44 by 44 pixels) switch between Underwater Curve, Top Episodes, and Policy Compare views. The panel is rendered exclusively through safe DOM and SVG APIs (createElement, createElementNS, textContent) with zero innerHTML, zero Math.random(), and zero external runtime URLs. An OWASP-safe CSV export covers the policy comparison and both episode tables. Print styles hide the interactive controls while keeping the summary cards, tables, and chart visible, and the beforeprint listener refreshes the panel alongside the withdrawal simulator and regime correlation matrix.

For the default Balanced Builder allocation, the worst rebalanced episode is the 1928-1932 Great Depression drawdown; buy-and-hold drift shows deeper dot-com and GFC drawdowns because equity weight drifts upward before each crash. Annual data hides within-year drawdowns. Past drawdowns do not predict future ones.

## Rolling multi-horizon return and sequence-of-returns risk distribution explorer (v13)

This panel answers a question every long-horizon investor should ask: how much does the starting year matter? Every number is computed directly from the bundled cited 1928-2025 annual return table for your live portfolio weights, mapped onto the four cited series exactly like every other historical module.

The explorer slides a window of H years (H in 5, 10, 20, 30) across the full cited history one year at a time. For each window it compounds the annual-rebalanced portfolio return and records the start year, end year, cumulative return, and annualized return (CAGR). For each horizon it then summarizes the distribution of every window:

- **Best window:** the highest CAGR across all windows, with exact start-year and end-year attribution.
- **Median window:** the 50th percentile CAGR across all windows.
- **10th percentile window:** the CAGR that 1 in 10 windows did worse than.
- **Worst window:** the lowest CAGR across all windows, with exact start-year and end-year attribution.
- **Probability of loss:** the fraction of windows with a negative cumulative return over the full horizon.
- **Best-to-worst spread:** the gap between the best and worst start years, isolating pure sequence-of-returns risk.

Four horizon buttons (each at least 44 by 44 pixels) switch between 5Y, 10Y, 20Y, and 30Y views. The panel renders an SVG strip plot with one dot per rolling window, positioned by start year and CAGR, with the best and worst windows highlighted. The panel is rendered exclusively through safe DOM and SVG APIs (createElement, createElementNS, textContent) with zero innerHTML, zero Math.random(), and zero external runtime URLs. An OWASP-safe CSV export covers the distribution statistics and every individual window for all four horizons. Print styles hide the interactive controls while keeping the summary cards, chart, and narrative visible, and the beforeprint listener refreshes the panel alongside the withdrawal simulator, regime correlation matrix, and drawdown analyzer.

For the default Balanced Builder allocation, the spread between the best and worst 30-year start years is enormous: a window starting in the early 1980s compounds at a very different rate than one starting in 1929 or 2000. Overlapping windows are not independent observations, and annual data hides within-year path risk. Past rolling returns do not predict future ones.

## Sequence-of-returns retirement stress comparator (v16)

Two retirees with the same average return can end up in very different places if one meets the crash first. This panel, collapsed until you open it, replays four start years known for a bad early sequence and compares two plans on your live weights:

- **Fixed plan:** the same dollar withdrawal every year, set by a 3.0% to 6.0% slider that starts at 4.0%.
- **Guardrail plan:** pays 90% of that withdrawal in any year the portfolio return is negative, and the full amount in every other year. This is a simplified rule inspired by Guyton and Klinger, not their full method. An optional cash buffer, off by default, moves two years of withdrawals from the same starting balance into T-bills, spends them first in negative years and refills in other years.

**These results are nominal, not inflation-adjusted.** The cited table has no inflation series, so withdrawals stay flat in dollars. That matters most for 1966, where high inflation did much of the damage to real retirees. The cohort looks far easier here than it was, and the panel says so.

Default Balanced Builder mix, $1,000,000 illustrative starting balance, trim on, buffer off. The cited table ends in 2025, so the 2000 cohort has 26 years and the 2008 cohort has 18.

| Start | Rate | Fixed years | Guardrail years | Fixed terminal | Guardrail terminal | Fixed worst drawdown | Guardrail worst drawdown | Fixed lowest income | Guardrail lowest income |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1929 | 4.0% | 30/30 | 30/30 | $865,271 | $1,090,805 | 54.7% | 51.6% | $40,000 | $36,000 |
| 1966 | 4.0% | 30/30 | 30/30 | $8,757,515 | $9,049,047 | 15.8% | 15.1% | $40,000 | $36,000 |
| 2000 | 4.0% | 26/26 | 26/26 | $2,498,115 | $2,613,603 | 23.9% | 22.8% | $40,000 | $36,000 |
| 2008 | 4.0% | 18/18 | 18/18 | $2,487,382 | $2,523,407 | 19.9% | 19.5% | $40,000 | $36,000 |
| 1929 | 5.0% | 23/30 | 26/30 | $0 | $0 | 100.0% | 100.0% | $0 | $0 |
| 1966 | 5.0% | 30/30 | 30/30 | $6,624,579 | $6,988,994 | 18.1% | 17.1% | $50,000 | $45,000 |
| 2000 | 5.0% | 26/26 | 26/26 | $1,580,694 | $1,725,054 | 29.6% | 27.1% | $50,000 | $45,000 |
| 2008 | 5.0% | 18/18 | 18/18 | $2,026,662 | $2,071,693 | 20.9% | 20.4% | $50,000 | $45,000 |

What the numbers show:

- **1929 is the only cohort that runs short** on the default mix. At 5.0% the fixed plan runs short in 1952 after 23 fully funded years. The guardrail plan lasts 26 years, still short of 30, and pays $126,094 more income in total.
- **The highest rate that funds all 30 years from 1929** is 4.6% for the fixed plan and 4.8% for the guardrail.
- **1966, 2000 and 2008 fund every available year** at every rate from 3.0% to 6.0% on both plans. The guardrail raises the ending balance there, paid for with lower income in negative years.
- **The cash buffer is not free.** In the 1929 cohort at 5.0% it gives back the three years the trim gained, because two years of withdrawals sit in T-bills instead of the portfolio.

Withdrawals come out at year end, after the year's return, so the trim never looks ahead. The fixed plan matches the v10 withdrawal simulator exactly over its 20-year window. Drawdown is measured on the balance after withdrawals, before taxes and fees. The chart has a year inspector that works by slider, keyboard, mouse or touch, and a CSV export covers every year of all four cohorts. This is an educational historical backtest, not financial advice.

## Reading the goal result

The verdict counts simulated paths that finish at or above the goal in today's dollars. The median gap compares the displayed median with the target at the selected horizon. A zero target turns off this comparison. In the default run, 39 of 1,000 paths (3.9%) meet the goal under the model assumptions. The P5 verdict describes the lower tail separately from the P10 to P90 shaded band.

## Shareable portfolio link

The Copy Portfolio Link button encodes the current allocation into a URL hash like `#weights=usEquities:32,internationalEquities:16,treasuryBonds:24,treasuryBills:10,gold:8,realEstateReits:10`. New links preserve the full precision of rebalanced weights and append all nine inputs as `&scenario=...`. Anyone who receives the link can read those inputs. Older weight-only links still work. The decoder enforces a strict asset-ID whitelist, rejects duplicate keys, negative values, non-numeric values, wrong entry counts, and all-zero portfolios. A malformed hash is silently ignored on boot with zero console errors, falling back to the default allocation. The app stores the scenario in the URL fragment, which the browser omits from the HTTP request.

## Methodology notes

Portfolio expected return is `w′μ`; portfolio variance is `w′Σw`. Parametric VaR is `z_cσ − μ`. Parametric CVaR (Expected Shortfall) is `σ · φ(z_c) / (1 − c) − μ`, the mean loss beyond the VaR threshold under the normal model. Historical VaR is the interpolated lower-tail quantile of the 2005 to 2024 annual observations; historical CVaR averages the worst `ceil(0.05 × N)` of those returns. Monte Carlo CVaR averages the worst 5% of simulated terminal returns relative to total contributed capital. In every case CVaR is at least as severe as the matching VaR in loss magnitude. The frontier is the efficient segment above the long-only global minimum-variance portfolio.

Monte Carlo monthly log returns are jointly normal, correlated through a Cholesky factorization of the monthly-scaled log-covariance matrix. Each asset's annual log-return mean A and variance B are solved so its annual simple return matches the stated arithmetic assumptions exactly: `B = ln(1 + sigma^2 / (1 + mu)^2)` and `A = ln(1 + mu) - B/2`, giving `E[R] = mu` and `Var(R) = sigma^2` for `R = exp(X) - 1`. The monthly simple return is `exp(x) - 1` with monthly log mean `A/12` and covariance `SigmaLog/12`. Months are independent, so expected terminal wealth before fees is exactly `(1 + sum_i w_i ((1 + mu_i)^(1/12) - 1))^(12T)`, and the tests verify the simulated mean matches the stated weighted annual assumption within Monte Carlo sampling error. Results are reported in today's dollars: nominal wealth is deflated by the inflation assumption, and default monthly contributions are inflation-indexed so they represent constant real contributions.

The fee card replays the same random shocks at 0.03% and 1.20% fees and reports both medians in today's dollars. When the chart uses the 0.03% fee, its median and the card's low-fee value are the same number.

## AI disclosure

AI coding tools wrote most of the code and tests. They also helped write the text. The app itself calls no AI service. Its only learned model is the ridge regression described above.

## License

[MIT](LICENSE)
