/**
 * QuantScout sequence-of-returns withdrawal stress simulator (v10).
 *
 * Every number in this module is computed deterministically from the bundled
 * CITED_RETURNS table (1928-2025). Nothing is simulated, sampled, or
 * fabricated. The six-asset portfolio is mapped onto the four cited series
 * exactly like the regime stress test and rebalancing comparator, so
 * international equities and REITs use the S&P 500 column.
 *
 * This is a historical simulation for education only. It is not financial
 * advice, a recommendation, or a prediction of future results.
 */

import {
  CITED_RETURNS,
  CITED_YEARS,
  quantile,
  stressTestWeights,
} from './quant.js';

export const WITHDRAWAL_WINDOW_YEARS = 20;
export const WITHDRAWAL_RATES = Object.freeze([0.03, 0.04, 0.05, 0.06]);
export const DEFAULT_WITHDRAWAL_RATE = 0.04;

const WITHDRAWAL_IDS = Object.freeze(['usEquities', 'treasuryBonds', 'treasuryBills', 'gold']);

/**
 * All rolling 20-year window start years available in the cited table.
 * The last start year is 2006 so the window ending in 2025 is complete.
 */
export function withdrawalStartYears() {
  const lastStartIndex = CITED_YEARS.length - WITHDRAWAL_WINDOW_YEARS;
  return CITED_YEARS.slice(0, lastStartIndex + 1);
}

/**
 * Simulate one 20-year retirement cohort starting at a given year with a
 * steady annual withdrawal rate. The portfolio is rebalanced to the target
 * weights each year, then the withdrawal is taken at year end. The cohort
 * survives if the portfolio balance never drops to zero or below.
 *
 * Returns the full annual balance trajectory (21 points: start plus 20
 * year-end values), whether the cohort survived, and the year the balance
 * was depleted if it was.
 */
export function simulateWithdrawalCohort(mappedWeights, startYear, withdrawalRate) {
  const startIndex = CITED_YEARS.indexOf(startYear);
  if (startIndex < 0) {
    throw new RangeError(`start year ${startYear} is outside the cited table`);
  }
  const endIndex = startIndex + WITHDRAWAL_WINDOW_YEARS - 1;
  if (endIndex >= CITED_YEARS.length) {
    throw new RangeError(`window ${startYear}-${startYear + WITHDRAWAL_WINDOW_YEARS - 1} exceeds the cited table`);
  }
  if (typeof withdrawalRate !== 'number' || !Number.isFinite(withdrawalRate)) {
    throw new TypeError('withdrawalRate must be a finite number');
  }
  if (withdrawalRate < 0 || withdrawalRate > 1) {
    throw new RangeError('withdrawalRate must be between 0 and 1');
  }

  const annualWithdrawal = withdrawalRate;
  let balance = 1;
  const balances = [1];
  let depletedYear = null;

  for (let index = startIndex; index <= endIndex; index += 1) {
    let annualReturn = 0;
    for (const id of WITHDRAWAL_IDS) {
      annualReturn += mappedWeights[id] * CITED_RETURNS[id][index];
    }
    balance *= 1 + annualReturn;
    balance -= annualWithdrawal;
    if (balance <= 0 && depletedYear === null) {
      depletedYear = CITED_YEARS[index];
      balance = 0;
    }
    balances.push(Math.max(0, balance));
  }

  return {
    startYear,
    endYear: CITED_YEARS[endIndex],
    withdrawalRate,
    balances,
    survived: depletedYear === null,
    depletedYear,
    terminalBalance: balances[balances.length - 1],
  };
}

/**
 * Run every rolling 20-year cohort from the cited table at a given withdrawal
 * rate and summarize the results: survival count, survival rate, and the
 * median, 10th-percentile, and worst trajectories across all cohorts.
 *
 * The median, p10, and worst trajectories are computed pointwise across all
 * cohort balance paths at each year index, so the chart shows what a
 * representative, a bad-luck, and the worst-luck retiree would have seen.
 */
export function simulateWithdrawalCohorts(weights, options = {}) {
  const { withdrawalRate = DEFAULT_WITHDRAWAL_RATE } = options;
  if (typeof withdrawalRate !== 'number' || !Number.isFinite(withdrawalRate)) {
    throw new TypeError('withdrawalRate must be a finite number');
  }
  if (withdrawalRate < 0 || withdrawalRate > 1) {
    throw new RangeError('withdrawalRate must be between 0 and 1');
  }

  const mapped = stressTestWeights(weights);
  const startYears = withdrawalStartYears();
  const cohorts = startYears.map((startYear) =>
    simulateWithdrawalCohort(mapped, startYear, withdrawalRate),
  );

  const survivedCount = cohorts.filter((cohort) => cohort.survived).length;
  const totalCount = cohorts.length;

  // Pointwise percentiles across all cohort balance paths at each year index.
  const yearCount = WITHDRAWAL_WINDOW_YEARS + 1;
  const medianPath = [];
  const p10Path = [];
  const worstPath = [];
  for (let yearIndex = 0; yearIndex < yearCount; yearIndex += 1) {
    const values = cohorts.map((cohort) => cohort.balances[yearIndex]);
    medianPath.push(quantile(values, 0.5));
    p10Path.push(quantile(values, 0.1));
    worstPath.push(Math.min(...values));
  }

  // Identify best, median, and worst start years by terminal balance.
  // Ties break toward the earliest start year for determinism.
  let bestCohort = cohorts[0];
  let worstCohort = cohorts[0];
  for (const cohort of cohorts) {
    if (cohort.terminalBalance > bestCohort.terminalBalance) bestCohort = cohort;
    if (cohort.terminalBalance < worstCohort.terminalBalance) worstCohort = cohort;
  }
  const sorted = [...cohorts].sort((a, b) => b.terminalBalance - a.terminalBalance);
  const medianCohort = sorted[Math.floor(sorted.length / 2)];

  // Find the worst start years for the narrative (earliest depletion).
  const depletedCohorts = cohorts
    .filter((cohort) => !cohort.survived)
    .sort((a, b) => a.depletedYear - b.depletedYear);
  const earliestDepletion = depletedCohorts.length > 0 ? depletedCohorts[0] : null;

  return {
    withdrawalRate,
    windowYears: WITHDRAWAL_WINDOW_YEARS,
    mappedAllocation: mapped,
    startYears,
    cohorts,
    survivedCount,
    totalCount,
    survivalRate: totalCount > 0 ? survivedCount / totalCount : 0,
    medianPath,
    p10Path,
    worstPath,
    bestStartYear: bestCohort.startYear,
    bestTerminalBalance: bestCohort.terminalBalance,
    medianStartYear: medianCohort.startYear,
    medianTerminalBalance: medianCohort.terminalBalance,
    worstStartYear: worstCohort.startYear,
    worstTerminalBalance: worstCohort.terminalBalance,
    earliestDepletionYear: earliestDepletion ? earliestDepletion.depletedYear : null,
    earliestDepletionStartYear: earliestDepletion ? earliestDepletion.startYear : null,
    basis: 'annual cited returns 1928-2025; international equities and REITs mapped to the S&P 500 series; annual rebalancing with year-end withdrawal',
  };
}

/**
 * Compare survival rates across all four selectable withdrawal rates. Higher
 * withdrawal rates must never produce a higher survival rate than lower ones
 * on the same historical windows, because every cohort faces strictly larger
 * annual withdrawals.
 */
export function compareWithdrawalRates(weights) {
  return WITHDRAWAL_RATES.map((rate) => {
    const result = simulateWithdrawalCohorts(weights, { withdrawalRate: rate });
    return {
      withdrawalRate: rate,
      survivedCount: result.survivedCount,
      totalCount: result.totalCount,
      survivalRate: result.survivalRate,
      medianTerminalBalance: result.medianTerminalBalance,
      worstTerminalBalance: result.worstTerminalBalance,
    };
  });
}
