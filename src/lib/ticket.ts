// The trade ticket's sums, the same as the app's SimDrinkView (the server works out the real amounts).

/** Seller's fee: 2% of the sale, at least 5p, rounded to the penny */
export function sellerFee(price: number, quantity: number): number {
  return Math.max(0.05, Math.round(price * quantity * 0.02 * 100) / 100);
}

/** Buying at best takes the cheapest seller; selling at best takes the highest buyer */
export function bestPrice(levels: { side: "bid" | "ask"; price: number }[], buying: boolean): number | null {
  const prices = levels.filter((l) => l.side === (buying ? "ask" : "bid")).map((l) => l.price);
  if (!prices.length) return null;
  return buying ? Math.min(...prices) : Math.max(...prices);
}
