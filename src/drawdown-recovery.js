/**
 * QuantScout historical crisis drawdown and recovery-time underwater analyzer (v12).
 *
 * Every number in this module is computed deterministically from the bundled
 * CITED_RETURNS table (1928-2025). Nothing is simulated, sampled, or
 * fabricated. The six-asset portfolio is mapped onto the four cited series
 * exactly like the regime stress test, withdrawal simulator, rebalancing
 * comparator, and regime correlation matrix, so international equities and
 * REITs use the S&P 500 column.
 *
 * The analyzer computes peak-to-trough maximum drawdown, underwater duration
 * (years to regain the prior high-water mark), and the top worst historical
 * crisis episodes directly from the data, for both annual-rebalanced and
 * buy-and-hold-drift policies side by side.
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
export const DRAWDOWN_ASSET_IDS = Object.freeze([
  'usEquities',
  'treasuryBonds',
  'treasuryBills',
  'gold',
]);

export const DRAWDOWN_ASSET_LABELS = Object.freeze({
  usEquities: 'US Eq',
  treasuryBonds: 'Bonds',
  treasuryBills: 'T-Bills',
  gold: 'Gold',
});

// Number of worst crisis episodes surfaced in the panel.
export const TOP_EPISODE_COUNT = 4;

/**
 * Build the annual-rebalanced portfolio wealth series over the full cited
 * history. Each year the portfolio return is the weighted sum of the four
 * cited series at the fixed target weights, and wealth compounds from 1.
 *
 * Returns { wealth, years } where wealth[0] = 1 at the start of the first
 * cited year and wealth[i] is the value at the end of CITED_YEARS[i - 1].
 * The years array aligns with wealth: years[0] is the year before the first
 * cited year (the starting high-water mark) and years[i] = CITED_YEARS[i - 1].
 */
export function buildRebalancedWealthSeries(mappedWeights) {
  const wealth = [1];
  const years = [CITED_YEARS[0] - 1];
  let total = 1;
  for (let index = 0; index < CITED_YEARS.length; index += 1) {
    let annualReturn = 0;
    for (const id of DRAWDOWN_ASSET_IDS) {
      annualReturn += mappedWeights[id] * CITED_RETURNS[id][index];
    }
    total *= 1 + annualReturn;
    wealth.push(total);
    years.push(CITED_YEARS[index]);
  }
  return { wealth, years };
}

/**
 * Build the buy-and-hold-drift portfolio wealth series over the full cited
 * history. Each asset compounds on its own cited series and the weights
 * drift with relative performance. No rebalancing trades occur.
 *
 * Returns { wealth, years } with the same alignment as
 * buildRebalancedWealthSeries.
 */
export function buildBuyAndHoldWealthSeries(mappedWeights) {
  const assetValues = DRAWDOWN_ASSET_IDS.map((id) => mappedWeights[id]);
  const wealth = [1];
  const years = [CITED_YEARS[0] - 1];
  for (let index = 0; index < CITED_YEARS.length; index += 1) {
    for (let assetIndex = 0; assetIndex < DRAWDOWN_ASSET_IDS.length; assetIndex += 1) {
      assetValues[assetIndex] *= 1 + CITED_RETURNS[DRAWDOWN_ASSET_IDS[assetIndex]][index];
    }
    wealth.push(assetValues.reduce((sum, value) => sum + value, 0));
    years.push(CITED_YEARS[index]);
  }
  return { wealth, years };
}

/**
 * Compute the underwater drawdown percentage at each point of a wealth
 * series: (runningPeak - value) / runningPeak, always in [0, 1]. A value of
 * 0 means the series is at its high-water mark; larger values mean deeper
 * underwater.
 */
export function computeUnderwaterSeries(wealthSeries) {
  const underwater = [0];
  let peak = wealthSeries[0];
  for (let index = 1; index < wealthSeries.length; index += 1) {
    const value = wealthSeries[index];
    if (value > peak) peak = value;
    underwater.push(peak > 0 ? (peak - value) / peak : 0);
  }
  return underwater;
}

/**
 * Scan a wealth series for every underwater episode: a period that begins
 * when wealth drops below its running high-water mark and ends when wealth
 * regains that mark. For each episode, returns the peak year, trough year,
 * recovery year (null if still underwater at the end of the series), the
 * maximum peak-to-trough drawdown within the episode, and the underwater
 * duration in years (recovery index minus peak index).
 */
export function computeUnderwaterEpisodes(wealthSeries, yearLabels) {
  const episodes = [];
  let peakValue = wealthSeries[0];
  let peakIndex = 0;
  let inDrawdown = false;
  let episodePeakIndex = 0;
  let episodeTroughIndex = 0;
  let episodeMaxDrawdown = 0;

  for (let index = 1; index < wealthSeries.length; index += 1) {
    const value = wealthSeries[index];
    if (value >= peakValue) {
      if (inDrawdown) {
        episodes.push({
          peakIndex: episodePeakIndex,
          peakYear: yearLabels[episodePeakIndex],
          troughIndex: episodeTroughIndex,
          troughYear: yearLabels[episodeTroughIndex],
          recoveryIndex: index,
          recoveryYear: yearLabels[index],
          maxDrawdown: episodeMaxDrawdown,
          underwaterYears: index - episodePeakIndex,
          ongoing: false,
        });
        inDrawdown = false;
      }
      peakValue = value;
      peakIndex = index;
    } else if (peakValue > 0) {
      const drawdown = (peakValue - value) / peakValue;
      if (!inDrawdown) {
        inDrawdown = true;
        episodePeakIndex = peakIndex;
        episodeTroughIndex = index;
        episodeMaxDrawdown = drawdown;
      } else if (drawdown > episodeMaxDrawdown) {
        episodeMaxDrawdown = drawdown;
        episodeTroughIndex = index;
      }
    }
  }

  if (inDrawdown) {
    episodes.push({
      peakIndex: episodePeakIndex,
      peakYear: yearLabels[episodePeakIndex],
      troughIndex: episodeTroughIndex,
      troughYear: yearLabels[episodeTroughIndex],
      recoveryIndex: null,
      recoveryYear: null,
      maxDrawdown: episodeMaxDrawdown,
      underwaterYears: wealthSeries.length - 1 - episodePeakIndex,
      ongoing: true,
    });
  }

  return episodes;
}

/**
 * Return the top N worst underwater episodes by maximum drawdown, sorted
 * descending. Ties break toward the earlier peak year for determinism.
 */
export function topWorstEpisodes(episodes, count = TOP_EPISODE_COUNT) {
  return [...episodes]
    .sort((left, right) => {
      if (right.maxDrawdown !== left.maxDrawdown) {
        return right.maxDrawdown - left.maxDrawdown;
      }
      return left.peakIndex - right.peakIndex;
    })
    .slice(0, count);
}

/**
 * Summarize a single policy wealth series: overall maximum drawdown, the
 * longest underwater duration in years, the number of distinct underwater
 * episodes, and the full underwater percentage series for charting.
 */
export function summarizePolicy(wealthSeries, yearLabels) {
  const underwater = computeUnderwaterSeries(wealthSeries);
  const episodes = computeUnderwaterEpisodes(wealthSeries, yearLabels);
  let maxDrawdown = 0;
  let maxDrawdownPeakYear = yearLabels[0];
  let maxDrawdownTroughYear = yearLabels[0];
  let longestUnderwaterYears = 0;
  let longestUnderwaterPeakYear = yearLabels[0];

  for (const episode of episodes) {
    if (episode.maxDrawdown > maxDrawdown) {
      maxDrawdown = episode.maxDrawdown;
      maxDrawdownPeakYear = episode.peakYear;
      maxDrawdownTroughYear = episode.troughYear;
    }
    if (episode.underwaterYears > longestUnderwaterYears) {
      longestUnderwaterYears = episode.underwaterYears;
      longestUnderwaterPeakYear = episode.peakYear;
    }
  }

  return {
    wealthSeries,
    yearLabels,
    underwaterSeries: underwater,
    episodes,
    episodeCount: episodes.length,
    maxDrawdown,
    maxDrawdownPeakYear,
    maxDrawdownTroughYear,
    longestUnderwaterYears,
    longestUnderwaterPeakYear,
    terminalWealth: wealthSeries[wealthSeries.length - 1],
  };
}

/**
 * Full drawdown and recovery-time analysis for the user's active portfolio.
 * Computes the annual-rebalanced and buy-and-hold-drift wealth series over
 * the full cited 1928-2025 history, then derives underwater episodes, top
 * worst crises, and side-by-side policy comparison for each.
 */
export function drawdownRecoveryAnalysis(weights) {
  const mapped = stressTestWeights(weights);
  const rebalancedRaw = buildRebalancedWealthSeries(mapped);
  const buyAndHoldRaw = buildBuyAndHoldWealthSeries(mapped);

  const rebalanced = summarizePolicy(rebalancedRaw.wealth, rebalancedRaw.years);
  const buyAndHold = summarizePolicy(buyAndHoldRaw.wealth, buyAndHoldRaw.years);

  const rebalancedTop = topWorstEpisodes(rebalanced.episodes);
  const buyAndHoldTop = topWorstEpisodes(buyAndHold.episodes);

  return {
    mappedAllocation: mapped,
    firstYear: CITED_YEARS[0],
    lastYear: CITED_YEARS[CITED_YEARS.length - 1],
    yearCount: CITED_YEARS.length,
    rebalanced,
    buyAndHold,
    rebalancedTopEpisodes: rebalancedTop,
    buyAndHoldTopEpisodes: buyAndHoldTop,
    basis: 'annual cited returns 1928-2025; international equities and REITs mapped to the S&P 500 series; annual rebalancing resets weights each year, buy-and-hold lets weights drift',
  };
}

/**
 * Build OWASP-safe CSV rows for the drawdown and recovery analysis. All
 * numeric cells pass through csvCell unchanged; any text cell beginning with
 * a formula-trigger character is neutralized by csvCell.
 */
export function buildDrawdownRecoveryCsvRows(analysis, csvCellFn) {
  const rows = [
    ['QuantScout historical crisis drawdown and recovery-time underwater analyzer'],
    ['Basis', analysis.basis],
    ['Window', `${analysis.firstYear} to ${analysis.lastYear}`, `${analysis.yearCount} cited years`],
    [],
    ['Policy comparison', 'Max drawdown', 'Peak year', 'Trough year', 'Longest underwater (years)', 'Longest underwater peak year', 'Episode count', 'Terminal wealth (growth of $1)'],
    [
      'Annual rebalanced',
      Number(analysis.rebalanced.maxDrawdown.toFixed(6)),
      analysis.rebalanced.maxDrawdownPeakYear,
      analysis.rebalanced.maxDrawdownTroughYear,
      analysis.rebalanced.longestUnderwaterYears,
      analysis.rebalanced.longestUnderwaterPeakYear,
      analysis.rebalanced.episodeCount,
      Number(analysis.rebalanced.terminalWealth.toFixed(6)),
    ],
    [
      'Buy-and-hold drift',
      Number(analysis.buyAndHold.maxDrawdown.toFixed(6)),
      analysis.buyAndHold.maxDrawdownPeakYear,
      analysis.buyAndHold.maxDrawdownTroughYear,
      analysis.buyAndHold.longestUnderwaterYears,
      analysis.buyAndHold.longestUnderwaterPeakYear,
      analysis.buyAndHold.episodeCount,
      Number(analysis.buyAndHold.terminalWealth.toFixed(6)),
    ],
    [],
    ['Top worst episodes (annual rebalanced)', 'Peak year', 'Trough year', 'Recovery year', 'Max drawdown', 'Underwater years', 'Ongoing'],
  ];
  for (const episode of analysis.rebalancedTopEpisodes) {
    rows.push([
      `Episode peaking ${episode.peakYear}`,
      episode.peakYear,
      episode.troughYear,
      episode.recoveryYear ?? 'not recovered',
      Number(episode.maxDrawdown.toFixed(6)),
      episode.underwaterYears,
      episode.ongoing ? 'yes' : 'no',
    ]);
  }
  rows.push(
    [],
    ['Top worst episodes (buy-and-hold drift)', 'Peak year', 'Trough year', 'Recovery year', 'Max drawdown', 'Underwater years', 'Ongoing'],
  );
  for (const episode of analysis.buyAndHoldTopEpisodes) {
    rows.push([
      `Episode peaking ${episode.peakYear}`,
      episode.peakYear,
      episode.troughYear,
      episode.recoveryYear ?? 'not recovered',
      Number(episode.maxDrawdown.toFixed(6)),
      episode.underwaterYears,
      episode.ongoing ? 'yes' : 'no',
    ]);
  }
  return rows;
}
