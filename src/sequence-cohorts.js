/**
 * QuantScout sequence-of-returns retirement stress comparator (v16).
 *
 * Replays four retirement start years that are well known for a bad early
 * sequence of returns, and compares a fixed withdrawal with a guardrail plan.
 * Every number is computed deterministically from the bundled CITED_RETURNS
 * table (1928-2025). Nothing is simulated, sampled, or fabricated. The
 * six-asset portfolio is mapped onto the four cited series exactly like every
 * other historical panel, so international equities and REITs use the S&P 500
 * column.
 *
 * All values are nominal. The cited table has no inflation series, so
 * withdrawals stay flat in dollars and nothing here is inflation-adjusted.
 *
 * The guardrail is a simplified rule inspired by Guyton and Klinger, not their
 * published rule set: pay 90% of the withdrawal in any year the portfolio
 * return is negative, and the full amount in every other year.
 *
 * This is a historical backtest for education only. It is not financial
 * advice, a recommendation, or a prediction of future results.
 */

import {
  CITED_RETURNS,
  CITED_YEARS,
  stressTestWeights,
} from './quant.js';

export const SEQUENCE_COHORTS = Object.freeze([
  Object.freeze({ startYear: 1929, name: 'Great Depression' }),
  Object.freeze({ startYear: 1966, name: 'Stagflation Decade' }),
  Object.freeze({ startYear: 2000, name: 'Dot-Com + 2008 GFC' }),
  Object.freeze({ startYear: 2008, name: 'Global Financial Crisis' }),
]);

export const SEQUENCE_MAX_YEARS = 30;
export const SEQUENCE_DEFAULT_RATE = 0.04;
export const SEQUENCE_MIN_RATE = 0.03;
export const SEQUENCE_MAX_RATE = 0.06;
export const GUARDRAIL_TRIM = 0.1;
export const CASH_BUFFER_YEARS = 2;
// Illustrative starting balance. Every result scales linearly with it.
export const SEQUENCE_STARTING_BALANCE = 1000000;

// Every rate the slider can reach, in steps of 0.1 percentage points. Built
// from integers so 0.045 is the same double here and from the slider.
export const SEQUENCE_RATES = Object.freeze(
  Array.from({ length: 31 }, (_, index) => (30 + index) / 1000),
);

const SERIES_IDS = Object.freeze(['usEquities', 'treasuryBonds', 'treasuryBills', 'gold']);
const EPSILON = 1e-12;

function assertRate(rate) {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) {
    throw new TypeError('rate must be a finite number');
  }
  if (rate < 0 || rate > 1) {
    throw new RangeError('rate must be between 0 and 1');
  }
}

/**
 * Years available for a cohort: 30, or fewer when the cited table ends first.
 */
export function cohortWindowYears(startYear) {
  const startIndex = CITED_YEARS.indexOf(startYear);
  if (startIndex < 0) {
    throw new RangeError(`start year ${startYear} is outside the cited table`);
  }
  return Math.min(SEQUENCE_MAX_YEARS, CITED_YEARS.length - startIndex);
}

/**
 * Replay one retirement cohort with a starting balance of 1.
 *
 * Timing matches the withdrawal simulator: the year's return arrives first,
 * then the withdrawal is taken at year end. The trim therefore reacts to a
 * return that is already known and never looks ahead.
 *
 * With cashBuffer on, two years of withdrawals are carved out of the same
 * starting balance and earn the cited T-bill return. After a negative
 * portfolio year the withdrawal is paid from cash first. After any other year
 * cash is reset to two years of withdrawals from the combined balance.
 */
export function simulateSequenceCohort(mappedWeights, startYear, options = {}) {
  const { rate = SEQUENCE_DEFAULT_RATE, trim = false, cashBuffer = false } = options;
  assertRate(rate);
  const windowYears = cohortWindowYears(startYear);
  const startIndex = CITED_YEARS.indexOf(startYear);
  const cashTarget = cashBuffer ? Math.min(1, CASH_BUFFER_YEARS * rate) : 0;

  let cash = cashTarget;
  let invested = 1 - cashTarget;
  let peak = 1;
  let maxDrawdown = 0;
  let yearsFunded = 0;
  let shortfallYear = null;
  let totalIncome = 0;
  let incomeFloor = Infinity;
  const balances = [1];
  const years = [];

  for (let offset = 0; offset < windowYears; offset += 1) {
    const index = startIndex + offset;
    let portfolioReturn = 0;
    for (const id of SERIES_IDS) {
      portfolioReturn += mappedWeights[id] * CITED_RETURNS[id][index];
    }
    const negativeYear = portfolioReturn < 0;
    invested *= 1 + portfolioReturn;
    cash *= 1 + CITED_RETURNS.treasuryBills[index];

    const due = rate * (trim && negativeYear ? 1 - GUARDRAIL_TRIM : 1);
    const available = invested + cash;
    const funded = available >= due - EPSILON;
    const paid = funded ? due : available;

    if (!funded) {
      invested = 0;
      cash = 0;
    } else if (negativeYear) {
      const fromCash = Math.min(cash, due);
      cash -= fromCash;
      invested = Math.max(0, invested - (due - fromCash));
    } else {
      const remaining = Math.max(0, available - due);
      cash = Math.min(cashTarget, remaining);
      invested = remaining - cash;
    }

    const balance = invested + cash;
    if (funded) {
      yearsFunded += 1;
    } else if (shortfallYear === null) {
      shortfallYear = CITED_YEARS[index];
    }
    totalIncome += paid;
    incomeFloor = Math.min(incomeFloor, paid);
    peak = Math.max(peak, balance);
    maxDrawdown = Math.max(maxDrawdown, (peak - balance) / peak);
    balances.push(balance);
    years.push({
      year: CITED_YEARS[index],
      portfolioReturn,
      trimmed: trim && negativeYear,
      incomePaid: paid,
      balance,
    });
  }

  return {
    startYear,
    endYear: CITED_YEARS[startIndex + windowYears - 1],
    windowYears,
    rate,
    trim,
    cashBuffer,
    balances,
    years,
    yearsFunded,
    fullyFunded: yearsFunded === windowYears,
    shortfallYear,
    terminalBalance: balances[balances.length - 1],
    maxDrawdown,
    incomeFloor,
    totalIncome,
  };
}

/**
 * Highest slider rate at which this rate and every lower slider rate funded
 * the whole window. Returns null when even the lowest slider rate ran short.
 */
export function highestFundedRate(mappedWeights, startYear, options = {}) {
  let highest = null;
  for (const rate of SEQUENCE_RATES) {
    if (!simulateSequenceCohort(mappedWeights, startYear, { ...options, rate }).fullyFunded) break;
    highest = rate;
  }
  return highest;
}

/**
 * Fixed withdrawal against the guardrail plan for all four cohorts.
 */
export function sequenceCohortAnalysis(weights, options = {}) {
  const { rate = SEQUENCE_DEFAULT_RATE, trim = true, cashBuffer = false } = options;
  assertRate(rate);
  const mapped = stressTestWeights(weights);
  const guardrailOptions = { trim, cashBuffer };
  return {
    rate,
    trim,
    cashBuffer,
    startingBalance: SEQUENCE_STARTING_BALANCE,
    mappedAllocation: mapped,
    firstYear: CITED_YEARS[0],
    lastYear: CITED_YEARS[CITED_YEARS.length - 1],
    cohorts: SEQUENCE_COHORTS.map(({ startYear, name }) => ({
      startYear,
      name,
      fixed: simulateSequenceCohort(mapped, startYear, { rate }),
      guardrail: simulateSequenceCohort(mapped, startYear, { rate, ...guardrailOptions }),
      fixedHighestRate: highestFundedRate(mapped, startYear),
      guardrailHighestRate: highestFundedRate(mapped, startYear, guardrailOptions),
    })),
    basis: 'nominal annual cited returns 1928-2025, not inflation-adjusted; international equities and REITs mapped to the S&P 500 series; annual rebalancing with year-end withdrawals; before taxes and fees',
  };
}

/**
 * CSV rows for all four cohorts: the summary comparison, then every year of
 * every cohort. The caller escapes cells with toCsv.
 */
export function buildSequenceCohortCsvRows(analysis) {
  const dollars = (value) => Number((value * analysis.startingBalance).toFixed(2));
  const share = (value) => Number(value.toFixed(6));
  const rows = [
    ['QuantScout sequence-of-returns retirement stress comparator'],
    ['Basis', analysis.basis],
    ['Starting balance (nominal dollars)', analysis.startingBalance],
    ['Initial withdrawal rate', analysis.rate],
    ['10% trim in negative-return years', analysis.trim ? 'on' : 'off'],
    ['2-year cash buffer', analysis.cashBuffer ? 'on' : 'off'],
    ['Notice', 'Educational historical backtest, not financial advice'],
    [],
    ['Cohort', 'Plan', 'First year', 'Last year', 'Years available', 'Years fully funded', 'First short year', 'Terminal balance', 'Worst balance drawdown', 'Lowest annual income', 'Total income paid', 'Highest rate fully funded (3% to 6% tested)'],
  ];
  const plans = [['Fixed withdrawal', 'fixed', 'fixedHighestRate'], ['Guardrail', 'guardrail', 'guardrailHighestRate']];
  for (const cohort of analysis.cohorts) {
    for (const [label, key, rateKey] of plans) {
      const result = cohort[key];
      rows.push([
        `${cohort.startYear} ${cohort.name}`,
        label,
        result.startYear,
        result.endYear,
        result.windowYears,
        result.yearsFunded,
        result.shortfallYear ?? 'none',
        dollars(result.terminalBalance),
        share(result.maxDrawdown),
        dollars(result.incomeFloor),
        dollars(result.totalIncome),
        cohort[rateKey] ?? 'below 3%',
      ]);
    }
  }
  rows.push(
    [],
    ['Cohort', 'Year', 'Portfolio return', 'Fixed income paid', 'Fixed year-end balance', 'Guardrail income paid', 'Guardrail year-end balance'],
  );
  for (const cohort of analysis.cohorts) {
    cohort.fixed.years.forEach((entry, index) => {
      const guarded = cohort.guardrail.years[index];
      rows.push([
        `${cohort.startYear} ${cohort.name}`,
        entry.year,
        share(entry.portfolioReturn),
        dollars(entry.incomePaid),
        dollars(entry.balance),
        dollars(guarded.incomePaid),
        dollars(guarded.balance),
      ]);
    });
  }
  return rows;
}
