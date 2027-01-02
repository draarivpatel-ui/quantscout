# QuantScout: Devpost Submission Pack

AI in Finance Hackathon 2026-2027

## Project Name

QuantScout

## Tagline

Save $250 a month for 20 years. How much could it become, and how much would a higher fund fee take away?

## Live URL

https://aariv.xyz/quantscout/

## Repository URL

https://github.com/draarivpatel-ui/quantscout

## Demo Video URL

https://youtu.be/rglDf7RyLx8

## Short Description (280 characters)

QuantScout is an offline-first educational studio for portfolio construction and risk. Exact Markowitz frontier, seeded Monte Carlo, VaR and CVaR (Expected Shortfall), fee drag, a walk-forward backtest, and a rebalancing policy comparator. Zero backend, zero tracking, zero dependencies.

## Long Description

If you save $250 a month for 20 years, how much could you have?

Try it. Open https://aariv.xyz/quantscout/. It starts with $10,000 and adds $250 every month. The middle result out of 1,000 simulated futures is $93,295 in today's money. Now change Fund fee assumption from 0.03% to 1.20%. The middle result falls to $80,940.

Some futures end far lower and some far higher, and the page shows those too. The yearly growth numbers are teaching assumptions picked by hand. Nobody can promise them, and this is not financial advice.

### The Problem

Most retail investors cannot visualize the tradeoffs between risk, return, fees, and inflation. Existing tools either require account connections, send data to remote servers, or hide their models behind black-box optimizers. Students and self-directed investors need a transparent, offline tool that shows exactly how each number is computed.

### The Solution

QuantScout is a fully offline static web app that runs every calculation locally in the browser. No data ever leaves the device. Every formula is disclosed, every assumption is labeled as cited or illustrative, and every result is deterministic.

### Key Features

1. Live Portfolio Verdict Strip: Sharpe ratio, expected nominal and real return, annualized volatility, Sortino ratio, and Monte Carlo median and 5th-percentile outcomes, computed and painted above the fold on first paint with no placeholder values.

2. Six-Asset Educational Universe: US Equities, International Equities, Treasury Bonds, T-Bills, Gold, and Real Estate REITs with illustrative forward assumptions and cited historical returns.

3. Exact Long-Only Efficient Frontier: Target-return portfolios solved by enumerating active zero-weight sets and checking KKT multipliers for the six-asset problem. No black-box optimizer.

4. Value-at-Risk and Expected Shortfall: 95% and 99% parametric VaR, 95% and 99% historical VaR, 95% parametric CVaR (normal-model Expected Shortfall), 95% historical CVaR (mean of the worst 5% tail), and 95% Monte Carlo CVaR (mean terminal loss across the worst 5% of seeded paths). CVaR is always at least as severe as the matching VaR.

5. Deterministic Monte Carlo: 1,000 seeded correlated monthly paths over a 5-30 year horizon using a moment-matched log-normal convention, with monthly contribution compounding, recurring fees, inflation-adjusted wealth, P10/P50/P90 percentiles, and goal-achievement probability.

6. Fee Comparison in Real Dollars: Low-fee and high-fee medians come from the same simulated paths as the wealth chart, in today's dollars.

7. Held-Out History Test: Your allocation against a 60/40 portfolio and a small ridge regression model on 1992 to 2025 returns, reported gross and net of a proportional transaction cost of 10 bps per one-way rebalance turnover. Zero lookahead is mutation-tested.

8. Historical Regime Stress Test: Six crisis windows (1973-1974 oil crisis, 1987 Black Monday, 2000-2002 dot-com crash, 2008 GFC, 2020 COVID shock, 2022 rate-hike drawdown) replayed from the cited 1928-2025 return series. Shows cumulative return, peak-to-trough max drawdown, and worst single year for your portfolio against an equal-weight benchmark. Updates live as weights change. Zero fabricated numbers.

9. Shareable Portfolio Link: One-click copy encodes full-precision weights and nine scenario inputs into a validated URL hash with strict key whitelisting, sum-to-100% normalization, and graceful malformed-hash dismissal. Zero backend required.

10. Explainable Decision Assistant: Transparent concentration, risk-capacity, recurring-fee, short-horizon, and emergency-fund rules with evidence and plain-English explanations.

11. Interactive Dashboard: Auto-normalizing allocation sliders, four student/starter presets, SVG efficient-frontier and Monte Carlo fan charts, fee comparison, keyboard-accessible controls, and JSON/Markdown/CSV report export with OWASP formula-injection safety.

12. Rebalancing and Fee-Drag Comparator: Annual rebalancing versus buy-and-hold drift on the user's live weights over the cited 1992-2025 held-out window, showing exact terminal wealth, CAGR, max drawdown, and final equity weight drift, plus compounded expense-ratio fee drag (0.05% index ETF, 0.75% active fund, and the user-configured fee) in dollars and share of ending wealth over the chosen horizon. Rendered exclusively through safe DOM and SVG APIs with zero raw HTML parsing sinks, surfaced in the print risk memo and all exports. Zero fabricated numbers.

13. Sequence-of-Returns Withdrawal Stress Simulator (v10): All 79 rolling 20-year historical cohorts with start years 1928 to 2006 replayed from the cited 1928-2025 return series at 3%, 4%, 5%, and 6% withdrawal rates, reporting cohort survival counts, median, 10th-percentile, and worst balance paths, best and worst cohort identification, an SVG fan chart, OWASP-safe CSV export, and native print support through a beforeprint listener. At the default Balanced Builder allocation every cohort survives at 3%, 4%, and 5%; at 6% the 1929 and 1930 start cohorts deplete (in 1945 and 1948). Updates live as weights change. Zero fabricated numbers.

14. Regime-Conditional Correlation and Diversification Breakdown Matrix (v11): Full-sample (98 years), calm-regime (N=72, S&P 500 >= 0%), and stress-regime (N=12, S&P 500 < -10%) pairwise Pearson correlation matrices computed directly from the cited 1928-2025 CITED_RETURNS table across the four cited series, plus a correlation shift matrix (stress minus calm). Reports the effective number of independent bets (N_eff = 1/(w^T R w)) and the diversification ratio for the live portfolio in each regime along with the calm-to-stress shift. Three view buttons (each at least 44x44 pixels) switch the heatmap between calm, stress, and shift views, every cell displays its numeric rho with WCAG AA contrast in both themes, an OWASP-safe CSV export covers all three matrices plus the shift matrix and diversification metrics, and everything updates live as weights change. Rendered exclusively through safe DOM APIs with zero raw HTML parsing sinks.

15. Historical Crisis Drawdown and Recovery-Time Underwater Analyzer (v12): Peak-to-trough maximum drawdown, underwater duration (years to regain the prior high-water mark), and the top 4 worst historical crisis episodes computed directly from the cited 1928-2025 CITED_RETURNS table for both annual-rebalanced and buy-and-hold-drift policies side by side. Three view buttons (Underwater Curve, Top Episodes, Policy Compare, each at least 44x44 pixels) switch between an SVG underwater equity curve, episode tables, and a combined view. Every episode is derived from the data, never hardcoded. OWASP-safe CSV export, WCAG AA contrast in both themes, print support through the beforeprint listener, zero innerHTML, zero Math.random(), and zero external runtime URLs. Updates live as weights change.

16. Rolling Multi-Horizon Return and Sequence-of-Returns Risk Distribution Explorer (v13): Every rolling 5/10/20/30-year window slid one year at a time across the full cited 1928-2025 CITED_RETURNS table, computing the annual-rebalanced portfolio CAGR for each window. Reports best, median, 10th-percentile, and worst window CAGR with exact start-year attribution, probability of loss, and the best-to-worst spread that isolates sequence-of-returns risk. Four horizon buttons (5Y, 10Y, 20Y, 30Y, each at least 44x44 pixels) switch between SVG strip plots of every window CAGR with best and worst windows highlighted. Every window is derived from the data, never hardcoded. OWASP-safe CSV export covers distribution statistics and every individual window for all four horizons. WCAG AA contrast in both themes, print support through the beforeprint listener, zero innerHTML, zero Math.random(), and zero external runtime URLs. Updates live as weights change.

17. Sequence-of-Returns Retirement Stress Comparator (v16): Replays retirees starting in 1929, 1966, 2000 and 2008 on the cited 1928-2025 returns and compares a fixed withdrawal (3.0% to 6.0%, default 4.0%) with a guardrail plan that trims spending 10% in negative-return years, plus an optional 2-year cash buffer. Shows years funded, terminal balance, worst drawdown, lowest annual income, total income, and the highest rate each plan could fund. From 1929 on the default mix, that rate is 4.6% fixed and 4.8% with the guardrail. All figures are nominal because the cited table has no inflation series, and the panel says plainly that this flatters 1966. Includes an interactive SVG chart with a year inspector and an OWASP-safe CSV export. Updates live as weights change.

18. One-Page Print Stylesheet (v18): A dedicated `@media print` block with `@page` margins produces a strict one-page US Letter and A4 printout in both light and dark themes. The printout keeps a compact executive risk summary (six verdict cards in three columns), twelve key risk metrics in a six-column grid with descriptions hidden, the sequence-of-returns withdrawal stress summary cards, and the educational non-advice disclaimer. Every interactive panel, chart, drawer, button, and control is hidden. Dark theme is overridden to forced white background with high-contrast black ink via `!important` rules.

### Technical Highlights

- Zero external runtime dependencies. No CDNs, no frameworks, no network requests.
- Fully deterministic engine using seeded pseudo-random number generation (mulberry32, Box-Muller, Cholesky correlation).
- Hand-built interactive SVG charts (efficient frontier, Monte Carlo fan, backtest growth, withdrawal cohort fan, regime correlation heatmaps, underwater drawdown curve, rolling window CAGR strip plot, retirement cohort balance paths).
- Light and dark theme with responsive layout at 390px and 1280px, WCAG AA text contrast and 1.4.11 border contrast verified.
- Service worker enables full offline functionality after first visit (quantscout-offline-v23 cache, strictly prefix-scoped cache reads and deletes via caches.open, ignoreSearch query-string handling, waitUntil-guarded cache writes and skipWaiting/clients.claim lifecycle calls, navigation-only offline fallback).
- 364 unit tests, all passing.
- Automated check script validates syntax, zero em/en dashes, zero absolute home paths, zero external URLs, and DOM ID parity.

### Verification

- Test count: 364 tests, 364 passed, 0 failed.
- Check count: 4 checks passed, 0 errors, 0 warnings.
- All JavaScript files pass syntax validation.
- Zero external runtime URLs confirmed by automated scan.
- Zero em dashes, zero en dashes, zero absolute home paths in tracked files.
- 0-byte .nojekyll file present for GitHub Pages compatibility.
- The app was tested at 390x844, 1280x800 and 320x700 in light and dark modes with the retirement comparator open. No horizontal overflow or console errors appeared. The browser upgraded to quantscout-offline-v23 and reloaded a shared scenario offline.
- Contrast: an automated in-browser WCAG AA scan found 0 color-contrast violations in every configuration, and unit tests pin control border contrast at 3.0:1 or higher in both themes.

### Verified Default-Portfolio Risk Numbers

For the default Balanced Builder allocation (32% US Eq, 16% Intl Eq, 24% Bonds, 10% T-Bills, 8% Gold, 10% REITs):

- Expected return: 5.43%
- Volatility: 9.95%
- Sharpe ratio: 0.30
- Sortino ratio: 0.42
- 95% parametric VaR: 10.9%
- 95% parametric CVaR (Expected Shortfall): 15.1%
- 95% historical VaR: 15.0%
- 95% historical CVaR (Expected Shortfall): 17.0%
- 95% Monte Carlo CVaR (Expected Shortfall): 21.5%

CVaR exceeds VaR at every confidence level and across every method, as required by the mathematics of expected shortfall.

### Verified Historical Regime Stress-Test Numbers

For the default Balanced Builder allocation across six historical crisis windows (cited 1928-2025 series, international equities and REITs mapped to S&P 500):

| Regime | Your return | Your max DD | Equal-wt return | Equal-wt max DD | vs Equal-wt |
|---|---:|---:|---:|---:|---:|
| 1973-1974 Oil Crisis | -9.3% | 9.3% | 6.5% | 0.3% | -15.8% |
| 1987 Black Monday | 4.7% | 0.0% | 7.2% | 0.0% | -2.4% |
| 2000-2002 Dot-Com Crash | -12.6% | 12.6% | -9.6% | 9.6% | -3.1% |
| 2008 Global Financial Crisis | -15.9% | 15.9% | -14.0% | 14.0% | -1.9% |
| 2020 COVID-19 Shock | 15.1% | 0.0% | 15.0% | 0.0% | +0.2% |
| 2022 Rate-Hike Drawdown | -14.5% | 14.5% | -11.6% | 11.6% | -2.9% |

### Verified Rebalancing and Fee-Drag Comparator Numbers

For the default Balanced Builder allocation (mapped to 58% S&P 500, 24% 10-year Treasury, 10% T-bills, 8% gold) over the cited 1992-2025 held-out window, with $10,000 starting wealth:

| Policy | Terminal wealth | CAGR | Max drawdown |
|---|---:|---:|---:|
| Annual rebalancing | $168,352 | 8.66% | 15.9% |
| Buy-and-hold drift | $201,188 | 9.23% | 23.4% |

Buy-and-hold drift moved the equity weight from 58.0% to 88.7% (+30.7 percentage points). Fee drag projected at the 8.66% rebalanced CAGR over a 20-year horizon from $10,000 (zero-fee baseline $52,639):

| Fee | Terminal wealth | Drag in dollars | Share of ending wealth |
|---|---:|---:|---:|
| 0.05% index ETF | $52,156 | $482 | 0.9% |
| 0.75% active fund | $45,829 | $6,809 | 12.9% |
| 0.03% user-selected | $52,349 | $290 | 0.6% |

Every figure is computed from the bundled cited return table or exact closed-form compounding. The unit tests pin the rebalanced terminal wealth to manual year-by-year compounding of the cited series, the buy-and-hold terminal to the sum of per-asset growth, drift bounds, strict fee monotonicity, and the single-asset and zero-fee edge cases.

### Verified Withdrawal Simulator Numbers (v10)

For the default Balanced Builder allocation (mapped to 58% S&P 500, 24% 10-year Treasury, 10% T-bills, 8% gold) across all 79 rolling 20-year cohorts (start years 1928 to 2006) replayed from the cited 1928-2025 series, with $1.00 starting wealth, annual rebalancing, and year-end withdrawals:

| Withdrawal rate | Cohorts surviving | Median terminal wealth | Worst cohort (start year) | Best cohort (start year) |
|---|---:|---:|---:|---:|
| 3% | 79 of 79 | $3.70 | $0.83 (1929) | $10.84 (1979) |
| 4% | 79 of 79 | $3.21 | $0.48 (1929) | $9.96 (1979) |
| 5% | 79 of 79 | $2.79 | $0.13 (1929) | $9.08 (1979) |
| 6% | 77 of 79 | $2.31 | $0.00 (1929) | $8.20 (1979) |

At a 6% withdrawal rate the 1929 start cohort depletes in 1945 and the 1930 start cohort depletes in 1948; every other cohort survives all 20 years. The unit tests pin the cohort count and rolling window bounds, survival-rate monotonicity across rates, worst-cohort identification against a brute-force scan, and the pointwise median path.

### Verified Regime Correlation Numbers (v11)

Computed from the cited 1928-2025 annual return table (98 years) across the four cited series. The calm regime (S&P 500 >= 0%) contains N=72 years; the stress regime (S&P 500 < -10%) contains N=12 years: 1930, 1931, 1937, 1940, 1941, 1957, 1973, 1974, 2001, 2002, 2008, and 2022. Portfolio metrics are for the default Balanced Builder allocation (mapped to 58% S&P 500, 24% 10-year Treasury, 10% T-bills, 8% gold).

| Metric | Calm (N=72) | Stress (N=12) | Shift (stress - calm) |
|---|---:|---:|---:|
| Stocks vs T-bills correlation | -0.08 | +0.08 | +0.16 |
| Stocks vs gold correlation | -0.11 | +0.18 | +0.29 |
| T-bills vs gold correlation | +0.18 | +0.77 | +0.60 |
| Effective independent bets (N_eff) | 2.50 | 2.37 | -0.12 |
| Diversification ratio | 1.51 | 1.49 | -0.02 |

The shift matrix shows pairwise correlations moving toward 1 in stress years, so diversification weakens exactly when it is needed most. The unit tests verify the calm and stress partition counts directly against the cited table, exact Pearson symmetry and unit diagonals, shift math, N_eff and diversification-ratio bounds, and OWASP-safe CSV export with negative correlations preserved as plain numbers.

### Verified Retirement Stress Comparator Numbers (v16)

Default Balanced Builder allocation, $1,000,000 illustrative starting balance, 10% trim on, cash buffer off, nominal dollars. The cited table ends in 2025, so the 2000 cohort has 26 years of data and the 2008 cohort has 18.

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

At 5.0% the 1929 fixed plan runs short in 1952 and the guardrail plan in 1955. The guardrail adds three funded years but does not reach 30. The 1966, 2000 and 2008 cohorts fund every available year on both plans at every slider rate, so the guardrail changes their ending balance and income, not their survival. The unit tests replay every cohort at every slider rate with independent arithmetic.

### AI-Assisted Development Disclosure

This project was developed by a solo developer with AI assistance. AI coding tools wrote most of the code and tests. They also helped write the text. The app itself calls no AI service. Its only learned model is the ridge regression described in the README. All code was validated by an automated test suite run locally before submission. We disclose this in accordance with the hackathon rules allowing AI tools.

### Educational Disclaimer

QuantScout is an educational tool. Forward return, risk, and correlation assumptions are illustrative. Historical returns are cited from Aswath Damodaran's public table except for two series labeled illustrative. This is not financial advice, a recommendation, or a prediction of future results.

### What Makes QuantScout Different

- Privacy first: no accounts, no servers, no tracking. Everything runs in the browser.
- Deterministic: seeded algorithms mean every user and every judge sees identical results for the same inputs.
- Transparent: every formula is disclosed in the methodology section. The frontier solver enumerates active sets exactly rather than relying on a black-box optimizer.
- Honest: the README states plainly which data is cited and which is illustrative, discloses a source data inconsistency, and explains why a cautious 7.2% US stock assumption is used instead of the historical 11.9%.
- Rigorous: zero lookahead in the backtest is mutation-tested. The Monte Carlo moment-matching convention is verified to machine precision. CVaR tail-mean arithmetic is unit-tested exactly.
- Accessible: WCAG AA text contrast, 1.4.11 border contrast, 44px minimum touch targets, skip-link, focus-visible outlines, aria-live status region, reduced-motion support, and print styles.
