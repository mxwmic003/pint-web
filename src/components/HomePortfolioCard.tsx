import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { useCity } from "../lib/city";
import { fetchHoldings, fetchSimAccount, STARTING_CREDITS } from "../lib/sim";
import { practiceValue, usePcRate } from "../lib/barPrice";
import { lightsDim } from "./Layout";

/** Home's practice portfolio card (9 Dec, the same as the app): a small piece of the board on the Home screen.
 *  "PC 112.40 ≈ £112.40 practice value, not real money" and the move since the 100 PC start, green ▲ / red ▼.
 *  Signed out or no practice account yet: "PC –" and "Start ›". Tapping it opens the Market. */
export function HomePortfolioCard() {
  const { session } = useAuth();
  const { city } = useCity();
  const rate = usePcRate(city);
  const account = useQuery({ queryKey: ["sim_account", session?.user.id, city.id], queryFn: () => fetchSimAccount(city), enabled: !!session, refetchInterval: 30_000 });
  const holdings = useQuery({ queryKey: ["holdings", session?.user.id, city.id], queryFn: () => fetchHoldings(city), enabled: !!account.data, refetchInterval: 30_000 });
  const has = !!session && !!account.data;
  const total = has ? account.data!.cash + (holdings.data ?? []).reduce((s, h) => s + h.price * h.quantity, 0) : 0;
  const start = account.data?.start_cash ?? STARTING_CREDITS;
  const move = ((total - start) / start) * 100;
  const up = move >= 0;
  return (
    <Link to="/market" {...lightsDim("/home", "/market")} className="k-home-portfolio" data-testid="home-portfolio"
      aria-label={has ? `Practice portfolio: PC ${total.toFixed(2)}, ${up ? "up" : "down"} ${Math.abs(move).toFixed(1)}%. Opens the Market` : "Practice portfolio: start practice trading in the Market"}>
      <span className="k-hp-left">
        <span className="k-hp-label">Practice portfolio</span>
        <span className="k-hp-value">{has ? `PC ${total.toFixed(2)}` : "PC –"}</span>
        {has && <span className="k-hp-sub">{practiceValue(total, rate, city)}</span>}
      </span>
      {has ? <span className={`k-hp-move ${up ? "up" : "down"}`}>{up ? "▲" : "▼"} {Math.abs(move).toFixed(1)}%</span>
           : <span className="k-hp-start">Start ›</span>}
    </Link>
  );
}
