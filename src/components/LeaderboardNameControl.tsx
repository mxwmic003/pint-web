import { PourLoader } from "./k/PourLoader";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { fetchLeaderboardSetting, joinSimMarket, saveLeaderboardName, serverMessage, type LeaderboardSetting } from "../lib/sim";
import { useAuth } from "../lib/auth";
import { Toggle } from "./Toggle";
import { useCity } from "../lib/city";
import { useStartCash } from "../lib/pubHooks";

// "Show my name on the leaderboard" (off by default: you show as "Anonymous trader"). The server checks every name.
export function LeaderboardNameControl() {
  const start = useStartCash();
  const { city } = useCity();
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const [setting, setSetting] = useState<LeaderboardSetting | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [show, setShow] = useState(false);
  const [name, setName] = useState("");
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  function apply(s: LeaderboardSetting) {
    setSetting(s);
    setShow(s.show_name);
    setName(s.show_name ? s.display_name : ""); // never fills in your sign-up name for you
  }

  useEffect(() => {
    if (!session) { setLoaded(true); return; }
    fetchLeaderboardSetting().then((s) => s && apply(s)).catch(() => {}).finally(() => setLoaded(true));
  }, [session]);

  const changed = setting !== null && (show !== setting.show_name || (show && name !== setting.display_name));

  async function join() {
    setWorking(true);
    try {
      await joinSimMarket(city);
      const s = await fetchLeaderboardSetting();
      if (s) apply(s);
      setMessage(null);
      queryClient.invalidateQueries();
    } catch (e) { setMessage(serverMessage(e)); } finally { setWorking(false); }
  }

  async function save() {
    setWorking(true);
    try {
      apply(await saveLeaderboardName(show, name.trim()));
      setMessage(null);
      setSaved(show ? `Saved: you show as "${name.trim()}".` : "Saved: you show as \"Anonymous trader\".");
      queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["weekend_cup"] });
    } catch (e) { setMessage(serverMessage(e)); setSaved(null); } finally { setWorking(false); }
  }

  if (!loaded) return <PourLoader label="Loading…" />;
  return (
    <div className="form">
      <Toggle label="Show my name on the leaderboard" checked={show} disabled={!setting || working} onChange={setShow} />
      {!session ? (
        <p className="muted small">Sign in first. Until you choose a name, you show as "Anonymous trader".</p>
      ) : !setting ? (
        <>
          <p className="muted small">You need a practice account first: it's free and starts with {start} Pint Credits (PC, not real money).</p>
          <button className="primary" disabled={working} onClick={join}>{working ? "Opening…" : "Start practice trading"}</button>
        </>
      ) : show ? (
        <>
          <input aria-label="Leaderboard name" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoCapitalize="words" autoCorrect="off" />
          <p className="muted small">
            2–20 letters, numbers or spaces. Everyone can see it, so a nickname is a good idea. You can change it once a
            week, and names that others find offensive can be reported and removed.
          </p>
        </>
      ) : (
        <p className="muted small">Off: everyone else sees you as "Anonymous trader", on the leaderboard and in news comments.</p>
      )}
      {changed && <button className="primary" disabled={working} onClick={save}>{working ? "Saving…" : "Save"}</button>}
      {message && <p className="error">{message}</p>}
      {saved && !changed && <p className="good small">{saved}</p>}
    </div>
  );
}
