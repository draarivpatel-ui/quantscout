/**
 * QuantScout regime-conditional correlation and diversification breakdown (v11).
 *
 * Every number in this module is computed deterministically from the bundled
 * CITED_RETURNS table (1928-2025). Nothing is simulated, sampled, or
 * fabricated. The four cited series (US equities, Treasury bonds, T-bills,
 * gold) are used directly. The user's six-asset portfolio is mapped onto
 * those four series exactly like the regime stress test and withdrawal
 * simulator, so international equities and REITs use the S&P 500 column.
 *
 * The central lesson: correlations tend to rise in crises, so diversification
 * that looks strong in calm markets can collapse when it is needed most.
 *
 * This is a historical analysis for education only. It is not financial
 * advice, a recommendation, or a prediction of future results.
 */

import {
  CITED_RETURNS,
  CITED_YEARS,
  stressTestWeights,
} from './quant.js';

// The four asset series present in the cited table, in display order.
export const CORRELATION_ASSET_IDS = Object.freeze([
  'usEquities',
  'treasuryBonds',
  'treasuryBills',
  'gold',
]);

export const CORRELATION_ASSET_LABELS = Object.freeze({
  usEquities: 'US Eq',
  treasuryBonds: 'Bonds',
  treasuryBills: 'T-Bills',
  gold: 'Gold',
});

// Regime thresholds applied to the S&P 500 (usEquities) annual return.
export const CALM_THRESHOLD = 0; // S&P 500 >= 0%
export const STRESS_THRESHOLD = -0.10; // S&P 500 < -10%

/**
 * Partition the cited years into calm and stress regimes by the S&P 500
 * annual return. Calm years have S&P 500 >= 0%. Stress years have
 * S&P 500 < -10%. Years in between (-10% <= r < 0%) belong to neither
 * regime and are excluded from both matrices.
 */
export function partitionRegimeYears() {
  const calmIndices = [];
  const stressIndices = [];
  const calmYears = [];
  const stressYears = [];
  for (let index = 0; index < CITED_YEARS.length; index += 1) {
    const spReturn = CITED_RETURNS.usEquities[index];
    if (spReturn >= CALM_THRESHOLD) {
      calmIndices.push(index);
      calmYears.push(CITED_YEARS[index]);
    }
    if (spReturn < STRESS_THRESHOLD) {
      stressIndices.push(index);
      stressYears.push(CITED_YEARS[index]);
    }
  }
  return {
    calmIndices,
    stressIndices,
    calmYears,
    stressYears,
    calmCount: calmIndices.length,
    stressCount: stressIndices.length,
    totalYears: CITED_YEARS.length,
  };
}

/**
 * Pearson product-moment correlation between two equal-length series.
 * Returns exactly 1 when a series is correlated with itself and stays
 * within [-1, 1] by construction. Throws on zero variance.
 */
export function pearsonCorrelation(xs, ys) {
  if (!Array.isArray(xs) || !Array.isArray(ys)) {
    throw new TypeError('pearsonCorrelation requires two arrays');
  }
  if (xs.length !== ys.length) {
    throw new RangeError('pearsonCorrelation series must have equal lengths');
  }
  const n = xs.length;
  if (n < 2) {
    throw new RangeError('pearsonCorrelation needs at least two observations');
  }
  let sumX = 0;
  let sumY = 0;
  for (let index = 0; index < n; index += 1) {
    if (!Number.isFinite(xs[index]) || !Number.isFinite(ys[index])) {
      throw new TypeError('pearsonCorrelation values must be finite numbers');
    }
    sumX += xs[index];
    sumY += ys[index];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let covXY = 0;
  let varX = 0;
  let varY = 0;
  for (let index = 0; index < n; index += 1) {
    const dx = xs[index] - meanX;
    const dy = ys[index] - meanY;
    covXY += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }
  if (varX <= 0 || varY <= 0) {
    throw new RangeError('pearsonCorrelation is undefined for a zero-variance series');
  }
  const rho = covXY / Math.sqrt(varX * varY);
  // Clamp to [-1, 1] to guard against floating-point drift at the boundary.
  return Math.max(-1, Math.min(1, rho));
}

/**
 * Build a full pairwise Pearson correlation matrix for the four cited
 * series over a given set of year indices. The result is symmetric with
 * exact 1.0 on the diagonal.
 */
export function correlationMatrixForIndices(indices) {
  if (!Array.isArray(indices) || indices.length < 2) {
    throw new RangeError('correlation matrix needs at least two year indices');
  }
  const ids = CORRELATION_ASSET_IDS;
  const size = ids.length;
  const series = ids.map((id) => indices.map((index) => CITED_RETURNS[id][index]));
  const matrix = Array.from({ length: size }, () => Array(size).fill(0));
  for (let row = 0; row < size; row += 1) {
    for (let column = row; column < size; column += 1) {
      const rho = row === column ? 1 : pearsonCorrelation(series[row], series[column]);
      matrix[row][column] = rho;
      matrix[column][row] = rho;
    }
  }
  return matrix;
}

/**
 * Element-wise difference between two square matrices of equal dimension:
 * result[i][j] = stress[i][j] - calm[i][j].
 */
export function correlationShiftMatrix(stressMatrix, calmMatrix) {
  if (stressMatrix.length !== calmMatrix.length) {
    throw new RangeError('shift matrices must have equal dimensions');
  }
  return stressMatrix.map((row, rowIndex) => {
    if (row.length !== calmMatrix[rowIndex].length) {
      throw new RangeError('shift matrices must be square and equal in size');
    }
    return row.map((value, columnIndex) => value - calmMatrix[rowIndex][columnIndex]);
  });
}

/**
 * Quadratic form w^T R w for a weight vector w and correlation matrix R.
 * Used for the effective number of independent bets.
 */
export function quadraticForm(weights, matrix) {
  const n = weights.length;
  if (matrix.length !== n || matrix.some((row) => row.length !== n)) {
    throw new RangeError('quadraticForm matrix must be square and match weights');
  }
  let total = 0;
  for (let row = 0; row < n; row += 1) {
    for (let column = 0; column < n; column += 1) {
      total += weights[row] * weights[column] * matrix[row][column];
    }
  }
  return total;
}

/**
 * Effective number of independent bets: N_eff = 1 / (w^T R w).
 * When all correlations are zero this equals 1 / sum(w_i^2); when all
 * correlations are one it equals 1. Higher N_eff means more diversification.
 */
export function effectiveIndependentBets(weights, correlationMatrix) {
  const form = quadraticForm(weights, correlationMatrix);
  if (form <= 0) {
    throw new RangeError('w^T R w must be positive for a long-only portfolio');
  }
  return 1 / form;
}

/**
 * Diversification ratio: the weighted-average individual volatility divided
 * by the portfolio volatility implied by the correlation matrix and the
 * per-asset volatilities computed from the same return window.
 *
 * DR = (w^T sigma) / sqrt(w^T Sigma w)  where Sigma_ij = rho_ij * sigma_i * sigma_j.
 *
 * DR >= 1 always; DR = 1 only when every pair is perfectly correlated.
 */
export function diversificationRatio(weights, correlationMatrix, volatilities) {
  const n = weights.length;
  if (correlationMatrix.length !== n || volatilities.length !== n) {
    throw new RangeError('diversificationRatio dimensions must match weights');
  }
  let weightedAvgVol = 0;
  for (let index = 0; index < n; index += 1) {
    weightedAvgVol += weights[index] * volatilities[index];
  }
  // Build the covariance matrix from correlations and volatilities.
  let portfolioVariance = 0;
  for (let row = 0; row < n; row += 1) {
    for (let column = 0; column < n; column += 1) {
      portfolioVariance +=
        weights[row] * weights[column] *
        correlationMatrix[row][column] * volatilities[row] * volatilities[column];
    }
  }
  const portfolioVol = Math.sqrt(Math.max(0, portfolioVariance));
  if (portfolioVol <= 0) {
    throw new RangeError('portfolio volatility must be positive');
  }
  return weightedAvgVol / portfolioVol;
}

/**
 * Sample standard deviation of a return series (N-1 denominator).
 */
export function sampleStdDev(values) {
  const n = values.length;
  if (n < 2) {
    throw new RangeError('sampleStdDev needs at least two values');
  }
  const mean = values.reduce((sum, value) => sum + value, 0) / n;
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (n - 1);
  return Math.sqrt(variance);
}

/**
 * Per-asset sample volatilities over a given set of year indices.
 */
export function volatilitiesForIndices(indices) {
  return CORRELATION_ASSET_IDS.map((id) =>
    sampleStdDev(indices.map((index) => CITED_RETURNS[id][index])),
  );
}

/**
 * Map the user's six-asset weights onto the four cited series and normalize
 * to sum to one. International equities and REITs fold into US equities,
 * matching every other historical module in the app.
 */
export function mappedCorrelationWeights(weights) {
  const mapped = stressTestWeights(weights);
  const raw = CORRELATION_ASSET_IDS.map((id) => mapped[id]);
  const total = raw.reduce((sum, value) => sum + value, 0);
  if (total <= 0) {
    return raw.map(() => 1 / raw.length);
  }
  return raw.map((value) => value / total);
}

/**
 * Full regime-conditional correlation and diversification breakdown for the
 * user's active portfolio. Computes three matrices (full sample, calm,
 * stress), the shift matrix, and the effective number of independent bets
 * plus diversification ratio in each regime.
 */
export function regimeCorrelationBreakdown(weights) {
  const partition = partitionRegimeYears();
  const allIndices = CITED_YEARS.map((_, index) => index);

  const fullMatrix = correlationMatrixForIndices(allIndices);
  const calmMatrix = correlationMatrixForIndices(partition.calmIndices);
  const stressMatrix = correlationMatrixForIndices(partition.stressIndices);
  const shiftMatrix = correlationShiftMatrix(stressMatrix, calmMatrix);

  const mappedWeights = mappedCorrelationWeights(weights);

  const fullVols = volatilitiesForIndices(allIndices);
  const calmVols = volatilitiesForIndices(partition.calmIndices);
  const stressVols = volatilitiesForIndices(partition.stressIndices);

  const fullNEff = effectiveIndependentBets(mappedWeights, fullMatrix);
  const calmNEff = effectiveIndependentBets(mappedWeights, calmMatrix);
  const stressNEff = effectiveIndependentBets(mappedWeights, stressMatrix);

  const fullDR = diversificationRatio(mappedWeights, fullMatrix, fullVols);
  const calmDR = diversificationRatio(mappedWeights, calmMatrix, calmVols);
  const stressDR = diversificationRatio(mappedWeights, stressMatrix, stressVols);

  return {
    assetIds: CORRELATION_ASSET_IDS,
    assetLabels: CORRELATION_ASSET_LABELS,
    partition: {
      calmCount: partition.calmCount,
      stressCount: partition.stressCount,
      totalYears: partition.totalYears,
      calmYears: partition.calmYears,
      stressYears: partition.stressYears,
      calmThreshold: CALM_THRESHOLD,
      stressThreshold: STRESS_THRESHOLD,
    },
    matrices: {
      full: fullMatrix,
      calm: calmMatrix,
      stress: stressMatrix,
      shift: shiftMatrix,
    },
    mappedWeights,
    diversification: {
      full: { nEff: fullNEff, ratio: fullDR },
      calm: { nEff: calmNEff, ratio: calmDR },
      stress: { nEff: stressNEff, ratio: stressDR },
      nEffShift: stressNEff - calmNEff,
      ratioShift: stressDR - calmDR,
    },
    basis: 'annual cited returns 1928-2025; international equities and REITs mapped to the S&P 500 series; calm = S&P 500 >= 0%, stress = S&P 500 < -10%',
  };
}

/**
 * Build OWASP-safe CSV rows for all three correlation matrices plus the
 * shift matrix and the diversification metrics. Negative correlations are
 * preserved as real numbers (csvCell only quotes formula-trigger strings,
 * never finite numbers).
 */
export function buildRegimeCorrelationCsvRows(breakdown, csvCellFn) {
  const { assetIds, assetLabels, matrices, partition, diversification } = breakdown;
  const header = ['Pair', ...assetIds.map((id) => assetLabels[id])];
  const rows = [
    ['QuantScout regime-conditional correlation breakdown'],
    ['Basis', breakdown.basis],
    ['Calm years (S&P 500 >= 0%)', partition.calmCount],
    ['Stress years (S&P 500 < -10%)', partition.stressCount],
    ['Total cited years', partition.totalYears],
    [],
    ['Full-sample correlation matrix (1928-2025)'],
    header,
  ];
  assetIds.forEach((id, row) => {
    rows.push([assetLabels[id], ...matrices.full[row].map((v) => Number(v.toFixed(6)))]);
  });
  rows.push(
    [],
    [`Calm-regime correlation matrix (N=${partition.calmCount})`],
    header,
  );
  assetIds.forEach((id, row) => {
    rows.push([assetLabels[id], ...matrices.calm[row].map((v) => Number(v.toFixed(6)))]);
  });
  rows.push(
    [],
    [`Stress-regime correlation matrix (N=${partition.stressCount})`],
    header,
  );
  assetIds.forEach((id, row) => {
    rows.push([assetLabels[id], ...matrices.stress[row].map((v) => Number(v.toFixed(6)))]);
  });
  rows.push(
    [],
    ['Correlation shift matrix (stress - calm)'],
    header,
  );
  assetIds.forEach((id, row) => {
    rows.push([assetLabels[id], ...matrices.shift[row].map((v) => Number(v.toFixed(6)))]);
  });
  rows.push(
    [],
    ['Diversification metrics', 'Calm', 'Stress', 'Shift (stress - calm)'],
    ['Effective independent bets (N_eff)', Number(diversification.calm.nEff.toFixed(4)), Number(diversification.stress.nEff.toFixed(4)), Number(diversification.nEffShift.toFixed(4))],
    ['Diversification ratio', Number(diversification.calm.ratio.toFixed(4)), Number(diversification.stress.ratio.toFixed(4)), Number(diversification.ratioShift.toFixed(4))],
  );
  return rows;
}
