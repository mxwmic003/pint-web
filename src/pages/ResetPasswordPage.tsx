import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { recovery, recoveryProblem, supabase } from "../lib/supabase";
import { PageHeader } from "../components/PageHeader";

// "Set a new password", opened by the link in a password reset email (from the app or the web)
export function ResetPasswordPage() {
  const [ready, setReady] = useState<"waiting" | "yes" | "no">(recovery ? "waiting" : "no");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [working, setWorking] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!recovery) return;
    supabase.auth.setSession(recovery).then(({ error: e }) => setReady(e ? "no" : "yes"));
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (password.length < 6 || password !== again) return;
    setWorking(true);
    setError(null);
    const { error: e2 } = await supabase.auth.updateUser({ password });
    setWorking(false);
    if (e2) setError(/different from the old/i.test(e2.message) ? "Choose a password you haven't used before." : "Couldn't change your password. Ask for a new link and try again.");
    else setDone(true);
  }

  return (
    <div className="stack">
      <PageHeader title="Set a new password" />
      {done ? (
        <section className="card" role="status">
          <h2>Password changed</h2>
          <p>Password changed. You can sign in on the app or here.</p>
          <Link className="button primary" to="/account">Go to Account</Link>
        </section>
      ) : ready === "waiting" ? <p className="muted">Checking your link…</p>
        : ready === "no" ? (
          <section className="card">
            <h2>This link doesn't work</h2>
            <p>{recoveryProblem ?? "Open the newest link from your email, or ask for a new one."}</p>
            <Link className="button" to="/account">Ask for a new link</Link>
          </section>
        ) : (
          <form className="card form" onSubmit={save} noValidate>
            <label>New password (at least 6 characters)
              <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <label>New password again
              <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
            </label>
            {password.length > 0 && password.length < 6 && <p className="muted small">At least 6 characters ({password.length} so far).</p>}
            {again.length > 0 && again !== password && <p className="muted small">The two passwords don't match yet.</p>}
            {error && <p className="error" role="alert">{error}</p>}
            <button className="primary" disabled={working || password.length < 6 || password !== again}>{working ? "Saving…" : "Save new password"}</button>
          </form>
        )}
    </div>
  );
}
