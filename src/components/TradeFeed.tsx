import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchTradeFeed } from "../lib/sim";
import { pc } from "../lib/format";
import { Ago, Card } from "./PageHeader";
import { useCity } from "../lib/city";

/** Live trades across the practice market (no names: people show as "a trader", bots as "the market") */
export function TradeFeed({ limit = 8 }: { limit?: number }) {
  const { city } = useCity();
  const { data: trades = [] } = useQuery({ queryKey: ["trade_feed", city.id, limit], queryFn: () => fetchTradeFeed(city, limit), refetchInterval: 10_000 });
  if (!trades.length) return null;
  return (
    <Card title="Live trades" subtitle="Updates every 10 seconds">
      {trades.map((t, i) => (
        <div key={i} className="row compact">
          <span className={`strong ${t.side === "buy" ? "up" : "down"}`}>{t.side === "buy" ? "▲" : "▼"}</span>
          <span className="grow">
            {t.is_mine ? "You" : t.is_bot ? "The market" : "A trader"} {t.side === "buy" ? "bought" : "sold"} {t.quantity}{" "}
            <Link to={`/market/drink/${encodeURIComponent(t.drink_name)}`}>{t.drink_name}</Link> at <span className="mono">{pc(t.price)}</span>
          </span>
          <span className="muted small"><Ago iso={t.traded_at} /></span>
        </div>
      ))}
    </Card>
  );
}
