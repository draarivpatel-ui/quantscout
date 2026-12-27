# QuantScout: Devpost Submission Pack

AI in Finance Hackathon 2026-2027

## Project Name

QuantScout

## Tagline

Offline Portfolio Risk, Efficient Frontier, and Monte Carlo Decision Studio

## Live URL

https://aariv.xyz/quantscout/

## Repository URL

https://github.com/draarivpatel-ui/quantscout

## Short Description (280 characters)

QuantScout is an offline-first educational studio for portfolio construction and risk. Exact Markowitz frontier, seeded Monte Carlo, VaR and CVaR (Expected Shortfall), fee drag, and a walk-forward backtest. Zero backend, zero tracking, zero dependencies.

## Long Description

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

9. Shareable Portfolio Link: One-click copy encodes current weights into a validated URL hash with strict key whitelisting, sum-to-100% normalization, and graceful malformed-hash dismissal. Zero backend required.

10. Explainable Decision Assistant: Transparent concentration, risk-capacity, recurring-fee, short-horizon, and emergency-fund rules with evidence and plain-English explanations.

11. Interactive Dashboard: Auto-normalizing allocation sliders, four student/starter presets, SVG efficient-frontier and Monte Carlo fan charts, fee comparison, keyboard-accessible controls, and JSON/Markdown/CSV report export with OWASP formula-injection safety.

### Technical Highlights

- Zero external runtime dependencies. No CDNs, no frameworks, no network requests.
- Fully deterministic engine using seeded pseudo-random number generation (mulberry32, Box-Muller, Cholesky correlation).
- Hand-built interactive SVG charts (efficient frontier, Monte Carlo fan, backtest growth).
- Light and dark theme with responsive layout at 390px and 1280px, WCAG AA text contrast and 1.4.11 border contrast verified.
- Service worker enables full offline functionality after first visit (quantscout-offline-v8 cache, scoped cache reads via caches.open, ignoreSearch query-string handling, waitUntil-guarded cache writes and skipWaiting/clients.claim lifecycle calls, navigation-only offline fallback).
- 190 unit tests, all passing.
- Automated check script validates syntax, zero em/en dashes, zero absolute home paths, zero external URLs, and DOM ID parity.

### Verification

- Test count: 190 tests, 190 passed, 0 failed.
- Check count: 4 checks passed, 0 errors, 0 warnings.
- All JavaScript files pass syntax validation.
- Zero external runtime URLs confirmed by automated scan.
- Zero em dashes, zero en dashes, zero absolute home paths in tracked files.
- 0-byte .nojekyll file present for GitHub Pages compatibility.
- Headless Chromium verified across 4 configurations (1280x800 and 390x844, light and dark): 0 console errors, 0 page errors, 0 failed requests, 0 horizontal overflow, zero n/a on first paint, 0 sub-44px mobile touch targets.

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

### AI-Assisted Development Disclosure

This project was developed by a solo developer with AI assistance. An AI coding agent contributed to code generation, test authoring, and documentation drafting under the developer's direction and review. All code was validated by an automated test suite run locally before submission. We disclose this in accordance with the hackathon rules allowing AI tools.

### Educational Disclaimer

QuantScout is an educational tool. Forward return, risk, and correlation assumptions are illustrative. Historical returns are cited from Aswath Damodaran's public table except for two series labeled illustrative. This is not financial advice, a recommendation, or a prediction of future results.

### What Makes QuantScout Different

- Privacy first: no accounts, no servers, no tracking. Everything runs in the browser.
- Deterministic: seeded algorithms mean every user and every judge sees identical results for the same inputs.
- Transparent: every formula is disclosed in the methodology section. The frontier solver enumerates active sets exactly rather than relying on a black-box optimizer.
- Honest: the README states plainly which data is cited and which is illustrative, discloses a source data inconsistency, and explains why a cautious 7.2% US stock assumption is used instead of the historical 11.9%.
- Rigorous: zero lookahead in the backtest is mutation-tested. The Monte Carlo moment-matching convention is verified to machine precision. CVaR tail-mean arithmetic is unit-tested exactly.
- Accessible: WCAG AA text contrast, 1.4.11 border contrast, 44px minimum touch targets, skip-link, focus-visible outlines, aria-live status region, reduced-motion support, and print styles.
