// Portfolio analysis drill-down (the app's PortfolioView, 1 Dec): the allocation ring and "What made you money" open
// on drink types; a type opens the drinks inside it. Built from sim_attribution's rows; no server change.

export interface AttributionRow { drink_name: string; drink_type: string; quantity: number; value: number; unrealised: number; realised: number }
export interface Slice { name: string; value: number; contribution: number; drinks: number; colour: string; opacity: number }

// The colour belongs to the TYPE, not the slice's position (the app chat's rule, 1 Dec): CSS variables in styles.css,
// light and dark. Inside a type, its drinks are shades of that colour: opacity 1 − 0.6·i/(n−1) for drink i of n.
const TYPE_COLOUR: Record<string, string> = {
  Lager: "--t-lager", "Pale Ale": "--t-pale-ale", Ale: "--t-ale", Stout: "--t-stout", Cider: "--t-cider", "Alcohol-free": "--t-af", Cash: "--t-cash",
};
export const typeColour = (type: string) => `var(${TYPE_COLOUR[type] ?? "--t-other"})`;
export const shade = (i: number, n: number) => (n <= 1 ? 1 : 1 - (0.6 * i) / (n - 1));
const shaded = (list: Omit<Slice, "colour" | "opacity">[], type: string): Slice[] =>
  list.map((x, i) => ({ ...x, colour: typeColour(type), opacity: shade(i, list.length) }));
const own = (list: Omit<Slice, "colour" | "opacity">[]): Slice[] => list.map((x) => ({ ...x, colour: typeColour(x.name), opacity: 1 }));

/** Profit or loss: taken (sold) plus on paper (held) */
export const contribution = (r: { unrealised: number; realised: number }) => r.unrealised + r.realised;

/** Group the drinks by type (Stout, Lager...), biggest first by value or by size of profit or loss */
export function typeSlices(rows: AttributionRow[], by: "value" | "contribution"): Slice[] {
  const groups = new Map<string, Omit<Slice, "colour" | "opacity">>();
  for (const r of rows) {
    const type = r.drink_type || "Other";
    const g = groups.get(type) ?? { name: type, value: 0, contribution: 0, drinks: 0 };
    g.value += r.value;
    g.contribution += contribution(r);
    g.drinks += 1;
    groups.set(type, g);
  }
  return own([...groups.values()].sort((a, b) => Math.abs(b[by]) - Math.abs(a[by])));
}

/** The drinks inside one type */
export function drinkSlices(rows: AttributionRow[], type: string, by: "value" | "contribution"): Slice[] {
  const list = rows.filter((r) => (r.drink_type || "Other") === type)
    .map((r) => ({ name: r.drink_name, value: r.value, contribution: contribution(r), drinks: 1 }))
    .sort((a, b) => b[by] - a[by]);
  return shaded(list, type);
}

const TYPE_ORDER = ["Lager", "Pale Ale", "Ale", "Stout", "Cider", "Alcohol-free"];
/** Lager, Pale Ale, Ale, Stout, Cider, Alcohol-free, then any other type A to Z */
export function byTypeOrder(a: { name: string }, b: { name: string }): number {
  const ia = TYPE_ORDER.indexOf(a.name), ib = TYPE_ORDER.indexOf(b.name);
  if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  return a.name.localeCompare(b.name);
}

/** The ring: types and cash, or the drinks held inside one type (biggest first) */
export function ringSlices(rows: AttributionRow[], cash: number, type: string | null): Slice[] {
  const held = rows.filter((r) => r.value > 0);
  if (type) return drinkSlices(held, type, "value");
  // types in a fixed order (so slices don't swap places when prices move; the app chat's rule, 5 Dec), then Cash last
  return [...typeSlices(held, "value").sort(byTypeOrder), ...own([{ name: "Cash", value: cash, contribution: 0, drinks: 0 }])]
    .filter((s) => s.value > 0);
}

/** The bars: types, or the drinks inside one type, most profit first */
export function profitSlices(rows: AttributionRow[], type: string | null): Slice[] {
  return type ? drinkSlices(rows, type, "contribution") : typeSlices(rows, "contribution").sort((a, b) => b.contribution - a.contribution);
}
