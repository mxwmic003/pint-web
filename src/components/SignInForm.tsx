import { PasswordInput } from "./PasswordInput";
import { queueOffer } from "../lib/tour";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { sendPasswordReset, supabase } from "../lib/supabase";
import { friendlyAuthError } from "../lib/auth";
import { report } from "../lib/monitoring";
import { CAPTCHA_REQUIRED, SITE_URL } from "../config";
import { Turnstile, type CheckState } from "./Turnstile";
import { useGlide } from "../lib/glide";
import { ProgressButton } from "./ProgressButton";

// Sign in or create an account: the same accounts as the app.
// The Turnstile token goes with every attempt when there is one. While Supabase's captcha switch is off
// (CAPTCHA_REQUIRED = false), nobody ever waits for it.
export function SignInForm({ startCreating = false }: { startCreating?: boolean }) {
  const glide = useGlide<HTMLDivElement>();   // the segmented pill glides (Standard §5.1 #4)
  const [creating, setCreating] = useState(startCreating);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [check, setCheck] = useState<CheckState>("loading");
  const [resetKey, setResetKey] = useState(0);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [resetSent, setResetSent] = useState<string | null>(null);
  const navigate = useNavigate();

  const emailOK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const passwordOK = password.length >= 6;
  const checkOK = !CAPTCHA_REQUIRED || token !== null;
  const ready = emailOK && passwordOK && checkOK && !working;

  // Say why the button is grey, instead of leaving people guessing
  let hint: string | null = null;
  if (!working) {
    if (email && !emailOK) hint = "Check the email address.";
    else if (password && !passwordOK) hint = `The password needs at least 6 characters (${password.length} so far).`;
    else if (emailOK && passwordOK && !checkOK) hint = check === "failed"
      ? "The \"are you human?\" check didn't load. Reload the page to try again."
      : "Waiting for the \"are you human?\" check to finish…";
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setWorking(true);
    setError(null);
    const captcha = token ? { captchaToken: token } : {};
    try {
      if (creating) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { ...captcha, emailRedirectTo: SITE_URL, data: { display_name: name.trim() } },
        });
        if (error) throw error;
        queueOffer();   // a new account: the walkthrough's offer once, on the next screen (§5.3)
        if (!data.session) setCheckEmail(true);
        else navigate("/home", { replace: true });   // signed up and in: land on Home (9 Dec, as the app)
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password, options: captcha });
        if (error) throw error;
        navigate("/home", { replace: true });   // signed in: land on Home, not Me (9 Dec, as the app)
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const friendly = friendlyAuthError(message);
      setError(friendly);
      if (friendly.startsWith("Something went wrong")) report(err, "sign-in");
    } finally {
      setWorking(false);
      setResetKey((k) => k + 1); // each check token works once
    }
  }

  // "Forgot password?": the same reply whatever happens, so nobody can use it to test which emails have accounts
  async function sendReset(e: FormEvent) {
    e.preventDefault();
    if (!emailOK || !checkOK) return;
    setWorking(true);
    try { await sendPasswordReset(email.trim(), SITE_URL, token); } catch (err) { report(err, "password-reset"); }
    setResetSent(email.trim());
    setWorking(false);
    setResetKey((k) => k + 1);
  }

  if (forgot) {
    return (
      <section className="card" aria-label="Reset your password">
        <h2>Reset your password</h2>
        {resetSent ? (
          <>
            <p role="status">If there's an account for <strong>{resetSent}</strong>, we've emailed a link to set a new password. It can take a few minutes, and might land in spam.</p>
            <button className="secondary" onClick={() => { setForgot(false); setResetSent(null); }}>Back to sign in</button>
          </>
        ) : (
          <form onSubmit={sendReset} className="form" noValidate>
            <p className="muted small">We'll email you a link to set a new password.</p>
            <label>Email
              <input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoCapitalize="none" />
            </label>
            <Turnstile onToken={(t, state) => { setToken(t); setCheck(state); }} resetKey={resetKey} />
            <button type="submit" className="primary" disabled={!emailOK || !checkOK || working}>{working ? "One moment…" : "Email me a link"}</button>
            <button type="button" className="link" onClick={() => setForgot(false)}>Back to sign in</button>
          </form>
        )}
      </section>
    );
  }

  if (checkEmail) {
    return (
      <section className="card">
        <h2>Check your email</h2>
        <p>
          We've sent a link to <strong>{email.trim()}</strong>. Open it to confirm your account, then sign in here or in
          the app. It can take a few minutes, and might land in spam.
        </p>
        <button className="secondary" onClick={() => { setCheckEmail(false); setCreating(false); }}>Back to sign in</button>
      </section>
    );
  }

  return (
    <section className="card">
      <div ref={glide} className="segmented glide" role="tablist">
        <button role="tab" aria-selected={!creating} className={!creating ? "on" : ""} onClick={() => setCreating(false)}>Sign in</button>
        <button role="tab" aria-selected={creating} className={creating ? "on" : ""} onClick={() => setCreating(true)}>Create account</button>
      </div>
      <form onSubmit={submit} className="form" noValidate>
        {creating && (
          <label>
            Your name
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} />
          </label>
        )}
        <label>
          Email
          <input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoCapitalize="none" />
        </label>
        <PasswordInput label="Password (at least 6 characters)" value={password} onChange={setPassword}
          autoComplete={creating ? "new-password" : "current-password"} />
        <Turnstile onToken={(t, state) => { setToken(t); setCheck(state); }} resetKey={resetKey} />
        {error && <p className="error" role="alert">{error}</p>}
        {hint && !error && <p className="muted small" aria-live="polite">{hint}</p>}
        <ProgressButton type="submit" state={working ? "working" : "idle"} disabled={!ready && !working}
          label={creating ? "Create account" : "Sign in"} working="One moment…" done="" />
        {!creating && <button type="button" className="link small" onClick={() => { setForgot(true); setError(null); }}>Forgot password?</button>}
      </form>
      <p className="muted small">
        The same account works in the Pint Trader app. You show as "Anonymous trader" unless you choose a leaderboard name.
      </p>
      {creating && <p className="muted small" data-testid="signup-privacy">How we use your data: <Link to="/privacy">Privacy policy</Link>.</p>}
    </section>
  );
}
