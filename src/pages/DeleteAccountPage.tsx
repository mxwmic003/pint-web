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
  // Coming in the updated 20a (the app chat, 1 Dec): only paid pints and paid credit block deleting
  paid_pints?: number;
  paid_credit?: number;
  can_delete?: boolean;
}

async function fetchCheck(): Promise<Check | null> {
  const { data, error } = await supabase.rpc("account_deletion_check");
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as Check | undefined;
  return row ? { ...row, credit: Number(row.credit), paid_credit: row.paid_credit == null ? undefined : Number(row.paid_credit) } : null;
}

/** Whether the server will let this account go. Until it says can_delete, any pints or credit count. */
export function canDelete(c: Check): boolean {
  if (c.can_delete !== undefined) return c.can_delete;
  return !c.runs_pub && c.unused_pints === 0 && c.credit <= 0;
}

function holding(c: Check): string {
  const pints = c.paid_pints ?? c.unused_pints;
  const credit = c.paid_credit ?? c.credit;
  const parts: string[] = [];
  if (pints > 0) parts.push(pints === 1 ? "1 unused pint in your Wallet" : `${pints} unused pints in your Wallet`);
  if (credit > 0) parts.push(`${gbp(credit)} of Pint Trader credit`);
  return parts.join(" and ");
}

export function DeleteAccountPage() {
  const { session, ready } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const check = useQuery({ queryKey: ["deletion-check", session?.user.id], queryFn: fetchCheck, enabled: !!session });
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!ready) return <PageHeader title="Delete my account" back="/account" backLabel="Account" />;
  if (!session) {
    return (
      <div className="stack">
        <PageHeader title="Delete my account" back="/account" backLabel="Account" />
        <section className="card empty"><h2>Sign in first</h2><Link className="button primary" to="/account">Sign in</Link></section>
      </div>
    );
  }

  const c = check.data;
  const allowed = c ? canDelete(c) : false;
  const held = c ? holding(c) : "";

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
      <PageHeader title="Delete my account" back="/account" backLabel="Account" />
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
          This account runs a pub on Pint Trader. Contact Pint Trader to hand the pub over first, then you can delete it here
          (<a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>).
        </p>
      )}
      {c && !c.runs_pub && !allowed && held && (
        <p className="notice bad" data-testid="delete-holding">
          You still have {held}. Use them, sell pints on in the iPhone app, or ask for a refund first, then you can delete your
          account. Need help? <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </p>
      )}
      {c && allowed && held && (
        <p className="notice bad" data-testid="delete-lose">You have {held}. Deleting your account loses them.</p>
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
