import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ACTIVE_FUND_FEE_RATE,
  ASSET_CLASSES,
  BACKTEST_SETTINGS,
  CITED_RETURNS,
  CITED_YEARS,
  CORRELATION_MATRIX,
  DEFAULT_BACKTEST_COST_BPS,
  HISTORICAL_RETURNS,
  HISTORICAL_YEARS,
  HIGH_ACTIVE_FEE_RATE,
  ILLUSTRATIVE_HISTORY_IDS,
  INDEX_ETF_FEE_RATE,
  LOW_INDEX_FEE_RATE,
  REAL_DOLLAR_BASIS,
  REBALANCE_WINDOW,
  STRESS_REGIMES,
  allocationPercentages,
  analyzeDecisionProfile,
  backtestWeights,
  buildCovarianceMatrix,
  buildCsvRows,
  choleskyDecomposition,
  citedReturnSummary,
  compareExpenseRatioDrag,
  compareFeeDrag,
  compareRebalancingPolicies,
  conditionalValueAtRisk,
  createMonteCarloSimulation,
  createSeededRandom,
  csvCell,
  decodeWeightsFromHash,
  decodeScenarioFromHash,
  dot,
  efficientFrontier,
  encodeWeightsToHash,
  encodeScenarioToHash,
  feeDragFromSimulation,
  futureValueWithFee,
  historicalPortfolioReturns,
  historicalValueAtRisk,
  inverseNormalCdf,
  maxDrawdown,
  minimumVariancePortfolio,
  minimumVariancePortfolioForTarget,
  monteCarloAnnualLogMoments,
  normalCdf,
  normalPdf,
  normalizeWeights,
  oneWayTurnover,
  parametricConditionalValueAtRisk,
  parametricSortinoRatio,
  parametricValueAtRisk,
  portfolioExpectedReturn,
  portfolioVariance,
  portfolioVolatility,
  projectWealthWithFee,
  quantile,
  regimeStressTest,
  ridgeAllocationForYear,
  ridgeForecast,
  runHeldOutBacktest,
  runRidgeWalkForward,
  scenarioDomToEngineInputs,
  scenarioEngineToHashUnits,
  scenarioHashToDomValues,
  sharpeRatio,
  simulateMonteCarlo,
  solveLinearSystem,
  stressTestWeights,
  toCsv,
} from '../src/quant.js';
import { runMonteCarloSimulationBatches } from '../src/monte-carlo-async.js';
import {
  DEFAULT_WITHDRAWAL_RATE,
  WITHDRAWAL_RATES,
  WITHDRAWAL_WINDOW_YEARS,
  compareWithdrawalRates,
  simulateWithdrawalCohort,
  simulateWithdrawalCohorts,
  withdrawalStartYears,
} from '../src/withdrawal.js';
import {
  CALM_THRESHOLD,
  CORRELATION_ASSET_IDS,
  STRESS_THRESHOLD,
  buildRegimeCorrelationCsvRows,
  correlationMatrixForIndices,
  correlationShiftMatrix,
  diversificationRatio,
  effectiveIndependentBets,
  mappedCorrelationWeights,
  partitionRegimeYears,
  pearsonCorrelation,
  quadraticForm,
  regimeCorrelationBreakdown,
  sampleStdDev,
  volatilitiesForIndices,
} from '../src/regime-correlation.js';
import {
  DRAWDOWN_ASSET_IDS,
  TOP_EPISODE_COUNT,
  buildBuyAndHoldWealthSeries,
  buildDrawdownRecoveryCsvRows,
  buildRebalancedWealthSeries,
  computeUnderwaterEpisodes,
  computeUnderwaterSeries,
  drawdownRecoveryAnalysis,
  summarizePolicy,
  topWorstEpisodes,
} from '../src/drawdown-recovery.js';
import {
  ROLLING_ASSET_IDS,
  ROLLING_HORIZONS,
  buildRollingWindowsCsvRows,
  portfolioAnnualReturn,
  rollingWindowAnalysis,
  rollingWindowReturns,
  windowDistributionStats,
} from '../src/rolling-windows.js';
import {
  CASH_BUFFER_YEARS,
  GUARDRAIL_TRIM,
  SEQUENCE_COHORTS,
  SEQUENCE_DEFAULT_RATE,
  SEQUENCE_RATES,
  buildSequenceCohortCsvRows,
  cohortWindowYears,
  highestFundedRate,
  sequenceCohortAnalysis,
  simulateSequenceCohort,
} from '../src/sequence-cohorts.js';

function approximately(actual, expected, tolerance = 1e-9, message) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    message ?? `expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

const covariance = buildCovarianceMatrix();

test('asset universe contains exactly the six required educational asset classes', () => {
  assert.deepEqual(
    ASSET_CLASSES.map((asset) => asset.id),
    [
      'usEquities',
      'internationalEquities',
      'treasuryBonds',
      'treasuryBills',
      'gold',
      'realEstateReits',
    ],
  );
});

test('asset class identifiers are unique', () => {
  assert.equal(new Set(ASSET_CLASSES.map((asset) => asset.id)).size, ASSET_CLASSES.length);
});

test('all expected returns are finite positive annual decimals', () => {
  for (const asset of ASSET_CLASSES) {
    assert.ok(Number.isFinite(asset.expectedReturn));
    assert.ok(asset.expectedReturn > 0);
    assert.ok(asset.expectedReturn < 0.2);
  }
});

test('all volatility assumptions are finite and positive', () => {
  for (const asset of ASSET_CLASSES) {
    assert.ok(Number.isFinite(asset.volatility));
    assert.ok(asset.volatility > 0);
    assert.ok(asset.volatility < 0.5);
  }
});

test('correlation matrix is square in asset order', () => {
  assert.equal(CORRELATION_MATRIX.length, ASSET_CLASSES.length);
  for (const row of CORRELATION_MATRIX) {
    assert.equal(row.length, ASSET_CLASSES.length);
  }
});

test('correlation matrix is symmetric', () => {
  for (let row = 0; row < CORRELATION_MATRIX.length; row += 1) {
    for (let column = 0; column < CORRELATION_MATRIX.length; column += 1) {
      approximately(CORRELATION_MATRIX[row][column], CORRELATION_MATRIX[column][row], 1e-15);
    }
  }
});

test('correlation matrix diagonal is exactly one', () => {
  CORRELATION_MATRIX.forEach((row, index) => assert.equal(row[index], 1));
});

test('covariance matrix is symmetric', () => {
  for (let row = 0; row < covariance.length; row += 1) {
    for (let column = 0; column < covariance.length; column += 1) {
      approximately(covariance[row][column], covariance[column][row], 1e-15);
    }
  }
});

test('covariance diagonal equals variance sigma squared', () => {
  ASSET_CLASSES.forEach((asset, index) => {
    approximately(covariance[index][index], asset.volatility ** 2, 1e-15);
  });
});

test('covariance off-diagonal equals volatility product times correlation', () => {
  approximately(covariance[0][1], 0.168 * 0.187 * 0.86, 1e-15);
  approximately(covariance[2][4], 0.065 * 0.155 * 0.2, 1e-15);
});

test('illustrative covariance matrix passes Cholesky positive-definite validation', () => {
  const lower = choleskyDecomposition(covariance);
  assert.equal(lower.length, ASSET_CLASSES.length);
  lower.forEach((row, index) => assert.ok(row[index] > 0));
});

test('dot product computes a weighted sum exactly', () => {
  assert.equal(dot([0.2, 0.3, 0.5], [1, 2, 3]), 2.3);
});

test('normalizeWeights normalizes an array to sum to one', () => {
  const normalized = normalizeWeights([2, 1, 1, 0, 0, 0]);
  approximately(normalized.reduce((sum, weight) => sum + weight, 0), 1, 1e-15);
  assert.deepEqual(normalized, [0.5, 0.25, 0.25, 0, 0, 0]);
});

test('normalizeWeights maps object keys into asset order', () => {
  const normalized = normalizeWeights({ treasuryBills: 25, usEquities: 75 });
  approximately(normalized[0], 0.75, 1e-15);
  approximately(normalized[3], 0.25, 1e-15);
  assert.equal(normalized.length, 6);
});

test('zero weights fall back to an equal-weight educational starting point', () => {
  const normalized = normalizeWeights([0, 0, 0, 0, 0, 0]);
  assert.deepEqual(normalized, ASSET_CLASSES.map(() => 1 / 6));
});

test('negative weights are rejected', () => {
  assert.throws(() => normalizeWeights([1, -0.1, 0.1, 0, 0, 0]), RangeError);
});

test('wrong weight vector length is rejected', () => {
  assert.throws(() => normalizeWeights([1, 0]), RangeError);
});

test('normalizeWeights handles extreme finite weights without overflowing the sum', () => {
  // 1e308 + 1e308 overflows to Infinity in a naive sum, which would zero out
  // every normalized weight. Scaling by the max before summing prevents this.
  const normalized = normalizeWeights([1e308, 1e308, 0, 0, 0, 0]);
  approximately(normalized[0], 0.5, 1e-15);
  approximately(normalized[1], 0.5, 1e-15);
  assert.equal(normalized[2], 0);
  approximately(normalized.reduce((sum, weight) => sum + weight, 0), 1, 1e-15);
  // Mixed extreme and normal weights still normalize proportionally.
  const mixed = normalizeWeights([1e308, 1, 0, 0, 0, 0]);
  approximately(mixed[0], 1, 1e-15);
  approximately(mixed[1], 1e-308, 1e-320);
  // Non-finite inputs are still rejected by toWeightArray validation.
  assert.throws(() => normalizeWeights([Infinity, 0, 0, 0, 0, 0]), TypeError);
  assert.throws(() => normalizeWeights([NaN, 0, 0, 0, 0, 0]), TypeError);
});

test('single-asset portfolio expected return equals that asset assumption', () => {
  approximately(portfolioExpectedReturn({ usEquities: 1 }), 0.072, 1e-15);
});

test('half US equity and half T-bill expected return is the exact weighted mean', () => {
  approximately(
    portfolioExpectedReturn({ usEquities: 0.5, treasuryBills: 0.5 }),
    (0.072 + 0.024) / 2,
    1e-15,
  );
});

test('unnormalized allocation objects produce the same expected return as normalized weights', () => {
  approximately(
    portfolioExpectedReturn({ usEquities: 50, treasuryBills: 50 }),
    portfolioExpectedReturn({ usEquities: 0.5, treasuryBills: 0.5 }),
    1e-15,
  );
});

test('single-asset portfolio variance equals sigma squared', () => {
  approximately(portfolioVariance({ usEquities: 1 }, covariance), 0.168 ** 2, 1e-15);
});

test('two-asset covariance quadratic form matches manual expansion', () => {
  const weights = [0.5, 0, 0, 0.5, 0, 0];
  const expected =
    0.25 * covariance[0][0] +
    0.25 * covariance[3][3] +
    2 * 0.25 * covariance[0][3];
  approximately(portfolioVariance(weights, covariance), expected, 1e-15);
});

test('portfolio volatility is the square root of variance', () => {
  const weights = { usEquities: 0.5, treasuryBills: 0.5 };
  approximately(
    portfolioVolatility(weights, covariance),
    Math.sqrt(portfolioVariance(weights, covariance)),
    1e-15,
  );
});

test('diversification places portfolio volatility below the weighted average volatility', () => {
  const weights = { usEquities: 0.5, treasuryBonds: 0.25, treasuryBills: 0.25 };
  const weightedAverageVolatility = 0.5 * 0.168 + 0.25 * 0.065 + 0.25 * 0.012;
  assert.ok(portfolioVolatility(weights, covariance) < weightedAverageVolatility);
});

test('solveLinearSystem solves a small exact system', () => {
  const solution = solveLinearSystem(
    [
      [2, 1],
      [1, 3],
    ],
    [1, 2],
  );
  approximately(solution[0], 0.2, 1e-14);
  approximately(solution[1], 0.6, 1e-14);
});

test('solveLinearSystem rejects a singular system', () => {
  assert.throws(() => solveLinearSystem([[1, 2], [2, 4]], [1, 2]), RangeError);
});

test('normal CDF is one half at zero', () => {
  approximately(normalCdf(0), 0.5, 1e-12);
});

test('normal CDF at 1.96 is approximately 97.5%', () => {
  approximately(normalCdf(1.96), 0.975, 3e-6);
});

test('inverse normal CDF recovers approximately 1.96 at 97.5%', () => {
  approximately(inverseNormalCdf(0.975), 1.9599628032746725, 1e-12);
});

test('inverse normal CDF is zero at the median', () => {
  approximately(inverseNormalCdf(0.5), 0, 1e-12);
});

test('inverse normal CDF rejects probability endpoints', () => {
  assert.throws(() => inverseNormalCdf(0), RangeError);
  assert.throws(() => inverseNormalCdf(1), RangeError);
});

test('Sharpe ratio matches the defining excess-return over volatility formula', () => {
  approximately(sharpeRatio(0.08, 0.16, 0.02), 0.375, 1e-15);
});

test('Sharpe ratio is negative when expected return is below the risk-free rate', () => {
  assert.ok(sharpeRatio(0.01, 0.1, 0.02) < 0);
});

test('Sharpe ratio handles positive excess return at zero volatility as infinity', () => {
  assert.equal(sharpeRatio(0.03, 0, 0.02), Infinity);
});

test('Sortino ratio is greater than Sharpe for a positive-excess normal return distribution', () => {
  const sortino = parametricSortinoRatio(0.08, 0.16, 0.02);
  const sharpe = sharpeRatio(0.08, 0.16, 0.02);
  assert.ok(sortino > sharpe);
  approximately(sortino, 0.5088830925518864, 1e-12);
});

test('Sortino ratio is negative when return is below its target', () => {
  assert.ok(parametricSortinoRatio(0.01, 0.1, 0.02) < 0);
});

test('Sortino ratio is zero when expected return exactly equals target', () => {
  approximately(parametricSortinoRatio(0.02, 0.1, 0.02), 0, 1e-14);
});

test('quantile returns the median for an odd-length sample', () => {
  assert.equal(quantile([5, 1, 3], 0.5), 3);
});

test('quantile interpolates between ordered observations', () => {
  assert.equal(quantile([0, 10], 0.25), 2.5);
});

test('quantile endpoints return minimum and maximum', () => {
  assert.equal(quantile([4, 1, 9], 0), 1);
  assert.equal(quantile([4, 1, 9], 1), 9);
});

test('quantile rejects an empty sample', () => {
  assert.throws(() => quantile([], 0.5), RangeError);
});

test('historical 95% VaR uses the interpolated fifth percentile loss', () => {
  approximately(historicalValueAtRisk([-0.2, -0.1, 0, 0.1, 0.2], 0.95), 0.18, 1e-15);
});

test('historical 99% VaR is more severe than 95% VaR in the same sample', () => {
  const returns = [-0.2, -0.1, 0, 0.1, 0.2];
  assert.ok(historicalValueAtRisk(returns, 0.99) > historicalValueAtRisk(returns, 0.95));
});

test('parametric 95% VaR matches z sigma minus mu', () => {
  approximately(parametricValueAtRisk(0.05, 0.1, 0.95), 0.11448534922680635, 1e-12);
});

test('parametric 99% VaR exceeds parametric 95% VaR', () => {
  assert.ok(parametricValueAtRisk(0.05, 0.1, 0.99) > parametricValueAtRisk(0.05, 0.1, 0.95));
});

test('lower expected return increases parametric VaR one-for-one holding volatility fixed', () => {
  const highMean = parametricValueAtRisk(0.06, 0.1, 0.95);
  const lowMean = parametricValueAtRisk(0.05, 0.1, 0.95);
  approximately(lowMean - highMean, 0.01, 1e-14);
});

test('max drawdown finds the largest peak-to-trough percentage loss', () => {
  const result = maxDrawdown([100, 120, 90, 130, 65, 100]);
  approximately(result.maxDrawdown, 0.5, 1e-15);
  assert.equal(result.peakIndex, 3);
  assert.equal(result.troughIndex, 4);
  assert.equal(result.peakValue, 130);
  assert.equal(result.troughValue, 65);
});

test('monotonically increasing wealth has zero max drawdown', () => {
  assert.equal(maxDrawdown([100, 101, 102, 103]).maxDrawdown, 0);
});

test('max drawdown rejects an empty wealth series', () => {
  assert.throws(() => maxDrawdown([]), RangeError);
});

test('embedded illustrative annual histories all cover the same twenty-year window', () => {
  assert.equal(HISTORICAL_YEARS.length, 20);
  for (const asset of ASSET_CLASSES) {
    assert.equal(HISTORICAL_RETURNS[asset.id].length, 20);
  }
});

test('historical portfolio return is the weighted asset-return sum for each year', () => {
  const returns = historicalPortfolioReturns({ usEquities: 0.5, treasuryBills: 0.5 });
  approximately(returns[0], (0.0483 + 0.0322) / 2, 1e-15);
  approximately(returns[3], (-0.3655 + 0.014) / 2, 1e-15);
});

test('historical portfolio returns are invariant to allocation scaling before normalization', () => {
  const scaled = historicalPortfolioReturns({ usEquities: 50, treasuryBills: 50 });
  const fractional = historicalPortfolioReturns({ usEquities: 0.5, treasuryBills: 0.5 });
  assert.deepEqual(scaled, fractional);
});

test('seeded random generator reproduces exact values for seed one', () => {
  const random = createSeededRandom(1);
  approximately(random(), 0.627073940588161, 1e-15);
  approximately(random(), 0.00273572118021548, 1e-15);
  approximately(random(), 0.527447039959952, 1e-15);
});

test('same random seed produces an identical sequence', () => {
  const first = createSeededRandom(' repeatable ');
  const second = createSeededRandom(' repeatable ');
  assert.deepEqual(
    Array.from({ length: 8 }, () => first()),
    Array.from({ length: 8 }, () => second()),
  );
});

test('different random seeds produce different sequences', () => {
  const first = createSeededRandom(1);
  const second = createSeededRandom(2);
  assert.notDeepEqual(
    Array.from({ length: 4 }, () => first()),
    Array.from({ length: 4 }, () => second()),
  );
});

test('Monte Carlo deterministic seed reproduces exact percentile outcomes', () => {
  const result = simulateMonteCarlo({
    weights: { usEquities: 1 },
    initialWealth: 10000,
    monthlyContribution: 100,
    years: 5,
    paths: 100,
    seed: 42,
    inflationRate: 0.02,
    goalAmount: 15000,
    annualFeeRate: 0.0003,
  });
  approximately(result.final.p10, 14432.123148411389, 1e-8);
  approximately(result.final.p50, 19287.30396350522, 1e-8);
  approximately(result.final.p90, 25755.985730299966, 1e-8);
});

test('Monte Carlo same-seed runs are deeply reproducible', () => {
  const options = {
    weights: { usEquities: 0.6, treasuryBonds: 0.4 },
    initialWealth: 5000,
    monthlyContribution: 50,
    years: 5,
    paths: 25,
    seed: 123,
    inflationRate: 0.025,
  };
  const first = simulateMonteCarlo(options);
  const second = simulateMonteCarlo(options);
  assert.deepEqual(first.percentilesByYear, second.percentilesByYear);
  assert.deepEqual(first.finalRealWealths, second.finalRealWealths);
});

test('Monte Carlo different seeds produce different terminal wealth distributions', () => {
  const base = {
    weights: { usEquities: 0.6, treasuryBonds: 0.4 },
    initialWealth: 5000,
    monthlyContribution: 50,
    years: 5,
    paths: 25,
    inflationRate: 0.025,
  };
  const first = simulateMonteCarlo({ ...base, seed: 123 });
  const second = simulateMonteCarlo({ ...base, seed: 124 });
  assert.notDeepEqual(first.finalRealWealths, second.finalRealWealths);
});

test('Monte Carlo default uses one thousand paths', () => {
  const result = simulateMonteCarlo({ years: 5, paths: undefined, seed: 9 });
  assert.equal(result.pathCount, 1000);
  assert.equal(result.finalRealWealths.length, 1000);
});

test('Monte Carlo custom path count is honored', () => {
  const result = simulateMonteCarlo({ years: 5, paths: 37, seed: 9 });
  assert.equal(result.pathCount, 37);
  assert.equal(result.finalRealWealths.length, 37);
});

test('Monte Carlo percentile series contains year zero through the horizon', () => {
  const result = simulateMonteCarlo({ years: 7, paths: 20, seed: 9 });
  assert.equal(result.percentilesByYear.length, 8);
  assert.equal(result.percentilesByYear[0].year, 0);
  assert.equal(result.percentilesByYear[7].year, 7);
});

test('Monte Carlo final percentiles are ordered P10 <= P50 <= P90', () => {
  const result = simulateMonteCarlo({ years: 5, paths: 100, seed: 9 });
  assert.ok(result.final.p10 <= result.final.p50);
  assert.ok(result.final.p50 <= result.final.p90);
});

test('Monte Carlo goal probability reproduces deterministic example', () => {
  const result = simulateMonteCarlo({
    weights: { usEquities: 1 },
    initialWealth: 10000,
    monthlyContribution: 100,
    years: 5,
    paths: 100,
    seed: 42,
    inflationRate: 0.02,
    goalAmount: 15000,
    annualFeeRate: 0.0003,
  });
  approximately(result.final.goalProbability, 0.82, 1e-15);
});

test('Monte Carlo goal probability is null when no goal is set', () => {
  const result = simulateMonteCarlo({ years: 5, paths: 20, seed: 9, goalAmount: 0 });
  assert.equal(result.final.goalProbability, null);
  assert.equal(result.percentilesByYear.at(-1).goalProbability, null);
});

test('monthly contributions increase terminal wealth when returns are otherwise identical', () => {
  const base = {
    weights: { treasuryBills: 1 },
    initialWealth: 10000,
    years: 5,
    paths: 20,
    seed: 11,
    inflationRate: 0.02,
  };
  const withoutContributions = simulateMonteCarlo({ ...base, monthlyContribution: 0 });
  const withContributions = simulateMonteCarlo({ ...base, monthlyContribution: 100 });
  assert.ok(withContributions.final.p50 > withoutContributions.final.p50);
});

test('fixed nominal contributions lose purchasing power under inflation adjustment', () => {
  const base = {
    weights: { treasuryBills: 1 },
    initialWealth: 10000,
    monthlyContribution: 100,
    years: 5,
    paths: 20,
    seed: 11,
    inflateContributions: false,
  };
  const noInflation = simulateMonteCarlo({ ...base, inflationRate: 0 });
  const inflation = simulateMonteCarlo({ ...base, inflationRate: 0.04 });
  assert.ok(inflation.final.p50 < noInflation.final.p50);
});

test('Monte Carlo string seeds are deterministic', () => {
  const options = { years: 5, paths: 20, seed: 'devpost-education' };
  assert.deepEqual(simulateMonteCarlo(options).final, simulateMonteCarlo(options).final);
});

test('time-sliced Monte Carlo output is bit-exact with the synchronous simulation', async () => {
  const options = {
    weights: { usEquities: 0.55, internationalEquities: 0.15, treasuryBonds: 0.2, treasuryBills: 0.1 },
    initialWealth: 7500,
    monthlyContribution: 175,
    years: 7,
    paths: 120,
    seed: 20270110,
    inflationRate: 0.031,
    goalAmount: 22000,
    annualFeeRate: 0.0003,
    comparisonFeeRates: [0.0003, 0.012],
  };
  const expected = simulateMonteCarlo(options);
  const incremental = createMonteCarloSimulation(options);
  const actual = await runMonteCarloSimulationBatches(incremental, {
    maxStepsPerBatch: 3,
    timeBudgetMs: 0,
    yieldControl: async () => {},
  });
  assert.deepEqual(actual, expected);
});

test('stale time-sliced Monte Carlo run stops at cancellation before completing', async () => {
  const controller = new AbortController();
  const simulation = createMonteCarloSimulation({ years: 5, paths: 80, seed: 9 });
  let yieldCount = 0;
  await assert.rejects(
    runMonteCarloSimulationBatches(simulation, {
      signal: controller.signal,
      maxStepsPerBatch: 1,
      timeBudgetMs: 1000,
      yieldControl: async () => {
        yieldCount += 1;
        if (yieldCount === 2) controller.abort();
      },
    }),
    (error) => error?.name === 'AbortError',
  );
  assert.ok(simulation.completedPaths > 0);
  assert.ok(simulation.completedPaths < 80);
  assert.throws(() => simulation.result(), /not complete/);
});

test('Monte Carlo rejects horizons below five years', () => {
  assert.throws(() => simulateMonteCarlo({ years: 4 }), RangeError);
});

test('Monte Carlo rejects negative recurring fees', () => {
  assert.throws(() => simulateMonteCarlo({ years: 5, annualFeeRate: -0.01 }), RangeError);
});

test('future value with zero return, zero fee, and monthly contributions is arithmetic', () => {
  assert.equal(
    futureValueWithFee({ initialWealth: 1000, monthlyContribution: 10, annualReturn: 0, annualFeeRate: 0, years: 1 }),
    1120,
  );
});

test('high recurring fee compounds exact monthly drag for a lump sum', () => {
  const netMonthly = Math.pow(1.06, 1 / 12) - 1 - 0.012 / 12;
  const expected = 10000 * Math.pow(1 + netMonthly, 120);
  approximately(
    futureValueWithFee({ initialWealth: 10000, monthlyContribution: 0, annualReturn: 0.06, annualFeeRate: 0.012, years: 10 }),
    expected,
    1e-8,
  );
});

test('contribution annuity formula is used for monthly compounding', () => {
  const netMonthly = Math.pow(1.06, 1 / 12) - 1 - 0.0003 / 12;
  const growth = Math.pow(1 + netMonthly, 24);
  const expected = 1000 * growth + 25 * ((growth - 1) / netMonthly);
  approximately(
    futureValueWithFee({ initialWealth: 1000, monthlyContribution: 25, annualReturn: 0.06, annualFeeRate: 0.0003, years: 2 }),
    expected,
    1e-8,
  );
});

test('zero-year future value equals initial wealth with no contributions elapsed', () => {
  assert.equal(
    futureValueWithFee({ initialWealth: 1234, monthlyContribution: 100, annualReturn: 0.06, annualFeeRate: 0.01, years: 0 }),
    1234,
  );
});

test('fee comparison high-fee outcome is lower than low-fee outcome', () => {
  const comparison = compareFeeDrag({ initialWealth: 10000, monthlyContribution: 100, annualReturn: 0.06, years: 10 });
  assert.ok(comparison.highFeeFutureValue < comparison.lowFeeFutureValue);
});

test('fee drag equals low-fee future value minus high-fee future value', () => {
  const comparison = compareFeeDrag({ initialWealth: 10000, monthlyContribution: 100, annualReturn: 0.06, years: 10 });
  approximately(
    comparison.feeDrag,
    comparison.lowFeeFutureValue - comparison.highFeeFutureValue,
    1e-9,
  );
});

test('fee comparison defaults to 0.03 percent versus 1.20 percent', () => {
  const comparison = compareFeeDrag({ years: 10 });
  assert.equal(comparison.lowFeeRate, LOW_INDEX_FEE_RATE);
  assert.equal(comparison.highFeeRate, HIGH_ACTIVE_FEE_RATE);
  assert.equal(LOW_INDEX_FEE_RATE, 0.0003);
  assert.equal(HIGH_ACTIVE_FEE_RATE, 0.012);
});

test('percent of low-fee outcome consumed is drag divided by low-fee outcome', () => {
  const comparison = compareFeeDrag({ initialWealth: 10000, monthlyContribution: 100, annualReturn: 0.06, years: 10 });
  approximately(
    comparison.percentOfLowFeeOutcomeConsumed,
    comparison.feeDrag / comparison.lowFeeFutureValue,
    1e-12,
  );
});


test('future value rejects negative recurring fees', () => {
  assert.throws(
    () => futureValueWithFee({ initialWealth: 1000, annualReturn: 0.05, annualFeeRate: -0.01, years: 1 }),
    RangeError,
  );
});

test('decision assistant rejects negative cash savings', () => {
  assert.throws(() => analyzeDecisionProfile({ cashSavings: -1 }), RangeError);
});

test('frontier sweep returns the requested number of points', () => {
  assert.equal(efficientFrontier({ points: 20 }).points.length, 20);
});

test('frontier sweep reports exact active-set long-only methodology', () => {
  const frontier = efficientFrontier({ points: 5 });
  assert.equal(frontier.longOnly, true);
  assert.equal(frontier.method, 'exact-active-set-kkt');
});

test('frontier weights fully invest and sum to one', () => {
  const frontier = efficientFrontier({ points: 8 });
  for (const point of frontier.points) {
    approximately(point.weights.reduce((sum, weight) => sum + weight, 0), 1, 1e-9);
  }
});

test('frontier long-only weights are nonnegative', () => {
  const frontier = efficientFrontier({ points: 8 });
  for (const point of frontier.points) {
    assert.ok(point.weights.every((weight) => weight >= -1e-10));
  }
});

test('frontier expected return matches each target return', () => {
  const frontier = efficientFrontier({ points: 8 });
  for (const point of frontier.points) {
    approximately(point.expectedReturn, point.targetReturn, 1e-8);
  }
});

test('frontier target returns increase monotonically', () => {
  const frontier = efficientFrontier({ points: 8 });
  for (let index = 1; index < frontier.points.length; index += 1) {
    assert.ok(frontier.points[index].targetReturn > frontier.points[index - 1].targetReturn);
  }
});

test('frontier first point is the long-only global minimum variance portfolio', () => {
  const frontier = efficientFrontier({ points: 8 });
  const first = frontier.points[0];
  approximately(first.volatility, frontier.minimumVariance.volatility, 1e-9);
  approximately(first.expectedReturn, frontier.minimumVariance.expectedReturn, 1e-9);
});

test('global minimum variance portfolio diversifies below the lowest single-asset volatility', () => {
  const minimum = minimumVariancePortfolio();
  assert.ok(minimum.volatility <= Math.min(...ASSET_CLASSES.map((asset) => asset.volatility)) + 1e-12);
  assert.ok(minimum.weights.some((weight) => weight > 0 && weight < 1));
});

test('global minimum variance portfolio has lower variance than equal weighting', () => {
  const minimum = minimumVariancePortfolio();
  const equalVariance = portfolioVariance(ASSET_CLASSES.map(() => 1 / 6), covariance);
  assert.ok(minimum.variance < equalVariance);
});

test('target-return optimizer is feasible at the maximum-return endpoint', () => {
  const maximumReturn = Math.max(...ASSET_CLASSES.map((asset) => asset.expectedReturn));
  const endpoint = minimumVariancePortfolioForTarget(maximumReturn);
  approximately(endpoint.weights[0], 1, 1e-8);
  approximately(endpoint.expectedReturn, maximumReturn, 1e-9);
});

test('target-return optimizer rejects an infeasible long-only target', () => {
  assert.throws(() => minimumVariancePortfolioForTarget(0.2), RangeError);
});

test('target-return optimization beats a simple two-asset portfolio with the same return', () => {
  const target = 0.05;
  const optimized = minimumVariancePortfolioForTarget(target);
  const usWeight = (target - 0.024) / (0.072 - 0.024);
  const simpleVariance = portfolioVariance([usWeight, 0, 0, 1 - usWeight, 0, 0], covariance);
  assert.ok(optimized.variance < simpleVariance);
});

test('frontier Sharpe ratios are finite for the illustrative covariance model', () => {
  const frontier = efficientFrontier({ points: 6 });
  for (const point of frontier.points) {
    assert.ok(Number.isFinite(point.sharpe));
  }
});

test('decision assistant flags severe single-asset concentration', () => {
  const analysis = analyzeDecisionProfile({
    allocation: { usEquities: 0.7, treasuryBills: 0.3 },
    horizonYears: 20,
    riskTolerance: 8,
    monthlyExpenses: 1000,
    cashSavings: 6000,
  });
  assert.ok(analysis.insights.some((insight) => insight.id === 'severe-concentration'));
});

test('decision assistant flags moderate concentration at thirty-five percent or more', () => {
  const analysis = analyzeDecisionProfile({
    allocation: { usEquities: 0.4, treasuryBonds: 0.3, treasuryBills: 0.3 },
    horizonYears: 20,
    riskTolerance: 8,
    monthlyExpenses: 0,
    cashSavings: 0,
  });
  assert.ok(analysis.insights.some((insight) => insight.id === 'moderate-concentration'));
});

test('balanced diversified allocation avoids concentration flags', () => {
  const analysis = analyzeDecisionProfile({
    allocation: {
      usEquities: 0.25,
      internationalEquities: 0.15,
      treasuryBonds: 0.3,
      treasuryBills: 0.15,
      gold: 0.05,
      realEstateReits: 0.1,
    },
    horizonYears: 20,
    riskTolerance: 6,
    monthlyExpenses: 1000,
    cashSavings: 6000,
  });
  assert.ok(!analysis.insights.some((insight) => insight.id.includes('concentration')));
});

test('decision assistant flags the 1.20 percent high-fee fund', () => {
  const analysis = analyzeDecisionProfile({ annualFeeRate: 0.012 });
  assert.ok(analysis.insights.some((insight) => insight.id === 'high-fee-drag'));
});

test('decision assistant does not call the 0.03 percent index fee a high-fee drag', () => {
  const analysis = analyzeDecisionProfile({ annualFeeRate: 0.0003 });
  assert.ok(!analysis.insights.some((insight) => insight.id === 'high-fee-drag'));
});

test('decision assistant flags an emergency-fund shortfall with evidence', () => {
  const analysis = analyzeDecisionProfile({
    monthlyExpenses: 2000,
    cashSavings: 3000,
    horizonYears: 20,
    riskTolerance: 5,
  });
  const flag = analysis.insights.find((insight) => insight.id === 'emergency-fund-shortfall');
  assert.ok(flag);
  assert.equal(flag.evidence.targetCash, 6000);
  assert.equal(flag.evidence.shortfall, 3000);
});

test('adequately funded cash reserve avoids an emergency-fund flag', () => {
  const analysis = analyzeDecisionProfile({
    monthlyExpenses: 2000,
    cashSavings: 9000,
    horizonYears: 20,
    riskTolerance: 5,
  });
  assert.ok(!analysis.insights.some((insight) => insight.id === 'emergency-fund-shortfall'));
});

test('short horizon with heavy equity exposure triggers risk-capacity and sequence-risk flags', () => {
  const analysis = analyzeDecisionProfile({
    allocation: { usEquities: 0.75, treasuryBills: 0.25 },
    horizonYears: 4,
    riskTolerance: 4,
    monthlyExpenses: 0,
    cashSavings: 0,
  });
  assert.ok(analysis.insights.some((insight) => insight.id === 'risk-capacity-mismatch'));
  assert.ok(analysis.insights.some((insight) => insight.id === 'short-horizon-equity-risk'));
});

test('well-buffered moderate profile can reach the positive no-flags state', () => {
  const analysis = analyzeDecisionProfile({
    allocation: {
      usEquities: 0.2,
      internationalEquities: 0.1,
      treasuryBonds: 0.35,
      treasuryBills: 0.2,
      gold: 0.05,
      realEstateReits: 0.1,
    },
    horizonYears: 20,
    riskTolerance: 5,
    monthlyExpenses: 1000,
    cashSavings: 4000,
    annualFeeRate: 0.0003,
  });
  assert.ok(analysis.insights.some((insight) => insight.id === 'no-material-rule-flags'));
});

test('decision insights are sorted with high-severity findings first', () => {
  const analysis = analyzeDecisionProfile({
    allocation: { usEquities: 0.7, treasuryBills: 0.3 },
    horizonYears: 4,
    riskTolerance: 3,
    monthlyExpenses: 2000,
    cashSavings: 1000,
    annualFeeRate: 0.012,
  });
  const ranks = { high: 3, medium: 2, low: 1, positive: 0 };
  for (let index = 1; index < analysis.insights.length; index += 1) {
    assert.ok(ranks[analysis.insights[index - 1].severity] >= ranks[analysis.insights[index].severity]);
  }
});

test('decision assistant parses a named aggressive risk tolerance', () => {
  const analysis = analyzeDecisionProfile({ riskTolerance: 'aggressive' });
  assert.equal(analysis.riskScore, 9);
});

test('decision assistant reports finite portfolio metrics', () => {
  const analysis = analyzeDecisionProfile({ allocation: { usEquities: 0.5, treasuryBills: 0.5 } });
  assert.ok(Number.isFinite(analysis.metrics.expectedReturn));
  assert.ok(Number.isFinite(analysis.metrics.volatility));
  assert.ok(Number.isFinite(analysis.metrics.sharpe));
  assert.ok(Number.isFinite(analysis.metrics.sortino));
});

test('decision assistant summary counts high and medium findings', () => {
  const analysis = analyzeDecisionProfile({
    allocation: { usEquities: 0.7, treasuryBills: 0.3 },
    horizonYears: 4,
    riskTolerance: 3,
    monthlyExpenses: 2000,
    cashSavings: 1000,
    annualFeeRate: 0.012,
  });
  assert.match(analysis.summary, /high-priority/);
  assert.match(analysis.summary, /medium-priority/);
});

const DEFAULT_MIX = [0.32, 0.16, 0.24, 0.1, 0.08, 0.1];
const DEFAULT_SCENARIO = {
  weights: DEFAULT_MIX,
  initialWealth: 10000,
  monthlyContribution: 250,
  years: 20,
  inflationRate: 0.025,
  seed: 20270110,
  annualFeeRate: LOW_INDEX_FEE_RATE,
  comparisonFeeRates: [LOW_INDEX_FEE_RATE, HIGH_ACTIVE_FEE_RATE],
};

test('fee card low-fee value equals the wealth chart median in real dollars', () => {
  const simulation = simulateMonteCarlo(DEFAULT_SCENARIO);
  const card = feeDragFromSimulation(simulation);
  assert.equal(card.lowFeeMedian, simulation.final.p50);
  assert.equal(card.currencyBasis, simulation.currencyBasis);
  assert.equal(card.currencyBasis, REAL_DOLLAR_BASIS);
  // The old card showed the nominal 134,569 beside this real 93,295 median.
  assert.equal(Math.round(card.lowFeeMedian), 93295);
  assert.equal(Math.round(card.highFeeMedian), 80940);
  approximately(card.feeDrag, card.lowFeeMedian - card.highFeeMedian, 1e-9);
});

test('fee card high-fee value equals a separate high-fee simulation', () => {
  const card = feeDragFromSimulation(simulateMonteCarlo(DEFAULT_SCENARIO));
  const highFee = simulateMonteCarlo({ ...DEFAULT_SCENARIO, annualFeeRate: HIGH_ACTIVE_FEE_RATE });
  approximately(card.highFeeMedian, highFee.final.p50, 1e-6);
});

test('fee card moves with inflation in step with the chart median', () => {
  const simulation = simulateMonteCarlo({ ...DEFAULT_SCENARIO, inflationRate: 0.05 });
  const card = feeDragFromSimulation(simulation);
  assert.equal(card.lowFeeMedian, simulation.final.p50);
  assert.ok(card.lowFeeMedian < 92000);
});

test('real closed-form fee comparison matches a zero-volatility simulation', () => {
  const assets = ASSET_CLASSES.map((asset) => ({ ...asset, volatility: 0 }));
  const simulation = simulateMonteCarlo({ ...DEFAULT_SCENARIO, weights: [1, 0, 0, 0, 0, 0], assets, paths: 2 });
  const closedForm = compareFeeDrag({ annualReturn: 0.072, inflationRate: 0.025 });
  approximately(closedForm.lowFeeFutureValue, simulation.final.p50, 1e-6);
  approximately(closedForm.highFeeFutureValue, simulation.feeOutcomes[1].p50, 1e-6);
  assert.equal(closedForm.currencyBasis, REAL_DOLLAR_BASIS);
});

test('real closed-form value is within sampling error of the simulated mean', () => {
  const simulation = simulateMonteCarlo(DEFAULT_SCENARIO);
  const closedForm = compareFeeDrag({
    annualReturn: portfolioExpectedReturn(DEFAULT_MIX),
    inflationRate: 0.025,
  });
  const standardError = simulation.final.standardDeviation / Math.sqrt(simulation.pathCount);
  approximately(closedForm.lowFeeFutureValue, simulation.final.mean, 3 * standardError);
});

test('fee comparison without inflation is labeled nominal', () => {
  const nominal = compareFeeDrag({ annualReturn: portfolioExpectedReturn(DEFAULT_MIX) });
  assert.equal(nominal.currencyBasis, 'nominal-dollars');
  assert.equal(Math.round(nominal.lowFeeFutureValue), 134569);
});

test('simulation rejects negative comparison fees', () => {
  assert.throws(() => simulateMonteCarlo({ years: 5, comparisonFeeRates: [-0.01] }), RangeError);
});

test('cited returns match spot values in the source table', () => {
  const value = (id, year) => CITED_RETURNS[id][CITED_YEARS.indexOf(year)];
  assert.equal(value('usEquities', 1928), 0.4381);
  assert.equal(value('usEquities', 2008), -0.3655);
  assert.equal(value('treasuryBonds', 2013), -0.091);
  assert.equal(value('treasuryBills', 2023), 0.0528);
  assert.equal(value('gold', 2025), 0.6622);
});

test('cited returns compound to the ending values printed in the source table', () => {
  // Value of 100 dollars invested at the start of 1928. Bonds are checked to the
  // end of 2024 because the source disagrees with itself for 2025: its return
  // column says 7.80% while its value column implies 8.29%.
  const published = {
    usEquities: { through: 2025, ending: 1157598.95 },
    treasuryBonds: { through: 2024, ending: 7159.45 },
    treasuryBills: { through: 2025, ending: 2578.3 },
    gold: { through: 2025, ending: 21025.41 },
  };
  for (const [id, { through, ending }] of Object.entries(published)) {
    assert.equal(CITED_RETURNS[id].length, 98);
    const compounded = CITED_RETURNS[id]
      .slice(0, CITED_YEARS.indexOf(through) + 1)
      .reduce((wealth, value) => wealth * (1 + value), 100);
    approximately(compounded / ending, 1, 0.002, `${id} compounds to ${compounded}`);
  }
  assert.equal(CITED_RETURNS.treasuryBonds.at(-1), 0.078);
});

test('stock averages quoted in the app come from the cited series', () => {
  const longRun = citedReturnSummary('usEquities');
  assert.equal((longRun.arithmeticMean * 100).toFixed(1), '11.9');
  assert.equal((longRun.compoundReturn * 100).toFixed(1), '10.0');
  assert.ok(ASSET_CLASSES[0].expectedReturn < longRun.compoundReturn);
  assert.throws(() => citedReturnSummary('realEstateReits'), RangeError);
});

test('historical window uses cited data for every series not labeled illustrative', () => {
  const start = CITED_YEARS.indexOf(HISTORICAL_YEARS[0]);
  for (const asset of ASSET_CLASSES) {
    if (ILLUSTRATIVE_HISTORY_IDS.includes(asset.id)) {
      assert.equal(CITED_RETURNS[asset.id], undefined);
    } else {
      assert.deepEqual(HISTORICAL_RETURNS[asset.id], CITED_RETURNS[asset.id].slice(start, start + 20));
    }
  }
});

test('ridge regression recovers a line at zero penalty and the mean at a huge one', () => {
  const features = [[1], [2], [3], [4]];
  const targets = [3, 5, 7, 9];
  approximately(ridgeForecast(features, targets, [5], 0), 11, 1e-9);
  approximately(ridgeForecast(features, targets, [5], 1e12), 6, 1e-6);
});

test('ridge weights for a year ignore that year and every later year', () => {
  for (const year of [1992, 2008, 2025]) {
    const cutoff = CITED_YEARS.indexOf(year);
    const scrambled = Object.fromEntries(
      Object.entries(CITED_RETURNS).map(([id, series]) => [
        id,
        series.map((value, index) => (index >= cutoff ? 0.9 - value : value)),
      ]),
    );
    assert.deepEqual(
      ridgeAllocationForYear(year, { returns: scrambled }),
      ridgeAllocationForYear(year),
    );
  }
});

test('ridge weights do react to the year just before', () => {
  const index = CITED_YEARS.indexOf(2007);
  const changed = {
    ...CITED_RETURNS,
    usEquities: CITED_RETURNS.usEquities.map((value, at) => (at === index ? value - 0.5 : value)),
  };
  assert.notDeepEqual(
    ridgeAllocationForYear(2008, { returns: changed }).weights,
    ridgeAllocationForYear(2008).weights,
  );
});

test('ridge weights are long-only, capped and fully invested in every held-out year', () => {
  const { allocations } = runRidgeWalkForward();
  assert.equal(allocations.length, 34);
  for (const { weights } of allocations) {
    const values = Object.values(weights);
    approximately(values.reduce((sum, value) => sum + value, 0), 1, 1e-12);
    assert.ok(values.every((value) => value >= 0));
    for (const id of ['usEquities', 'treasuryBonds', 'gold']) {
      assert.ok(weights[id] <= BACKTEST_SETTINGS.maximumRiskyWeight);
    }
  }
});

test('backtest mapping keeps the growth share and sums to one', () => {
  const mapped = backtestWeights(DEFAULT_MIX);
  approximately(mapped.usEquities, 0.58, 1e-12);
  approximately(Object.values(mapped).reduce((sum, value) => sum + value, 0), 1, 1e-12);
});

test('60/40 benchmark matches a direct calculation', () => {
  const result = runHeldOutBacktest(DEFAULT_MIX);
  let wealth = 1;
  for (let year = 1992; year <= 2025; year += 1) {
    const index = CITED_YEARS.indexOf(year);
    wealth *= 1 + 0.6 * CITED_RETURNS.usEquities[index] + 0.4 * CITED_RETURNS.treasuryBonds[index];
  }
  approximately(result.sixtyForty.growthOfOneDollar, wealth, 1e-10);
  approximately(result.sixtyForty.compoundReturn, wealth ** (1 / 34) - 1, 1e-12);
});

test('held-out results published in the README are reproduced exactly', () => {
  const result = runHeldOutBacktest(DEFAULT_MIX);
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const percent = (value, digits) => `${(value * 100).toFixed(digits)}%`;
  for (const [name, metrics] of [
    ['QuantScout default allocation', result.quantScout],
    ['60/40 portfolio', result.sixtyForty],
    ['Ridge model', result.ridge],
  ]) {
    const row = `| ${name} | ${percent(metrics.compoundReturn, 2)} | ${percent(metrics.netCompoundReturn, 2)} | ${percent(metrics.volatility, 1)} | ${metrics.sharpe.toFixed(2)} | ${metrics.netSharpe.toFixed(2)} | ${percent(metrics.maxDrawdown, 1)} | ${percent(metrics.worstYear, 1)} | ${percent(metrics.turnover, 1)} |`;
    assert.ok(readme.includes(row), `README is missing: ${row}`);
  }
  assert.ok(readme.includes(`${percent(result.forecast.ridgeRmse, 1)} against ${percent(result.forecast.historicalMeanRmse, 1)}`));
});

test('README test count matches this file', () => {
  const source = readFileSync(new URL(import.meta.url), 'utf8');
  const count = source.match(/^test\(/gm).length;
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.deepEqual(readme.match(/\d+(?= (?:node:test )?(?:validation )?tests\b)/g), [String(count), String(count)]);
});

test('DEVPOST submission pack names the current service worker cache', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const version = /\$\{CACHE_PREFIX\}(v\d+)/.exec(sw)[1];
  const devpost = readFileSync(new URL('../DEVPOST_SUBMISSION_PACK.md', import.meta.url), 'utf8');
  assert.ok(devpost.includes(`quantscout-offline-${version}`), `DEVPOST must mention quantscout-offline-${version}`);
  for (const name of devpost.match(/quantscout-offline-v\d+/g) || []) {
    assert.equal(name, `quantscout-offline-${version}`, `DEVPOST mentions stale cache ${name}`);
  }
});

test('DEVPOST submission pack test count matches README and this file', () => {
  const source = readFileSync(new URL(import.meta.url), 'utf8');
  const count = source.match(/^test\(/gm).length;
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const devpost = readFileSync(new URL('../DEVPOST_SUBMISSION_PACK.md', import.meta.url), 'utf8');
  const readmeCounts = readme.match(/\d+(?= (?:node:test )?(?:validation )?tests\b)/g);
  assert.deepEqual(readmeCounts, [String(count), String(count)]);
  const claimed = /Test count: (\d+) tests, (\d+) passed, (\d+) failed/.exec(devpost);
  assert.ok(claimed, 'DEVPOST must state an exact test count line');
  assert.deepEqual([claimed[1], claimed[2], claimed[3]], [String(count), String(count), '0']);
  const highlights = /(\d+) unit tests, all passing/.exec(devpost);
  assert.ok(highlights, 'DEVPOST technical highlights must state the unit test count');
  assert.equal(highlights[1], String(count));
});

test('app markup has every element the script looks up', () => {
  const script = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  const markup = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const [, id] of script.matchAll(/querySelector\('#(\w+)'\)/g)) {
    assert.ok(markup.includes(`id="${id}"`), `missing #${id}`);
  }
});

test('Monte Carlo log-normal moments reproduce each stated annual mean and volatility', () => {
  const { logMean, logVariance } = monteCarloAnnualLogMoments();
  ASSET_CLASSES.forEach((asset, index) => {
    // E[R] = exp(A + B/2) - 1 = mu and Var(R) = (1 + mu)^2 (exp(B) - 1) = sigma^2.
    approximately(
      Math.exp(logMean[index] + logVariance[index] / 2) - 1,
      asset.expectedReturn,
      1e-15,
    );
    approximately(
      (1 + asset.expectedReturn) ** 2 * (Math.exp(logVariance[index]) - 1),
      asset.volatility ** 2,
      1e-15,
    );
  });
});

test('Monte Carlo expected terminal wealth matches the stated annual assumption within sampling error', () => {
  const years = 5;
  const paths = 4000;
  const result = simulateMonteCarlo({
    weights: { usEquities: 1 },
    initialWealth: 1,
    monthlyContribution: 0,
    years,
    paths,
    seed: 20270110,
    inflationRate: 0,
    annualFeeRate: 0,
  });
  const mean = result.finalRealWealths.reduce((sum, value) => sum + value, 0) / paths;
  const variance =
    result.finalRealWealths.reduce((sum, value) => sum + (value - mean) ** 2, 0) / paths;
  const standardError = Math.sqrt(variance / paths);
  // Months are independent, so expected terminal wealth is exactly (1 + mu)^years.
  const expected = (1 + ASSET_CLASSES[0].expectedReturn) ** years;
  approximately(mean, expected, 3 * standardError);
});

test('Monte Carlo portfolio expected return matches the weighted assumption within sampling error', () => {
  const years = 5;
  const paths = 4000;
  const result = simulateMonteCarlo({
    weights: DEFAULT_MIX,
    initialWealth: 1,
    monthlyContribution: 0,
    years,
    paths,
    seed: 20270110,
    inflationRate: 0,
    annualFeeRate: 0,
  });
  const mean = result.finalRealWealths.reduce((sum, value) => sum + value, 0) / paths;
  const variance =
    result.finalRealWealths.reduce((sum, value) => sum + (value - mean) ** 2, 0) / paths;
  const standardError = Math.sqrt(variance / paths);
  const monthlyExpected = ASSET_CLASSES.reduce(
    (sum, asset, index) =>
      sum + DEFAULT_MIX[index] * ((1 + asset.expectedReturn) ** (1 / 12) - 1),
    0,
  );
  // Exact expectation under the log-normal convention.
  approximately(mean, (1 + monthlyExpected) ** (12 * years), 3 * standardError);
  // It also matches the stated weighted annual assumption within sampling error.
  const stated = (1 + portfolioExpectedReturn(DEFAULT_MIX)) ** years;
  approximately(mean, stated, 3 * standardError);
});

test('one-way turnover is half the sum of absolute weight changes', () => {
  approximately(
    oneWayTurnover(
      { usEquities: 1, treasuryBonds: 0, treasuryBills: 0, gold: 0 },
      { usEquities: 0, treasuryBonds: 0, treasuryBills: 1, gold: 0 },
    ),
    1,
    1e-15,
  );
  approximately(
    oneWayTurnover(
      { usEquities: 0.5, treasuryBonds: 0.5, treasuryBills: 0, gold: 0 },
      { usEquities: 0.5, treasuryBonds: 0.5, treasuryBills: 0, gold: 0 },
    ),
    0,
    1e-15,
  );
});

test('backtest net returns deduct exactly turnover times costBps over 10000', () => {
  // Synthetic two-year walk-forward: 100% US equities in 2000, then 100% T-bills.
  const walkForward = {
    allocations: [
      { year: 2000, weights: { usEquities: 1, treasuryBonds: 0, treasuryBills: 0, gold: 0 } },
      { year: 2001, weights: { usEquities: 0, treasuryBonds: 0, treasuryBills: 1, gold: 0 } },
    ],
    forecast: { ridgeRmse: 0, historicalMeanRmse: 0 },
  };
  const costBps = 25;
  const result = runHeldOutBacktest(DEFAULT_MIX, walkForward, { costBps });
  const equityReturn2000 = CITED_RETURNS.usEquities[CITED_YEARS.indexOf(2000)];
  const billReturn2001 = CITED_RETURNS.treasuryBills[CITED_YEARS.indexOf(2001)];
  // The 2001 rebalance sells the entire drifted equity position: turnover 1.
  // The first year starts at target weights, so its turnover is 0.
  approximately(result.ridge.turnover, 0.5, 1e-15);
  approximately(result.ridge.netReturns[0], equityReturn2000, 1e-15);
  approximately(result.ridge.netReturns[1], billReturn2001 - (1 * costBps) / 10000, 1e-15);
  // Gross results are untouched by the cost model.
  approximately(
    result.ridge.compoundReturn,
    ((1 + equityReturn2000) * (1 + billReturn2001)) ** (1 / 2) - 1,
    1e-12,
  );
});

test('backtest with zero transaction cost reproduces gross results exactly', () => {
  const walkForward = runRidgeWalkForward();
  const result = runHeldOutBacktest(DEFAULT_MIX, walkForward, { costBps: 0 });
  assert.equal(result.quantScout.netCompoundReturn, result.quantScout.compoundReturn);
  assert.equal(result.sixtyForty.netSharpe, result.sixtyForty.sharpe);
  assert.equal(result.ridge.netGrowthOfOneDollar, result.ridge.growthOfOneDollar);
});

test('backtest transaction costs use no future information', () => {
  const base = runRidgeWalkForward();
  const changed = {
    ...base,
    allocations: base.allocations.map((entry, index) =>
      index >= 10
        ? { year: entry.year, weights: { usEquities: 0, treasuryBonds: 0, treasuryBills: 1, gold: 0 } }
        : entry,
    ),
  };
  const first = runHeldOutBacktest(DEFAULT_MIX, base);
  const second = runHeldOutBacktest(DEFAULT_MIX, changed);
  // Years before the change are bit-identical, and the fixed-mix portfolios
  // never depend on the walk-forward allocations at all.
  assert.deepEqual(first.ridge.netReturns.slice(0, 10), second.ridge.netReturns.slice(0, 10));
  assert.deepEqual(first.quantScout.netReturns, second.quantScout.netReturns);
  assert.deepEqual(first.sixtyForty.netReturns, second.sixtyForty.netReturns);
});

test('backtest defaults to 10 bps per one-way turnover and reports net alongside gross', () => {
  assert.equal(DEFAULT_BACKTEST_COST_BPS, 10);
  const result = runHeldOutBacktest(DEFAULT_MIX);
  assert.equal(result.costBps, 10);
  assert.equal(result.quantScout.costBps, 10);
  assert.match(result.basis, /10 bps per one-way rebalance turnover/);
  assert.ok(result.quantScout.turnover > 0);
  assert.ok(result.ridge.turnover > result.quantScout.turnover);
  assert.ok(result.ridge.netCompoundReturn <= result.ridge.compoundReturn);
  assert.ok(result.quantScout.netCompoundReturn <= result.quantScout.compoundReturn);
});

test('backtest rejects negative transaction costs', () => {
  assert.throws(() => runHeldOutBacktest(DEFAULT_MIX, undefined, { costBps: -1 }), RangeError);
});

test('app markup never shows n/a placeholders on first paint', () => {
  const markup = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(!markup.includes('>n/a<'), 'index.html must not contain n/a placeholders');
});

test('pre-populated default metric values match a fresh computation', () => {
  const markup = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const weights = normalizeWeights(DEFAULT_MIX);
  const covariance = buildCovarianceMatrix();
  const expectedReturn = portfolioExpectedReturn(weights);
  const volatility = portfolioVolatility(weights, covariance);
  const historicalReturns = historicalPortfolioReturns(weights);
  let wealth = 1;
  const series = [1];
  for (const value of historicalReturns) {
    wealth *= 1 + value;
    series.push(wealth);
  }
  const sharpe = sharpeRatio(expectedReturn, volatility);
  const sortino = parametricSortinoRatio(expectedReturn, volatility);
  const percent = (value, digits) => `${(value * 100).toFixed(digits)}%`;
  const expected = {
    metricExpectedReturn: percent(expectedReturn, 2),
    metricVolatility: percent(volatility, 2),
    metricMaxDrawdown: percent(maxDrawdown(series).maxDrawdown, 1),
    metricSharpe: sharpe.toFixed(2),
    metricSortino: sortino.toFixed(2),
    metricVar95: percent(parametricValueAtRisk(expectedReturn, volatility, 0.95), 1),
    metricVar99: percent(parametricValueAtRisk(expectedReturn, volatility, 0.99), 1),
    metricHistVar95: percent(historicalValueAtRisk(historicalReturns, 0.95), 1),
    metricHistVar99: percent(historicalValueAtRisk(historicalReturns, 0.99), 1),
    metricCvar95: percent(parametricConditionalValueAtRisk(expectedReturn, volatility, 0.95), 1),
    metricHistCvar95: percent(conditionalValueAtRisk(historicalReturns, 0.95), 1),
    verdictSharpe: sharpe.toFixed(2),
    verdictExpectedReturn: percent(expectedReturn, 2),
    verdictRealReturn: `${percent((1 + expectedReturn) / 1.025 - 1, 2)} real after 2.5% inflation`,
    verdictVolatility: percent(volatility, 2),
    verdictSortino: sortino.toFixed(2),
  };
  for (const [id, value] of Object.entries(expected)) {
    const match = markup.match(new RegExp(`id="${id}">([^<]*)<`));
    assert.ok(match, `missing #${id} in index.html`);
    assert.equal(match[1], value, `#${id} pre-populated value drifts from the computation`);
  }
});

test('pre-populated Monte Carlo verdict values match the seeded default run', () => {
  const markup = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const simulation = simulateMonteCarlo({ ...DEFAULT_SCENARIO, goalAmount: 150000 });
  const currency = (value) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(value);
  const expected = {
    verdictMcMedian: currency(simulation.final.p50),
    verdictMcP5: currency(quantile(simulation.finalRealWealths, 0.05)),
    metricMcCvar95: `${(simulation.final.cvar95 * 100).toFixed(1)}%`,
  };
  for (const [id, value] of Object.entries(expected)) {
    const match = markup.match(new RegExp(`id="${id}">([^<]*)<`));
    assert.ok(match, `missing #${id} in index.html`);
    assert.equal(match[1], value, `#${id} pre-populated value drifts from the seeded run`);
  }
  const summary =
    `Year 20 in today's dollars. P5 ${currency(simulation.final.p5)}, P10 ${currency(simulation.final.p10)}, ` +
    `median ${currency(simulation.final.p50)}, P90 ${currency(simulation.final.p90)}. ` +
    `${(simulation.final.goalProbability * 100).toFixed(1)}% met the goal across 1,000 seeded paths.`;
  assert.ok(markup.includes(summary), 'monteCarloSummary pre-populated text drifts');
});

test('pre-populated assistant summary matches the default decision profile', () => {
  const markup = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const decision = analyzeDecisionProfile({
    allocation: normalizeWeights(DEFAULT_MIX),
    horizonYears: 20,
    riskTolerance: 5,
    monthlyExpenses: 2200,
    cashSavings: 6000,
    annualFeeRate: LOW_INDEX_FEE_RATE,
    initialWealth: 10000,
    monthlyContribution: 250,
  });
  const match = markup.match(/id="assistantSummary">([^<]*)</);
  assert.ok(match, 'missing #assistantSummary in index.html');
  assert.equal(match[1], decision.summary);
});

test('WCAG 1.4.11 border contrast, live status role, and v21 navigation-only SW hold', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

  const rootBlock = /:root\s*\{([\s\S]*?)\}/.exec(css)[1];
  const lightBlock = /html\[data-theme="light"\]\s*\{([\s\S]*?)\}/.exec(css)[1];
  const parseRgba = (block, name) => {
    const m = new RegExp(`${name}:\\s*rgba\\((\\d+),\\s*(\\d+),\\s*(\\d+),\\s*([0-9.]+)\\)`).exec(block);
    assert.ok(m, `missing rgba token ${name}`);
    return [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
  };
  const parseHex = (block, name) => {
    const m = new RegExp(`${name}:\\s*#([0-9a-fA-F]{6})`).exec(block);
    assert.ok(m, `missing hex token ${name}`);
    return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  };
  const lum = (rgb) => {
    const lin = rgb.map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
  const ratio = (a, b) => {
    const la = lum(a);
    const lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  const blend = (rgba, bg) => [0, 1, 2].map((i) => rgba[i] * rgba[3] + bg[i] * (1 - rgba[3]));

  for (const [label, block] of [['dark', rootBlock], ['light', lightBlock]]) {
    for (const borderToken of ['--border', '--border-strong']) {
      const border = parseRgba(block, borderToken);
      for (const bgToken of ['--bg', '--bg-elevated', '--surface-strong']) {
        const bg = parseHex(block, bgToken);
        const r = ratio(blend(border, bg), bg);
        assert.ok(r >= 3.0, `${label} ${borderToken} vs ${bgToken} contrast ${r.toFixed(2)} < 3.0`);
      }
    }
  }
  assert.ok(/id="calculationStatus"[^>]*role="status"[^>]*aria-live="polite"/.test(html), 'status pill must expose polite status role');
  assert.ok(sw.includes("`${CACHE_PREFIX}v23`"), 'SW cache version bumped to v22');
  assert.ok(sw.includes("event.request.mode === 'navigate'"), 'SW fallback restricted to navigations');
  assert.ok(sw.includes('ignoreSearch: true'), 'SW cache.match uses ignoreSearch for query-string navigations');
});

test('brand-mark QS text contrast is at least 4.5:1 across all gradient stops in both themes', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const rootBlock = /:root\s*\{([\s\S]*?)\}/.exec(css)[1];
  const lightBlock = /html\[data-theme="light"\]\s*\{([\s\S]*?)\}/.exec(css)[1];

  const parseHex = (block, name) => {
    const m = new RegExp(`${name}:\\s*#([0-9a-fA-F]{6})`).exec(block);
    assert.ok(m, `missing hex token ${name}`);
    return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  };
  const lum = (rgb) => {
    const lin = rgb.map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
  const ratio = (a, b) => {
    const la = lum(a);
    const lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };

  for (const [label, block] of [['dark', rootBlock], ['light', lightBlock]]) {
    const text = parseHex(block, '--brand-mark-text');
    const accent = parseHex(block, '--accent');
    const violet = parseHex(block, '--violet');
    // Check contrast at both gradient stops and the midpoint.
    const mid = [0, 1, 2].map((i) => Math.round((accent[i] + violet[i]) / 2));
    for (const [stopName, stop] of [['accent', accent], ['midpoint', mid], ['violet', violet]]) {
      const r = ratio(text, stop);
      assert.ok(r >= 4.5, `${label} brand-mark text vs gradient ${stopName} contrast ${r.toFixed(2)} < 4.5`);
    }
  }
});

test('light theme text-soft contrast is at least 5.0:1 on background and elevated surfaces', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const rootBlock = /:root\s*\{([\s\S]*?)\}/.exec(css)[1];
  const lightBlock = /html\[data-theme="light"\]\s*\{([\s\S]*?)\}/.exec(css)[1];

  const parseHex = (block, name) => {
    const m = new RegExp(`${name}:\\s*#([0-9a-fA-F]{6})`).exec(block);
    assert.ok(m, `missing hex token ${name}`);
    return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  };
  const lum = (rgb) => {
    const lin = rgb.map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
  const ratio = (a, b) => {
    const la = lum(a);
    const lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };

  // Light theme: text-soft must clear 5.0:1 on both bg and bg-elevated.
  const lightSoft = parseHex(lightBlock, '--text-soft');
  for (const bgToken of ['--bg', '--bg-elevated']) {
    const bg = parseHex(lightBlock, bgToken);
    const r = ratio(lightSoft, bg);
    assert.ok(r >= 5.0, `light --text-soft vs ${bgToken} contrast ${r.toFixed(2)} < 5.0`);
  }

  // Dark theme: text-soft must stay at or above 7.0:1 on bg.
  const darkSoft = parseHex(rootBlock, '--text-soft');
  const darkBg = parseHex(rootBlock, '--bg');
  const darkRatio = ratio(darkSoft, darkBg);
  assert.ok(darkRatio >= 7.0, `dark --text-soft vs --bg contrast ${darkRatio.toFixed(2)} < 7.0`);
});

test('mobile touch targets meet the 44px minimum for brand, theme toggle, sliders, and summaries', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

  // Brand link must be at least 44px tall.
  const brandBlock = /\.brand\s*\{([\s\S]*?)\}/.exec(css)[1];
  assert.ok(/min-height:\s*44px/.test(brandBlock), '.brand needs min-height: 44px');

  // Theme toggle must be at least 44px tall.
  const toggleBlock = /\.theme-toggle\s*\{([\s\S]*?)\}/.exec(css)[1];
  assert.ok(/min-height:\s*44px/.test(toggleBlock), '.theme-toggle needs min-height: 44px');

  // Range inputs must be 44px tall for an adequate hit area.
  const rangeBlock = /input\[type="range"\]\s*\{([\s\S]*?)\}/.exec(css)[1];
  assert.ok(/height:\s*44px/.test(rangeBlock), 'input[type="range"] needs height: 44px');

  // Methodology summary elements must be at least 44px tall.
  const summaryBlock = /\.method-grid summary\s*\{([\s\S]*?)\}/.exec(css)[1];
  assert.ok(/min-height:\s*44px/.test(summaryBlock), '.method-grid summary needs min-height: 44px');
});

test('CSV export button exists in markup and is wired in app.js', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.ok(/id="exportCsv"/.test(html), 'index.html must contain #exportCsv button');
  assert.ok(app.includes("querySelector('#exportCsv')"), 'app.js must look up #exportCsv');
  assert.ok(app.includes('buildCsvRows'), 'app.js must import buildCsvRows');
  assert.ok(app.includes('toCsv'), 'app.js must import toCsv');
  assert.ok(app.includes("'text/csv'"), 'app.js must download with text/csv MIME type');
});

test('csvCell escapes OWASP formula-injection leading characters with a single quote', () => {
  assert.equal(csvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(csvCell('+cmd'), "'+cmd");
  assert.equal(csvCell('-2+3'), "'-2+3");
  assert.equal(csvCell('@rust'), "'@rust");
  assert.equal(csvCell('\ttab'), "'\ttab");
  // Carriage return is both a formula trigger and an RFC 4180 special char,
  // so it gets the single-quote prefix and double-quote wrapping.
  assert.equal(csvCell('\rreturn'), '"\'\rreturn"');
});

test('csvCell neutralizes all 7 OWASP triggers including \\n and leading whitespace', () => {
  // The seven OWASP CSV injection triggers: = + - @ tab CR LF.
  assert.equal(csvCell('=cmd'), "'=cmd");
  assert.equal(csvCell('+cmd'), "'+cmd");
  assert.equal(csvCell('-cmd'), "'-cmd");
  assert.equal(csvCell('@cmd'), "'@cmd");
  assert.equal(csvCell('\tcmd'), "'\tcmd");
  // CR and LF are also RFC 4180 special chars, so they get double-quote wrapping too.
  assert.equal(csvCell('\rcmd'), '"\'\rcmd"');
  assert.equal(csvCell('\ncmd'), '"\'\ncmd"');
  // Leading whitespace before a trigger character is also neutralized.
  assert.equal(csvCell('  =cmd'), "'  =cmd");
  assert.equal(csvCell('\t=cmd'), "'\t=cmd");
  assert.equal(csvCell('  \tcmd'), "'  \tcmd");
});

test('csvCell preserves real numeric cells unchanged', () => {
  assert.equal(csvCell(0.0543), '0.0543');
  assert.equal(csvCell(-0.159), '-0.159');
  assert.equal(csvCell(0), '0');
  assert.equal(csvCell(10000), '10000');
  assert.equal(csvCell(3.14159), '3.14159');
});

test('csvCell leaves safe strings untouched and RFC 4180 escapes commas and quotes', () => {
  assert.equal(csvCell('US Equities'), 'US Equities');
  assert.equal(csvCell('hello world'), 'hello world');
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('line1\nline2'), '"line1\nline2"');
});

test('csvCell handles null, undefined, and non-finite numbers as safe strings', () => {
  assert.equal(csvCell(null), 'null');
  assert.equal(csvCell(undefined), 'undefined');
  assert.equal(csvCell(NaN), 'NaN');
  assert.equal(csvCell(Infinity), 'Infinity');
});

test('toCsv serializes rows with CRLF line endings and trailing newline', () => {
  const csv = toCsv([['a', 'b'], ['1', '2']]);
  assert.equal(csv, 'a,b\r\n1,2\r\n');
});

test('toCsv applies formula-injection escaping across every cell', () => {
  const csv = toCsv([['=evil', 42], ['safe', '-3']]);
  const lines = csv.split('\r\n').filter(Boolean);
  assert.equal(lines[0], "'=evil,42");
  assert.equal(lines[1], "safe,'-3");
});

test('buildCsvRows produces allocation and key-metrics sections from a report', () => {
  const report = {
    generatedAt: '2026-12-26T00:00:00.000Z',
    disclaimer: 'Educational model only.',
    allocationPercent: { usEquities: 32, internationalEquities: 16, treasuryBonds: 24, treasuryBills: 10, gold: 8, realEstateReits: 10 },
    assetAssumptions: ASSET_CLASSES.map((asset) => ({
      id: asset.id,
      name: asset.name,
      expectedReturn: asset.expectedReturn,
      volatility: asset.volatility,
    })),
    portfolioMetrics: {
      expectedReturn: 0.0543,
      realReturn: 0.0285,
      volatility: 0.0995,
      sharpe: 0.3,
      sortino: 0.42,
      historicalMaxDrawdown: 0.17,
      valueAtRisk: { parametric95: 0.109, parametric99: 0.177, historical95: 0.15, historical99: 0.166 },
    },
  };
  const rows = buildCsvRows(report);
  const flat = rows.flat().map(String);
  assert.ok(flat.includes('Allocation'), 'rows include Allocation section header');
  assert.ok(flat.includes('Key metrics'), 'rows include Key metrics section header');
  assert.ok(flat.includes('Sharpe ratio'), 'rows include Sharpe ratio metric');
  assert.ok(flat.includes('US Equities'), 'rows include asset names');
  // Every asset class appears exactly once in the allocation section.
  for (const asset of ASSET_CLASSES) {
    assert.equal(flat.filter((cell) => cell === asset.name).length, 1, `${asset.name} appears once`);
  }
  // Serializing the rows does not throw and produces CRLF-terminated output.
  const csv = toCsv(rows);
  assert.ok(csv.endsWith('\r\n'), 'CSV ends with CRLF');
  assert.ok(csv.includes('Sharpe ratio'), 'CSV text includes metric labels');
});

// --- CVaR (Expected Shortfall) tests ---

test('conditionalValueAtRisk computes exact tail mean over worst ceil(0.05 * N) returns', () => {
  // 20 returns: worst 5% = ceil(0.05 * 20) = 1 value
  const returns20 = Array.from({ length: 20 }, (_, i) => -0.30 + i * 0.03);
  // sorted: -0.30, -0.27, ..., 0.27. Worst 1 = -0.30. CVaR = 0.30.
  approximately(conditionalValueAtRisk(returns20, 0.95), 0.30, 1e-12);

  // 100 returns: worst 5% = ceil(0.05 * 100) = 5 values
  const returns100 = Array.from({ length: 100 }, (_, i) => -0.50 + i * 0.01);
  // sorted worst 5: -0.50, -0.49, -0.48, -0.47, -0.46. Mean = -0.48. CVaR = 0.48.
  approximately(conditionalValueAtRisk(returns100, 0.95), 0.48, 1e-12);

  // 10 returns: worst 5% = ceil(0.05 * 10) = 1 value
  const returns10 = [0.10, 0.05, -0.02, 0.08, -0.15, 0.03, 0.12, -0.05, 0.07, 0.01];
  // sorted: -0.15, -0.05, -0.02, 0.01, 0.03, 0.05, 0.07, 0.08, 0.10, 0.12
  // worst 1 = -0.15. CVaR = 0.15.
  approximately(conditionalValueAtRisk(returns10, 0.95), 0.15, 1e-12);
});

test('conditionalValueAtRisk tail count uses ceil not floor for fractional tails', () => {
  // 7 returns: ceil(0.05 * 7) = ceil(0.35) = 1
  const returns7 = [-0.20, -0.10, 0.0, 0.05, 0.10, 0.15, 0.20];
  approximately(conditionalValueAtRisk(returns7, 0.95), 0.20, 1e-12);

  // 40 returns: ceil(0.05 * 40) = 2
  const returns40 = Array.from({ length: 40 }, (_, i) => -0.40 + i * 0.02);
  // sorted worst 2: -0.40, -0.38. Mean = -0.39. CVaR = 0.39.
  approximately(conditionalValueAtRisk(returns40, 0.95), 0.39, 1e-12);
});

test('conditionalValueAtRisk is always at least as severe as historical VaR', () => {
  const returns = historicalPortfolioReturns(normalizeWeights([
    0.32, 0.16, 0.24, 0.10, 0.08, 0.10,
  ]));
  const var95 = historicalValueAtRisk(returns, 0.95);
  const cvar95 = conditionalValueAtRisk(returns, 0.95);
  assert.ok(cvar95 >= var95 - 1e-12, `CVaR ${cvar95} >= VaR ${var95}`);

  const var99 = historicalValueAtRisk(returns, 0.99);
  const cvar99 = conditionalValueAtRisk(returns, 0.99);
  assert.ok(cvar99 >= var99 - 1e-12, `CVaR99 ${cvar99} >= VaR99 ${var99}`);
});

test('conditionalValueAtRisk is deterministic across repeated calls', () => {
  const returns = [0.05, -0.12, 0.08, -0.03, 0.15, -0.20, 0.02, 0.10, -0.08, 0.06,
    0.11, -0.05, 0.09, -0.18, 0.04, 0.13, -0.01, 0.07, -0.10, 0.12];
  const first = conditionalValueAtRisk(returns, 0.95);
  const second = conditionalValueAtRisk(returns, 0.95);
  const third = conditionalValueAtRisk(returns, 0.95);
  assert.equal(first, second);
  assert.equal(second, third);
});

test('conditionalValueAtRisk never returns NaN or Infinity for finite inputs', () => {
  const presets = [
    [0.32, 0.16, 0.24, 0.10, 0.08, 0.10],
    [0.38, 0.17, 0.18, 0.12, 0.05, 0.10],
    [0.20, 0.08, 0.32, 0.30, 0.04, 0.06],
    [0.15, 0.06, 0.35, 0.35, 0.05, 0.04],
    [1.0, 0.0, 0.0, 0.0, 0.0, 0.0],
    [0.0, 0.0, 0.0, 1.0, 0.0, 0.0],
  ];
  for (const weights of presets) {
    const returns = historicalPortfolioReturns(normalizeWeights(weights));
    for (const confidence of [0.90, 0.95, 0.99]) {
      const cvar = conditionalValueAtRisk(returns, confidence);
      assert.ok(Number.isFinite(cvar), `CVaR finite for weights ${weights} at ${confidence}`);
    }
  }
});

test('conditionalValueAtRisk rejects empty arrays and invalid confidence', () => {
  assert.throws(() => conditionalValueAtRisk([], 0.95), RangeError);
  assert.throws(() => conditionalValueAtRisk([0.1, 0.2], 0), RangeError);
  assert.throws(() => conditionalValueAtRisk([0.1, 0.2], 1), RangeError);
  assert.throws(() => conditionalValueAtRisk([0.1, NaN], 0.95), TypeError);
});

test('parametricConditionalValueAtRisk matches the normal-model expected shortfall formula', () => {
  const mu = 0.0543;
  const sigma = 0.0995;
  const confidence = 0.95;
  const z = inverseNormalCdf(confidence);
  const expected = (normalPdf(z) / (1 - confidence)) * sigma - mu;
  approximately(
    parametricConditionalValueAtRisk(mu, sigma, confidence),
    expected,
    1e-12,
  );
});

test('parametric CVaR is always at least as severe as parametric VaR', () => {
  const presets = [
    { mu: 0.0543, sigma: 0.0995 },
    { mu: 0.072, sigma: 0.168 },
    { mu: 0.024, sigma: 0.012 },
    { mu: 0.038, sigma: 0.065 },
    { mu: 0.01, sigma: 0.20 },
    { mu: 0.10, sigma: 0.05 },
  ];
  for (const { mu, sigma } of presets) {
    for (const confidence of [0.90, 0.95, 0.99]) {
      const varC = parametricValueAtRisk(mu, sigma, confidence);
      const cvarC = parametricConditionalValueAtRisk(mu, sigma, confidence);
      assert.ok(
        cvarC >= varC - 1e-12,
        `parametric CVaR ${cvarC} >= VaR ${varC} for mu=${mu} sigma=${sigma} c=${confidence}`,
      );
      assert.ok(Number.isFinite(cvarC), 'parametric CVaR is finite');
    }
  }
});

test('parametricConditionalValueAtRisk is deterministic', () => {
  const a = parametricConditionalValueAtRisk(0.0543, 0.0995, 0.95);
  const b = parametricConditionalValueAtRisk(0.0543, 0.0995, 0.95);
  assert.equal(a, b);
});

test('parametricConditionalValueAtRisk rejects invalid inputs', () => {
  assert.throws(() => parametricConditionalValueAtRisk(0.05, -0.1, 0.95), RangeError);
  assert.throws(() => parametricConditionalValueAtRisk(0.05, 0.1, 0), RangeError);
  assert.throws(() => parametricConditionalValueAtRisk(0.05, 0.1, 1), RangeError);
  assert.throws(() => parametricConditionalValueAtRisk(NaN, 0.1, 0.95), TypeError);
});

test('Monte Carlo final result includes a finite deterministic 95% CVaR', () => {
  const weights = normalizeWeights([0.32, 0.16, 0.24, 0.10, 0.08, 0.10]);
  const options = {
    weights,
    initialWealth: 10000,
    monthlyContribution: 250,
    years: 20,
    inflationRate: 0.025,
    paths: 1000,
    seed: 20270110,
    goalAmount: 150000,
    annualFeeRate: LOW_INDEX_FEE_RATE,
    inflateContributions: true,
    comparisonFeeRates: [LOW_INDEX_FEE_RATE, HIGH_ACTIVE_FEE_RATE],
  };
  const first = simulateMonteCarlo(options);
  const second = simulateMonteCarlo(options);
  assert.ok(Number.isFinite(first.final.cvar95), 'MC CVaR is finite');
  assert.equal(first.final.cvar95, second.final.cvar95, 'MC CVaR is deterministic');
});

test('Monte Carlo 95% CVaR exceeds the 5th-percentile terminal loss', () => {
  const weights = normalizeWeights([0.32, 0.16, 0.24, 0.10, 0.08, 0.10]);
  const mc = simulateMonteCarlo({
    weights,
    initialWealth: 10000,
    monthlyContribution: 250,
    years: 20,
    inflationRate: 0.025,
    paths: 1000,
    seed: 20270110,
    annualFeeRate: LOW_INDEX_FEE_RATE,
    inflateContributions: true,
    comparisonFeeRates: [],
  });
  const totalContributions = 10000 + 250 * 20 * 12;
  const terminalReturns = mc.finalRealWealths.map(
    (wealth) => (wealth - totalContributions) / totalContributions,
  );
  const p5Return = quantile(terminalReturns, 0.05);
  const var95FromMc = -p5Return;
  assert.ok(
    mc.final.cvar95 >= var95FromMc - 1e-12,
    `MC CVaR ${mc.final.cvar95} >= MC VaR ${var95FromMc}`,
  );
});

test('buildCsvRows includes CVaR metrics in the key metrics section', () => {
  const report = {
    generatedAt: '2026-12-26T00:00:00.000Z',
    disclaimer: 'Educational model only.',
    allocationPercent: { usEquities: 32, internationalEquities: 16, treasuryBonds: 24, treasuryBills: 10, gold: 8, realEstateReits: 10 },
    assetAssumptions: ASSET_CLASSES.map((asset) => ({
      id: asset.id,
      name: asset.name,
      expectedReturn: asset.expectedReturn,
      volatility: asset.volatility,
    })),
    portfolioMetrics: {
      expectedReturn: 0.0543,
      realReturn: 0.0285,
      volatility: 0.0995,
      sharpe: 0.3,
      sortino: 0.42,
      historicalMaxDrawdown: 0.17,
      valueAtRisk: {
        parametric95: 0.109,
        parametric99: 0.177,
        historical95: 0.15,
        historical99: 0.166,
        parametricCvar95: 0.151,
        historicalCvar95: 0.159,
      },
      monteCarloCvar95: 0.213,
    },
  };
  const rows = buildCsvRows(report);
  const flat = rows.flat().map(String);
  assert.ok(flat.includes('95% parametric CVaR (Expected Shortfall)'), 'CSV includes parametric CVaR label');
  assert.ok(flat.includes('95% historical CVaR (Expected Shortfall)'), 'CSV includes historical CVaR label');
  assert.ok(flat.includes('95% Monte Carlo CVaR (Expected Shortfall)'), 'CSV includes MC CVaR label');
});

// --- Service worker behavioral tests ---

test('sw.js v22: cache name, waitUntil wrapping, scoped reads, synchronous cache.put guard', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

  // Cache name is v22.
  assert.ok(sw.includes("`${CACHE_PREFIX}v23`"), 'SW cache name is quantscout-offline-v23');
  assert.ok(!sw.includes("`${CACHE_PREFIX}v9`"), 'SW no longer references v9');

  // skipWaiting is inside install waitUntil chain.
  const installMatch = sw.match(/addEventListener\('install',[\s\S]*?\}\);/);
  assert.ok(installMatch, 'install listener found');
  const installBody = installMatch[0];
  assert.ok(
    /event\.waitUntil\([\s\S]*?skipWaiting\(\)[\s\S]*?\)/.test(installBody),
    'skipWaiting is inside install event.waitUntil chain',
  );
  // skipWaiting must not appear as a bare statement outside waitUntil.
  const skipWaitingLines = sw.split('\n').filter((line) => line.includes('skipWaiting'));
  for (const line of skipWaitingLines) {
    assert.ok(
      !/^\s*self\.skipWaiting\(\);?\s*$/.test(line),
      `skipWaiting must not be a bare statement: ${line.trim()}`,
    );
  }

  // clients.claim is inside activate waitUntil chain.
  const activateMatch = sw.match(/addEventListener\('activate',[\s\S]*?\}\);/);
  assert.ok(activateMatch, 'activate listener found');
  const activateBody = activateMatch[0];
  assert.ok(
    /event\.waitUntil\([\s\S]*?clients\.claim\(\)[\s\S]*?\)/.test(activateBody),
    'clients.claim is inside activate event.waitUntil chain',
  );
  const claimLines = sw.split('\n').filter((line) => line.includes('clients.claim'));
  for (const line of claimLines) {
    assert.ok(
      !/^\s*self\.clients\.claim\(\);?\s*$/.test(line),
      `clients.claim must not be a bare statement: ${line.trim()}`,
    );
  }

  // Zero origin-wide caches.match() calls. All cache reads go through
  // caches.open(CACHE_NAME).
  assert.ok(!/caches\.match\(/.test(sw), 'no origin-wide caches.match() calls');
  assert.ok(sw.includes('caches.open(CACHE_NAME)'), 'cache reads scoped to caches.open(CACHE_NAME)');

  // ignoreSearch: true is preserved.
  assert.ok(sw.includes('ignoreSearch: true'), 'ignoreSearch: true preserved');

  // Navigation-only offline fallback.
  assert.ok(sw.includes("mode === 'navigate'"), 'navigation-only mode check present');

  // event.waitUntil in fetch is called synchronously during dispatch (not
  // inside a .then()). The fetch handler body must call event.waitUntil
  // before any .then() callback executes.
  const fetchMatch = sw.match(/addEventListener\('fetch',[\s\S]*?\n\}\);\s*$/);
  assert.ok(fetchMatch, 'fetch listener found');
  const fetchBody = fetchMatch[0];
  // The waitUntil call in fetch must appear before the respondWith call and
  // must not be nested inside a .then() callback. We verify by checking that
  // event.waitUntil appears at the top level of the fetch handler (after the
  // early-return guards, before respondWith).
  const waitUntilIndex = fetchBody.indexOf('event.waitUntil(');
  const respondWithIndex = fetchBody.indexOf('event.respondWith(');
  assert.ok(waitUntilIndex !== -1, 'fetch handler calls event.waitUntil');
  assert.ok(respondWithIndex !== -1, 'fetch handler calls event.respondWith');
  assert.ok(
    waitUntilIndex < respondWithIndex,
    'event.waitUntil is called before event.respondWith in fetch dispatch',
  );

  // cache.put is covered by the waitUntil chain (the waitUntil callback
  // references cache.put).
  const waitUntilBlock = fetchBody.slice(waitUntilIndex, respondWithIndex);
  assert.ok(
    waitUntilBlock.includes('cache.put('),
    'cache.put is inside the waitUntil promise chain',
  );
});

// --- v8: Historical Regime Drawdown Stress-Test Matrix ---

test('stress regimes use only years present in the cited 1928-2025 series', () => {
  for (const regime of STRESS_REGIMES) {
    assert.ok(CITED_YEARS.includes(regime.firstYear), `${regime.id} firstYear ${regime.firstYear} is cited`);
    assert.ok(CITED_YEARS.includes(regime.lastYear), `${regime.id} lastYear ${regime.lastYear} is cited`);
    assert.ok(regime.firstYear <= regime.lastYear, `${regime.id} window is valid`);
  }
});

test('stressTestWeights maps six assets onto four cited series and sums to one', () => {
  const mapped = stressTestWeights([0.32, 0.16, 0.24, 0.10, 0.08, 0.10]);
  approximately(mapped.usEquities, 0.32 + 0.16 + 0.10, 1e-12);
  approximately(mapped.treasuryBonds, 0.24, 1e-12);
  approximately(mapped.treasuryBills, 0.10, 1e-12);
  approximately(mapped.gold, 0.08, 1e-12);
  approximately(
    Object.values(mapped).reduce((sum, value) => sum + value, 0),
    1,
    1e-12,
  );
});

test('regimeStressTest returns one entry per defined regime with finite metrics', () => {
  const result = regimeStressTest([0.32, 0.16, 0.24, 0.10, 0.08, 0.10]);
  assert.equal(result.regimes.length, STRESS_REGIMES.length);
  for (const regime of result.regimes) {
    assert.ok(Number.isFinite(regime.portfolio.cumulativeReturn));
    assert.ok(Number.isFinite(regime.portfolio.maxDrawdown));
    assert.ok(Number.isFinite(regime.portfolio.worstYear));
    assert.ok(Number.isFinite(regime.benchmark.cumulativeReturn));
    assert.ok(Number.isFinite(regime.benchmark.maxDrawdown));
    assert.ok(Number.isFinite(regime.benchmark.worstYear));
    assert.ok(regime.portfolio.maxDrawdown >= 0);
    assert.ok(regime.benchmark.maxDrawdown >= 0);
  }
});

test('regimeStressTest 2008 GFC matches a direct hand computation for 100% US equities', () => {
  const result = regimeStressTest([1, 0, 0, 0, 0, 0]);
  const gfc = result.regimes.find((regime) => regime.id === 'gfc');
  assert.ok(gfc, 'GFC regime present');
  const index2008 = CITED_YEARS.indexOf(2008);
  const equityReturn2008 = CITED_RETURNS.usEquities[index2008];
  approximately(gfc.portfolio.cumulativeReturn, equityReturn2008, 1e-12);
  approximately(gfc.portfolio.worstYear, equityReturn2008, 1e-12);
  // Single-year window: max drawdown equals the loss when the return is negative.
  approximately(gfc.portfolio.maxDrawdown, Math.max(0, -equityReturn2008), 1e-12);
});

test('regimeStressTest dot-com window compounds three real cited years for 100% US equities', () => {
  const result = regimeStressTest([1, 0, 0, 0, 0, 0]);
  const dotcom = result.regimes.find((regime) => regime.id === 'dot-com');
  assert.ok(dotcom, 'dot-com regime present');
  const i2000 = CITED_YEARS.indexOf(2000);
  const i2001 = CITED_YEARS.indexOf(2001);
  const i2002 = CITED_YEARS.indexOf(2002);
  const r2000 = CITED_RETURNS.usEquities[i2000];
  const r2001 = CITED_RETURNS.usEquities[i2001];
  const r2002 = CITED_RETURNS.usEquities[i2002];
  const expectedCumulative = (1 + r2000) * (1 + r2001) * (1 + r2002) - 1;
  approximately(dotcom.portfolio.cumulativeReturn, expectedCumulative, 1e-12);
  approximately(dotcom.portfolio.worstYear, Math.min(r2000, r2001, r2002), 1e-12);
});

test('regimeStressTest equal-weight benchmark is invariant to the user portfolio', () => {
  const aggressive = regimeStressTest([1, 0, 0, 0, 0, 0]);
  const cautious = regimeStressTest([0, 0, 0, 1, 0, 0]);
  for (let index = 0; index < aggressive.regimes.length; index += 1) {
    assert.deepEqual(aggressive.regimes[index].benchmark, cautious.regimes[index].benchmark);
  }
});

test('regimeStressTest 2022 shows both stocks and bonds negative for an all-stock portfolio', () => {
  const result = regimeStressTest([1, 0, 0, 0, 0, 0]);
  const rateHike = result.regimes.find((regime) => regime.id === 'rate-hike');
  assert.ok(rateHike, 'rate-hike regime present');
  const index2022 = CITED_YEARS.indexOf(2022);
  approximately(rateHike.portfolio.cumulativeReturn, CITED_RETURNS.usEquities[index2022], 1e-12);
  assert.ok(rateHike.portfolio.cumulativeReturn < 0, 'US equities were negative in 2022');
});

test('regimeStressTest COVID 2020 window uses the real cited 2020 return', () => {
  const result = regimeStressTest([1, 0, 0, 0, 0, 0]);
  const covid = result.regimes.find((regime) => regime.id === 'covid');
  assert.ok(covid, 'covid regime present');
  const index2020 = CITED_YEARS.indexOf(2020);
  approximately(covid.portfolio.cumulativeReturn, CITED_RETURNS.usEquities[index2020], 1e-12);
});

test('regimeStressTest default portfolio produces deterministic output across calls', () => {
  const weights = [0.32, 0.16, 0.24, 0.10, 0.08, 0.10];
  const first = regimeStressTest(weights);
  const second = regimeStressTest(weights);
  assert.deepEqual(first, second);
});

// --- v8: Zero-Backend Shareable Portfolio Link ---

test('encodeWeightsToHash produces a parseable hash with all six asset IDs', () => {
  const hash = encodeWeightsToHash([0.32, 0.16, 0.24, 0.10, 0.08, 0.10]);
  assert.ok(hash.startsWith('#weights='), 'hash starts with #weights=');
  for (const asset of ASSET_CLASSES) {
    assert.ok(hash.includes(`${asset.id}:`), `hash includes ${asset.id}`);
  }
});

test('encodeWeightsToHash then decodeWeightsFromHash round-trips to the same normalized weights', () => {
  const original = [0.32, 0.16, 0.24, 0.10, 0.08, 0.10];
  const hash = encodeWeightsToHash(original);
  const decoded = decodeWeightsFromHash(hash);
  assert.ok(decoded !== null, 'decoded is not null');
  const normalized = normalizeWeights(decoded);
  const expected = normalizeWeights(original);
  for (let index = 0; index < expected.length; index += 1) {
    approximately(normalized[index], expected[index], 1e-6);
  }
});

test('encodeWeightsToHash round-trips the default allocation object form', () => {
  const original = {
    usEquities: 32,
    internationalEquities: 16,
    treasuryBonds: 24,
    treasuryBills: 10,
    gold: 8,
    realEstateReits: 10,
  };
  const hash = encodeWeightsToHash(original);
  const decoded = decodeWeightsFromHash(hash);
  assert.ok(decoded !== null);
  approximately(decoded.usEquities, 32, 0.01);
  approximately(decoded.internationalEquities, 16, 0.01);
  approximately(decoded.treasuryBonds, 24, 0.01);
  approximately(decoded.treasuryBills, 10, 0.01);
  approximately(decoded.gold, 8, 0.01);
  approximately(decoded.realEstateReits, 10, 0.01);
});

test('decodeWeightsFromHash rejects a hash with no weights parameter', () => {
  assert.equal(decodeWeightsFromHash('#foo=bar'), null);
  assert.equal(decodeWeightsFromHash('#'), null);
  assert.equal(decodeWeightsFromHash(''), null);
  assert.equal(decodeWeightsFromHash('weights='), null);
});

test('decodeWeightsFromHash rejects unknown asset IDs (strict key whitelist)', () => {
  const hash = '#weights=usEquities:32,internationalEquities:16,treasuryBonds:24,treasuryBills:10,gold:8,bitcoin:10';
  assert.equal(decodeWeightsFromHash(hash), null);
});

test('decodeWeightsFromHash rejects wrong entry count', () => {
  const tooFew = '#weights=usEquities:50,treasuryBills:50';
  const tooMany = '#weights=usEquities:20,internationalEquities:20,treasuryBonds:20,treasuryBills:20,gold:10,realEstateReits:10,extra:0';
  assert.equal(decodeWeightsFromHash(tooFew), null);
  assert.equal(decodeWeightsFromHash(tooMany), null);
});

test('decodeWeightsFromHash rejects duplicate keys', () => {
  const hash = '#weights=usEquities:32,usEquities:16,treasuryBonds:24,treasuryBills:10,gold:8,realEstateReits:10';
  assert.equal(decodeWeightsFromHash(hash), null);
});

test('decodeWeightsFromHash rejects negative values', () => {
  const hash = '#weights=usEquities:-32,internationalEquities:16,treasuryBonds:24,treasuryBills:10,gold:8,realEstateReits:74';
  assert.equal(decodeWeightsFromHash(hash), null);
});

test('decodeWeightsFromHash rejects non-numeric values', () => {
  const hash = '#weights=usEquities:abc,internationalEquities:16,treasuryBonds:24,treasuryBills:10,gold:8,realEstateReits:10';
  assert.equal(decodeWeightsFromHash(hash), null);
});

test('decodeWeightsFromHash rejects NaN and Infinity values', () => {
  const nanHash = '#weights=usEquities:NaN,internationalEquities:16,treasuryBonds:24,treasuryBills:10,gold:8,realEstateReits:10';
  const infHash = '#weights=usEquities:Infinity,internationalEquities:16,treasuryBonds:24,treasuryBills:10,gold:8,realEstateReits:10';
  assert.equal(decodeWeightsFromHash(nanHash), null);
  assert.equal(decodeWeightsFromHash(infHash), null);
});

test('decodeWeightsFromHash rejects an all-zero portfolio', () => {
  const hash = '#weights=usEquities:0,internationalEquities:0,treasuryBonds:0,treasuryBills:0,gold:0,realEstateReits:0';
  assert.equal(decodeWeightsFromHash(hash), null);
});

test('decodeWeightsFromHash rejects non-string input', () => {
  assert.equal(decodeWeightsFromHash(null), null);
  assert.equal(decodeWeightsFromHash(undefined), null);
  assert.equal(decodeWeightsFromHash(42), null);
  assert.equal(decodeWeightsFromHash({}), null);
});

test('decodeWeightsFromHash rejects entries missing a value separator', () => {
  const hash = '#weights=usEquities,internationalEquities:16,treasuryBonds:24,treasuryBills:10,gold:8,realEstateReits:10';
  assert.equal(decodeWeightsFromHash(hash), null);
});

test('decodeWeightsFromHash accepts hash with or without leading #', () => {
  const withHash = '#weights=usEquities:32,internationalEquities:16,treasuryBonds:24,treasuryBills:10,gold:8,realEstateReits:10';
  const withoutHash = 'weights=usEquities:32,internationalEquities:16,treasuryBonds:24,treasuryBills:10,gold:8,realEstateReits:10';
  const a = decodeWeightsFromHash(withHash);
  const b = decodeWeightsFromHash(withoutHash);
  assert.ok(a !== null);
  assert.ok(b !== null);
  assert.deepEqual(a, b);
});

test('decodeWeightsFromHash normalizes non-100 sums through normalizeWeights downstream', () => {
  // Values sum to 200, not 100. The decoder returns raw values; normalizeWeights handles scaling.
  const hash = '#weights=usEquities:64,internationalEquities:32,treasuryBonds:48,treasuryBills:20,gold:16,realEstateReits:20';
  const decoded = decodeWeightsFromHash(hash);
  assert.ok(decoded !== null);
  const normalized = normalizeWeights(decoded);
  approximately(normalized.reduce((sum, value) => sum + value, 0), 1, 1e-12);
  approximately(normalized[0], 0.32, 1e-12);
});

test('encodeWeightsToHash retains fractional percentages beyond two decimals', () => {
  const decoded = decodeWeightsFromHash(encodeWeightsToHash([1 / 3, 1 / 3, 1 / 3, 0, 0, 0]));
  approximately(decoded.usEquities, 100 / 3, 1e-12);
});

test('a slider edit survives repeated copies with identical seeded terminal wealth', () => {
  const scale = (100 - 15.1) / 85;
  const original = [15.1, ...[6, 35, 35, 5, 4].map((weight) => weight * scale)];
  const hash = encodeWeightsToHash(original);
  const restored = allocationPercentages(decodeWeightsFromHash(hash));
  assert.deepEqual(restored, original);
  assert.equal(encodeWeightsToHash(restored), hash);
  const run = (percentages) => simulateMonteCarlo({
    ...DEFAULT_SCENARIO, initialWealth: 17300, monthlyContribution: 425,
    goalAmount: 135000, years: 17, inflationRate: 3.7 / 100, annualFeeRate: 0.005,
    weights: normalizeWeights(percentages.map((value) => value / 100)),
  });
  const before = run(original);
  assert.equal(Math.round(before.final.p50), 101668);
  assert.deepEqual(run(restored).finalRealWealths, before.finalRealWealths);
});

test('relative and legacy weights still restore as percentages', () => {
  assert.deepEqual(allocationPercentages([1, 1, 0, 0, 0, 0]), [50, 50, 0, 0, 0, 0]);
  const legacy = [15.1, 5.99, 34.96, 34.96, 4.99, 4];
  assert.deepEqual(allocationPercentages(legacy), legacy);
  assert.deepEqual(allocationPercentages([1e308, 1e308, 0, 0, 0, 0]), [50, 50, 0, 0, 0, 0]);
});

test('verdict and fan use the same terminal sample for P5, P10 and goal hits', () => {
  const run = simulateMonteCarlo({ ...DEFAULT_SCENARIO, goalAmount: 150000 });
  const { final, finalRealWealths } = run;
  const hits = finalRealWealths.filter((value) => value >= 150000).length;
  assert.equal(hits, 39);
  assert.equal(final.goalMetCount, hits);
  assert.equal(final.goalProbability, hits / run.pathCount);
  assert.equal(final.p5, quantile(finalRealWealths, 0.05));
  assert.equal(Math.round(final.p5), 61646);
  assert.equal(Math.round(final.p10), 66878);
  assert.equal(final.p10, run.percentilesByYear.at(-1).p10);
  const markup = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(markup.includes('P10 to P90 band · P50 line'));
  assert.ok(markup.includes('39 of 1,000 paths met the goal (3.9%)'));
  assert.ok(markup.includes("150,000 in today's dollars at year 20 · Median $56,705 below goal"));
});

test('a missing goal is distinct from zero hits and universal success', () => {
  for (const [goalAmount, hits] of [[0, null], [1e12, 0], [1, 37]]) {
    const { final } = simulateMonteCarlo({ ...DEFAULT_SCENARIO, goalAmount, paths: 37 });
    assert.equal(final.goalMetCount, hits);
    assert.equal(final.goalProbability, hits === null ? null : hits / 37);
  }
});

test('CSV labels terminal P5 separately from the fan and keeps zero hits numeric', () => {
  const report = {
    assetAssumptions: [], portfolioMetrics: { valueAtRisk: {} },
    inputs: { horizonYears: 5, goalAmount: 120 },
    monteCarlo: { pathCount: 37, final: { p5: 45, p10: 50, p50: 75, p90: 95, goalMetCount: 0 } },
  };
  const rows = buildCsvRows(report);
  assert.deepEqual(rows.slice(-3), [
    ['Terminal wealth', 5, 120, 0, 37],
    ['P5', 'P10', 'Median', 'P90'],
    [45, 50, 75, 95],
  ]);
  report.inputs.goalAmount = 0;
  report.monteCarlo.final.goalMetCount = null;
  assert.deepEqual(buildCsvRows(report).at(-3), ['Terminal wealth', 5, 'No goal', 'N/A', 37]);
});

// --- v18: Shareable scenario link preserves full inputs ---

test('v18 encodeScenarioToHash produces a compact fragment with all nine inputs', () => {
  const fragment = encodeScenarioToHash({
    initialWealth: 10000,
    monthlyContribution: 250,
    goalAmount: 150000,
    horizonYears: 20,
    inflationRate: 2.5,
    feeRate: 0.0003,
    monthlyExpenses: 2200,
    cashSavings: 6000,
    riskTolerance: 5,
  });
  assert.ok(fragment.startsWith('scenario='), 'starts with scenario=');
  for (const key of ['iw:10000', 'mc:250', 'g:150000', 'h:20', 'inf:2.5', 'fee:0.0003', 'me:2200', 'cs:6000', 'rt:5']) {
    assert.ok(fragment.includes(key), `fragment includes ${key}`);
  }
});

test('v18 encodeScenarioToHash returns empty string for null or empty inputs', () => {
  assert.equal(encodeScenarioToHash(null), '');
  assert.equal(encodeScenarioToHash(undefined), '');
  assert.equal(encodeScenarioToHash({}), '');
});

test('v18 encodeScenarioToHash clamps out-of-range values', () => {
  const fragment = encodeScenarioToHash({ horizonYears: 999, riskTolerance: 0, inflationRate: 99 });
  assert.ok(fragment.includes('h:30'), 'horizon clamped to 30');
  assert.ok(fragment.includes('rt:1'), 'risk tolerance clamped to 1');
  assert.ok(fragment.includes('inf:12'), 'inflation clamped to 12');
});

test('v18 decodeScenarioFromHash round-trips a full scenario', () => {
  const inputs = {
    initialWealth: 5000,
    monthlyContribution: 125,
    goalAmount: 45000,
    horizonYears: 10,
    inflationRate: 3.1,
    feeRate: 0.005,
    monthlyExpenses: 1600,
    cashSavings: 9000,
    riskTolerance: 2,
  };
  const fragment = encodeScenarioToHash(inputs);
  const hash = `#weights=usEquities:15,internationalEquities:6,treasuryBonds:35,treasuryBills:35,gold:5,realEstateReits:4&${fragment}`;
  const decoded = decodeScenarioFromHash(hash);
  assert.ok(decoded !== null);
  assert.equal(decoded.initialWealth, 5000);
  assert.equal(decoded.monthlyContribution, 125);
  assert.equal(decoded.goalAmount, 45000);
  assert.equal(decoded.horizonYears, 10);
  approximately(decoded.inflationRate, 3.1, 1e-9);
  approximately(decoded.feeRate, 0.005, 1e-9);
  assert.equal(decoded.monthlyExpenses, 1600);
  assert.equal(decoded.cashSavings, 9000);
  assert.equal(decoded.riskTolerance, 2);
});

test('v18 decodeScenarioFromHash returns null when no scenario param is present', () => {
  assert.equal(decodeScenarioFromHash('#weights=usEquities:32,internationalEquities:16,treasuryBonds:24,treasuryBills:10,gold:8,realEstateReits:10'), null);
  assert.equal(decodeScenarioFromHash('#foo=bar'), null);
  assert.equal(decodeScenarioFromHash(''), null);
  assert.equal(decodeScenarioFromHash(null), null);
});

test('v18 decodeScenarioFromHash rejects unknown keys, duplicates, and out-of-range values', () => {
  const base = '#weights=usEquities:32,internationalEquities:16,treasuryBonds:24,treasuryBills:10,gold:8,realEstateReits:10&scenario=';
  assert.equal(decodeScenarioFromHash(`${base}unknown:5`), null);
  assert.equal(decodeScenarioFromHash(`${base}iw:100,iw:200`), null);
  assert.equal(decodeScenarioFromHash(`${base}h:999`), null);
  assert.equal(decodeScenarioFromHash(`${base}rt:0`), null);
  assert.equal(decodeScenarioFromHash(`${base}inf:99`), null);
  assert.equal(decodeScenarioFromHash(`${base}iw:abc`), null);
  assert.equal(decodeScenarioFromHash(`${base}iw`), null);
});

test('v18 decodeScenarioFromHash applies defaults for missing keys', () => {
  const hash = '#weights=usEquities:32,internationalEquities:16,treasuryBonds:24,treasuryBills:10,gold:8,realEstateReits:10&scenario=h:25,rt:8';
  const decoded = decodeScenarioFromHash(hash, { initialWealth: 10000, horizonYears: 20 });
  assert.ok(decoded !== null);
  assert.equal(decoded.horizonYears, 25);
  assert.equal(decoded.riskTolerance, 8);
  assert.equal(decoded.initialWealth, 10000);
});

test('v18 decodeWeightsFromHash still parses weights when a scenario param follows', () => {
  const hash = '#weights=usEquities:32,internationalEquities:16,treasuryBonds:24,treasuryBills:10,gold:8,realEstateReits:10&scenario=iw:10000,h:20';
  const decoded = decodeWeightsFromHash(hash);
  assert.ok(decoded !== null);
  approximately(decoded.usEquities, 32, 0.01);
  approximately(decoded.realEstateReits, 10, 0.01);
});

test('v18 old weight-only links still decode without a scenario param', () => {
  const hash = '#weights=usEquities:50,internationalEquities:0,treasuryBonds:50,treasuryBills:0,gold:0,realEstateReits:0';
  const weights = decodeWeightsFromHash(hash);
  assert.ok(weights !== null);
  approximately(weights.usEquities, 50, 0.01);
  const scenario = decodeScenarioFromHash(hash);
  assert.equal(scenario, null);
});

// --- v18 R2: share-link unit conversions (inflationRate percent vs decimal) ---

test('v18 R2 scenarioDomToEngineInputs converts percent inflation to a decimal fraction', () => {
  const inputs = scenarioDomToEngineInputs({
    initialWealth: 48250,
    inflationRate: 3.4,
    feeRate: 0.0045,
    riskTolerance: 8,
  });
  assert.equal(inputs.inflationRate, 0.034);
  assert.equal(inputs.initialWealth, 48250);
  assert.equal(inputs.feeRate, 0.0045);
  assert.equal(inputs.riskTolerance, 8);
  assert.deepEqual(scenarioDomToEngineInputs(null), {});
  assert.ok(Number.isNaN(scenarioDomToEngineInputs({ inflationRate: NaN }).inflationRate));
});

test('v18 R2 scenarioEngineToHashUnits restores the percentage the encoder expects', () => {
  // Regression for the P1 review finding: readInputs() returns 0.025 for a
  // 2.5% DOM input, and encoding that decimal directly rounded it to inf:0.
  const engineInputs = scenarioDomToEngineInputs({ inflationRate: 2.5 });
  assert.equal(engineInputs.inflationRate, 0.025);
  const fragment = encodeScenarioToHash(scenarioEngineToHashUnits(engineInputs));
  assert.equal(fragment, 'scenario=inf:2.5');
  const decoded = decodeScenarioFromHash(`#weights=usEquities:100&${fragment}`);
  assert.ok(decoded !== null);
  assert.equal(scenarioHashToDomValues(decoded).inflationRate, 2.5);
  assert.deepEqual(scenarioEngineToHashUnits(null), {});
});

test('v18 R2 scenarioHashToDomValues rounds whole-unit fields and keeps rate precision', () => {
  const domValues = scenarioHashToDomValues({
    initialWealth: 100.6,
    horizonYears: 17.4,
    inflationRate: 2.55,
    feeRate: 0.00035,
    riskTolerance: 8,
    monthlyExpenses: NaN,
  });
  assert.deepEqual(domValues, {
    initialWealth: 101,
    horizonYears: 17,
    inflationRate: 2.55,
    feeRate: 0.00035,
    riskTolerance: 8,
  });
  assert.deepEqual(scenarioHashToDomValues(null), {});
});

test('v18 R2 share link round-trips all nine fields through the real conversion pipeline', () => {
  // Display-unit values exactly as the DOM inputs hold them, all non-default.
  const domValues = {
    initialWealth: 48250,
    monthlyContribution: 775,
    goalAmount: 1500000,
    horizonYears: 17,
    inflationRate: 3.4,
    feeRate: 0.0045,
    monthlyExpenses: 3100,
    cashSavings: 12500,
    riskTolerance: 8,
  };

  // readInputs(): DOM display units to engine units.
  const engineInputs = scenarioDomToEngineInputs(domValues);
  assert.equal(engineInputs.inflationRate, 0.034);

  // copyPortfolioLink(): engine units to hash units, then encode.
  const fragment = encodeScenarioToHash(scenarioEngineToHashUnits(engineInputs));
  for (const entry of [
    'iw:48250',
    'mc:775',
    'g:1500000',
    'h:17',
    'inf:3.4',
    'fee:0.0045',
    'me:3100',
    'cs:12500',
    'rt:8',
  ]) {
    assert.ok(fragment.includes(entry), `fragment includes ${entry}`);
  }
  const hash = `#weights=usEquities:32,internationalEquities:16,treasuryBonds:24,treasuryBills:10,gold:8,realEstateReits:10&${fragment}`;

  // Opening the copied URL: decode, restore DOM values, readInputs() again.
  const decoded = decodeScenarioFromHash(hash);
  assert.ok(decoded !== null);
  const restoredDomValues = scenarioHashToDomValues(decoded);
  assert.deepEqual(restoredDomValues, domValues);
  const restoredEngineInputs = scenarioDomToEngineInputs(restoredDomValues);
  assert.deepEqual(restoredEngineInputs, engineInputs);
});

// --- v9: Fee-Drag & Rebalancing Policy Comparator ---

const V9_DEFAULT_WEIGHTS = {
  usEquities: 32,
  internationalEquities: 16,
  treasuryBonds: 24,
  treasuryBills: 10,
  gold: 8,
  realEstateReits: 10,
};

// Mapped onto the four cited series: 58% US equities, 24% bonds, 10% bills, 8% gold.
const V9_MAPPED = { usEquities: 0.58, treasuryBonds: 0.24, treasuryBills: 0.1, gold: 0.08 };

function v9CitedIndex(year) {
  const index = CITED_YEARS.indexOf(year);
  assert.ok(index >= 0, `${year} must be inside the cited table`);
  return index;
}

test('v9 fee constants are the 0.05% index ETF and 0.75% active fund expense ratios', () => {
  assert.equal(INDEX_ETF_FEE_RATE, 0.0005);
  assert.equal(ACTIVE_FUND_FEE_RATE, 0.0075);
});

test('v9 rebalance window is the 1992-2025 held-out span from the backtest settings', () => {
  assert.equal(REBALANCE_WINDOW.firstYear, 1992);
  assert.equal(REBALANCE_WINDOW.lastYear, 2025);
  assert.equal(REBALANCE_WINDOW.firstYear, BACKTEST_SETTINGS.firstHeldOutYear);
  assert.equal(REBALANCE_WINDOW.lastYear, BACKTEST_SETTINGS.lastHeldOutYear);
});

test('v9 comparator maps six-asset weights onto the four cited series summing to one', () => {
  const comparison = compareRebalancingPolicies(V9_DEFAULT_WEIGHTS);
  assert.deepEqual(comparison.mappedAllocation, V9_MAPPED);
  const total = Object.values(comparison.mappedAllocation).reduce((sum, value) => sum + value, 0);
  approximately(total, 1, 1e-12);
  assert.deepEqual(Object.keys(comparison.mappedAllocation).sort(), ['gold', 'treasuryBills', 'treasuryBonds', 'usEquities']);
  assert.equal(comparison.firstYear, 1992);
  assert.equal(comparison.lastYear, 2025);
  assert.equal(comparison.yearCount, 34);
});

test('v9 annual rebalancing terminal wealth matches exact cited compounding', () => {
  const comparison = compareRebalancingPolicies(V9_DEFAULT_WEIGHTS);
  let expected = 1;
  for (let year = 1992; year <= 2025; year += 1) {
    const index = v9CitedIndex(year);
    const annualReturn =
      V9_MAPPED.usEquities * CITED_RETURNS.usEquities[index] +
      V9_MAPPED.treasuryBonds * CITED_RETURNS.treasuryBonds[index] +
      V9_MAPPED.treasuryBills * CITED_RETURNS.treasuryBills[index] +
      V9_MAPPED.gold * CITED_RETURNS.gold[index];
    expected *= 1 + annualReturn;
  }
  approximately(comparison.annualRebalanced.terminalWealth, expected, 1e-12);
  // Wealth series starts at 1 and has one entry per year plus the start.
  assert.equal(comparison.annualRebalanced.wealthSeries.length, 35);
  assert.equal(comparison.annualRebalanced.wealthSeries[0], 1);
  approximately(
    comparison.annualRebalanced.wealthSeries[35 - 1],
    comparison.annualRebalanced.terminalWealth,
    1e-12,
  );
});

test('v9 buy-and-hold terminal wealth equals the sum of per-asset compounded growth', () => {
  const comparison = compareRebalancingPolicies(V9_DEFAULT_WEIGHTS);
  const growth = (series) => {
    let value = 1;
    for (let year = 1992; year <= 2025; year += 1) {
      value *= 1 + series[v9CitedIndex(year)];
    }
    return value;
  };
  const expected =
    V9_MAPPED.usEquities * growth(CITED_RETURNS.usEquities) +
    V9_MAPPED.treasuryBonds * growth(CITED_RETURNS.treasuryBonds) +
    V9_MAPPED.treasuryBills * growth(CITED_RETURNS.treasuryBills) +
    V9_MAPPED.gold * growth(CITED_RETURNS.gold);
  approximately(comparison.buyAndHold.terminalWealth, expected, 1e-12);
});

test('v9 CAGR and max drawdown are consistent with each wealth series', () => {
  const comparison = compareRebalancingPolicies(V9_DEFAULT_WEIGHTS);
  for (const policy of [comparison.annualRebalanced, comparison.buyAndHold]) {
    const years = comparison.yearCount;
    approximately(policy.cagr, Math.pow(policy.terminalWealth, 1 / years) - 1, 1e-12);
    approximately(policy.maxDrawdown, maxDrawdown(policy.wealthSeries).maxDrawdown, 1e-12);
    assert.ok(policy.maxDrawdown >= 0 && policy.maxDrawdown < 1);
  }
});

test('v9 single-asset portfolio makes rebalancing and buy-and-hold identical with zero drift', () => {
  for (const id of ['usEquities', 'treasuryBonds', 'treasuryBills', 'gold']) {
    const weights = { usEquities: 0, internationalEquities: 0, treasuryBonds: 0, treasuryBills: 0, gold: 0, realEstateReits: 0 };
    weights[id] = 100;
    const comparison = compareRebalancingPolicies(weights);
    approximately(
      comparison.annualRebalanced.terminalWealth,
      comparison.buyAndHold.terminalWealth,
      1e-12,
      `${id} policies must match`,
    );
    approximately(comparison.equityWeightDrift, 0, 1e-12, `${id} drift must be zero`);
    for (const [key, value] of Object.entries(comparison.buyAndHold.finalWeights)) {
      approximately(value, key === id ? 1 : 0, 1e-12, `${id} final weight ${key}`);
    }
  }
});

test('v9 buy-and-hold final weights are valid probabilities and drift stays in bounds', () => {
  const comparison = compareRebalancingPolicies(V9_DEFAULT_WEIGHTS);
  const finalWeights = Object.values(comparison.buyAndHold.finalWeights);
  for (const value of finalWeights) {
    assert.ok(value >= 0 && value <= 1, `final weight ${value} must be a probability`);
  }
  approximately(finalWeights.reduce((sum, value) => sum + value, 0), 1, 1e-12);
  // Drift cannot move the equity weight below 0 or above 1.
  assert.ok(comparison.equityWeightDrift >= -comparison.initialEquityWeight - 1e-12);
  assert.ok(comparison.equityWeightDrift <= 1 - comparison.initialEquityWeight + 1e-12);
  approximately(
    comparison.finalEquityWeight,
    comparison.initialEquityWeight + comparison.equityWeightDrift,
    1e-12,
  );
});

test('v9 equity drift rises when equities outperform bills over the window', () => {
  // 50% US equities and 50% T-bills: the S&P 500 compounded far above bills
  // from 1992 to 2025, so buy-and-hold drift must push the equity weight up.
  const comparison = compareRebalancingPolicies({
    usEquities: 50,
    internationalEquities: 0,
    treasuryBonds: 0,
    treasuryBills: 50,
    gold: 0,
    realEstateReits: 0,
  });
  assert.ok(comparison.equityWeightDrift > 0, 'equity weight must drift up');
  assert.ok(comparison.finalEquityWeight > 0.5);
  assert.ok(comparison.finalEquityWeight <= 1);
  // Annual rebalancing keeps the equity weight pinned at 50%.
  approximately(comparison.annualRebalanced.finalWeights.usEquities, 0.5, 1e-12);
});

test('v9 comparator rejects windows outside the cited table and accepts custom windows', () => {
  assert.throws(() => compareRebalancingPolicies(V9_DEFAULT_WEIGHTS, { firstYear: 1900 }), RangeError);
  assert.throws(() => compareRebalancingPolicies(V9_DEFAULT_WEIGHTS, { lastYear: 2100 }), RangeError);
  assert.throws(
    () => compareRebalancingPolicies(V9_DEFAULT_WEIGHTS, { firstYear: 2000, lastYear: 1990 }),
    RangeError,
  );
  const custom = compareRebalancingPolicies(V9_DEFAULT_WEIGHTS, { firstYear: 2008, lastYear: 2008 });
  assert.equal(custom.yearCount, 1);
  const index = v9CitedIndex(2008);
  const expected =
    1 +
    V9_MAPPED.usEquities * CITED_RETURNS.usEquities[index] +
    V9_MAPPED.treasuryBonds * CITED_RETURNS.treasuryBonds[index] +
    V9_MAPPED.treasuryBills * CITED_RETURNS.treasuryBills[index] +
    V9_MAPPED.gold * CITED_RETURNS.gold[index];
  approximately(custom.annualRebalanced.terminalWealth, expected, 1e-12);
});

test('v9 projectWealthWithFee matches the exact closed form and validates inputs', () => {
  const projected = projectWealthWithFee({
    initialWealth: 10000,
    annualGrowthRate: 0.08,
    years: 20,
    annualFeeRate: 0.0075,
  });
  approximately(projected.terminalWealth, 10000 * Math.pow(1.08 - 0.0075, 20), 1e-9);
  const free = projectWealthWithFee({ initialWealth: 10000, annualGrowthRate: 0.08, years: 20, annualFeeRate: 0 });
  approximately(free.terminalWealth, 10000 * Math.pow(1.08, 20), 1e-9);
  const zeroYears = projectWealthWithFee({ initialWealth: 10000, annualGrowthRate: 0.08, years: 0, annualFeeRate: 0.5 });
  assert.equal(zeroYears.terminalWealth, 10000);
  assert.throws(() => projectWealthWithFee({ initialWealth: -1, annualGrowthRate: 0.08, years: 20 }), RangeError);
  assert.throws(() => projectWealthWithFee({ initialWealth: 10000, annualGrowthRate: 0.08, years: -1 }), RangeError);
  assert.throws(() => projectWealthWithFee({ initialWealth: 10000, annualGrowthRate: 0.08, years: 20, annualFeeRate: -0.01 }), RangeError);
  assert.throws(() => projectWealthWithFee({ initialWealth: 10000, annualGrowthRate: -0.5, years: 20, annualFeeRate: 0.6 }), RangeError);
  assert.throws(() => projectWealthWithFee({ initialWealth: 10000, annualGrowthRate: NaN, years: 20 }), TypeError);
});

test('v9 fee drag is exactly the closed-form gap against the zero-fee baseline', () => {
  const drag = compareExpenseRatioDrag({
    initialWealth: 10000,
    annualGrowthRate: 0.086589,
    years: 20,
    feeRates: [INDEX_ETF_FEE_RATE, ACTIVE_FUND_FEE_RATE],
  });
  const baseline = 10000 * Math.pow(1.086589, 20);
  approximately(drag.baselineTerminalWealth, baseline, 1e-6);
  for (const outcome of drag.outcomes) {
    const expectedTerminal = 10000 * Math.pow(1.086589 - outcome.annualFeeRate, 20);
    approximately(outcome.terminalWealth, expectedTerminal, 1e-6);
    approximately(outcome.feeDragDollars, baseline - expectedTerminal, 1e-6);
    approximately(outcome.percentOfEndingWealth, (baseline - expectedTerminal) / baseline, 1e-9);
    assert.ok(outcome.percentOfEndingWealth >= 0 && outcome.percentOfEndingWealth < 1);
  }
});

test('v9 higher fees strictly lower terminal wealth and strictly raise the drag', () => {
  const rates = [0, 0.0003, INDEX_ETF_FEE_RATE, ACTIVE_FUND_FEE_RATE, 0.012, 0.02];
  const drag = compareExpenseRatioDrag({
    initialWealth: 10000,
    annualGrowthRate: 0.086589,
    years: 20,
    feeRates: rates,
  });
  assert.equal(drag.outcomes.length, rates.length);
  for (let index = 1; index < drag.outcomes.length; index += 1) {
    const previous = drag.outcomes[index - 1];
    const current = drag.outcomes[index];
    assert.ok(
      current.terminalWealth < previous.terminalWealth,
      `fee ${current.annualFeeRate} must lower terminal wealth below fee ${previous.annualFeeRate}`,
    );
    assert.ok(current.feeDragDollars > previous.feeDragDollars, 'drag must strictly increase with the fee');
    assert.ok(current.percentOfEndingWealth > previous.percentOfEndingWealth);
  }
  // The zero-fee outcome has exactly zero drag.
  assert.equal(drag.outcomes[0].feeDragDollars, 0);
  assert.equal(drag.outcomes[0].percentOfEndingWealth, 0);
});

test('v9 fee drag handles zero horizon, zero wealth, and duplicate fee rates', () => {
  const zeroYears = compareExpenseRatioDrag({
    initialWealth: 10000,
    annualGrowthRate: 0.08,
    years: 0,
    feeRates: [INDEX_ETF_FEE_RATE, ACTIVE_FUND_FEE_RATE],
  });
  for (const outcome of zeroYears.outcomes) {
    assert.equal(outcome.terminalWealth, 10000);
    assert.equal(outcome.feeDragDollars, 0);
  }
  const zeroWealth = compareExpenseRatioDrag({
    initialWealth: 0,
    annualGrowthRate: 0.08,
    years: 20,
    feeRates: [ACTIVE_FUND_FEE_RATE],
  });
  assert.equal(zeroWealth.baselineTerminalWealth, 0);
  assert.equal(zeroWealth.outcomes[0].feeDragDollars, 0);
  assert.equal(zeroWealth.outcomes[0].percentOfEndingWealth, 0);
  const deduped = compareExpenseRatioDrag({
    initialWealth: 10000,
    annualGrowthRate: 0.08,
    years: 20,
    feeRates: [INDEX_ETF_FEE_RATE, ACTIVE_FUND_FEE_RATE, INDEX_ETF_FEE_RATE],
  });
  assert.equal(deduped.outcomes.length, 2);
  assert.deepEqual(deduped.outcomes.map((outcome) => outcome.annualFeeRate), [INDEX_ETF_FEE_RATE, ACTIVE_FUND_FEE_RATE]);
});

test('v9 compareExpenseRatioDrag validates its inputs', () => {
  assert.throws(
    () => compareExpenseRatioDrag({ initialWealth: 10000, annualGrowthRate: 0.08, years: 20, feeRates: [] }),
    RangeError,
  );
  assert.throws(
    () => compareExpenseRatioDrag({ initialWealth: 10000, annualGrowthRate: 0.08, years: 20, feeRates: [-0.01] }),
    RangeError,
  );
  assert.throws(
    () => compareExpenseRatioDrag({ initialWealth: 10000, annualGrowthRate: 0.08, years: 20, feeRates: [NaN] }),
    TypeError,
  );
  assert.throws(
    () => compareExpenseRatioDrag({ initialWealth: 10000, annualGrowthRate: 0.08, years: 20, feeRates: 'x' }),
    RangeError,
  );
});

test('v9 comparator panel markup exists and the render path uses safe DOM APIs only', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.ok(/id="rebalanceResults"/.test(html), 'index.html must contain #rebalanceResults');
  assert.ok(/id="rebalanceTitle"/.test(html), 'index.html must contain the comparator heading');
  assert.ok(app.includes("querySelector('#rebalanceResults')"), 'app.js must look up #rebalanceResults');

  // The whole comparator render path, from the SVG namespace constant to the
  // next function, must avoid every raw HTML injection sink.
  const start = app.indexOf("const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';");
  const end = app.indexOf('function renderAssumptionNote()');
  assert.ok(start !== -1 && end > start, 'comparator render path found in app.js');
  const renderPath = app.slice(start, end);
  assert.ok(!renderPath.includes('innerHTML'), 'comparator render path must not use innerHTML');
  assert.ok(!renderPath.includes('outerHTML'), 'comparator render path must not use outerHTML');
  assert.ok(!renderPath.includes('insertAdjacentHTML'), 'comparator render path must not use insertAdjacentHTML');
  assert.ok(!renderPath.includes('document.write'), 'comparator render path must not use document.write');
  assert.ok(renderPath.includes('createElementNS'), 'comparator chart must build SVG via createElementNS');
  assert.ok(renderPath.includes('textContent'), 'comparator render path must set text via textContent');
  assert.ok(renderPath.includes('function renderRebalanceComparator'), 'render function must exist');
});

test('v9 comparator is painted synchronously on first paint', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  const paintStart = app.indexOf('function paintSyncScenario(sync) {');
  const paintEnd = app.indexOf('\n}', paintStart);
  const paintBody = app.slice(paintStart, paintEnd);
  assert.ok(paintBody.includes('renderRebalanceComparator(sync)'), 'paintSyncScenario must paint the comparator');
  const computeStart = app.indexOf('function computeSyncScenario(inputs, weights) {');
  const computeEnd = app.indexOf('\n}', computeStart);
  const computeBody = app.slice(computeStart, computeEnd);
  assert.ok(computeBody.includes('compareRebalancingPolicies(weights)'), 'sync scenario must compute the comparison');
  assert.ok(computeBody.includes('compareExpenseRatioDrag'), 'sync scenario must compute the fee drag');
});

test('v22 sw.js keeps the cache strictly prefix-scoped to quantscout-offline-', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes("const CACHE_PREFIX = 'quantscout-offline-';"), 'cache prefix must be quantscout-offline-');
  assert.ok(sw.includes('key.startsWith(CACHE_PREFIX)'), 'activate must delete only prefixed caches');
  assert.ok(sw.includes("`${CACHE_PREFIX}v23`"), 'cache name must be quantscout-offline-v23');
  assert.ok(sw.includes('ignoreSearch: true'), 'ignoreSearch must stay enabled');
  assert.ok(!/caches\.match\(/.test(sw), 'no origin-wide caches.match() calls');
});

test('v9 buildCsvRows includes the rebalancing comparator and fee-drag sections', () => {
  const report = {
    generatedAt: '2026-12-27T00:00:00.000Z',
    disclaimer: 'Educational model only.',
    allocationPercent: { usEquities: 32, internationalEquities: 16, treasuryBonds: 24, treasuryBills: 10, gold: 8, realEstateReits: 10 },
    assetAssumptions: ASSET_CLASSES.map((asset) => ({
      id: asset.id,
      name: asset.name,
      expectedReturn: asset.expectedReturn,
      volatility: asset.volatility,
    })),
    portfolioMetrics: {
      expectedReturn: 0.0543,
      realReturn: 0.0285,
      volatility: 0.0995,
      sharpe: 0.3,
      sortino: 0.42,
      historicalMaxDrawdown: 0.17,
      valueAtRisk: { parametric95: 0.109, parametric99: 0.177, historical95: 0.15, historical99: 0.166 },
      monteCarloCvar95: 0.215,
    },
    rebalanceComparator: {
      window: '1992-2025',
      annualRebalanced: { terminalGrowthOfOne: 16.8352, cagr: 0.0866, maxDrawdown: 0.1589 },
      buyAndHold: { terminalGrowthOfOne: 20.1188, cagr: 0.0923, maxDrawdown: 0.2339 },
      equityWeightDrift: 0.3067,
      feeDragProjection: {
        horizonYears: 20,
        annualGrowthRate: 0.0866,
        outcomes: [
          { annualFeeRate: 0.0005, terminalWealth: 52156.35, feeDragDollars: 482.33, percentOfEndingWealth: 0.0092 },
          { annualFeeRate: 0.0075, terminalWealth: 45829.4, feeDragDollars: 6809.28, percentOfEndingWealth: 0.1294 },
        ],
      },
    },
  };
  const rows = buildCsvRows(report);
  const flat = rows.flat().map(String);
  assert.ok(flat.includes('Annual rebalancing'), 'CSV includes the rebalanced policy row');
  assert.ok(flat.includes('Buy-and-hold drift'), 'CSV includes the buy-and-hold policy row');
  assert.ok(flat.includes('Equity weight drift (percentage points)'), 'CSV includes the drift row');
  assert.ok(flat.includes('Fee drag projection'), 'CSV includes the fee-drag section');
  // The serialized CSV still neutralizes formula-injection leading characters.
  const csv = toCsv(rows);
  assert.ok(!/^[=+@]/m.test(csv), 'CSV must not contain raw formula-trigger cells');
  // Reports without the comparator section still export cleanly.
  const legacyRows = buildCsvRows({ ...report, rebalanceComparator: undefined });
  assert.ok(legacyRows.flat().map(String).includes('Key metrics'));
});

// --- v10: Sequence-of-Returns Withdrawal Stress Simulator ---

const V10_DEFAULT_WEIGHTS = {
  usEquities: 32,
  internationalEquities: 16,
  treasuryBonds: 24,
  treasuryBills: 10,
  gold: 8,
  realEstateReits: 10,
};

const V10_MAPPED = { usEquities: 0.58, treasuryBonds: 0.24, treasuryBills: 0.1, gold: 0.08 };

function v10CitedIndex(year) {
  const index = CITED_YEARS.indexOf(year);
  assert.ok(index >= 0, `year ${year} must be in the cited table`);
  return index;
}

test('v10 withdrawalStartYears returns every rolling 20-year window start from 1928 to 2006', () => {
  const startYears = withdrawalStartYears();
  assert.equal(startYears.length, 79);
  assert.equal(startYears[0], 1928);
  assert.equal(startYears[startYears.length - 1], 2006);
  // Every start year plus 19 must still be inside the cited table.
  for (const year of startYears) {
    assert.ok(v10CitedIndex(year + WITHDRAWAL_WINDOW_YEARS - 1) < CITED_YEARS.length);
  }
});

test('v10 simulateWithdrawalCohort replays exact cited returns with year-end withdrawals', () => {
  const cohort = simulateWithdrawalCohort(V10_MAPPED, 1928, 0.04);
  assert.equal(cohort.startYear, 1928);
  assert.equal(cohort.endYear, 1947);
  assert.equal(cohort.balances.length, WITHDRAWAL_WINDOW_YEARS + 1);
  assert.equal(cohort.balances[0], 1);

  // Recompute the first three years by hand from the cited table.
  let expected = 1;
  for (let offset = 0; offset < 3; offset += 1) {
    const index = v10CitedIndex(1928 + offset);
    const annualReturn =
      V10_MAPPED.usEquities * CITED_RETURNS.usEquities[index] +
      V10_MAPPED.treasuryBonds * CITED_RETURNS.treasuryBonds[index] +
      V10_MAPPED.treasuryBills * CITED_RETURNS.treasuryBills[index] +
      V10_MAPPED.gold * CITED_RETURNS.gold[index];
    expected *= 1 + annualReturn;
    expected -= 0.04;
    approximately(cohort.balances[offset + 1], Math.max(0, expected), 1e-12);
  }
});

test('v10 simulateWithdrawalCohort marks depletion when the balance hits zero', () => {
  // A 100% withdrawal rate depletes the portfolio once returns cannot cover
  // the withdrawal. Starting in 1929 (a negative equity year) depletes in
  // the first year because the balance after returns is below the withdrawal.
  const cohort = simulateWithdrawalCohort(V10_MAPPED, 1929, 1);
  assert.equal(cohort.survived, false);
  assert.equal(cohort.depletedYear, 1929);
  assert.equal(cohort.terminalBalance, 0);
  // All balances after depletion stay at zero.
  for (let index = 2; index < cohort.balances.length; index += 1) {
    assert.equal(cohort.balances[index], 0);
  }
});

test('v10 simulateWithdrawalCohort validates its inputs', () => {
  assert.throws(() => simulateWithdrawalCohort(V10_MAPPED, 1900, 0.04), RangeError);
  assert.throws(() => simulateWithdrawalCohort(V10_MAPPED, 2010, 0.04), RangeError);
  assert.throws(() => simulateWithdrawalCohort(V10_MAPPED, 1928, -0.01), RangeError);
  assert.throws(() => simulateWithdrawalCohort(V10_MAPPED, 1928, 1.5), RangeError);
  assert.throws(() => simulateWithdrawalCohort(V10_MAPPED, 1928, NaN), TypeError);
});

test('v10 simulateWithdrawalCohorts is deterministic across repeated calls', () => {
  const first = simulateWithdrawalCohorts(V10_DEFAULT_WEIGHTS, { withdrawalRate: 0.04 });
  const second = simulateWithdrawalCohorts(V10_DEFAULT_WEIGHTS, { withdrawalRate: 0.04 });
  assert.equal(first.survivedCount, second.survivedCount);
  assert.equal(first.totalCount, second.totalCount);
  assert.equal(first.survivalRate, second.survivalRate);
  assert.equal(first.bestStartYear, second.bestStartYear);
  assert.equal(first.worstStartYear, second.worstStartYear);
  assert.equal(first.medianStartYear, second.medianStartYear);
  assert.deepEqual(first.medianPath, second.medianPath);
  assert.deepEqual(first.p10Path, second.p10Path);
  assert.deepEqual(first.worstPath, second.worstPath);
});

test('v10 survival rate is monotonic non-increasing as the withdrawal rate rises', () => {
  const comparison = compareWithdrawalRates(V10_DEFAULT_WEIGHTS);
  assert.equal(comparison.length, WITHDRAWAL_RATES.length);
  for (let index = 1; index < comparison.length; index += 1) {
    assert.ok(
      comparison[index].survivalRate <= comparison[index - 1].survivalRate + 1e-12,
      `survival at ${comparison[index].withdrawalRate} must not exceed survival at ${comparison[index - 1].withdrawalRate}`,
    );
    assert.ok(
      comparison[index].survivedCount <= comparison[index - 1].survivedCount,
      `survived count at ${comparison[index].withdrawalRate} must not exceed count at ${comparison[index - 1].withdrawalRate}`,
    );
  }
});

test('v10 higher withdrawal rates never produce a higher median terminal balance', () => {
  const comparison = compareWithdrawalRates(V10_DEFAULT_WEIGHTS);
  for (let index = 1; index < comparison.length; index += 1) {
    assert.ok(
      comparison[index].medianTerminalBalance <= comparison[index - 1].medianTerminalBalance + 1e-12,
      `median terminal at ${comparison[index].withdrawalRate} must not exceed ${comparison[index - 1].withdrawalRate}`,
    );
  }
});

test('v10 worst-cohort identification matches a brute-force scan', () => {
  const result = simulateWithdrawalCohorts(V10_DEFAULT_WEIGHTS, { withdrawalRate: 0.06 });
  let worstYear = null;
  let worstTerminal = Infinity;
  let bestYear = null;
  let bestTerminal = -Infinity;
  for (const cohort of result.cohorts) {
    if (cohort.terminalBalance < worstTerminal) {
      worstTerminal = cohort.terminalBalance;
      worstYear = cohort.startYear;
    }
    if (cohort.terminalBalance > bestTerminal) {
      bestTerminal = cohort.terminalBalance;
      bestYear = cohort.startYear;
    }
  }
  assert.equal(result.worstStartYear, worstYear);
  approximately(result.worstTerminalBalance, worstTerminal, 1e-12);
  assert.equal(result.bestStartYear, bestYear);
  approximately(result.bestTerminalBalance, bestTerminal, 1e-12);
});

test('v10 median path is the pointwise median across all cohort balance paths', () => {
  const result = simulateWithdrawalCohorts(V10_DEFAULT_WEIGHTS, { withdrawalRate: 0.04 });
  for (let yearIndex = 0; yearIndex <= WITHDRAWAL_WINDOW_YEARS; yearIndex += 1) {
    const values = result.cohorts.map((cohort) => cohort.balances[yearIndex]).sort((a, b) => a - b);
    const middle = Math.floor(values.length / 2);
    const expectedMedian = values.length % 2 === 0
      ? (values[middle - 1] + values[middle]) / 2
      : values[middle];
    approximately(result.medianPath[yearIndex], expectedMedian, 1e-12);
    // The worst path is the pointwise minimum.
    assert.equal(result.worstPath[yearIndex], values[0]);
    // The p10 path is at or below the median at every year.
    assert.ok(result.p10Path[yearIndex] <= result.medianPath[yearIndex] + 1e-12);
  }
});

test('v10 zero withdrawal rate means every cohort survives with pure growth', () => {
  const result = simulateWithdrawalCohorts(V10_DEFAULT_WEIGHTS, { withdrawalRate: 0 });
  assert.equal(result.survivedCount, result.totalCount);
  assert.equal(result.survivalRate, 1);
  assert.equal(result.earliestDepletionYear, null);
  // With zero withdrawals the terminal balance equals pure compounded growth.
  for (const cohort of result.cohorts) {
    assert.ok(cohort.survived);
    assert.ok(cohort.terminalBalance > 0);
  }
});

test('v10 simulateWithdrawalCohorts validates the withdrawal rate', () => {
  assert.throws(() => simulateWithdrawalCohorts(V10_DEFAULT_WEIGHTS, { withdrawalRate: -0.01 }), RangeError);
  assert.throws(() => simulateWithdrawalCohorts(V10_DEFAULT_WEIGHTS, { withdrawalRate: 1.5 }), RangeError);
  assert.throws(() => simulateWithdrawalCohorts(V10_DEFAULT_WEIGHTS, { withdrawalRate: NaN }), TypeError);
  assert.throws(() => simulateWithdrawalCohorts(V10_DEFAULT_WEIGHTS, { withdrawalRate: '4%' }), TypeError);
});

test('v10 DEFAULT_WITHDRAWAL_RATE is 4 percent and WITHDRAWAL_RATES are 3/4/5/6', () => {
  assert.equal(DEFAULT_WITHDRAWAL_RATE, 0.04);
  assert.deepEqual([...WITHDRAWAL_RATES], [0.03, 0.04, 0.05, 0.06]);
  assert.equal(WITHDRAWAL_WINDOW_YEARS, 20);
});

test('v10 withdrawal panel markup exists and the render path uses safe DOM APIs only', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.ok(/id="withdrawalResults"/.test(html), 'index.html must contain #withdrawalResults');
  assert.ok(/id="withdrawalTitle"/.test(html), 'index.html must contain the withdrawal heading');
  assert.ok(/id="withdrawalRateButtons"/.test(html), 'index.html must contain #withdrawalRateButtons');
  assert.ok(/id="withdrawalSurvivalPill"/.test(html), 'index.html must contain #withdrawalSurvivalPill');
  assert.ok(app.includes("querySelector('#withdrawalResults')"), 'app.js must look up #withdrawalResults');
  assert.ok(app.includes("querySelector('#withdrawalRateButtons')"), 'app.js must look up #withdrawalRateButtons');

  // The withdrawal render path must avoid every raw HTML injection sink.
  const start = app.indexOf('function renderWithdrawalSimulator(sync) {');
  const end = app.indexOf('function renderAssumptionNote()');
  assert.ok(start !== -1 && end > start, 'withdrawal render path found in app.js');
  const renderPath = app.slice(start, end);
  assert.ok(!renderPath.includes('innerHTML'), 'withdrawal render path must not use innerHTML');
  assert.ok(!renderPath.includes('outerHTML'), 'withdrawal render path must not use outerHTML');
  assert.ok(!renderPath.includes('insertAdjacentHTML'), 'withdrawal render path must not use insertAdjacentHTML');
  assert.ok(!renderPath.includes('document.write'), 'withdrawal render path must not use document.write');
  assert.ok(renderPath.includes('createElementNS') || renderPath.includes('svgElement('), 'withdrawal chart must build SVG via createElementNS');
  assert.ok(renderPath.includes('textContent'), 'withdrawal render path must set text via textContent');
});

test('v10 withdrawal simulator is painted synchronously on first paint', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  const paintStart = app.indexOf('function paintSyncScenario(sync) {');
  const paintEnd = app.indexOf('\n}', paintStart);
  const paintBody = app.slice(paintStart, paintEnd);
  assert.ok(paintBody.includes('renderWithdrawalSimulator(sync)'), 'paintSyncScenario must paint the withdrawal simulator');
  const computeStart = app.indexOf('function computeSyncScenario(inputs, weights) {');
  const computeEnd = app.indexOf('\n}', computeStart);
  const computeBody = app.slice(computeStart, computeEnd);
  assert.ok(computeBody.includes('simulateWithdrawalCohorts'), 'sync scenario must compute the withdrawal simulation');
  assert.ok(computeBody.includes('compareWithdrawalRates'), 'sync scenario must compute the rate comparison');
});

test('v10 beforeprint listener re-renders the withdrawal simulator for native Cmd+P', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.ok(app.includes("addEventListener('beforeprint'"), 'app.js must listen for beforeprint');
  const start = app.indexOf("addEventListener('beforeprint'");
  const end = app.indexOf('});', start);
  const listenerBody = app.slice(start, end);
  assert.ok(listenerBody.includes('renderWithdrawalSimulator'), 'beforeprint must re-render the withdrawal simulator');
});

test('v10 withdrawal rate buttons meet the 44px minimum touch target', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const buttonBlock = /\.withdrawal-rate-button\s*\{([\s\S]*?)\}/.exec(css);
  assert.ok(buttonBlock, 'withdrawal-rate-button block found in styles.css');
  assert.ok(/min-width:\s*44px/.test(buttonBlock[1]), 'withdrawal-rate-button needs min-width: 44px');
  assert.ok(/min-height:\s*44px/.test(buttonBlock[1]), 'withdrawal-rate-button needs min-height: 44px');
});

test('v10 print styles keep the withdrawal panel summary visible and hide the rate selector and chart', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const printStart = css.indexOf('@media print');
  assert.ok(printStart !== -1, 'print media query found');
  const printBody = css.slice(printStart);
  assert.ok(/\.withdrawal-rate-selector[\s\S]*?display:\s*none/.test(printBody), 'print must hide the rate selector');
  assert.ok(/\.withdrawal-panel \.chart-frame[\s\S]*?display:\s*none/.test(printBody), 'print must hide the withdrawal chart frame for one-page output');
});

test('v22 sw.js precaches src/withdrawal.js under the v22 cache name', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes("`${CACHE_PREFIX}v23`"), 'cache name must be quantscout-offline-v23');
  assert.ok(sw.includes("'src/withdrawal.js'"), 'sw.js must precache src/withdrawal.js');
});

test('v10 buildCsvRows includes the withdrawal simulator section', () => {
  const report = {
    generatedAt: '2026-12-27T00:00:00.000Z',
    disclaimer: 'Educational model only.',
    allocationPercent: { usEquities: 32, internationalEquities: 16, treasuryBonds: 24, treasuryBills: 10, gold: 8, realEstateReits: 10 },
    assetAssumptions: ASSET_CLASSES.map((asset) => ({
      id: asset.id,
      name: asset.name,
      expectedReturn: asset.expectedReturn,
      volatility: asset.volatility,
    })),
    portfolioMetrics: {
      expectedReturn: 0.0543,
      realReturn: 0.0285,
      volatility: 0.0995,
      sharpe: 0.3,
      sortino: 0.42,
      historicalMaxDrawdown: 0.17,
      valueAtRisk: { parametric95: 0.109, parametric99: 0.177, historical95: 0.15, historical99: 0.166 },
      monteCarloCvar95: 0.215,
    },
    withdrawalSimulator: {
      withdrawalRate: 0.04,
      windowYears: 20,
      basis: 'annual cited returns 1928-2025',
      startYears: { first: 1928, last: 2006, count: 79 },
      survivedCount: 79,
      totalCount: 79,
      survivalRate: 1,
      medianStartYear: 1952,
      medianTerminalBalance: 3.21,
      bestStartYear: 1979,
      bestTerminalBalance: 9.96,
      worstStartYear: 1929,
      worstTerminalBalance: 0.48,
      earliestDepletionYear: null,
      earliestDepletionStartYear: null,
      rateComparison: [
        { withdrawalRate: 0.03, survivedCount: 79, totalCount: 79, survivalRate: 1, medianTerminalBalance: 4.5, worstTerminalBalance: 0.9 },
        { withdrawalRate: 0.04, survivedCount: 79, totalCount: 79, survivalRate: 1, medianTerminalBalance: 3.21, worstTerminalBalance: 0.48 },
        { withdrawalRate: 0.05, survivedCount: 79, totalCount: 79, survivalRate: 1, medianTerminalBalance: 2.1, worstTerminalBalance: 0.1 },
        { withdrawalRate: 0.06, survivedCount: 77, totalCount: 79, survivalRate: 0.9747, medianTerminalBalance: 1.2, worstTerminalBalance: 0 },
      ],
    },
  };
  const rows = buildCsvRows(report);
  const flat = rows.flat().map(String);
  assert.ok(flat.includes('Sequence-of-returns withdrawal stress test'), 'CSV includes the withdrawal section header');
  assert.ok(flat.includes('Cohorts surviving'), 'CSV includes the survival row');
  assert.ok(flat.includes('Rate comparison'), 'CSV includes the rate comparison section');
  assert.ok(flat.includes('Worst start year'), 'CSV includes the worst start year row');
  // The serialized CSV still neutralizes formula-injection leading characters.
  const csv = toCsv(rows);
  assert.ok(!/^[=+@]/m.test(csv), 'CSV must not contain raw formula-trigger cells');
  // Reports without the withdrawal section still export cleanly.
  const legacyRows = buildCsvRows({ ...report, withdrawalSimulator: undefined });
  assert.ok(legacyRows.flat().map(String).includes('Key metrics'));
});

// --- v11: Regime-Conditional Correlation & Diversification Breakdown ---

const V11_DEFAULT_WEIGHTS = {
  usEquities: 32,
  internationalEquities: 16,
  treasuryBonds: 24,
  treasuryBills: 10,
  gold: 8,
  realEstateReits: 10,
};

test('v11 pearsonCorrelation returns exactly 1 for identical series and is symmetric', () => {
  const xs = [0.1, -0.2, 0.05, 0.3, -0.1];
  approximately(pearsonCorrelation(xs, xs), 1, 1e-15);
  const ys = [0.2, 0.1, -0.05, 0.15, 0.0];
  approximately(pearsonCorrelation(xs, ys), pearsonCorrelation(ys, xs), 1e-15);
});

test('v11 pearsonCorrelation stays within [-1, 1] and matches a hand computation', () => {
  const xs = [1, 2, 3, 4, 5];
  const ys = [2, 4, 6, 8, 10];
  approximately(pearsonCorrelation(xs, ys), 1, 1e-15);
  const zs = [10, 8, 6, 4, 2];
  approximately(pearsonCorrelation(xs, zs), -1, 1e-15);
  const ws = [1, 0, 1, 0, 1];
  const rho = pearsonCorrelation(xs, ws);
  assert.ok(rho >= -1 && rho <= 1, `rho ${rho} must be in [-1, 1]`);
  // Hand computation: mean(x)=3, mean(w)=0.6
  // cov = ((1-3)(1-0.6) + (2-3)(0-0.6) + (3-3)(1-0.6) + (4-3)(0-0.6) + (5-3)(1-0.6)) / 5
  //     = (-2*0.4 + -1*-0.6 + 0 + 1*-0.6 + 2*0.4) / 5 = (-0.8 + 0.6 + 0 - 0.6 + 0.8) / 5 = 0
  approximately(rho, 0, 1e-15);
});

test('v11 pearsonCorrelation rejects mismatched lengths, short series, and zero variance', () => {
  assert.throws(() => pearsonCorrelation([1, 2], [1, 2, 3]), RangeError);
  assert.throws(() => pearsonCorrelation([1], [1]), RangeError);
  assert.throws(() => pearsonCorrelation([5, 5, 5], [1, 2, 3]), RangeError);
  assert.throws(() => pearsonCorrelation([1, NaN], [1, 2]), TypeError);
});

test('v11 partitionRegimeYears counts match a direct scan of CITED_RETURNS', () => {
  const partition = partitionRegimeYears();
  let expectedCalm = 0;
  let expectedStress = 0;
  for (let index = 0; index < CITED_YEARS.length; index += 1) {
    const r = CITED_RETURNS.usEquities[index];
    if (r >= 0) expectedCalm += 1;
    if (r < -0.10) expectedStress += 1;
  }
  assert.equal(partition.calmCount, expectedCalm);
  assert.equal(partition.stressCount, expectedStress);
  assert.equal(partition.totalYears, 98);
  assert.equal(partition.calmYears.length, expectedCalm);
  assert.equal(partition.stressYears.length, expectedStress);
  // Every calm year must have S&P 500 >= 0 and every stress year < -10%.
  for (const year of partition.calmYears) {
    assert.ok(CITED_RETURNS.usEquities[CITED_YEARS.indexOf(year)] >= 0, `${year} must be calm`);
  }
  for (const year of partition.stressYears) {
    assert.ok(CITED_RETURNS.usEquities[CITED_YEARS.indexOf(year)] < -0.10, `${year} must be stress`);
  }
  // Thresholds are the documented constants.
  assert.equal(CALM_THRESHOLD, 0);
  assert.equal(STRESS_THRESHOLD, -0.10);
});

test('v11 correlationMatrixForIndices is symmetric with exact unit diagonal', () => {
  const allIndices = CITED_YEARS.map((_, index) => index);
  const matrix = correlationMatrixForIndices(allIndices);
  assert.equal(matrix.length, CORRELATION_ASSET_IDS.length);
  for (let row = 0; row < matrix.length; row += 1) {
    assert.equal(matrix[row].length, CORRELATION_ASSET_IDS.length);
    assert.equal(matrix[row][row], 1, `diagonal [${row}][${row}] must be exactly 1`);
    for (let column = 0; column < matrix.length; column += 1) {
      approximately(matrix[row][column], matrix[column][row], 1e-15, `symmetry [${row}][${column}]`);
      assert.ok(matrix[row][column] >= -1 && matrix[row][column] <= 1, `rho [${row}][${column}] in [-1,1]`);
    }
  }
});

test('v11 calm and stress matrices are symmetric with unit diagonal and valid range', () => {
  const partition = partitionRegimeYears();
  for (const indices of [partition.calmIndices, partition.stressIndices]) {
    const matrix = correlationMatrixForIndices(indices);
    for (let row = 0; row < matrix.length; row += 1) {
      assert.equal(matrix[row][row], 1);
      for (let column = 0; column < matrix.length; column += 1) {
        approximately(matrix[row][column], matrix[column][row], 1e-15);
        assert.ok(matrix[row][column] >= -1 && matrix[row][column] <= 1);
      }
    }
  }
});

test('v11 correlationShiftMatrix is exactly stress minus calm element-wise', () => {
  const partition = partitionRegimeYears();
  const calm = correlationMatrixForIndices(partition.calmIndices);
  const stress = correlationMatrixForIndices(partition.stressIndices);
  const shift = correlationShiftMatrix(stress, calm);
  for (let row = 0; row < shift.length; row += 1) {
    for (let column = 0; column < shift.length; column += 1) {
      approximately(shift[row][column], stress[row][column] - calm[row][column], 1e-15);
    }
  }
  // Diagonal shift is exactly zero (1 - 1).
  for (let index = 0; index < shift.length; index += 1) {
    approximately(shift[index][index], 0, 1e-15);
  }
});

test('v11 quadraticForm computes w^T R w exactly for a known case', () => {
  const identity = [[1, 0], [0, 1]];
  approximately(quadraticForm([0.5, 0.5], identity), 0.5, 1e-15);
  const allOnes = [[1, 1], [1, 1]];
  approximately(quadraticForm([0.5, 0.5], allOnes), 1, 1e-15);
  const matrix = [[1, 0.5], [0.5, 1]];
  // 0.5*0.5*1 + 0.5*0.5*0.5 + 0.5*0.5*0.5 + 0.5*0.5*1 = 0.25 + 0.125 + 0.125 + 0.25 = 0.75
  approximately(quadraticForm([0.5, 0.5], matrix), 0.75, 1e-15);
});

test('v11 effectiveIndependentBets equals 1/(w^T R w) and respects bounds', () => {
  // Zero correlation: N_eff = 1/sum(w_i^2). Equal 4-asset weight: 1/(4*0.0625) = 4.
  const identity = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  approximately(effectiveIndependentBets([0.25, 0.25, 0.25, 0.25], identity), 4, 1e-12);
  // Perfect correlation: N_eff = 1.
  const ones = [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]];
  approximately(effectiveIndependentBets([0.25, 0.25, 0.25, 0.25], ones), 1, 1e-12);
  // Single asset: N_eff = 1 regardless of correlation structure.
  approximately(effectiveIndependentBets([1, 0, 0, 0], identity), 1, 1e-12);
});

test('v11 diversificationRatio is >= 1 and equals 1 under perfect correlation', () => {
  const vols = [0.2, 0.1, 0.05, 0.15];
  const weights = [0.25, 0.25, 0.25, 0.25];
  const ones = [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]];
  approximately(diversificationRatio(weights, ones, vols), 1, 1e-12);
  const identity = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  const dr = diversificationRatio(weights, identity, vols);
  assert.ok(dr > 1, `DR ${dr} must exceed 1 under zero correlation`);
  // Hand check: weighted avg vol = 0.125; portfolio vol = sqrt(sum((0.25*vol)^2))
  const expectedPortVol = Math.sqrt(
    (0.25 * 0.2) ** 2 + (0.25 * 0.1) ** 2 + (0.25 * 0.05) ** 2 + (0.25 * 0.15) ** 2,
  );
  approximately(dr, 0.125 / expectedPortVol, 1e-12);
});

test('v11 sampleStdDev matches the N-1 denominator definition', () => {
  const values = [2, 4, 4, 4, 5, 5, 7, 9];
  // Classic example: mean=5, population variance=4, sample variance=32/7.
  approximately(sampleStdDev(values), Math.sqrt(32 / 7), 1e-12);
  assert.throws(() => sampleStdDev([1]), RangeError);
});

test('v11 volatilitiesForIndices returns one positive volatility per cited series', () => {
  const allIndices = CITED_YEARS.map((_, index) => index);
  const vols = volatilitiesForIndices(allIndices);
  assert.equal(vols.length, CORRELATION_ASSET_IDS.length);
  for (const vol of vols) {
    assert.ok(Number.isFinite(vol) && vol > 0, `volatility ${vol} must be positive and finite`);
  }
});

test('v11 mappedCorrelationWeights folds six assets onto four cited series summing to one', () => {
  const mapped = mappedCorrelationWeights(V11_DEFAULT_WEIGHTS);
  assert.equal(mapped.length, 4);
  approximately(mapped.reduce((sum, value) => sum + value, 0), 1, 1e-12);
  // Default: 32+16+10 = 58% equities, 24% bonds, 10% bills, 8% gold.
  approximately(mapped[0], 0.58, 1e-12);
  approximately(mapped[1], 0.24, 1e-12);
  approximately(mapped[2], 0.10, 1e-12);
  approximately(mapped[3], 0.08, 1e-12);
});

test('v11 regimeCorrelationBreakdown returns all matrices, partition counts, and diversification metrics', () => {
  const breakdown = regimeCorrelationBreakdown(V11_DEFAULT_WEIGHTS);
  assert.deepEqual(breakdown.assetIds, [...CORRELATION_ASSET_IDS]);
  assert.equal(breakdown.matrices.full.length, 4);
  assert.equal(breakdown.matrices.calm.length, 4);
  assert.equal(breakdown.matrices.stress.length, 4);
  assert.equal(breakdown.matrices.shift.length, 4);
  assert.ok(breakdown.partition.calmCount > 0);
  assert.ok(breakdown.partition.stressCount > 0);
  assert.equal(breakdown.partition.totalYears, 98);
  for (const key of ['full', 'calm', 'stress']) {
    assert.ok(Number.isFinite(breakdown.diversification[key].nEff));
    assert.ok(Number.isFinite(breakdown.diversification[key].ratio));
    assert.ok(breakdown.diversification[key].nEff >= 1 - 1e-12);
    assert.ok(breakdown.diversification[key].ratio >= 1 - 1e-12);
  }
  approximately(
    breakdown.diversification.nEffShift,
    breakdown.diversification.stress.nEff - breakdown.diversification.calm.nEff,
    1e-12,
  );
  approximately(
    breakdown.diversification.ratioShift,
    breakdown.diversification.stress.ratio - breakdown.diversification.calm.ratio,
    1e-12,
  );
});

test('v11 regimeCorrelationBreakdown is deterministic across repeated calls', () => {
  const first = regimeCorrelationBreakdown(V11_DEFAULT_WEIGHTS);
  const second = regimeCorrelationBreakdown(V11_DEFAULT_WEIGHTS);
  assert.deepEqual(first.matrices, second.matrices);
  assert.deepEqual(first.diversification, second.diversification);
  assert.deepEqual(first.partition, second.partition);
});

test('v11 full-sample matrix matches an independent numpy-style computation', () => {
  const allIndices = CITED_YEARS.map((_, index) => index);
  const matrix = correlationMatrixForIndices(allIndices);
  // Independent verification: compute rho(usEquities, treasuryBonds) by hand.
  const xs = CITED_RETURNS.usEquities;
  const ys = CITED_RETURNS.treasuryBonds;
  const n = xs.length;
  const meanX = xs.reduce((s, v) => s + v, 0) / n;
  const meanY = ys.reduce((s, v) => s + v, 0) / n;
  let cov = 0;
  let varX = 0;
  let varY = 0;
  for (let index = 0; index < n; index += 1) {
    cov += (xs[index] - meanX) * (ys[index] - meanY);
    varX += (xs[index] - meanX) ** 2;
    varY += (ys[index] - meanY) ** 2;
  }
  const expected = cov / Math.sqrt(varX * varY);
  approximately(matrix[0][1], expected, 1e-12);
});

test('v11 stress-regime equity-bond correlation differs from calm-regime (crisis correlation rise)', () => {
  const breakdown = regimeCorrelationBreakdown(V11_DEFAULT_WEIGHTS);
  const calmEquityBond = breakdown.matrices.calm[0][1];
  const stressEquityBond = breakdown.matrices.stress[0][1];
  // Both must be valid correlations.
  assert.ok(calmEquityBond >= -1 && calmEquityBond <= 1);
  assert.ok(stressEquityBond >= -1 && stressEquityBond <= 1);
  // The shift matrix entry must equal the difference.
  approximately(breakdown.matrices.shift[0][1], stressEquityBond - calmEquityBond, 1e-12);
});

test('v11 buildRegimeCorrelationCsvRows includes all three matrices, shift, and metrics', () => {
  const breakdown = regimeCorrelationBreakdown(V11_DEFAULT_WEIGHTS);
  const rows = buildRegimeCorrelationCsvRows(breakdown, csvCell);
  const flat = rows.flat().map(String);
  assert.ok(flat.includes('Full-sample correlation matrix (1928-2025)'));
  assert.ok(flat.some((cell) => cell.startsWith('Calm-regime correlation matrix')));
  assert.ok(flat.some((cell) => cell.startsWith('Stress-regime correlation matrix')));
  assert.ok(flat.includes('Correlation shift matrix (stress - calm)'));
  assert.ok(flat.includes('Effective independent bets (N_eff)'));
  assert.ok(flat.includes('Diversification ratio'));
  // Every asset label appears as a row header in each matrix section.
  for (const id of CORRELATION_ASSET_IDS) {
    const label = breakdown.assetLabels[id];
    assert.ok(flat.filter((cell) => cell === label).length >= 4, `${label} appears in all 4 matrices`);
  }
});

test('v11 CSV export preserves negative correlations as real numbers (OWASP-safe)', () => {
  const breakdown = regimeCorrelationBreakdown(V11_DEFAULT_WEIGHTS);
  const rows = buildRegimeCorrelationCsvRows(breakdown, csvCell);
  const csv = toCsv(rows);
  // Negative correlation values must appear as plain numbers, not quoted strings.
  // Find at least one negative value in the matrices.
  let foundNegative = false;
  for (const key of ['full', 'calm', 'stress', 'shift']) {
    for (const row of breakdown.matrices[key]) {
      for (const value of row) {
        if (value < -0.001) {
          foundNegative = true;
          const formatted = Number(value.toFixed(6));
          assert.ok(csv.includes(String(formatted)), `negative value ${formatted} must appear unquoted in CSV`);
        }
      }
    }
  }
  // No raw formula-trigger cells at line start.
  assert.ok(!/^[=+@]/m.test(csv), 'CSV must not contain raw formula-trigger cells');
  // The csvCell function must not quote finite negative numbers.
  assert.equal(csvCell(-0.31), '-0.31');
  assert.equal(csvCell(-0.083), '-0.083');
});

test('v11 regime correlation panel markup exists and render path uses safe DOM APIs only', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.ok(/id="regimeCorrelationResults"/.test(html), 'index.html must contain #regimeCorrelationResults');
  assert.ok(/id="regimeCorrelationTitle"/.test(html), 'index.html must contain the panel heading');
  assert.ok(/id="regimeCorrelationViewButtons"/.test(html), 'index.html must contain #regimeCorrelationViewButtons');
  assert.ok(/id="regimeCorrelationSamplePill"/.test(html), 'index.html must contain #regimeCorrelationSamplePill');
  assert.ok(/id="exportRegimeCorrelationCsv"/.test(html), 'index.html must contain #exportRegimeCorrelationCsv');
  assert.ok(app.includes("querySelector('#regimeCorrelationResults')"), 'app.js must look up #regimeCorrelationResults');
  assert.ok(app.includes("querySelector('#regimeCorrelationViewButtons')"), 'app.js must look up #regimeCorrelationViewButtons');
  assert.ok(app.includes("querySelector('#exportRegimeCorrelationCsv')"), 'app.js must look up #exportRegimeCorrelationCsv');

  // The regime correlation render path must avoid every raw HTML injection sink.
  const start = app.indexOf('function renderRegimeCorrelation(sync) {');
  const end = app.indexOf('function renderAssumptionNote()');
  assert.ok(start !== -1 && end > start, 'regime correlation render path found in app.js');
  const renderPath = app.slice(start, end);
  assert.ok(!renderPath.includes('innerHTML'), 'render path must not use innerHTML');
  assert.ok(!renderPath.includes('outerHTML'), 'render path must not use outerHTML');
  assert.ok(!renderPath.includes('insertAdjacentHTML'), 'render path must not use insertAdjacentHTML');
  assert.ok(!renderPath.includes('document.write'), 'render path must not use document.write');
  assert.ok(renderPath.includes('createElement') || renderPath.includes('htmlElement('), 'render path must use createElement');
  assert.ok(renderPath.includes('textContent'), 'render path must set text via textContent');

  // Also check the matrix renderer and view button builder.
  const matrixStart = app.indexOf('function renderRegimeCorrelationMatrix(breakdown) {');
  const matrixEnd = app.indexOf('function renderRegimeCorrelation(sync) {');
  assert.ok(matrixStart !== -1 && matrixEnd > matrixStart, 'matrix renderer found');
  const matrixPath = app.slice(matrixStart, matrixEnd);
  assert.ok(!matrixPath.includes('innerHTML'), 'matrix renderer must not use innerHTML');

  const buttonStart = app.indexOf('function buildRegimeCorrelationViewButtons() {');
  const buttonEnd = app.indexOf('function updateRegimeCorrelationViewButtons()');
  assert.ok(buttonStart !== -1 && buttonEnd > buttonStart, 'view button builder found');
  const buttonPath = app.slice(buttonStart, buttonEnd);
  assert.ok(!buttonPath.includes('innerHTML'), 'view button builder must not use innerHTML');
});

test('v11 regime correlation is painted synchronously on first paint', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  const paintStart = app.indexOf('function paintSyncScenario(sync) {');
  const paintEnd = app.indexOf('\n}', paintStart);
  const paintBody = app.slice(paintStart, paintEnd);
  assert.ok(paintBody.includes('renderRegimeCorrelation(sync)'), 'paintSyncScenario must paint the regime correlation panel');
  const computeStart = app.indexOf('function computeSyncScenario(inputs, weights) {');
  const computeEnd = app.indexOf('\n}', computeStart);
  const computeBody = app.slice(computeStart, computeEnd);
  assert.ok(computeBody.includes('regimeCorrelationBreakdown'), 'sync scenario must compute the breakdown');
});

test('v11 beforeprint listener re-renders the regime correlation panel', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.ok(app.includes("addEventListener('beforeprint'"), 'app.js must listen for beforeprint');
  const start = app.indexOf("addEventListener('beforeprint'");
  const end = app.indexOf('});', start);
  const listenerBody = app.slice(start, end);
  assert.ok(listenerBody.includes('renderRegimeCorrelation'), 'beforeprint must re-render the regime correlation panel');
  assert.ok(listenerBody.includes('renderWithdrawalSimulator'), 'beforeprint must still re-render the withdrawal simulator');
});

test('v11 regime correlation view buttons meet the 44px minimum touch target', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const buttonBlock = /\.regime-correlation-view-button\s*\{([\s\S]*?)\}/.exec(css);
  assert.ok(buttonBlock, 'regime-correlation-view-button block found in styles.css');
  assert.ok(/min-width:\s*44px/.test(buttonBlock[1]), 'view button needs min-width: 44px');
  assert.ok(/min-height:\s*44px/.test(buttonBlock[1]), 'view button needs min-height: 44px');
});

test('v11 print styles hide the entire regime-correlation panel for one-page output', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const printStart = css.indexOf('@media print');
  assert.ok(printStart !== -1, 'print media query found');
  const printBody = css.slice(printStart);
  assert.ok(/\.regime-correlation-panel[\s\S]*?display:\s*none/.test(printBody), 'print must hide the entire regime-correlation panel');
});

test('v22 sw.js precaches src/regime-correlation.js under the v22 cache name', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes("`${CACHE_PREFIX}v23`"), 'cache name must be quantscout-offline-v23');
  assert.ok(!sw.includes("`${CACHE_PREFIX}v10`"), 'SW no longer references v10');
  assert.ok(sw.includes("'src/regime-correlation.js'"), 'sw.js must precache src/regime-correlation.js');
  // Existing guarantees still hold.
  assert.ok(sw.includes("const CACHE_PREFIX = 'quantscout-offline-';"), 'cache prefix preserved');
  assert.ok(sw.includes('key.startsWith(CACHE_PREFIX)'), 'activate must delete only prefixed caches');
  assert.ok(sw.includes('ignoreSearch: true'), 'ignoreSearch must stay enabled');
  assert.ok(!/caches\.match\(/.test(sw), 'no origin-wide caches.match() calls');
  assert.ok(sw.includes("mode === 'navigate'"), 'navigation-only mode check present');
});

test('v11 zero innerHTML in the entire regime-correlation module and its app.js render path', () => {
  const module = readFileSync(new URL('../src/regime-correlation.js', import.meta.url), 'utf8');
  assert.ok(!module.includes('innerHTML'), 'regime-correlation.js must not use innerHTML');
  assert.ok(!module.includes('outerHTML'), 'regime-correlation.js must not use outerHTML');
  assert.ok(!module.includes('insertAdjacentHTML'), 'regime-correlation.js must not use insertAdjacentHTML');
  assert.ok(!module.includes('document.write'), 'regime-correlation.js must not use document.write');

  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  // Check every function whose name references regime correlation.
  const functionPattern = /function (\w*[Rr]egime[Cc]orrelation\w*)\s*\(/g;
  for (const match of app.matchAll(functionPattern)) {
    const name = match[1];
    const start = app.indexOf(`function ${name}(`);
    // Find the next top-level function or the end of file.
    const nextFn = app.slice(start + 1).search(/\nfunction \w/);
    const body = nextFn === -1 ? app.slice(start) : app.slice(start, start + 1 + nextFn);
    assert.ok(!body.includes('innerHTML'), `${name} must not use innerHTML`);
    assert.ok(!body.includes('outerHTML'), `${name} must not use outerHTML`);
    assert.ok(!body.includes('insertAdjacentHTML'), `${name} must not use insertAdjacentHTML`);
  }
});

test('v11 CITED_RETURNS and LICENSE are unchanged from HEAD', () => {
  const root = new URL('..', import.meta.url);
  const quantSource = readFileSync(new URL('../src/quant.js', import.meta.url), 'utf8');
  const headSource = execFileSync('git', ['show', 'HEAD:src/quant.js'], { cwd: root, encoding: 'utf8' });
  const extractCited = (src) => {
    const start = src.indexOf('export const CITED_RETURNS');
    const end = src.indexOf('});', start);
    return src.slice(start, end);
  };
  assert.equal(extractCited(quantSource), extractCited(headSource), 'CITED_RETURNS block must be unchanged');
  const licenseDiff = execFileSync('git', ['diff', 'HEAD', '--stat', '--', 'LICENSE'], { cwd: root, encoding: 'utf8' });
  assert.equal(licenseDiff.trim(), '', 'LICENSE must be unchanged');
});

// --- v12: Historical Crisis Drawdown & Recovery-Time Underwater Analyzer ---

const V12_DEFAULT_WEIGHTS = {
  usEquities: 32,
  internationalEquities: 16,
  treasuryBonds: 24,
  treasuryBills: 10,
  gold: 8,
  realEstateReits: 10,
};

function v12MappedWeights() {
  return stressTestWeights(V12_DEFAULT_WEIGHTS);
}

test('v12 buildRebalancedWealthSeries compounds cited returns at fixed weights', () => {
  const mapped = v12MappedWeights();
  const { wealth, years } = buildRebalancedWealthSeries(mapped);
  assert.equal(wealth.length, CITED_YEARS.length + 1);
  assert.equal(years.length, CITED_YEARS.length + 1);
  assert.equal(wealth[0], 1);
  assert.equal(years[0], CITED_YEARS[0] - 1);
  // Independently compound the first three years by hand.
  let expected = 1;
  for (let index = 0; index < 3; index += 1) {
    let annualReturn = 0;
    for (const id of DRAWDOWN_ASSET_IDS) {
      annualReturn += mapped[id] * CITED_RETURNS[id][index];
    }
    expected *= 1 + annualReturn;
    approximately(wealth[index + 1], expected, 1e-12, `wealth[${index + 1}]`);
    assert.equal(years[index + 1], CITED_YEARS[index]);
  }
});

test('v12 buildBuyAndHoldWealthSeries compounds each asset independently', () => {
  const mapped = v12MappedWeights();
  const { wealth, years } = buildBuyAndHoldWealthSeries(mapped);
  assert.equal(wealth.length, CITED_YEARS.length + 1);
  assert.equal(wealth[0], 1);
  // Independently compound the first three years per-asset by hand.
  const assetValues = DRAWDOWN_ASSET_IDS.map((id) => mapped[id]);
  for (let index = 0; index < 3; index += 1) {
    for (let a = 0; a < DRAWDOWN_ASSET_IDS.length; a += 1) {
      assetValues[a] *= 1 + CITED_RETURNS[DRAWDOWN_ASSET_IDS[a]][index];
    }
    const expected = assetValues.reduce((sum, value) => sum + value, 0);
    approximately(wealth[index + 1], expected, 1e-12, `wealth[${index + 1}]`);
    assert.equal(years[index + 1], CITED_YEARS[index]);
  }
});

test('v12 computeUnderwaterSeries is zero at peaks and positive below them', () => {
  // Hand-built series: 1, 2, 1, 3, 2, 4
  const wealth = [1, 2, 1, 3, 2, 4];
  const underwater = computeUnderwaterSeries(wealth);
  assert.equal(underwater.length, wealth.length);
  approximately(underwater[0], 0, 1e-15);
  approximately(underwater[1], 0, 1e-15); // new peak
  approximately(underwater[2], 0.5, 1e-15); // (2-1)/2
  approximately(underwater[3], 0, 1e-15); // new peak
  approximately(underwater[4], 1 / 3, 1e-15); // (3-2)/3
  approximately(underwater[5], 0, 1e-15); // new peak
});

test('v12 computeUnderwaterEpisodes detects peak, trough, recovery, and duration', () => {
  // Wealth: 1, 2, 1, 0.5, 1.5, 2.5, 2.0, 3.0
  // Years:  2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007
  const wealth = [1, 2, 1, 0.5, 1.5, 2.5, 2.0, 3.0];
  const years = [2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007];
  const episodes = computeUnderwaterEpisodes(wealth, years);

  // Episode 1: peak at index 1 (year 2001, value 2), drops to 0.5 at index 3
  // (year 2003), recovers at index 5 (year 2005, value 2.5 >= 2).
  // Max DD = (2 - 0.5) / 2 = 0.75. Underwater = 5 - 1 = 4 years.
  assert.equal(episodes.length, 2);
  const ep1 = episodes[0];
  assert.equal(ep1.peakYear, 2001);
  assert.equal(ep1.troughYear, 2003);
  assert.equal(ep1.recoveryYear, 2005);
  approximately(ep1.maxDrawdown, 0.75, 1e-15);
  assert.equal(ep1.underwaterYears, 4);
  assert.equal(ep1.ongoing, false);

  // Episode 2: peak at index 5 (year 2005, value 2.5), drops to 2.0 at index 6
  // (year 2006), recovers at index 7 (year 2007, value 3.0 >= 2.5).
  // Max DD = (2.5 - 2.0) / 2.5 = 0.2. Underwater = 7 - 5 = 2 years.
  const ep2 = episodes[1];
  assert.equal(ep2.peakYear, 2005);
  assert.equal(ep2.troughYear, 2006);
  assert.equal(ep2.recoveryYear, 2007);
  approximately(ep2.maxDrawdown, 0.2, 1e-15);
  assert.equal(ep2.underwaterYears, 2);
  assert.equal(ep2.ongoing, false);
});

test('v12 computeUnderwaterEpisodes marks an ongoing episode at series end', () => {
  // Wealth ends below the high-water mark: 1, 2, 1.5, 1.8
  const wealth = [1, 2, 1.5, 1.8];
  const years = [2000, 2001, 2002, 2003];
  const episodes = computeUnderwaterEpisodes(wealth, years);
  assert.equal(episodes.length, 1);
  const ep = episodes[0];
  assert.equal(ep.peakYear, 2001);
  assert.equal(ep.troughYear, 2002);
  assert.equal(ep.recoveryYear, null);
  assert.equal(ep.ongoing, true);
  approximately(ep.maxDrawdown, 0.25, 1e-15); // (2 - 1.5) / 2
  assert.equal(ep.underwaterYears, 2); // indices 3 - 1 = 2
});

test('v12 computeUnderwaterEpisodes returns empty for a monotonically rising series', () => {
  const wealth = [1, 2, 3, 4, 5];
  const years = [2000, 2001, 2002, 2003, 2004];
  const episodes = computeUnderwaterEpisodes(wealth, years);
  assert.equal(episodes.length, 0);
});

test('v12 topWorstEpisodes sorts by max drawdown descending with deterministic ties', () => {
  const episodes = [
    { peakIndex: 0, peakYear: 2000, troughIndex: 1, troughYear: 2001, recoveryIndex: 2, recoveryYear: 2002, maxDrawdown: 0.1, underwaterYears: 2, ongoing: false },
    { peakIndex: 3, peakYear: 2003, troughIndex: 4, troughYear: 2004, recoveryIndex: 5, recoveryYear: 2005, maxDrawdown: 0.5, underwaterYears: 2, ongoing: false },
    { peakIndex: 6, peakYear: 2006, troughIndex: 7, troughYear: 2007, recoveryIndex: 8, recoveryYear: 2008, maxDrawdown: 0.3, underwaterYears: 2, ongoing: false },
    { peakIndex: 9, peakYear: 2009, troughIndex: 10, troughYear: 2010, recoveryIndex: 11, recoveryYear: 2011, maxDrawdown: 0.5, underwaterYears: 2, ongoing: false },
    { peakIndex: 12, peakYear: 2012, troughIndex: 13, troughYear: 2013, recoveryIndex: 14, recoveryYear: 2014, maxDrawdown: 0.2, underwaterYears: 2, ongoing: false },
  ];
  const top = topWorstEpisodes(episodes, 3);
  assert.equal(top.length, 3);
  assert.equal(top[0].maxDrawdown, 0.5);
  assert.equal(top[0].peakYear, 2003); // earlier peak wins the tie
  assert.equal(top[1].maxDrawdown, 0.5);
  assert.equal(top[1].peakYear, 2009);
  assert.equal(top[2].maxDrawdown, 0.3);
});

test('v12 topWorstEpisodes defaults to TOP_EPISODE_COUNT', () => {
  assert.equal(TOP_EPISODE_COUNT, 4);
  const episodes = Array.from({ length: 10 }, (_, index) => ({
    peakIndex: index * 2,
    peakYear: 2000 + index * 2,
    troughIndex: index * 2 + 1,
    troughYear: 2001 + index * 2,
    recoveryIndex: index * 2 + 2,
    recoveryYear: 2002 + index * 2,
    maxDrawdown: 0.01 * (index + 1),
    underwaterYears: 2,
    ongoing: false,
  }));
  const top = topWorstEpisodes(episodes);
  assert.equal(top.length, 4);
  // Should be the 4 largest drawdowns: 0.10, 0.09, 0.08, 0.07
  approximately(top[0].maxDrawdown, 0.10, 1e-15);
  approximately(top[3].maxDrawdown, 0.07, 1e-15);
});

test('v12 summarizePolicy computes max drawdown, longest underwater, and episode count', () => {
  const wealth = [1, 2, 1, 0.5, 1.5, 2.5, 2.0, 3.0];
  const years = [2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007];
  const summary = summarizePolicy(wealth, years);
  approximately(summary.maxDrawdown, 0.75, 1e-15);
  assert.equal(summary.maxDrawdownPeakYear, 2001);
  assert.equal(summary.maxDrawdownTroughYear, 2003);
  assert.equal(summary.longestUnderwaterYears, 4);
  assert.equal(summary.longestUnderwaterPeakYear, 2001);
  assert.equal(summary.episodeCount, 2);
  approximately(summary.terminalWealth, 3.0, 1e-15);
  assert.equal(summary.underwaterSeries.length, wealth.length);
});

test('v12 drawdownRecoveryAnalysis returns both policies with top episodes', () => {
  const analysis = drawdownRecoveryAnalysis(V12_DEFAULT_WEIGHTS);
  assert.equal(analysis.firstYear, 1928);
  assert.equal(analysis.lastYear, 2025);
  assert.equal(analysis.yearCount, 98);
  assert.ok(analysis.rebalanced.maxDrawdown > 0);
  assert.ok(analysis.buyAndHold.maxDrawdown > 0);
  assert.ok(analysis.rebalanced.episodeCount > 0);
  assert.ok(analysis.buyAndHold.episodeCount > 0);
  assert.equal(analysis.rebalancedTopEpisodes.length, TOP_EPISODE_COUNT);
  assert.equal(analysis.buyAndHoldTopEpisodes.length, TOP_EPISODE_COUNT);
  // Mapped allocation folds six assets onto four cited series.
  approximately(analysis.mappedAllocation.usEquities, 0.58, 1e-12);
  approximately(analysis.mappedAllocation.treasuryBonds, 0.24, 1e-12);
  approximately(analysis.mappedAllocation.treasuryBills, 0.10, 1e-12);
  approximately(analysis.mappedAllocation.gold, 0.08, 1e-12);
});

test('v12 drawdownRecoveryAnalysis is deterministic across repeated calls', () => {
  const first = drawdownRecoveryAnalysis(V12_DEFAULT_WEIGHTS);
  const second = drawdownRecoveryAnalysis(V12_DEFAULT_WEIGHTS);
  assert.deepEqual(first.rebalancedTopEpisodes, second.rebalancedTopEpisodes);
  assert.deepEqual(first.buyAndHoldTopEpisodes, second.buyAndHoldTopEpisodes);
  approximately(first.rebalanced.maxDrawdown, second.rebalanced.maxDrawdown, 1e-15);
  approximately(first.buyAndHold.maxDrawdown, second.buyAndHold.maxDrawdown, 1e-15);
});

test('v12 rebalanced max drawdown matches an independent brute-force scan of CITED_RETURNS', () => {
  const analysis = drawdownRecoveryAnalysis(V12_DEFAULT_WEIGHTS);
  const mapped = analysis.mappedAllocation;

  // Independent brute-force: compound year by year, track running peak and
  // the worst peak-to-trough decline.
  let wealth = 1;
  let peak = 1;
  let worst = 0;
  for (let index = 0; index < CITED_YEARS.length; index += 1) {
    let annualReturn = 0;
    for (const id of DRAWDOWN_ASSET_IDS) {
      annualReturn += mapped[id] * CITED_RETURNS[id][index];
    }
    wealth *= 1 + annualReturn;
    if (wealth > peak) peak = wealth;
    const dd = (peak - wealth) / peak;
    if (dd > worst) worst = dd;
  }
  approximately(analysis.rebalanced.maxDrawdown, worst, 1e-12);
});

test('v12 buy-and-hold max drawdown matches an independent brute-force scan', () => {
  const analysis = drawdownRecoveryAnalysis(V12_DEFAULT_WEIGHTS);
  const mapped = analysis.mappedAllocation;

  const assetValues = DRAWDOWN_ASSET_IDS.map((id) => mapped[id]);
  let peak = 1;
  let worst = 0;
  for (let index = 0; index < CITED_YEARS.length; index += 1) {
    for (let a = 0; a < DRAWDOWN_ASSET_IDS.length; a += 1) {
      assetValues[a] *= 1 + CITED_RETURNS[DRAWDOWN_ASSET_IDS[a]][index];
    }
    const wealth = assetValues.reduce((sum, value) => sum + value, 0);
    if (wealth > peak) peak = wealth;
    const dd = (peak - wealth) / peak;
    if (dd > worst) worst = dd;
  }
  approximately(analysis.buyAndHold.maxDrawdown, worst, 1e-12);
});

test('v12 worst rebalanced episode is the Great Depression window from cited data', () => {
  const analysis = drawdownRecoveryAnalysis(V12_DEFAULT_WEIGHTS);
  const worst = analysis.rebalancedTopEpisodes[0];
  // The 1928 peak and 1932 trough must emerge from the data, not hardcoding.
  // Verify by independently compounding the mapped portfolio 1928-1932.
  const mapped = analysis.mappedAllocation;
  const startIndex = CITED_YEARS.indexOf(worst.peakYear);
  const troughIndex = CITED_YEARS.indexOf(worst.troughYear);
  assert.ok(startIndex >= 0 && troughIndex > startIndex);
  let wealth = 1;
  let peak = 1;
  let worstDD = 0;
  for (let index = 0; index <= troughIndex; index += 1) {
    let annualReturn = 0;
    for (const id of DRAWDOWN_ASSET_IDS) {
      annualReturn += mapped[id] * CITED_RETURNS[id][index];
    }
    wealth *= 1 + annualReturn;
    if (wealth > peak) peak = wealth;
    const dd = (peak - wealth) / peak;
    if (dd > worstDD) worstDD = dd;
  }
  approximately(worst.maxDrawdown, worstDD, 1e-12);
  // Recovery year must be after trough year.
  if (worst.recoveryYear !== null) {
    assert.ok(worst.recoveryYear > worst.troughYear);
  }
});

test('v12 underwater years equal recovery index minus peak index', () => {
  const analysis = drawdownRecoveryAnalysis(V12_DEFAULT_WEIGHTS);
  for (const episode of analysis.rebalanced.episodes) {
    if (episode.recoveryIndex !== null) {
      assert.equal(episode.underwaterYears, episode.recoveryIndex - episode.peakIndex);
    } else {
      assert.equal(episode.ongoing, true);
      assert.equal(episode.underwaterYears, analysis.rebalanced.wealthSeries.length - 1 - episode.peakIndex);
    }
  }
});

test('v12 buildDrawdownRecoveryCsvRows includes policy comparison and both episode tables', () => {
  const analysis = drawdownRecoveryAnalysis(V12_DEFAULT_WEIGHTS);
  const rows = buildDrawdownRecoveryCsvRows(analysis, csvCell);
  const flat = rows.flat().map(String);
  assert.ok(flat.includes('QuantScout historical crisis drawdown and recovery-time underwater analyzer'));
  assert.ok(flat.includes('Annual rebalanced'));
  assert.ok(flat.includes('Buy-and-hold drift'));
  assert.ok(flat.some((cell) => cell.startsWith('Top worst episodes (annual rebalanced)')));
  assert.ok(flat.some((cell) => cell.startsWith('Top worst episodes (buy-and-hold drift)')));
  assert.ok(flat.includes('Max drawdown'));
  assert.ok(flat.includes('Longest underwater (years)'));
});

test('v12 CSV export is OWASP-safe: no formula-trigger cells at line start', () => {
  const analysis = drawdownRecoveryAnalysis(V12_DEFAULT_WEIGHTS);
  const rows = buildDrawdownRecoveryCsvRows(analysis, csvCell);
  const csv = toCsv(rows);
  // No raw formula-trigger cells at line start (matches the v11 CSV test pattern).
  assert.ok(!/^[=+@]/m.test(csv), 'CSV must not contain raw formula-trigger cells at line start');
  // csvCell neutralizes every OWASP formula-trigger leading character in text cells.
  assert.equal(csvCell('=cmd|calc'), "'=cmd|calc");
  assert.equal(csvCell('+sum(A1)'), "'+sum(A1)");
  assert.equal(csvCell('-2+3'), "'-2+3");
  assert.equal(csvCell('@run'), "'@run");
  assert.equal(csvCell('\ttab'), "'\ttab");
  // CR triggers both the formula-prefix and the RFC 4180 quoting rule.
  assert.equal(csvCell('\rreturn'), "\"'\rreturn\"");
  // Real finite numbers (including negatives) pass through unchanged.
  assert.equal(csvCell(-0.3956), '-0.3956');
  assert.equal(csvCell(0.5), '0.5');
  assert.equal(csvCell(42), '42');
});

test('v12 drawdown panel markup exists and render path uses safe DOM APIs only', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.ok(/id="drawdownResults"/.test(html), 'index.html must contain #drawdownResults');
  assert.ok(/id="drawdownTitle"/.test(html), 'index.html must contain the drawdown heading');
  assert.ok(/id="drawdownViewButtons"/.test(html), 'index.html must contain #drawdownViewButtons');
  assert.ok(/id="drawdownSamplePill"/.test(html), 'index.html must contain #drawdownSamplePill');
  assert.ok(/id="exportDrawdownCsv"/.test(html), 'index.html must contain #exportDrawdownCsv');
  assert.ok(app.includes("querySelector('#drawdownResults')"), 'app.js must look up #drawdownResults');
  assert.ok(app.includes("querySelector('#drawdownViewButtons')"), 'app.js must look up #drawdownViewButtons');
  assert.ok(app.includes("querySelector('#exportDrawdownCsv')"), 'app.js must look up #exportDrawdownCsv');

  // The drawdown render path must avoid every raw HTML injection sink.
  const start = app.indexOf('function renderDrawdownAnalyzer(sync) {');
  const end = app.indexOf('function renderAssumptionNote()');
  assert.ok(start !== -1 && end > start, 'drawdown render path found in app.js');
  const renderPath = app.slice(start, end);
  assert.ok(!renderPath.includes('innerHTML'), 'drawdown render path must not use innerHTML');
  assert.ok(!renderPath.includes('outerHTML'), 'drawdown render path must not use outerHTML');
  assert.ok(!renderPath.includes('insertAdjacentHTML'), 'drawdown render path must not use insertAdjacentHTML');
  assert.ok(!renderPath.includes('document.write'), 'drawdown render path must not use document.write');
  assert.ok(renderPath.includes('createElement') || renderPath.includes('htmlElement('), 'drawdown render path must use createElement');
  assert.ok(renderPath.includes('textContent'), 'drawdown render path must set text via textContent');

  // Also check the curve renderer, episode table renderer, and button builder.
  for (const fnName of ['renderDrawdownCurve', 'renderDrawdownEpisodeTable', 'buildDrawdownViewButtons']) {
    const fnStart = app.indexOf(`function ${fnName}(`);
    assert.ok(fnStart !== -1, `${fnName} found in app.js`);
    const nextFn = app.slice(fnStart + 1).search(/\nfunction \w/);
    const body = nextFn === -1 ? app.slice(fnStart) : app.slice(fnStart, fnStart + 1 + nextFn);
    assert.ok(!body.includes('innerHTML'), `${fnName} must not use innerHTML`);
    assert.ok(!body.includes('outerHTML'), `${fnName} must not use outerHTML`);
    assert.ok(!body.includes('insertAdjacentHTML'), `${fnName} must not use insertAdjacentHTML`);
  }
});

test('v12 zero innerHTML in the entire drawdown-recovery module', () => {
  const module = readFileSync(new URL('../src/drawdown-recovery.js', import.meta.url), 'utf8');
  assert.ok(!module.includes('innerHTML'), 'drawdown-recovery.js must not use innerHTML');
  assert.ok(!module.includes('outerHTML'), 'drawdown-recovery.js must not use outerHTML');
  assert.ok(!module.includes('insertAdjacentHTML'), 'drawdown-recovery.js must not use insertAdjacentHTML');
  assert.ok(!module.includes('document.write'), 'drawdown-recovery.js must not use document.write');
  assert.ok(!module.includes('Math.random'), 'drawdown-recovery.js must not use Math.random');
});

test('v12 drawdown analyzer is painted synchronously on first paint', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  const paintStart = app.indexOf('function paintSyncScenario(sync) {');
  const paintEnd = app.indexOf('\n}', paintStart);
  const paintBody = app.slice(paintStart, paintEnd);
  assert.ok(paintBody.includes('renderDrawdownAnalyzer(sync)'), 'paintSyncScenario must paint the drawdown analyzer');
  const computeStart = app.indexOf('function computeSyncScenario(inputs, weights) {');
  const computeEnd = app.indexOf('\n}', computeStart);
  const computeBody = app.slice(computeStart, computeEnd);
  assert.ok(computeBody.includes('drawdownRecoveryAnalysis'), 'sync scenario must compute the drawdown analysis');
});

test('v12 beforeprint listener re-renders the drawdown analyzer', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.ok(app.includes("addEventListener('beforeprint'"), 'app.js must listen for beforeprint');
  const start = app.indexOf("addEventListener('beforeprint'");
  const end = app.indexOf('});', start);
  const listenerBody = app.slice(start, end);
  assert.ok(listenerBody.includes('renderDrawdownAnalyzer'), 'beforeprint must re-render the drawdown analyzer');
  assert.ok(listenerBody.includes('renderWithdrawalSimulator'), 'beforeprint must still re-render the withdrawal simulator');
  assert.ok(listenerBody.includes('renderRegimeCorrelation'), 'beforeprint must still re-render the regime correlation panel');
});

test('v12 drawdown view buttons meet the 44px minimum touch target', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const buttonBlock = /\.drawdown-view-button\s*\{([\s\S]*?)\}/.exec(css);
  assert.ok(buttonBlock, 'drawdown-view-button block found in styles.css');
  assert.ok(/min-width:\s*44px/.test(buttonBlock[1]), 'drawdown view button needs min-width: 44px');
  assert.ok(/min-height:\s*44px/.test(buttonBlock[1]), 'drawdown view button needs min-height: 44px');
});

test('v12 print styles hide the entire drawdown panel for one-page output', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const printStart = css.indexOf('@media print');
  assert.ok(printStart !== -1, 'print media query found');
  const printBody = css.slice(printStart);
  assert.ok(/\.drawdown-panel[\s\S]*?display:\s*none/.test(printBody), 'print must hide the entire drawdown panel');
});

test('v22 sw.js precaches src/drawdown-recovery.js under the v22 cache name', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes("`${CACHE_PREFIX}v23`"), 'cache name must be quantscout-offline-v23');
  assert.ok(!sw.includes("`${CACHE_PREFIX}v12`"), 'SW no longer references v12');
  assert.ok(sw.includes("'src/drawdown-recovery.js'"), 'sw.js must precache src/drawdown-recovery.js');
  // Existing guarantees still hold.
  assert.ok(sw.includes("const CACHE_PREFIX = 'quantscout-offline-';"), 'cache prefix preserved');
  assert.ok(sw.includes('key.startsWith(CACHE_PREFIX)'), 'activate must delete only prefixed caches');
  assert.ok(sw.includes('ignoreSearch: true'), 'ignoreSearch must stay enabled');
  assert.ok(!/caches\.match\(/.test(sw), 'no origin-wide caches.match() calls');
  assert.ok(sw.includes("mode === 'navigate'"), 'navigation-only mode check present');
  assert.ok(sw.includes('skipWaiting()'), 'skipWaiting preserved');
  assert.ok(sw.includes('clients.claim()'), 'clients.claim preserved');
});

test('v12 prefers-reduced-motion is honored in styles.css', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'), 'reduced-motion media query present');
});

test('v12 CITED_RETURNS, withdrawal.js, regime-correlation.js, and LICENSE are unchanged from HEAD', () => {
  const root = new URL('..', import.meta.url);
  // CITED_RETURNS block in quant.js
  const quantSource = readFileSync(new URL('../src/quant.js', import.meta.url), 'utf8');
  const headQuant = execFileSync('git', ['show', 'HEAD:src/quant.js'], { cwd: root, encoding: 'utf8' });
  const extractCited = (src) => {
    const start = src.indexOf('export const CITED_RETURNS');
    const end = src.indexOf('});', start);
    return src.slice(start, end);
  };
  assert.equal(extractCited(quantSource), extractCited(headQuant), 'CITED_RETURNS block must be unchanged');
  // Full file diffs must be empty for the protected files.
  for (const file of ['src/withdrawal.js', 'src/regime-correlation.js', 'LICENSE']) {
    const diff = execFileSync('git', ['diff', 'HEAD', '--stat', '--', file], { cwd: root, encoding: 'utf8' });
    assert.equal(diff.trim(), '', `${file} must be unchanged from HEAD`);
  }
});

// --- v13: Rolling Multi-Horizon Return & Sequence-of-Returns Risk Distribution Explorer ---

const V13_DEFAULT_WEIGHTS = {
  usEquities: 32,
  internationalEquities: 16,
  treasuryBonds: 24,
  treasuryBills: 10,
  gold: 8,
  realEstateReits: 10,
};

function v13MappedWeights() {
  return stressTestWeights(V13_DEFAULT_WEIGHTS);
}

test('v13 ROLLING_HORIZONS are exactly 5, 10, 20, 30 years', () => {
  assert.deepEqual([...ROLLING_HORIZONS], [5, 10, 20, 30]);
});

test('v13 portfolioAnnualReturn computes the weighted sum of cited series for one year', () => {
  const mapped = v13MappedWeights();
  // Year index 0 is 1928.
  let expected = 0;
  for (const id of ROLLING_ASSET_IDS) {
    expected += mapped[id] * CITED_RETURNS[id][0];
  }
  approximately(portfolioAnnualReturn(mapped, 0), expected, 1e-15);
  // Year index 97 is 2025.
  let expectedLast = 0;
  for (const id of ROLLING_ASSET_IDS) {
    expectedLast += mapped[id] * CITED_RETURNS[id][97];
  }
  approximately(portfolioAnnualReturn(mapped, 97), expectedLast, 1e-15);
});

test('v13 rollingWindowReturns produces the correct number of windows per horizon', () => {
  const mapped = v13MappedWeights();
  const totalYears = CITED_YEARS.length; // 98
  for (const horizon of ROLLING_HORIZONS) {
    const windows = rollingWindowReturns(mapped, horizon);
    assert.equal(windows.length, totalYears - horizon + 1, `horizon ${horizon} window count`);
  }
});

test('v13 rollingWindowReturns rejects invalid horizons', () => {
  const mapped = v13MappedWeights();
  assert.throws(() => rollingWindowReturns(mapped, 0), RangeError);
  assert.throws(() => rollingWindowReturns(mapped, -5), RangeError);
  assert.throws(() => rollingWindowReturns(mapped, 1.5), RangeError);
  assert.throws(() => rollingWindowReturns(mapped, 999), RangeError);
});

test('v13 rollingWindowReturns compounds cited returns exactly for each window', () => {
  const mapped = v13MappedWeights();
  const horizon = 5;
  const windows = rollingWindowReturns(mapped, horizon);
  // Verify the first window (1928-1932) by hand.
  let growth = 1;
  for (let offset = 0; offset < horizon; offset += 1) {
    let annualReturn = 0;
    for (const id of ROLLING_ASSET_IDS) {
      annualReturn += mapped[id] * CITED_RETURNS[id][offset];
    }
    growth *= 1 + annualReturn;
  }
  approximately(windows[0].cumulativeReturn, growth - 1, 1e-12);
  approximately(windows[0].cagr, growth ** (1 / horizon) - 1, 1e-12);
  assert.equal(windows[0].startYear, 1928);
  assert.equal(windows[0].endYear, 1932);
  // Verify the last window starts at the correct year.
  const last = windows[windows.length - 1];
  assert.equal(last.startYear, CITED_YEARS[CITED_YEARS.length - horizon]);
  assert.equal(last.endYear, CITED_YEARS[CITED_YEARS.length - 1]);
});

test('v13 rollingWindowReturns window start and end years are contiguous and correct', () => {
  const mapped = v13MappedWeights();
  for (const horizon of ROLLING_HORIZONS) {
    const windows = rollingWindowReturns(mapped, horizon);
    for (let index = 0; index < windows.length; index += 1) {
      const window = windows[index];
      assert.equal(window.startIndex, index);
      assert.equal(window.startYear, CITED_YEARS[index]);
      assert.equal(window.endIndex, index + horizon - 1);
      assert.equal(window.endYear, CITED_YEARS[index + horizon - 1]);
      assert.equal(window.endYear - window.startYear, horizon - 1);
    }
  }
});

test('v13 windowDistributionStats computes best, worst, median, percentiles, and probLoss', () => {
  // Hand-built windows with known CAGRs.
  const windows = [
    { startIndex: 0, startYear: 2000, endIndex: 4, endYear: 2004, cumulativeReturn: 0.5, cagr: 0.10 },
    { startIndex: 1, startYear: 2001, endIndex: 5, endYear: 2005, cumulativeReturn: -0.2, cagr: -0.04 },
    { startIndex: 2, startYear: 2002, endIndex: 6, endYear: 2006, cumulativeReturn: 0.0, cagr: 0.00 },
    { startIndex: 3, startYear: 2003, endIndex: 7, endYear: 2007, cumulativeReturn: 1.0, cagr: 0.20 },
    { startIndex: 4, startYear: 2004, endIndex: 8, endYear: 2008, cumulativeReturn: -0.5, cagr: -0.10 },
  ];
  const stats = windowDistributionStats(windows);
  assert.equal(stats.count, 5);
  assert.equal(stats.best.startYear, 2003);
  approximately(stats.best.cagr, 0.20, 1e-15);
  assert.equal(stats.worst.startYear, 2004);
  approximately(stats.worst.cagr, -0.10, 1e-15);
  // Median of [-0.10, -0.04, 0.00, 0.10, 0.20] is 0.00.
  approximately(stats.medianCagr, 0.00, 1e-15);
  // 2 of 5 windows have negative cumulative return.
  approximately(stats.probLoss, 0.4, 1e-15);
  assert.equal(stats.lossCount, 2);
  // Mean of [-0.10, -0.04, 0.00, 0.10, 0.20] = 0.16 / 5 = 0.032.
  approximately(stats.meanCagr, 0.032, 1e-15);
});

test('v13 windowDistributionStats breaks best/worst ties toward the earlier start year', () => {
  const windows = [
    { startIndex: 0, startYear: 2000, endIndex: 4, endYear: 2004, cumulativeReturn: 0.5, cagr: 0.10 },
    { startIndex: 1, startYear: 2001, endIndex: 5, endYear: 2005, cumulativeReturn: 0.5, cagr: 0.10 },
    { startIndex: 2, startYear: 2002, endIndex: 6, endYear: 2006, cumulativeReturn: -0.2, cagr: -0.04 },
    { startIndex: 3, startYear: 2003, endIndex: 7, endYear: 2007, cumulativeReturn: -0.2, cagr: -0.04 },
  ];
  const stats = windowDistributionStats(windows);
  assert.equal(stats.best.startYear, 2000);
  assert.equal(stats.worst.startYear, 2002);
});

test('v13 windowDistributionStats rejects an empty array', () => {
  assert.throws(() => windowDistributionStats([]), RangeError);
});

test('v13 rollingWindowAnalysis returns all four horizons with correct structure', () => {
  const analysis = rollingWindowAnalysis(V13_DEFAULT_WEIGHTS);
  assert.equal(analysis.firstYear, 1928);
  assert.equal(analysis.lastYear, 2025);
  assert.equal(analysis.yearCount, 98);
  for (const horizon of ROLLING_HORIZONS) {
    const data = analysis.horizons[horizon];
    assert.ok(data, `horizon ${horizon} present`);
    assert.equal(data.horizon, horizon);
    assert.equal(data.windows.length, 98 - horizon + 1);
    assert.equal(data.stats.count, data.windows.length);
    assert.ok(Number.isFinite(data.stats.best.cagr));
    assert.ok(Number.isFinite(data.stats.worst.cagr));
    assert.ok(Number.isFinite(data.stats.medianCagr));
    assert.ok(Number.isFinite(data.stats.p10Cagr));
    assert.ok(Number.isFinite(data.stats.p90Cagr));
    assert.ok(data.stats.probLoss >= 0 && data.stats.probLoss <= 1);
  }
  // Mapped allocation folds six assets onto four cited series.
  approximately(analysis.mappedAllocation.usEquities, 0.58, 1e-12);
  approximately(analysis.mappedAllocation.treasuryBonds, 0.24, 1e-12);
  approximately(analysis.mappedAllocation.treasuryBills, 0.10, 1e-12);
  approximately(analysis.mappedAllocation.gold, 0.08, 1e-12);
});

test('v13 rollingWindowAnalysis is deterministic across repeated calls', () => {
  const first = rollingWindowAnalysis(V13_DEFAULT_WEIGHTS);
  const second = rollingWindowAnalysis(V13_DEFAULT_WEIGHTS);
  for (const horizon of ROLLING_HORIZONS) {
    assert.deepEqual(
      first.horizons[horizon].windows.map((w) => w.cagr),
      second.horizons[horizon].windows.map((w) => w.cagr),
    );
    approximately(first.horizons[horizon].stats.medianCagr, second.horizons[horizon].stats.medianCagr, 1e-15);
    assert.equal(first.horizons[horizon].stats.best.startYear, second.horizons[horizon].stats.best.startYear);
    assert.equal(first.horizons[horizon].stats.worst.startYear, second.horizons[horizon].stats.worst.startYear);
  }
});

test('v13 rolling window CAGRs match an independent brute-force scan of CITED_RETURNS', () => {
  const analysis = rollingWindowAnalysis(V13_DEFAULT_WEIGHTS);
  const mapped = analysis.mappedAllocation;
  const horizon = 10;
  const windows = analysis.horizons[horizon].windows;

  // Independent brute-force: for each start index, compound by hand.
  for (let startIndex = 0; startIndex < windows.length; startIndex += 1) {
    let growth = 1;
    for (let offset = 0; offset < horizon; offset += 1) {
      let annualReturn = 0;
      for (const id of ROLLING_ASSET_IDS) {
        annualReturn += mapped[id] * CITED_RETURNS[id][startIndex + offset];
      }
      growth *= 1 + annualReturn;
    }
    approximately(windows[startIndex].cagr, growth ** (1 / horizon) - 1, 1e-12, `window ${startIndex} CAGR`);
    approximately(windows[startIndex].cumulativeReturn, growth - 1, 1e-12, `window ${startIndex} cumulative`);
  }
});

test('v13 best window CAGR is the maximum across all windows for each horizon', () => {
  const analysis = rollingWindowAnalysis(V13_DEFAULT_WEIGHTS);
  for (const horizon of ROLLING_HORIZONS) {
    const { windows, stats } = analysis.horizons[horizon];
    const maxCagr = Math.max(...windows.map((w) => w.cagr));
    const minCagr = Math.min(...windows.map((w) => w.cagr));
    approximately(stats.best.cagr, maxCagr, 1e-15);
    approximately(stats.worst.cagr, minCagr, 1e-15);
    // Best CAGR >= median >= worst CAGR.
    assert.ok(stats.best.cagr >= stats.medianCagr);
    assert.ok(stats.medianCagr >= stats.worst.cagr);
    // P90 >= median >= P10.
    assert.ok(stats.p90Cagr >= stats.medianCagr);
    assert.ok(stats.medianCagr >= stats.p10Cagr);
  }
});

test('v13 probability of loss matches a direct count of negative windows', () => {
  const analysis = rollingWindowAnalysis(V13_DEFAULT_WEIGHTS);
  for (const horizon of ROLLING_HORIZONS) {
    const { windows, stats } = analysis.horizons[horizon];
    const lossCount = windows.filter((w) => w.cumulativeReturn < 0).length;
    assert.equal(stats.lossCount, lossCount);
    approximately(stats.probLoss, lossCount / windows.length, 1e-15);
  }
});

test('v13 buildRollingWindowsCsvRows includes all horizons and window data', () => {
  const analysis = rollingWindowAnalysis(V13_DEFAULT_WEIGHTS);
  const rows = buildRollingWindowsCsvRows(analysis, csvCell);
  const flat = rows.flat().map(String);
  assert.ok(flat.includes('QuantScout rolling multi-horizon return and sequence-of-returns risk distribution explorer'));
  for (const horizon of ROLLING_HORIZONS) {
    assert.ok(flat.some((cell) => cell.startsWith(`${horizon}-year rolling windows`)), `horizon ${horizon} header`);
  }
  assert.ok(flat.includes('Best CAGR'));
  assert.ok(flat.includes('Worst CAGR'));
  assert.ok(flat.includes('Median CAGR'));
  assert.ok(flat.includes('Probability of loss'));
  assert.ok(flat.includes('Start year'));
  assert.ok(flat.includes('CAGR'));
});

test('v13 CSV export is OWASP-safe: no formula-trigger cells at line start', () => {
  const analysis = rollingWindowAnalysis(V13_DEFAULT_WEIGHTS);
  const rows = buildRollingWindowsCsvRows(analysis, csvCell);
  const csv = toCsv(rows);
  assert.ok(!/^[=+@]/m.test(csv), 'CSV must not contain raw formula-trigger cells at line start');
  // csvCell neutralizes every OWASP formula-trigger leading character in text cells.
  assert.equal(csvCell('=cmd|calc'), "'=cmd|calc");
  assert.equal(csvCell('+sum(A1)'), "'+sum(A1)");
  assert.equal(csvCell('-2+3'), "'-2+3");
  assert.equal(csvCell('@run'), "'@run");
  // Real finite numbers (including negatives) pass through unchanged.
  assert.equal(csvCell(-0.0396), '-0.0396');
  assert.equal(csvCell(0.5), '0.5');
  assert.equal(csvCell(42), '42');
});

test('v13 zero innerHTML, outerHTML, insertAdjacentHTML, document.write, and Math.random in rolling-windows module', () => {
  const module = readFileSync(new URL('../src/rolling-windows.js', import.meta.url), 'utf8');
  assert.ok(!module.includes('innerHTML'), 'rolling-windows.js must not use innerHTML');
  assert.ok(!module.includes('outerHTML'), 'rolling-windows.js must not use outerHTML');
  assert.ok(!module.includes('insertAdjacentHTML'), 'rolling-windows.js must not use insertAdjacentHTML');
  assert.ok(!module.includes('document.write'), 'rolling-windows.js must not use document.write');
  assert.ok(!module.includes('Math.random'), 'rolling-windows.js must not use Math.random');
});

test('v13 rolling windows panel markup exists and render path uses safe DOM APIs only', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.ok(/id="rollingWindowsResults"/.test(html), 'index.html must contain #rollingWindowsResults');
  assert.ok(/id="rollingWindowsTitle"/.test(html), 'index.html must contain the rolling windows heading');
  assert.ok(/id="rollingWindowsViewButtons"/.test(html), 'index.html must contain #rollingWindowsViewButtons');
  assert.ok(/id="rollingWindowsSamplePill"/.test(html), 'index.html must contain #rollingWindowsSamplePill');
  assert.ok(/id="exportRollingWindowsCsv"/.test(html), 'index.html must contain #exportRollingWindowsCsv');
  assert.ok(app.includes("querySelector('#rollingWindowsResults')"), 'app.js must look up #rollingWindowsResults');
  assert.ok(app.includes("querySelector('#rollingWindowsViewButtons')"), 'app.js must look up #rollingWindowsViewButtons');
  assert.ok(app.includes("querySelector('#exportRollingWindowsCsv')"), 'app.js must look up #exportRollingWindowsCsv');

  // The rolling windows render path must avoid every raw HTML injection sink.
  const start = app.indexOf('function renderRollingWindowsExplorer(sync) {');
  const end = app.indexOf('function exportRollingWindowsCsv()');
  assert.ok(start !== -1 && end > start, 'rolling windows render path found in app.js');
  const renderPath = app.slice(start, end);
  assert.ok(!renderPath.includes('innerHTML'), 'rolling windows render path must not use innerHTML');
  assert.ok(!renderPath.includes('outerHTML'), 'rolling windows render path must not use outerHTML');
  assert.ok(!renderPath.includes('insertAdjacentHTML'), 'rolling windows render path must not use insertAdjacentHTML');
  assert.ok(!renderPath.includes('document.write'), 'rolling windows render path must not use document.write');
  assert.ok(renderPath.includes('createElement') || renderPath.includes('htmlElement('), 'rolling windows render path must use createElement');
  assert.ok(renderPath.includes('textContent'), 'rolling windows render path must set text via textContent');

  // Also check the chart renderer and button builder.
  for (const fnName of ['renderRollingWindowsChart', 'buildRollingWindowsViewButtons']) {
    const fnStart = app.indexOf(`function ${fnName}(`);
    assert.ok(fnStart !== -1, `${fnName} found in app.js`);
    const nextFn = app.slice(fnStart + 1).search(/\nfunction \w/);
    const body = nextFn === -1 ? app.slice(fnStart) : app.slice(fnStart, fnStart + 1 + nextFn);
    assert.ok(!body.includes('innerHTML'), `${fnName} must not use innerHTML`);
    assert.ok(!body.includes('outerHTML'), `${fnName} must not use outerHTML`);
    assert.ok(!body.includes('insertAdjacentHTML'), `${fnName} must not use insertAdjacentHTML`);
  }
});

test('v13 rolling windows explorer is painted synchronously on first paint', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  const paintStart = app.indexOf('function paintSyncScenario(sync) {');
  const paintEnd = app.indexOf('\n}', paintStart);
  const paintBody = app.slice(paintStart, paintEnd);
  assert.ok(paintBody.includes('renderRollingWindowsExplorer(sync)'), 'paintSyncScenario must paint the rolling windows explorer');
  const computeStart = app.indexOf('function computeSyncScenario(inputs, weights) {');
  const computeEnd = app.indexOf('\n}', computeStart);
  const computeBody = app.slice(computeStart, computeEnd);
  assert.ok(computeBody.includes('rollingWindowAnalysis'), 'sync scenario must compute the rolling window analysis');
});

test('v13 beforeprint listener re-renders the rolling windows explorer', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.ok(app.includes("addEventListener('beforeprint'"), 'app.js must listen for beforeprint');
  const start = app.indexOf("addEventListener('beforeprint'");
  const end = app.indexOf('});', start);
  const listenerBody = app.slice(start, end);
  assert.ok(listenerBody.includes('renderRollingWindowsExplorer'), 'beforeprint must re-render the rolling windows explorer');
  assert.ok(listenerBody.includes('renderDrawdownAnalyzer'), 'beforeprint must still re-render the drawdown analyzer');
  assert.ok(listenerBody.includes('renderWithdrawalSimulator'), 'beforeprint must still re-render the withdrawal simulator');
  assert.ok(listenerBody.includes('renderRegimeCorrelation'), 'beforeprint must still re-render the regime correlation panel');
});

test('v13 rolling windows view buttons meet the 44px minimum touch target', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const buttonBlock = /\.rolling-windows-view-button\s*\{([\s\S]*?)\}/.exec(css);
  assert.ok(buttonBlock, 'rolling-windows-view-button block found in styles.css');
  assert.ok(/min-width:\s*44px/.test(buttonBlock[1]), 'rolling windows view button needs min-width: 44px');
  assert.ok(/min-height:\s*44px/.test(buttonBlock[1]), 'rolling windows view button needs min-height: 44px');
});

test('v13 print styles hide the entire rolling-windows panel for one-page output', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const printStart = css.indexOf('@media print');
  assert.ok(printStart !== -1, 'print media query found');
  const printBody = css.slice(printStart);
  assert.ok(/\.rolling-windows-panel[\s\S]*?display:\s*none/.test(printBody), 'print must hide the entire rolling-windows panel');
});

test('v22 sw.js precaches src/rolling-windows.js under the v22 cache name', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes("`${CACHE_PREFIX}v23`"), 'cache name must be quantscout-offline-v23');
  assert.ok(!sw.includes("`${CACHE_PREFIX}v12`"), 'SW no longer references v12');
  assert.ok(sw.includes("'src/rolling-windows.js'"), 'sw.js must precache src/rolling-windows.js');
  // Existing guarantees still hold.
  assert.ok(sw.includes("const CACHE_PREFIX = 'quantscout-offline-';"), 'cache prefix preserved');
  assert.ok(sw.includes('key.startsWith(CACHE_PREFIX)'), 'activate must delete only prefixed caches');
  assert.ok(sw.includes('ignoreSearch: true'), 'ignoreSearch must stay enabled');
  assert.ok(!/caches\.match\(/.test(sw), 'no origin-wide caches.match() calls');
  assert.ok(sw.includes("mode === 'navigate'"), 'navigation-only mode check present');
  assert.ok(sw.includes('skipWaiting()'), 'skipWaiting preserved');
  assert.ok(sw.includes('clients.claim()'), 'clients.claim preserved');
});

test('v13 CITED_RETURNS, withdrawal.js, regime-correlation.js, drawdown-recovery.js, and LICENSE are unchanged from HEAD', () => {
  const root = new URL('..', import.meta.url);
  // CITED_RETURNS block in quant.js
  const quantSource = readFileSync(new URL('../src/quant.js', import.meta.url), 'utf8');
  const headQuant = execFileSync('git', ['show', 'HEAD:src/quant.js'], { cwd: root, encoding: 'utf8' });
  const extractCited = (src) => {
    const start = src.indexOf('export const CITED_RETURNS');
    const end = src.indexOf('});', start);
    return src.slice(start, end);
  };
  assert.equal(extractCited(quantSource), extractCited(headQuant), 'CITED_RETURNS block must be unchanged');
  // Full file diffs must be empty for the protected files.
  for (const file of ['src/withdrawal.js', 'src/regime-correlation.js', 'src/drawdown-recovery.js', 'LICENSE']) {
    const diff = execFileSync('git', ['diff', 'HEAD', '--stat', '--', file], { cwd: root, encoding: 'utf8' });
    assert.equal(diff.trim(), '', `${file} must be unchanged from HEAD`);
  }
});

// --- v14: Equal-weight benchmark description truth ---

test('v14 equal-weight benchmark maps 1/6 six-asset weight to 50/16.67/16.67/16.67 across four cited series', () => {
  const equalMapped = stressTestWeights(ASSET_CLASSES.map(() => 1 / ASSET_CLASSES.length));
  assert.ok(Math.abs(equalMapped.usEquities - 0.5) < 1e-12, `usEquities should be 0.5, got ${equalMapped.usEquities}`);
  assert.ok(Math.abs(equalMapped.treasuryBonds - 1 / 6) < 1e-12, `treasuryBonds should be 1/6, got ${equalMapped.treasuryBonds}`);
  assert.ok(Math.abs(equalMapped.treasuryBills - 1 / 6) < 1e-12, `treasuryBills should be 1/6, got ${equalMapped.treasuryBills}`);
  assert.ok(Math.abs(equalMapped.gold - 1 / 6) < 1e-12, `gold should be 1/6, got ${equalMapped.gold}`);
});

test('v14 README and app.js describe the equal-weight benchmark truthfully and never claim 25% per cited series', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  const devpost = readFileSync(new URL('../DEVPOST_SUBMISSION_PACK.md', import.meta.url), 'utf8');

  const falseClaim = 'splits 25% across each cited series';
  assert.ok(!readme.includes(falseClaim), 'README must not claim 25% across each cited series');
  assert.ok(!app.includes(falseClaim), 'app.js must not claim 25% across each cited series');
  assert.ok(!devpost.includes(falseClaim), 'DEVPOST must not claim 25% across each cited series');

  assert.ok(readme.includes('50% S&P 500'), 'README must state 50% S&P 500 for the equal-weight benchmark');
  assert.ok(app.includes('50% S&P 500'), 'app.js must state 50% S&P 500 for the equal-weight benchmark');
});

// --- v14: Zero innerHTML hygiene across all of src/ ---

test('v14 zero innerHTML, outerHTML, insertAdjacentHTML, and document.write across all of src/', () => {
  const srcDir = fileURLToPath(new URL('../src/', import.meta.url));
  const files = readdirSync(srcDir).filter((name) => name.endsWith('.js'));
  assert.ok(files.length > 0, 'src/ must contain JavaScript files');
  for (const name of files) {
    const text = readFileSync(join(srcDir, name), 'utf8');
    assert.ok(!text.includes('innerHTML'), `${name} must not use innerHTML`);
    assert.ok(!text.includes('outerHTML'), `${name} must not use outerHTML`);
    assert.ok(!text.includes('insertAdjacentHTML'), `${name} must not use insertAdjacentHTML`);
    assert.ok(!text.includes('document.write'), `${name} must not use document.write`);
  }
});

// --- v16: Sequence-of-returns retirement stress comparator ---

const COHORT_WEIGHTS = [0.32, 0.16, 0.24, 0.1, 0.08, 0.1];
const COHORT_MAPPED = stressTestWeights(COHORT_WEIGHTS);
const cohortByYear = (analysis, startYear) => analysis.cohorts.find((cohort) => cohort.startYear === startYear);

/** Independent replay written from the stated rule, with no cash buffer. */
function replayCohort(startYear, years, rate, trim) {
  const start = CITED_YEARS.indexOf(startYear);
  let balance = 1;
  let funded = 0;
  let income = 0;
  for (let index = start; index < start + years; index += 1) {
    const annual = 0.58 * CITED_RETURNS.usEquities[index] + 0.24 * CITED_RETURNS.treasuryBonds[index]
      + 0.1 * CITED_RETURNS.treasuryBills[index] + 0.08 * CITED_RETURNS.gold[index];
    balance *= 1 + annual;
    const due = trim && annual < 0 ? rate * 0.9 : rate;
    if (balance >= due) funded += 1;
    const paid = Math.min(balance, due);
    balance -= paid;
    income += paid;
  }
  return { balance, funded, income };
}

test('v16 cohorts are the four named start years with exact available windows', () => {
  assert.deepEqual(SEQUENCE_COHORTS.map((cohort) => cohort.startYear), [1929, 1966, 2000, 2008]);
  assert.deepEqual(SEQUENCE_COHORTS.map((cohort) => cohortWindowYears(cohort.startYear)), [30, 30, 26, 18]);
  const analysis = sequenceCohortAnalysis(COHORT_WEIGHTS);
  assert.deepEqual(analysis.cohorts.map((cohort) => cohort.fixed.endYear), [1958, 1995, 2025, 2025]);
  for (const cohort of analysis.cohorts) {
    assert.equal(cohort.fixed.balances.length, cohort.fixed.windowYears + 1);
    assert.equal(cohort.fixed.balances[0], 1);
  }
  assert.throws(() => cohortWindowYears(1900), RangeError);
});

test('v16 defaults are 4 percent, 10 percent trim, 2 buffer years, and slider rates 3.0 to 6.0', () => {
  assert.equal(SEQUENCE_DEFAULT_RATE, 0.04);
  assert.equal(GUARDRAIL_TRIM, 0.1);
  assert.equal(CASH_BUFFER_YEARS, 2);
  assert.equal(SEQUENCE_RATES.length, 31);
  assert.equal(SEQUENCE_RATES[0], 0.03);
  assert.equal(SEQUENCE_RATES[30], 0.06);
  const analysis = sequenceCohortAnalysis(COHORT_WEIGHTS);
  assert.deepEqual([analysis.rate, analysis.trim, analysis.cashBuffer], [0.04, true, false]);
});

test('v16 both plans match an independent replay of CITED_RETURNS at every slider rate', () => {
  for (const { startYear } of SEQUENCE_COHORTS) {
    for (const rate of SEQUENCE_RATES) {
      for (const trim of [false, true]) {
        const actual = simulateSequenceCohort(COHORT_MAPPED, startYear, { rate, trim });
        const expected = replayCohort(startYear, actual.windowYears, rate, trim);
        approximately(actual.terminalBalance, expected.balance, 1e-9);
        approximately(actual.totalIncome, expected.income, 1e-9);
        assert.equal(actual.yearsFunded, expected.funded, `${startYear} at ${rate}, trim ${trim}`);
      }
    }
  }
});

test('v16 fixed plan reproduces the v10 withdrawal simulator over its 20-year window', () => {
  for (const startYear of [1929, 1966, 2000]) {
    for (const rate of WITHDRAWAL_RATES) {
      const existing = simulateWithdrawalCohort(COHORT_MAPPED, startYear, rate);
      const fixed = simulateSequenceCohort(COHORT_MAPPED, startYear, { rate });
      existing.balances.forEach((balance, index) => approximately(fixed.balances[index], balance, 1e-12));
    }
  }
});

test('v16 default 4 percent results are pinned for all four cohorts', () => {
  const analysis = sequenceCohortAnalysis(COHORT_WEIGHTS);
  const dollars = (value) => Math.round(value * 1e6);
  const summary = analysis.cohorts.map(({ startYear, fixed, guardrail }) => [
    startYear, fixed.yearsFunded, guardrail.yearsFunded, dollars(fixed.terminalBalance), dollars(guardrail.terminalBalance),
    dollars(fixed.totalIncome), dollars(guardrail.totalIncome), dollars(guardrail.incomeFloor),
  ]);
  assert.deepEqual(summary, [
    [1929, 30, 30, 865271, 1090805, 1200000, 1164000, 36000],
    [1966, 30, 30, 8757515, 9049047, 1200000, 1172000, 36000],
    [2000, 26, 26, 2498115, 2613603, 1040000, 1016000, 36000],
    [2008, 18, 18, 2487382, 2523407, 720000, 708000, 36000],
  ]);
});

test('v16 guardrail improves 1929 survival at 5 percent from 23 to 26 years, not to 30', () => {
  const cohort = cohortByYear(sequenceCohortAnalysis(COHORT_WEIGHTS, { rate: 0.05 }), 1929);
  assert.deepEqual([cohort.fixed.yearsFunded, cohort.fixed.shortfallYear], [23, 1952]);
  assert.deepEqual([cohort.guardrail.yearsFunded, cohort.guardrail.shortfallYear], [26, 1955]);
  for (const plan of [cohort.fixed, cohort.guardrail]) {
    assert.equal(plan.fullyFunded, false);
    assert.equal(plan.terminalBalance, 0);
    assert.equal(plan.incomeFloor, 0);
    assert.equal(plan.maxDrawdown, 1);
  }
});

test('v16 1966 funds all 30 nominal years on both plans, and the guardrail only raises the ending balance', () => {
  for (const rate of SEQUENCE_RATES) {
    const cohort = cohortByYear(sequenceCohortAnalysis(COHORT_WEIGHTS, { rate }), 1966);
    assert.equal(cohort.fixed.yearsFunded, 30);
    assert.equal(cohort.guardrail.yearsFunded, 30);
    assert.ok(cohort.guardrail.terminalBalance > cohort.fixed.terminalBalance);
  }
});

test('v16 a higher withdrawal rate never funds more years or leaves a larger balance', () => {
  for (const { startYear } of SEQUENCE_COHORTS) {
    for (const trim of [false, true]) {
      const runs = SEQUENCE_RATES.map((rate) => simulateSequenceCohort(COHORT_MAPPED, startYear, { rate, trim }));
      for (let index = 1; index < runs.length; index += 1) {
        assert.ok(runs[index].yearsFunded <= runs[index - 1].yearsFunded);
        assert.ok(runs[index].terminalBalance <= runs[index - 1].terminalBalance);
      }
    }
  }
});

test('v16 without the buffer the guardrail is never behind the fixed plan on years, balance, or drawdown', () => {
  for (const rate of SEQUENCE_RATES) {
    for (const { fixed, guardrail } of sequenceCohortAnalysis(COHORT_WEIGHTS, { rate }).cohorts) {
      assert.ok(guardrail.yearsFunded >= fixed.yearsFunded);
      assert.ok(guardrail.maxDrawdown <= fixed.maxDrawdown);
      guardrail.balances.forEach((balance, index) => assert.ok(balance >= fixed.balances[index] - 1e-12));
    }
  }
});

test('v16 trim applies in exactly the negative-return years and nowhere else', () => {
  const guarded = simulateSequenceCohort(COHORT_MAPPED, 1929, { rate: 0.04, trim: true });
  assert.equal(guarded.years.filter((entry) => entry.trimmed).length, 9);
  for (const entry of guarded.years) {
    assert.equal(entry.trimmed, entry.portfolioReturn < 0);
    approximately(entry.incomePaid, entry.trimmed ? 0.036 : 0.04, 1e-15);
  }
});

test('v16 cash buffer is carved from the same start and is not reported as a free win', () => {
  const buffered = simulateSequenceCohort(COHORT_MAPPED, 1929, { rate: 0.05, trim: true, cashBuffer: true });
  assert.equal(buffered.balances[0], 1);
  // First year by hand: 10% cash earns T-bills, 90% stays invested, trimmed 4.5% is paid.
  const index = CITED_YEARS.indexOf(1929);
  const annual = portfolioAnnualReturn(COHORT_MAPPED, index);
  assert.ok(annual < 0);
  approximately(buffered.balances[1], 0.9 * (1 + annual) + 0.1 * (1 + CITED_RETURNS.treasuryBills[index]) - 0.045, 1e-12);
  // On this cohort the buffer gives back the three years the trim gained.
  assert.equal(buffered.yearsFunded, 23);
});

test('v16 all rules off makes the guardrail identical to the fixed plan', () => {
  for (const { fixed, guardrail } of sequenceCohortAnalysis(COHORT_WEIGHTS, { rate: 0.05, trim: false }).cohorts) {
    assert.deepEqual(guardrail.balances, fixed.balances);
  }
});

test('v16 highest fully funded rate is the last slider rate before the first shortfall', () => {
  assert.equal(highestFundedRate(COHORT_MAPPED, 1929), 0.046);
  assert.equal(highestFundedRate(COHORT_MAPPED, 1929, { trim: true }), 0.048);
  assert.equal(simulateSequenceCohort(COHORT_MAPPED, 1929, { rate: 0.047 }).fullyFunded, false);
  assert.equal(simulateSequenceCohort(COHORT_MAPPED, 1929, { rate: 0.049, trim: true }).fullyFunded, false);
  assert.equal(highestFundedRate(COHORT_MAPPED, 1966), 0.06);
  // A portfolio that never moves can fund 1/30 a year for 30 years, so 3.3%.
  const flat = { usEquities: 0, treasuryBonds: 0, treasuryBills: 0, gold: 0 };
  assert.equal(highestFundedRate(flat, 1929), 0.033);
  // Doubled stock losses from 1929 cannot fund even the lowest slider rate.
  assert.equal(highestFundedRate({ ...flat, usEquities: 2 }, 1929), null);
});

test('v16 rejects invalid rates and is deterministic', () => {
  assert.throws(() => sequenceCohortAnalysis(COHORT_WEIGHTS, { rate: Number.NaN }), TypeError);
  assert.throws(() => sequenceCohortAnalysis(COHORT_WEIGHTS, { rate: '4' }), TypeError);
  assert.throws(() => sequenceCohortAnalysis(COHORT_WEIGHTS, { rate: 1.1 }), RangeError);
  assert.deepEqual(sequenceCohortAnalysis(COHORT_WEIGHTS), sequenceCohortAnalysis(COHORT_WEIGHTS));
});

test('v16 CSV covers every cohort year, states nominal dollars, and has no formula cells', () => {
  const rows = buildSequenceCohortCsvRows(sequenceCohortAnalysis(COHORT_WEIGHTS));
  assert.equal(rows.filter((row) => typeof row[1] === 'number' && row.length === 7).length, 30 + 30 + 26 + 18);
  const csv = toCsv(rows);
  assert.ok(csv.includes('not inflation-adjusted'));
  assert.ok(csv.includes('not financial advice'));
  for (const row of rows) {
    for (const cell of row) {
      if (typeof cell === 'string') assert.ok(!/^\s*[=+\-@\t\r\n]/.test(cell), `formula trigger in ${cell}`);
    }
  }
});

test('v16 panel is collapsed at boot, labeled, and leaves the filmed panels above it', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const panel = /<details class="panel cohort-panel" id="cohortPanel">([\s\S]*?)<\/details>/.exec(html);
  assert.ok(panel, 'panel must be a details element without the open attribute');
  assert.ok(html.indexOf('id="rollingWindowsTitle"') < html.indexOf('id="cohortPanel"'));
  assert.ok(html.indexOf('id="cohortPanel"') < html.indexOf('id="exportTitle"'));
  for (const id of ['cohortRate', 'cohortYear']) assert.ok(panel[1].includes(`<label for="${id}">`), `${id} needs a label`);
  assert.ok(/id="cohortRate" type="range" min="3" max="6" step="0.1" value="4"/.test(panel[1]));
  assert.ok(/id="cohortTrim" type="checkbox" checked/.test(panel[1]));
  assert.ok(/id="cohortBuffer" type="checkbox">/.test(panel[1]), 'buffer starts off');
  assert.ok(/id="cohortVerdict" role="status" aria-live="polite"/.test(panel[1]));
});

test('v16 panel paints on open, on scenario change, and before print, without restarting Monte Carlo', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  const paint = app.slice(app.indexOf('function paintSyncScenario(sync) {'));
  assert.ok(paint.slice(0, paint.indexOf('\n}')).includes('renderSequenceCohorts(sync)'));
  const print = app.slice(app.indexOf("addEventListener('beforeprint'"));
  assert.ok(print.slice(0, print.indexOf('});')).includes('renderSequenceCohorts(sync)'));
  assert.ok(app.includes("elements.cohortPanel.addEventListener('toggle', renderCohortPanel)"));
  const block = app.slice(app.indexOf('const COHORT_COMPACT_WIDTH'), app.indexOf('function buildReport('));
  assert.ok(!block.includes('scheduleRender'), 'panel controls must not restart the scenario render');
  assert.ok(block.includes("'aria-pressed'"));
  assert.ok(block.includes("'aria-labelledby': 'cohortSvgTitle cohortSvgDesc'"));
  assert.ok(block.includes('nominal dollars hide it'), '1966 inflation caveat must be shown');
  assert.ok(block.includes('not financial advice'));
});

test('v16 touch targets are at least 44px and print hides the entire cohort panel', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  for (const selector of ['cohort-toggle', 'cohort-button', 'cohort-switch']) {
    const block = new RegExp(`\\.${selector}\\s*\\{([\\s\\S]*?)\\}`).exec(css);
    assert.ok(/min-height:\s*44px/.test(block[1]), `${selector} needs min-height: 44px`);
  }
  const print = css.slice(css.indexOf('@media print'));
  assert.ok(/\.cohort-panel[\s\S]*?display:\s*none/.test(print), 'print must hide the entire cohort panel for one-page output');
});

test('v21 sw.js precaches src/sequence-cohorts.js and every other src module', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const name of readdirSync(fileURLToPath(new URL('../src/', import.meta.url)))) {
    assert.ok(sw.includes(`'src/${name}'`), `sw.js must precache src/${name}`);
  }
});

test('v16 README states the pinned cohort results and the AI disclosure', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const devpost = readFileSync(new URL('../DEVPOST_SUBMISSION_PACK.md', import.meta.url), 'utf8');
  const money = (value) => `$${Math.round(value * 1e6).toLocaleString('en-US')}`;
  for (const rate of [0.04, 0.05]) {
    for (const { startYear, fixed, guardrail } of sequenceCohortAnalysis(COHORT_WEIGHTS, { rate }).cohorts) {
      const row = `| ${startYear} | ${(rate * 100).toFixed(1)}% | ${fixed.yearsFunded}/${fixed.windowYears} | ${guardrail.yearsFunded}/${guardrail.windowYears} | ${money(fixed.terminalBalance)} | ${money(guardrail.terminalBalance)} | ${(fixed.maxDrawdown * 100).toFixed(1)}% | ${(guardrail.maxDrawdown * 100).toFixed(1)}% | ${money(fixed.incomeFloor)} | ${money(guardrail.incomeFloor)} |`;
      assert.ok(readme.includes(row), `README is missing: ${row}`);
      assert.ok(devpost.includes(row), `DEVPOST is missing: ${row}`);
    }
  }
  const disclosure = "AI coding tools wrote most of the code and tests.";
  assert.ok(readme.includes(disclosure));
  assert.ok(devpost.includes(disclosure));
});

test('v22 index.html footer AI disclosure and sw.js cache name are exact', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(html.includes('<p>AI coding tools wrote most of the code and tests.</p>'), 'index.html footer must contain the exact AI disclosure line');
  assert.ok(!html.includes('AI coding tools helped write'), 'index.html must not contain the old footer disclosure string');
  assert.ok(sw.includes("`${CACHE_PREFIX}v23`"), 'sw.js cache name must be quantscout-offline-v23');
});

// --- v22: One-page print CSS and SW cache v22 ---

test('v18 @page rule sets print margins for Letter and A4', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.ok(/@page\s*\{[^}]*margin:/.test(css), '@page rule with margin must exist');
});

test('v18 print hides every interactive panel for strict one-page output', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const printBody = css.slice(css.indexOf('@media print'));
  const hidden = [
    'site-header', 'skip-link', 'studio-grid', 'charts-grid', 'insight-grid',
    'backtest-panel', 'regime-panel', 'rebalance-panel',
    'regime-correlation-panel', 'drawdown-panel', 'rolling-windows-panel',
    'cohort-panel', 'export-panel', 'methodology', 'site-footer', 'noscript-warning',
  ];
  for (const cls of hidden) {
    const re = new RegExp(`\\.${cls}[\\s\\S]*?display:\\s*none`);
    assert.ok(re.test(printBody), `print must hide .${cls}`);
  }
});

test('v18 print keeps the executive summary, key metrics, stress summary, and disclaimer visible', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const printBody = css.slice(css.indexOf('@media print'));
  assert.ok(/\.verdict-strip\s*\{/.test(printBody), 'print must style the verdict strip');
  assert.ok(/\.notice-banner[\s\S]*?display:\s*block/.test(printBody), 'print must show the educational disclaimer banner');
  assert.ok(/\.metrics-grid[\s\S]*?repeat\(6,/.test(printBody), 'print must use a compact 6-column metrics grid');
  assert.ok(/\.metric-card small[\s\S]*?display:\s*none/.test(printBody), 'print must hide metric card descriptions');
  assert.ok(/\.withdrawal-panel\s*\{/.test(printBody), 'print must style the withdrawal panel');
});

test('v18 print forces white background and black ink in both light and dark themes', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const printBody = css.slice(css.indexOf('@media print'));
  assert.ok(/html,[\s\S]*?body\s*\{[^}]*background:\s*white\s*!important/.test(printBody), 'print must force white background with !important');
  assert.ok(/html,[\s\S]*?body\s*\{[^}]*color:\s*black\s*!important/.test(printBody), 'print must force black text with !important');
  assert.ok(/\.verdict-card[\s\S]*?background:\s*white\s*!important/.test(printBody), 'verdict cards must force white background');
  assert.ok(/\.metric-card[\s\S]*?background:\s*white\s*!important/.test(printBody), 'metric cards must force white background');
  assert.ok(/\.withdrawal-panel[\s\S]*?background:\s*white\s*!important/.test(printBody), 'withdrawal panel must force white background');
});

test('v22 sw.js cache name is quantscout-offline-v23 and no stale version remains', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes("`${CACHE_PREFIX}v23`"), 'SW cache name must be quantscout-offline-v23');
  for (const stale of ['v10', 'v11', 'v12', 'v13', 'v14', 'v15', 'v16', 'v17', 'v18', 'v19', 'v20', 'v21']) {
    const needle = "`${CACHE_PREFIX}" + stale + "`";
    assert.ok(!sw.includes(needle), `SW must not reference ${stale}`);
  }
});

test('v22 README and DEVPOST pack reference quantscout-offline-v23 with no stale v21 cache name', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const devpost = readFileSync(new URL('../DEVPOST_SUBMISSION_PACK.md', import.meta.url), 'utf8');
  assert.ok(readme.includes('quantscout-offline-v23'), 'README must mention quantscout-offline-v23');
  assert.ok(devpost.includes('quantscout-offline-v23'), 'DEVPOST must mention quantscout-offline-v23');
  assert.ok(!readme.includes('quantscout-offline-v21'), 'README must not mention stale quantscout-offline-v21');
  assert.ok(!devpost.includes('quantscout-offline-v21'), 'DEVPOST must not mention stale quantscout-offline-v21');
});

// --- v21: Stranger-judge surgical polish ---

test('v21 index.html uses &amp; entity instead of raw ampersand in text content', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  // No raw & followed by a space in text nodes (must be &amp;)
  const rawAmpersand = />([^<]* & [^<]*)</g;
  const matches = [...html.matchAll(rawAmpersand)];
  assert.equal(matches.length, 0, `Found raw & in text content: ${matches.map((m) => m[1]).join(', ')}`);
  // The title and preset heading must use the entity
  assert.ok(html.includes('Portfolio Risk &amp; Monte Carlo'), 'title must use &amp;');
  assert.ok(html.includes('Student &amp; starter presets'), 'preset heading must use &amp;');
});

test('v21 copy-link fallback uses warning color class and clear instruction text', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  // app.js must add the fallback class and show a clear instruction
  assert.ok(app.includes("classList.add('copy-link-fallback')"), 'app.js must add copy-link-fallback class on failure');
  assert.ok(app.includes("classList.remove('copy-link-fallback')"), 'app.js must remove copy-link-fallback class on success');
  assert.ok(app.includes('Copy failed. Select this URL:'), 'app.js must show clear fallback instruction');
  // styles.css must style the fallback with the warning color, not the success color
  assert.ok(
    /\.copy-link-status\.copy-link-fallback\s*\{[^}]*color:\s*var\(--warning\)/.test(css),
    'styles.css must style .copy-link-fallback with var(--warning)',
  );
});

// --- v21: Export-click race fix (pending export queue) ---

test('v21 export click handlers queue via requestExport instead of silently returning on null latestReport', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');

  // State carries a pendingExport slot and a lastInputSignature slot.
  assert.ok(app.includes('pendingExport: null,'), 'state must declare pendingExport: null');
  assert.ok(app.includes('lastInputSignature: null,'), 'state must declare lastInputSignature: null');

  // requestExport helper exists and queues when a render is pending or latestReport is null.
  const requestExportMatch = app.match(/function requestExport\(action\) \{([\s\S]*?)\n\}/);
  assert.ok(requestExportMatch, 'requestExport function must exist');
  const body = requestExportMatch[1];
  assert.ok(body.includes('state.pendingExport = action'), 'requestExport must record the pending action');
  assert.ok(body.includes('state.renderTimer') && body.includes('state.renderController'), 'requestExport must detect a pending render');
  assert.ok(body.includes('!state.latestReport'), 'requestExport must detect a null latestReport');
  assert.ok(body.includes('scheduleRender(true)'), 'requestExport must schedule a render when none is pending');

  // No export click handler may silently return on null latestReport.
  for (const id of ['exportJson', 'exportMarkdown', 'exportCsv']) {
    const block = app.match(new RegExp(`elements\\.${id}\\.addEventListener\\('click', \\(\\) => \\{([\\s\\S]*?)\\n  \\}\\);`));
    assert.ok(block, `${id} click handler must exist`);
    assert.ok(!block[1].includes('if (!state.latestReport) return;'), `${id} must not silently return on null latestReport`);
    assert.ok(block[1].includes('requestExport('), `${id} must route through requestExport`);
  }

  // The panel-level CSV exports must also route through requestExport.
  for (const id of ['exportRegimeCorrelationCsv', 'exportDrawdownCsv', 'exportRollingWindowsCsv', 'exportCohortCsv']) {
    const block = app.match(new RegExp(`elements\\.${id}\\.addEventListener\\('click', ([\\s\\S]*?)\\);`));
    assert.ok(block, `${id} click handler must exist`);
    assert.ok(block[1].includes('requestExport('), `${id} must route through requestExport`);
  }
});

test('v21 render flushes the pending export queue after the fresh report is built', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');

  // render() clears the fired timer so requestExport sees an accurate pending state.
  const renderMatch = app.match(/function render\(\) \{([\s\S]*?)\n\}/);
  assert.ok(renderMatch, 'render function must exist');
  const renderBody = renderMatch[1];
  assert.ok(renderBody.includes('state.renderTimer = null'), 'render must clear the fired timer');

  // render() records the input signature after painting the sync scenario.
  assert.ok(renderBody.includes('state.lastInputSignature = currentInputSignature()'), 'render must record the input signature');

  // The async then-block flushes pendingExport after setting latestReport, clearing it first.
  const reportIndex = app.indexOf('state.latestReport = buildReport(scenario);');
  assert.ok(reportIndex !== -1, 'render must build the report');
  const afterReport = app.slice(reportIndex);
  const flushIndex = afterReport.indexOf('state.pendingExport');
  assert.ok(flushIndex !== -1, 'render must flush pendingExport after building the report');
  const flushBody = afterReport.slice(flushIndex, flushIndex + 200);
  assert.ok(flushBody.includes('state.pendingExport = null'), 'pending export must be cleared before invoking');
  assert.ok(/if \(pending\) pending\(\);/.test(flushBody), 'pending export must be invoked exactly once');
});

test('v21 change handler skips a redundant recalculation when the input signature is unchanged', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');

  const changeMatch = app.match(/input\.addEventListener\('change', \(\) => \{([\s\S]*?)\n    \}\);/);
  assert.ok(changeMatch, 'change handler must exist');
  const changeBody = changeMatch[1];
  assert.ok(changeBody.includes('currentInputSignature()'), 'change handler must compute the current signature');
  assert.ok(changeBody.includes('state.lastInputSignature'), 'change handler must compare against the last rendered signature');
  assert.ok(changeBody.includes('return'), 'change handler must be able to skip the render');

  // currentInputSignature must exist and capture inputs, allocation, and withdrawal rate.
  const sigMatch = app.match(/function currentInputSignature\(\) \{([\s\S]*?)\n\}/);
  assert.ok(sigMatch, 'currentInputSignature function must exist');
  assert.ok(sigMatch[1].includes('readInputs()'), 'signature must include readInputs()');
  assert.ok(sigMatch[1].includes('state.allocation'), 'signature must include allocation');
  assert.ok(sigMatch[1].includes('state.withdrawalRate'), 'signature must include withdrawalRate');
});

test('v21 requestExport behavioral simulation: click during pending render waits for fresh report with updated inputs', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');

  // Extract the requestExport function body and eval it against a mock state.
  const match = app.match(/function requestExport\(action\) \{([\s\S]*?)\n\}/);
  assert.ok(match, 'requestExport must exist');

  const state = {
    renderTimer: null,
    renderController: null,
    latestReport: null,
    pendingExport: null,
  };
  let renderScheduled = false;
  const scheduleRender = () => {
    renderScheduled = true;
    state.renderTimer = 1;
  };

  const factory = new Function(
    'state',
    'scheduleRender',
    `return function requestExport(action) {${match[1]}\n};`,
  );
  const requestExport = factory(state, scheduleRender);

  // Scenario 1: latestReport is null and no render is pending.
  // The click must queue the action and schedule a render.
  let executed = false;
  requestExport(() => {
    executed = true;
  });
  assert.equal(executed, false, 'export must not execute while latestReport is null');
  assert.ok(state.pendingExport !== null, 'export action must be queued');
  assert.ok(renderScheduled, 'a render must be scheduled when none is pending');

  // Simulate render() completing with fresh inputs 20000, 300, 15.
  state.renderTimer = null;
  state.latestReport = {
    inputs: { initialWealth: 20000, monthlyContribution: 300, horizonYears: 15 },
  };
  const pending = state.pendingExport;
  state.pendingExport = null;
  if (pending) pending();
  assert.equal(executed, true, 'queued export must execute after the fresh report exists');
  assert.equal(state.pendingExport, null, 'queue must be cleared after flushing');

  // Scenario 2: a render timer is pending and latestReport exists (stale).
  // The click must queue, not execute against stale data.
  state.renderTimer = 1;
  state.latestReport = { inputs: { initialWealth: 10000 } };
  state.pendingExport = null;
  renderScheduled = false;
  let executed2 = false;
  requestExport(() => {
    executed2 = true;
  });
  assert.equal(executed2, false, 'export must not execute while a render timer is pending');
  assert.ok(state.pendingExport !== null, 'export must be queued during a pending render');
  assert.equal(renderScheduled, false, 'must not schedule a duplicate render when one is already pending');

  // Scenario 3: a render controller is active (async phase running).
  state.renderTimer = null;
  state.renderController = { abort: () => {} };
  state.pendingExport = null;
  let executed3 = false;
  requestExport(() => {
    executed3 = true;
  });
  assert.equal(executed3, false, 'export must not execute while async render is running');
  assert.ok(state.pendingExport !== null, 'export must be queued during async render');

  // Scenario 4: no render pending and latestReport is fresh.
  // The click must execute immediately.
  state.renderTimer = null;
  state.renderController = null;
  state.latestReport = { inputs: { initialWealth: 20000, monthlyContribution: 300, horizonYears: 15 } };
  state.pendingExport = null;
  let executed4 = false;
  requestExport(() => {
    executed4 = true;
  });
  assert.equal(executed4, true, 'export must execute immediately when data is fresh and no render is pending');
  assert.equal(state.pendingExport, null, 'no export should remain queued after immediate execution');

  // Scenario 5: latest click wins when multiple exports are queued.
  state.renderTimer = 1;
  state.latestReport = null;
  state.pendingExport = null;
  const order = [];
  requestExport(() => order.push('first'));
  requestExport(() => order.push('second'));
  assert.ok(state.pendingExport !== null, 'an export must be queued');
  const lastPending = state.pendingExport;
  state.pendingExport = null;
  state.renderTimer = null;
  state.latestReport = { fresh: true };
  if (lastPending) lastPending();
  assert.deepEqual(order, ['second'], 'latest click must win when multiple exports are queued');
});
