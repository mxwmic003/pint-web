import { Link } from "react-router";
import type { City } from "../lib/city";
import { marketPrice, type PcRate } from "../lib/barPrice";
import { FlipDigits } from "./k/FlipDigits";
import { BarPriceLine } from "./BarPriceLine";

export interface MarketRow { drink_name: string; price: number; change: number; trades_today: number }

/** The board's DRINK · MARKET · TODAY rows (9 Dec): "5.12 PC" (at launch "£5.12"), the day's move with its arrow, and
 *  the bar price line underneath. Used on the Market and on "Buy a practice pint" (the same rows as the app). */
export function MarketRows({ rows, city, rate, at }: { rows: MarketRow[]; city: City; rate: PcRate; at: { lat: number; lng: number } | null }) {
  if (!rows.length) return null;
  return (
    <>
      <div className="k-board-head" aria-hidden="true"><span>Drink</span><span>Market</span><span>Today</span></div>
      <ul className="k-rows content-in">
        {rows.map((d) => {
          const price = marketPrice(d.price, rate, city);
          return (
            <li key={d.drink_name} className="k-row-wrap">
              <Link to={`/market/drink/${encodeURIComponent(d.drink_name)}`} className="k-price-row" data-testid="market-row"
                aria-label={`${d.drink_name}, ${price}, ${d.change >= 0 ? "up" : "down"} ${Math.abs(d.change).toFixed(1)}% today`}>
                <span className="k-drink">{d.drink_name}<span className="k-sub">{d.trades_today} trades today</span></span>
                <span><FlipDigits value={price} /></span>
                <span className={d.change >= 0 ? "up" : "down"}>{d.change >= 0 ? "▲" : "▼"} <FlipDigits value={`${Math.abs(d.change).toFixed(1)}%`} /></span>
              </Link>
              <BarPriceLine drink={d.drink_name} city={city} at={at} />
            </li>
          );
        })}
      </ul>
    </>
  );
}
