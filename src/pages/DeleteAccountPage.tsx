import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { gbp } from "../lib/format";
import { SUPPORT_EMAIL } from "../config";
import { PageHeader } from "../components/PageHeader";
import { DELETED_NOTICE } from "./AccountPage";

// "Delete my account", the same as the app's (DeleteAccount.swift): what goes, what's kept anonymously, confirmed twice.
// The server decides everything (account_deletion_check and delete_my_account('DELETE'), 20a-delete-account.sql):
// it refuses while you hold paid pints or credit, or run a pub, and the page shows its reason.

interface Check {
  unused_pints: number;
  credit: number;
  runs_pub: boolean;
  // 20a as updated 1 Dec: only paid pints and paid credit block deleting; pretend pints and earned credit are just lost
  paid_pints?: number;
  paid_credit?: number;
  earned_credit?: number;
  can_delete?: boolean;
}

async function fetchCheck(): Promise<Check | null> {
  const { data, error } = await supabase.rpc("account_deletion_check");
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as Check | undefined;
  const n = (v: unknown) => (v == null ? undefined : Number(v));
  return row ? { ...row, credit: Number(row.credit), paid_credit: n(row.paid_credit), earned_credit: n(row.earned_credit) } : null;
}

/** Whether the server will let this account go. Until it says can_delete, any pints or credit count. */
export function canDelete(c: Check): boolean {
  if (c.can_delete !== undefined) return c.can_delete;
  return !c.runs_pub && c.unused_pints === 0 && c.credit <= 0;
}

function describe(pints: number, credit: number, paid: boolean): string {
  const parts: string[] = [];
  if (pints > 0) parts.push(`${pints} ${paid ? "paid " : "unused "}${pints === 1 ? "pint" : "pints"}`);
  if (credit > 0) parts.push(`${gbp(credit)} of ${paid ? "paid " : "Pint Trader "}credit`);
  return parts.join(" and ");
}
/** What blocks deleting (paid pints and paid credit), in words */
function blocking(c: Check): string {
  return c.paid_pints !== undefined ? describe(c.paid_pints, c.paid_credit ?? 0, true) : describe(c.unused_pints, c.credit, false);
}
/** What you'd lose if you go on (pretend pints, earned credit), in words */
function losing(c: Check): string {
  if (c.paid_pints === undefined) return describe(c.unused_pints, c.credit, false);
  return describe(Math.max(0, c.unused_pints - c.paid_pints), c.earned_credit ?? 0, false);
}

export function DeleteAccountPage() {
  const { session, ready } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const check = useQuery({ queryKey: ["deletion-check", session?.user.id], queryFn: fetchCheck, enabled: !!session });
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!ready) return <PageHeader title="Delete my account" back="/account/settings" backLabel="Settings" />;
  if (!session) {
    return (
      <div className="stack">
        <PageHeader title="Delete my account" back="/account/settings" backLabel="Settings" />
        <section className="card empty"><h2>Sign in first</h2><Link className="button primary" to="/account">Sign in</Link></section>
      </div>
    );
  }

  const c = check.data;
  const allowed = c ? canDelete(c) : false;
  const blocked = c ? blocking(c) : "";
  const lose = c ? losing(c) : "";

  async function remove() {
    setWorking(true);
    setMessage(null);
    const { error } = await supabase.rpc("delete_my_account", { p_confirm: "DELETE" });
    if (error) {
      // The server's own reason (e.g. paid pints or credit still held), or a plain "try again"
      setMessage(error.message && !/fetch|network/i.test(error.message) ? error.message : "Couldn't delete your account. Check your connection and try again.");
      setWorking(false);
      setStep(0);
      check.refetch();
      return;
    }
    try { localStorage.setItem(DELETED_NOTICE, "true"); } catch { /* the notice is a nicety */ }
    await supabase.auth.signOut({ scope: "local" }); // the server's session has gone with the account
    queryClient.clear();
    navigate("/account", { replace: true });
  }

  return (
    <div className="stack">
      <PageHeader title="Delete my account" back="/account/settings" backLabel="Settings" />
      <section className="card">
        <h2>What's deleted</h2>
        <ul className="ticks small">
          <li>Your account, email and password, and your username</li>
          <li>Friends, friend requests, check-ins and cheers</li>
          <li>Your ratings and pub visits</li>
          <li>Your practice account: cash, holdings, leaderboard name and weekend cup entries</li>
          <li>News comments, cheers and reports, and your votes on pub features</li>
        </ul>
      </section>
      <section className="card">
        <h2>What's kept, anonymously</h2>
        <ul className="ticks small">
          <li>Records of real purchases (what was bought, where, when and for how much), without your name, email or account. Pubs and Pint Trader must keep sales records by law.</li>
          <li>Prices you reported, without your name, so other people still see them.</li>
        </ul>
      </section>

      {check.isPending && <p className="muted">Checking your account…</p>}
      {check.isError && <p className="error">Couldn't check your account. <button className="link" onClick={() => check.refetch()}>Try again</button></p>}

      {c && c.runs_pub && (
        <p className="notice bad" data-testid="delete-runs-pub">
          This account runs a pub on Pint Trader. Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> to hand the pub over
          first, then you can delete it here.
        </p>
      )}
      {c && !c.runs_pub && !allowed && blocked && (
        <section className="notice bad" data-testid="delete-holding">
          <strong className="block">Use, sell or ask for a refund first</strong>
          <p>You still have {blocked}. Use them, sell pints on in the iPhone app, or ask for a refund, then you can delete your account.</p>
          <p><Link to="/wallet">Open your Wallet</Link> · <a href={`mailto:${SUPPORT_EMAIL}?subject=Refund%20before%20deleting%20my%20account`}>Ask for a refund: {SUPPORT_EMAIL}</a></p>
        </section>
      )}
      {c && allowed && lose && (
        <p className="notice bad" data-testid="delete-lose">You have {lose}. Deleting your account loses them.</p>
      )}

      {c && step === 0 && (
        <button className="button danger-button" disabled={!allowed || working} onClick={() => setStep(1)}>
          {working ? "Deleting…" : "Delete my account"}
        </button>
      )}
      {step === 1 && (
        <section className="card" role="alertdialog" aria-labelledby="del-1">
          <h2 id="del-1">Delete your account?</h2>
          <p>Everything listed as deleted goes, and you'll be signed out.</p>
          <div className="button-row">
            <button className="secondary" onClick={() => setStep(0)}>Cancel</button>
            <button className="button danger-button" onClick={() => setStep(2)}>Continue</button>
          </div>
        </section>
      )}
      {step === 2 && (
        <section className="card" role="alertdialog" aria-labelledby="del-2">
          <h2 id="del-2">Are you sure?</h2>
          <p>This can't be undone. You can make a new account later, but nothing comes back.</p>
          <div className="button-row">
            <button className="secondary" onClick={() => setStep(0)} disabled={working}>Keep my account</button>
            <button className="button danger-button" onClick={remove} disabled={working}>{working ? "Deleting…" : "Delete for good"}</button>
          </div>
        </section>
      )}
      {message && <p className="error" role="alert">{message}</p>}
      <p className="muted small">You'll be asked twice. It can't be undone. Questions? <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
    </div>
  );
}
