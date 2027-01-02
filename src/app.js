import {
  ACTIVE_FUND_FEE_RATE,
  ASSET_CLASSES,
  BACKTEST_SETTINGS,
  DATA_SOURCE,
  EDUCATIONAL_DISCLAIMER,
  HISTORICAL_YEARS,
  INDEX_ETF_FEE_RATE,
  LOW_INDEX_FEE_RATE,
  HIGH_ACTIVE_FEE_RATE,
  allocationPercentages,
  analyzeDecisionProfile,
  buildCovarianceMatrix,
  buildCsvRows,
  citedReturnSummary,
  compareExpenseRatioDrag,
  compareRebalancingPolicies,
  conditionalValueAtRisk,
  createMonteCarloSimulation,
  csvCell,
  decodeWeightsFromHash,
  decodeScenarioFromHash,
  efficientFrontier,
  encodeWeightsToHash,
  encodeScenarioToHash,
  feeDragFromSimulation,
  historicalPortfolioReturns,
  historicalValueAtRisk,
  maxDrawdown,
  normalizeWeights,
  parametricConditionalValueAtRisk,
  parametricSortinoRatio,
  parametricValueAtRisk,
  portfolioExpectedReturn,
  portfolioVolatility,
  regimeStressTest,
  runHeldOutBacktest,
  runRidgeWalkForward,
  scenarioDomToEngineInputs,
  scenarioEngineToHashUnits,
  scenarioHashToDomValues,
  sharpeRatio,
  toCsv,
} from './quant.js';
import { runMonteCarloSimulationBatches, yieldToMainThread } from './monte-carlo-async.js';
import {
  DEFAULT_WITHDRAWAL_RATE,
  WITHDRAWAL_RATES,
  compareWithdrawalRates,
  simulateWithdrawalCohorts,
} from './withdrawal.js';
import {
  buildRegimeCorrelationCsvRows,
  regimeCorrelationBreakdown,
} from './regime-correlation.js';
import {
  buildDrawdownRecoveryCsvRows,
  drawdownRecoveryAnalysis,
} from './drawdown-recovery.js';
import {
  ROLLING_HORIZONS,
  buildRollingWindowsCsvRows,
  rollingWindowAnalysis,
} from './rolling-windows.js';
import {
  SEQUENCE_COHORTS,
  SEQUENCE_DEFAULT_RATE,
  SEQUENCE_MAX_RATE,
  SEQUENCE_MAX_YEARS,
  SEQUENCE_STARTING_BALANCE,
  buildSequenceCohortCsvRows,
  cohortWindowYears,
  sequenceCohortAnalysis,
  simulateSequenceCohort,
} from './sequence-cohorts.js';

const MONTE_CARLO_SEED = 20270110;
const MONTE_CARLO_PATHS = 1000;

const DEFAULT_ALLOCATION = {
  usEquities: 32,
  internationalEquities: 16,
  treasuryBonds: 24,
  treasuryBills: 10,
  gold: 8,
  realEstateReits: 10,
};

const PRESETS = [
  {
    id: 'first-paycheck',
    name: 'First Paycheck Builder',
    description: 'Long horizon, growth-heavy, low-fee starter scenario',
    allocation: {
      usEquities: 38,
      internationalEquities: 17,
      treasuryBonds: 18,
      treasuryBills: 12,
      gold: 5,
      realEstateReits: 10,
    },
    inputs: {
      initialWealth: 2500,
      monthlyContribution: 250,
      goalAmount: 250000,
      horizonYears: 30,
      inflationRate: 2.5,
      feeRate: 0.0003,
      monthlyExpenses: 1800,
      cashSavings: 3600,
      riskTolerance: 8,
    },
  },
  {
    id: 'college-goal',
    name: 'College Goal Saver',
    description: 'Shorter deadline with a larger cash and bond buffer',
    allocation: {
      usEquities: 20,
      internationalEquities: 8,
      treasuryBonds: 32,
      treasuryBills: 30,
      gold: 4,
      realEstateReits: 6,
    },
    inputs: {
      initialWealth: 8000,
      monthlyContribution: 150,
      goalAmount: 24000,
      horizonYears: 6,
      inflationRate: 2.5,
      feeRate: 0.0003,
      monthlyExpenses: 1200,
      cashSavings: 5000,
      riskTolerance: 3,
    },
  },
  {
    id: 'balanced-builder',
    name: 'Balanced Builder',
    description: 'Diversified middle path for learning tradeoffs',
    allocation: DEFAULT_ALLOCATION,
    inputs: {
      initialWealth: 10000,
      monthlyContribution: 250,
      goalAmount: 150000,
      horizonYears: 20,
      inflationRate: 2.5,
      feeRate: 0.0003,
      monthlyExpenses: 2200,
      cashSavings: 6000,
      riskTolerance: 5,
    },
  },
  {
    id: 'cautious-starter',
    name: 'Cautious Starter',
    description: 'Capital-preservation tilt with a visible opportunity cost',
    allocation: {
      usEquities: 15,
      internationalEquities: 6,
      treasuryBonds: 35,
      treasuryBills: 35,
      gold: 5,
      realEstateReits: 4,
    },
    inputs: {
      initialWealth: 5000,
      monthlyContribution: 125,
      goalAmount: 45000,
      horizonYears: 10,
      inflationRate: 2.5,
      feeRate: 0.0003,
      monthlyExpenses: 1600,
      cashSavings: 9000,
      riskTolerance: 2,
    },
  },
];

const REGIME_CORRELATION_VIEWS = Object.freeze(['calm', 'stress', 'shift']);
const DRAWDOWN_VIEWS = Object.freeze(['curve', 'episodes', 'compare']);

const ROLLING_WINDOW_VIEWS = Object.freeze([5, 10, 20, 30]);

const state = {
  allocation: { ...DEFAULT_ALLOCATION },
  selectedPreset: 'balanced-builder',
  withdrawalRate: DEFAULT_WITHDRAWAL_RATE,
  regimeCorrelationView: 'calm',
  drawdownView: 'curve',
  rollingWindowsView: 20,
  latestRegimeCorrelation: null,
  latestDrawdownAnalysis: null,
  latestRollingWindowAnalysis: null,
  cohortStartYear: SEQUENCE_COHORTS[0].startYear,
  cohortRate: SEQUENCE_DEFAULT_RATE,
  latestWeights: null,
  latestCohortAnalysis: null,
  moveCohortCursor: null,
  renderTimer: null,
  renderController: null,
  renderVersion: 0,
  latestReport: null,
  pendingExport: null,
  lastInputSignature: null,
};

const elements = {
  themeToggle: document.querySelector('#themeToggle'),
  themeToggleLabel: document.querySelector('#themeToggleLabel'),
  calculationStatus: document.querySelector('#calculationStatus'),
  presetButtons: document.querySelector('#presetButtons'),
  allocationSliders: document.querySelector('#allocationSliders'),
  allocationTotal: document.querySelector('#allocationTotal'),
  riskTolerance: document.querySelector('#riskTolerance'),
  riskToleranceOutput: document.querySelector('#riskToleranceOutput'),
  frontierChart: document.querySelector('#frontierChart'),
  monteCarloChart: document.querySelector('#monteCarloChart'),
  monteCarloSummary: document.querySelector('#monteCarloSummary'),
  feeComparison: document.querySelector('#feeComparison'),
  backtestResults: document.querySelector('#backtestResults'),
  assumptionNote: document.querySelector('#assumptionNote'),
  assistantSummary: document.querySelector('#assistantSummary'),
  insightList: document.querySelector('#insightList'),
  exportJson: document.querySelector('#exportJson'),
  exportMarkdown: document.querySelector('#exportMarkdown'),
  exportCsv: document.querySelector('#exportCsv'),
  copyLink: document.querySelector('#copyLink'),
  copyLinkStatus: document.querySelector('#copyLinkStatus'),
  regimeStressResults: document.querySelector('#regimeStressResults'),
  rebalanceResults: document.querySelector('#rebalanceResults'),
  withdrawalRateButtons: document.querySelector('#withdrawalRateButtons'),
  withdrawalResults: document.querySelector('#withdrawalResults'),
  withdrawalSurvivalPill: document.querySelector('#withdrawalSurvivalPill'),
  regimeCorrelationViewButtons: document.querySelector('#regimeCorrelationViewButtons'),
  regimeCorrelationResults: document.querySelector('#regimeCorrelationResults'),
  regimeCorrelationSamplePill: document.querySelector('#regimeCorrelationSamplePill'),
  exportRegimeCorrelationCsv: document.querySelector('#exportRegimeCorrelationCsv'),
  drawdownViewButtons: document.querySelector('#drawdownViewButtons'),
  drawdownResults: document.querySelector('#drawdownResults'),
  drawdownSamplePill: document.querySelector('#drawdownSamplePill'),
  exportDrawdownCsv: document.querySelector('#exportDrawdownCsv'),
  rollingWindowsViewButtons: document.querySelector('#rollingWindowsViewButtons'),
  rollingWindowsResults: document.querySelector('#rollingWindowsResults'),
  rollingWindowsSamplePill: document.querySelector('#rollingWindowsSamplePill'),
  exportRollingWindowsCsv: document.querySelector('#exportRollingWindowsCsv'),
  cohortPanel: document.querySelector('#cohortPanel'),
  cohortButtons: document.querySelector('#cohortButtons'),
  cohortRate: document.querySelector('#cohortRate'),
  cohortRateOutput: document.querySelector('#cohortRateOutput'),
  cohortTrim: document.querySelector('#cohortTrim'),
  cohortBuffer: document.querySelector('#cohortBuffer'),
  cohortVerdict: document.querySelector('#cohortVerdict'),
  cohortCards: document.querySelector('#cohortCards'),
  cohortChart: document.querySelector('#cohortChart'),
  cohortYear: document.querySelector('#cohortYear'),
  cohortYearReadout: document.querySelector('#cohortYearReadout'),
  cohortTables: document.querySelector('#cohortTables'),
  exportCohortCsv: document.querySelector('#exportCohortCsv'),
  verdictSharpe: document.querySelector('#verdictSharpe'),
  verdictExpectedReturn: document.querySelector('#verdictExpectedReturn'),
  verdictRealReturn: document.querySelector('#verdictRealReturn'),
  verdictVolatility: document.querySelector('#verdictVolatility'),
  verdictSortino: document.querySelector('#verdictSortino'),
  verdictMcMedian: document.querySelector('#verdictMcMedian'),
  verdictMcP5: document.querySelector('#verdictMcP5'),
  goalResult: document.querySelector('#goalResult'),
  goalContext: document.querySelector('#goalContext'),
};

const scenarioInputIds = [
  'initialWealth',
  'monthlyContribution',
  'goalAmount',
  'horizonYears',
  'inflationRate',
  'feeRate',
  'monthlyExpenses',
  'cashSavings',
  'riskTolerance',
];

const covariance = buildCovarianceMatrix();
const allocationControls = new Map();
let scenarioStaticsPromise = null;

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const preciseCurrencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
});

const compactCurrencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});

function formatCurrency(value) {
  return currencyFormatter.format(value);
}

function formatPreciseCurrency(value) {
  return preciseCurrencyFormatter.format(value);
}

function formatPercent(value, digits = 1) {
  if (!Number.isFinite(value)) return 'n/a';
  return `${(value * 100).toFixed(digits)}%`;
}

function formatRatio(value) {
  if (!Number.isFinite(value)) return 'n/a';
  return value.toFixed(2);
}

function clampNumber(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function readNumberInput(id, fallback, minimum = 0, maximum = Infinity) {
  const element = document.querySelector(`#${id}`);
  const value = Number(element.value);
  if (!Number.isFinite(value)) return fallback;
  return clampNumber(value, minimum, maximum);
}

function readInputs() {
  return scenarioDomToEngineInputs({
    initialWealth: readNumberInput('initialWealth', 10000, 0, 1e12),
    monthlyContribution: readNumberInput('monthlyContribution', 250, 0, 1e8),
    goalAmount: readNumberInput('goalAmount', 0, 0, 1e12),
    horizonYears: Math.round(readNumberInput('horizonYears', 20, 5, 30)),
    inflationRate: readNumberInput('inflationRate', 2.5, 0, 12),
    feeRate: readNumberInput('feeRate', LOW_INDEX_FEE_RATE, 0, 0.1),
    monthlyExpenses: readNumberInput('monthlyExpenses', 0, 0, 1e8),
    cashSavings: readNumberInput('cashSavings', 0, 0, 1e12),
    riskTolerance: Math.round(readNumberInput('riskTolerance', 5, 1, 10)),
  });
}

function sanitizeVisibleInputs() {
  const inputs = readInputs();
  const assignments = {
    initialWealth: Math.round(inputs.initialWealth),
    monthlyContribution: Math.round(inputs.monthlyContribution),
    goalAmount: Math.round(inputs.goalAmount),
    horizonYears: inputs.horizonYears,
    inflationRate: Number((inputs.inflationRate * 100).toFixed(1)),
    monthlyExpenses: Math.round(inputs.monthlyExpenses),
    cashSavings: Math.round(inputs.cashSavings),
    riskTolerance: inputs.riskTolerance,
  };
  Object.entries(assignments).forEach(([id, value]) => {
    const input = document.querySelector(`#${id}`);
    if (input && document.activeElement !== input) {
      input.value = value;
    }
  });
}

function weightArray() {
  return ASSET_CLASSES.map((asset) => state.allocation[asset.id] / 100);
}

function allocationObjectAsPercentages() {
  return Object.fromEntries(
    ASSET_CLASSES.map((asset) => [asset.id, Number(state.allocation[asset.id].toFixed(4))]),
  );
}

function rebalanceAllocation(changedAssetId, rawValue) {
  const ids = ASSET_CLASSES.map((asset) => asset.id);
  const changedValue = clampNumber(Number(rawValue) || 0, 0, 100);
  const otherIds = ids.filter((id) => id !== changedAssetId);
  const otherTotal = otherIds.reduce((sum, id) => sum + state.allocation[id], 0);
  const remaining = 100 - changedValue;
  const next = { ...state.allocation, [changedAssetId]: changedValue };

  if (otherTotal <= 1e-12) {
    const evenShare = remaining / otherIds.length;
    otherIds.forEach((id) => {
      next[id] = evenShare;
    });
  } else {
    const scale = remaining / otherTotal;
    otherIds.forEach((id) => {
      next[id] = state.allocation[id] * scale;
    });
  }

  const total = ids.reduce((sum, id) => sum + next[id], 0);
  const correction = 100 - total;
  const correctionTarget = otherIds
    .map((id) => ({ id, value: next[id] }))
    .sort((left, right) => right.value - left.value)[0]?.id ?? changedAssetId;
  next[correctionTarget] = Math.max(0, next[correctionTarget] + correction);

  state.allocation = next;
  state.selectedPreset = null;
  scheduleRender();
}

function buildPresetButtons() {
  const fragment = document.createDocumentFragment();
  PRESETS.forEach((preset) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'preset-button';
    button.dataset.presetId = preset.id;
    button.setAttribute('aria-pressed', String(preset.id === state.selectedPreset));
    const strong = document.createElement('strong');
    strong.textContent = preset.name;
    const small = document.createElement('small');
    small.textContent = preset.description;
    button.append(strong, small);
    button.addEventListener('click', () => applyPreset(preset.id));
    fragment.append(button);
  });
  elements.presetButtons.append(fragment);
}

function updatePresetPressedStates() {
  elements.presetButtons.querySelectorAll('.preset-button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.presetId === state.selectedPreset));
  });
}

function applyPreset(presetId) {
  const preset = PRESETS.find((candidate) => candidate.id === presetId);
  if (!preset) return;
  state.allocation = { ...preset.allocation };
  state.selectedPreset = preset.id;

  Object.entries(preset.inputs).forEach(([id, value]) => {
    const input = document.querySelector(`#${id}`);
    if (input) input.value = value;
  });
  updatePresetPressedStates();
  scheduleRender(true);
}

function buildAllocationControls() {
  const fragment = document.createDocumentFragment();
  ASSET_CLASSES.forEach((asset) => {
    const row = document.createElement('div');
    row.className = 'asset-row';
    row.style.setProperty('--asset-color', asset.color);

    const label = document.createElement('div');
    label.className = 'asset-label';
    const colorSpan = document.createElement('span');
    colorSpan.className = 'asset-color';
    colorSpan.setAttribute('aria-hidden', 'true');
    const nameSpan = document.createElement('span');
    nameSpan.textContent = asset.name;
    label.append(colorSpan, nameSpan);

    const sliderWrap = document.createElement('div');
    sliderWrap.className = 'asset-slider-wrap';
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.step = '0.1';
    slider.value = String(state.allocation[asset.id]);
    slider.setAttribute('aria-label', `${asset.name} allocation percentage`);
    const meta = document.createElement('div');
    meta.className = 'asset-slider-meta';
    const expected = document.createElement('span');
    expected.textContent = `μ ${formatPercent(asset.expectedReturn, 1)}`;
    const volatility = document.createElement('span');
    volatility.textContent = `σ ${formatPercent(asset.volatility, 1)}`;
    meta.append(expected, volatility);
    sliderWrap.append(slider, meta);

    const output = document.createElement('output');
    output.className = 'asset-value';
    output.setAttribute('aria-live', 'off');

    slider.addEventListener('input', (event) => {
      rebalanceAllocation(asset.id, Number(event.target.value));
    });

    row.append(label, sliderWrap, output);
    fragment.append(row);
    allocationControls.set(asset.id, { slider, output });
  });
  elements.allocationSliders.append(fragment);
}

function updateAllocationControls() {
  let total = 0;
  ASSET_CLASSES.forEach((asset) => {
    const value = state.allocation[asset.id];
    total += value;
    const controls = allocationControls.get(asset.id);
    controls.slider.value = String(clampNumber(value, 0, 100));
    controls.output.value = `${value.toFixed(1)}%`;
    controls.output.textContent = `${value.toFixed(1)}%`;
  });
  elements.allocationTotal.textContent = `${total.toFixed(1)}%`;
}

function riskToleranceLabel(score) {
  if (score <= 2) return 'capital preservation';
  if (score <= 4) return 'cautious';
  if (score <= 6) return 'balanced';
  if (score <= 8) return 'growth-oriented';
  return 'aggressive growth';
}

function loadScenarioStatics() {
  if (!scenarioStaticsPromise) {
    scenarioStaticsPromise = (async () => {
      await yieldToMainThread();
      const frontier = efficientFrontier({ points: 64 });
      await yieldToMainThread();
      const ridgeWalkForward = runRidgeWalkForward();
      return { frontier, ridgeWalkForward };
    })();
  }
  return scenarioStaticsPromise;
}

/**
 * Every synchronous metric for the current inputs. Computed and painted
 * before any async Monte Carlo chunk starts, so the first paint never shows
 * placeholder values.
 */
function computeSyncScenario(inputs, weights) {
  const expectedReturn = portfolioExpectedReturn(weights);
  const volatility = portfolioVolatility(weights, covariance);
  const sharpe = sharpeRatio(expectedReturn, volatility);
  const sortino = parametricSortinoRatio(expectedReturn, volatility);
  const realReturn = (1 + expectedReturn) / (1 + inputs.inflationRate) - 1;
  const historicalReturns = historicalPortfolioReturns(weights);
  const valueAtRisk = {
    parametric95: parametricValueAtRisk(expectedReturn, volatility, 0.95),
    parametric99: parametricValueAtRisk(expectedReturn, volatility, 0.99),
    historical95: historicalValueAtRisk(historicalReturns, 0.95),
    historical99: historicalValueAtRisk(historicalReturns, 0.99),
    parametricCvar95: parametricConditionalValueAtRisk(expectedReturn, volatility, 0.95),
    historicalCvar95: conditionalValueAtRisk(historicalReturns, 0.95),
  };
  let historicalWealth = 1;
  const historicalWealthSeries = [historicalWealth];
  for (const annualReturn of historicalReturns) {
    historicalWealth *= 1 + annualReturn;
    historicalWealthSeries.push(historicalWealth);
  }
  const historicalMaxDrawdown = maxDrawdown(historicalWealthSeries).maxDrawdown;
  const decision = analyzeDecisionProfile({
    allocation: weights,
    horizonYears: inputs.horizonYears,
    riskTolerance: inputs.riskTolerance,
    monthlyExpenses: inputs.monthlyExpenses,
    cashSavings: inputs.cashSavings,
    annualFeeRate: inputs.feeRate,
    initialWealth: inputs.initialWealth,
    monthlyContribution: inputs.monthlyContribution,
  });
  const rebalanceComparison = compareRebalancingPolicies(weights);
  const feeDragProjection = compareExpenseRatioDrag({
    initialWealth: inputs.initialWealth,
    annualGrowthRate: rebalanceComparison.annualRebalanced.cagr,
    years: inputs.horizonYears,
    feeRates: [INDEX_ETF_FEE_RATE, ACTIVE_FUND_FEE_RATE, inputs.feeRate],
  });
  const withdrawalSimulation = simulateWithdrawalCohorts(weights, {
    withdrawalRate: state.withdrawalRate,
  });
  const withdrawalComparison = compareWithdrawalRates(weights);
  const regimeCorrelation = regimeCorrelationBreakdown(weights);
  const drawdownAnalysis = drawdownRecoveryAnalysis(weights);
  const rollingWindowAnalysisResult = rollingWindowAnalysis(weights);
  return {
    inputs,
    weights,
    expectedReturn,
    volatility,
    sharpe,
    sortino,
    realReturn,
    historicalReturns,
    historicalMaxDrawdown,
    valueAtRisk,
    decision,
    rebalanceComparison,
    feeDragProjection,
    withdrawalSimulation,
    withdrawalComparison,
    regimeCorrelation,
    drawdownAnalysis,
    rollingWindowAnalysis: rollingWindowAnalysisResult,
  };
}

async function computeScenario(signal, sync) {
  const { frontier, ridgeWalkForward } = await loadScenarioStatics();
  const { inputs, weights } = sync;
  const monteCarloSimulation = createMonteCarloSimulation({
    weights,
    initialWealth: inputs.initialWealth,
    monthlyContribution: inputs.monthlyContribution,
    years: inputs.horizonYears,
    inflationRate: inputs.inflationRate,
    paths: MONTE_CARLO_PATHS,
    seed: MONTE_CARLO_SEED,
    goalAmount: inputs.goalAmount,
    annualFeeRate: inputs.feeRate,
    inflateContributions: true,
    comparisonFeeRates: [LOW_INDEX_FEE_RATE, HIGH_ACTIVE_FEE_RATE],
  });
  const monteCarlo = await runMonteCarloSimulationBatches(monteCarloSimulation, { signal });
  const feeComparison = feeDragFromSimulation(monteCarlo);
  const backtest = runHeldOutBacktest(weights, ridgeWalkForward);
  return { ...sync, monteCarlo, feeComparison, backtest, frontier };
}

function renderMetrics(scenario) {
  document.querySelector('#metricExpectedReturn').textContent = formatPercent(scenario.expectedReturn, 2);
  document.querySelector('#metricVolatility').textContent = formatPercent(scenario.volatility, 2);
  document.querySelector('#metricMaxDrawdown').textContent = formatPercent(scenario.historicalMaxDrawdown, 1);
  document.querySelector('#metricSharpe').textContent = formatRatio(scenario.sharpe);
  document.querySelector('#metricSortino').textContent = formatRatio(scenario.sortino);
  document.querySelector('#metricVar95').textContent = formatPercent(scenario.valueAtRisk.parametric95, 1);
  document.querySelector('#metricVar99').textContent = formatPercent(scenario.valueAtRisk.parametric99, 1);
  document.querySelector('#metricHistVar95').textContent = formatPercent(scenario.valueAtRisk.historical95, 1);
  document.querySelector('#metricHistVar99').textContent = formatPercent(scenario.valueAtRisk.historical99, 1);
  document.querySelector('#metricCvar95').textContent = formatPercent(scenario.valueAtRisk.parametricCvar95, 1);
  document.querySelector('#metricHistCvar95').textContent = formatPercent(scenario.valueAtRisk.historicalCvar95, 1);
}

function renderVerdictSync(sync) {
  elements.verdictSharpe.textContent = formatRatio(sync.sharpe);
  elements.verdictExpectedReturn.textContent = formatPercent(sync.expectedReturn, 2);
  elements.verdictRealReturn.textContent =
    `${formatPercent(sync.realReturn, 2)} real after ${formatPercent(sync.inputs.inflationRate, 1)} inflation`;
  elements.verdictVolatility.textContent = formatPercent(sync.volatility, 2);
  elements.verdictSortino.textContent = formatRatio(sync.sortino);
}

function renderVerdictMonteCarlo(scenario) {
  const { final, pathCount, years } = scenario.monteCarlo;
  const { goalAmount } = scenario.inputs;
  elements.verdictMcMedian.textContent = formatCurrency(final.p50);
  elements.verdictMcP5.textContent = formatCurrency(final.p5);
  if (final.goalMetCount === null) {
    elements.goalResult.textContent = 'No goal set';
    elements.goalContext.textContent = `Year ${years} outcomes in today's dollars`;
  } else {
    const gap = Math.round(final.p50) - Math.round(goalAmount);
    const comparison = gap === 0 ? 'at goal'
      : `${formatCurrency(Math.abs(gap))} ${gap < 0 ? 'below' : 'above'} goal`;
    elements.goalResult.textContent =
      `${final.goalMetCount.toLocaleString('en-US')} of ${pathCount.toLocaleString('en-US')} paths met the goal (${formatPercent(final.goalProbability)})`;
    elements.goalContext.textContent =
      `${formatCurrency(goalAmount)} in today's dollars at year ${years} · Median ${comparison}`;
  }
  document.querySelector('#metricMcCvar95').textContent = formatPercent(
    scenario.monteCarlo.final.cvar95,
    1,
  );
}

/** Paint every synchronous result immediately, before any async work. */
function paintSyncScenario(sync) {
  renderMetrics(sync);
  renderVerdictSync(sync);
  renderDecisionAssistant(sync.decision);
  renderRegimeStressTest(sync.weights);
  renderRebalanceComparator(sync);
  renderWithdrawalSimulator(sync);
  renderRegimeCorrelation(sync);
  renderDrawdownAnalyzer(sync);
  renderRollingWindowsExplorer(sync);
  renderSequenceCohorts(sync);
  elements.riskToleranceOutput.textContent =
    `${sync.inputs.riskTolerance} / 10 · ${riskToleranceLabel(sync.inputs.riskTolerance)}`;
}

function copyPortfolioLink() {
  const hash = encodeWeightsToHash(state.allocation);
  // readInputs() returns engine units (inflationRate as a decimal fraction);
  // the scenario hash stores display units (a percentage), so convert first.
  const scenarioHash = encodeScenarioToHash(scenarioEngineToHashUnits(readInputs()));
  const fullHash = scenarioHash ? `${hash}&${scenarioHash}` : hash;
  const url = `${window.location.origin}${window.location.pathname}${window.location.search}${fullHash}`;
  const done = () => {
    elements.copyLinkStatus.classList.remove('copy-link-fallback');
    elements.copyLinkStatus.textContent = 'Copied';
    window.setTimeout(() => {
      elements.copyLinkStatus.textContent = '';
    }, 2000);
  };
  const fallback = () => {
    elements.copyLinkStatus.classList.add('copy-link-fallback');
    elements.copyLinkStatus.textContent = `Copy failed. Select this URL: ${url}`;
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(url).then(done, fallback);
  } else {
    fallback();
  }
}

function restoreFromHash() {
  const decoded = decodeWeightsFromHash(window.location.hash);
  if (decoded) {
    const percentages = allocationPercentages(decoded);
    state.allocation = Object.fromEntries(
      ASSET_CLASSES.map((asset, index) => [asset.id, percentages[index]]),
    );
    state.selectedPreset = null;
  }
  const scenario = decodeScenarioFromHash(window.location.hash);
  if (scenario) {
    const domValues = scenarioHashToDomValues(scenario);
    for (const id of scenarioInputIds) {
      if (id === 'feeRate') continue; // feeRate is a select, handled below
      const input = document.querySelector(`#${id}`);
      if (input && Number.isFinite(domValues[id])) {
        input.value = domValues[id];
      }
    }
    if (Number.isFinite(domValues.feeRate)) {
      const feeSelect = document.querySelector('#feeRate');
      if (feeSelect) {
        const match = Array.from(feeSelect.options).find(
          (option) => Math.abs(Number(option.value) - domValues.feeRate) < 1e-9,
        );
        if (match) feeSelect.value = match.value;
      }
    }
  }
}

function svgPointPath(points, xScale, yScale) {
  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${xScale(point.x).toFixed(2)},${yScale(point.y).toFixed(2)}`)
    .join(' ');
}

function chartTicks(minimum, maximum, count) {
  return Array.from({ length: count }, (_, index) => minimum + ((maximum - minimum) * index) / (count - 1));
}

function renderFrontierChart(scenario) {
  const width = 760;
  const height = 430;
  const margin = { top: 28, right: 34, bottom: 58, left: 72 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const frontierPoints = scenario.frontier.points.map((point) => ({
    x: point.volatility,
    y: point.expectedReturn,
    source: point,
  }));
  const maxX = Math.max(...frontierPoints.map((point) => point.x), scenario.volatility) * 1.08;
  const minY = Math.max(0, Math.min(...frontierPoints.map((point) => point.y), scenario.expectedReturn) - 0.006);
  const maxY = Math.max(...frontierPoints.map((point) => point.y), scenario.expectedReturn) * 1.08;
  const xScale = (value) => margin.left + (value / maxX) * innerWidth;
  const yScale = (value) => margin.top + innerHeight - ((value - minY) / (maxY - minY)) * innerHeight;

  const xTicks = chartTicks(0, maxX, 6);
  const yTicks = chartTicks(minY, maxY, 6);
  const linePath = svgPointPath(frontierPoints, xScale, yScale);
  const currentX = xScale(scenario.volatility);
  const currentY = yScale(scenario.expectedReturn);

  const svg = svgElement('svg', {
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    'aria-labelledby': 'frontierSvgTitle frontierSvgDesc',
  });
  svg.append(
    svgElement('title', { id: 'frontierSvgTitle' }, 'Long-only Markowitz efficient frontier'),
    svgElement('desc', { id: 'frontierSvgDesc' }, 'Annual volatility on the horizontal axis and expected annual return on the vertical axis. The current portfolio is highlighted.'),
  );
  for (const tick of yTicks) {
    svg.append(
      svgElement('line', {
        class: 'chart-grid-line',
        x1: margin.left,
        x2: width - margin.right,
        y1: yScale(tick),
        y2: yScale(tick),
      }),
      svgElement('text', {
        class: 'chart-tick-label',
        x: margin.left - 10,
        y: yScale(tick) + 4,
        'text-anchor': 'end',
      }, formatPercent(tick, 1)),
    );
  }
  for (const tick of xTicks) {
    svg.append(
      svgElement('line', {
        class: 'chart-grid-line',
        x1: xScale(tick),
        x2: xScale(tick),
        y1: margin.top,
        y2: height - margin.bottom,
      }),
      svgElement('text', {
        class: 'chart-tick-label',
        x: xScale(tick),
        y: height - margin.bottom + 24,
        'text-anchor': 'middle',
      }, formatPercent(tick, 0)),
    );
  }
  svg.append(
    svgElement('line', {
      class: 'chart-axis',
      x1: margin.left,
      x2: width - margin.right,
      y1: height - margin.bottom,
      y2: height - margin.bottom,
    }),
    svgElement('line', {
      class: 'chart-axis',
      x1: margin.left,
      x2: margin.left,
      y1: margin.top,
      y2: height - margin.bottom,
    }),
    svgElement('text', {
      class: 'chart-axis-label',
      x: margin.left + innerWidth / 2,
      y: height - 14,
      'text-anchor': 'middle',
    }, 'Annualized volatility'),
    svgElement('text', {
      class: 'chart-axis-label',
      transform: `rotate(-90 18 ${margin.top + innerHeight / 2})`,
      x: 18,
      y: margin.top + innerHeight / 2,
      'text-anchor': 'middle',
    }, 'Expected return'),
    svgElement('path', { class: 'frontier-line', d: linePath }),
  );
  for (const [index, point] of frontierPoints.entries()) {
    if (index % 3 !== 0) continue;
    const circle = svgElement('circle', {
      class: 'frontier-point',
      cx: xScale(point.x),
      cy: yScale(point.y),
      r: 3.4,
    });
    circle.append(svgElement('title', {}, `σ ${formatPercent(point.x, 2)}, μ ${formatPercent(point.y, 2)}`));
    svg.append(circle);
  }
  svg.append(
    svgElement('circle', { class: 'current-marker', cx: currentX, cy: currentY, r: 8 }),
    svgElement('circle', {
      cx: currentX,
      cy: currentY,
      r: 14,
      fill: 'none',
      stroke: 'var(--warning)',
      'stroke-width': 1.8,
      opacity: 0.55,
    }),
    svgElement('text', {
      class: 'chart-legend-label',
      x: Math.min(currentX + 14, width - 122),
      y: Math.max(currentY - 12, 20),
    }, 'current portfolio'),
  );
  elements.frontierChart.replaceChildren(svg);
}

function renderMonteCarloChart(scenario) {
  const width = 760;
  const height = 430;
  const margin = { top: 28, right: 38, bottom: 58, left: 82 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const series = scenario.monteCarlo.percentilesByYear;
  const years = scenario.inputs.horizonYears;
  const goal = scenario.inputs.goalAmount;
  const maxY = Math.max(
    1,
    Math.max(...series.map((point) => point.p90), goal, scenario.inputs.initialWealth) * 1.08,
  );
  const xScale = (year) => margin.left + (year / years) * innerWidth;
  const yScale = (value) => margin.top + innerHeight - (value / maxY) * innerHeight;

  const xTicks = chartTicks(0, years, Math.min(7, years + 1));
  const yTicks = chartTicks(0, maxY, 6);
  const p10Points = series.map((point) => ({ x: point.year, y: point.p10 }));
  const p50Points = series.map((point) => ({ x: point.year, y: point.p50 }));
  const p90Points = series.map((point) => ({ x: point.year, y: point.p90 }));
  const bandPath = `${svgPointPath(p10Points, xScale, yScale)} ${[...p90Points]
    .reverse()
    .map((point) => `L${xScale(point.x).toFixed(2)},${yScale(point.y).toFixed(2)}`)
    .join(' ')} Z`;
  const final = scenario.monteCarlo.final;
  const paths = scenario.monteCarlo.pathCount.toLocaleString('en-US');
  const goalText = final.goalProbability === null
    ? `${paths} seeded paths with no goal set`
    : `${formatPercent(final.goalProbability)} met the goal across ${paths} seeded paths`;

  const svg = svgElement('svg', {
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    'aria-labelledby': 'monteCarloSvgTitle monteCarloSvgDesc',
  });
  svg.append(
    svgElement('title', { id: 'monteCarloSvgTitle' }, 'Monte Carlo inflation-adjusted wealth fan'),
    svgElement('desc', { id: 'monteCarloSvgDesc' }, 'The shaded region is the tenth to ninetieth percentile band. The center line is the median outcome.'),
  );
  for (const tick of yTicks) {
    svg.append(
      svgElement('line', {
        class: 'chart-grid-line',
        x1: margin.left,
        x2: width - margin.right,
        y1: yScale(tick),
        y2: yScale(tick),
      }),
      svgElement('text', {
        class: 'chart-tick-label',
        x: margin.left - 10,
        y: yScale(tick) + 4,
        'text-anchor': 'end',
      }, compactCurrencyFormatter.format(tick)),
    );
  }
  for (const tick of xTicks) {
    svg.append(
      svgElement('line', {
        class: 'chart-grid-line',
        x1: xScale(tick),
        x2: xScale(tick),
        y1: margin.top,
        y2: height - margin.bottom,
      }),
      svgElement('text', {
        class: 'chart-tick-label',
        x: xScale(tick),
        y: height - margin.bottom + 24,
        'text-anchor': 'middle',
      }, `${Math.round(tick)}y`),
    );
  }
  svg.append(
    svgElement('line', {
      class: 'chart-axis',
      x1: margin.left,
      x2: width - margin.right,
      y1: height - margin.bottom,
      y2: height - margin.bottom,
    }),
    svgElement('line', {
      class: 'chart-axis',
      x1: margin.left,
      x2: margin.left,
      y1: margin.top,
      y2: height - margin.bottom,
    }),
    svgElement('text', {
      class: 'chart-axis-label',
      x: margin.left + innerWidth / 2,
      y: height - 14,
      'text-anchor': 'middle',
    }, 'Years'),
    svgElement('text', {
      class: 'chart-axis-label',
      transform: `rotate(-90 18 ${margin.top + innerHeight / 2})`,
      x: 18,
      y: margin.top + innerHeight / 2,
      'text-anchor': 'middle',
    }, "Wealth in today's dollars"),
    svgElement('path', { class: 'fan-band', d: bandPath }),
    svgElement('path', { class: 'fan-outer', d: svgPointPath(p10Points, xScale, yScale) }),
    svgElement('path', { class: 'fan-outer', d: svgPointPath(p90Points, xScale, yScale) }),
    svgElement('path', { class: 'fan-median', d: svgPointPath(p50Points, xScale, yScale) }),
  );
  if (goal > 0) {
    svg.append(
      svgElement('line', {
        class: 'goal-line',
        x1: margin.left,
        x2: width - margin.right,
        y1: yScale(goal),
        y2: yScale(goal),
      }),
      svgElement('text', {
        class: 'goal-label',
        x: width - margin.right - 8,
        y: Math.max(yScale(goal) - 8, 16),
        'text-anchor': 'end',
      }, `goal ${compactCurrencyFormatter.format(goal)}`),
    );
  }
  elements.monteCarloChart.replaceChildren(svg);

  elements.monteCarloSummary.textContent =
    `Year ${years} in today's dollars. P5 ${formatCurrency(final.p5)}, P10 ${formatCurrency(final.p10)}, median ${formatCurrency(final.p50)}, P90 ${formatCurrency(final.p90)}. ${goalText}.`;
}

function renderFeeComparison(scenario) {
  const comparison = scenario.feeComparison;
  const feeScale = Math.max(comparison.lowFeeMedian, comparison.highFeeMedian, 1);
  const lowWidth = Math.max(0, (comparison.lowFeeMedian / feeScale) * 100);
  const highWidth = Math.max(0, (comparison.highFeeMedian / feeScale) * 100);
  const chartNote = scenario.inputs.feeRate === comparison.lowFeeRate
    ? 'The low-fee value is the median in the wealth chart.'
    : scenario.inputs.feeRate === comparison.highFeeRate
      ? 'The high-fee value is the median in the wealth chart.'
      : `The wealth chart uses your selected ${formatPercent(scenario.inputs.feeRate, 2)} fee, so its median of ${formatCurrency(scenario.monteCarlo.final.p50)} falls between these two.`;
  const container = elements.feeComparison;
  container.replaceChildren();

  const totalGrid = htmlElement('div', 'fee-total-grid');
  const lowTotal = htmlElement('div', 'fee-total');
  lowTotal.append(
    htmlElement('span', null, 'Low-fee median'),
    htmlElement('strong', null, formatCurrency(comparison.lowFeeMedian)),
    htmlElement('small', null, `${formatPercent(comparison.lowFeeRate, 2)} annual fee`),
  );
  const highTotal = htmlElement('div', 'fee-total');
  highTotal.append(
    htmlElement('span', null, 'High-fee median'),
    htmlElement('strong', null, formatCurrency(comparison.highFeeMedian)),
    htmlElement('small', null, `${formatPercent(comparison.highFeeRate, 2)} annual fee`),
  );
  const dragTotal = htmlElement('div', 'fee-total');
  dragTotal.append(
    htmlElement('span', null, 'Compounded drag'),
    htmlElement('strong', null, formatCurrency(comparison.feeDrag)),
    htmlElement('small', null, `${formatPercent(comparison.percentOfLowFeeOutcomeConsumed, 1)} of low-fee median`),
  );
  totalGrid.append(lowTotal, highTotal, dragTotal);

  const lowBarRow = htmlElement('div', 'fee-bar-row');
  const lowBarLabel = htmlElement('div', 'fee-bar-label');
  lowBarLabel.append(
    htmlElement('span', null, '0.03% index fund'),
    htmlElement('span', null, formatCurrency(comparison.lowFeeMedian)),
  );
  const lowBarTrack = htmlElement('div', 'fee-bar-track');
  lowBarTrack.setAttribute('aria-hidden', 'true');
  const lowBarFill = htmlElement('div', 'fee-bar-fill');
  lowBarFill.style.width = `${lowWidth}%`;
  lowBarTrack.append(lowBarFill);
  lowBarRow.append(lowBarLabel, lowBarTrack);

  const highBarRow = htmlElement('div', 'fee-bar-row');
  const highBarLabel = htmlElement('div', 'fee-bar-label');
  highBarLabel.append(
    htmlElement('span', null, '1.20% high-fee fund'),
    htmlElement('span', null, formatCurrency(comparison.highFeeMedian)),
  );
  const highBarTrack = htmlElement('div', 'fee-bar-track');
  highBarTrack.setAttribute('aria-hidden', 'true');
  const highBarFill = htmlElement('div', 'fee-bar-fill high-fee');
  highBarFill.style.width = `${highWidth}%`;
  highBarTrack.append(highBarFill);
  highBarRow.append(highBarLabel, highBarTrack);

  const explanation = htmlElement('p', 'fee-explanation',
    `All amounts are in today's dollars, after ${formatPercent(scenario.inputs.inflationRate, 1)} inflation. Both medians come from the same ${MONTE_CARLO_PATHS.toLocaleString()} seeded paths, and only the recurring fee changes. ${chartNote} The gap compounds because money lost to fees is also absent from every future year of growth.`);

  container.append(totalGrid, lowBarRow, highBarRow, explanation);
}

function backtestRows(backtest) {
  return [
    { name: 'QuantScout allocation', key: 'quantscout', metrics: backtest.quantScout },
    { name: '60/40 portfolio', key: 'sixty-forty', metrics: backtest.sixtyForty },
    { name: 'Ridge model', key: 'ridge', metrics: backtest.ridge },
  ];
}

// States the result as computed, whichever way it falls.
function describeAgainstSixtyForty(name, metrics, benchmark) {
  const returnGap = (metrics.compoundReturn - benchmark.compoundReturn) * 100;
  const sharpeGap = metrics.sharpe - benchmark.sharpe;
  const returnText = Math.abs(returnGap) < 0.005
    ? 'matched 60/40 on yearly return'
    : `${returnGap > 0 ? 'beat' : 'trailed'} 60/40 by ${Math.abs(returnGap).toFixed(2)} percentage points a year`;
  const sharpeText = Math.abs(sharpeGap) < 0.005
    ? 'had the same Sharpe ratio'
    : `had a ${sharpeGap > 0 ? 'higher' : 'lower'} Sharpe ratio (${formatRatio(metrics.sharpe)} against ${formatRatio(benchmark.sharpe)})`;
  return `${name} ${returnText} and ${sharpeText}.`;
}

function backtestSummary(backtest) {
  const { ridgeRmse, historicalMeanRmse } = backtest.forecast;
  const comparison = ridgeRmse < historicalMeanRmse ? 'smaller' : 'larger';
  return [
    describeAgainstSixtyForty("QuantScout's allocation", backtest.quantScout, backtest.sixtyForty),
    describeAgainstSixtyForty('The ridge model', backtest.ridge, backtest.sixtyForty),
    `The ridge model's typical forecast error was ${formatPercent(ridgeRmse, 1)}, ${comparison} than the ${formatPercent(historicalMeanRmse, 1)} from simply using the past average.`,
    `Net of ${backtest.costBps} bps per one-way rebalance turnover, yearly returns are ${formatPercent(backtest.quantScout.netCompoundReturn, 2)} for QuantScout's allocation, ${formatPercent(backtest.sixtyForty.netCompoundReturn, 2)} for 60/40 and ${formatPercent(backtest.ridge.netCompoundReturn, 2)} for the ridge model.`,
  ].join(' ');
}

function renderBacktest(backtest) {
  const rows = backtestRows(backtest);
  const compact = elements.backtestResults.clientWidth < 560;
  const width = compact ? 400 : 1080;
  const height = compact ? 300 : 360;
  const margin = { top: 20, right: 24, bottom: 48, left: compact ? 44 : 64 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const highest = Math.max(...rows.flatMap((row) => row.metrics.wealth));
  const tickStep = [1, 2, 5, 10, 20, 50].find((step) => step * 5 >= highest) ?? 100;
  const maxY = Math.ceil(highest / tickStep) * tickStep;
  const xScale = (index) => margin.left + (index / backtest.yearCount) * innerWidth;
  const yScale = (value) => margin.top + innerHeight - (value / maxY) * innerHeight;
  const yearTicks = [0, 0.25, 0.5, 0.75, 1].map((share) => Math.round(share * backtest.yearCount));
  const mix = backtest.mappedAllocation;

  const container = elements.backtestResults;
  container.replaceChildren();

  const tableWrap = htmlElement('div', 'backtest-table-wrap');
  tableWrap.tabIndex = 0;
  tableWrap.setAttribute('role', 'region');
  tableWrap.setAttribute('aria-label', 'Held-out results table');

  const table = htmlElement('table', 'backtest-table');
  const thead = document.createElement('thead');
  const headerRow = document.createElement('tr');
  const columnLabels = ['Portfolio', '$1 grew to', 'Yearly return', 'Net return', 'Volatility', 'Sharpe', 'Net Sharpe', 'Max drawdown', 'Worst year', 'Avg turnover'];
  for (const label of columnLabels) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = label;
    headerRow.append(th);
  }
  thead.append(headerRow);

  const tbody = document.createElement('tbody');
  for (const { name, key, metrics } of rows) {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.scope = 'row';
    const keySpan = htmlElement('span', `backtest-key ${key}`);
    keySpan.setAttribute('aria-hidden', 'true');
    th.append(keySpan, document.createTextNode(name));
    const cells = [
      formatPreciseCurrency(metrics.growthOfOneDollar),
      formatPercent(metrics.compoundReturn, 2),
      formatPercent(metrics.netCompoundReturn, 2),
      formatPercent(metrics.volatility, 1),
      formatRatio(metrics.sharpe),
      formatRatio(metrics.netSharpe),
      formatPercent(metrics.maxDrawdown, 1),
      formatPercent(metrics.worstYear, 1),
      formatPercent(metrics.turnover, 1),
    ].map((value, index) => {
      const td = htmlElement('td', index === 0 ? 'backtest-lead-metric' : null, value);
      td.dataset.label = columnLabels[index + 1];
      return td;
    });
    tr.append(th, ...cells);
    tbody.append(tr);
  }
  table.append(thead, tbody);
  tableWrap.append(table);

  const chartFrame = htmlElement('div', 'chart-frame');
  const svg = svgElement('svg', {
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    'aria-labelledby': 'backtestSvgTitle backtestSvgDesc',
  });
  svg.append(
    svgElement('title', { id: 'backtestSvgTitle' }, 'Growth of one dollar in the held-out years'),
    svgElement('desc', { id: 'backtestSvgDesc' }, `Nominal growth of one dollar from the start of ${backtest.firstYear} to the end of ${backtest.lastYear} for the three portfolios in the table.`),
  );
  for (const tick of chartTicks(0, maxY, maxY / tickStep + 1)) {
    svg.append(
      svgElement('line', {
        class: 'chart-grid-line',
        x1: margin.left,
        x2: width - margin.right,
        y1: yScale(tick),
        y2: yScale(tick),
      }),
      svgElement('text', {
        class: 'chart-tick-label',
        x: margin.left - 10,
        y: yScale(tick) + 4,
        'text-anchor': 'end',
      }, `$${tick.toFixed(0)}`),
    );
  }
  for (const tick of yearTicks) {
    svg.append(svgElement('text', {
      class: 'chart-tick-label',
      x: xScale(tick),
      y: height - margin.bottom + 24,
      'text-anchor': tick === backtest.yearCount ? 'end' : 'middle',
    }, String(backtest.firstYear - 1 + tick)));
  }
  svg.append(svgElement('text', {
    class: 'chart-axis-label',
    x: margin.left + innerWidth / 2,
    y: height - 6,
    'text-anchor': 'middle',
  }, 'End of year'));
  for (const { key, metrics } of rows) {
    svg.append(svgElement('path', {
      class: `backtest-line ${key}`,
      d: svgPointPath(metrics.wealth.map((y, x) => ({ x, y })), xScale, yScale),
    }));
  }
  chartFrame.append(svg);

  const summaryCaption = htmlElement('p', 'chart-caption', backtestSummary(backtest));
  const detailCaption = htmlElement('p', 'chart-caption',
    `Nominal returns for ${backtest.firstYear} to ${backtest.lastYear}; ${backtest.basis}. Average one-way turnover is ${formatPercent(backtest.quantScout.turnover, 1)} for your allocation, ${formatPercent(backtest.sixtyForty.turnover, 1)} for 60/40 and ${formatPercent(backtest.ridge.turnover, 1)} for the ridge model, and turnover uses only returns realized before each rebalance. The source table has no international stock or REIT series, so the S&P 500 stands in for both. Your allocation is tested as ${formatPercent(mix.usEquities, 0)} stocks, ${formatPercent(mix.treasuryBonds, 0)} Treasury bonds, ${formatPercent(mix.treasuryBills, 0)} T-bills and ${formatPercent(mix.gold, 0)} gold. It was chosen knowing this history, so only the ridge model is a true forecast test.`);

  container.append(tableWrap, chartFrame, summaryCaption, detailCaption);
}

function renderRegimeStressTest(weights) {
  const stress = regimeStressTest(weights);
  const container = elements.regimeStressResults;
  container.replaceChildren();

  const tableWrap = htmlElement('div', 'regime-table-wrap');
  tableWrap.tabIndex = 0;
  tableWrap.setAttribute('role', 'region');
  tableWrap.setAttribute('aria-label', 'Historical regime stress-test table');

  const table = htmlElement('table', 'regime-table');
  const thead = document.createElement('thead');
  const headerRow = document.createElement('tr');
  for (const label of ['Regime', 'Your return', 'Your max DD', 'Your worst yr', 'Equal-wt return', 'Equal-wt max DD', 'vs Equal-wt']) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = label;
    headerRow.append(th);
  }
  thead.append(headerRow);

  const tbody = document.createElement('tbody');
  for (const regime of stress.regimes) {
    const delta = regime.portfolio.cumulativeReturn - regime.benchmark.cumulativeReturn;
    const deltaClass = delta >= 0 ? 'regime-delta-positive' : 'regime-delta-negative';
    const deltaText = `${delta >= 0 ? '+' : ''}${(delta * 100).toFixed(1)}%`;

    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.scope = 'row';
    th.append(
      htmlElement('span', 'regime-name', regime.name),
      htmlElement('small', 'regime-years', regime.firstYear === regime.lastYear ? String(regime.firstYear) : `${regime.firstYear}-${regime.lastYear}`),
    );
    tr.append(
      th,
      htmlElement('td', null, formatPercent(regime.portfolio.cumulativeReturn, 1)),
      htmlElement('td', null, formatPercent(regime.portfolio.maxDrawdown, 1)),
      htmlElement('td', null, formatPercent(regime.portfolio.worstYear, 1)),
      htmlElement('td', null, formatPercent(regime.benchmark.cumulativeReturn, 1)),
      htmlElement('td', null, formatPercent(regime.benchmark.maxDrawdown, 1)),
      htmlElement('td', deltaClass, deltaText),
    );
    tbody.append(tr);
  }
  table.append(thead, tbody);
  tableWrap.append(table);

  const caption = htmlElement('p', 'chart-caption',
    'Each window replays real cited annual returns from the bundled 1928-2025 series. Your six-asset mix is mapped onto the four cited series (international equities and REITs use the S&P 500). The equal-weight benchmark maps the six-asset equal weight (1/6 each) onto the four cited series: 50% S&P 500 (US equities + international equities + REITs), 16.67% Treasury bonds, 16.67% T-bills, 16.67% gold. Max DD is the worst peak-to-trough decline inside the window. Past crises do not predict future ones.');

  container.append(tableWrap, caption);
}

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

function svgElement(tag, attributes = {}, text = null) {
  const node = document.createElementNS(SVG_NAMESPACE, tag);
  for (const [name, value] of Object.entries(attributes)) {
    node.setAttribute(name, String(value));
  }
  if (text !== null) node.textContent = text;
  return node;
}

function htmlElement(tag, className = null, text = null) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== null) node.textContent = text;
  return node;
}

function rebalanceCard(label, value, note) {
  const card = htmlElement('div', 'rebalance-card');
  card.append(
    htmlElement('span', 'rebalance-card-label', label),
    htmlElement('strong', 'rebalance-card-value', value),
    htmlElement('small', 'rebalance-card-note', note),
  );
  return card;
}

/**
 * v9 rebalancing and fee-drag comparator. Built entirely with createElement,
 * createElementNS and textContent rather than any raw HTML parsing sink, so
 * user-controlled inputs can never inject markup. Every number is computed
 * from the bundled CITED_RETURNS table by compareRebalancingPolicies and
 * compareExpenseRatioDrag, with nothing simulated or fabricated.
 */
function renderRebalanceComparator(sync) {
  const comparison = sync.rebalanceComparison;
  const projection = sync.feeDragProjection;
  const initialWealth = sync.inputs.initialWealth;
  const horizon = sync.inputs.horizonYears;
  const container = elements.rebalanceResults;
  container.replaceChildren();

  const policyGrid = htmlElement('div', 'rebalance-card-grid');
  policyGrid.append(
    rebalanceCard(
      'Annual rebalancing',
      formatCurrency(comparison.annualRebalanced.terminalWealth * initialWealth),
      `${formatPercent(comparison.annualRebalanced.cagr, 2)} CAGR · ${formatPercent(comparison.annualRebalanced.maxDrawdown, 1)} max drawdown`,
    ),
    rebalanceCard(
      'Buy-and-hold drift',
      formatCurrency(comparison.buyAndHold.terminalWealth * initialWealth),
      `${formatPercent(comparison.buyAndHold.cagr, 2)} CAGR · ${formatPercent(comparison.buyAndHold.maxDrawdown, 1)} max drawdown`,
    ),
    rebalanceCard(
      'Equity weight drift',
      `${comparison.equityWeightDrift >= 0 ? '+' : ''}${(comparison.equityWeightDrift * 100).toFixed(1)} pp`,
      `${formatPercent(comparison.initialEquityWeight, 1)} at start, ${formatPercent(comparison.finalEquityWeight, 1)} at end of ${comparison.lastYear}`,
    ),
  );
  container.append(policyGrid);

  const compact = container.clientWidth > 0 && container.clientWidth < 560;
  const width = compact ? 400 : 1080;
  const height = compact ? 300 : 360;
  const margin = { top: 20, right: 24, bottom: 48, left: compact ? 56 : 72 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const rebalancedSeries = comparison.annualRebalanced.wealthSeries.map((value) => value * initialWealth);
  const driftSeries = comparison.buyAndHold.wealthSeries.map((value) => value * initialWealth);
  const highest = Math.max(...rebalancedSeries, ...driftSeries, 1);
  const maxY = highest * 1.08;
  const xScale = (index) => margin.left + (index / comparison.yearCount) * innerWidth;
  const yScale = (value) => margin.top + innerHeight - (value / maxY) * innerHeight;
  const yearTicks = [0, 0.25, 0.5, 0.75, 1].map((share) => Math.round(share * comparison.yearCount));

  const svg = svgElement('svg', {
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    'aria-labelledby': 'rebalanceSvgTitle rebalanceSvgDesc',
  });
  svg.append(
    svgElement('title', { id: 'rebalanceSvgTitle' }, 'Annual rebalancing versus buy-and-hold drift'),
    svgElement(
      'desc',
      { id: 'rebalanceSvgDesc' },
      `Growth of ${formatCurrency(initialWealth)} from ${comparison.firstYear} to ${comparison.lastYear} on cited annual returns under the two rebalancing policies.`,
    ),
  );
  for (const tick of chartTicks(0, maxY, 6)) {
    svg.append(
      svgElement('line', {
        class: 'chart-grid-line',
        x1: margin.left,
        x2: width - margin.right,
        y1: yScale(tick),
        y2: yScale(tick),
      }),
      svgElement(
        'text',
        { class: 'chart-tick-label', x: margin.left - 10, y: yScale(tick) + 4, 'text-anchor': 'end' },
        compactCurrencyFormatter.format(tick),
      ),
    );
  }
  for (const tick of yearTicks) {
    svg.append(svgElement(
      'text',
      {
        class: 'chart-tick-label',
        x: xScale(tick),
        y: height - margin.bottom + 24,
        'text-anchor': tick === comparison.yearCount ? 'end' : 'middle',
      },
      String(comparison.firstYear - 1 + tick),
    ));
  }
  svg.append(
    svgElement('text', {
      class: 'chart-axis-label',
      x: margin.left + innerWidth / 2,
      y: height - 6,
      'text-anchor': 'middle',
    }, 'End of year'),
    svgElement('path', {
      class: 'rebalance-line rebalanced',
      d: svgPointPath(rebalancedSeries.map((value, index) => ({ x: index, y: value })), xScale, yScale),
    }),
    svgElement('path', {
      class: 'rebalance-line drift',
      d: svgPointPath(driftSeries.map((value, index) => ({ x: index, y: value })), xScale, yScale),
    }),
  );

  const legend = htmlElement('div', 'rebalance-legend');
  for (const [className, label] of [['rebalanced', 'Annual rebalancing'], ['drift', 'Buy-and-hold drift']]) {
    const item = htmlElement('span', 'rebalance-legend-item');
    const dot = htmlElement('span', `rebalance-legend-dot ${className}`);
    dot.setAttribute('aria-hidden', 'true');
    item.append(dot, document.createTextNode(label));
    legend.append(item);
  }
  const chartFrame = htmlElement('div', 'chart-frame');
  chartFrame.append(svg);
  container.append(legend, chartFrame);

  container.append(htmlElement('h3', 'rebalance-subhead', `Expense-ratio fee drag over your ${horizon}-year horizon`));
  const feeGrid = htmlElement('div', 'rebalance-card-grid');
  for (const outcome of projection.outcomes) {
    const label = outcome.annualFeeRate === INDEX_ETF_FEE_RATE
      ? '0.05% index ETF fee'
      : outcome.annualFeeRate === ACTIVE_FUND_FEE_RATE
        ? '0.75% active fund fee'
        : `Your fee ${formatPercent(outcome.annualFeeRate, 2)}`;
    feeGrid.append(rebalanceCard(
      label,
      formatCurrency(outcome.feeDragDollars),
      `${formatPercent(outcome.percentOfEndingWealth, 1)} of ending wealth · terminal ${formatCurrency(outcome.terminalWealth)}`,
    ));
  }
  container.append(feeGrid);

  const rebalanced = comparison.annualRebalanced;
  const drift = comparison.buyAndHold;
  const indexEtf = projection.outcomes.find((outcome) => outcome.annualFeeRate === INDEX_ETF_FEE_RATE);
  const activeFund = projection.outcomes.find((outcome) => outcome.annualFeeRate === ACTIVE_FUND_FEE_RATE);
  container.append(htmlElement(
    'p',
    'rebalance-summary',
    `Over ${comparison.firstYear} to ${comparison.lastYear} on cited returns, ${formatCurrency(initialWealth)} grew to ${formatCurrency(rebalanced.terminalWealth * initialWealth)} with annual rebalancing (${formatPercent(rebalanced.cagr, 2)} CAGR, ${formatPercent(rebalanced.maxDrawdown, 1)} max drawdown) against ${formatCurrency(drift.terminalWealth * initialWealth)} buy-and-hold (${formatPercent(drift.cagr, 2)} CAGR, ${formatPercent(drift.maxDrawdown, 1)} max drawdown), while drift moved the equity weight from ${formatPercent(comparison.initialEquityWeight, 1)} to ${formatPercent(comparison.finalEquityWeight, 1)}. Projected at the rebalanced CAGR over ${horizon} years, the 0.75% active fee drags ${formatCurrency(activeFund.feeDragDollars)} (${formatPercent(activeFund.percentOfEndingWealth, 1)} of ending wealth) against ${formatCurrency(indexEtf.feeDragDollars)} for the 0.05% index ETF. Past returns do not predict future results.`,
  ));
}

/**
 * Build the withdrawal rate selector buttons. Each button is at least 44 by
 * 44 pixels for touch accessibility and uses aria-pressed for the active
 * state. Clicking a button updates the active rate and re-renders.
 */
function buildWithdrawalRateButtons() {
  const fragment = document.createDocumentFragment();
  WITHDRAWAL_RATES.forEach((rate) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'withdrawal-rate-button';
    button.dataset.withdrawalRate = String(rate);
    button.setAttribute('aria-pressed', String(rate === state.withdrawalRate));
    button.textContent = `${(rate * 100).toFixed(0)}%`;
    button.addEventListener('click', () => {
      state.withdrawalRate = rate;
      updateWithdrawalRateButtons();
      scheduleRender(true);
    });
    fragment.append(button);
  });
  elements.withdrawalRateButtons.append(fragment);
}

function updateWithdrawalRateButtons() {
  elements.withdrawalRateButtons.querySelectorAll('.withdrawal-rate-button').forEach((button) => {
    button.setAttribute('aria-pressed', String(Number(button.dataset.withdrawalRate) === state.withdrawalRate));
  });
}

function withdrawalCard(label, value, note) {
  const card = htmlElement('div', 'withdrawal-card');
  card.append(
    htmlElement('span', 'withdrawal-card-label', label),
    htmlElement('strong', 'withdrawal-card-value', value),
    htmlElement('small', 'withdrawal-card-note', note),
  );
  return card;
}

/**
 * v10 sequence-of-returns withdrawal stress simulator. Built entirely with
 * createElement, createElementNS and textContent rather than any raw HTML
 * parsing sink, so user-controlled inputs can never inject markup. Every
 * number is computed from the bundled CITED_RETURNS table by
 * simulateWithdrawalCohorts, with nothing simulated or fabricated.
 */
function renderWithdrawalSimulator(sync) {
  const simulation = sync.withdrawalSimulation;
  const comparison = sync.withdrawalComparison;
  const container = elements.withdrawalResults;
  container.replaceChildren();

  const ratePercent = (simulation.withdrawalRate * 100).toFixed(0);
  elements.withdrawalSurvivalPill.textContent =
    `${simulation.survivedCount}/${simulation.totalCount} cohorts survive at ${ratePercent}%`;

  // Summary cards row.
  const cardGrid = htmlElement('div', 'withdrawal-card-grid');
  cardGrid.append(
    withdrawalCard(
      'Historical survival rate',
      `${simulation.survivedCount}/${simulation.totalCount}`,
      `${formatPercent(simulation.survivalRate, 1)} of rolling ${simulation.windowYears}-year windows from ${simulation.startYears[0]} to ${simulation.startYears[simulation.startYears.length - 1]}`,
    ),
    withdrawalCard(
      'Median outcome',
      formatPercent(simulation.medianTerminalBalance - 1, 1),
      `starting ${simulation.medianStartYear}, terminal balance ${(simulation.medianTerminalBalance).toFixed(2)}x after withdrawals`,
    ),
    withdrawalCard(
      'Worst starting year',
      String(simulation.worstStartYear),
      `terminal balance ${(simulation.worstTerminalBalance).toFixed(2)}x · best start ${simulation.bestStartYear} at ${(simulation.bestTerminalBalance).toFixed(2)}x`,
    ),
  );
  container.append(cardGrid);

  // Rate comparison strip.
  const rateStrip = htmlElement('div', 'withdrawal-card-grid');
  for (const entry of comparison) {
    const isActive = entry.withdrawalRate === simulation.withdrawalRate;
    rateStrip.append(withdrawalCard(
      `${(entry.withdrawalRate * 100).toFixed(0)}% withdrawal`,
      `${entry.survivedCount}/${entry.totalCount}`,
      `${formatPercent(entry.survivalRate, 1)} survival${isActive ? ' · selected' : ''}`,
    ));
  }
  container.append(rateStrip);

  // SVG trajectory chart built with safe DOM APIs only.
  const compact = container.clientWidth > 0 && container.clientWidth < 560;
  const width = compact ? 400 : 1080;
  const height = compact ? 300 : 360;
  const margin = { top: 20, right: 24, bottom: 48, left: compact ? 56 : 72 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const yearCount = simulation.windowYears;
  const allPaths = [simulation.medianPath, simulation.p10Path, simulation.worstPath];
  const highest = Math.max(...allPaths.flat(), 1);
  const maxY = highest * 1.08;
  const xScale = (index) => margin.left + (index / yearCount) * innerWidth;
  const yScale = (value) => margin.top + innerHeight - (value / maxY) * innerHeight;
  const yearTicks = [0, 0.25, 0.5, 0.75, 1].map((share) => Math.round(share * yearCount));
  const firstStartYear = simulation.startYears[0];

  const svg = svgElement('svg', {
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    'aria-labelledby': 'withdrawalSvgTitle withdrawalSvgDesc',
  });
  svg.append(
    svgElement('title', { id: 'withdrawalSvgTitle' }, 'Sequence-of-returns withdrawal survival trajectories'),
    svgElement(
      'desc',
      { id: 'withdrawalSvgDesc' },
      `Portfolio balance over ${yearCount} years at a ${ratePercent}% annual withdrawal rate across all rolling historical windows from the cited 1928-2025 return table. The median, tenth-percentile, and worst paths are shown.`,
    ),
  );

  for (const tick of chartTicks(0, maxY, 6)) {
    svg.append(
      svgElement('line', {
        class: 'chart-grid-line',
        x1: margin.left,
        x2: width - margin.right,
        y1: yScale(tick),
        y2: yScale(tick),
      }),
      svgElement(
        'text',
        { class: 'chart-tick-label', x: margin.left - 10, y: yScale(tick) + 4, 'text-anchor': 'end' },
        `${tick.toFixed(1)}x`,
      ),
    );
  }
  for (const tick of yearTicks) {
    svg.append(
      svgElement('line', {
        class: 'chart-grid-line',
        x1: xScale(tick),
        x2: xScale(tick),
        y1: margin.top,
        y2: height - margin.bottom,
      }),
      svgElement(
        'text',
        {
          class: 'chart-tick-label',
          x: xScale(tick),
          y: height - margin.bottom + 24,
          'text-anchor': tick === yearCount ? 'end' : 'middle',
        },
        `yr ${tick}`,
      ),
    );
  }
  svg.append(
    svgElement('line', {
      class: 'chart-axis',
      x1: margin.left,
      x2: width - margin.right,
      y1: height - margin.bottom,
      y2: height - margin.bottom,
    }),
    svgElement('line', {
      class: 'chart-axis',
      x1: margin.left,
      x2: margin.left,
      y1: margin.top,
      y2: height - margin.bottom,
    }),
    svgElement('text', {
      class: 'chart-axis-label',
      x: margin.left + innerWidth / 2,
      y: height - 6,
      'text-anchor': 'middle',
    }, 'Year of retirement'),
    svgElement('text', {
      class: 'chart-axis-label',
      transform: `rotate(-90 18 ${margin.top + innerHeight / 2})`,
      x: 18,
      y: margin.top + innerHeight / 2,
      'text-anchor': 'middle',
    }, 'Balance (growth of $1)'),
    svgElement('path', {
      class: 'withdrawal-line worst',
      d: svgPointPath(simulation.worstPath.map((value, index) => ({ x: index, y: value })), xScale, yScale),
    }),
    svgElement('path', {
      class: 'withdrawal-line p10',
      d: svgPointPath(simulation.p10Path.map((value, index) => ({ x: index, y: value })), xScale, yScale),
    }),
    svgElement('path', {
      class: 'withdrawal-line median',
      d: svgPointPath(simulation.medianPath.map((value, index) => ({ x: index, y: value })), xScale, yScale),
    }),
  );

  const legend = htmlElement('div', 'withdrawal-legend');
  for (const [className, label] of [['median', 'Median path'], ['p10', '10th percentile'], ['worst', 'Worst cohort']]) {
    const item = htmlElement('span', 'withdrawal-legend-item');
    const dot = htmlElement('span', `withdrawal-legend-dot ${className}`);
    dot.setAttribute('aria-hidden', 'true');
    item.append(dot, document.createTextNode(label));
    legend.append(item);
  }
  const chartFrame = htmlElement('div', 'chart-frame');
  chartFrame.append(svg);
  container.append(legend, chartFrame);

  // Narrative summary.
  const depletionText = simulation.earliestDepletionYear === null
    ? `No rolling ${simulation.windowYears}-year cohort was depleted at a ${ratePercent}% withdrawal rate.`
    : `The earliest depletion started in ${simulation.earliestDepletionStartYear} and ran out in ${simulation.earliestDepletionYear}.`;
  container.append(htmlElement(
    'p',
    'withdrawal-summary',
    `Across all ${simulation.totalCount} rolling ${simulation.windowYears}-year windows from ${simulation.startYears[0]} to ${simulation.startYears[simulation.startYears.length - 1]} on cited annual returns, ${simulation.survivedCount} cohorts (${formatPercent(simulation.survivalRate, 1)}) survived a steady ${ratePercent}% annual withdrawal with annual rebalancing. The median starting year ${simulation.medianStartYear} ended at ${simulation.medianTerminalBalance.toFixed(2)}x the starting balance after two decades of withdrawals. The worst starting year was ${simulation.worstStartYear}, ending at ${simulation.worstTerminalBalance.toFixed(2)}x. ${depletionText} Past returns do not predict future results.`,
  ));

  container.append(htmlElement(
    'p',
    'withdrawal-disclaimer',
    'Historical simulation only. This replays real cited annual returns from 1928 to 2025 against a fixed withdrawal rate and annual rebalancing. It is not financial advice, a recommendation, or a prediction. Sequence-of-returns risk means the order of returns matters as much as the average, and future markets can differ from every historical window shown here.',
  ));
}

const REGIME_VIEW_LABELS = Object.freeze({
  calm: 'Calm Years',
  stress: 'Stress Years (S&P < -10%)',
  shift: 'Shift Δρ',
});

/**
 * Build the three regime-correlation view selector buttons. Each button is
 * at least 44 by 44 pixels for touch accessibility and uses aria-pressed
 * for the active state.
 */
function buildRegimeCorrelationViewButtons() {
  const fragment = document.createDocumentFragment();
  REGIME_CORRELATION_VIEWS.forEach((view) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'regime-correlation-view-button';
    button.dataset.view = view;
    button.setAttribute('aria-pressed', String(view === state.regimeCorrelationView));
    button.textContent = REGIME_VIEW_LABELS[view];
    button.addEventListener('click', () => {
      state.regimeCorrelationView = view;
      updateRegimeCorrelationViewButtons();
      if (state.latestRegimeCorrelation) {
        renderRegimeCorrelationMatrix(state.latestRegimeCorrelation);
      }
    });
    fragment.append(button);
  });
  elements.regimeCorrelationViewButtons.append(fragment);
}

function updateRegimeCorrelationViewButtons() {
  elements.regimeCorrelationViewButtons.querySelectorAll('.regime-correlation-view-button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.view === state.regimeCorrelationView));
  });
}

/**
 * Pick a contrasting text color (near-black or near-white) for a heatmap
 * cell background so the numeric value always meets WCAG AA 4.5:1 contrast.
 * The background lightness is computed from the correlation value mapped
 * through a diverging scale.
 */
function heatmapTextColor(backgroundLuminance) {
  return backgroundLuminance > 0.179 ? '#111a29' : '#f4f7fb';
}

/**
 * Relative luminance of an sRGB hex color, per WCAG 2.x.
 */
function relativeLuminance(hex) {
  const value = hex.replace('#', '');
  const channels = [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16) / 255);
  const linear = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

/**
 * Map a correlation value in [-1, 1] to a diverging background hex color.
 * Negative values shade toward a warm red, positive toward a cool blue,
 * zero is near-neutral. The exact hue is decorative; every cell also
 * carries its numeric rho value as text so color is never the sole carrier.
 */
function correlationBackgroundColor(value, isShift) {
  const clamped = Math.max(-1, Math.min(1, value));
  if (isShift) {
    // Shift matrix: diverging around zero, red for negative, green for positive.
    const intensity = Math.abs(clamped);
    if (clamped < 0) {
      const r = Math.round(255 - intensity * 55);
      const g = Math.round(220 - intensity * 160);
      const b = Math.round(220 - intensity * 160);
      return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    }
    const r = Math.round(220 - intensity * 160);
    const g = Math.round(255 - intensity * 55);
    const b = Math.round(220 - intensity * 160);
    return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }
  // Correlation matrix: diverging around zero, red for negative, blue for positive.
  const intensity = Math.abs(clamped);
  if (clamped < 0) {
    const r = Math.round(255 - intensity * 40);
    const g = Math.round(225 - intensity * 165);
    const b = Math.round(225 - intensity * 165);
    return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }
  const r = Math.round(225 - intensity * 165);
  const g = Math.round(225 - intensity * 120);
  const b = Math.round(255 - intensity * 40);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function formatRho(value) {
  return value.toFixed(3);
}

function formatDelta(value) {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(3)}`;
}

/**
 * Render just the matrix heatmap for the currently active view. Called both
 * from the full panel render and from view-button clicks.
 */
function renderRegimeCorrelationMatrix(breakdown) {
  const container = elements.regimeCorrelationResults;
  const existing = container.querySelector('.regime-correlation-matrix-wrap');
  if (existing) existing.remove();

  const view = state.regimeCorrelationView;
  const isShift = view === 'shift';
  const matrix = isShift ? breakdown.matrices.shift
    : view === 'stress' ? breakdown.matrices.stress
      : breakdown.matrices.calm;
  const assetIds = breakdown.assetIds;
  const assetLabels = breakdown.assetLabels;
  const size = assetIds.length;

  const wrap = htmlElement('div', 'regime-correlation-matrix-wrap');
  wrap.setAttribute('tabindex', '0');
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', `Correlation matrix: ${REGIME_VIEW_LABELS[view]}`);

  const table = htmlElement('table', 'regime-correlation-table');
  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  headRow.append(htmlElement('th', 'regime-correlation-corner', ''));
  assetIds.forEach((id) => {
    const th = htmlElement('th', 'regime-correlation-col-head', assetLabels[id]);
    th.scope = 'col';
    headRow.append(th);
  });
  thead.append(headRow);
  table.append(thead);

  const tbody = document.createElement('tbody');
  for (let row = 0; row < size; row += 1) {
    const tr = document.createElement('tr');
    const rowHead = htmlElement('th', 'regime-correlation-row-head', assetLabels[assetIds[row]]);
    rowHead.scope = 'row';
    tr.append(rowHead);
    for (let column = 0; column < size; column += 1) {
      const value = matrix[row][column];
      const td = document.createElement('td');
      td.className = 'regime-correlation-cell';
      const bg = correlationBackgroundColor(value, isShift);
      td.style.backgroundColor = bg;
      td.style.color = heatmapTextColor(relativeLuminance(bg));
      const rhoText = htmlElement('span', 'regime-correlation-rho', isShift ? formatDelta(value) : formatRho(value));
      td.append(rhoText);
      if (isShift && row !== column) {
        const badge = htmlElement('span', 'regime-correlation-delta-badge', value > 0 ? 'up' : value < 0 ? 'down' : 'flat');
        badge.setAttribute('aria-hidden', 'true');
        td.append(badge);
      }
      tr.append(td);
    }
    tbody.append(tr);
  }
  table.append(tbody);
  wrap.append(table);
  container.prepend(wrap);
}

/**
 * v11 regime-conditional correlation and diversification breakdown panel.
 * Built entirely with createElement, createElementNS and textContent rather
 * than any raw HTML parsing sink. Every number is computed from the bundled
 * CITED_RETURNS table by regimeCorrelationBreakdown.
 */
function renderRegimeCorrelation(sync) {
  const breakdown = sync.regimeCorrelation;
  state.latestRegimeCorrelation = breakdown;
  const container = elements.regimeCorrelationResults;
  container.replaceChildren();

  const { partition, diversification } = breakdown;

  elements.regimeCorrelationSamplePill.textContent =
    `Calm N=${partition.calmCount} · Stress N=${partition.stressCount}`;

  // Diversification metric cards.
  const cardGrid = htmlElement('div', 'regime-correlation-card-grid');
  const card = (label, value, note) => {
    const el = htmlElement('div', 'regime-correlation-card');
    el.append(
      htmlElement('span', 'regime-correlation-card-label', label),
      htmlElement('strong', 'regime-correlation-card-value', value),
      htmlElement('small', 'regime-correlation-card-note', note),
    );
    return el;
  };
  cardGrid.append(
    card(
      'Effective bets (calm)',
      diversification.calm.nEff.toFixed(2),
      `N_eff = 1/(w'Rw) across ${partition.calmCount} calm years`,
    ),
    card(
      'Effective bets (stress)',
      diversification.stress.nEff.toFixed(2),
      `N_eff across ${partition.stressCount} crisis years (S&P < -10%)`,
    ),
    card(
      'Bets lost in crisis',
      formatDelta(diversification.nEffShift),
      'stress N_eff minus calm N_eff; negative means diversification collapsed',
    ),
    card(
      'Diversification ratio shift',
      formatDelta(diversification.ratioShift),
      `calm ${diversification.calm.ratio.toFixed(3)} vs stress ${diversification.stress.ratio.toFixed(3)}`,
    ),
  );
  container.append(cardGrid);

  // Matrix heatmap for the active view.
  renderRegimeCorrelationMatrix(breakdown);

  // Narrative summary.
  const summary = htmlElement('p', 'regime-correlation-summary');
  summary.textContent =
    `Across the cited 1928-2025 annual returns, ${partition.calmCount} years had a non-negative S&P 500 return (calm) and ${partition.stressCount} years had a S&P 500 loss worse than -10% (stress). `
    + `Your portfolio's effective number of independent bets moves from ${diversification.calm.nEff.toFixed(2)} in calm years to ${diversification.stress.nEff.toFixed(2)} in stress years (${formatDelta(diversification.nEffShift)}). `
    + `The diversification ratio moves from ${diversification.calm.ratio.toFixed(3)} to ${diversification.stress.ratio.toFixed(3)} (${formatDelta(diversification.ratioShift)}). `
    + 'Correlations tend to rise in crises, so diversification that looks strong in calm markets can collapse when it is needed most. Past correlations do not predict future ones.';
  container.append(summary);

  const disclaimer = htmlElement('p', 'regime-correlation-disclaimer');
  disclaimer.textContent =
    'Historical analysis only. Every value is computed from the bundled cited 1928-2025 annual return table. The six-asset portfolio is mapped onto the four cited series (international equities and REITs use the S&P 500). This is not financial advice, a recommendation, or a prediction.';
  container.append(disclaimer);
}

/**
 * Export all three correlation matrices plus the shift matrix and the
 * diversification metrics as an OWASP-safe CSV file.
 */
function exportRegimeCorrelationCsv() {
  if (!state.latestRegimeCorrelation) return;
  const rows = buildRegimeCorrelationCsvRows(state.latestRegimeCorrelation, csvCell);
  downloadFile(
    'quantscout-regime-correlation.csv',
    toCsv(rows),
    'text/csv',
  );
}

const DRAWDOWN_VIEW_LABELS = Object.freeze({
  curve: 'Underwater Curve',
  episodes: 'Top Episodes',
  compare: 'Policy Compare',
});

/**
 * Build the three drawdown view selector buttons. Each button is at least 44
 * by 44 pixels for touch accessibility and uses aria-pressed for the active
 * state.
 */
function buildDrawdownViewButtons() {
  const fragment = document.createDocumentFragment();
  DRAWDOWN_VIEWS.forEach((view) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'drawdown-view-button';
    button.dataset.view = view;
    button.setAttribute('aria-pressed', String(view === state.drawdownView));
    button.textContent = DRAWDOWN_VIEW_LABELS[view];
    button.addEventListener('click', () => {
      state.drawdownView = view;
      updateDrawdownViewButtons();
      if (state.latestDrawdownAnalysis) {
        renderDrawdownAnalyzer({ drawdownAnalysis: state.latestDrawdownAnalysis });
      }
    });
    fragment.append(button);
  });
  elements.drawdownViewButtons.append(fragment);
}

function updateDrawdownViewButtons() {
  elements.drawdownViewButtons.querySelectorAll('.drawdown-view-button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.view === state.drawdownView));
  });
}

function drawdownCard(label, value, note) {
  const card = htmlElement('div', 'drawdown-card');
  card.append(
    htmlElement('span', 'drawdown-card-label', label),
    htmlElement('strong', 'drawdown-card-value', value),
    htmlElement('small', 'drawdown-card-note', note),
  );
  return card;
}

/**
 * Render the underwater equity curve SVG for both policies. Built entirely
 * with createElementNS and textContent. The y axis shows drawdown percentage
 * below the high-water mark (0% at top, deeper underwater toward the bottom).
 */
function renderDrawdownCurve(analysis, container) {
  const compact = container.clientWidth > 0 && container.clientWidth < 560;
  const width = compact ? 400 : 1080;
  const height = compact ? 300 : 360;
  const margin = { top: 20, right: 24, bottom: 48, left: compact ? 56 : 72 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const rebalancedUnderwater = analysis.rebalanced.underwaterSeries;
  const driftUnderwater = analysis.buyAndHold.underwaterSeries;
  const yearLabels = analysis.rebalanced.yearLabels;
  const pointCount = rebalancedUnderwater.length;
  const maxDD = Math.max(...rebalancedUnderwater, ...driftUnderwater, 0.01);
  const maxY = Math.ceil(maxDD * 10) / 10 + 0.05;

  const xScale = (index) => margin.left + (index / (pointCount - 1)) * innerWidth;
  const yScale = (value) => margin.top + (value / maxY) * innerHeight;

  const svg = svgElement('svg', {
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    'aria-labelledby': 'drawdownSvgTitle drawdownSvgDesc',
  });
  svg.append(
    svgElement('title', { id: 'drawdownSvgTitle' }, 'Underwater equity curve: drawdown below high-water mark'),
    svgElement(
      'desc',
      { id: 'drawdownSvgDesc' },
      `Drawdown percentage below the running peak from ${analysis.firstYear} to ${analysis.lastYear} for annual rebalancing and buy-and-hold drift on cited annual returns.`,
    ),
  );

  // Y-axis gridlines and labels (drawdown %).
  const yTickCount = 5;
  for (let tickIndex = 0; tickIndex <= yTickCount; tickIndex += 1) {
    const value = (maxY * tickIndex) / yTickCount;
    svg.append(
      svgElement('line', {
        class: 'chart-grid-line',
        x1: margin.left,
        x2: width - margin.right,
        y1: yScale(value),
        y2: yScale(value),
      }),
      svgElement(
        'text',
        { class: 'chart-tick-label', x: margin.left - 10, y: yScale(value) + 4, 'text-anchor': 'end' },
        `-${(value * 100).toFixed(0)}%`,
      ),
    );
  }

  // X-axis year ticks.
  const yearTickShares = [0, 0.25, 0.5, 0.75, 1];
  for (const share of yearTickShares) {
    const index = Math.round(share * (pointCount - 1));
    svg.append(svgElement(
      'text',
      {
        class: 'chart-tick-label',
        x: xScale(index),
        y: height - margin.bottom + 24,
        'text-anchor': share === 1 ? 'end' : share === 0 ? 'start' : 'middle',
      },
      String(yearLabels[index]),
    ));
  }

  svg.append(
    svgElement('line', {
      class: 'chart-axis',
      x1: margin.left,
      x2: width - margin.right,
      y1: margin.top,
      y2: margin.top,
    }),
    svgElement('line', {
      class: 'chart-axis',
      x1: margin.left,
      x2: margin.left,
      y1: margin.top,
      y2: height - margin.bottom,
    }),
    svgElement('text', {
      class: 'chart-axis-label',
      x: margin.left + innerWidth / 2,
      y: height - 6,
      'text-anchor': 'middle',
    }, 'Year'),
    svgElement('text', {
      class: 'chart-axis-label',
      transform: `rotate(-90 18 ${margin.top + innerHeight / 2})`,
      x: 18,
      y: margin.top + innerHeight / 2,
      'text-anchor': 'middle',
    }, 'Drawdown below peak'),
    svgElement('path', {
      class: 'drawdown-line rebalanced',
      d: svgPointPath(rebalancedUnderwater.map((value, index) => ({ x: index, y: value })), xScale, yScale),
    }),
    svgElement('path', {
      class: 'drawdown-line drift',
      d: svgPointPath(driftUnderwater.map((value, index) => ({ x: index, y: value })), xScale, yScale),
    }),
  );

  const legend = htmlElement('div', 'drawdown-legend');
  for (const [className, label] of [['rebalanced', 'Annual rebalanced'], ['drift', 'Buy-and-hold drift']]) {
    const item = htmlElement('span', 'drawdown-legend-item');
    const dot = htmlElement('span', `drawdown-legend-dot ${className}`);
    dot.setAttribute('aria-hidden', 'true');
    item.append(dot, document.createTextNode(label));
    legend.append(item);
  }
  const chartFrame = htmlElement('div', 'chart-frame');
  chartFrame.append(svg);
  container.append(legend, chartFrame);
}

/**
 * Render the top worst episodes table for a single policy.
 */
function renderDrawdownEpisodeTable(episodes, policyLabel) {
  const wrap = htmlElement('div', 'drawdown-table-wrap');
  wrap.setAttribute('tabindex', '0');
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', `Top worst drawdown episodes: ${policyLabel}`);

  const table = htmlElement('table', 'drawdown-table');
  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  for (const header of ['Episode', 'Peak', 'Trough', 'Recovery', 'Max DD', 'Underwater']) {
    const th = htmlElement('th', null, header);
    th.scope = 'col';
    headRow.append(th);
  }
  thead.append(headRow);
  table.append(thead);

  const tbody = document.createElement('tbody');
  episodes.forEach((episode, index) => {
    const tr = document.createElement('tr');
    const rowHead = htmlElement('th', null, `#${index + 1}`);
    rowHead.scope = 'row';
    tr.append(rowHead);
    tr.append(htmlElement('td', null, String(episode.peakYear)));
    tr.append(htmlElement('td', null, String(episode.troughYear)));
    const recoveryCell = htmlElement('td', null, episode.recoveryYear === null ? 'not yet' : String(episode.recoveryYear));
    if (episode.ongoing) {
      const badge = htmlElement('span', 'drawdown-ongoing-badge', 'ongoing');
      badge.setAttribute('aria-hidden', 'true');
      recoveryCell.append(badge);
    }
    tr.append(recoveryCell);
    tr.append(htmlElement('td', null, formatPercent(episode.maxDrawdown, 1)));
    tr.append(htmlElement('td', null, `${episode.underwaterYears}y`));
    tbody.append(tr);
  });
  table.append(tbody);
  wrap.append(table);
  return wrap;
}

/**
 * v12 historical crisis drawdown and recovery-time underwater analyzer panel.
 * Built entirely with createElement, createElementNS and textContent rather
 * than any raw HTML parsing sink. Every number is computed from the bundled
 * CITED_RETURNS table by drawdownRecoveryAnalysis.
 */
function renderDrawdownAnalyzer(sync) {
  const analysis = sync.drawdownAnalysis;
  state.latestDrawdownAnalysis = analysis;
  const container = elements.drawdownResults;
  container.replaceChildren();

  elements.drawdownSamplePill.textContent =
    `${analysis.firstYear}-${analysis.lastYear} · ${analysis.yearCount} years`;

  // Summary cards row: side-by-side policy comparison.
  const cardGrid = htmlElement('div', 'drawdown-card-grid');
  cardGrid.append(
    drawdownCard(
      'Max drawdown (rebalanced)',
      formatPercent(analysis.rebalanced.maxDrawdown, 1),
      `peak ${analysis.rebalanced.maxDrawdownPeakYear}, trough ${analysis.rebalanced.maxDrawdownTroughYear}`,
    ),
    drawdownCard(
      'Max drawdown (buy-and-hold)',
      formatPercent(analysis.buyAndHold.maxDrawdown, 1),
      `peak ${analysis.buyAndHold.maxDrawdownPeakYear}, trough ${analysis.buyAndHold.maxDrawdownTroughYear}`,
    ),
    drawdownCard(
      'Longest underwater (rebalanced)',
      `${analysis.rebalanced.longestUnderwaterYears} years`,
      `from peak ${analysis.rebalanced.longestUnderwaterPeakYear}`,
    ),
    drawdownCard(
      'Longest underwater (buy-and-hold)',
      `${analysis.buyAndHold.longestUnderwaterYears} years`,
      `from peak ${analysis.buyAndHold.longestUnderwaterPeakYear}`,
    ),
  );
  container.append(cardGrid);

  // View-specific content.
  if (state.drawdownView === 'curve') {
    renderDrawdownCurve(analysis, container);
  } else if (state.drawdownView === 'episodes') {
    container.append(htmlElement('h3', 'drawdown-subhead', 'Top worst episodes: annual rebalanced'));
    container.append(renderDrawdownEpisodeTable(analysis.rebalancedTopEpisodes, 'annual rebalanced'));
    container.append(htmlElement('h3', 'drawdown-subhead', 'Top worst episodes: buy-and-hold drift'));
    container.append(renderDrawdownEpisodeTable(analysis.buyAndHoldTopEpisodes, 'buy-and-hold drift'));
  } else if (state.drawdownView === 'compare') {
    renderDrawdownCurve(analysis, container);
    container.append(htmlElement('h3', 'drawdown-subhead', 'Top worst episodes: annual rebalanced'));
    container.append(renderDrawdownEpisodeTable(analysis.rebalancedTopEpisodes, 'annual rebalanced'));
    container.append(htmlElement('h3', 'drawdown-subhead', 'Top worst episodes: buy-and-hold drift'));
    container.append(renderDrawdownEpisodeTable(analysis.buyAndHoldTopEpisodes, 'buy-and-hold drift'));
  }

  // Narrative summary.
  const worstRebalanced = analysis.rebalancedTopEpisodes[0];
  const worstDrift = analysis.buyAndHoldTopEpisodes[0];
  const summary = htmlElement('p', 'drawdown-summary');
  summary.textContent =
    `Across the cited ${analysis.firstYear} to ${analysis.lastYear} annual returns, the annual-rebalanced portfolio suffered a maximum peak-to-trough drawdown of ${formatPercent(analysis.rebalanced.maxDrawdown, 1)} (peak ${analysis.rebalanced.maxDrawdownPeakYear}, trough ${analysis.rebalanced.maxDrawdownTroughYear}) and spent at most ${analysis.rebalanced.longestUnderwaterYears} years below its prior high-water mark. `
    + `Buy-and-hold drift reached ${formatPercent(analysis.buyAndHold.maxDrawdown, 1)} (peak ${analysis.buyAndHold.maxDrawdownPeakYear}, trough ${analysis.buyAndHold.maxDrawdownTroughYear}) with a longest underwater stretch of ${analysis.buyAndHold.longestUnderwaterYears} years. `
    + `The worst rebalanced episode peaked in ${worstRebalanced.peakYear} and troughed in ${worstRebalanced.troughYear} at ${formatPercent(worstRebalanced.maxDrawdown, 1)}; the worst drift episode peaked in ${worstDrift.peakYear} and troughed in ${worstDrift.troughYear} at ${formatPercent(worstDrift.maxDrawdown, 1)}. `
    + 'Every episode is computed directly from the cited return table. Past drawdowns do not predict future ones.';
  container.append(summary);

  const disclaimer = htmlElement('p', 'drawdown-disclaimer');
  disclaimer.textContent =
    'Historical analysis only. Every value is computed from the bundled cited 1928-2025 annual return table. The six-asset portfolio is mapped onto the four cited series (international equities and REITs use the S&P 500). Annual data hides within-year drawdowns. This is not financial advice, a recommendation, or a prediction.';
  container.append(disclaimer);
}

/**
 * Export the drawdown and recovery analysis as an OWASP-safe CSV file.
 */
function exportDrawdownCsv() {
  if (!state.latestDrawdownAnalysis) return;
  const rows = buildDrawdownRecoveryCsvRows(state.latestDrawdownAnalysis, csvCell);
  downloadFile(
    'quantscout-drawdown-recovery.csv',
    toCsv(rows),
    'text/csv',
  );
}

const ROLLING_WINDOW_VIEW_LABELS = Object.freeze({
  5: '5Y',
  10: '10Y',
  20: '20Y',
  30: '30Y',
});

/**
 * Build the four rolling-window horizon selector buttons. Each button is at
 * least 44 by 44 pixels for touch accessibility and uses aria-pressed for
 * the active state.
 */
function buildRollingWindowsViewButtons() {
  const fragment = document.createDocumentFragment();
  for (const horizon of ROLLING_WINDOW_VIEWS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'rolling-windows-view-button';
    button.dataset.horizon = String(horizon);
    button.textContent = ROLLING_WINDOW_VIEW_LABELS[horizon];
    button.setAttribute('aria-pressed', String(horizon === state.rollingWindowsView));
    button.addEventListener('click', () => {
      state.rollingWindowsView = horizon;
      updateRollingWindowsViewButtons();
      if (state.latestRollingWindowAnalysis) {
        renderRollingWindowsExplorer({ rollingWindowAnalysis: state.latestRollingWindowAnalysis });
      }
    });
    fragment.append(button);
  }
  elements.rollingWindowsViewButtons.append(fragment);
}

function updateRollingWindowsViewButtons() {
  elements.rollingWindowsViewButtons.querySelectorAll('.rolling-windows-view-button').forEach((button) => {
    button.setAttribute('aria-pressed', String(Number(button.dataset.horizon) === state.rollingWindowsView));
  });
}

function rollingWindowsCard(label, value, note) {
  const card = htmlElement('div', 'rolling-windows-card');
  card.append(
    htmlElement('span', 'rolling-windows-card-label', label),
    htmlElement('strong', 'rolling-windows-card-value', value),
    htmlElement('small', 'rolling-windows-card-note', note),
  );
  return card;
}

/**
 * Render the SVG strip plot showing every rolling-window CAGR for the
 * selected horizon. Each dot is one window, positioned by start year on the
 * x-axis and CAGR on the y-axis. Built entirely with createElementNS and
 * textContent.
 */
function renderRollingWindowsChart(horizonData, container) {
  const { windows, stats } = horizonData;
  const width = 720;
  const height = 280;
  const margin = { top: 20, right: 20, bottom: 40, left: 60 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const cagrs = windows.map((w) => w.cagr);
  const minCagr = Math.min(...cagrs, 0);
  const maxCagr = Math.max(...cagrs, 0);
  const range = maxCagr - minCagr || 1;
  const paddedMin = minCagr - range * 0.05;
  const paddedMax = maxCagr + range * 0.05;

  const xScale = (index) =>
    margin.left + (index / Math.max(1, windows.length - 1)) * innerWidth;
  const yScale = (cagr) =>
    margin.top + (1 - (cagr - paddedMin) / (paddedMax - paddedMin)) * innerHeight;

  const svg = svgElement('svg', {
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    'aria-label': `${horizonData.horizon}-year rolling window CAGR distribution`,
    class: 'rolling-windows-chart',
  });
  svg.append(
    svgElement('title', { id: 'rollingWindowsSvgTitle' }, `${horizonData.horizon}-year rolling window CAGR distribution`),
  );

  // Zero line.
  if (paddedMin < 0 && paddedMax > 0) {
    const zeroY = yScale(0);
    svg.append(svgElement('line', {
      x1: margin.left,
      y1: zeroY,
      x2: width - margin.right,
      y2: zeroY,
      class: 'rolling-windows-zero-line',
    }));
  }

  // Median line.
  const medianY = yScale(stats.medianCagr);
  svg.append(svgElement('line', {
    x1: margin.left,
    y1: medianY,
    x2: width - margin.right,
    y2: medianY,
    class: 'rolling-windows-median-line',
  }));

  // Axis lines.
  svg.append(
    svgElement('line', {
      x1: margin.left,
      y1: margin.top,
      x2: margin.left,
      y2: height - margin.bottom,
      class: 'rolling-windows-axis',
    }),
    svgElement('line', {
      x1: margin.left,
      y1: height - margin.bottom,
      x2: width - margin.right,
      y2: height - margin.bottom,
      class: 'rolling-windows-axis',
    }),
  );

  // Y-axis tick labels.
  const tickCount = 5;
  for (let tick = 0; tick <= tickCount; tick += 1) {
    const value = paddedMin + (tick / tickCount) * (paddedMax - paddedMin);
    const y = yScale(value);
    svg.append(
      svgElement('line', {
        x1: margin.left - 4,
        y1: y,
        x2: margin.left,
        y2: y,
        class: 'rolling-windows-axis',
      }),
      svgElement('text', {
        x: margin.left - 8,
        y: y + 4,
        'text-anchor': 'end',
        class: 'rolling-windows-tick-label',
      }, `${(value * 100).toFixed(0)}%`),
    );
  }

  // X-axis tick labels (first, middle, last start year).
  const xTickIndices = [0, Math.floor((windows.length - 1) / 2), windows.length - 1];
  for (const index of xTickIndices) {
    if (index < 0 || index >= windows.length) continue;
    const x = xScale(index);
    svg.append(
      svgElement('text', {
        x,
        y: height - margin.bottom + 20,
        'text-anchor': 'middle',
        class: 'rolling-windows-tick-label',
      }, String(windows[index].startYear)),
    );
  }

  // One dot per window.
  for (let index = 0; index < windows.length; index += 1) {
    const window = windows[index];
    const isWorst = window === stats.worst;
    const isBest = window === stats.best;
    let dotClass = 'rolling-windows-dot';
    if (isWorst) dotClass += ' worst';
    if (isBest) dotClass += ' best';
    svg.append(svgElement('circle', {
      cx: xScale(index),
      cy: yScale(window.cagr),
      r: isWorst || isBest ? 5 : 3,
      class: dotClass,
    }));
  }

  // Axis labels.
  svg.append(
    svgElement('text', {
      x: margin.left + innerWidth / 2,
      y: height - 4,
      'text-anchor': 'middle',
      class: 'rolling-windows-axis-label',
    }, 'Window start year'),
    svgElement('text', {
      x: 14,
      y: margin.top + innerHeight / 2,
      'text-anchor': 'middle',
      class: 'rolling-windows-axis-label',
      transform: `rotate(-90 14 ${margin.top + innerHeight / 2})`,
    }, 'CAGR'),
  );

  const frame = htmlElement('div', 'chart-frame rolling-windows-chart-frame');
  frame.append(svg);
  container.append(frame);
}

/**
 * v13 rolling multi-horizon return and sequence-of-returns risk distribution
 * explorer. Built entirely with createElement, createElementNS and
 * textContent rather than any raw HTML parsing sink. Every number is computed
 * from the bundled CITED_RETURNS table by rollingWindowAnalysis, with nothing
 * simulated or fabricated.
 */
function renderRollingWindowsExplorer(sync) {
  const analysis = sync.rollingWindowAnalysis;
  state.latestRollingWindowAnalysis = analysis;
  const container = elements.rollingWindowsResults;
  container.replaceChildren();

  elements.rollingWindowsSamplePill.textContent =
    `${analysis.firstYear}-${analysis.lastYear} · ${analysis.yearCount} years`;

  const horizon = state.rollingWindowsView;
  const horizonData = analysis.horizons[horizon];
  const { stats } = horizonData;

  // Summary cards row.
  const cardGrid = htmlElement('div', 'rolling-windows-card-grid');
  cardGrid.append(
    rollingWindowsCard(
      'Best window',
      formatPercent(stats.best.cagr, 2),
      `${stats.best.startYear} to ${stats.best.endYear}`,
    ),
    rollingWindowsCard(
      'Median window',
      formatPercent(stats.medianCagr, 2),
      `${stats.count} rolling ${horizon}-year windows`,
    ),
    rollingWindowsCard(
      '10th percentile',
      formatPercent(stats.p10Cagr, 2),
      '1 in 10 windows did worse',
    ),
    rollingWindowsCard(
      'Worst window',
      formatPercent(stats.worst.cagr, 2),
      `${stats.worst.startYear} to ${stats.worst.endYear}`,
    ),
    rollingWindowsCard(
      'Probability of loss',
      formatPercent(stats.probLoss, 1),
      `${stats.lossCount} of ${stats.count} windows negative`,
    ),
    rollingWindowsCard(
      'Best to worst spread',
      formatPercent(stats.best.cagr - stats.worst.cagr, 1),
      'sequence-of-returns gap',
    ),
  );
  container.append(cardGrid);

  // SVG strip plot.
  renderRollingWindowsChart(horizonData, container);

  // Narrative summary.
  const summary = htmlElement('p', 'rolling-windows-summary');
  summary.textContent =
    `Sliding a ${horizon}-year window one year at a time across the cited ${analysis.firstYear} to ${analysis.lastYear} annual returns gives ${stats.count} overlapping windows for the current allocation. `
    + `The best window starts in ${stats.best.startYear} and compounds at ${formatPercent(stats.best.cagr, 2)} a year; the worst starts in ${stats.worst.startYear} at ${formatPercent(stats.worst.cagr, 2)}. `
    + `The median window returned ${formatPercent(stats.medianCagr, 2)} annualized, the 10th percentile ${formatPercent(stats.p10Cagr, 2)}, and ${formatPercent(stats.probLoss, 1)} of windows lost money over the full ${horizon} years. `
    + `The gap between the best and worst start years is ${formatPercent(stats.best.cagr - stats.worst.cagr, 1)} annualized, which is the sequence-of-returns risk that a single expected-return number hides. `
    + 'Every window is computed directly from the cited return table. Past rolling returns do not predict future ones.';
  container.append(summary);

  const disclaimer = htmlElement('p', 'rolling-windows-disclaimer');
  disclaimer.textContent =
    'Historical analysis only. Every value is computed from the bundled cited 1928-2025 annual return table. The six-asset portfolio is mapped onto the four cited series (international equities and REITs use the S&P 500). Annual rebalancing resets weights each year. Overlapping windows are not independent observations. This is not financial advice, a recommendation, or a prediction.';
  container.append(disclaimer);
}

/**
 * Export the rolling window analysis as an OWASP-safe CSV file.
 */
function exportRollingWindowsCsv() {
  if (!state.latestRollingWindowAnalysis) return;
  const rows = buildRollingWindowsCsvRows(state.latestRollingWindowAnalysis, csvCell);
  downloadFile(
    'quantscout-rolling-windows.csv',
    toCsv(rows),
    'text/csv',
  );
}

function renderAssumptionNote() {
  const stocks = ASSET_CLASSES.find((asset) => asset.id === 'usEquities');
  const longRun = citedReturnSummary('usEquities');
  elements.assumptionNote.textContent =
    `US stocks averaged ${formatPercent(longRun.arithmeticMean, 1)} a year from ${longRun.firstYear} to ${longRun.lastYear}, or ${formatPercent(longRun.compoundReturn, 1)} compounded. The app assumes ${formatPercent(stocks.expectedReturn, 1)} for the future on purpose. One country's unusually good century is not a promise, and a lower number makes a savings plan less likely to fall short. It is a cautious choice, not a forecast or a fitted value.`;
}

function formatEvidenceValue(key, value) {
  if (!Number.isFinite(value)) return String(value);
  const percentKeys = new Set(['weight', 'threshold', 'equityShare', 'riskCap', 'annualFeeRate', 'lowFeeRate', 'highFeeRate']);
  const currencyKeys = new Set(['monthlyExpenses', 'cashSavings', 'targetCash', 'shortfall']);
  if (percentKeys.has(key)) return formatPercent(value, key === 'annualFeeRate' || key.endsWith('FeeRate') ? 2 : 1);
  if (currencyKeys.has(key)) return formatCurrency(value);
  if (key === 'horizonYears') return `${value}y`;
  if (key === 'riskScore') return `${value.toFixed(1)}/10`;
  if (Math.abs(value) < 1) return value.toFixed(3);
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function renderDecisionAssistant(decision) {
  elements.assistantSummary.textContent = decision.summary;
  elements.insightList.replaceChildren();
  const fragment = document.createDocumentFragment();

  decision.insights.forEach((insight) => {
    const card = document.createElement('article');
    card.className = 'insight-card';
    card.dataset.severity = insight.severity;

    const topLine = document.createElement('div');
    topLine.className = 'insight-topline';
    const title = document.createElement('h3');
    title.textContent = insight.title;
    const badge = document.createElement('span');
    badge.className = `severity-badge ${insight.severity}`;
    badge.textContent = insight.severity;
    topLine.append(title, badge);

    const explanation = document.createElement('p');
    explanation.textContent = insight.explanation;
    const action = document.createElement('p');
    action.className = 'insight-action';
    action.textContent = insight.action;

    const evidence = document.createElement('div');
    evidence.className = 'insight-evidence';
    Object.entries(insight.evidence).slice(0, 6).forEach(([key, value]) => {
      const chip = document.createElement('span');
      chip.className = 'evidence-chip';
      chip.textContent = `${key}: ${formatEvidenceValue(key, value)}`;
      evidence.append(chip);
    });

    card.append(topLine, explanation, action, evidence);
    fragment.append(card);
  });

  elements.insightList.append(fragment);
}

function roundMetric(value, digits = 6) {
  return Number.isFinite(value) ? Number(value.toFixed(digits)) : null;
}

const COHORT_COMPACT_WIDTH = 560;

function cohortDollars(value) {
  return formatCurrency(value * SEQUENCE_STARTING_BALANCE);
}

function cohortHighestRateText(rate) {
  if (rate === null) return 'under 3.0%';
  return rate >= SEQUENCE_MAX_RATE ? '6.0% (slider top)' : formatPercent(rate, 1);
}

function cohortFundedText(result) {
  return `${result.yearsFunded}/${result.windowYears}`;
}

function selectedCohort() {
  return state.latestCohortAnalysis.cohorts.find((cohort) => cohort.startYear === state.cohortStartYear);
}

/**
 * Build the four cohort selector buttons. Each is at least 44 by 44 pixels
 * and uses aria-pressed for the active state.
 */
function buildCohortButtons() {
  const fragment = document.createDocumentFragment();
  for (const { startYear, name } of SEQUENCE_COHORTS) {
    const button = htmlElement('button', 'cohort-button');
    button.type = 'button';
    button.dataset.startYear = String(startYear);
    button.setAttribute('aria-pressed', String(startYear === state.cohortStartYear));
    button.append(
      htmlElement('strong', null, `${startYear} ${name}`),
      htmlElement('span', null, `${cohortWindowYears(startYear)} years of data`),
    );
    button.addEventListener('click', () => {
      state.cohortStartYear = startYear;
      elements.cohortButtons.querySelectorAll('.cohort-button').forEach((candidate) => {
        candidate.setAttribute('aria-pressed', String(candidate === button));
      });
      renderCohortPanel();
    });
    fragment.append(button);
  }
  elements.cohortButtons.append(fragment);
}

/**
 * Plain-language result for the selected cohort. Every figure is computed.
 */
function cohortVerdictText(cohort) {
  const { fixed, guardrail, startYear } = cohort;
  const rateText = formatPercent(fixed.rate, 1);
  const outcome = (result) => (result.fullyFunded
    ? `funded all ${result.windowYears} years`
    : `ran short in ${result.shortfallYear} after ${result.yearsFunded} fully funded years`);
  const sentences = [
    `Retiring in ${startYear} at ${rateText}, the fixed plan ${outcome(fixed)} and the guardrail plan ${outcome(guardrail)}.`,
  ];
  if (!guardrail.trim && !guardrail.cashBuffer) {
    sentences.push('Both guardrail rules are off, so the two plans are identical.');
    return sentences.join(' ');
  }
  const gap = (difference) => `${cohortDollars(Math.abs(difference))} ${difference >= 0 ? 'more' : 'less'}`;
  const paidGap = `paid ${gap(guardrail.totalIncome - fixed.totalIncome)} income in total`;
  sentences.push(fixed.terminalBalance === guardrail.terminalBalance
    ? `The guardrail plan ${paidGap}.`
    : `The guardrail plan ended with ${gap(guardrail.terminalBalance - fixed.terminalBalance)} and ${paidGap}.`);
  if (guardrail.cashBuffer) {
    const without = simulateSequenceCohort(state.latestCohortAnalysis.mappedAllocation, startYear, {
      rate: fixed.rate,
      trim: guardrail.trim,
    });
    sentences.push(
      `With the cash buffer it funded ${cohortFundedText(guardrail)} years and ended at ${cohortDollars(guardrail.terminalBalance)}; without the buffer, ${cohortFundedText(without)} years and ${cohortDollars(without.terminalBalance)}.`,
    );
  }
  return sentences.join(' ');
}

function cohortCard(label, className, result) {
  const card = htmlElement('div', `cohort-card ${className}`);
  card.append(
    htmlElement('span', 'cohort-card-label', label),
    htmlElement('strong', 'cohort-card-value', `${cohortFundedText(result)} years`),
    htmlElement(
      'small',
      'cohort-card-note',
      result.fullyFunded
        ? `ended ${result.endYear} with ${cohortDollars(result.terminalBalance)}`
        : `ran short in ${result.shortfallYear}`,
    ),
  );
  return card;
}

/**
 * Draw both balance paths with shaded bands behind negative-return years.
 * Built entirely with createElementNS and textContent.
 */
function renderCohortChart(cohort) {
  const { fixed, guardrail, name, startYear } = cohort;
  const container = elements.cohortChart;
  const compact = container.clientWidth > 0 && container.clientWidth < COHORT_COMPACT_WIDTH;
  const width = compact ? 360 : 1080;
  const height = compact ? 300 : 380;
  const margin = { top: 20, right: 20, bottom: 40, left: compact ? 52 : 72 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const count = fixed.windowYears;
  const maxY = Math.max(...fixed.balances, ...guardrail.balances) * 1.08;
  const xScale = (index) => margin.left + (index / count) * innerWidth;
  const yScale = (value) => margin.top + innerHeight - (value / maxY) * innerHeight;

  const svg = svgElement('svg', {
    class: compact ? 'cohort-svg compact' : 'cohort-svg',
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    'aria-labelledby': 'cohortSvgTitle cohortSvgDesc',
  });
  svg.append(
    svgElement('title', { id: 'cohortSvgTitle' }, `${startYear} ${name}: year-end balance, fixed withdrawal against guardrail`),
    svgElement(
      'desc',
      { id: 'cohortSvgDesc' },
      `From ${startYear} to ${fixed.endYear} at ${formatPercent(fixed.rate, 1)}, the fixed plan funded ${fixed.yearsFunded} of ${count} years and ended at ${cohortDollars(fixed.terminalBalance)}. The guardrail plan funded ${guardrail.yearsFunded} of ${count} years and ended at ${cohortDollars(guardrail.terminalBalance)}. Shaded bands mark negative-return years.`,
    ),
  );
  fixed.years.forEach((entry, index) => {
    if (entry.portfolioReturn >= 0) return;
    svg.append(svgElement('rect', {
      class: 'cohort-negative-band',
      x: xScale(index).toFixed(2),
      y: margin.top,
      width: (innerWidth / count).toFixed(2),
      height: innerHeight,
    }));
  });
  for (const tick of chartTicks(0, maxY, 5)) {
    svg.append(
      svgElement('line', {
        class: 'chart-grid-line',
        x1: margin.left,
        x2: width - margin.right,
        y1: yScale(tick),
        y2: yScale(tick),
      }),
      svgElement(
        'text',
        { class: 'chart-tick-label', x: margin.left - 8, y: yScale(tick) + 4, 'text-anchor': 'end' },
        compactCurrencyFormatter.format(tick * SEQUENCE_STARTING_BALANCE),
      ),
    );
  }
  for (const share of [0, 1 / 3, 2 / 3, 1]) {
    const index = Math.round(share * count);
    svg.append(svgElement(
      'text',
      {
        class: 'chart-tick-label',
        x: xScale(index),
        y: height - margin.bottom + 24,
        'text-anchor': share === 1 ? 'end' : share === 0 ? 'start' : 'middle',
      },
      index === 0 ? 'Start' : `End ${startYear + index - 1}`,
    ));
  }
  const asPoints = (balances) => balances.map((value, index) => ({ x: index, y: value }));
  svg.append(
    svgElement('line', {
      class: 'chart-axis',
      x1: margin.left,
      x2: width - margin.right,
      y1: height - margin.bottom,
      y2: height - margin.bottom,
    }),
    svgElement('path', { class: 'cohort-line guardrail', d: svgPointPath(asPoints(guardrail.balances), xScale, yScale) }),
    svgElement('path', { class: 'cohort-line fixed', d: svgPointPath(asPoints(fixed.balances), xScale, yScale) }),
  );

  const cursor = svgElement('line', { class: 'cohort-cursor', y1: margin.top, y2: height - margin.bottom });
  const fixedDot = svgElement('circle', { class: 'cohort-dot fixed', r: 5 });
  const guardrailDot = svgElement('circle', { class: 'cohort-dot guardrail', r: 5 });
  svg.append(cursor, guardrailDot, fixedDot);
  state.moveCohortCursor = (yearNumber) => {
    const x = xScale(yearNumber);
    cursor.setAttribute('x1', x);
    cursor.setAttribute('x2', x);
    for (const [dot, result] of [[fixedDot, fixed], [guardrailDot, guardrail]]) {
      dot.setAttribute('cx', x);
      dot.setAttribute('cy', yScale(result.balances[yearNumber]));
    }
  };

  const followPointer = (event) => {
    const bounds = svg.getBoundingClientRect();
    if (bounds.width === 0) return;
    const viewX = ((event.clientX - bounds.left) / bounds.width) * width;
    const yearNumber = Math.round(((viewX - margin.left) / innerWidth) * count);
    elements.cohortYear.value = String(clampNumber(yearNumber, 1, count));
    updateCohortYear();
  };
  svg.addEventListener('pointerdown', followPointer);
  svg.addEventListener('pointermove', followPointer);

  const legend = htmlElement('div', 'cohort-legend');
  for (const [className, label] of [
    ['fixed', 'Fixed withdrawal'],
    ['guardrail', 'Guardrail'],
    ['negative', 'Negative-return year'],
  ]) {
    const item = htmlElement('span', 'cohort-legend-item');
    const key = htmlElement('span', `cohort-legend-key ${className}`);
    key.setAttribute('aria-hidden', 'true');
    item.append(key, document.createTextNode(label));
    legend.append(item);
  }
  const frame = htmlElement('div', 'chart-frame');
  frame.append(svg);
  container.replaceChildren(legend, frame);
}

/**
 * Move the chart cursor to the inspected year and describe that year.
 */
function updateCohortYear() {
  if (!state.latestCohortAnalysis) return;
  const { fixed, guardrail } = selectedCohort();
  const yearNumber = clampNumber(Number(elements.cohortYear.value), 1, fixed.windowYears);
  const fixedYear = fixed.years[yearNumber - 1];
  const guardrailYear = guardrail.years[yearNumber - 1];
  const text = `${fixedYear.year}, year ${yearNumber}: portfolio return ${formatPercent(fixedYear.portfolioReturn, 1)}. `
    + `Fixed paid ${cohortDollars(fixedYear.incomePaid)}, balance ${cohortDollars(fixedYear.balance)}. `
    + `Guardrail paid ${cohortDollars(guardrailYear.incomePaid)}, balance ${cohortDollars(guardrailYear.balance)}.`;
  elements.cohortYear.setAttribute('aria-valuetext', text);
  elements.cohortYearReadout.textContent = text;
  state.moveCohortCursor?.(yearNumber);
}

function cohortTable(label, className, headers, rows) {
  const wrap = htmlElement('div', 'cohort-table-wrap');
  wrap.setAttribute('tabindex', '0');
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', label);
  const table = htmlElement('table', `cohort-table ${className}`);
  const headRow = document.createElement('tr');
  for (const header of headers) {
    const th = htmlElement('th', null, header);
    th.scope = 'col';
    headRow.append(th);
  }
  const thead = document.createElement('thead');
  thead.append(headRow);
  const tbody = document.createElement('tbody');
  for (const [rowLabel, ...cells] of rows) {
    const tr = document.createElement('tr');
    const th = htmlElement('th', null, rowLabel);
    th.scope = 'row';
    tr.append(th, ...cells.map((cell) => htmlElement('td', null, cell)));
    tbody.append(tr);
  }
  table.append(thead, tbody);
  wrap.append(table);
  return wrap;
}

function renderCohortTables(analysis, cohort) {
  const { fixed, guardrail } = cohort;
  const pair = (label, describe) => [label, describe(fixed), describe(guardrail)];
  const detail = cohortTable(
    `${cohort.startYear} cohort, fixed withdrawal against guardrail`,
    'cohort-detail-table',
    [`${fixed.startYear} to ${fixed.endYear}`, 'Fixed', 'Guardrail'],
    [
      pair('Years fully funded', (result) => `${result.yearsFunded} of ${result.windowYears}`),
      pair('Terminal balance', (result) => cohortDollars(result.terminalBalance)),
      pair('Worst balance drawdown', (result) => formatPercent(result.maxDrawdown, 1)),
      pair('Lowest annual income', (result) => cohortDollars(result.incomeFloor)),
      pair('Total income paid', (result) => cohortDollars(result.totalIncome)),
      ['Highest rate fully funded', cohortHighestRateText(cohort.fixedHighestRate), cohortHighestRateText(cohort.guardrailHighestRate)],
    ],
  );
  const arrow = (before, after) => `${before} \u2192 ${after}`;
  const overview = cohortTable(
    'All four cohorts, fixed withdrawal to guardrail',
    'cohort-overview-table',
    ['Fixed \u2192 guardrail', 'Years funded', 'Terminal balance', 'Worst drawdown', 'Lowest income'],
    analysis.cohorts.map((entry) => [
      `${entry.startYear} ${entry.name}`,
      arrow(cohortFundedText(entry.fixed), cohortFundedText(entry.guardrail)),
      arrow(cohortDollars(entry.fixed.terminalBalance), cohortDollars(entry.guardrail.terminalBalance)),
      arrow(formatPercent(entry.fixed.maxDrawdown, 1), formatPercent(entry.guardrail.maxDrawdown, 1)),
      arrow(cohortDollars(entry.fixed.incomeFloor), cohortDollars(entry.guardrail.incomeFloor)),
    ]),
  );
  const notes = [];
  if (cohort.startYear === 1966) {
    notes.push(htmlElement(
      'p',
      'cohort-note',
      'Read 1966 with care. High inflation did much of the damage to that generation of retirees, and nominal dollars hide it, so this cohort looks far easier here than it was.',
    ));
  }
  if (fixed.windowYears < SEQUENCE_MAX_YEARS) {
    notes.push(htmlElement(
      'p',
      'cohort-note',
      `The cited table ends in ${analysis.lastYear}, so this cohort has ${fixed.windowYears} years of data, not ${SEQUENCE_MAX_YEARS}. Funding ${fixed.windowYears} years does not show it would fund ${SEQUENCE_MAX_YEARS}.`,
    ));
  }
  const disclaimer = htmlElement(
    'p',
    'cohort-disclaimer',
    `Historical backtest for education, not financial advice. It uses your current mix and the cited ${analysis.firstYear}-${analysis.lastYear} annual returns, with international equities and REITs on the S&P 500 series. All figures are nominal: the table has no inflation series, so withdrawals stay flat and nothing is inflation-adjusted. The ${cohortDollars(1)} starting balance is illustrative and results scale with it. Drawdown is measured on the balance after withdrawals. Withdrawals come out at year end after annual rebalancing, before taxes and fees. The trim is a simplified rule inspired by Guyton and Klinger, not their full method. The optional buffer moves two years of withdrawals from the starting balance into T-bills, spends them first in negative years and refills in other years.`,
  );
  elements.cohortTables.replaceChildren(
    ...notes,
    detail,
    htmlElement('h3', 'cohort-subhead', `All four cohorts at ${formatPercent(analysis.rate, 1)}`),
    overview,
    disclaimer,
  );
}

/**
 * Recompute and repaint only this panel. The controls sit outside the
 * repainted containers, so keyboard focus survives every change, and the
 * Monte Carlo run is never restarted from here.
 */
function renderCohortPanel() {
  if (!elements.cohortPanel.open || !state.latestWeights) return;
  const analysis = sequenceCohortAnalysis(state.latestWeights, {
    rate: state.cohortRate,
    trim: elements.cohortTrim.checked,
    cashBuffer: elements.cohortBuffer.checked,
  });
  state.latestCohortAnalysis = analysis;
  const cohort = selectedCohort();

  const rateText = formatPercent(analysis.rate, 1);
  elements.cohortRateOutput.textContent = `${rateText} · ${cohortDollars(analysis.rate)}/yr`;
  elements.cohortRate.setAttribute('aria-valuetext', `${rateText}, ${cohortDollars(analysis.rate)} a year`);
  elements.cohortVerdict.textContent = cohortVerdictText(cohort);
  elements.cohortCards.replaceChildren(
    cohortCard('Fixed plan', 'fixed', cohort.fixed),
    cohortCard('Guardrail plan', 'guardrail', cohort.guardrail),
  );
  elements.cohortYear.max = String(cohort.fixed.windowYears);
  renderCohortChart(cohort);
  updateCohortYear();
  renderCohortTables(analysis, cohort);
}

/**
 * v16 sequence-of-returns retirement stress comparator. The panel starts
 * collapsed, so a scenario paint only stores the weights until it is opened.
 */
function renderSequenceCohorts(sync) {
  state.latestWeights = sync.weights;
  renderCohortPanel();
}

function exportCohortCsv() {
  if (!state.latestCohortAnalysis) return;
  downloadFile(
    'quantscout-retirement-cohorts.csv',
    toCsv(buildSequenceCohortCsvRows(state.latestCohortAnalysis)),
    'text/csv',
  );
}

function buildReport(scenario) {
  return {
    schema: 'quantscout-report/v2',
    generatedAt: new Date().toISOString(),
    disclaimer: EDUCATIONAL_DISCLAIMER,
    inputs: scenario.inputs,
    allocationPercent: allocationObjectAsPercentages(),
    assetAssumptions: ASSET_CLASSES.map((asset) => ({
      id: asset.id,
      name: asset.name,
      expectedReturn: asset.expectedReturn,
      volatility: asset.volatility,
    })),
    portfolioMetrics: {
      expectedReturn: roundMetric(scenario.expectedReturn),
      realReturn: roundMetric(scenario.realReturn),
      volatility: roundMetric(scenario.volatility),
      sharpe: roundMetric(scenario.sharpe),
      sortino: roundMetric(scenario.sortino),
      historicalMaxDrawdown: roundMetric(scenario.historicalMaxDrawdown),
      valueAtRisk: Object.fromEntries(
        Object.entries(scenario.valueAtRisk).map(([key, value]) => [key, roundMetric(value)]),
      ),
      monteCarloCvar95: roundMetric(scenario.monteCarlo.final.cvar95),
    },
    monteCarlo: {
      seed: scenario.monteCarlo.seed,
      pathCount: scenario.monteCarlo.pathCount,
      currencyBasis: scenario.monteCarlo.currencyBasis,
      percentilesByYear: scenario.monteCarlo.percentilesByYear.map((point) => ({
        year: point.year,
        p10: roundMetric(point.p10, 2),
        p50: roundMetric(point.p50, 2),
        p90: roundMetric(point.p90, 2),
        mean: roundMetric(point.mean, 2),
        goalProbability: point.goalProbability === null ? null : roundMetric(point.goalProbability, 4),
      })),
      final: {
        p5: roundMetric(scenario.monteCarlo.final.p5, 2),
        goalMetCount: scenario.monteCarlo.final.goalMetCount,
        p10: roundMetric(scenario.monteCarlo.final.p10, 2),
        p50: roundMetric(scenario.monteCarlo.final.p50, 2),
        p90: roundMetric(scenario.monteCarlo.final.p90, 2),
        mean: roundMetric(scenario.monteCarlo.final.mean, 2),
        standardDeviation: roundMetric(scenario.monteCarlo.final.standardDeviation, 2),
        goalProbability: scenario.monteCarlo.final.goalProbability === null
          ? null
          : roundMetric(scenario.monteCarlo.final.goalProbability, 4),
      },
    },
    feeComparison: Object.fromEntries(
      Object.entries(scenario.feeComparison).map(([key, value]) => [
        key,
        Number.isFinite(value) ? roundMetric(value, 4) : value,
      ]),
    ),
    rebalanceComparator: {
      window: `${scenario.rebalanceComparison.firstYear}-${scenario.rebalanceComparison.lastYear}`,
      basis: scenario.rebalanceComparison.basis,
      mappedAllocation: scenario.rebalanceComparison.mappedAllocation,
      annualRebalanced: {
        terminalGrowthOfOne: roundMetric(scenario.rebalanceComparison.annualRebalanced.terminalWealth),
        cagr: roundMetric(scenario.rebalanceComparison.annualRebalanced.cagr),
        maxDrawdown: roundMetric(scenario.rebalanceComparison.annualRebalanced.maxDrawdown),
      },
      buyAndHold: {
        terminalGrowthOfOne: roundMetric(scenario.rebalanceComparison.buyAndHold.terminalWealth),
        cagr: roundMetric(scenario.rebalanceComparison.buyAndHold.cagr),
        maxDrawdown: roundMetric(scenario.rebalanceComparison.buyAndHold.maxDrawdown),
        finalWeights: scenario.rebalanceComparison.buyAndHold.finalWeights,
      },
      initialEquityWeight: roundMetric(scenario.rebalanceComparison.initialEquityWeight),
      finalEquityWeight: roundMetric(scenario.rebalanceComparison.finalEquityWeight),
      equityWeightDrift: roundMetric(scenario.rebalanceComparison.equityWeightDrift),
      feeDragProjection: {
        horizonYears: scenario.feeDragProjection.years,
        annualGrowthRate: roundMetric(scenario.feeDragProjection.annualGrowthRate),
        baselineTerminalWealth: roundMetric(scenario.feeDragProjection.baselineTerminalWealth, 2),
        outcomes: scenario.feeDragProjection.outcomes.map((outcome) => ({
          annualFeeRate: outcome.annualFeeRate,
          terminalWealth: roundMetric(outcome.terminalWealth, 2),
          feeDragDollars: roundMetric(outcome.feeDragDollars, 2),
          percentOfEndingWealth: roundMetric(outcome.percentOfEndingWealth, 4),
        })),
      },
    },
    withdrawalSimulator: {
      withdrawalRate: scenario.withdrawalSimulation.withdrawalRate,
      windowYears: scenario.withdrawalSimulation.windowYears,
      basis: scenario.withdrawalSimulation.basis,
      startYears: {
        first: scenario.withdrawalSimulation.startYears[0],
        last: scenario.withdrawalSimulation.startYears[scenario.withdrawalSimulation.startYears.length - 1],
        count: scenario.withdrawalSimulation.totalCount,
      },
      survivedCount: scenario.withdrawalSimulation.survivedCount,
      totalCount: scenario.withdrawalSimulation.totalCount,
      survivalRate: roundMetric(scenario.withdrawalSimulation.survivalRate, 4),
      medianStartYear: scenario.withdrawalSimulation.medianStartYear,
      medianTerminalBalance: roundMetric(scenario.withdrawalSimulation.medianTerminalBalance, 4),
      bestStartYear: scenario.withdrawalSimulation.bestStartYear,
      bestTerminalBalance: roundMetric(scenario.withdrawalSimulation.bestTerminalBalance, 4),
      worstStartYear: scenario.withdrawalSimulation.worstStartYear,
      worstTerminalBalance: roundMetric(scenario.withdrawalSimulation.worstTerminalBalance, 4),
      earliestDepletionYear: scenario.withdrawalSimulation.earliestDepletionYear,
      earliestDepletionStartYear: scenario.withdrawalSimulation.earliestDepletionStartYear,
      rateComparison: scenario.withdrawalComparison.map((entry) => ({
        withdrawalRate: entry.withdrawalRate,
        survivedCount: entry.survivedCount,
        totalCount: entry.totalCount,
        survivalRate: roundMetric(entry.survivalRate, 4),
        medianTerminalBalance: roundMetric(entry.medianTerminalBalance, 4),
        worstTerminalBalance: roundMetric(entry.worstTerminalBalance, 4),
      })),
    },
    heldOutBacktest: {
      years: `${scenario.backtest.firstYear}-${scenario.backtest.lastYear}`,
      basis: scenario.backtest.basis,
      costBps: scenario.backtest.costBps,
      testedAllocation: scenario.backtest.mappedAllocation,
      modelSettings: BACKTEST_SETTINGS,
      results: Object.fromEntries(backtestRows(scenario.backtest).map(({ name, metrics }) => [
        name,
        Object.fromEntries(
          Object.entries(metrics)
            .filter(([, value]) => typeof value === 'number')
            .map(([key, value]) => [key, roundMetric(value)]),
        ),
      ])),
      forecast: scenario.backtest.forecast,
      summary: backtestSummary(scenario.backtest),
    },
    decisionAssistant: scenario.decision,
    methodology: {
      frontier: 'long-only exact active-set KKT target-return sweep',
      monteCarlo: 'seeded correlated monthly log-normal returns with inflation-deflated wealth',
      historicalWindow: `${HISTORICAL_YEARS[0]}-${HISTORICAL_YEARS[HISTORICAL_YEARS.length - 1]} annual observations; international equities and REITs are illustrative`,
      dataSource: DATA_SOURCE,
    },
  };
}

function markdownReport(report) {
  const allocationRows = ASSET_CLASSES.map((asset) => {
    const percent = report.allocationPercent[asset.id];
    return `| ${asset.name} | ${percent.toFixed(1)}% | ${formatPercent(asset.expectedReturn, 1)} | ${formatPercent(asset.volatility, 1)} |`;
  }).join('\n');

  const percentileRows = report.monteCarlo.percentilesByYear
    .filter((point) => point.year === 0 || point.year === report.inputs.horizonYears || point.year % 5 === 0)
    .map((point) => `| ${point.year} | ${formatCurrency(point.p10)} | ${formatCurrency(point.p50)} | ${formatCurrency(point.p90)} |`)
    .join('\n');

  const insights = report.decisionAssistant.insights
    .map((insight) => `- **${insight.severity.toUpperCase()}: ${insight.title}**: ${insight.explanation} _Next step:_ ${insight.action}`)
    .join('\n');

  const backtestTable = Object.entries(report.heldOutBacktest.results)
    .map(([name, metrics]) => `| ${name} | ${formatPercent(metrics.compoundReturn, 2)} | ${formatPercent(metrics.netCompoundReturn, 2)} | ${formatPercent(metrics.volatility, 1)} | ${formatRatio(metrics.sharpe)} | ${formatRatio(metrics.netSharpe)} | ${formatPercent(metrics.maxDrawdown, 1)} | ${formatPercent(metrics.turnover, 1)} |`)
    .join('\n');

  return `# QuantScout Decision Report

Generated: ${report.generatedAt}

> ${report.disclaimer}

## Scenario

- Starting wealth: **${formatCurrency(report.inputs.initialWealth)}**
- Monthly contribution: **${formatCurrency(report.inputs.monthlyContribution)}**
- Horizon: **${report.inputs.horizonYears} years**
- Goal: **${formatCurrency(report.inputs.goalAmount)}** in today's dollars
- Inflation assumption: **${formatPercent(report.inputs.inflationRate, 1)}**
- Selected fund fee: **${formatPercent(report.inputs.feeRate, 2)}**
- Risk tolerance: **${report.inputs.riskTolerance}/10**

## Allocation

| Asset class | Allocation | Model expected return | Model volatility |
|---|---:|---:|---:|
${allocationRows}

## Risk diagnostics

| Metric | Value |
|---|---:|
| Expected return | ${formatPercent(report.portfolioMetrics.expectedReturn, 2)} |
| Expected real return | ${formatPercent(report.portfolioMetrics.realReturn, 2)} |
| Volatility | ${formatPercent(report.portfolioMetrics.volatility, 2)} |
| Sharpe ratio | ${formatRatio(report.portfolioMetrics.sharpe)} |
| Sortino ratio | ${formatRatio(report.portfolioMetrics.sortino)} |
| Historical max drawdown | ${formatPercent(report.portfolioMetrics.historicalMaxDrawdown, 1)} |
| 95% parametric VaR | ${formatPercent(report.portfolioMetrics.valueAtRisk.parametric95, 1)} |
| 99% parametric VaR | ${formatPercent(report.portfolioMetrics.valueAtRisk.parametric99, 1)} |
| 95% historical VaR | ${formatPercent(report.portfolioMetrics.valueAtRisk.historical95, 1)} |
| 99% historical VaR | ${formatPercent(report.portfolioMetrics.valueAtRisk.historical99, 1)} |
| 95% parametric CVaR (Expected Shortfall) | ${formatPercent(report.portfolioMetrics.valueAtRisk.parametricCvar95, 1)} |
| 95% historical CVaR (Expected Shortfall) | ${formatPercent(report.portfolioMetrics.valueAtRisk.historicalCvar95, 1)} |
| 95% Monte Carlo CVaR (Expected Shortfall) | ${formatPercent(report.portfolioMetrics.monteCarloCvar95, 1)} |

## Monte Carlo outcome in today's dollars

| Year | P10 | Median | P90 |
|---:|---:|---:|---:|
${percentileRows}

Terminal P5 **${formatCurrency(report.monteCarlo.final.p5)}**. The shaded fan spans P10 to P90.

${report.monteCarlo.final.goalMetCount === null ? 'No goal set.' : `**${report.monteCarlo.final.goalMetCount} of ${report.monteCarlo.pathCount}** paths met the goal at the horizon (${formatPercent(report.monteCarlo.final.goalProbability)}).`}

## Fee drag, median outcomes in today's dollars

- 0.03% fee median: **${formatCurrency(report.feeComparison.lowFeeMedian)}**
- 1.20% fee median: **${formatCurrency(report.feeComparison.highFeeMedian)}**
- Compounded difference: **${formatCurrency(report.feeComparison.feeDrag)}**

## Rebalancing and fee-drag comparator, ${report.rebalanceComparator.window} cited returns

| Policy | Growth of $1 | CAGR | Max drawdown |
|---|---:|---:|---:|
| Annual rebalancing | ${report.rebalanceComparator.annualRebalanced.terminalGrowthOfOne.toFixed(4)} | ${formatPercent(report.rebalanceComparator.annualRebalanced.cagr, 2)} | ${formatPercent(report.rebalanceComparator.annualRebalanced.maxDrawdown, 1)} |
| Buy-and-hold drift | ${report.rebalanceComparator.buyAndHold.terminalGrowthOfOne.toFixed(4)} | ${formatPercent(report.rebalanceComparator.buyAndHold.cagr, 2)} | ${formatPercent(report.rebalanceComparator.buyAndHold.maxDrawdown, 1)} |

Equity weight drifted from ${formatPercent(report.rebalanceComparator.initialEquityWeight, 1)} to ${formatPercent(report.rebalanceComparator.finalEquityWeight, 1)} under buy-and-hold (${report.rebalanceComparator.equityWeightDrift >= 0 ? '+' : ''}${(report.rebalanceComparator.equityWeightDrift * 100).toFixed(1)} pp).

Fee drag projected at the rebalanced CAGR of ${formatPercent(report.rebalanceComparator.feeDragProjection.annualGrowthRate, 2)} over ${report.rebalanceComparator.feeDragProjection.horizonYears} years, starting from ${formatCurrency(report.inputs.initialWealth)}:

| Fee | Terminal wealth | Drag in dollars | Share of ending wealth |
|---|---:|---:|---:|
${report.rebalanceComparator.feeDragProjection.outcomes.map((outcome) => `| ${formatPercent(outcome.annualFeeRate, 2)} | ${formatCurrency(outcome.terminalWealth)} | ${formatCurrency(outcome.feeDragDollars)} | ${formatPercent(outcome.percentOfEndingWealth, 1)} |`).join('\n')}

Basis: ${report.rebalanceComparator.basis}.

## Held-out history test, ${report.heldOutBacktest.years}

| Portfolio | Yearly return | Net return | Volatility | Sharpe | Net Sharpe | Max drawdown | Avg turnover |
|---|---:|---:|---:|---:|---:|---:|---:|
${backtestTable}

${report.heldOutBacktest.summary}

Basis: ${report.heldOutBacktest.basis}. The S&P 500 stands in for international stocks and REITs.

## Decision assistant findings

${insights}

## Methodology

${report.methodology.frontier}; ${report.methodology.monteCarlo}; historical VaR uses ${report.methodology.historicalWindow}.

Data source: ${DATA_SOURCE.author}, ${DATA_SOURCE.title}, ${DATA_SOURCE.url}
`;
}

function downloadFile(filename, contents, mimeType) {
  const blob = new Blob([contents], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function currentInputSignature() {
  return JSON.stringify({
    inputs: readInputs(),
    allocation: state.allocation,
    withdrawalRate: state.withdrawalRate,
  });
}

function requestExport(action) {
  const renderPending = state.renderTimer !== null || state.renderController !== null;
  if (renderPending || !state.latestReport) {
    state.pendingExport = action;
    if (!renderPending) scheduleRender(true);
    return;
  }
  action();
}

function render() {
  state.renderTimer = null;
  state.renderController?.abort();
  const controller = new AbortController();
  const renderVersion = state.renderVersion + 1;
  state.renderVersion = renderVersion;
  state.renderController = controller;
  state.latestReport = null;
  elements.calculationStatus.textContent = 'Calculating';
  sanitizeVisibleInputs();
  updateAllocationControls();

  // Synchronous metrics paint immediately, before any async Monte Carlo chunk.
  const sync = computeSyncScenario(readInputs(), normalizeWeights(weightArray()));
  paintSyncScenario(sync);
  state.lastInputSignature = currentInputSignature();

  computeScenario(controller.signal, sync)
    .then((scenario) => {
      if (controller.signal.aborted || renderVersion !== state.renderVersion) return;
      renderVerdictMonteCarlo(scenario);
      renderFrontierChart(scenario);
      renderMonteCarloChart(scenario);
      renderFeeComparison(scenario);
      renderBacktest(scenario.backtest);
      state.latestReport = buildReport(scenario);
      updatePresetPressedStates();
      elements.calculationStatus.textContent = 'Updated';
      if (state.renderController === controller) state.renderController = null;
      const pending = state.pendingExport;
      state.pendingExport = null;
      if (pending) pending();
    })
    .catch((error) => {
      if (controller.signal.aborted || renderVersion !== state.renderVersion || error?.name === 'AbortError') return;
      elements.calculationStatus.textContent = 'Calculation error';
      console.error(error);
      if (state.renderController === controller) state.renderController = null;
    });
}

function scheduleRender(immediate = false) {
  window.clearTimeout(state.renderTimer);
  state.renderController?.abort();
  elements.calculationStatus.textContent = 'Queued';
  state.renderTimer = window.setTimeout(render, immediate ? 0 : 90);
}

function readStoredTheme() {
  try {
    return window.localStorage.getItem('quantscout-theme');
  } catch {
    return null;
  }
}

function writeStoredTheme(theme) {
  try {
    window.localStorage.setItem('quantscout-theme', theme);
  } catch {
    // Theme persistence is optional; the toggle remains functional.
  }
}

function initializeTheme() {
  const stored = readStoredTheme();
  const preferred = window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  applyTheme(stored ?? preferred);
}

function applyTheme(theme) {
  const normalized = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = normalized;
  document.querySelector('meta[name="theme-color"]')?.setAttribute(
    'content',
    normalized === 'light' ? '#f5f7fb' : '#101623',
  );
  elements.themeToggle.setAttribute('aria-pressed', String(normalized === 'dark'));
  elements.themeToggleLabel.textContent = normalized === 'dark' ? 'Light mode' : 'Dark mode';
  writeStoredTheme(normalized);
}

function initializeEvents() {
  scenarioInputIds.forEach((id) => {
    const input = document.querySelector(`#${id}`);
    input.addEventListener('input', () => scheduleRender());
    input.addEventListener('change', () => {
      // Blur fires change after input already rendered the same normalized
      // values. Skip the redundant recalculation so the fresh report is not
      // cleared out from under an export click.
      if (currentInputSignature() === state.lastInputSignature) return;
      scheduleRender(true);
    });
  });

  elements.themeToggle.addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });

  elements.exportJson.addEventListener('click', () => {
    requestExport(() => {
      downloadFile(
        'quantscout-decision-report.json',
        `${JSON.stringify(state.latestReport, null, 2)}\n`,
        'application/json',
      );
    });
  });

  elements.exportMarkdown.addEventListener('click', () => {
    requestExport(() => {
      downloadFile(
        'quantscout-decision-report.md',
        markdownReport(state.latestReport),
        'text/markdown',
      );
    });
  });

  elements.exportCsv.addEventListener('click', () => {
    requestExport(() => {
      downloadFile(
        'quantscout-decision-report.csv',
        toCsv(buildCsvRows(state.latestReport)),
        'text/csv',
      );
    });
  });

  elements.copyLink.addEventListener('click', copyPortfolioLink);

  elements.exportRegimeCorrelationCsv.addEventListener('click', () => requestExport(exportRegimeCorrelationCsv));
  elements.exportDrawdownCsv.addEventListener('click', () => requestExport(exportDrawdownCsv));
  elements.exportRollingWindowsCsv.addEventListener('click', () => requestExport(exportRollingWindowsCsv));
  elements.exportCohortCsv.addEventListener('click', () => requestExport(exportCohortCsv));

  // The chart is sized from its container, which has no width while the panel
  // is collapsed, so the panel is painted each time it opens.
  elements.cohortPanel.addEventListener('toggle', renderCohortPanel);
  elements.cohortRate.addEventListener('input', () => {
    // Integer tenths keep the slider on exactly the rates the module tests.
    state.cohortRate = Math.round(Number(elements.cohortRate.value) * 10) / 1000;
    renderCohortPanel();
  });
  elements.cohortTrim.addEventListener('change', renderCohortPanel);
  elements.cohortBuffer.addEventListener('change', renderCohortPanel);
  elements.cohortYear.addEventListener('input', updateCohortYear);

  // Re-render the withdrawal simulator, regime correlation panel, drawdown
  // analyzer, rolling windows explorer, and retirement cohort comparator before
  // native print (Cmd+P) so the print memo always reflects current inputs.
  window.addEventListener('beforeprint', () => {
    const sync = computeSyncScenario(readInputs(), normalizeWeights(weightArray()));
    renderWithdrawalSimulator(sync);
    renderRegimeCorrelation(sync);
    renderDrawdownAnalyzer(sync);
    renderRollingWindowsExplorer(sync);
    renderSequenceCohorts(sync);
  });
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (!['http:', 'https:'].includes(window.location.protocol)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {
      // The app remains fully usable without a service worker.
    });
  });
}

buildPresetButtons();
buildAllocationControls();
buildWithdrawalRateButtons();
buildRegimeCorrelationViewButtons();
buildDrawdownViewButtons();
buildRollingWindowsViewButtons();
buildCohortButtons();
renderAssumptionNote();
initializeTheme();
restoreFromHash();
initializeEvents();
registerServiceWorker();
render();
