import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { gbp } from "../lib/format";
import { fetchCreditBalance, fetchMyPints, isUsable, pubName, saving, statusLabel, total, type HeldPint } from "../lib/wallet";
import { PageHeader } from "../components/PageHeader";
import { NEW_NAV } from "../nav/flag";
import { Odometer } from "../components/Odometer";

export const day = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric" });

// The app's Wallet tab: what you hold, where, and until when. Tap a pint to show its QR code at the bar (VoucherPage);
// swapping, refunds and selling on stay in the iPhone app.
export function WalletPage() {
  const { session, ready } = useAuth();
  const uid = session?.user.id;
  const pints = useQuery({ queryKey: ["wallet", uid], queryFn: fetchMyPints, enabled: !!session, refetchInterval: 60_000 });
  const credit = useQuery({ queryKey: ["credit", uid], queryFn: fetchCreditBalance, enabled: !!session });

  if (!ready) return <PageHeader title="Wallet" back={NEW_NAV ? "/account" : undefined} backLabel="Me" />;
  if (!session) {
    return (
      <div className="stack">
        <PageHeader title="Wallet" back={NEW_NAV ? "/account" : undefined} backLabel="Me" />
        <section className="card empty">
          <h2>Sign in to see your Wallet</h2>
          <p className="muted">Pints you buy on the web or in the iPhone app show here, so you can check what you hold.</p>
          <Link className="button primary" to="/account">Sign in</Link>
        </section>
      </div>
    );
  }

  const all = pints.data ?? [];
  const held = all.filter((v) => isUsable(v));
  const past = all.filter((v) => !isUsable(v));
  const count = held.reduce((n, v) => n + v.quantity, 0);
  const saved = all.reduce((n, v) => n + saving(v), 0);
  const heldValue = held.reduce((n, v) => n + total(v), 0);

  return (
    <div className="stack">
      <PageHeader title="Wallet" back={NEW_NAV ? "/account" : undefined} backLabel="Me" />
      {pints.isError && <p className="error">Couldn't load your Wallet. Please try again.</p>}
      {(credit.data ?? 0) > 0 && <p className="strong good">Pint Trader credit: {gbp(credit.data!)}</p>}

      {pints.isFetched && all.length === 0 && (
        <section className="card empty">
          <h2>No pints yet</h2>
          <p className="muted">Buy a pint at any pub on Pint Trader and it lands here.</p>
        </section>
      )}

      {held.length > 0 && (
        <>
          <p className="muted small" data-testid="wallet-summary">
            <Odometer text={String(count)} /> {count === 1 ? "pint" : "pints"} held · worth <Odometer text={gbp(heldValue)} />{saved > 0 ? ` · saved ${gbp(saved)}` : ""}
          </p>
          {held.map((v) => <HeldCard key={v.id} pint={v} />)}
        </>
      )}

      {past.length > 0 && (
        <section>
          <h2>Used and expired</h2>
          <div className="stack-s">
            {past.map((v) => (
              <div key={v.id} className="card row-between">
                <span>
                  <span className="strong block">{v.quantity} × {v.drink_name}</span>
                  <span className="muted small">{pubName(v)} · {statusLabel(v)}</span>
                </span>
                <span className="mono muted">{gbp(total(v))}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function HeldCard({ pint }: { pint: HeldPint }) {
  return (
    <Link to={`/wallet/${pint.id}`} className="hero ticket ticket-link" aria-label={`${pint.quantity} ${pint.drink_name} at ${pubName(pint)}: use at the bar`}>
      <div className="row-between">
        <div className="grow">
          <span className="label">{pint.quantity} {pint.quantity === 1 ? "PINT" : "PINTS"} · {pint.drink_name.toUpperCase()}</span>
          <h2 className="hero-title">{pubName(pint)}</h2>
          {pint.pubs?.area && <span className="hero-muted small">{pint.pubs.area}</span>}
        </div>
        <div className="row-right">
          <span className="hero-muted small">You paid</span>
          <span className="number">{gbp(total(pint))}</span>
        </div>
      </div>
      {pint.deal_label && <p className="hero-muted small">{pint.deal_label}</p>}
      <div className="row-between small hero-muted ticket-foot">
        <span>Redeem by {day.format(new Date(pint.redeem_by))}</span>
      </div>
      <span className="use-at-bar" aria-hidden="true">Use at the bar</span>
    </Link>
  );
}
