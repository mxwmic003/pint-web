import { perCompareText, priceWithSize, type City } from "../lib/city";

/** A price in a compared or ranked list (42a): "R45 · 440 ml" with "R51.14 per 500 ml" under it in Cape Town;
 *  just "£6.40" in London (unchanged) */
export function CityPrice({ price, ml, city, className = "number" }: { price: number; ml?: number | null; city: City; className?: string }) {
  const per = perCompareText(price, ml, city);
  return (
    <>
      <span className={className}>{priceWithSize(price, ml, city)}</span>
      {per && <span className="muted tiny block" data-testid="per-compare">{per}</span>}
    </>
  );
}
