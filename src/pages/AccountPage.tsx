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
import { Link } from "react-router";
import { LIVE_SQL } from "../config";

export function AccountPage() {
  const { session, ready } = useAuth();
  const queryClient = useQueryClient();
  const [appearance, setAppearance] = useState<Appearance>(loadAppearance);
  const [proCharts, setProCharts] = useStored("proCharts", false);
  const { city, cities, choose } = useCity();

  async function signOut() {
    await supabase.auth.signOut();
    queryClient.clear(); // forget anything loaded for the signed-in person
  }

  const settings = (
    <>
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
    </>
  );

  if (!ready) return <PageHeader title="Account" />;

  if (!session) {
    return (
      <div className="stack">
        <PageHeader title="Account" />
        <DeletedNotice />
        <SignInForm />
        {settings}
        <ReportBug />
      </div>
    );
  }

  const name = (session.user.user_metadata?.display_name as string | undefined) || "—";
  return (
    <div className="stack">
      <PageHeader title="Account" />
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
      <AdminLink />
      <MyPubsCard />
      {LIVE_SQL.rewards && (
        <Card>
          <Link className="link-row row-between" to="/account/price-scout"><span className="strong">🏅 Price Scout</span><span className="muted">›</span></Link>
          <p className="muted small">Points for keeping prices right. They count once other visitors confirm them.</p>
        </Card>
      )}
      {settings}
      <Card title="Coming soon on the web">
        <ul className="ticks">
          <li>Pint Stats with share cards</li>
        </ul>
        <p className="muted small">Buying pints stays in the iPhone app. Your Wallet tab shows what you hold, with each pint's QR code for the bar.</p>
      </Card>
      <ReportBug />
      <button className="secondary danger" onClick={signOut}>Sign out</button>
      {LIVE_SQL.deleteAccount && <Link className="muted-link small note" to="/account/delete">Delete my account</Link>}
    </div>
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
