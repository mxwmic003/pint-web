// The maths behind the Pro charts: a line-for-line copy of the app's Indicators.swift, checked against the app's own
// output in indicators.test.ts. One value per price (oldest first), null until there are enough prices.
// These describe what prices did. They never say what to do.

/** Simple moving average: the average of the last `period` prices. */
export function sma(values: number[], period: number): (number | null)[] {
  const result: (number | null)[] = values.map(() => null);
  if (period <= 0) return result;
  let sum = 0;
  values.forEach((value, i) => {
    sum += value;
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) result[i] = sum / period;
  });
  return result;
}

export interface Band { middle: number; upper: number; lower: number }

/** Bollinger bands: the moving average, and `width` standard deviations above and below it. */
export function bollinger(values: number[], period = 20, width = 2): (Band | null)[] {
  const middle = sma(values, period);
  return values.map((_, i) => {
    const mean = middle[i];
    if (mean == null) return null;
    let variance = 0;
    for (let j = i - period + 1; j <= i; j++) variance += (values[j] - mean) * (values[j] - mean);
    variance /= period;
    const spread = width * Math.sqrt(variance);
    return { middle: mean, upper: mean + spread, lower: mean - spread };
  });
}

/** RSI, Wilder's method: the average rise against the average fall over `period` changes, 0 to 100. */
export function rsi(values: number[], period = 14): (number | null)[] {
  const result: (number | null)[] = values.map(() => null);
  if (period <= 0 || values.length <= period) return result;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const change = values[i] - values[i - 1];
    gain += Math.max(change, 0);
    loss += Math.max(-change, 0);
  }
  gain /= period;
  loss /= period;
  result[period] = score(gain, loss);
  for (let i = period + 1; i < values.length; i++) {
    const change = values[i] - values[i - 1];
    gain = (gain * (period - 1) + Math.max(change, 0)) / period;
    loss = (loss * (period - 1) + Math.max(-change, 0)) / period;
    result[i] = score(gain, loss);
  }
  return result;
}

function score(gain: number, loss: number): number {
  if (loss === 0) return gain === 0 ? 50 : 100;
  return 100 - 100 / (1 + gain / loss);
}
