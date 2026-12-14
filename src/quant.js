/**
 * QuantScout quantitative finance engine.
 *
 * The parameters in this module are illustrative, education-oriented annual
 * assumptions inspired by long-run capital-market behavior. They are not live
 * market data, predictions, or financial advice.
 */

export const EDUCATIONAL_DISCLAIMER =
  'QuantScout uses illustrative historical-parameter educational models. It is not financial advice, a recommendation, or a prediction of future results.';

export const DEFAULT_RISK_FREE_RATE = 0.024;
export const LOW_INDEX_FEE_RATE = 0.0003; // 0.03% annual expense ratio
export const HIGH_ACTIVE_FEE_RATE = 0.012; // 1.20% annual expense ratio

export const ASSET_CLASSES = Object.freeze([
  {
    id: 'usEquities',
    name: 'US Equities',
    shortName: 'US Eq',
    expectedReturn: 0.072,
    volatility: 0.168,
    color: '#67a9ff',
    description: 'Broad diversified US stock market exposure',
  },
  {
    id: 'internationalEquities',
    name: 'International Equities',
    shortName: 'Intl Eq',
    expectedReturn: 0.068,
    volatility: 0.187,
    color: '#9d7cff',
    description: 'Diversified developed and emerging non-US stock exposure',
  },
  {
    id: 'treasuryBonds',
    name: 'Treasury Bonds',
    shortName: 'Bonds',
    expectedReturn: 0.038,
    volatility: 0.065,
    color: '#3fc1a8',
    description: 'Intermediate high-quality government bond exposure',
  },
  {
    id: 'treasuryBills',
    name: 'T-Bills',
    shortName: 'T-Bills',
    expectedReturn: 0.024,
    volatility: 0.012,
    color: '#f4bf62',
    description: 'Short-term government bill and cash-like exposure',
  },
  {
    id: 'gold',
    name: 'Gold',
    shortName: 'Gold',
    expectedReturn: 0.034,
    volatility: 0.155,
    color: '#e7d64f',
    description: 'Gold commodity exposure',
  },
  {
    id: 'realEstateReits',
    name: 'Real Estate REITs',
    shortName: 'REITs',
    expectedReturn: 0.061,
    volatility: 0.178,
    color: '#ff7f8e',
    description: 'Publicly traded real-estate investment trust exposure',
  },
]);

// Illustrative annual correlation assumptions in ASSET_CLASSES order.
export const CORRELATION_MATRIX = Object.freeze([
  Object.freeze([1.0, 0.86, 0.05, 0.0, 0.05, 0.75]),
  Object.freeze([0.86, 1.0, 0.04, 0.0, 0.06, 0.68]),
  Object.freeze([0.05, 0.04, 1.0, 0.3, 0.2, 0.18]),
  Object.freeze([0.0, 0.0, 0.3, 1.0, 0.02, 0.02]),
  Object.freeze([0.05, 0.06, 0.2, 0.02, 1.0, 0.12]),
  Object.freeze([0.75, 0.68, 0.18, 0.02, 0.12, 1.0]),
]);

// Twenty illustrative annual observations (2005-2024) used only to demonstrate
// the mechanics of historical VaR in a fully offline educational model.
export const HISTORICAL_YEARS = Object.freeze([
  2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014,
  2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024,
]);

export const HISTORICAL_RETURNS = Object.freeze({
  usEquities: Object.freeze([
    0.049, 0.158, 0.055, -0.37, 0.265, 0.151, 0.021, 0.16, 0.324, 0.137,
    0.014, 0.12, 0.218, -0.044, 0.315, 0.184, 0.287, -0.181, 0.262, 0.25,
  ]),
  internationalEquities: Object.freeze([
    0.14, 0.2, 0.11, -0.43, 0.32, 0.08, -0.12, 0.17, 0.15, -0.05,
    -0.01, 0.01, 0.25, -0.14, 0.22, 0.08, 0.11, -0.16, 0.18, 0.05,
  ]),
  treasuryBonds: Object.freeze([
    0.02, 0.01, 0.07, 0.2, -0.09, 0.06, 0.1, 0.02, -0.03, 0.05,
    0.01, 0.01, 0.02, 0.0, 0.07, 0.08, -0.03, -0.17, 0.03, 0.01,
  ]),
  treasuryBills: Object.freeze([
    0.03, 0.045, 0.045, 0.015, 0.002, 0.001, 0.001, 0.001, 0.001, 0.001,
    0.0, 0.003, 0.009, 0.019, 0.022, 0.005, 0.001, 0.015, 0.049, 0.052,
  ]),
  gold: Object.freeze([
    0.18, 0.23, 0.31, 0.05, 0.24, 0.29, 0.1, 0.07, -0.28, -0.02,
    -0.11, 0.09, 0.13, -0.02, 0.18, 0.25, -0.04, -0.01, 0.13, 0.27,
  ]),
  realEstateReits: Object.freeze([
    0.08, 0.35, -0.16, -0.37, 0.28, 0.28, 0.08, 0.18, 0.03, 0.3,
    0.02, 0.08, 0.05, -0.05, 0.26, -0.08, 0.43, -0.25, 0.11, 0.08,
  ]),
});

function assertFiniteNumber(value, name) {
  if (!Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number`);
  }
}

function assertPositiveInteger(value, name) {
  if (!Number.isInteger(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive integer`);
  }
}

export function clamp(value, minimum, maximum) {
  assertFiniteNumber(value, 'value');
  return Math.min(maximum, Math.max(minimum, value));
}

export function dot(left, right) {
  if (left.length !== right.length) {
    throw new RangeError('dot product vectors must have equal lengths');
  }
  let total = 0;
  for (let index = 0; index < left.length; index += 1) {
    total += left[index] * right[index];
  }
  return total;
}

export function buildCovarianceMatrix(
  assets = ASSET_CLASSES,
  correlations = CORRELATION_MATRIX,
) {
  if (assets.length !== correlations.length) {
    throw new RangeError('correlation matrix dimensions must match asset count');
  }
  return assets.map((asset, row) => {
    if (correlations[row].length !== assets.length) {
      throw new RangeError('correlation matrix must be square');
    }
    return assets.map(
      (other, column) =>
        asset.volatility * other.volatility * correlations[row][column],
    );
  });
}

export function toWeightArray(weights, assets = ASSET_CLASSES) {
  const raw = Array.isArray(weights)
    ? weights
    : assets.map((asset) => weights?.[asset.id] ?? 0);

  if (raw.length !== assets.length) {
    throw new RangeError(`expected ${assets.length} portfolio weights`);
  }

  return raw.map((weight, index) => {
    assertFiniteNumber(weight, `weight for ${assets[index]?.id ?? index}`);
    if (weight < 0) {
      throw new RangeError('portfolio weights cannot be negative');
    }
    return weight;
  });
}

export function normalizeWeights(weights, assets = ASSET_CLASSES) {
  const raw = toWeightArray(weights, assets);
  const total = raw.reduce((sum, weight) => sum + weight, 0);
  if (total === 0) {
    return assets.map(() => 1 / assets.length);
  }
  return raw.map((weight) => weight / total);
}

export function weightArrayToObject(weights, assets = ASSET_CLASSES) {
  const array = Array.isArray(weights) ? weights : toWeightArray(weights, assets);
  return Object.fromEntries(assets.map((asset, index) => [asset.id, array[index]]));
}

export function portfolioExpectedReturn(weights, assets = ASSET_CLASSES) {
  const normalized = normalizeWeights(weights, assets);
  return dot(normalized, assets.map((asset) => asset.expectedReturn));
}

export function portfolioVariance(
  weights,
  covariance = buildCovarianceMatrix(),
  assets = ASSET_CLASSES,
) {
  const w = normalizeWeights(weights, assets);
  if (covariance.length !== w.length) {
    throw new RangeError('covariance matrix dimensions must match weights');
  }
  let variance = 0;
  for (let row = 0; row < w.length; row += 1) {
    if (covariance[row].length !== w.length) {
      throw new RangeError('covariance matrix must be square');
    }
    for (let column = 0; column < w.length; column += 1) {
      variance += w[row] * w[column] * covariance[row][column];
    }
  }
  return variance;
}

export function portfolioVolatility(
  weights,
  covariance = buildCovarianceMatrix(),
  assets = ASSET_CLASSES,
) {
  return Math.sqrt(Math.max(0, portfolioVariance(weights, covariance, assets)));
}

export function sharpeRatio(
  expectedReturn,
  volatility,
  riskFreeRate = DEFAULT_RISK_FREE_RATE,
) {
  assertFiniteNumber(expectedReturn, 'expectedReturn');
  assertFiniteNumber(volatility, 'volatility');
  assertFiniteNumber(riskFreeRate, 'riskFreeRate');
  if (volatility < 0) {
    throw new RangeError('volatility cannot be negative');
  }
  if (volatility === 0) {
    if (expectedReturn === riskFreeRate) return 0;
    return expectedReturn > riskFreeRate ? Infinity : -Infinity;
  }
  return (expectedReturn - riskFreeRate) / volatility;
}

// Abramowitz-Stegun 7.1.26 error-function approximation.
export function erf(x) {
  assertFiniteNumber(x, 'x');
  if (x === 0) return 0;
  const sign = x < 0 ? -1 : 1;
  const absolute = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * absolute);
  const polynomial =
    (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t;
  const approximation = 1 - polynomial * Math.exp(-absolute * absolute);
  return sign * approximation;
}

export function normalPdf(x) {
  assertFiniteNumber(x, 'x');
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

export function normalCdf(x) {
  assertFiniteNumber(x, 'x');
  return 0.5 * (1 + erf(x / Math.sqrt(2)));
}

export function inverseNormalCdf(probability) {
  assertFiniteNumber(probability, 'probability');
  if (probability <= 0 || probability >= 1) {
    throw new RangeError('probability must be strictly between 0 and 1');
  }
  let low = -10;
  let high = 10;
  for (let iteration = 0; iteration < 100; iteration += 1) {
    const middle = (low + high) / 2;
    if (normalCdf(middle) < probability) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return (low + high) / 2;
}

/**
 * Parametric Sortino ratio. The return distribution is modeled as normal, and
 * downside deviation is the exact second lower partial moment around target.
 */
export function parametricSortinoRatio(
  expectedReturn,
  volatility,
  targetReturn = DEFAULT_RISK_FREE_RATE,
) {
  assertFiniteNumber(expectedReturn, 'expectedReturn');
  assertFiniteNumber(volatility, 'volatility');
  assertFiniteNumber(targetReturn, 'targetReturn');
  if (volatility <= 0) {
    throw new RangeError('volatility must be positive');
  }
  const alpha = (targetReturn - expectedReturn) / volatility;
  const downsideVariance =
    volatility *
    volatility *
    ((1 + alpha * alpha) * normalCdf(alpha) - alpha * normalPdf(alpha));
  const downsideDeviation = Math.sqrt(Math.max(0, downsideVariance));
  if (downsideDeviation === 0) {
    return expectedReturn > targetReturn ? Infinity : 0;
  }
  return (expectedReturn - targetReturn) / downsideDeviation;
}

export function parametricValueAtRisk(
  expectedReturn,
  volatility,
  confidence = 0.95,
) {
  assertFiniteNumber(expectedReturn, 'expectedReturn');
  assertFiniteNumber(volatility, 'volatility');
  assertFiniteNumber(confidence, 'confidence');
  if (volatility < 0) {
    throw new RangeError('volatility cannot be negative');
  }
  if (confidence <= 0 || confidence >= 1) {
    throw new RangeError('confidence must be strictly between 0 and 1');
  }
  return inverseNormalCdf(confidence) * volatility - expectedReturn;
}

export function quantile(values, probability) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new RangeError('quantile requires a non-empty array');
  }
  assertFiniteNumber(probability, 'probability');
  if (probability < 0 || probability > 1) {
    throw new RangeError('probability must be between 0 and 1');
  }
  const sorted = [...values].sort((left, right) => left - right);
  const position = (sorted.length - 1) * probability;
  const lowerIndex = Math.floor(position);
  const upperIndex = Math.ceil(position);
  if (lowerIndex === upperIndex) {
    return sorted[lowerIndex];
  }
  const fraction = position - lowerIndex;
  return sorted[lowerIndex] * (1 - fraction) + sorted[upperIndex] * fraction;
}

/** Historical VaR expressed as a positive loss fraction when losses occur. */
export function historicalValueAtRisk(returns, confidence = 0.95) {
  if (confidence <= 0 || confidence >= 1) {
    throw new RangeError('confidence must be strictly between 0 and 1');
  }
  return -quantile(returns, 1 - confidence);
}

export function valueAtRiskSummary({
  expectedReturn,
  volatility,
  historicalReturns,
}) {
  return {
    parametric95: parametricValueAtRisk(expectedReturn, volatility, 0.95),
    parametric99: parametricValueAtRisk(expectedReturn, volatility, 0.99),
    historical95: historicalValueAtRisk(historicalReturns, 0.95),
    historical99: historicalValueAtRisk(historicalReturns, 0.99),
  };
}

export function maxDrawdown(wealthSeries) {
  if (!Array.isArray(wealthSeries) || wealthSeries.length === 0) {
    throw new RangeError('maxDrawdown requires a non-empty series');
  }
  wealthSeries.forEach((value, index) => assertFiniteNumber(value, `wealthSeries[${index}]`));

  let peakValue = wealthSeries[0];
  let peakIndex = 0;
  let largestDrawdown = 0;
  let result = {
    maxDrawdown: 0,
    peakIndex: 0,
    troughIndex: 0,
    peakValue,
    troughValue: peakValue,
  };

  for (let index = 1; index < wealthSeries.length; index += 1) {
    const value = wealthSeries[index];
    if (value > peakValue) {
      peakValue = value;
      peakIndex = index;
    }
    if (peakValue > 0) {
      const drawdown = (peakValue - value) / peakValue;
      if (drawdown > largestDrawdown) {
        largestDrawdown = drawdown;
        result = {
          maxDrawdown: drawdown,
          peakIndex,
          troughIndex: index,
          peakValue,
          troughValue: value,
        };
      }
    }
  }
  return result;
}

export function historicalPortfolioReturns(
  weights,
  returnSeries = HISTORICAL_RETURNS,
  assets = ASSET_CLASSES,
) {
  const normalized = normalizeWeights(weights, assets);
  const perAsset = assets.map((asset) => {
    const series = returnSeries[asset.id];
    if (!Array.isArray(series) || series.length === 0) {
      throw new TypeError(`missing return series for ${asset.id}`);
    }
    return series;
  });
  const periods = perAsset[0].length;
  perAsset.forEach((series) => {
    if (series.length !== periods) {
      throw new RangeError('all asset return series must have equal lengths');
    }
  });
  return Array.from({ length: periods }, (_, period) =>
    dot(normalized, perAsset.map((series) => series[period])),
  );
}

export function solveLinearSystem(matrix, rightHandSide) {
  const size = rightHandSide.length;
  if (matrix.length !== size || matrix.some((row) => row.length !== size)) {
    throw new RangeError('linear system matrix must be square and match rhs');
  }
  const augmented = matrix.map((row, index) => [...row, rightHandSide[index]]);

  for (let column = 0; column < size; column += 1) {
    let pivotRow = column;
    let pivotMagnitude = Math.abs(augmented[column][column]);
    for (let row = column + 1; row < size; row += 1) {
      const magnitude = Math.abs(augmented[row][column]);
      if (magnitude > pivotMagnitude) {
        pivotMagnitude = magnitude;
        pivotRow = row;
      }
    }
    if (pivotMagnitude < 1e-13) {
      throw new RangeError('linear system is singular or ill-conditioned');
    }
    if (pivotRow !== column) {
      [augmented[column], augmented[pivotRow]] = [augmented[pivotRow], augmented[column]];
    }

    const pivot = augmented[column][column];
    for (let row = column + 1; row < size; row += 1) {
      const factor = augmented[row][column] / pivot;
      for (let innerColumn = column; innerColumn <= size; innerColumn += 1) {
        augmented[row][innerColumn] -= factor * augmented[column][innerColumn];
      }
    }
  }

  const solution = Array(size).fill(0);
  for (let row = size - 1; row >= 0; row -= 1) {
    let numerator = augmented[row][size];
    for (let column = row + 1; column < size; column += 1) {
      numerator -= augmented[row][column] * solution[column];
    }
    solution[row] = numerator / augmented[row][row];
  }
  return solution;
}

export function choleskyDecomposition(matrix) {
  const size = matrix.length;
  const lower = Array.from({ length: size }, () => Array(size).fill(0));
  for (let row = 0; row < size; row += 1) {
    if (matrix[row].length !== size) {
      throw new RangeError('Cholesky input must be square');
    }
    for (let column = 0; column <= row; column += 1) {
      let sum = matrix[row][column];
      for (let inner = 0; inner < column; inner += 1) {
        sum -= lower[row][inner] * lower[column][inner];
      }
      if (row === column) {
        if (sum < -1e-12) {
          throw new RangeError('matrix is not positive semidefinite');
        }
        lower[row][column] = Math.sqrt(Math.max(sum, 0));
      } else {
        if (Math.abs(lower[column][column]) < 1e-15) {
          lower[row][column] = 0;
        } else {
          lower[row][column] = sum / lower[column][column];
        }
      }
    }
  }
  return lower;
}

function subsetMasks(count) {
  const masks = [];
  for (let mask = 1; mask < 2 ** count; mask += 1) {
    masks.push(mask);
  }
  return masks;
}

function indicesForMask(mask, count) {
  const indices = [];
  for (let index = 0; index < count; index += 1) {
    if ((mask & (1 << index)) !== 0) indices.push(index);
  }
  return indices;
}

function candidateDetails(weights, covariance, assets) {
  const variance = portfolioVariance(weights, covariance, assets);
  const expectedReturn = portfolioExpectedReturn(weights, assets);
  return {
    weights,
    weightsById: weightArrayToObject(weights, assets),
    variance,
    volatility: Math.sqrt(Math.max(0, variance)),
    expectedReturn,
    sharpe: sharpeRatio(expectedReturn, Math.sqrt(Math.max(0, variance))),
  };
}

/**
 * Long-only global minimum-variance portfolio. Because there are only six
 * asset classes, every possible active set can be checked exactly against the
 * KKT conditions rather than relying on a black-box optimizer.
 */
export function minimumVariancePortfolio(
  assets = ASSET_CLASSES,
  covariance = buildCovarianceMatrix(assets),
) {
  const count = assets.length;
  let best = null;

  for (const mask of subsetMasks(count)) {
    const subset = indicesForMask(mask, count);
    const size = subset.length;
    let weights = null;
    let lambda = 0;

    if (size === 1) {
      weights = Array(count).fill(0);
      weights[subset[0]] = 1;
      lambda = -covariance[subset[0]][subset[0]];
    } else {
      const dimension = size + 1;
      const system = Array.from({ length: dimension }, () => Array(dimension).fill(0));
      const rhs = Array(dimension).fill(0);
      rhs[size] = 1;

      for (let row = 0; row < size; row += 1) {
        for (let column = 0; column < size; column += 1) {
          system[row][column] = covariance[subset[row]][subset[column]];
        }
        system[row][size] = 1;
        system[size][row] = 1;
      }

      try {
        const solution = solveLinearSystem(system, rhs);
        weights = Array(count).fill(0);
        subset.forEach((assetIndex, localIndex) => {
          weights[assetIndex] = solution[localIndex];
        });
        lambda = solution[size];
      } catch {
        continue;
      }
    }

    const sum = weights.reduce((total, weight) => total + weight, 0);
    if (Math.abs(sum - 1) > 1e-8 || weights.some((weight) => weight < -1e-9)) {
      continue;
    }

    const covarianceTimesWeights = weights.map((_, row) => dot(covariance[row], weights));
    const multipliersValid = covarianceTimesWeights.every((value, index) => {
      if (weights[index] > 1e-9) return true;
      const inequalityMultiplier = value + lambda;
      return inequalityMultiplier >= -1e-8;
    });
    if (!multipliersValid) continue;

    const candidate = candidateDetails(weights, covariance, assets);
    if (!best || candidate.variance < best.variance) {
      best = candidate;
    }
  }

  if (!best) {
    throw new Error('unable to solve long-only minimum-variance portfolio');
  }
  return best;
}

/**
 * Exact long-only Markowitz target-return portfolio. The optimizer enumerates
 * active zero-weight sets and validates the KKT multipliers, which is exact up
 * to floating-point precision for this six-asset educational problem.
 */
export function minimumVariancePortfolioForTarget(
  targetReturn,
  assets = ASSET_CLASSES,
  covariance = buildCovarianceMatrix(assets),
) {
  assertFiniteNumber(targetReturn, 'targetReturn');
  const returns = assets.map((asset) => asset.expectedReturn);
  const minimumReturn = Math.min(...returns);
  const maximumReturn = Math.max(...returns);
  if (targetReturn < minimumReturn - 1e-12 || targetReturn > maximumReturn + 1e-12) {
    throw new RangeError('targetReturn is outside the long-only feasible return range');
  }

  const count = assets.length;
  let best = null;

  for (const mask of subsetMasks(count)) {
    const subset = indicesForMask(mask, count);
    const size = subset.length;
    let weights = null;
    let lambda = 0;
    let gamma = 0;

    if (size === 1) {
      const only = subset[0];
      if (Math.abs(assets[only].expectedReturn - targetReturn) > 1e-9) {
        continue;
      }
      weights = Array(count).fill(0);
      weights[only] = 1;
      // A one-asset endpoint has degenerate equality constraints. Its global
      // validity is still checked by comparing every feasible candidate below.
    } else {
      const dimension = size + 2;
      const system = Array.from({ length: dimension }, () => Array(dimension).fill(0));
      const rhs = Array(dimension).fill(0);
      rhs[size] = 1;
      rhs[size + 1] = targetReturn;

      for (let row = 0; row < size; row += 1) {
        const globalRow = subset[row];
        for (let column = 0; column < size; column += 1) {
          system[row][column] = covariance[globalRow][subset[column]];
        }
        system[row][size] = 1;
        system[row][size + 1] = assets[globalRow].expectedReturn;
        system[size][row] = 1;
        system[size + 1][row] = assets[globalRow].expectedReturn;
      }

      try {
        const solution = solveLinearSystem(system, rhs);
        weights = Array(count).fill(0);
        subset.forEach((assetIndex, localIndex) => {
          weights[assetIndex] = solution[localIndex];
        });
        lambda = solution[size];
        gamma = solution[size + 1];
      } catch {
        continue;
      }
    }

    const sum = weights.reduce((total, weight) => total + weight, 0);
    const achievedReturn = dot(weights, returns);
    if (
      Math.abs(sum - 1) > 1e-8 ||
      Math.abs(achievedReturn - targetReturn) > 1e-8 ||
      weights.some((weight) => weight < -1e-9)
    ) {
      continue;
    }

    // For non-degenerate subsets, verify KKT multipliers on inactive assets.
    // Endpoint singletons are degenerate, so their feasibility plus minimum
    // variance comparison is sufficient.
    if (size > 1) {
      const covarianceTimesWeights = weights.map((_, row) => dot(covariance[row], weights));
      const multipliersValid = covarianceTimesWeights.every((value, index) => {
        if (weights[index] > 1e-9) return true;
        const inequalityMultiplier = value + lambda + gamma * returns[index];
        return inequalityMultiplier >= -1e-8;
      });
      if (!multipliersValid) continue;
    }

    const cleaned = weights.map((weight) => Math.max(0, weight));
    const cleanedSum = cleaned.reduce((total, weight) => total + weight, 0);
    const normalized = cleaned.map((weight) => weight / cleanedSum);
    const candidate = candidateDetails(normalized, covariance, assets);
    if (!best || candidate.variance < best.variance) {
      best = candidate;
    }
  }

  if (!best) {
    throw new Error(`unable to solve target-return portfolio for ${targetReturn}`);
  }
  return {
    ...best,
    targetReturn,
  };
}

export function efficientFrontier({
  assets = ASSET_CLASSES,
  points = 50,
  includeInefficientSegment = false,
} = {}) {
  assertPositiveInteger(points, 'points');
  if (points < 2) {
    throw new RangeError('points must be at least 2');
  }
  const covariance = buildCovarianceMatrix(assets);
  const minimumVariance = minimumVariancePortfolio(assets, covariance);
  const returns = assets.map((asset) => asset.expectedReturn);
  const minimumTarget = includeInefficientSegment
    ? Math.min(...returns)
    : minimumVariance.expectedReturn;
  const maximumTarget = Math.max(...returns);

  const frontier = [];
  for (let index = 0; index < points; index += 1) {
    const fraction = index / (points - 1);
    const targetReturn = minimumTarget + (maximumTarget - minimumTarget) * fraction;
    const point = minimumVariancePortfolioForTarget(targetReturn, assets, covariance);
    frontier.push({
      targetReturn,
      expectedReturn: point.expectedReturn,
      volatility: point.volatility,
      variance: point.variance,
      sharpe: point.sharpe,
      weights: point.weights,
      weightsById: point.weightsById,
    });
  }

  return {
    points: frontier,
    minimumVariance,
    maximumTarget,
    minimumTarget,
    longOnly: true,
    method: 'exact-active-set-kkt',
  };
}

function normalizeSeed(seed) {
  if (Number.isFinite(seed)) {
    return seed >>> 0;
  }
  const text = String(seed ?? 'quantscout');
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Deterministic mulberry32 pseudo-random generator. */
export function createSeededRandom(seed = 1) {
  let state = normalizeSeed(seed);
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function createNormalGenerator(random) {
  let spare = null;
  return function standardNormal() {
    if (spare !== null) {
      const value = spare;
      spare = null;
      return value;
    }
    const u1 = Math.max(random(), Number.MIN_VALUE);
    const u2 = random();
    const radius = Math.sqrt(-2 * Math.log(u1));
    const angle = 2 * Math.PI * u2;
    spare = radius * Math.sin(angle);
    return radius * Math.cos(angle);
  };
}

function summarizeFiniteValues(values) {
  return {
    p10: quantile(values, 0.1),
    p50: quantile(values, 0.5),
    p90: quantile(values, 0.9),
    mean: values.reduce((sum, value) => sum + value, 0) / values.length,
  };
}

/**
 * Seeded Monte Carlo wealth simulator.
 *
 * Returns are simulated monthly from a correlated multivariate-normal model.
 * Asset assumptions are nominal annual arithmetic moments. Monthly means use
 * effective annual compounding, while covariance is scaled by 1/12. Reported
 * wealth is real purchasing power: nominal wealth is deflated by the supplied
 * inflation rate. When inflateContributions is true, monthlyContribution is in
 * today's dollars and nominal contributions rise with inflation.
 */
export function simulateMonteCarlo({
  weights = null,
  assets = ASSET_CLASSES,
  initialWealth = 10000,
  monthlyContribution = 250,
  years = 20,
  inflationRate = 0.025,
  paths = 1000,
  seed = 20270110,
  goalAmount = 0,
  annualFeeRate = LOW_INDEX_FEE_RATE,
  inflateContributions = true,
} = {}) {
  assertFiniteNumber(initialWealth, 'initialWealth');
  assertFiniteNumber(monthlyContribution, 'monthlyContribution');
  assertFiniteNumber(inflationRate, 'inflationRate');
  assertFiniteNumber(goalAmount, 'goalAmount');
  assertFiniteNumber(annualFeeRate, 'annualFeeRate');
  assertPositiveInteger(paths, 'paths');
  if (!Number.isInteger(years) || years < 5 || years > 30) {
    throw new RangeError('years must be an integer between 5 and 30');
  }
  if (initialWealth < 0 || monthlyContribution < 0 || annualFeeRate < 0) {
    throw new RangeError('wealth, contributions, and fees cannot be negative');
  }
  if (inflationRate <= -0.99) {
    throw new RangeError('inflationRate must be greater than -99%');
  }

  const normalizedWeights = normalizeWeights(weights ?? {}, assets);
  const annualCovariance = buildCovarianceMatrix(assets);
  const monthlyCovariance = annualCovariance.map((row) => row.map((value) => value / 12));
  const monthlyCholesky = choleskyDecomposition(monthlyCovariance);
  const monthlyMeans = assets.map(
    (asset) => Math.pow(1 + asset.expectedReturn, 1 / 12) - 1,
  );
  const monthlyFee = annualFeeRate / 12;
  const months = years * 12;
  const random = createSeededRandom(seed);
  const standardNormal = createNormalGenerator(random);

  const annualRealPaths = [];
  const finalRealWealths = [];
  const goalReachCountsByYear = Array(years + 1).fill(0);

  for (let path = 0; path < paths; path += 1) {
    let nominalWealth = initialWealth;
    const realSeries = [initialWealth];
    if (goalAmount > 0 && initialWealth >= goalAmount) {
      goalReachCountsByYear[0] += 1;
    }

    for (let month = 1; month <= months; month += 1) {
      const independent = assets.map(() => standardNormal());
      const correlatedAssetReturns = assets.map((_, assetIndex) => {
        let correlatedShock = 0;
        for (let factor = 0; factor <= assetIndex; factor += 1) {
          correlatedShock += monthlyCholesky[assetIndex][factor] * independent[factor];
        }
        return monthlyMeans[assetIndex] + correlatedShock;
      });
      const portfolioReturn = dot(normalizedWeights, correlatedAssetReturns) - monthlyFee;
      nominalWealth *= 1 + portfolioReturn;

      const inflationFactor = Math.pow(1 + inflationRate, month / 12);
      const nominalContribution = inflateContributions
        ? monthlyContribution * inflationFactor
        : monthlyContribution;
      nominalWealth += nominalContribution;

      if (month % 12 === 0) {
        const realWealth = nominalWealth / inflationFactor;
        realSeries.push(realWealth);
        if (goalAmount > 0 && realWealth >= goalAmount) {
          goalReachCountsByYear[month / 12] += 1;
        }
      }
    }

    annualRealPaths.push(realSeries);
    finalRealWealths.push(realSeries[realSeries.length - 1]);
  }

  const percentilesByYear = Array.from({ length: years + 1 }, (_, year) => {
    const values = annualRealPaths.map((series) => series[year]);
    return {
      year,
      ...summarizeFiniteValues(values),
      goalProbability: goalAmount > 0 ? goalReachCountsByYear[year] / paths : null,
    };
  });

  const finalSummary = summarizeFiniteValues(finalRealWealths);
  const variance =
    finalRealWealths.reduce((sum, value) => sum + (value - finalSummary.mean) ** 2, 0) /
    finalRealWealths.length;

  return {
    seed: normalizeSeed(seed),
    pathCount: paths,
    months,
    years,
    currencyBasis: inflateContributions
      ? 'real-today-dollars-contributions-inflation-indexed'
      : 'real-today-dollars-fixed-nominal-contributions',
    percentilesByYear,
    final: {
      ...finalSummary,
      standardDeviation: Math.sqrt(variance),
      goalProbability: goalAmount > 0 ? goalReachCountsByYear[years] / paths : null,
    },
    finalRealWealths,
    samplePaths: annualRealPaths.slice(0, 24),
    assumptions: {
      initialWealth,
      monthlyContribution,
      years,
      inflationRate,
      goalAmount,
      annualFeeRate,
      inflateContributions,
    },
  };
}

export function futureValueWithFee({
  initialWealth = 10000,
  monthlyContribution = 0,
  annualReturn = 0.06,
  annualFeeRate = 0,
  years = 20,
  contributionTiming = 'end',
} = {}) {
  assertFiniteNumber(initialWealth, 'initialWealth');
  assertFiniteNumber(monthlyContribution, 'monthlyContribution');
  assertFiniteNumber(annualReturn, 'annualReturn');
  assertFiniteNumber(annualFeeRate, 'annualFeeRate');
  assertFiniteNumber(years, 'years');
  if (years < 0) throw new RangeError('years cannot be negative');
  if (initialWealth < 0 || monthlyContribution < 0 || annualFeeRate < 0) {
    throw new RangeError('initial wealth, contributions, and fees cannot be negative');
  }
  if (!['end', 'beginning'].includes(contributionTiming)) {
    throw new RangeError('contributionTiming must be "end" or "beginning"');
  }

  const months = Math.round(years * 12);
  const grossMonthlyReturn = Math.pow(1 + annualReturn, 1 / 12) - 1;
  const netMonthlyReturn = grossMonthlyReturn - annualFeeRate / 12;
  const growthFactor = Math.pow(1 + netMonthlyReturn, months);
  const initialFutureValue = initialWealth * growthFactor;

  let contributionFutureValue;
  if (Math.abs(netMonthlyReturn) < 1e-14) {
    contributionFutureValue = monthlyContribution * months;
  } else {
    contributionFutureValue =
      monthlyContribution * ((growthFactor - 1) / netMonthlyReturn);
    if (contributionTiming === 'beginning') {
      contributionFutureValue *= 1 + netMonthlyReturn;
    }
  }

  return initialFutureValue + contributionFutureValue;
}

export function compareFeeDrag({
  initialWealth = 10000,
  monthlyContribution = 250,
  annualReturn = 0.06,
  years = 20,
  lowFeeRate = LOW_INDEX_FEE_RATE,
  highFeeRate = HIGH_ACTIVE_FEE_RATE,
} = {}) {
  if (lowFeeRate < 0 || highFeeRate < 0) {
    throw new RangeError('comparison fee rates cannot be negative');
  }
  if (highFeeRate < lowFeeRate) {
    throw new RangeError('highFeeRate must be greater than or equal to lowFeeRate');
  }
  const lowFeeFutureValue = futureValueWithFee({
    initialWealth,
    monthlyContribution,
    annualReturn,
    annualFeeRate: lowFeeRate,
    years,
  });
  const highFeeFutureValue = futureValueWithFee({
    initialWealth,
    monthlyContribution,
    annualReturn,
    annualFeeRate: highFeeRate,
    years,
  });
  const feeDrag = lowFeeFutureValue - highFeeFutureValue;
  return {
    initialWealth,
    monthlyContribution,
    annualReturn,
    years,
    lowFeeRate,
    highFeeRate,
    lowFeeFutureValue,
    highFeeFutureValue,
    feeDrag,
    percentOfLowFeeOutcomeConsumed: lowFeeFutureValue === 0 ? 0 : feeDrag / lowFeeFutureValue,
    totalContributions: initialWealth + monthlyContribution * Math.round(years * 12),
  };
}

function parseRiskTolerance(riskTolerance) {
  if (Number.isFinite(riskTolerance)) {
    return clamp(riskTolerance, 1, 10);
  }
  const labels = {
    conservative: 2.5,
    cautious: 3,
    moderate: 5,
    balanced: 5,
    growth: 7,
    aggressive: 9,
  };
  return labels[String(riskTolerance).toLowerCase()] ?? 5;
}

/**
 * Transparent rule-based decision assistant. Every flag includes the data
 * used to trigger it and a plain-English explanation, rather than an opaque
 * recommendation score.
 */
export function analyzeDecisionProfile({
  allocation = null,
  assets = ASSET_CLASSES,
  horizonYears = 20,
  riskTolerance = 5,
  monthlyExpenses = 0,
  cashSavings = 0,
  annualFeeRate = LOW_INDEX_FEE_RATE,
  initialWealth = 10000,
  monthlyContribution = 250,
} = {}) {
  assertFiniteNumber(horizonYears, 'horizonYears');
  if (horizonYears <= 0) {
    throw new RangeError('horizonYears must be positive');
  }
  assertFiniteNumber(monthlyExpenses, 'monthlyExpenses');
  assertFiniteNumber(cashSavings, 'cashSavings');
  assertFiniteNumber(annualFeeRate, 'annualFeeRate');
  assertFiniteNumber(initialWealth, 'initialWealth');
  assertFiniteNumber(monthlyContribution, 'monthlyContribution');
  if (
    monthlyExpenses < 0 ||
    cashSavings < 0 ||
    annualFeeRate < 0 ||
    initialWealth < 0 ||
    monthlyContribution < 0
  ) {
    throw new RangeError('money amounts and fee rates cannot be negative');
  }

  const weights = normalizeWeights(allocation ?? {}, assets);
  const covariance = buildCovarianceMatrix(assets);
  const expectedReturn = portfolioExpectedReturn(weights, assets);
  const volatility = portfolioVolatility(weights, covariance, assets);
  const sharpe = sharpeRatio(expectedReturn, volatility);
  const sortino = parametricSortinoRatio(expectedReturn, volatility);
  const riskScore = parseRiskTolerance(riskTolerance);
  const weightsById = weightArrayToObject(weights, assets);
  const maxWeight = Math.max(...weights);
  const maxAsset = assets[weights.indexOf(maxWeight)];
  const equityShare =
    (weightsById.usEquities ?? 0) +
    (weightsById.internationalEquities ?? 0) +
    (weightsById.realEstateReits ?? 0);

  const insights = [];

  if (maxWeight >= 0.5) {
    insights.push({
      id: 'severe-concentration',
      severity: 'high',
      title: `${maxAsset.name} dominates the portfolio`,
      evidence: { asset: maxAsset.id, weight: maxWeight, threshold: 0.5 },
      explanation: `${(maxWeight * 100).toFixed(1)}% is allocated to one asset class. A single market regime can therefore dominate both gains and losses, even if the portfolio contains other line items.`,
      action: 'Consider whether a lower single-asset cap, such as 35-45%, better matches the decision being modeled.',
    });
  } else if (maxWeight >= 0.35) {
    insights.push({
      id: 'moderate-concentration',
      severity: 'medium',
      title: `${maxAsset.name} is the largest concentration`,
      evidence: { asset: maxAsset.id, weight: maxWeight, threshold: 0.35 },
      explanation: `${(maxWeight * 100).toFixed(1)}% in one asset class is not automatically wrong, but it means one economic story explains a large part of the outcome distribution.`,
      action: 'Stress-test the choice by comparing the P10 Monte Carlo outcome with a more diversified preset.',
    });
  }

  const riskCap = clamp(0.25 + riskScore * 0.06 - (horizonYears <= 5 ? 0.2 : horizonYears < 10 ? 0.1 : 0), 0.15, 0.85);
  if (equityShare > riskCap + 1e-12) {
    insights.push({
      id: 'risk-capacity-mismatch',
      severity: horizonYears < 5 ? 'high' : 'medium',
      title: 'Growth assets exceed the modeled risk capacity',
      evidence: {
        equityShare,
        riskCap,
        riskScore,
        horizonYears,
      },
      explanation: `The combined US equity, international equity, and REIT allocation is ${(equityShare * 100).toFixed(1)}%, above the ${(riskCap * 100).toFixed(0)}% transparent rule-of-thumb cap for this risk score and horizon. Shorter horizons leave less time to recover from a deep drawdown.`,
      action: 'Increase cash-like or high-quality bond exposure, lengthen the horizon, or consciously accept a wider P10-P90 outcome range.',
    });
  }

  if (annualFeeRate >= 0.0075) {
    insights.push({
      id: 'high-fee-drag',
      severity: 'high',
      title: 'High recurring fees compound against the goal',
      evidence: { annualFeeRate, lowFeeRate: LOW_INDEX_FEE_RATE, highFeeRate: HIGH_ACTIVE_FEE_RATE },
      explanation: `A ${(annualFeeRate * 100).toFixed(2)}% annual fee is charged every year on a growing balance. Compared with a ${(LOW_INDEX_FEE_RATE * 100).toFixed(2)}% index-fund fee, the small annual difference can become a large dollar gap because the forgone money no longer compounds.`,
      action: 'Inspect the fee-drag comparison card and test the low-fee assumption before accepting the high-fee fund narrative.',
    });
  } else if (annualFeeRate > LOW_INDEX_FEE_RATE + 1e-12) {
    insights.push({
      id: 'moderate-fee-drag',
      severity: 'low',
      title: 'Recurring fees still reduce compounding',
      evidence: { annualFeeRate, lowFeeRate: LOW_INDEX_FEE_RATE },
      explanation: 'The selected fee is below the high-fee example, but every recurring fee reduces the capital left to compound in later years.',
      action: 'Compare the fee with any evidence of persistent after-fee value before paying it.',
    });
  }

  if (monthlyExpenses > 0) {
    const targetMonths = riskScore <= 4 || horizonYears < 10 ? 6 : 3;
    const targetCash = monthlyExpenses * targetMonths;
    if (cashSavings < targetCash) {
      insights.push({
        id: 'emergency-fund-shortfall',
        severity: cashSavings < monthlyExpenses * 3 ? 'high' : 'medium',
        title: 'Emergency savings are below the modeled buffer',
        evidence: {
          monthlyExpenses,
          cashSavings,
          targetMonths,
          targetCash,
          shortfall: targetCash - cashSavings,
        },
        explanation: `The model uses a ${targetMonths}-month cash buffer for this profile. Current cash covers about ${(cashSavings / monthlyExpenses).toFixed(1)} months, so a job interruption or surprise expense could force selling investments during a drawdown.`,
        action: `Before increasing investment risk, consider closing the illustrated ${formatCurrencyForInsight(targetCash - cashSavings)} cash gap.`,
      });
    }
  }

  if (horizonYears <= 5 && equityShare > 0.3) {
    insights.push({
      id: 'short-horizon-equity-risk',
      severity: 'high',
      title: 'Short goals are sensitive to sequence risk',
      evidence: { horizonYears, equityShare },
      explanation: 'A goal needed within about five years has little time to recover if a poor market sequence arrives first. The median outcome can look acceptable while the P10 outcome still misses the goal.',
      action: 'Evaluate the P10 fan-chart outcome rather than only the median when money has a fixed deadline.',
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: 'no-material-rule-flags',
      severity: 'positive',
      title: 'No transparent rule flags triggered',
      evidence: { maxWeight, equityShare, riskScore, horizonYears, annualFeeRate },
      explanation: 'The allocation does not breach the concentration, risk-capacity, recurring-fee, or emergency-fund rules used by this educational assistant. That is not a guarantee of good outcomes.',
      action: 'Compare the Monte Carlo P10 outcome with the goal and revisit assumptions as circumstances change.',
    });
  }

  const severityRank = { high: 3, medium: 2, low: 1, positive: 0 };
  insights.sort((left, right) => severityRank[right.severity] - severityRank[left.severity]);

  return {
    riskScore,
    metrics: {
      expectedReturn,
      volatility,
      sharpe,
      sortino,
      maxWeight,
      maxAsset: maxAsset.id,
      equityShare,
    },
    allocation: weightsById,
    insights,
    summary: `${insights.filter((insight) => insight.severity === 'high').length} high-priority and ${insights.filter((insight) => insight.severity === 'medium').length} medium-priority educational flags`,
    inputs: {
      horizonYears,
      riskTolerance,
      monthlyExpenses,
      cashSavings,
      annualFeeRate,
      initialWealth,
      monthlyContribution,
    },
  };
}

function formatCurrencyForInsight(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}
