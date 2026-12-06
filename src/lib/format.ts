// Money and percentages, written the same way as the app.

/** "£4.20" */
export function gbp(value: number): string {
  return `£${value.toFixed(2)}`;
}

/** Practice money: "PC 6.40" (Pint Credits, never real money; the app's pc(), 2 Dec). Real pub prices stay gbp(). */
export function pc(value: number): string {
  return `PC ${value.toFixed(2)}`;
}

/** "▲ 2.4%", "▼ 1.0%", "0.0%": the arrow says which way, so it reads without colour (colour-blind safe, like the app) */
export function percentText(value: number, digits = 1): string {
  const rounded = Number(value.toFixed(digits));
  if (rounded === 0) return `${(0).toFixed(digits)}%`;
  return `${rounded > 0 ? "▲" : "▼"} ${Math.abs(rounded).toFixed(digits)}%`;
}

/** Price change since the open, as a percentage (0 when there's no opening price) */
export function changePercent(price: number, openPrice: number): number {
  return openPrice > 0 ? ((price - openPrice) / openPrice) * 100 : 0;
}

/** Which way the change pill points: up (red: dearer), down (green: cheaper), or flat */
export function direction(percent: number): "up" | "down" | "flat" {
  if (percent > 0.05) return "up";
  if (percent < -0.05) return "down";
  return "flat";
}

/** "1 Dec" in London time */
export function shortDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Europe/London" }).format(new Date(iso));
}
