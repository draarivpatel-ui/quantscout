import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ASSET_CLASSES,
  CORRELATION_MATRIX,
  HISTORICAL_RETURNS,
  HISTORICAL_YEARS,
  HIGH_ACTIVE_FEE_RATE,
  LOW_INDEX_FEE_RATE,
  analyzeDecisionProfile,
  buildCovarianceMatrix,
  choleskyDecomposition,
  compareFeeDrag,
  createSeededRandom,
  dot,
  efficientFrontier,
  futureValueWithFee,
  historicalPortfolioReturns,
  historicalValueAtRisk,
  inverseNormalCdf,
  maxDrawdown,
  minimumVariancePortfolio,
  minimumVariancePortfolioForTarget,
  normalCdf,
  normalizeWeights,
  parametricSortinoRatio,
  parametricValueAtRisk,
  portfolioExpectedReturn,
  portfolioVariance,
  portfolioVolatility,
  quantile,
  sharpeRatio,
  simulateMonteCarlo,
  solveLinearSystem,
} from '../src/quant.js';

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
  approximately(returns[0], (0.049 + 0.03) / 2, 1e-15);
  approximately(returns[3], (-0.37 + 0.015) / 2, 1e-15);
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
  approximately(result.final.p10, 14070.268956754155, 1e-8);
  approximately(result.final.p50, 19257.210346241925, 1e-8);
  approximately(result.final.p90, 26204.492872992807, 1e-8);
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
  approximately(result.final.goalProbability, 0.8, 1e-15);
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
