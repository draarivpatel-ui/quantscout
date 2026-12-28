/**
 * QuantScout rolling multi-horizon return and sequence-of-returns risk
 * distribution explorer (v13).
 *
 * Every number in this module is computed deterministically from the bundled
 * CITED_RETURNS table (1928-2025). Nothing is simulated, sampled, or
 * fabricated. The six-asset portfolio is mapped onto the four cited series
 * exactly like the regime stress test, withdrawal simulator, rebalancing
 * comparator, regime correlation matrix, and drawdown analyzer, so
 * international equities and REITs use the S&P 500 column.
 *
 * The explorer slides a window of H years (H in 5, 10, 20, 30) across the
 * full 1928-2025 cited history one year at a time. For each window it
 * compounds the annual-rebalanced portfolio return and records the start
 * year, end year, cumulative return, and annualized return (CAGR). It then
 * summarizes the distribution of every window: best, worst, median, 10th
 * and 90th percentile CAGR, the probability of a negative cumulative return,
 * and the exact start year of the best and worst windows.
 *
 * The central lesson: sequence-of-returns risk means the starting year
 * matters enormously. Two investors with identical portfolios and identical
 * horizons can experience wildly different outcomes purely because they
 * started in different years.
 *
 * This is a historical analysis for education only. It is not financial
 * advice, a recommendation, or a prediction of future results.
 */

import {
  CITED_RETURNS,
  CITED_YEARS,
  quantile,
  stressTestWeights,
} from './quant.js';

// The four asset series present in the cited table, in display order.
export const ROLLING_ASSET_IDS = Object.freeze([
  'usEquities',
  'treasuryBonds',
  'treasuryBills',
  'gold',
]);

export const ROLLING_ASSET_LABELS = Object.freeze({
  usEquities: 'US Eq',
  treasuryBonds: 'Bonds',
  treasuryBills: 'T-Bills',
  gold: 'Gold',
});

// The rolling window horizons explored, in years.
export const ROLLING_HORIZONS = Object.freeze([5, 10, 20, 30]);

// Percentile levels reported for each horizon distribution.
export const ROLLING_PERCENTILES = Object.freeze([0.1, 0.5, 0.9]);

/**
 * Compute the annual-rebalanced portfolio return for a single cited year
 * index. Each year the portfolio return is the weighted sum of the four
 * cited series at the fixed target weights.
 */
export function portfolioAnnualReturn(mappedWeights, yearIndex) {
  let annualReturn = 0;
  for (const id of ROLLING_ASSET_IDS) {
    annualReturn += mappedWeights[id] * CITED_RETURNS[id][yearIndex];
  }
  return annualReturn;
}

/**
 * Slide a window of `horizon` years across the full cited history one year
 * at a time. For each start index from 0 to CITED_YEARS.length - horizon,
 * compound the annual-rebalanced portfolio returns across the window and
 * record the start year, end year, cumulative return, and CAGR.
 *
 * Returns an array of {
 *   startIndex, startYear, endIndex, endYear,
 *   cumulativeReturn, cagr,
 * } sorted by startIndex ascending.
 */
export function rollingWindowReturns(mappedWeights, horizon) {
  if (!Number.isInteger(horizon) || horizon < 1) {
    throw new RangeError('horizon must be a positive integer');
  }
  const totalYears = CITED_YEARS.length;
  if (horizon > totalYears) {
    throw new RangeError('horizon exceeds the cited history length');
  }
  const windows = [];
  const lastStartIndex = totalYears - horizon;
  for (let startIndex = 0; startIndex <= lastStartIndex; startIndex += 1) {
    let growth = 1;
    for (let offset = 0; offset < horizon; offset += 1) {
      growth *= 1 + portfolioAnnualReturn(mappedWeights, startIndex + offset);
    }
    const cumulativeReturn = growth - 1;
    const cagr = growth ** (1 / horizon) - 1;
    windows.push({
      startIndex,
      startYear: CITED_YEARS[startIndex],
      endIndex: startIndex + horizon - 1,
      endYear: CITED_YEARS[startIndex + horizon - 1],
      cumulativeReturn,
      cagr,
    });
  }
  return windows;
}

/**
 * Summarize the distribution of rolling-window CAGRs. Returns the window
 * count, the best and worst windows (with exact start-year attribution),
 * the mean, median, 10th and 90th percentile CAGR, and the probability of
 * a negative cumulative return across all windows.
 *
 * Ties for best or worst break toward the earlier start year for
 * determinism.
 */
export function windowDistributionStats(windows) {
  if (!Array.isArray(windows) || windows.length === 0) {
    throw new RangeError('windowDistributionStats requires a non-empty array');
  }
  const count = windows.length;
  const cagrs = windows.map((window) => window.cagr);

  let best = windows[0];
  let worst = windows[0];
  let lossCount = 0;
  let sumCagr = 0;
  for (const window of windows) {
    if (window.cagr > best.cagr) best = window;
    if (window.cagr < worst.cagr) worst = window;
    if (window.cumulativeReturn < 0) lossCount += 1;
    sumCagr += window.cagr;
  }

  return {
    count,
    best,
    worst,
    meanCagr: sumCagr / count,
    medianCagr: quantile(cagrs, 0.5),
    p10Cagr: quantile(cagrs, 0.1),
    p90Cagr: quantile(cagrs, 0.9),
    probLoss: lossCount / count,
    lossCount,
  };
}

/**
 * Full rolling multi-horizon analysis for the user's active portfolio.
 * Computes every rolling window for each horizon in ROLLING_HORIZONS and
 * summarizes the distribution of outcomes for each.
 */
export function rollingWindowAnalysis(weights) {
  const mapped = stressTestWeights(weights);
  const horizons = {};
  for (const horizon of ROLLING_HORIZONS) {
    const windows = rollingWindowReturns(mapped, horizon);
    const stats = windowDistributionStats(windows);
    horizons[horizon] = { horizon, windows, stats };
  }
  return {
    mappedAllocation: mapped,
    firstYear: CITED_YEARS[0],
    lastYear: CITED_YEARS[CITED_YEARS.length - 1],
    yearCount: CITED_YEARS.length,
    horizons,
    basis: 'annual cited returns 1928-2025; international equities and REITs mapped to the S&P 500 series; annual rebalancing resets weights each year; every rolling window slides one year at a time across the full cited history',
  };
}

/**
 * Build OWASP-safe CSV rows for the rolling window analysis. All numeric
 * cells pass through csvCell unchanged; any text cell beginning with a
 * formula-trigger character is neutralized by csvCell.
 */
export function buildRollingWindowsCsvRows(analysis, csvCellFn) {
  const rows = [
    ['QuantScout rolling multi-horizon return and sequence-of-returns risk distribution explorer'],
    ['Basis', analysis.basis],
    ['Window', `${analysis.firstYear} to ${analysis.lastYear}`, `${analysis.yearCount} cited years`],
    [],
  ];

  for (const horizon of ROLLING_HORIZONS) {
    const { windows, stats } = analysis.horizons[horizon];
    rows.push(
      [`${horizon}-year rolling windows`, `${stats.count} windows`],
      ['Statistic', 'Value', 'Start year', 'End year'],
      ['Best CAGR', Number(stats.best.cagr.toFixed(6)), stats.best.startYear, stats.best.endYear],
      ['Median CAGR', Number(stats.medianCagr.toFixed(6)), '', ''],
      ['10th percentile CAGR', Number(stats.p10Cagr.toFixed(6)), '', ''],
      ['90th percentile CAGR', Number(stats.p90Cagr.toFixed(6)), '', ''],
      ['Worst CAGR', Number(stats.worst.cagr.toFixed(6)), stats.worst.startYear, stats.worst.endYear],
      ['Mean CAGR', Number(stats.meanCagr.toFixed(6)), '', ''],
      ['Probability of loss', Number(stats.probLoss.toFixed(6)), `${stats.lossCount} of ${stats.count} windows`, ''],
      [],
      ['Start year', 'End year', 'Cumulative return', 'CAGR'],
    );
    for (const window of windows) {
      rows.push([
        window.startYear,
        window.endYear,
        Number(window.cumulativeReturn.toFixed(6)),
        Number(window.cagr.toFixed(6)),
      ]);
    }
    rows.push([]);
  }

  return rows;
}
