/**
 * QuantScout quantitative finance engine.
 *
 * The forward-looking parameters in this module are illustrative annual
 * assumptions, chosen by hand. Historical returns come from the public table in
 * DATA_SOURCE, except where a series is labeled illustrative. Nothing here is
 * live market data, a prediction, or financial advice.
 */

export const EDUCATIONAL_DISCLAIMER =
  'QuantScout uses illustrative historical-parameter educational models. It is not financial advice, a recommendation, or a prediction of future results.';

export const DEFAULT_RISK_FREE_RATE = 0.024;
export const LOW_INDEX_FEE_RATE = 0.0003; // 0.03% annual expense ratio
export const HIGH_ACTIVE_FEE_RATE = 0.012; // 1.20% annual expense ratio

export const REAL_DOLLAR_BASIS = 'real-today-dollars-contributions-inflation-indexed';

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

// Annual nominal total returns, calendar years 1928-2025, copied from the public
// table named below and rounded to the two percentage decimals it displays.
// tests/quant.test.mjs pins spot values and long-run averages from the source.
export const DATA_SOURCE = Object.freeze({
  title: 'Historical Returns on Stocks, Bonds and Bills',
  author: 'Aswath Damodaran, NYU Stern School of Business',
  url: 'https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/histretSP.html',
  accessed: '2026-12-19',
  series: Object.freeze({
    usEquities: 'S&P 500 (includes dividends)',
    treasuryBonds: 'US T. Bond (10-year)',
    treasuryBills: '3-month T.Bill',
    gold: 'Gold',
  }),
});

export const CITED_YEARS = Object.freeze(
  Array.from({ length: 98 }, (_, index) => 1928 + index),
);

export const CITED_RETURNS = Object.freeze({
  usEquities: Object.freeze([
    0.4381, -0.083, -0.2512, -0.4384, -0.0864, 0.4998, -0.0119, 0.4674, 0.3194, -0.3534,
    0.2928, -0.011, -0.1067, -0.1277, 0.1917, 0.2506, 0.1903, 0.3582, -0.0843, 0.052,
    0.057, 0.183, 0.3081, 0.2368, 0.1815, -0.0121, 0.5256, 0.326, 0.0744, -0.1046,
    0.4372, 0.1206, 0.0034, 0.2664, -0.0881, 0.2261, 0.1642, 0.124, -0.0997, 0.238,
    0.1081, -0.0824, 0.0356, 0.1422, 0.1876, -0.1431, -0.259, 0.37, 0.2383, -0.0698,
    0.0651, 0.1852, 0.3174, -0.047, 0.2042, 0.2234, 0.0615, 0.3124, 0.1849, 0.0581,
    0.1654, 0.3148, -0.0306, 0.3023, 0.0749, 0.0997, 0.0133, 0.372, 0.2268, 0.331,
    0.2834, 0.2089, -0.0903, -0.1185, -0.2197, 0.2836, 0.1074, 0.0483, 0.1561, 0.0548,
    -0.3655, 0.2594, 0.1482, 0.021, 0.1589, 0.3215, 0.1352, 0.0138, 0.1177, 0.2161,
    -0.0423, 0.3121, 0.1802, 0.2847, -0.1804, 0.2606, 0.2488, 0.1778,
  ]),
  treasuryBonds: Object.freeze([
    0.0084, 0.042, 0.0454, -0.0256, 0.0879, 0.0186, 0.0796, 0.0447, 0.0502, 0.0138,
    0.0421, 0.0441, 0.054, -0.0202, 0.0229, 0.0249, 0.0258, 0.038, 0.0313, 0.0092,
    0.0195, 0.0466, 0.0043, -0.003, 0.0227, 0.0414, 0.0329, -0.0134, -0.0226, 0.068,
    -0.021, -0.0265, 0.1164, 0.0206, 0.0569, 0.0168, 0.0373, 0.0072, 0.0291, -0.0158,
    0.0327, -0.0501, 0.1675, 0.0979, 0.0282, 0.0366, 0.0199, 0.0361, 0.1598, 0.0129,
    -0.0078, 0.0067, -0.0299, 0.082, 0.3281, 0.032, 0.1373, 0.2571, 0.2428, -0.0496,
    0.0822, 0.1769, 0.0624, 0.15, 0.0936, 0.1421, -0.0804, 0.2348, 0.0143, 0.0994,
    0.1492, -0.0825, 0.1666, 0.0557, 0.1512, 0.0038, 0.0449, 0.0287, 0.0196, 0.1021,
    0.201, -0.1112, 0.0846, 0.1604, 0.0297, -0.091, 0.1075, 0.0128, 0.0069, 0.028,
    -0.0002, 0.0964, 0.1133, -0.0442, -0.1783, 0.0388, -0.0164, 0.078,
  ]),
  treasuryBills: Object.freeze([
    0.0308, 0.0316, 0.0455, 0.0231, 0.0107, 0.0096, 0.0028, 0.0017, 0.0017, 0.0028,
    0.0007, 0.0005, 0.0004, 0.0013, 0.0034, 0.0038, 0.0038, 0.0038, 0.0038, 0.006,
    0.0105, 0.0112, 0.012, 0.0152, 0.0172, 0.0189, 0.0094, 0.0172, 0.0262, 0.0322,
    0.0177, 0.0339, 0.0287, 0.0235, 0.0277, 0.0316, 0.0355, 0.0395, 0.0486, 0.0429,
    0.0534, 0.0667, 0.0639, 0.0433, 0.0406, 0.0704, 0.0785, 0.0579, 0.0498, 0.0526,
    0.0718, 0.1005, 0.1139, 0.1404, 0.1109, 0.0895, 0.0992, 0.0772, 0.0615, 0.0596,
    0.0689, 0.0839, 0.0775, 0.0554, 0.0351, 0.0307, 0.0437, 0.0566, 0.0515, 0.052,
    0.0491, 0.0478, 0.06, 0.0348, 0.0164, 0.0103, 0.014, 0.0322, 0.0485, 0.0448,
    0.014, 0.0015, 0.0014, 0.0005, 0.0009, 0.0006, 0.0003, 0.0005, 0.0032, 0.0095,
    0.0197, 0.0211, 0.0036, 0.0004, 0.0209, 0.0528, 0.0518, 0.0421,
  ]),
  gold: Object.freeze([
    0.001, -0.0015, 0.001, -0.1738, 0.2128, 0.2726, 0.3175, 0.0043, 0.0009, -0.0023,
    0.0017, -0.0123, -0.0166, 0, 0, 0, 0, 0.0254, 0, 0,
    0, -0.087, 0.0956, 0, -0.0035, 0.0069, 0.0057, -0.0003, -0.0011, -0.0011,
    0.0043, 0, 0.0048, -0.0006, -0.0006, -0.004, 0.0003, 0.0006, 0.0003, -0.0051,
    0.1247, 0.0501, -0.0945, 0.1669, 0.4878, 0.7296, 0.6615, -0.248, -0.041, 0.2264,
    0.3701, 1.2655, 0.1519, -0.326, 0.1562, -0.168, -0.1938, 0.06, 0.1896, 0.2453,
    -0.1526, -0.0284, -0.0311, -0.0856, -0.0573, 0.1768, -0.0217, 0.0098, -0.0459, -0.2141,
    -0.0083, 0.0085, -0.0544, 0.0075, 0.2557, 0.1989, 0.0465, 0.1777, 0.232, 0.3192,
    0.0432, 0.2504, 0.2924, 0.1202, 0.0568, -0.2761, 0.0012, -0.1211, 0.081, 0.1266,
    -0.0093, 0.1908, 0.2417, -0.0375, 0.0055, 0.1326, 0.2596, 0.6622,
  ]),
});

// Twenty annual observations (2005-2024) used for historical VaR and drawdown.
// Four series are slices of the cited table. International equities and REITs
// are not in that table, so those two remain uncited illustrative values.
export const HISTORICAL_YEARS = Object.freeze([
  2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014,
  2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024,
]);

export const ILLUSTRATIVE_HISTORY_IDS = Object.freeze([
  'internationalEquities',
  'realEstateReits',
]);

function citedWindow(assetId) {
  const start = CITED_YEARS.indexOf(HISTORICAL_YEARS[0]);
  return Object.freeze(
    CITED_RETURNS[assetId].slice(start, start + HISTORICAL_YEARS.length),
  );
}

export const HISTORICAL_RETURNS = Object.freeze({
  usEquities: citedWindow('usEquities'),
  internationalEquities: Object.freeze([
    0.14, 0.2, 0.11, -0.43, 0.32, 0.08, -0.12, 0.17, 0.15, -0.05,
    -0.01, 0.01, 0.25, -0.14, 0.22, 0.08, 0.11, -0.16, 0.18, 0.05,
  ]),
  treasuryBonds: citedWindow('treasuryBonds'),
  treasuryBills: citedWindow('treasuryBills'),
  gold: citedWindow('gold'),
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

/**
 * Log-normal moment matching for the Monte Carlo convention. Monthly log
 * returns are modeled as jointly normal, and each asset's annual log-return
 * mean A and variance B are solved so the annual SIMPLE return R = exp(X) - 1
 * with X ~ N(A, B) reproduces the stated arithmetic assumptions exactly:
 *
 *   E[R] = mu          =>  exp(A + B/2) = 1 + mu
 *   Var(R) = sigma^2   =>  (1 + mu)^2 * (exp(B) - 1) = sigma^2
 *
 * which gives B = ln(1 + sigma^2 / (1 + mu)^2) and A = ln(1 + mu) - B/2.
 * Annual log-return covariances keep the stated correlations:
 * Cov(X_i, X_j) = rho_ij * sqrt(B_i * B_j). Monthly log returns then use mean
 * A/12 and covariance SigmaLog/12, so months are independent and identically
 * distributed and the expected monthly simple return of asset i is exactly
 * (1 + mu_i)^(1/12) - 1.
 */
export function monteCarloAnnualLogMoments(
  assets = ASSET_CLASSES,
  correlations = CORRELATION_MATRIX,
) {
  if (assets.length !== correlations.length) {
    throw new RangeError('correlation matrix dimensions must match asset count');
  }
  const logVariance = assets.map((asset) =>
    Math.log(1 + (asset.volatility ** 2) / (1 + asset.expectedReturn) ** 2),
  );
  const logMean = assets.map(
    (asset, index) => Math.log(1 + asset.expectedReturn) - logVariance[index] / 2,
  );
  const logCovariance = assets.map((_, row) => {
    if (correlations[row].length !== assets.length) {
      throw new RangeError('correlation matrix must be square');
    }
    return assets.map(
      (__, column) =>
        correlations[row][column] * Math.sqrt(logVariance[row] * logVariance[column]),
    );
  });
  return { logMean, logVariance, logCovariance };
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
  let total = raw.reduce((sum, weight) => sum + weight, 0);
  if (total === 0) {
    return assets.map(() => 1 / assets.length);
  }
  if (!Number.isFinite(total)) {
    // The naive sum overflowed to Infinity (for example 1e308 + 1e308).
    // Scale by the maximum weight so the sum stays finite, then normalize.
    const max = Math.max(...raw);
    const scaled = raw.map((weight) => weight / max);
    total = scaled.reduce((sum, weight) => sum + weight, 0);
    return scaled.map((weight) => weight / total);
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

/**
 * Empirical Conditional Value-at-Risk (Expected Shortfall): the mean loss
 * across the worst ceil((1 - confidence) * N) observations, expressed as a
 * positive loss fraction. At confidence 0.95 this averages the worst 5% tail.
 * The result is always at least as severe as the matching historical VaR in
 * loss magnitude because the tail mean lies at or beyond the tail quantile.
 */
export function conditionalValueAtRisk(returns, confidence = 0.95) {
  if (!Array.isArray(returns) || returns.length === 0) {
    throw new RangeError('conditionalValueAtRisk requires a non-empty array');
  }
  if (confidence <= 0 || confidence >= 1) {
    throw new RangeError('confidence must be strictly between 0 and 1');
  }
  returns.forEach((value, index) => assertFiniteNumber(value, `returns[${index}]`));
  const sorted = [...returns].sort((left, right) => left - right);
  // Subtract a tiny epsilon before ceil so floating-point representation of
  // (1 - confidence) * N (for example 0.050000000000000044 * 20) does not
  // push an exact integer tail count up by one.
  const tailCount = Math.max(1, Math.ceil((1 - confidence) * sorted.length - 1e-9));
  const tail = sorted.slice(0, tailCount);
  const tailMean = tail.reduce((sum, value) => sum + value, 0) / tailCount;
  return -tailMean;
}

/**
 * Parametric Conditional Value-at-Risk (Expected Shortfall) under the normal
 * model: ES_c = sigma * phi(z_c) / (1 - c) - mu, where z_c = Phi^{-1}(c) and
 * phi is the standard normal PDF. This is the mean loss beyond the parametric
 * VaR threshold and is always at least as large as parametric VaR at the same
 * confidence level.
 */
export function parametricConditionalValueAtRisk(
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
  const z = inverseNormalCdf(confidence);
  return (normalPdf(z) / (1 - confidence)) * volatility - expectedReturn;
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
    parametricCvar95: parametricConditionalValueAtRisk(expectedReturn, volatility, 0.95),
    historicalCvar95: conditionalValueAtRisk(historicalReturns, 0.95),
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
 * Returns are simulated monthly from a correlated multivariate log-normal
 * model: monthly LOG returns are jointly normal with mean A/12 and covariance
 * SigmaLog/12 from monteCarloAnnualLogMoments, and each monthly simple return
 * is exp(x) - 1. This is a single consistent convention: the annual simple
 * return of every asset matches its stated arithmetic mean mu and volatility
 * sigma exactly, months are independent, and expected terminal wealth is
 * (1 + sum_i w_i ((1 + mu_i)^(1/12) - 1))^(12 * years) before fees. Reported
 * wealth is real purchasing power: nominal wealth is deflated by the supplied
 * inflation rate. When inflateContributions is true, monthlyContribution is in
 * today's dollars and nominal contributions rise with inflation.
 *
 * comparisonFeeRates replays the same random shocks at other fee rates, so fee
 * outcomes share the chart's units, percentile method and market paths.
 */
export function createMonteCarloSimulation({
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
  comparisonFeeRates = [],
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
  comparisonFeeRates.forEach((rate) => {
    assertFiniteNumber(rate, 'comparisonFeeRates entry');
    if (rate < 0) throw new RangeError('comparison fee rates cannot be negative');
  });

  const normalizedWeights = normalizeWeights(weights ?? {}, assets);
  const { logMean, logCovariance } = monteCarloAnnualLogMoments(assets);
  const monthlyLogCovariance = logCovariance.map((row) => row.map((value) => value / 12));
  const monthlyCholesky = choleskyDecomposition(monthlyLogCovariance);
  const monthlyLogMeans = logMean.map((value) => value / 12);
  const monthlyFee = annualFeeRate / 12;
  const months = years * 12;
  const random = createSeededRandom(seed);
  const standardNormal = createNormalGenerator(random);

  const annualRealPaths = [];
  const finalRealWealths = [];
  const goalReachCountsByYear = Array(years + 1).fill(0);
  const comparisonFinals = comparisonFeeRates.map(() => []);
  let completedPathCount = 0;
  let finalResult = null;
  const percentilesByYear = Array(years + 1);
  const feeOutcomes = [];
  let resultYear = 0;
  let finalSummary = null;
  let finalVariance = null;
  let finalCvar95 = null;

  function simulateOnePath() {
    let nominalWealth = initialWealth;
    const realSeries = [initialWealth];
    const comparisonWealth = comparisonFeeRates.map(() => initialWealth);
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
        return Math.exp(monthlyLogMeans[assetIndex] + correlatedShock) - 1;
      });
      const grossReturn = dot(normalizedWeights, correlatedAssetReturns);
      const portfolioReturn = grossReturn - monthlyFee;
      nominalWealth *= 1 + portfolioReturn;

      const inflationFactor = Math.pow(1 + inflationRate, month / 12);
      const nominalContribution = inflateContributions
        ? monthlyContribution * inflationFactor
        : monthlyContribution;
      nominalWealth += nominalContribution;
      for (let index = 0; index < comparisonWealth.length; index += 1) {
        const netReturn = grossReturn - comparisonFeeRates[index] / 12;
        comparisonWealth[index] =
          comparisonWealth[index] * (1 + netReturn) + nominalContribution;
      }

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
    const finalInflationFactor = Math.pow(1 + inflationRate, years);
    comparisonWealth.forEach((wealth, index) => {
      comparisonFinals[index].push(wealth / finalInflationFactor);
    });
    completedPathCount += 1;
  }

  function finalizeOneStep() {
    if (resultYear <= years) {
      const year = resultYear;
      const values = annualRealPaths.map((series) => series[year]);
      percentilesByYear[year] = {
        year,
        ...summarizeFiniteValues(values),
        goalProbability: goalAmount > 0 ? goalReachCountsByYear[year] / paths : null,
      };
      resultYear += 1;
      return;
    }

    if (finalSummary === null) {
      finalSummary = summarizeFiniteValues(finalRealWealths);
      return;
    }

    if (finalVariance === null) {
      finalVariance =
        finalRealWealths.reduce((sum, value) => sum + (value - finalSummary.mean) ** 2, 0) /
        finalRealWealths.length;
      return;
    }

    if (finalCvar95 === null) {
      // Terminal simple return per path relative to total real contributions.
      // With inflation-indexed contributions each monthly contribution is worth
      // monthlyContribution in today's dollars, so total real contributed
      // capital is initialWealth + monthlyContribution * months.
      const totalRealContributions = initialWealth + monthlyContribution * months;
      const terminalReturns = finalRealWealths.map((wealth) =>
        totalRealContributions > 0
          ? (wealth - totalRealContributions) / totalRealContributions
          : 0,
      );
      finalCvar95 = conditionalValueAtRisk(terminalReturns, 0.95);
      return;
    }

    if (feeOutcomes.length < comparisonFeeRates.length) {
      const index = feeOutcomes.length;
      feeOutcomes.push({
        annualFeeRate: comparisonFeeRates[index],
        ...summarizeFiniteValues(comparisonFinals[index]),
      });
      return;
    }

    finalResult = {
      seed: normalizeSeed(seed),
      pathCount: paths,
      months,
      years,
      currencyBasis: inflateContributions
        ? REAL_DOLLAR_BASIS
        : 'real-today-dollars-fixed-nominal-contributions',
      percentilesByYear,
      final: {
        ...finalSummary,
        p5: quantile(finalRealWealths, 0.05),
        goalMetCount: goalAmount > 0 ? goalReachCountsByYear[years] : null,
        standardDeviation: Math.sqrt(finalVariance),
        goalProbability: goalAmount > 0 ? goalReachCountsByYear[years] / paths : null,
        cvar95: finalCvar95,
      },
      finalRealWealths,
      feeOutcomes,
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

  function stepOneUnit() {
    if (completedPathCount < paths) {
      simulateOnePath();
      return;
    }
    finalizeOneStep();
  }

  return {
    get completedPaths() {
      return completedPathCount;
    },
    get done() {
      return finalResult !== null;
    },
    step(workUnits = 1) {
      if (!Number.isInteger(workUnits) || workUnits < 1) {
        throw new RangeError('workUnits must be a positive integer');
      }
      if (finalResult) return true;
      for (let count = 0; count < workUnits && !finalResult; count += 1) {
        stepOneUnit();
      }
      return finalResult !== null;
    },
    result() {
      if (!finalResult) {
        throw new Error('Monte Carlo simulation is not complete');
      }
      return finalResult;
    },
  };
}

export function simulateMonteCarlo(options = {}) {
  const simulation = createMonteCarloSimulation(options);
  while (!simulation.done) {
    simulation.step(Number.MAX_SAFE_INTEGER);
  }
  return simulation.result();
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

/**
 * Closed-form fee comparison on a single path with no volatility. With an
 * inflationRate, contributions rise with inflation and results are in today's
 * dollars, matching the Monte Carlo mean. Without one, results are nominal.
 */
export function compareFeeDrag({
  initialWealth = 10000,
  monthlyContribution = 250,
  annualReturn = 0.06,
  years = 20,
  lowFeeRate = LOW_INDEX_FEE_RATE,
  highFeeRate = HIGH_ACTIVE_FEE_RATE,
  inflationRate = 0,
} = {}) {
  assertFiniteNumber(inflationRate, 'inflationRate');
  if (inflationRate <= -0.99) {
    throw new RangeError('inflationRate must be greater than -99%');
  }
  if (lowFeeRate < 0 || highFeeRate < 0) {
    throw new RangeError('comparison fee rates cannot be negative');
  }
  if (highFeeRate < lowFeeRate) {
    throw new RangeError('highFeeRate must be greater than or equal to lowFeeRate');
  }
  const months = Math.round(years * 12);
  const monthlyInflation = Math.pow(1 + inflationRate, 1 / 12);
  const realFutureValue = (annualFeeRate) => {
    if (inflationRate === 0) {
      return futureValueWithFee({
        initialWealth,
        monthlyContribution,
        annualReturn,
        annualFeeRate,
        years,
      });
    }
    const netGrowth = Math.pow(1 + annualReturn, 1 / 12) - annualFeeRate / 12;
    const realGrowth = netGrowth / monthlyInflation;
    let wealth = initialWealth;
    for (let month = 0; month < months; month += 1) {
      wealth = wealth * realGrowth + monthlyContribution;
    }
    return wealth;
  };
  const lowFeeFutureValue = realFutureValue(lowFeeRate);
  const highFeeFutureValue = realFutureValue(highFeeRate);
  const feeDrag = lowFeeFutureValue - highFeeFutureValue;
  return {
    initialWealth,
    monthlyContribution,
    annualReturn,
    years,
    lowFeeRate,
    highFeeRate,
    inflationRate,
    currencyBasis: inflationRate === 0 ? 'nominal-dollars' : REAL_DOLLAR_BASIS,
    lowFeeFutureValue,
    highFeeFutureValue,
    feeDrag,
    percentOfLowFeeOutcomeConsumed: lowFeeFutureValue === 0 ? 0 : feeDrag / lowFeeFutureValue,
    totalContributions: initialWealth + monthlyContribution * Math.round(years * 12),
  };
}

/**
 * Fee comparison shown in the app. Both outcomes are medians, in today's
 * dollars, of the same seeded paths as the wealth chart, so the low-fee value
 * equals the chart median whenever the chart uses the low fee.
 */
export function feeDragFromSimulation(
  monteCarlo,
  lowFeeRate = LOW_INDEX_FEE_RATE,
  highFeeRate = HIGH_ACTIVE_FEE_RATE,
) {
  const outcome = (rate) => {
    const match = monteCarlo.feeOutcomes.find((entry) => entry.annualFeeRate === rate);
    if (!match) throw new RangeError(`simulation has no fee outcome for ${rate}`);
    return match;
  };
  if (highFeeRate < lowFeeRate) {
    throw new RangeError('highFeeRate must be greater than or equal to lowFeeRate');
  }
  const lowFeeMedian = outcome(lowFeeRate).p50;
  const highFeeMedian = outcome(highFeeRate).p50;
  const feeDrag = lowFeeMedian - highFeeMedian;
  return {
    currencyBasis: monteCarlo.currencyBasis,
    statistic: 'median-of-seeded-paths',
    years: monteCarlo.years,
    lowFeeRate,
    highFeeRate,
    lowFeeMedian,
    highFeeMedian,
    feeDrag,
    percentOfLowFeeOutcomeConsumed: lowFeeMedian === 0 ? 0 : feeDrag / lowFeeMedian,
  };
}

/** Averages of one cited return series over an inclusive range of years. */
export function citedReturnSummary(
  assetId,
  firstYear = CITED_YEARS[0],
  lastYear = CITED_YEARS[CITED_YEARS.length - 1],
) {
  const series = CITED_RETURNS[assetId];
  if (!series) throw new RangeError(`no cited return series for ${assetId}`);
  const start = CITED_YEARS.indexOf(firstYear);
  const end = CITED_YEARS.indexOf(lastYear);
  if (start < 0 || end < start) throw new RangeError('years are outside the cited table');
  const returns = series.slice(start, end + 1);
  return {
    firstYear,
    lastYear,
    arithmeticMean: returns.reduce((sum, value) => sum + value, 0) / returns.length,
    compoundReturn:
      Math.pow(returns.reduce((wealth, value) => wealth * (1 + value), 1), 1 / returns.length) - 1,
  };
}

const BACKTEST_IDS = Object.freeze(['usEquities', 'treasuryBonds', 'treasuryBills', 'gold']);
const RISKY_IDS = Object.freeze(['usEquities', 'treasuryBonds', 'gold']);

// Gold starts trading freely after August 1971, so the sample begins in 1972.
// The first twenty years are training only. Every model setting was written
// down before the first run and has not been tuned against held-out results.
export const BACKTEST_SETTINGS = Object.freeze({
  firstTrainingYear: 1972,
  firstHeldOutYear: 1992,
  lastHeldOutYear: CITED_YEARS[CITED_YEARS.length - 1],
  halfLifeYears: 5,
  warmupYears: 5,
  ridgePenalty: 10,
  maximumRiskyWeight: 0.6,
});

// Proportional transaction cost charged per one-way rebalance turnover in the
// held-out backtest: 10 bps of the traded one-way share each year.
export const DEFAULT_BACKTEST_COST_BPS = 10;

/**
 * Collapse the six app sleeves onto the four cited series. International stocks
 * and REITs have no cited series, so the S&P 500 stands in for both. That keeps
 * the portfolio's growth share but removes its global and property mix.
 */
export function backtestWeights(weights) {
  const byId = weightArrayToObject(normalizeWeights(weights));
  return {
    usEquities: byId.usEquities + byId.internationalEquities + byId.realEstateReits,
    treasuryBonds: byId.treasuryBonds,
    treasuryBills: byId.treasuryBills,
    gold: byId.gold,
  };
}

function exponentialMoments(values, halfLifeYears) {
  const decay = Math.pow(0.5, 1 / halfLifeYears);
  let total = 0;
  let mean = 0;
  values.forEach((value, index) => {
    const weight = Math.pow(decay, values.length - 1 - index);
    total += weight;
    mean += weight * value;
  });
  mean /= total;
  let variance = 0;
  values.forEach((value, index) => {
    variance += Math.pow(decay, values.length - 1 - index) * (value - mean) ** 2;
  });
  return { mean, variance: variance / total };
}

/** Ridge regression on standardized features, with an unpenalized intercept. */
export function ridgeForecast(features, targets, nextFeatures, penalty) {
  if (features.length === 0 || features.length !== targets.length) {
    throw new RangeError('ridge regression needs matching, non-empty features and targets');
  }
  const count = features.length;
  const size = nextFeatures.length;
  const means = nextFeatures.map(
    (_, column) => features.reduce((sum, row) => sum + row[column], 0) / count,
  );
  const scales = means.map((mean, column) => {
    const variance = features.reduce((sum, row) => sum + (row[column] - mean) ** 2, 0) / count;
    return Math.sqrt(variance) || 1;
  });
  const standardize = (row) => row.map((value, column) => (value - means[column]) / scales[column]);
  const rows = features.map(standardize);
  const targetMean = targets.reduce((sum, value) => sum + value, 0) / count;
  const system = Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (__, column) =>
      rows.reduce((sum, entry) => sum + entry[row] * entry[column], row === column ? penalty : 0),
    ),
  );
  const rhs = Array.from({ length: size }, (_, column) =>
    rows.reduce((sum, entry, index) => sum + entry[column] * (targets[index] - targetMean), 0),
  );
  return targetMean + dot(solveLinearSystem(system, rhs), standardize(nextFeatures));
}

/**
 * Choose weights for one year from earlier years only. For each risky asset a
 * ridge regression forecasts the return from last year's return and the
 * exponentially weighted mean. Forecast excess over last year's T-bill return,
 * divided by exponentially weighted variance, sets the share. Shares above the
 * cap, or all of them when no forecast beats bills, go to T-bills.
 */
export function ridgeAllocationForYear(
  year,
  { returns = CITED_RETURNS, years = CITED_YEARS, settings = BACKTEST_SETTINGS } = {},
) {
  const start = years.indexOf(settings.firstTrainingYear);
  const end = years.indexOf(year) < 0 ? years.length : years.indexOf(year);
  if (start < 0 || end - start <= settings.warmupYears + 1) {
    throw new RangeError('not enough earlier years to train the model');
  }
  const lastBill = returns.treasuryBills[end - 1];
  const forecasts = {};
  const historicalMeans = {};
  const scores = {};
  RISKY_IDS.forEach((id) => {
    const known = returns[id].slice(start, end);
    const featureRow = (length) => [
      known[length - 1],
      exponentialMoments(known.slice(0, length), settings.halfLifeYears).mean,
    ];
    const features = [];
    const targets = [];
    for (let index = settings.warmupYears; index < known.length; index += 1) {
      features.push(featureRow(index));
      targets.push(known[index]);
    }
    forecasts[id] = ridgeForecast(
      features,
      targets,
      featureRow(known.length),
      settings.ridgePenalty,
    );
    historicalMeans[id] = known.reduce((sum, value) => sum + value, 0) / known.length;
    const { variance } = exponentialMoments(known, settings.halfLifeYears);
    scores[id] = Math.max(0, forecasts[id] - lastBill) / Math.max(variance, 1e-6);
  });
  const total = RISKY_IDS.reduce((sum, id) => sum + scores[id], 0);
  const weights = { usEquities: 0, treasuryBonds: 0, treasuryBills: 1, gold: 0 };
  if (total > 0) {
    RISKY_IDS.forEach((id) => {
      weights[id] = Math.min(settings.maximumRiskyWeight, scores[id] / total);
      weights.treasuryBills -= weights[id];
    });
    weights.treasuryBills = Math.max(0, weights.treasuryBills);
  }
  return { weights, forecasts, historicalMeans };
}

function backtestMetrics(portfolioReturns, billReturns) {
  const wealth = [1];
  portfolioReturns.forEach((value) => wealth.push(wealth[wealth.length - 1] * (1 + value)));
  const count = portfolioReturns.length;
  const excess = portfolioReturns.map((value, index) => value - billReturns[index]);
  const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const sampleDeviation = (values) => {
    const mean = average(values);
    return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (count - 1));
  };
  return {
    compoundReturn: Math.pow(wealth[count], 1 / count) - 1,
    volatility: sampleDeviation(portfolioReturns),
    sharpe: average(excess) / sampleDeviation(excess),
    maxDrawdown: maxDrawdown(wealth).maxDrawdown,
    worstYear: Math.min(...portfolioReturns),
    growthOfOneDollar: wealth[count],
    wealth,
  };
}

/** Walk the ridge model through the held-out years, refitting it every year. */
export function runRidgeWalkForward(options = {}) {
  const { returns = CITED_RETURNS, years = CITED_YEARS, settings = BACKTEST_SETTINGS } = options;
  const heldOutYears = years.filter(
    (year) => year >= settings.firstHeldOutYear && year <= settings.lastHeldOutYear,
  );
  let modelError = 0;
  let meanError = 0;
  const allocations = heldOutYears.map((year) => {
    const decision = ridgeAllocationForYear(year, { returns, years, settings });
    const index = years.indexOf(year);
    RISKY_IDS.forEach((id) => {
      modelError += (returns[id][index] - decision.forecasts[id]) ** 2;
      meanError += (returns[id][index] - decision.historicalMeans[id]) ** 2;
    });
    return { year, weights: decision.weights };
  });
  const observations = heldOutYears.length * RISKY_IDS.length;
  return {
    allocations,
    forecast: {
      ridgeRmse: Math.sqrt(modelError / observations),
      historicalMeanRmse: Math.sqrt(meanError / observations),
    },
  };
}

/**
 * One-way turnover between a drifted weight vector and the next rebalance
 * target: half the sum of absolute weight changes, which equals the sold (and
 * the bought) share. Only information available at the rebalance is used: the
 * target weights and the previous year's realized returns.
 */
export function oneWayTurnover(driftedWeights, targetWeights) {
  let total = 0;
  for (const id of BACKTEST_IDS) {
    total += Math.abs((targetWeights[id] ?? 0) - (driftedWeights[id] ?? 0));
  }
  return total / 2;
}

/**
 * Compare a QuantScout allocation, a 60/40 portfolio and the ridge model on the
 * held-out years. All are rebalanced annually and use nominal returns before
 * fees and taxes. Gross results are reported alongside net results that deduct
 * a proportional transaction cost of costBps basis points per one-way turnover
 * at each annual rebalance. Turnover is computed from gross-return weight
 * drift, so it uses only past returns, and the cost is subtracted from that
 * year's return, so zero lookahead is preserved.
 */
export function runHeldOutBacktest(
  weights,
  walkForward = runRidgeWalkForward(),
  { costBps = DEFAULT_BACKTEST_COST_BPS } = {},
) {
  assertFiniteNumber(costBps, 'costBps');
  if (costBps < 0) {
    throw new RangeError('costBps cannot be negative');
  }
  const fixed = backtestWeights(weights);
  const benchmark = { usEquities: 0.6, treasuryBonds: 0.4, treasuryBills: 0, gold: 0 };
  const heldOutYears = walkForward.allocations.map((entry) => entry.year);
  const bills = heldOutYears.map(
    (year) => CITED_RETURNS.treasuryBills[CITED_YEARS.indexOf(year)],
  );
  const score = (mixForIndex) => {
    const grossReturns = [];
    const netReturns = [];
    const turnovers = [];
    let drifted = null;
    heldOutYears.forEach((year, index) => {
      const citedIndex = CITED_YEARS.indexOf(year);
      const target = mixForIndex(index);
      const assetReturns = Object.fromEntries(
        BACKTEST_IDS.map((id) => [id, CITED_RETURNS[id][citedIndex]]),
      );
      const grossReturn = BACKTEST_IDS.reduce(
        (sum, id) => sum + target[id] * assetReturns[id],
        0,
      );
      // The portfolio starts at its target weights, so the first year has no
      // rebalance cost. Later years pay cost on the drift since the last one.
      const turnover = drifted === null ? 0 : oneWayTurnover(drifted, target);
      const cost = (turnover * costBps) / 10000;
      grossReturns.push(grossReturn);
      netReturns.push(grossReturn - cost);
      turnovers.push(turnover);
      const growth = 1 + grossReturn;
      drifted = Object.fromEntries(
        BACKTEST_IDS.map((id) => [
          id,
          (target[id] * (1 + assetReturns[id])) / growth,
        ]),
      );
    });
    const gross = backtestMetrics(grossReturns, bills);
    const net = backtestMetrics(netReturns, bills);
    return {
      ...gross,
      netCompoundReturn: net.compoundReturn,
      netVolatility: net.volatility,
      netSharpe: net.sharpe,
      netMaxDrawdown: net.maxDrawdown,
      netWorstYear: net.worstYear,
      netGrowthOfOneDollar: net.growthOfOneDollar,
      netWealth: net.wealth,
      netReturns,
      turnover: turnovers.reduce((sum, value) => sum + value, 0) / turnovers.length,
      costBps,
    };
  };
  return {
    firstYear: heldOutYears[0],
    lastYear: heldOutYears[heldOutYears.length - 1],
    yearCount: heldOutYears.length,
    basis: `nominal returns, annual rebalancing, before fees and taxes; net results deduct ${costBps} bps per one-way rebalance turnover`,
    mappedAllocation: fixed,
    costBps,
    quantScout: score(() => fixed),
    sixtyForty: score(() => benchmark),
    ridge: score((index) => walkForward.allocations[index].weights),
    forecast: walkForward.forecast,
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

/**
 * Escape one CSV cell against OWASP formula injection. Cells whose text
 * starts with =, +, -, @, tab, or carriage return are prefixed with a single
 * quote so spreadsheet apps treat them as text. Real numeric cells pass
 * through unchanged. Cells containing commas, quotes, or newlines are
 * wrapped in double quotes per RFC 4180.
 */
export function csvCell(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  let text = String(value);
  if (/^[ \t\r\n]*[=+\-@\t\r\n]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Build the row array for the one-click CSV export: portfolio weights and
 * key risk metrics from a report object produced by the app.
 */
export function buildCsvRows(report) {
  const rows = [
    ['QuantScout decision report'],
    ['Generated', report.generatedAt],
    ['Disclaimer', report.disclaimer],
    [],
    ['Allocation'],
    ['Asset class', 'Allocation percent', 'Model expected return', 'Model volatility'],
  ];
  for (const asset of report.assetAssumptions) {
    rows.push([
      asset.name,
      report.allocationPercent[asset.id],
      asset.expectedReturn,
      asset.volatility,
    ]);
  }
  rows.push(
    [],
    ['Key metrics'],
    ['Metric', 'Value'],
    ['Expected return', report.portfolioMetrics.expectedReturn],
    ['Expected real return', report.portfolioMetrics.realReturn],
    ['Volatility', report.portfolioMetrics.volatility],
    ['Sharpe ratio', report.portfolioMetrics.sharpe],
    ['Sortino ratio', report.portfolioMetrics.sortino],
    ['Historical max drawdown', report.portfolioMetrics.historicalMaxDrawdown],
    ['95% parametric VaR', report.portfolioMetrics.valueAtRisk.parametric95],
    ['99% parametric VaR', report.portfolioMetrics.valueAtRisk.parametric99],
    ['95% historical VaR', report.portfolioMetrics.valueAtRisk.historical95],
    ['99% historical VaR', report.portfolioMetrics.valueAtRisk.historical99],
    ['95% parametric CVaR (Expected Shortfall)', report.portfolioMetrics.valueAtRisk.parametricCvar95],
    ['95% historical CVaR (Expected Shortfall)', report.portfolioMetrics.valueAtRisk.historicalCvar95],
    ['95% Monte Carlo CVaR (Expected Shortfall)', report.portfolioMetrics.monteCarloCvar95],
  );
  if (report.monteCarlo) {
    const { final, pathCount } = report.monteCarlo;
    rows.push(
      [],
      ["Monte Carlo in today's dollars", 'Horizon years', 'Goal', 'Paths meeting goal', 'Paths'],
      ['Terminal wealth', report.inputs.horizonYears, report.inputs.goalAmount || 'No goal', final.goalMetCount ?? 'N/A', pathCount],
      ['P5', 'P10', 'Median', 'P90'],
      [final.p5, final.p10, final.p50, final.p90],
    );
  }
  if (report.rebalanceComparator) {
    const comparator = report.rebalanceComparator;
    rows.push(
      [],
      ['Rebalancing and fee-drag comparator', comparator.window],
      ['Policy', 'Growth of one dollar', 'CAGR', 'Max drawdown'],
      [
        'Annual rebalancing',
        comparator.annualRebalanced.terminalGrowthOfOne,
        comparator.annualRebalanced.cagr,
        comparator.annualRebalanced.maxDrawdown,
      ],
      [
        'Buy-and-hold drift',
        comparator.buyAndHold.terminalGrowthOfOne,
        comparator.buyAndHold.cagr,
        comparator.buyAndHold.maxDrawdown,
      ],
      ['Equity weight drift (percentage points)', comparator.equityWeightDrift * 100],
      [],
      ['Fee drag projection', `${comparator.feeDragProjection.horizonYears} years at ${comparator.feeDragProjection.annualGrowthRate} CAGR`],
      ['Fee rate', 'Terminal wealth', 'Drag in dollars', 'Share of ending wealth'],
    );
    for (const outcome of comparator.feeDragProjection.outcomes) {
      rows.push([
        outcome.annualFeeRate,
        outcome.terminalWealth,
        outcome.feeDragDollars,
        outcome.percentOfEndingWealth,
      ]);
    }
  }
  if (report.withdrawalSimulator) {
    const withdrawal = report.withdrawalSimulator;
    rows.push(
      [],
      ['Sequence-of-returns withdrawal stress test', `${withdrawal.withdrawalRate * 100}% annual withdrawal`],
      ['Window', `${withdrawal.windowYears} years`, withdrawal.basis],
      ['Rolling start years', `${withdrawal.startYears.first} to ${withdrawal.startYears.last}`, `${withdrawal.startYears.count} cohorts`],
      ['Cohorts surviving', withdrawal.survivedCount, `of ${withdrawal.totalCount}`, withdrawal.survivalRate],
      ['Median start year', withdrawal.medianStartYear, 'terminal balance (growth of $1)', withdrawal.medianTerminalBalance],
      ['Best start year', withdrawal.bestStartYear, 'terminal balance (growth of $1)', withdrawal.bestTerminalBalance],
      ['Worst start year', withdrawal.worstStartYear, 'terminal balance (growth of $1)', withdrawal.worstTerminalBalance],
      ['Earliest depletion', withdrawal.earliestDepletionStartYear ?? 'none', 'depleted in year', withdrawal.earliestDepletionYear ?? 'none'],
      [],
      ['Rate comparison', 'Cohorts surviving', 'Total cohorts', 'Survival rate'],
    );
    for (const entry of withdrawal.rateComparison) {
      rows.push([
        `${entry.withdrawalRate * 100}%`,
        entry.survivedCount,
        entry.totalCount,
        entry.survivalRate,
      ]);
    }
  }
  return rows;
}

/** Serialize rows to RFC 4180 CSV text with CRLF line endings. */
export function toCsv(rows) {
  return `${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

// --- Historical Regime Drawdown Stress-Test Matrix (v8) ---

/**
 * Historical crisis windows drawn from the cited 1928-2025 return series.
 * Every window uses real rows from CITED_RETURNS. The six-asset portfolio is
 * mapped onto the four cited series the same way as the held-out backtest:
 * international equities and REITs stand in for US equities because the source
 * table has no series for them.
 */
export const STRESS_REGIMES = Object.freeze([
  Object.freeze({
    id: 'oil-crisis',
    name: '1973-1974 Oil Crisis',
    firstYear: 1973,
    lastYear: 1974,
    description: 'Stagflation shock: oil embargo, equity bear market, bond losses',
  }),
  Object.freeze({
    id: 'black-monday',
    name: '1987 Black Monday',
    firstYear: 1987,
    lastYear: 1987,
    description: 'Single-year crash: largest one-day equity decline in history',
  }),
  Object.freeze({
    id: 'dot-com',
    name: '2000-2002 Dot-Com Crash',
    firstYear: 2000,
    lastYear: 2002,
    description: 'Three-year equity bear market after the technology bubble',
  }),
  Object.freeze({
    id: 'gfc',
    name: '2008 Global Financial Crisis',
    firstYear: 2008,
    lastYear: 2008,
    description: 'Credit crisis: equities and REITs hit hard, Treasuries rally',
  }),
  Object.freeze({
    id: 'covid',
    name: '2020 COVID-19 Shock',
    firstYear: 2020,
    lastYear: 2020,
    description: 'Pandemic crash and partial recovery within one calendar year',
  }),
  Object.freeze({
    id: 'rate-hike',
    name: '2022 Rate-Hike Drawdown',
    firstYear: 2022,
    lastYear: 2022,
    description: 'Synchronized stock and bond losses as rates rose sharply',
  }),
]);

/**
 * Map six-asset portfolio weights onto the four cited return series for
 * regime stress testing. International equities and REITs fold into US
 * equities, matching the backtest convention.
 */
export function stressTestWeights(weights) {
  const byId = weightArrayToObject(normalizeWeights(weights));
  return {
    usEquities: byId.usEquities + byId.internationalEquities + byId.realEstateReits,
    treasuryBonds: byId.treasuryBonds,
    treasuryBills: byId.treasuryBills,
    gold: byId.gold,
  };
}

/**
 * Compute portfolio performance inside one historical regime window using the
 * cited annual return series. Returns cumulative return, peak-to-trough max
 * drawdown within the window, and the worst single year.
 */
function regimeWindowMetrics(mappedWeights, firstYear, lastYear) {
  const startIndex = CITED_YEARS.indexOf(firstYear);
  const endIndex = CITED_YEARS.indexOf(lastYear);
  if (startIndex < 0 || endIndex < startIndex) {
    throw new RangeError(`regime window ${firstYear}-${lastYear} is outside the cited table`);
  }
  const ids = ['usEquities', 'treasuryBonds', 'treasuryBills', 'gold'];
  const annualReturns = [];
  for (let index = startIndex; index <= endIndex; index += 1) {
    let annualReturn = 0;
    for (const id of ids) {
      annualReturn += mappedWeights[id] * CITED_RETURNS[id][index];
    }
    annualReturns.push(annualReturn);
  }
  let wealth = 1;
  const wealthSeries = [1];
  for (const value of annualReturns) {
    wealth *= 1 + value;
    wealthSeries.push(wealth);
  }
  const cumulativeReturn = wealthSeries[wealthSeries.length - 1] - 1;
  const drawdown = maxDrawdown(wealthSeries).maxDrawdown;
  const worstYear = Math.min(...annualReturns);
  return { cumulativeReturn, maxDrawdown: drawdown, worstYear, annualReturns };
}

/**
 * Stress-test the current portfolio across every historical regime window and
 * compare against an equal-weight benchmark mapped onto the same four cited
 * series. All numbers come directly from the bundled CITED_RETURNS table.
 */
export function regimeStressTest(weights) {
  const mapped = stressTestWeights(weights);
  const equalMapped = stressTestWeights(ASSET_CLASSES.map(() => 1 / ASSET_CLASSES.length));
  const regimes = STRESS_REGIMES.map((regime) => {
    const portfolio = regimeWindowMetrics(mapped, regime.firstYear, regime.lastYear);
    const benchmark = regimeWindowMetrics(equalMapped, regime.firstYear, regime.lastYear);
    return {
      id: regime.id,
      name: regime.name,
      firstYear: regime.firstYear,
      lastYear: regime.lastYear,
      description: regime.description,
      portfolio: {
        cumulativeReturn: portfolio.cumulativeReturn,
        maxDrawdown: portfolio.maxDrawdown,
        worstYear: portfolio.worstYear,
      },
      benchmark: {
        cumulativeReturn: benchmark.cumulativeReturn,
        maxDrawdown: benchmark.maxDrawdown,
        worstYear: benchmark.worstYear,
      },
    };
  });
  return {
    regimes,
    mappedAllocation: mapped,
    basis: 'annual cited returns 1928-2025; international equities and REITs mapped to the S&P 500 series',
  };
}

// --- Zero-Backend Shareable Portfolio Link (v8) ---

const HASH_PARAM = 'weights';
const HASH_KEY_SEPARATOR = ':';
const HASH_ENTRY_SEPARATOR = ',';

// Slider rebalancing already produces percentages totaling 100 within floating
// point noise. Keep those exact numbers on both sides of a share link.
// Older links and callers can still supply arbitrary relative weights.
export function allocationPercentages(weights, assets = ASSET_CLASSES) {
  const values = toWeightArray(weights, assets);
  const total = values.reduce((sum, value) => sum + value, 0);
  if (Math.abs(total - 100) <= 1e-12) return values;
  return normalizeWeights(values, assets).map((weight) => weight * 100);
}

export function encodeWeightsToHash(weights, assets = ASSET_CLASSES) {
  const percentages = allocationPercentages(weights, assets);
  const entries = assets.map((asset, index) =>
    `${asset.id}${HASH_KEY_SEPARATOR}${percentages[index]}`,
  );
  return `#${HASH_PARAM}=${entries.join(HASH_ENTRY_SEPARATOR)}`;
}

/**
 * Decode a URL hash string back into a weights object keyed by asset ID.
 * Returns null for any malformed or hostile input: unknown keys, wrong value
 * counts, non-numeric values, negative values, or values that do not sum to a
 * positive total. The caller falls back to defaults on null.
 */
export function decodeWeightsFromHash(hash, assets = ASSET_CLASSES) {
  if (typeof hash !== 'string') return null;
  const trimmed = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!trimmed.startsWith(`${HASH_PARAM}=`)) return null;
  // Split on & first so extended hashes with a scenario param still parse.
  const payload = trimmed.slice(HASH_PARAM.length + 1).split('&')[0];
  if (payload.length === 0) return null;

  const entries = payload.split(HASH_ENTRY_SEPARATOR);
  if (entries.length !== assets.length) return null;

  const allowedIds = new Set(assets.map((asset) => asset.id));
  const result = {};
  let total = 0;

  for (const entry of entries) {
    const separatorIndex = entry.indexOf(HASH_KEY_SEPARATOR);
    if (separatorIndex <= 0) return null;
    const key = entry.slice(0, separatorIndex);
    const rawValue = entry.slice(separatorIndex + 1);
    if (!allowedIds.has(key)) return null;
    if (key in result) return null;
    const value = Number(rawValue);
    if (!Number.isFinite(value) || value < 0) return null;
    result[key] = value;
    total += value;
  }

  if (total <= 0) return null;
  return result;
}

// --- Shareable Scenario Link (v18) ---

const SCENARIO_HASH_PARAM = 'scenario';
const SCENARIO_KEYS = Object.freeze([
  ['iw', 'initialWealth', 0, 1e12, 0],
  ['mc', 'monthlyContribution', 0, 1e8, 0],
  ['g', 'goalAmount', 0, 1e12, 0],
  ['h', 'horizonYears', 5, 30, 0],
  ['inf', 'inflationRate', 0, 12, 1],
  ['fee', 'feeRate', 0, 0.1, 4],
  ['me', 'monthlyExpenses', 0, 1e8, 0],
  ['cs', 'cashSavings', 0, 1e12, 0],
  ['rt', 'riskTolerance', 1, 10, 0],
]);

/**
 * Encode scenario inputs into a compact URL hash fragment. Numeric values are
 * rounded to a fixed number of decimals per key so the round-trip is stable.
 * Returns the fragment without the leading & (caller appends it).
 */
export function encodeScenarioToHash(inputs) {
  if (!inputs || typeof inputs !== 'object') return '';
  const entries = [];
  for (const [shortKey, longKey, min, max, decimals] of SCENARIO_KEYS) {
    const raw = Number(inputs[longKey]);
    if (!Number.isFinite(raw)) continue;
    const clamped = Math.min(max, Math.max(min, raw));
    const rounded = Number(clamped.toFixed(decimals));
    entries.push(`${shortKey}${HASH_KEY_SEPARATOR}${rounded}`);
  }
  if (entries.length === 0) return '';
  return `${SCENARIO_HASH_PARAM}=${entries.join(HASH_ENTRY_SEPARATOR)}`;
}

/**
 * Decode a URL hash string back into a scenario inputs object. Returns null
 * when the hash carries no scenario param. Unknown keys, duplicate keys,
 * non-numeric values, and out-of-range values are rejected (null for the
 * whole payload) so a hostile link can never inject arbitrary state.
 * Missing keys fall back to the provided defaults.
 */
export function decodeScenarioFromHash(hash, defaults = {}) {
  if (typeof hash !== 'string') return null;
  const trimmed = hash.startsWith('#') ? hash.slice(1) : hash;
  const ampIndex = trimmed.indexOf('&');
  if (ampIndex === -1) return null;
  const rest = trimmed.slice(ampIndex + 1);
  if (!rest.startsWith(`${SCENARIO_HASH_PARAM}=`)) return null;
  const payload = rest.slice(SCENARIO_HASH_PARAM.length + 1).split('&')[0];
  if (payload.length === 0) return null;

  const allowed = new Map(SCENARIO_KEYS.map(([short, long, min, max]) => [short, { long, min, max }]));
  const result = { ...defaults };
  const seen = new Set();

  for (const entry of payload.split(HASH_ENTRY_SEPARATOR)) {
    const separatorIndex = entry.indexOf(HASH_KEY_SEPARATOR);
    if (separatorIndex <= 0) return null;
    const key = entry.slice(0, separatorIndex);
    const rawValue = entry.slice(separatorIndex + 1);
    const spec = allowed.get(key);
    if (!spec) return null;
    if (seen.has(key)) return null;
    seen.add(key);
    const value = Number(rawValue);
    if (!Number.isFinite(value)) return null;
    if (value < spec.min || value > spec.max) return null;
    result[spec.long] = value;
  }

  return result;
}

// Scenario inputs exist in three unit conventions. The DOM inputs, the
// presets, and the URL hash use display units: inflationRate is a percentage
// (2.5 means 2.5%) and feeRate is a decimal fraction (0.0003 means 0.03%).
// The engine (readInputs() output, the Monte Carlo model, the analyzers) uses
// decimal fractions for rates (inflationRate 0.025). The helpers below convert
// between the conventions at each boundary so the share-link pipeline
// round-trips every field exactly while the hash format stays in the display
// units a person reading the link sees.

/**
 * Convert display-unit DOM values into engine-unit inputs: inflationRate moves
 * from a percentage to a decimal fraction and every other field keeps its
 * value. Non-finite rates are left untouched so the engine's own validation
 * reports them.
 */
export function scenarioDomToEngineInputs(domValues) {
  if (!domValues || typeof domValues !== 'object') return {};
  const inputs = { ...domValues };
  if (Number.isFinite(inputs.inflationRate)) {
    inputs.inflationRate /= 100;
  }
  return inputs;
}

/**
 * Convert engine-unit inputs (readInputs() output) into the display units the
 * scenario hash stores: inflationRate moves from a decimal fraction back to a
 * percentage. Encoding engine units directly would clamp 0.025 into the
 * encoder's [0, 12] percentage range and round it to 0.0, silently dropping
 * the inflation assumption from every share link.
 */
export function scenarioEngineToHashUnits(inputs) {
  if (!inputs || typeof inputs !== 'object') return {};
  const hashUnits = { ...inputs };
  if (Number.isFinite(hashUnits.inflationRate)) {
    hashUnits.inflationRate *= 100;
  }
  return hashUnits;
}

/**
 * Map decoded hash values back to DOM input values. inflationRate and feeRate
 * keep their hash precision (a percentage and a decimal fraction); the
 * whole-unit fields are rounded to integers, matching what the DOM inputs
 * display and what readInputs() parses back. Non-finite values are skipped.
 */
export function scenarioHashToDomValues(scenario) {
  const domValues = {};
  if (!scenario || typeof scenario !== 'object') return domValues;
  for (const [, longKey] of SCENARIO_KEYS) {
    const value = scenario[longKey];
    if (!Number.isFinite(value)) continue;
    domValues[longKey] =
      longKey === 'inflationRate' || longKey === 'feeRate' ? value : Math.round(value);
  }
  return domValues;
}

// --- Fee-Drag & Rebalancing Policy Comparator (v9) ---

// Expense ratios compared in the v9 comparator: a 0.05% index ETF, a 0.75%
// active fund, and the user-configured fee from the scenario inputs.
export const INDEX_ETF_FEE_RATE = 0.0005;
export const ACTIVE_FUND_FEE_RATE = 0.0075;

// The comparator replays the same held-out window as the backtest: 1992 to
// 2025, every row taken from the bundled CITED_RETURNS table.
export const REBALANCE_WINDOW = Object.freeze({
  firstYear: BACKTEST_SETTINGS.firstHeldOutYear,
  lastYear: BACKTEST_SETTINGS.lastHeldOutYear,
});

const REBALANCE_IDS = Object.freeze(['usEquities', 'treasuryBonds', 'treasuryBills', 'gold']);

/**
 * Compare annual rebalancing against buy-and-hold drift on the cited annual
 * return series. The six-asset portfolio is mapped onto the four cited series
 * exactly like the regime stress test, so international equities and REITs
 * use the S&P 500 column. Annual rebalancing resets the weights to the target
 * mix every year; buy-and-hold lets each asset compound on its own so the
 * weights drift. Every number comes from CITED_RETURNS: terminal wealth,
 * CAGR, max drawdown, and the final equity weight drift are exact, with
 * nothing simulated or fabricated.
 */
export function compareRebalancingPolicies(weights, options = {}) {
  const {
    firstYear = REBALANCE_WINDOW.firstYear,
    lastYear = REBALANCE_WINDOW.lastYear,
  } = options;
  const startIndex = CITED_YEARS.indexOf(firstYear);
  const endIndex = CITED_YEARS.indexOf(lastYear);
  if (startIndex < 0 || endIndex < startIndex) {
    throw new RangeError(`rebalancing window ${firstYear}-${lastYear} is outside the cited table`);
  }
  const mapped = stressTestWeights(weights);
  const yearCount = endIndex - startIndex + 1;

  // Annual rebalancing: the portfolio return each year is the weighted sum of
  // the cited asset returns at the fixed target weights.
  const rebalancedWealth = [1];
  let rebalancedTotal = 1;
  for (let index = startIndex; index <= endIndex; index += 1) {
    let annualReturn = 0;
    for (const id of REBALANCE_IDS) {
      annualReturn += mapped[id] * CITED_RETURNS[id][index];
    }
    rebalancedTotal *= 1 + annualReturn;
    rebalancedWealth.push(rebalancedTotal);
  }

  // Buy and hold: each asset compounds on its own cited series and the weights
  // drift with relative performance. No rebalancing trades occur.
  const assetValues = REBALANCE_IDS.map((id) => mapped[id]);
  const buyAndHoldWealth = [1];
  for (let index = startIndex; index <= endIndex; index += 1) {
    for (let assetIndex = 0; assetIndex < REBALANCE_IDS.length; assetIndex += 1) {
      assetValues[assetIndex] *= 1 + CITED_RETURNS[REBALANCE_IDS[assetIndex]][index];
    }
    buyAndHoldWealth.push(assetValues.reduce((sum, value) => sum + value, 0));
  }
  const driftTotal = assetValues.reduce((sum, value) => sum + value, 0);
  const finalDriftWeights = Object.fromEntries(
    REBALANCE_IDS.map((id, assetIndex) => [id, assetValues[assetIndex] / driftTotal]),
  );

  const summarize = (series) => {
    const terminalWealth = series[series.length - 1];
    return {
      wealthSeries: series,
      terminalWealth,
      cagr: Math.pow(terminalWealth, 1 / yearCount) - 1,
      maxDrawdown: maxDrawdown(series).maxDrawdown,
    };
  };

  const initialEquityWeight = mapped.usEquities;
  const finalEquityWeight = finalDriftWeights.usEquities;
  return {
    firstYear,
    lastYear,
    yearCount,
    mappedAllocation: mapped,
    annualRebalanced: { ...summarize(rebalancedWealth), finalWeights: { ...mapped } },
    buyAndHold: { ...summarize(buyAndHoldWealth), finalWeights: finalDriftWeights },
    initialEquityWeight,
    finalEquityWeight,
    equityWeightDrift: finalEquityWeight - initialEquityWeight,
    basis: 'annual cited returns; international equities and REITs mapped to the S&P 500 series',
  };
}

/**
 * Project terminal wealth over a chosen horizon at a constant annual growth
 * rate with an annual expense ratio deducted from each year's return. The
 * additive fee convention matches the Monte Carlo engine (the fee is
 * subtracted from the period return). The result is exact and deterministic:
 * terminal = initialWealth * (1 + annualGrowthRate - annualFeeRate) ^ years.
 */
export function projectWealthWithFee({
  initialWealth = 10000,
  annualGrowthRate,
  years,
  annualFeeRate = 0,
} = {}) {
  assertFiniteNumber(initialWealth, 'initialWealth');
  assertFiniteNumber(annualGrowthRate, 'annualGrowthRate');
  assertFiniteNumber(years, 'years');
  assertFiniteNumber(annualFeeRate, 'annualFeeRate');
  if (initialWealth < 0) throw new RangeError('initialWealth cannot be negative');
  if (years < 0) throw new RangeError('years cannot be negative');
  if (annualFeeRate < 0) throw new RangeError('annualFeeRate cannot be negative');
  if (annualGrowthRate - annualFeeRate <= -1) {
    throw new RangeError('net annual growth must stay above -100%');
  }
  const terminalWealth = initialWealth * Math.pow(1 + annualGrowthRate - annualFeeRate, years);
  return { initialWealth, annualGrowthRate, years, annualFeeRate, terminalWealth };
}

/**
 * Compounded expense-ratio fee drag over a chosen horizon. Each fee rate is
 * projected against the same zero-fee baseline, so the drag in dollars and
 * the share of ending wealth consumed are exact. Duplicate fee rates are
 * collapsed, keeping first-seen order. Higher fees strictly lower terminal
 * wealth whenever the net growth factor is positive and the horizon is
 * positive.
 */
export function compareExpenseRatioDrag({
  initialWealth = 10000,
  annualGrowthRate,
  years,
  feeRates = [INDEX_ETF_FEE_RATE, ACTIVE_FUND_FEE_RATE],
} = {}) {
  if (!Array.isArray(feeRates) || feeRates.length === 0) {
    throw new RangeError('feeRates must be a non-empty array');
  }
  const uniqueRates = [...new Set(feeRates)];
  for (const rate of uniqueRates) {
    assertFiniteNumber(rate, 'feeRate');
    if (rate < 0) throw new RangeError('fee rates cannot be negative');
  }
  const baseline = projectWealthWithFee({ initialWealth, annualGrowthRate, years, annualFeeRate: 0 });
  const outcomes = uniqueRates.map((rate) => {
    const projected = projectWealthWithFee({
      initialWealth,
      annualGrowthRate,
      years,
      annualFeeRate: rate,
    });
    const feeDragDollars = baseline.terminalWealth - projected.terminalWealth;
    return {
      annualFeeRate: rate,
      terminalWealth: projected.terminalWealth,
      feeDragDollars,
      percentOfEndingWealth:
        baseline.terminalWealth === 0 ? 0 : feeDragDollars / baseline.terminalWealth,
    };
  });
  return {
    initialWealth,
    annualGrowthRate,
    years,
    baselineTerminalWealth: baseline.terminalWealth,
    outcomes,
  };
}
