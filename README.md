# QuantScout

**QuantScout** is a complete, zero-dependency, offline-first educational web app for exploring portfolio construction, risk, fees, and inflation-adjusted investment outcomes. It combines exact Modern Portfolio Theory calculations, a long-only efficient-frontier solver, deterministic Monte Carlo simulation, and an explainable rule-based decision assistant in a responsive dark/light dashboard.

> **Educational use only.** QuantScout uses illustrative historical-parameter assumptions and an embedded illustrative annual-return series. It is not live market data, a prediction, a recommendation, or financial advice.

## Feature overview

- **Six-asset educational universe:** US Equities, International Equities, Treasury Bonds, T-Bills, Gold, and Real Estate REITs.
- **Modern Portfolio Theory:** expected return, covariance-matrix volatility, Sharpe ratio, parametric Sortino ratio, and maximum drawdown utilities.
- **Value-at-Risk:** 95% and 99% parametric VaR plus 95% and 99% historical VaR from the embedded illustrative annual series.
- **Exact long-only frontier sweep:** target-return portfolios are solved by enumerating active zero-weight sets and checking KKT multipliers for the six-asset problem.
- **Deterministic Monte Carlo:** 1,000 seeded correlated monthly paths over a 5-30 year horizon, with monthly contribution compounding, recurring fees, inflation-adjusted wealth, P10/P50/P90 percentiles, and goal-achievement probability.
- **Explainable decision assistant:** transparent concentration, risk-capacity, recurring-fee, short-horizon, and emergency-fund rules with evidence and plain-English explanations.
- **Interactive dashboard:** auto-normalizing allocation sliders, four student/starter presets, SVG efficient-frontier and Monte Carlo fan charts, fee-drag comparison, keyboard-accessible controls, and JSON/Markdown report export.
- **Offline-first:** no external scripts, fonts, images, CDNs, APIs, or package dependencies; includes a service worker and web app manifest when served over HTTP(S).

## Run locally

No install or build step is required. Because the app uses browser ES modules, serve the directory with any static file server:

```bash
cd devpost-ai-in-finance-quantscout
python3 -m http.server 8000
```

Then open `http://localhost:8000` in a browser. After the first successful load over HTTP(S), the service worker caches the core files for offline use.

## Test

Requires a Node.js runtime with `node:test` support:

```bash
node --test
```

The suite contains 103 tests covering covariance and variance math, portfolio ratios, normal-distribution utilities, parametric and historical VaR, maximum drawdown, exact frontier feasibility, seeded Monte Carlo reproducibility, inflation adjustment, contribution compounding, fee drag, and decision-assistant rules.

## Project structure

```text
.
├── index.html              # Dashboard markup
├── styles.css              # Responsive dark/light WCAG-conscious design system
├── src/
│   ├── app.js              # UI state, SVG rendering, exports, service-worker registration
│   └── quant.js            # Dependency-free quantitative finance engine
├── tests/
│   └── quant.test.mjs      # 103 node:test validation tests
├── sw.js                   # Offline cache service worker
├── manifest.webmanifest    # Installable app metadata
├── icon.svg                # Local vector icon
├── package.json            # Metadata and test script; zero dependencies
└── .nojekyll               # GitHub Pages passthrough marker
```

## Methodology notes

Portfolio expected return is `w′μ`; portfolio variance is `w′Σw`. Parametric VaR is `z_cσ − μ`. Historical VaR is the interpolated lower-tail quantile of the embedded illustrative annual observations. The frontier is the efficient segment above the long-only global minimum-variance portfolio.

Monte Carlo asset shocks are correlated through a Cholesky factorization of the monthly-scaled covariance matrix. Monthly mean returns are converted from effective annual assumptions. Results are reported in today's dollars: nominal wealth is deflated by the inflation assumption, and default monthly contributions are inflation-indexed so they represent constant real contributions.

AI coding tools assisted with development and testing.
