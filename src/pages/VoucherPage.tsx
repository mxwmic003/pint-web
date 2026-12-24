import { Link, useParams } from "react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LIVE_SQL } from "../config";
import { rotatingQrText, secondsLeft, totp } from "../lib/totp";
import { useAuth } from "../lib/auth";
import { gbp } from "../lib/format";
import { fetchMyPints, fetchQrSecret, fetchVoucherCode, pubName, qrText, saving, statusLabel, total } from "../lib/wallet";
import { PageHeader } from "../components/PageHeader";
import { QrCode } from "../components/QrCode";
import { day } from "./WalletPage";
import { Bone, Skeleton } from "../components/Skeleton";

const when = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// The app's "Your pint" screen: the QR code to show at the bar. Staff scan it in the pub's app to pour.
// The code is fetched only here, for this one pint, while it's ready to use, and isn't kept once you leave the page.
// It checks every 5 seconds, so the page turns to "Redeemed" when the pub scans it.
export function VoucherPage() {
  const { id = "" } = useParams();
  const { session, ready } = useAuth();
  const uid = session?.user.id;
  const pints = useQuery({ queryKey: ["wallet", uid], queryFn: fetchMyPints, enabled: !!session });
  const shown = useQuery({
    queryKey: ["voucher-code", id], queryFn: () => fetchVoucherCode(id), enabled: !!session,
    gcTime: 0, staleTime: 0, refetchInterval: (q) => (q.state.data?.code ? 5_000 : false),
  });
  const pint = pints.data?.find((v) => v.id === id);
  const usable = !!shown.data?.code;
  const secret = useQuery({
    queryKey: ["voucher-secret", id], queryFn: () => fetchQrSecret(id), enabled: !!session && LIVE_SQL.rotatingQr && usable,
    gcTime: 0, staleTime: Infinity,
  });
  const live = useLiveDigits(secret.data ?? null);

  if (!ready) return <PageHeader title="Your pint" back="/wallet" />;
  if (!session) {
    return (
      <div className="stack">
        <PageHeader title="Your pint" back="/wallet" />
        <section className="card empty"><h2>Sign in to see your Wallet</h2><Link className="button primary" to="/account">Sign in</Link></section>
      </div>
    );
  }
  if (pints.isFetched && !pint) {
    return (
      <div className="stack">
        <PageHeader title="Your pint" back="/wallet" />
        <section className="card empty"><h2>This pint isn't in your Wallet</h2><Link className="button" to="/wallet">Back to Wallet</Link></section>
      </div>
    );
  }
  if (!pint) return <PageHeader title="Your pint" back="/wallet" />;

  const redeemed = shown.data?.status === "redeemed" || pint.status === "redeemed";
  const code = shown.data?.code ?? null;

  return (
    <div className="stack">
      <PageHeader title="Your pint" back="/wallet" />
      <section className="hero voucher" aria-label={`${pint.quantity} ${pint.drink_name} at ${pubName(pint)}`}>
        <div className="center">
          <span className="label">{pint.quantity} {pint.quantity === 1 ? "PINT" : "PINTS"} · {pint.drink_name.toUpperCase()}</span>
          <h2 className="hero-title">{pubName(pint)}</h2>
        </div>

        {redeemed ? (
          <div className="voucher-done" role="status">
            <span className="voucher-tick" aria-hidden>✓</span>
            <strong>Redeemed. Enjoy your pint!</strong>
          </div>
        ) : code && live ? (
          <>
            <div className="qr-frame"><QrCode text={rotatingQrText(code, live.digits)} label="QR code for this pint" /></div>
            <div className="k-code-line">
              <CodeRing left={live.left} />
              <CopyCode text={`${code} · ${live.digits}`} toast="Copied, valid ~30 s" />
            </div>
            <p className="hero-muted small center">Tap the code to copy · new code every 30 s</p>
            <p className="hero-muted small center" data-testid="live-code">🔄 Live code: changes in {live.left}s</p>
            <p className="hero-muted center">Show this at the bar. Staff scan it to pour. ID is checked at the bar.</p>
            <p className="hero-muted small center">The code changes every 30 seconds, so a screenshot stops working.</p>
          </>
        ) : code && (!LIVE_SQL.rotatingQr || secret.isFetched) ? (
          <>
            <div className="qr-frame"><QrCode text={qrText(code)} label="QR code for this pint" /></div>
            <CopyCode text={code} toast="Copied" />
            <p className="hero-muted center">Show this at the bar. Staff scan it to pour. ID is checked at the bar.</p>
            <p className="hero-muted small center">Like a ticket: anyone with this code or a screenshot of it can use it, so don't share it.</p>
          </>
        ) : code || shown.isPending ? (
          <Skeleton label="Loading your QR code…"><Bone w={240} h={240} style={{ alignSelf: "center", borderRadius: 16 }} /></Skeleton>
        ) : shown.isError ? (
          <p className="error center">Couldn't load the QR code. <button className="link" onClick={() => shown.refetch()}>Try again</button></p>
        ) : (
          <p className="hero-muted center">This pint can't be used any more ({statusLabel(pint).toLowerCase()}), so there's no code to show.</p>
        )}

        <dl className="voucher-facts">
          <div><dt>You paid</dt><dd>{gbp(total(pint))}</dd></div>
          {saving(pint) > 0 && <div><dt>You saved</dt><dd>{gbp(saving(pint))}</dd></div>}
          <div><dt>Bought</dt><dd>{when.format(new Date(pint.bought_at))}</dd></div>
          <div><dt>Redeem by</dt><dd>{day.format(new Date(pint.redeem_by))}</dd></div>
          <div><dt>Status</dt><dd>{redeemed ? "Redeemed" : statusLabel(pint)}</dd></div>
        </dl>
      </section>
      <p className="muted small note">Can't be served, or want to sell it on? That's in the iPhone app.</p>
    </div>
  );
}

/** The 6 digits for now and the seconds until they change, redrawn every second (the app's TimelineView) */
function useLiveDigits(secret: Uint8Array | null): { digits: string; left: number } | null {
  const [state, setState] = useState<{ digits: string; left: number } | null>(null);
  useEffect(() => {
    if (!secret) { setState(null); return; }
    let stopped = false;
    const tick = async () => {
      const now = Date.now() / 1000;
      const digits = await totp(secret, now);
      if (!stopped) setState({ digits, left: secondsLeft(now) });
    };
    void tick();
    const timer = setInterval(tick, 1000);
    return () => { stopped = true; clearInterval(timer); };
  }, [secret]);
  return state;
}

/** The 30-second ring beside the live code: how long until it changes (the app's countdown ring). Decorative: the
 *  seconds are also written out under the code. */
function CodeRing({ left }: { left: number }) {
  const r = 15, c = 2 * Math.PI * r;
  return (
    <svg className="k-ring" width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r={r} fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="3" />
      <circle cx="18" cy="18" r={r} fill="none" stroke="var(--k-amber)" strokeWidth="3" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(30, left)) / 30)} transform="rotate(-90 18 18)" />
    </svg>
  );
}

/** The code under the QR: tap to copy it (for a bar that types codes in), with a short "Copied" note */
function CopyCode({ text, toast }: { text: string; toast: string }) {
  const [shown, setShown] = useState(false);
  useEffect(() => { if (!shown) return; const t = window.setTimeout(() => setShown(false), 3000); return () => window.clearTimeout(t); }, [shown]);
  return (
    <>
      <button type="button" className="mono voucher-code copy-code" data-testid="voucher-code" aria-label={`${text}: tap to copy`}
        onClick={async () => { try { await navigator.clipboard.writeText(text); setShown(true); } catch { /* copying blocked: the code is on screen */ } }}>
        {text}
      </button>
      {shown && <p className="toast" role="status">{toast}</p>}
    </>
  );
}
