function defaultNow() {
  return globalThis.performance?.now() ?? Date.now();
}

export function yieldToMainThread() {
  if (typeof globalThis.scheduler?.yield === 'function') {
    return globalThis.scheduler.yield();
  }
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, 0);
  });
}

function cancellationError(signal) {
  if (signal?.reason instanceof Error) return signal.reason;
  const error = new Error('Monte Carlo run cancelled');
  error.name = 'AbortError';
  return error;
}

function throwIfCancelled(signal) {
  if (signal?.aborted) throw cancellationError(signal);
}

export async function runMonteCarloSimulationBatches(simulation, {
  signal = null,
  timeBudgetMs = 8,
  maxStepsPerBatch = 64,
  now = defaultNow,
  yieldControl = yieldToMainThread,
} = {}) {
  if (!simulation || typeof simulation.step !== 'function' || typeof simulation.result !== 'function') {
    throw new TypeError('simulation must expose step and result functions');
  }

  throwIfCancelled(signal);
  while (!simulation.done) {
    const batchStart = now();
    let stepsThisBatch = 0;
    do {
      simulation.step(1);
      stepsThisBatch += 1;
      throwIfCancelled(signal);
    } while (
      !simulation.done &&
      stepsThisBatch < maxStepsPerBatch &&
      now() - batchStart < timeBudgetMs
    );

    if (!simulation.done) {
      await yieldControl();
      throwIfCancelled(signal);
    }
  }

  throwIfCancelled(signal);
  return simulation.result();
}
