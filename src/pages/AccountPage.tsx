import { useQuery, useQueryClient } from "@tanstack/react-query";
import { HelpCard } from "../components/Tour";
import { YourTaste } from "../components/Unlocks";
import { fetchStamps } from "../lib/passport";
import { NEW_NAV } from "../nav/flag";
import { ScoutBadgesRow } from "../components/ScoutWeek";
import { fetchMyRewards } from "../lib/rewards";
import { fetchMyMonth, londonMonthStart } from "../lib/reports";
import { fetchMyCrawls } from "../lib/crawls";
import { fetchIous, tally } from "../lib/rounds";
import { money } from "../lib/city";
import { useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { applyAppearance, loadAppearance, type Appearance } from "../lib/theme";
import { markAppearanceChosen } from "../lib/aiCore";
import { AlertsRow, TasteRow } from "../components/AiCore";
import { useStored } from "../lib/stored";
import { useFriendsMe } from "./FriendsPage";
import { Card, PageHeader, Segmented } from "../components/PageHeader";
import { SignInForm } from "../components/SignInForm";
import { LeaderboardNameControl } from "../components/LeaderboardNameControl";
import { Toggle } from "../components/Toggle";
import { ReportBug } from "../components/ReportBug";
import { AddToHomeScreen } from "../components/AddToHomeScreen";
import { useMyPubRoles } from "./OwnerPage";
import { useCity } from "../lib/city";
import { Link, useNavigate, useSearchParams } from "react-router";
import { LIVE_SQL } from "../config";
import { CrownSetting } from "../components/Crown";
import { Icon } from "../components/k/Icon";

// The Me tab (2 Dec; was Account, the app's AccountView): your profile, Friends, My ratings, Price Scout and your pubs,
// or the sign-in form. Settings (city, appearance, Pro charts, Home Screen, report a bug, sign out, delete my account)
// are behind the gear, the same for everyone.
const gear = <span className="button-row"><Link className="gear" to="/account/help" aria-label="Help" data-testid="me-help">?</Link><Link className="gear" to="/account/settings" aria-label="Settings" data-testid="me-settings">⚙︎</Link></span>;

export function AccountPage() {
  const { session, ready } = useAuth();
  const [params] = useSearchParams(); // ?create=1: Welcome's "Sign up" or a guest's "Sign up or sign in"

  if (!ready) return <PageHeader title="Me" action={gear} />;

  if (!session) {
    return (
      <div className="stack">
        <PageHeader title="Me" action={gear} />
        <DeletedNotice />
        <SignInForm key={params.get("create") ?? ""} startCreating={params.get("create") === "1"} />
        <PreferencesRow />
      </div>
    );
  }

  const name = (session.user.user_metadata?.display_name as string | undefined) || "—";
  return <MeSignedIn name={name} email={session.user.email ?? ""} />;
}

/** Me, signed in, laid out as KMe (design/k-reference-2, 9 Dec): your initials, name and (once it exists) your own
 *  credibility band; three tiles (pubs, prices, points); then one card per place, each with a live one-line summary. */
function MeSignedIn({ name, email }: { name: string; email: string }) {
  const sum = useMeSummaries();
  const shown = name !== "—" ? name : email.split("@")[0];
  const initials = shown.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
  return (
    <div className="stack k-me">
      <header className="pagehead k-me-head">
        <span className="k-avatar" aria-hidden="true">{initials}</span>
        <span className="k-me-who">
          <h1 className="visually-hidden">Me</h1>
          <span className="k-me-name">{shown}</span>
          {/* Only on your own Me page: your credibility band. Waits for the credibility score (RECOMMENDATIONS_PLAN 1b, on hold). */}
          {sum.band && <span className="k-me-band" data-testid="me-band">{sum.band}</span>}
        </span>
        {gear}
      </header>
      {LIVE_SQL.scoutWeek && <ScoutBadgesRow />}
      <div className="k-me-tiles">
        <Tile label="Pubs" value={sum.pubs} />
        <Tile label="Prices" value={sum.prices} />
        <Tile label="Points" value={sum.points} />
      </div>
      <YourTaste />{/* progression (46a): the notes you pick most, once there are enough */}
      {NEW_NAV && <MeCard to="/wallet" data-testid="nav-wallet" title="👛 Wallet" detail="Your pints, vouchers and credit." />}
      {LIVE_SQL.passport && (
        <MeCard to="/account/passport" data-testid="account-passport" title="📕 Pint passport" detail={sum.passport ?? "A stamp for every pub you've been to. Only you can see it."}
          right={sum.passportCount} />
      )}
      {LIVE_SQL.reports && (
        <MeCard to="/account/month" data-testid="account-month" title="📅 Your month" detail={sum.month ?? "Pubs explored, money saved and more. Only you can see it."} />
      )}
      {LIVE_SQL.crawls && (
        <MeCard to="/account/crawls" data-testid="account-crawls" title={<><Icon name="cheers" /> My crawls</>} detail={sum.crawls ?? "Plan an evening with friends: short walks, prices and deals at each stop."} />
      )}
      {LIVE_SQL.rewards && (
        <MeCard to="/account/price-scout" title={<><Icon name="medal" /> Price Scout</>} detail={sum.scout ?? "Points for keeping prices right. They count once other visitors confirm them."} />
      )}
      {LIVE_SQL.rounds && (
        <MeCard to="/friends/ious" data-testid="account-ious" title="🍺 Pint IOUs" detail={sum.ious ?? "Who owes whom a pint. Nothing owed right now."} />
      )}
      <FriendsCard />
      <PreferencesRow />
      <TasteRow />
      <AlertsRow />
      <MeCard to="/account/settings" data-testid="account-home-screen" title="📲 Add to Home Screen" detail="Open Pint Trader like an app. The steps are in Settings." />
      {LIVE_SQL.pubPortal && <PubCards />}
      <Card title="Signed in as">
        <dl className="pairs">
          <dt>Name</dt><dd>{name}</dd>
          <dt>Email</dt><dd>{email}</dd>
        </dl>
      </Card>
      <Card title="Leaderboard name">
        <LeaderboardNameControl />
      </Card>
      <p className="muted small note">Your Wallet tab shows the pints you hold, with each pint's QR code for the bar.</p>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string | null }) {
  return <div className="k-tile-stat"><span className="k-ts-label">{label}</span><span className="k-ts-value">{value ?? "–"}</span></div>;
}

/** 1234 → "1.2k" (the tiles are small) */
export const short = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n));

/** The live one-line summaries on Me's cards (KMe), from what each page already loads. Missing data = the card's usual words. */
function useMeSummaries() {
  const { session } = useAuth();
  const { city } = useCity();
  const uid = session?.user.id;
  const stamps = useQuery({ queryKey: ["my_passport", uid], queryFn: fetchStamps, enabled: !!uid && LIVE_SQL.passport });
  const rewards = useQuery({ queryKey: ["my_rewards", uid], queryFn: fetchMyRewards, enabled: !!uid && LIVE_SQL.rewards });
  const month = useQuery({ queryKey: ["my_month", uid, londonMonthStart(0), city.id], queryFn: () => fetchMyMonth(londonMonthStart(0), city), enabled: !!uid && LIVE_SQL.reports });
  const crawls = useQuery({ queryKey: ["my_crawls", uid], queryFn: fetchMyCrawls, enabled: !!uid && LIVE_SQL.crawls });
  const ious = useQuery({ queryKey: ["my_ious", uid], queryFn: fetchIous, enabled: !!uid && LIVE_SQL.rounds });

  const st = stamps.data, r = rewards.data, m = month.data, c = crawls.data;
  const areas = st ? new Set(st.map((x) => x.area).filter(Boolean)).size : 0;
  const iouLine = tally(ious.data ?? []).slice(0, 2).map((t) => (t.net < 0 ? `You owe ${t.friend} ${-t.net}` : `${t.friend} owes you ${t.net}`)).join(" · ");
  const next = c?.filter((x) => new Date(x.starts_at).getTime() > Date.now()).sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
  return {
    band: null as string | null,
    pubs: st ? String(st.length) : null,
    prices: r ? short(r.verified + r.pending) : null,
    points: r ? short(r.points) : null,
    passport: st ? `${st.length} ${st.length === 1 ? "stamp" : "stamps"} · ${areas} ${areas === 1 ? "area" : "areas"}` : null,
    passportCount: st ? String(st.length) : undefined,
    month: m ? `${m.pubs_explored} ${m.pubs_explored === 1 ? "pub" : "pubs"} · ${m.pints_redeemed} ${m.pints_redeemed === 1 ? "pint" : "pints"} · ${money(m.money_saved, city)} saved` : null,
    crawls: c ? (c.length ? `${c.length} saved${next ? ` · ${next.title}` : ""}` : null) : null,
    scout: r ? `${r.level_name} · ${short(r.points)} points` : null,
    ious: iouLine || null,
  };
}

/** Settings, behind the gear on Me (the app's SettingsView): the same for everyone, plus Sign out and Delete my account */
export function SettingsPage() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [appearance, setAppearance] = useState<Appearance>(loadAppearance);
  const [proCharts, setProCharts] = useStored("proCharts", false);
  const { city, cities, choose } = useCity();

  async function signOut() {
    await supabase.auth.signOut();
    queryClient.clear(); // forget anything loaded for the signed-in person
    navigate("/account", { replace: true }); // back to Me, which shows the sign-in form
  }

  return (
    <div className="stack">
      <PageHeader title="Settings" back="/account" backLabel="Me" />
      {cities.length > 1 && (
        <Card title="City" subtitle="Prices, Map and pub pages follow it.">
          <Segmented label="City" value={city.id} onChange={choose} options={cities.map((c) => ({ label: c.name, value: c.id }))} />
        </Card>
      )}
      <Card title="Appearance">
        <Segmented label="Appearance" value={appearance}
          options={[{ label: "System", value: "system" }, { label: "Light", value: "light" }, { label: "Dark", value: "dark" }]}
          onChange={(v) => { setAppearance(v); applyAppearance(v); markAppearanceChosen(); }} />
      </Card>
      <Card title="Practice market">
        <Toggle label="Pro charts" checked={proCharts} onChange={setProCharts} />
        <p className="muted small">Candlesticks, moving averages, Bollinger bands, RSI, volume and a depth chart on practice market drinks.</p>
      </Card>
      {LIVE_SQL.unlocks && <MeCard to="/account/settings/features" data-testid="settings-features" title="🧩 Features"
        detail="Some parts of the app appear once it knows you a little. Switch any of them on early, or off." />}
      <CrownSetting />
      <AddToHomeScreen />
      <HelpCard />
      <MeCard to="/account/about" data-testid="settings-about" title="ℹ️ About and data sources" detail="Where the pub, venue and weather data comes from, and the licences." />
      <MeCard to="/privacy" data-testid="settings-privacy" title="🔒 Privacy policy" detail="What we keep, why, who helps us run Pint Trader, and your rights." />
      <ReportBug />
      {session && <button className="secondary danger" onClick={signOut}>Sign out</button>}
      {session && LIVE_SQL.deleteAccount && <Link className="muted-link small note" to="/account/delete">Delete my account</Link>}
    </div>
  );
}

/** Me > Your preferences (the onboarding answers), kept in this browser only */
function PreferencesRow() {
  return (
    <MeCard to="/account/preferences" data-testid="me-preferences" title="🎛 Your preferences" detail="What you like, so Home can show it first. Kept in this browser only." />
  );
}

/** Me > Friends, with a badge for requests waiting and new cheers (the app's FriendsBadge), and My ratings */
function FriendsCard() {
  const me = useFriendsMe();
  const badge = (me.data?.requests_in ?? 0) + (me.data?.new_cheers ?? 0);
  return (
    <>
      <MeCard to="/friends" title={<>👥 Friends{me.data?.username ? <span className="muted small"> · {me.data.username}</span> : null}</>}
        detail="Check in at pubs, see which friends are out, and choose who sees what."
        badge={badge > 0 ? <span className="badge" aria-label={`${badge} new`}>{badge > 9 ? "9+" : badge}</span> : null} />
      <MeCard to="/account/ratings" title="⭐ My ratings" detail="Everything you've rated, and what you can still change." />
    </>
  );
}

/** One Me panel: the whole card is one link (it opens a page): no underlined words, the chevron on the right, a
 *  highlight on hover and a press on tap, and a clear focus ring (9 Dec, Michael) */
function MeCard({ to, title, detail, badge, right, "data-testid": testid }: {
  to: string; title: React.ReactNode; detail?: string; badge?: React.ReactNode; right?: string; "data-testid"?: string;
}) {
  return (
    <Link to={to} className="card card-link me-card" data-testid={testid}>
      <span className="me-card-body"><span className="strong">{title}</span>{detail && <span className="muted small block">{detail}</span>}</span>
      <span className="me-card-end">{badge}{right && <span className="k-me-count">{right}</span>}<span className="chev" aria-hidden="true">›</span></span>
    </Link>
  );
}

/** Me > Work at a pub and Manage my pubs (the app's WorkAtAPubSection and MePanel, 39a–c) */
function PubCards() {
  const roles = useMyPubRoles();
  const work = (roles.data ?? []).filter((r) => r.role !== "owner");
  const managed = (roles.data ?? []).filter((r) => r.role !== "staff");
  const names = (list: { pub_name: string }[]) => list.map((r) => r.pub_name).join(", ");
  return (
    <>
      <MeCard to="/account/work" data-testid="me-join-team" title="🧑‍🍳 Work at a pub"
        detail={work.length ? `On the team at ${names(work)}.` : "Work at a pub? Enter your staff code."} />
      <MeCard to="/account/pubs" data-testid="account-manage-pubs" title="🏪 Manage my pubs"
        detail={managed.length ? names(managed) : "For pub owners and managers: prices, deals, games shown, staff and your weekly report."}
        right={managed.length ? String(managed.length) : undefined} />
    </>
  );
}

/** Set by Delete my account; read once by the sign-in page */
export const DELETED_NOTICE = "accountDeletedNotice";

/** Once, on the sign-in page, after deleting an account (like the app's AccountDeletedNotice) */
function DeletedNotice() {
  const [show, setShow] = useStored(DELETED_NOTICE, false);
  if (!show) return null;
  return (
    <p className="notice row-between" role="status">
      <span>Your account has been deleted.</span>
      <button className="link" onClick={() => setShow(false)}>OK</button>
    </p>
  );
}

/** Me › ? (the walkthrough, §5.3): the same Help as in Settings */
export function HelpPage() {
  return (
    <div className="stack">
      <PageHeader title="Help" back="/account" backLabel="Me" />
      <HelpCard />
    </div>
  );
}
