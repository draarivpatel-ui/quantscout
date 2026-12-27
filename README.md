# QuantScout

**QuantScout** is a complete, zero-dependency, offline-first educational web app for exploring portfolio construction, risk, fees, and inflation-adjusted investment outcomes. It combines exact Modern Portfolio Theory calculations, a long-only efficient-frontier solver, deterministic Monte Carlo simulation, and an explainable rule-based decision assistant in a responsive dark/light dashboard.

**Live demo:** https://aariv.xyz/quantscout/
**Demo video:** https://youtu.be/cFCviyy3NPk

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
- **Explainable decision assistant:** transparent concentration, risk-capacity, recurring-fee, short-horizon, and emergency-fund rules with evidence and plain-English explanations.
- **Interactive dashboard:** auto-normalizing allocation sliders, four student/starter presets, SVG efficient-frontier and Monte Carlo fan charts, fee comparison, keyboard-accessible controls, and JSON/Markdown/CSV report export.
- **Offline-first:** no external scripts, fonts, images, CDNs, APIs, or package dependencies; includes a service worker (cache `quantscout-offline-v7`, scoped cache reads, `waitUntil`-guarded cache writes and lifecycle calls) and web app manifest when served over HTTP(S).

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

`npm test` runs the suite, which contains 165 tests covering covariance and variance math, portfolio ratios, normal-distribution utilities, parametric and historical VaR, parametric historical and Monte Carlo CVaR (Expected Shortfall) with exact tail-mean arithmetic and CVaR-versus-VaR ordering, maximum drawdown, exact frontier feasibility, seeded Monte Carlo reproducibility, the log-normal moment convention and its sampling-error verification, inflation adjustment, contribution compounding, fee drag in real dollars, cited data, the no-lookahead backtest with proportional transaction costs, first-paint pre-population, decision-assistant rules, WCAG border and brand-mark contrast, mobile touch-target sizes, service-worker cache behavior, and CSV formula-injection safety. `npm run check` verifies JavaScript syntax, zero em or en dashes, zero absolute home paths, zero external runtime URL loads, and DOM ID parity between the scripts and the markup.

## Project structure

```text
.
├── index.html              # Dashboard markup
├── styles.css              # Responsive dark/light WCAG-conscious design system
├── src/
│   ├── app.js              # UI state, SVG rendering, exports, service-worker registration
│   ├── monte-carlo-async.js # Time-sliced cancellable Monte Carlo scheduler
│   └── quant.js            # Dependency-free quantitative finance engine
├── tests/
│   └── quant.test.mjs      # 165 node:test validation tests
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

## Methodology notes

Portfolio expected return is `w′μ`; portfolio variance is `w′Σw`. Parametric VaR is `z_cσ − μ`. Parametric CVaR (Expected Shortfall) is `σ · φ(z_c) / (1 − c) − μ`, the mean loss beyond the VaR threshold under the normal model. Historical VaR is the interpolated lower-tail quantile of the 2005 to 2024 annual observations; historical CVaR averages the worst `ceil(0.05 × N)` of those returns. Monte Carlo CVaR averages the worst 5% of simulated terminal returns relative to total contributed capital. In every case CVaR is at least as severe as the matching VaR in loss magnitude. The frontier is the efficient segment above the long-only global minimum-variance portfolio.

Monte Carlo monthly log returns are jointly normal, correlated through a Cholesky factorization of the monthly-scaled log-covariance matrix. Each asset's annual log-return mean A and variance B are solved so its annual simple return matches the stated arithmetic assumptions exactly: `B = ln(1 + sigma^2 / (1 + mu)^2)` and `A = ln(1 + mu) - B/2`, giving `E[R] = mu` and `Var(R) = sigma^2` for `R = exp(X) - 1`. The monthly simple return is `exp(x) - 1` with monthly log mean `A/12` and covariance `SigmaLog/12`. Months are independent, so expected terminal wealth before fees is exactly `(1 + sum_i w_i ((1 + mu_i)^(1/12) - 1))^(12T)`, and the tests verify the simulated mean matches the stated weighted annual assumption within Monte Carlo sampling error. Results are reported in today's dollars: nominal wealth is deflated by the inflation assumption, and default monthly contributions are inflation-indexed so they represent constant real contributions.

The fee card replays the same random shocks at 0.03% and 1.20% fees and reports both medians in today's dollars. When the chart uses the 0.03% fee, its median and the card's low-fee value are the same number.

## AI disclosure

AI coding tools helped write this project's code, tests and text. The app itself calls no AI service. Its only learned model is the ridge regression described above.

## License

[MIT](LICENSE)
