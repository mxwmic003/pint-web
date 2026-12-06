import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchIsAdmin } from "../lib/qc";
import { useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { applyAppearance, loadAppearance, type Appearance } from "../lib/theme";
import { useStored } from "../lib/stored";
import { useFriendsMe } from "./FriendsPage";
import { Card, PageHeader, Segmented } from "../components/PageHeader";
import { SignInForm } from "../components/SignInForm";
import { LeaderboardNameControl } from "../components/LeaderboardNameControl";
import { Toggle } from "../components/Toggle";
import { ReportBug } from "../components/ReportBug";
import { AddToHomeScreen } from "../components/AddToHomeScreen";
import { MyPubsCard } from "./OwnerPage";
import { useCity } from "../lib/city";
import { Link, useNavigate, useSearchParams } from "react-router";
import { LIVE_SQL } from "../config";

// The Me tab (2 Dec; was Account, the app's AccountView): your profile, Friends, My ratings, Price Scout and your pubs,
// or the sign-in form. Settings (city, appearance, Pro charts, Home Screen, report a bug, sign out, delete my account)
// are behind the gear, the same for everyone.
const gear = <Link className="gear" to="/account/settings" aria-label="Settings" data-testid="me-settings">⚙︎</Link>;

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
  return (
    <div className="stack">
      <PageHeader title="Me" action={gear} />
      <Card title="Signed in as">
        <dl className="pairs">
          <dt>Name</dt><dd>{name}</dd>
          <dt>Email</dt><dd>{session.user.email}</dd>
        </dl>
      </Card>
      <Card title="Leaderboard name">
        <LeaderboardNameControl />
      </Card>
      <FriendsCard />
      {LIVE_SQL.rewards && (
        <Card>
          <Link className="link-row row-between" to="/account/price-scout"><span className="strong">🏅 Price Scout</span><span className="muted">›</span></Link>
          <p className="muted small">Points for keeping prices right. They count once other visitors confirm them.</p>
        </Card>
      )}
      {LIVE_SQL.reports && (
        <Card>
          <Link className="link-row row-between" to="/account/month" data-testid="account-month"><span className="strong">📅 Your month</span><span className="muted">›</span></Link>
          <p className="muted small">Pubs explored, money saved and more. Only you can see it.</p>
        </Card>
      )}
      {LIVE_SQL.crawls && (
        <Card>
          <Link className="link-row row-between" to="/account/crawls" data-testid="account-crawls"><span className="strong">🍻 Pub crawls</span><span className="muted">›</span></Link>
          <p className="muted small">Plan an evening with friends: short walks, prices and deals at each stop.</p>
        </Card>
      )}
      {LIVE_SQL.passport && (
        <Card>
          <Link className="link-row row-between" to="/account/passport" data-testid="account-passport"><span className="strong">📕 Pint passport</span><span className="muted">›</span></Link>
          <p className="muted small">A stamp for every pub you've been to. Only you can see it.</p>
        </Card>
      )}
      <PreferencesRow />
      <MyPubsCard />
      <AdminLink />
      <p className="muted small note">Buying pints stays in the iPhone app. Your Wallet tab shows what you hold, with each pint's QR code for the bar.</p>
    </div>
  );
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
          onChange={(v) => { setAppearance(v); applyAppearance(v); }} />
      </Card>
      <Card title="Practice market">
        <Toggle label="Pro charts" checked={proCharts} onChange={setProCharts} />
        <p className="muted small">Candlesticks, moving averages, Bollinger bands, RSI, volume and a depth chart on practice market drinks.</p>
      </Card>
      <AddToHomeScreen />
      <ReportBug />
      {session && <button className="secondary danger" onClick={signOut}>Sign out</button>}
      {session && LIVE_SQL.deleteAccount && <Link className="muted-link small note" to="/account/delete">Delete my account</Link>}
    </div>
  );
}

/** Me > Your preferences (the onboarding answers), kept in this browser only */
function PreferencesRow() {
  return (
    <Card>
      <Link className="link-row row-between" to="/account/preferences" data-testid="me-preferences"><span className="strong">🎛 Your preferences</span><span className="muted">›</span></Link>
      <p className="muted small">What you like, so Home can show it first. Kept in this browser only.</p>
    </Card>
  );
}

/** Only for admins (the server says who is one) */
function AdminLink() {
  const { session } = useAuth();
  const admin = useQuery({ queryKey: ["is_admin", session?.user.id], queryFn: fetchIsAdmin, enabled: !!session, staleTime: 10 * 60_000 });
  if (!admin.data) return null;
  return <Card><Link className="link-row row-between" to="/admin"><span className="strong">🛠 Data QC</span><span className="muted">›</span></Link></Card>;
}

/** Account > Friends, with a badge for requests waiting and new cheers (the app's FriendsBadge) */
function FriendsCard() {
  const me = useFriendsMe();
  const badge = (me.data?.requests_in ?? 0) + (me.data?.new_cheers ?? 0);
  return (
    <Card>
      <Link className="link-row row-between" to="/friends">
        <span className="strong">👥 Friends{me.data?.username ? <span className="muted small"> · {me.data.username}</span> : null}</span>
        <span>{badge > 0 && <span className="badge" aria-label={`${badge} new`}>{badge > 9 ? "9+" : badge}</span>} <span className="muted">›</span></span>
      </Link>
      <p className="muted small">Check in at pubs, see which friends are out, and choose who sees what.</p>
      <Link className="link-row row-between" to="/account/ratings"><span className="strong">⭐ My ratings</span><span className="muted">›</span></Link>
    </Card>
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
