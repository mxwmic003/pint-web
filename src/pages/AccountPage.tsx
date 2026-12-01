import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { applyAppearance, loadAppearance, type Appearance } from "../lib/theme";
import { useStored } from "../lib/stored";
import { Card, PageHeader, Segmented } from "../components/PageHeader";
import { SignInForm } from "../components/SignInForm";
import { LeaderboardNameControl } from "../components/LeaderboardNameControl";
import { Toggle } from "../components/Toggle";
import { ReportBug } from "../components/ReportBug";
import { AddToHomeScreen } from "../components/AddToHomeScreen";
import { MyPubsCard } from "./OwnerPage";
import { useCity } from "../lib/city";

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
      <MyPubsCard />
      {settings}
      <Card title="Coming soon on the web">
        <ul className="ticks">
          <li>Friends and check-ins, with "I'm here" (your location stays in your browser)</li>
          <li>Pint Stats with share cards</li>
          <li>Ratings, and your privacy settings</li>
        </ul>
        <p className="muted small">Buying and redeeming real pints stay in the iPhone app. Your Wallet tab shows what you hold.</p>
      </Card>
      <ReportBug />
      <button className="secondary danger" onClick={signOut}>Sign out</button>
    </div>
  );
}
