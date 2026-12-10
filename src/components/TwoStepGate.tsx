import { useState } from "react";
import { Link } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import {
  enrollTwoStep, fetchTwoStep, gateStep, newBackupCodes, redeemBackupCode, verifiedFactorId, verifyTwoStep,
} from "../lib/portal";
import { serverMessage } from "../lib/sim";
import { PourLoader } from "./k/PourLoader";
import { QrCode } from "./QrCode";

// Two-step sign-in for pub owners and managers (39c; the app's TwoStep.swift, word for word). The server decides what
// counts: with pub_two_step_required on, an owner or manager who hasn't entered the 6-digit code this session is only
// staff. Here: set it up once (when required), then the code each session; until then it's suggested.

export const twoStepKey = (uid?: string) => ["two_step", uid];

export function useTwoStep() {
  const { session } = useAuth();
  return useQuery({ queryKey: twoStepKey(session?.user.id), queryFn: fetchTwoStep, enabled: !!session, staleTime: 30_000 });
}

/** Shows `children` once the second step is done (or not needed); otherwise set-up or the 6-digit code */
export function TwoStepGate({ children }: { children: React.ReactNode }) {
  const status = useTwoStep();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const reload = () => queryClient.invalidateQueries();   // a new session level changes what the server lets through
  if (!session) return <>{children}</>;
  if (status.isPending) return <PourLoader label="Checking two-step sign-in…" />;
  const step = gateStep(status.data);
  if (step === "setup") return <TwoStepSetup mustSetUp onDone={reload} />;
  if (step === "code") return <TwoStepCode onDone={reload} />;
  return (
    <>
      {status.data?.manages_a_pub && !status.data.enrolled && (
        <Link to="/account/two-step" className="notice two-step-suggest" data-testid="two-step-suggest">
          🔒 Set up two-step sign-in: soon required for owners and managers ›
        </Link>
      )}
      {children}
    </>
  );
}

/** Set up: scan the QR in an authenticator app (or copy the key), type the 6-digit code, save the backup codes */
export function TwoStepSetup({ mustSetUp, onDone }: { mustSetUp: boolean; onDone: () => void }) {
  const [enrollment, setEnrollment] = useState<{ id: string; uri: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [backup, setBackup] = useState<string[]>([]);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const digits = code.replace(/\D/g, "");

  async function start() {
    setWorking(true);
    try { setEnrollment(await enrollTwoStep()); setMessage(null); } catch (e) { setMessage(serverMessage(e, "Couldn't start set-up. Please try again.")); }
    setWorking(false);
  }
  async function confirm() {
    if (!enrollment) return;
    setWorking(true);
    try {
      await verifyTwoStep(enrollment.id, digits);
      setBackup(await newBackupCodes());
      setMessage(null);
    } catch {
      setMessage("That code didn't work. Check the time on your phone is right, then try the newest code.");
    }
    setWorking(false);
  }

  return (
    <section className="card stack two-step" aria-label="Two-step sign-in">
      <span className="k-label">TWO-STEP SIGN-IN</span>
      {backup.length ? (
        <>
          <BackupCodes codes={backup} />
          <button className="primary" data-testid="two-step-finish" onClick={onDone}>I've saved my backup codes</button>
        </>
      ) : enrollment ? (
        <>
          <h2>1. Add Pint Trader to an authenticator app</h2>
          <p className="muted small">Scan this in Apple Passwords, Google Authenticator or similar, or copy the key into it.</p>
          <div className="two-step-qr"><QrCode text={enrollment.uri} label="QR code for your authenticator app" size={190} /></div>
          <div className="row-between small">
            <a href={enrollment.uri}>Open in an authenticator app</a>
            <button className="link" onClick={() => navigator.clipboard?.writeText(enrollment.secret)}>Copy key</button>
          </div>
          <h2>2. Type the 6-digit code it shows</h2>
          <input className="k-code-input" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" aria-label="6-digit code"
            data-testid="two-step-code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={7} />
          <button className="primary" data-testid="two-step-confirm" disabled={digits.length !== 6 || working} onClick={confirm}>
            {working ? "Checking…" : "Turn on two-step sign-in"}
          </button>
        </>
      ) : (
        <>
          <h2>{mustSetUp ? "Set up two-step sign-in to manage your pub" : "Protect your pub with two-step sign-in"}</h2>
          <p className="muted small">Owners and managers need a 6-digit code from an authenticator app as well as their password, so nobody can change your prices, team or payouts with a stolen password. You'll also get 10 backup codes in case you lose your phone. Scanning pints at the bar works without it.</p>
          <button className="primary" data-testid="two-step-start" disabled={working} onClick={start}>{working ? "Starting…" : "Set it up (2 minutes)"}</button>
        </>
      )}
      {message && <p className="error" role="alert" data-testid="two-step-error">{message}</p>}
    </section>
  );
}

/** The 10 backup codes, shown once */
function BackupCodes({ codes }: { codes: string[] }) {
  const text = codes.join("\n");
  function save() {
    const url = URL.createObjectURL(new Blob([`Pint Trader backup codes (each works once):\n${text}\n`], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "pint-trader-backup-codes.txt" });
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="stack">
      <h2>Your backup codes</h2>
      <p className="muted small">Each works once if you lose your phone. Keep them somewhere safe (a password manager, or printed). They're shown only now.</p>
      <ul className="backup-codes" data-testid="two-step-backup-codes">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
      <div className="row-between small">
        <button className="link" onClick={() => navigator.clipboard?.writeText(text)}>Copy all</button>
        <button className="link" onClick={save}>Save…</button>
      </div>
    </div>
  );
}

/** The second step for this session: the 6-digit code, or a backup code if the phone is lost */
function TwoStepCode({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState("");
  const [backup, setBackup] = useState("");
  const [usingBackup, setUsingBackup] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const digits = code.replace(/\D/g, "");

  async function verify() {
    setWorking(true);
    const id = await verifiedFactorId();
    if (!id) { setMessage("Two-step isn't set up on this account."); setWorking(false); return; }
    try { await verifyTwoStep(id, digits); onDone(); } catch { setMessage("That code didn't work. Try the newest one."); }
    setWorking(false);
  }
  async function useBackup() {
    setWorking(true);
    try { await redeemBackupCode(backup); onDone(); } catch (e) { setMessage(serverMessage(e, "That backup code didn't work.")); }
    setWorking(false);
  }

  return (
    <section className="card stack two-step" aria-label="Two-step sign-in">
      <span className="k-label">TWO-STEP SIGN-IN</span>
      <h2>{usingBackup ? "Use a backup code" : "Enter the 6-digit code from your authenticator app"}</h2>
      {usingBackup ? (
        <>
          <p className="muted small">This switches two-step sign-in off, so you can set it up again on your new phone. Your pub's team log records it.</p>
          <input className="k-code-input" autoCapitalize="characters" autoComplete="off" placeholder="XXXXX-XXXXX" aria-label="Backup code"
            data-testid="two-step-backup" value={backup} onChange={(e) => setBackup(e.target.value)} maxLength={11} />
          <button className="primary" disabled={backup.replace(/[^A-Za-z0-9]/g, "").length !== 10 || working} onClick={useBackup}>Use backup code</button>
        </>
      ) : (
        <>
          <input className="k-code-input" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" aria-label="6-digit code"
            data-testid="two-step-code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={7} />
          <button className="primary" data-testid="two-step-verify" disabled={digits.length !== 6 || working} onClick={verify}>Continue</button>
        </>
      )}
      <button className="link" data-testid="two-step-switch" onClick={() => { setUsingBackup(!usingBackup); setMessage(null); }}>
        {usingBackup ? "Use the 6-digit code instead" : "Lost your phone? Use a backup code"}
      </button>
      <p className="muted small">Scanning pints in Staff mode works without this.</p>
      {message && <p className="error" role="alert">{message}</p>}
    </section>
  );
}
