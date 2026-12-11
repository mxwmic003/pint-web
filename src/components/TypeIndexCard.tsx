import { useQuery } from "@tanstack/react-query";
import { fetchPintStats, type IndexSeries } from "../lib/market";
import { percentText, shortDate } from "../lib/format";
import { Sparkline } from "./Sparkline";
import { money, useCity } from "../lib/city";

/** "London Stout Index" (step 4), shown when a type is chosen. Says it's building up until there's enough data. */
export function TypeIndexCard({ type }: { type: string }) {
  const { city } = useCity();
  const { data: stats, isError } = useQuery({ queryKey: ["pint_stats", city.id], queryFn: () => fetchPintStats(city), staleTime: 5 * 60_000 });
  const series: IndexSeries | undefined = stats?.indices?.find((s) => s.kind === "type" && s.name === type);

  let waiting: string;
  if (!stats) waiting = isError ? `The ${type} index couldn't load. Try again in a moment.` : `Loading the ${type} index…`;
  else if (!stats.unlocked)
    waiting = `Building up: the ${type} index appears once ${stats.needed} ${city.name} pubs are priced (${stats.priced_pubs} so far).`;
  else waiting = `Building up: the ${type} index starts once 5 pubs sell a ${type.toLowerCase()} we can count.`;

  return (
    <section className="hero">
      <div className="label">{city.name.toUpperCase()} {type.toUpperCase()} INDEX</div>
      {series ? (
        <>
          <div className="hero-number">
            <span className={series.change_pct > 0 ? "up" : series.change_pct < 0 ? "down" : ""}>{percentText(series.change_pct)}</span>
            <small>since {shortDate(series.since)}</small>
          </div>
          <Sparkline values={series.points.map((p) => p.change_pct)} />
          <p className="hero-muted small">
            Every {type.toLowerCase()} pint at {series.pubs} {series.pubs === 1 ? "pub" : "pubs"}
            {series.avg_price != null && ` · average ${money(series.avg_price, city)}`} · same-pub price changes, so pubs joining
            never move it
          </p>
        </>
      ) : (
        <p className="hero-muted">{waiting}</p>
      )}
    </section>
  );
}
