import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { LONDON, useCity } from "../lib/city";
import { endsText, fetchMyScoutBadges, fetchScoutWeek, homeLine, medal, meLine, ordinal, shoutOut, weekDay, wonLine } from "../lib/scoutWeek";
import { ShareButton } from "./ShareCard";
import { Icon } from "./k/Icon";

// Price Scout week (44e, 14 Dec; the app's ScoutWeek.swift): the weekly board on Price Scout, your badges on Me, and the
// Home card outside London. Recognition only: no money, credit or prizes.

export function useScoutWeek(enabled = true) {
  const { session } = useAuth();
  const { city } = useCity();
  return useQuery({ queryKey: ["price_scout_week", city.id, session?.user.id], queryFn: () => fetchScoutWeek(city), enabled, retry: false });
}

/** Price Scout > Price Scout week. Falls back to the old Scout of the week if the server can't give the board */
export function ScoutWeekSection({ fallback }: { fallback: React.ReactNode }) {
  const { city } = useCity();
  const week = useScoutWeek();
  if (week.isPending) return null;
  const b = week.data;
  if (!b) return <>{fallback}</>;
  const won = b.last_week.top.find((w) => w.is_me);
  return (
    <>
      {won && (
        <section className="card" aria-label="Well done">
          <h2>Well done</h2>
          <p className="strong" data-testid="scout-week-you-won">{wonLine(won, city.name)}</p>
          <ShareButton label="Share your shout-out" data-testid="scout-week-share"
            content={shoutOut({ ...won, city: city.name, week_start: b.last_week.week_start })} />
        </section>
      )}
      <section className="card" aria-label="Price Scout week">
        <h2>Price Scout week · {city.name}</h2>
        <p className="muted small strong" data-testid="scout-week-ends">{endsText(b.ends_at)}</p>
        {b.top.length === 0 && <p className="muted">Nobody yet this week: a verified price could put you top.</p>}
        <ol className="rows">
          {b.top.map((t) => (
            <li key={t.rank} className="row-between" data-testid="scout-week-row">
              <span><span className="accent strong scout-place">{t.rank <= 3 ? medal(t.rank) : t.rank}</span>{" "}
                {t.is_me ? <strong>{t.name} (you)</strong> : <strong>{t.name}</strong>}
                {t.badges > 0 && <span className="small" aria-label={`${t.badges} past top-3 ${t.badges === 1 ? "week" : "weeks"}`}> <Icon name="medal" />{t.badges > 1 ? `×${t.badges}` : ""}</span>}</span>
              <span className="mono strong">{t.points} pts</span>
            </li>
          ))}
        </ol>
        {b.me && <p className="small" data-testid="scout-week-me">{meLine(b.me)}</p>}
        <p className="muted small">Monday to Sunday, {city.name} time. Verified points only. The top 3 each week get a badge on their profile and a card to share: recognition only, no prizes. Names only for scouts who chose to show their leaderboard name.</p>
      </section>
      {b.last_week.top.length > 0 && (
        <section className="card" aria-label="Last week's top scouts">
          <h2>Last week's top scouts ({weekDay(b.last_week.week_start)})</h2>
          <ol className="rows">
            {b.last_week.top.map((w) => (
              <li key={w.place} className="row-between" data-testid="scout-last-week-row">
                <span>{medal(w.place)} <strong>{w.name}{w.is_me ? " (you)" : ""}</strong></span>
                <span className="mono strong">{w.points} pts</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

/** Me, under your name: your Price Scout week badges (only you see them), each with its shout-out card */
export function ScoutBadgesRow() {
  const { session } = useAuth();
  const badges = useQuery({ queryKey: ["my_scout_badges", session?.user.id], queryFn: fetchMyScoutBadges, enabled: !!session, retry: false });
  const list = badges.data ?? [];
  if (!list.length) return null;
  return (
    <section className="card" aria-label="Price Scout week badges">
      <p className="muted small strong">Price Scout week</p>
      <ul className="rows">
        {list.slice(0, 3).map((b) => (
          <li key={`${b.city_id}-${b.week_start}`} className="row-between" data-testid="scout-badge">
            <span className="strong"><span aria-hidden="true">{medal(b.place)} </span>{ordinal(b.place)} in {b.city} · week of {weekDay(b.week_start)}</span>
            <ShareButton content={shoutOut(b)} />
          </li>
        ))}
      </ul>
      {list.length > 3 && <p className="muted small">and {list.length - 3} more top-3 {list.length - 3 === 1 ? "week" : "weeks"}</p>}
    </section>
  );
}

/** Home, outside London (the Cape Town price drive): your place and the days left, opening Price Scout */
export function ScoutWeekHomeCard() {
  const { city } = useCity();
  const outside = city.id !== LONDON;
  const week = useScoutWeek(outside);
  if (!outside || !week.data) return null;
  return (
    <Link to="/account/price-scout" className="card card-link me-card" data-testid="scout-week-home">
      <span className="me-card-body"><span className="strong"><Icon name="medal" /> Price Scout week in {city.name}</span>
        <span className="muted small block">{homeLine(week.data)}</span></span>
      <span className="me-card-end"><span className="chev" aria-hidden="true">›</span></span>
    </Link>
  );
}
