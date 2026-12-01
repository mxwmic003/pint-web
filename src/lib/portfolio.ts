// Portfolio analysis drill-down (the app's PortfolioView, 1 Dec): the allocation ring and "What made you money" open
// on drink types; a type opens the drinks inside it. Built from sim_attribution's rows; no server change.

export interface AttributionRow { drink_name: string; drink_type: string; quantity: number; value: number; unrealised: number; realised: number }
export interface Slice { name: string; value: number; contribution: number; drinks: number }

/** Profit or loss: taken (sold) plus on paper (held) */
export const contribution = (r: { unrealised: number; realised: number }) => r.unrealised + r.realised;

/** Group the drinks by type (Stout, Lager...), biggest first by value or by size of profit or loss */
export function typeSlices(rows: AttributionRow[], by: "value" | "contribution"): Slice[] {
  const groups = new Map<string, Slice>();
  for (const r of rows) {
    const type = r.drink_type || "Other";
    const g = groups.get(type) ?? { name: type, value: 0, contribution: 0, drinks: 0 };
    g.value += r.value;
    g.contribution += contribution(r);
    g.drinks += 1;
    groups.set(type, g);
  }
  return [...groups.values()].sort((a, b) => Math.abs(b[by]) - Math.abs(a[by]));
}

/** The drinks inside one type */
export function drinkSlices(rows: AttributionRow[], type: string): Slice[] {
  return rows.filter((r) => (r.drink_type || "Other") === type)
    .map((r) => ({ name: r.drink_name, value: r.value, contribution: contribution(r), drinks: 1 }));
}

/** The ring: types and cash, or the drinks held inside one type (biggest first) */
export function ringSlices(rows: AttributionRow[], cash: number, type: string | null): Slice[] {
  const held = rows.filter((r) => r.value > 0);
  if (type) return drinkSlices(held, type).sort((a, b) => b.value - a.value);
  return [...typeSlices(held, "value"), { name: "Cash", value: cash, contribution: 0, drinks: 0 }].filter((s) => s.value > 0);
}

/** The bars: types, or the drinks inside one type, most profit first */
export function profitSlices(rows: AttributionRow[], type: string | null): Slice[] {
  return (type ? drinkSlices(rows, type) : typeSlices(rows, "contribution")).sort((a, b) => b.contribution - a.contribution);
}
