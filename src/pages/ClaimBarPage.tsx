import { useState } from "react";
import { Link, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, PageHeader } from "../components/PageHeader";
import { useAuth } from "../lib/auth";
import { fetchPub } from "../lib/pubs";
import { CLAIM_ROLES, claimDate, fetchMyClaims, requestClaim, type ClaimRole } from "../lib/claims";
import { serverMessage } from "../lib/sim";
import { SkeletonCard } from "../components/Skeleton";

// Claim your bar (44c, PARITY gap 14; same words and test ids as the app). From the "Not on Pint Trader yet" card on a
// pub page. Signed in only: the bar is linked to your account. Your phone and email go only to our team (the QC hub).
export function ClaimBarPage() {
  const id = Number(useParams().id);
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const pub = useQuery({ queryKey: ["pub", id], queryFn: () => fetchPub(id), enabled: Number.isFinite(id) });
  const claims = useQuery({ queryKey: ["my_pub_claims", session?.user.id], queryFn: fetchMyClaims, enabled: !!session });
  const [name, setName] = useState("");
  const [role, setRole] = useState<ClaimRole | "">("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const p = pub.data;
  const back = `/prices/pub/${id}`;
  const mine = (claims.data ?? []).find((c) => c.pub_id === id && c.status !== "declined");

  // noValidate on the form: the server checks the fields, in its own words (as the app)
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setSent(await requestClaim(id, { name, role, phone, email }));
      queryClient.invalidateQueries({ queryKey: ["my_pub_claims"] });
    } catch (err) { setError(serverMessage(err)); }
    setBusy(false);
  }

  return (
    <div className="stack">
      <PageHeader title="Claim your bar" back={back} backLabel={p?.name ?? "Pub"} />
      {!p ? (pub.isError ? <p className="muted">This pub couldn't be loaded.</p> : <SkeletonCard lines={2} />)
        : !session ? (
          <Card title={`Run ${p.name}?`}>
            <p data-testid="claim-sign-in"><Link to="/account">Sign in on the Me tab</Link> to claim your bar. The bar is linked to your account.</p>
          </Card>
        ) : sent ? (
          <Card title={`Run ${p.name}?`}><p role="status" data-testid="claim-status">{sent}</p></Card>
        ) : mine ? (
          <Card title={`Run ${p.name}?`}>
            <p role="status" data-testid="claim-status">
              {mine.status === "linked"
                ? <>Linked to your account: see <Link to="/account/pubs">Me › Manage my pubs</Link>.</>
                : `Request sent ${claimDate(mine.created_at)}. We'll phone the bar to check, then link it.`}
            </p>
          </Card>
        ) : (
          <form className="card stack-s claim-form" onSubmit={send} aria-label="Claim your bar" noValidate>
            <h2>Run {p.name}?</h2>
            <p>Ask to manage it on Pint Trader: list your prices free and see how your bar is doing.</p>
            <p className="muted small">We'll phone the bar on its public number to check it's you, then link it to your account. Nothing changes until then.</p>
            <label>Your name<input data-testid="claim-name" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label>Your role
              <span className="select-wrap">
                <select data-testid="claim-role" value={role} onChange={(e) => setRole(e.target.value as ClaimRole | "")}>
                  <option value="">Choose…</option>
                  {CLAIM_ROLES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                </select>
              </span>
            </label>
            <label>Phone<input data-testid="claim-phone" type="tel" autoComplete="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
            <label>Email<input data-testid="claim-email" type="email" autoComplete="email" maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <p className="muted small">A phone number or an email (or both). Only our team sees them.</p>
            {error && <p className="error small" role="alert" data-testid="claim-error">{error}</p>}
            <button type="submit" className="primary" data-testid="claim-send" disabled={busy}>{busy ? "Sending…" : "Send request"}</button>
          </form>
        )}
    </div>
  );
}
