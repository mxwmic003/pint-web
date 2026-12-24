import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { badgeIcon, byArea, fetchBadges, fetchStamps, proofIcon, proofWords, type PassportBadge } from "../lib/passport";
import { serverMessage } from "../lib/sim";
import { PageHeader } from "../components/PageHeader";
import { useCity } from "../lib/city";
import { fetchAreaLabels } from "../lib/pubs";
import { PubLink } from "../components/PubLink";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// Me > Pint passport (28a, the app's PassportView): counts, badges with progress, and your stamps by area. Private.
export function PassportPage() {
  const { session, ready } = useAuth();
  const uid = session?.user.id;
  const { city } = useCity();
  const stamps = useQuery({ queryKey: ["my_passport", uid], queryFn: fetchStamps, enabled: !!session });
  const labels = useQuery({ queryKey: ["area_labels", city.id], queryFn: () => fetchAreaLabels(city), staleTime: 60 * 60_000, enabled: !!session });
  const badges = useQuery({ queryKey: ["my_passport_badges", uid], queryFn: fetchBadges, enabled: !!session });

  if (!ready) return <PageHeader title="Pint passport" back="/account" backLabel="Me" />;
  if (!session) {
    return (
      <div className="stack">
        <PageHeader title="Pint passport" back="/account" backLabel="Me" />
        <section className="card empty"><h2>Sign up to start your passport</h2>
          <Link className="button primary" to="/account?create=1" data-testid="sign-up-nudge">Sign up or sign in</Link></section>
      </div>
    );
  }
  const list = stamps.data ?? [];
  const areas = byArea(list);
  const areaCount = new Set(list.map((s) => s.area).filter(Boolean)).size;
  const earned = (badges.data ?? []).filter((b) => b.earned).length;
  const error = stamps.error ?? badges.error;

  // KPassport (design/k-reference-2, 9 Dec): the city's areas as tiles: a pint for each area you've a stamp in, a dashed
  // "?" for the busiest areas you haven't, and "Next stamp: a pint in …" for the busiest of those
  const stampedAreas = new Set(list.map((x) => x.area).filter(Boolean) as string[]);
  const cityAreas = (labels.data ?? []).filter((a) => a.pubs >= 3);
  const todo = cityAreas.filter((a) => !stampedAreas.has(a.label)).sort((a, b) => b.pubs - a.pubs);
  const total = stampedAreas.size + todo.length;   // every area you have a stamp in, plus the busy ones still to get
  const short = (label: string) => label.split(" · ")[0];

  return (
    <div className="stack k-passport">
      <PageHeader title="Pint passport" back="/account" backLabel="Me" />
      <section className="k-passport-city" aria-label={`${city.name}: ${stampedAreas.size} of ${total} areas`} data-testid="passport-city">
        <span><span className="k-pc-city">{city.name}</span><span className="k-pc-count">{stampedAreas.size} / {labels.data ? total : "–"}</span></span>
        {todo[0] && <span className="k-pc-next">Next stamp: a pint in {short(todo[0].label)}</span>}
      </section>
      <ul className="k-area-grid" aria-label="Areas">
        {[...stampedAreas].sort().map((a) => (
          <li key={a} className="k-area stamped" aria-label={`${a}: stamped`}>
            <svg width="28" height="36" viewBox="0 0 104 140" aria-hidden="true"><path d="M10 14 L94 14 L86 128 Q85 134 78 134 L26 134 Q19 134 18 128 Z" fill="#FFB81C" stroke="#FFFFFF" strokeWidth="6" /><path d="M12 16 H92 V36 Q78 44 64 36 Q52 30 40 36 Q26 44 12 36 Z" fill="#FFFFFF" /></svg>
            <span>{short(a)}</span>
          </li>
        ))}
        {todo.slice(0, Math.max(3, 9 - stampedAreas.size)).map((a) => (
          <li key={a.label} className="k-area todo" aria-label={`${a.label}: no stamp yet`}><span className="k-q" aria-hidden="true">?</span><span>{short(a.label)}</span></li>
        ))}
      </ul>
      <section className="card">
        <div className="passport-counts" data-testid="passport-counts">
          <Count n={list.length} label={list.length === 1 ? "pub" : "pubs"} />
          <Count n={areaCount} label={areaCount === 1 ? "area" : "areas"} />
          <Count n={earned} label="badges" />
        </div>
        <p className="muted small">Stamps come from "I'm here", check-ins, menu photos, receipts and redeemed pints, whatever you drink (soft drinks too). Going back to a pub doesn't add a stamp, and only 3 new pubs a day count, so a crawl earns no more than a quiet evening.</p>
      </section>
      {error && <p className="error">{serverMessage(error, "Couldn't load your passport.")}</p>}

      <section className="card" aria-label="Badges">
        <h2>Badges</h2>
        <div className="badge-grid">{(badges.data ?? []).map((b) => <Badge key={b.key} badge={b} />)}</div>
      </section>

      {stamps.isSuccess && list.length === 0 && (
        <p className="card muted" data-testid="passport-empty">No stamps yet. Tap "I'm here" on a pub's page when you're there, or check in, to get your first.</p>
      )}
      {areas.map((a) => (
        <section key={a.name} className="card" aria-label={`${a.name} · ${a.stamps.length}`}>
          <h2>{a.name} · {a.stamps.length}</h2>
          <ul className="rows">
            {a.stamps.map((s) => (
              <li key={s.pub_id} data-testid="passport-stamp">
                <PubLink className="link-row row" pubId={s.pub_id}>
                  <span className="accent" aria-hidden="true">{proofIcon(s.proof)}</span>
                  <span className="grow"><span className="block">{s.pub}</span><span className="muted small">{proofWords(s.proof)} · {day(s.first_at)}</span></span>
                </PubLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Count({ n, label }: { n: number; label: string }) {
  return <div className="passport-count"><span className="mono strong">{n}</span><span className="muted tiny">{label}</span></div>;
}

function Badge({ badge: b }: { badge: PassportBadge }) {
  return (
    <div className={`badge-tile ${b.earned ? "earned" : ""}`} data-testid={`passport-badge-${b.key}`}
      aria-label={`${b.title}, ${b.earned ? "earned" : `${b.progress} of ${b.goal}`}. ${b.detail}`} role="group">
      <span className="badge-icon" aria-hidden="true">{badgeIcon(b.key)}</span>
      <span className="strong small">{b.title}</span>
      {b.earned ? <span className="muted tiny">{b.detail}</span> : (
        <>
          <span className="progress" aria-hidden="true"><span style={{ width: `${Math.min(100, (b.progress / Math.max(1, b.goal)) * 100)}%` }} /></span>
          <span className="muted tiny">{b.progress} of {b.goal}</span>
        </>
      )}
    </div>
  );
}
