import { useDeferredValue, useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { money, useCity } from "../lib/city";
import { fetchMyRewards, fetchRewardCredit, fetchRewardHistory, fetchScoutLeaderboard, fetchScoutOfTheWeek, progress, statusText } from "../lib/rewards";
import { ShareButton } from "../components/ShareCard";
import { ScoutWeekSection, useScoutWeek } from "../components/ScoutWeek";
import { LIVE_SQL } from "../config";
import { PageHeader } from "../components/PageHeader";
import { SkeletonCard } from "../components/Skeleton";
import { Odometer } from "../components/Odometer";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// Account > Price Scout (the app's PriceScoutView): your points, level, today's caps, how points work, your prices
export function PriceScoutPage() {
  const { session, ready } = useAuth();
  const { city } = useCity();
  const uid = session?.user.id;
  const mine = useQuery({ queryKey: ["my_rewards", uid], queryFn: fetchMyRewards, enabled: !!session });
  const rows = useQuery({ queryKey: ["my_reward_history", uid], queryFn: () => fetchRewardHistory(), enabled: !!session });
  const credit = useQuery({ queryKey: ["my_reward_credit", uid], queryFn: fetchRewardCredit, enabled: !!session && LIVE_SQL.rewardCredit });

  if (!ready) return <PageHeader title="Price Scout" back="/account" backLabel="Me" />;
  if (!session) {
    return (
      <div className="stack">
        <PageHeader title="Price Scout" back="/account" backLabel="Me" />
        <section className="card empty"><h2>Sign in to see your points</h2><Link className="button primary" to="/account">Sign in</Link></section>
      </div>
    );
  }
  const m = mine.data;
  const example = money(5.5, city);

  return (
    <div className="stack">
      <PageHeader title="Price Scout" back="/account" backLabel="Me" />
      {m ? (
        <section className="hero">
          <h2 className="hero-title" data-testid="scout-level">{m.level_name}</h2>
          <div className="hero-number">
            <span><Odometer text={String(m.points)} testid="scout-points" /></span><small>points</small>
            {m.pending_points > 0 && <small className="grow-right strong" data-testid="scout-pending">+{m.pending_points} pending</small>}
          </div>
          <div className="progress" role="progressbar" aria-label="Progress to the next level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress(m) * 100)}>
            <span style={{ width: `${progress(m) * 100}%` }} />
          </div>
          <p className="hero-muted small">
            {m.next_level_name && m.next_level_at != null ? `${Math.max(0, m.next_level_at - m.points)} points to ${m.next_level_name}` : "The top level. Thank you!"}
          </p>
          {m.paused_until && <p className="small strong">Points are paused until {day(m.paused_until)} after 3 prices that turned out wrong.</p>}
          <p className="hero-muted small">Today you can still earn for {m.reports_left_today} price reports and {m.confirms_left_today} confirmations.</p>
        </section>
      ) : mine.isError ? (
        <p className="error">Couldn't load your points. <button className="link" onClick={() => mine.refetch()}>Try again</button></p>
      ) : <SkeletonCard lines={3} label="Loading your points…" />}

      {LIVE_SQL.rewardsPhotos && <ScoutBoards cityName={city.name} />}

      {credit.data && (
        <section className="card" aria-label="Credit">
          <h2>Credit</h2>
          {credit.data.on ? (
            <>
              <p className="row-between" data-testid="scout-credit"><span>Credit earned this month</span>
                <span className="mono strong">{money(credit.data.earned_month, city)} of {money(credit.data.cap_month, city)}</span></p>
              {credit.data.unspent > 0 && <p className="muted small">{money(credit.data.unspent, city)} to spend on any drink in the app, soft drinks included.</p>}
            </>
          ) : (
            <p data-testid="scout-credit">Coming with buying in the app: each verified point will also be worth {Math.round(credit.data.pence_per_point)}p of credit,
              up to {money(credit.data.cap_month, city)} a month, to spend on any drink, soft drinks included. Points you earn before then count for your level, not credit.</p>
          )}
          <p className="muted small">Reward credit can't be cashed out, sold or sent, and it's used before credit you paid for.</p>
        </section>
      )}

      <section className="card">
        <h2>How points work</h2>
        <ul className="ticks small">
          <li>Report a price: 10 points. Confirm a price at the pub ("Still {example}?"): 3 points.{LIVE_SQL.rewardsPhotos && " A menu photo or receipt: 15 points."}</li>
          {LIVE_SQL.rewardsPhotos && <li>Bounty pubs (no price for 30 days) pay double. Look for the target on the map.</li>}
          <li>Points are pending until 3 other visitors, or the pub, see the same price. Then they count.</li>
          <li>A price that turns out wrong costs 5 points. Three in a month pauses points for 30 days.</li>
          <li>Points for the same drink at a pub once a week, and up to 20 reports and 20 confirmations a day.</li>
          <li>Points are for keeping prices right, never for buying, drinking, checking in or rating. They have no cash value.</li>
        </ul>
      </section>

      <section className="card">
        <h2>Your prices</h2>
        {rows.data && rows.data.length === 0 && <p className="muted">Nothing yet. On a pub page, tap "Report a price".</p>}
        <ul className="rows">
          {(rows.data ?? []).map((r, i) => (
            <li key={`${r.created_at}-${i}`} className="row" data-testid="scout-row">
              <span className="grow">
                <span className="strong block">{r.kind === "menu_photo" ? `📷 ${r.drink_name}` : `${r.drink_name} ${money(r.price, city)}`}</span>
                <span className="muted small block">{r.pub_name}</span>
                {r.reason && r.status !== "pending" && <span className="muted tiny block">{r.reason}</span>}
              </span>
              <span className={`strong ${r.status === "verified" ? "accent" : r.status === "rejected" ? "bad" : "muted"}`}>{statusText(r)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Price Scout leaderboards (27a): Scout of the week (top 3 in the city, and your week to share) and the top scouts by
 *  area over 30 days. Verified points only; names only for people who chose to show one; never account ids. */
function ScoutBoards({ cityName }: { cityName: string }) {
  const [area, setArea] = useState("");
  const typed = useDeferredValue(area.trim());
  const { city } = useCity();
  const scoutWeek = useScoutWeek(LIVE_SQL.scoutWeek);   // the same query as the section below (shared, asked once)
  const needOld = !LIVE_SQL.scoutWeek || scoutWeek.isError || (scoutWeek.isSuccess && !scoutWeek.data);
  const week = useQuery({ queryKey: ["scout_of_the_week", city.id], queryFn: () => fetchScoutOfTheWeek(city), enabled: needOld });
  const board = useQuery({ queryKey: ["scout_leaderboard", city.id, typed], queryFn: () => fetchScoutLeaderboard(typed.length >= 2 ? typed : null, city) });
  const me = week.data?.me;
  const areaTitle = typed.length >= 2 ? typed : cityName;
  // the rolling 7 days (27a): shown until Price Scout week (44e) answers
  const scoutOfTheWeek = (
      <section className="card" aria-label="Scout of the week">
        <div className="row-between"><h2>Scout of the week</h2>
          {me && me.prices > 0 && <ShareButton content={{ kicker: "PRICE SCOUT", headline: `${me.prices} ${me.prices === 1 ? "price" : "prices"}`,
            caption: `Confirmed this week at ${me.pubs} ${cityName} ${me.pubs === 1 ? "pub" : "pubs"}, keeping pint prices right`,
            rows: [["Points this week", String(me.points)]], basedOn: "Verified by other visitors · Pint Trader" }} />}</div>
        <p className="muted small">The last 7 days across {cityName}. Names only for scouts who chose to show their practice leaderboard name.</p>
        {week.data && week.data.top.length === 0 && <p className="muted">Nobody yet this week: a verified price could make it you.</p>}
        <ol className="rows">
          {(week.data?.top ?? []).map((t) => (
            <li key={t.rank} className="row-between" data-testid="scout-week-row"><span><span className="accent strong">{["🥇", "🥈", "🥉"][t.rank - 1] ?? t.rank}</span> {t.is_me ? <strong>{t.name} (you)</strong> : t.name}</span>
              <span className="mono strong">{t.points} pts</span></li>
          ))}
        </ol>
        {me && <p className="muted small" data-testid="scout-week-me">Your week: {me.points} points, {me.prices} prices confirmed at {me.pubs} {me.pubs === 1 ? "pub" : "pubs"}</p>}
      </section>
  );
  return (
    <>
      {LIVE_SQL.scoutWeek ? <ScoutWeekSection fallback={scoutOfTheWeek} /> : scoutOfTheWeek}
      <section className="card" aria-label="Top scouts">
        <h2>Top scouts in {areaTitle}</h2>
        <p className="muted small">Verified points in the last 30 days.</p>
        <input type="search" aria-label="Area or postcode" placeholder={`Area, e.g. Clapham or SW4 (empty = ${cityName})`} value={area} onChange={(e) => setArea(e.target.value)} />
        {board.data && board.data.length === 0 && <p className="muted">No verified prices in {areaTitle} in the last 30 days yet.</p>}
        <ol className="rows">
          {(board.data ?? []).map((r) => (
            <li key={`${r.rank}-${r.name}`} className="row-between" data-testid="scout-board-row"><span><span className="accent strong">{r.rank}</span> {r.is_me ? <strong>{r.name} (you)</strong> : r.name}</span>
              <span className="mono small strong">{r.points} pts</span></li>
          ))}
        </ol>
      </section>
    </>
  );
}
