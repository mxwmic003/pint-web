import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { money, useCity } from "../lib/city";
import {
  canCancel, canRemove, cancelInvite, codeChars, createInvite, fetchOpenInvites, fetchScans, fetchTeam, fetchTeamLog,
  fetchWeekReport, joinTeam, logWords, newBackupCodes, removeMember, reportCsv, reportDay, reportFileName, roleName, spacedCode,
  type NewInvite, type PubRole, type TeamMember,
} from "../lib/portal";
import { serverMessage } from "../lib/sim";
import { Card, PageHeader } from "../components/PageHeader";
import { PourLoader } from "../components/k/PourLoader";
import { copyText } from "../lib/copy";
import { QrCode } from "../components/QrCode";
import { TwoStepGate, TwoStepSetup, twoStepKey, useTwoStep } from "../components/TwoStepGate";
import { useMyPubRoles } from "./OwnerPage";
import { SkeletonCard, SkeletonRows } from "../components/Skeleton";

// The pub portal's own pages (PUB_PORTAL_PLAN.md; the app's PubTeam.swift, TwoStep.swift and Reports.swift):
// #/account/pubs/:id/team, #/account/pubs/:id/report, #/account/work, #/account/two-step

const dateTime = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Owner or manager of this pub (staff and strangers see "doesn't manage"); then the two-step gate */
function usePubManager(id: number): { name?: string; role?: PubRole; loading: boolean } {
  const roles = useMyPubRoles();
  const row = roles.data?.find((r) => r.pub_id === id && r.role !== "staff");
  return { name: row?.pub_name, role: row?.role, loading: roles.isPending };
}

function ManagerOnly({ id, title, children }: { id: number; title: string; children: (name: string, role: PubRole) => React.ReactNode }) {
  const { session } = useAuth();
  const m = usePubManager(id);
  const header = <PageHeader title={m.name ? `${title}` : title} back={`/account/pubs/${id}`} backLabel={m.name ?? "Your pub"} />;
  if (!session) return <>{header}<p><Link to="/account">Sign in</Link> first.</p></>;
  if (m.loading) return <>{header}<SkeletonCard cards={2} /></>;
  if (!m.role || !m.name) return <>{header}<p className="muted">This account doesn't manage that pub.</p></>;
  return <div className="stack">{header}<TwoStepGate>{children(m.name, m.role)}</TwoStepGate></div>;
}

// MARK: Staff and managers
export function PubTeamPage() {
  const id = Number(useParams().id);
  return <ManagerOnly id={id} title="Staff and managers">{(name, role) => <Team pubId={id} pubName={name} myRole={role} />}</ManagerOnly>;
}

function Team({ pubId, pubName, myRole }: { pubId: number; pubName: string; myRole: PubRole }) {
  const queryClient = useQueryClient();
  const team = useQuery({ queryKey: ["team", pubId], queryFn: () => fetchTeam(pubId) });
  const invites = useQuery({ queryKey: ["invites", pubId], queryFn: () => fetchOpenInvites(pubId) });
  const [fresh, setFresh] = useState<NewInvite | null>(null);
  const [removing, setRemoving] = useState<TeamMember | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const reload = () => { queryClient.invalidateQueries({ queryKey: ["team", pubId] }); queryClient.invalidateQueries({ queryKey: ["invites", pubId] }); queryClient.invalidateQueries({ queryKey: ["team_log", pubId] }); };
  const act = async (f: () => Promise<unknown>) => { try { await f(); setMessage(null); } catch (e) { setMessage(serverMessage(e, "Couldn't do that. Please try again.")); } reload(); };
  const error = team.error ?? invites.error;

  return (
    <>
      <Card title={`Team at ${pubName}`} subtitle="Staff can scan pints, see tonight's pints to serve and mark a drink out of stock. They never see prices, sales or payouts. Removing someone ends their access at once.">
        {team.isPending ? <SkeletonRows rows={2} card={false} badge={false} right={false} /> : !team.data?.length ? (
          <p className="muted small">No staff or managers yet. Invite someone below: they use their own account, never yours.</p>
        ) : (
          <ul className="rows">
            {team.data.map((m) => (
              <li key={m.member_id} className="row" data-testid="team-member">
                <span className="row-title">{m.display_name}{m.is_me ? " (you)" : ""}
                  <span className="muted small block">{roleName(m.role)} since {date(m.since)}</span></span>
                {canRemove(myRole, m) && (removing?.member_id === m.member_id ? (
                  <span className="confirm-inline"><span>Their access ends now.</span>
                    <button className="link danger-text" data-testid="team-remove-confirm" onClick={() => { setRemoving(null); act(() => removeMember(m.member_id)); }}>Remove</button>
                    <button className="link" onClick={() => setRemoving(null)}>Cancel</button></span>
                ) : <button className="link danger-text" data-testid="team-remove" aria-label={`Remove ${m.display_name}`} onClick={() => setRemoving(m)}>Remove</button>)}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Invite" subtitle="A code works once, for 48 hours. Managers can change prices, deals and the team (staff only) but never payouts.">
        {fresh ? <InviteCode invite={fresh} pubName={pubName} onDone={() => setFresh(null)} /> : (
          <div className="actions">
            <button className="secondary" data-testid="team-invite-staff" onClick={() => act(async () => setFresh(await createInvite(pubId, "staff")))}>＋ Invite staff</button>
            {myRole === "owner" && <button className="secondary" data-testid="team-invite-manager" onClick={() => act(async () => setFresh(await createInvite(pubId, "manager")))}>＋ Invite a manager</button>}
          </div>
        )}
        {!!invites.data?.length && (
          <ul className="rows">
            {invites.data.map((i) => (
              <li key={i.invite_id} className="row" data-testid="team-invite">
                <span className="muted small">{roleName(i.role)} code, until {dateTime(i.expires_at)}</span>
                {canCancel(myRole, i) && <button className="link" onClick={() => act(() => cancelInvite(i.invite_id))}>Cancel</button>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {(message || error) && <p className="error" role="alert">{message ?? serverMessage(error, "Couldn't load the team.")}</p>}

      <details className="card explain" data-testid="team-scans">
        <summary>Who scanned what</summary>
        <Scans pubId={pubId} />
      </details>
      <details className="card explain">
        <summary>Team log</summary>
        <TeamLog pubId={pubId} />
      </details>
    </>
  );
}

/** The new code, big, with a QR and Send (shown once: only its hash is kept) */
function InviteCode({ invite, pubName, onDone }: { invite: NewInvite; pubName: string; onDone: () => void }) {
  const code = spacedCode(invite.code);
  const text = `You're invited to ${pubName}'s team on Pint Trader (${roleName(invite.role).toLowerCase()}). In the app or on the website: Me > Work at a pub > enter ${code}. The code works once, for 48 hours.`;
  const [copied, setCopied] = useState<"code" | "message" | "failed" | null>(null);
  // Copying starts at once inside the tap (iPhone Safari refuses it after the share sheet)
  const copy = (what: "code" | "message") => copyText(what === "code" ? code : text).then((ok) => setCopied(ok ? what : "failed"));
  async function send() {
    if (navigator.share) { try { await navigator.share({ text }); } catch { /* closed */ } return; }
    copy("message");
  }
  return (
    <div className="stack k-invite" aria-label="Invite code">
      <span className="k-label">{roleName(invite.role).toUpperCase()} INVITE</span>
      <span className="k-invite-code" data-testid="invite-code">{code}</span>
      <div className="two-step-qr"><QrCode text={invite.code} label="QR code of the invite code" size={180} /></div>
      <p className="muted small">Works once, until {dateTime(invite.expires_at)}. It's shown only now.</p>
      <div className="k-invite-buttons">
        <button className="primary" onClick={send}>{copied === "message" ? "Message copied ✓" : "Send the code"}</button>
        <button className="secondary" data-testid="invite-copy" onClick={() => copy("code")}>{copied === "code" ? "Copied ✓" : "Copy code"}</button>
      </div>
      {copied === "failed" && <p className="muted small" role="status">Couldn't copy here: the code is on screen to read out or type.</p>}
      <button className="link" data-testid="invite-done" onClick={onDone}>Done</button>
    </div>
  );
}

function Scans({ pubId }: { pubId: number }) {
  const scans = useQuery({ queryKey: ["scans", pubId], queryFn: () => fetchScans(pubId) });
  return (
    <>
      {scans.isPending ? <SkeletonRows rows={3} card={false} badge={false} /> : scans.data?.length ? (
        <ul className="rows">
          {scans.data.map((s) => (
            <li key={`${s.redeemed_at}-${s.code_end}`} className="row" data-testid="scan-row">
              <span className="row-title">{s.quantity} × {s.drink ?? "pint"}<span className="muted small block">…{s.code_end} · {dateTime(s.redeemed_at)}</span></span>
              <span>{s.scanned_by}</span>
            </li>
          ))}
        </ul>
      ) : <p className="muted small">{scans.error ? serverMessage(scans.error) : "No pints redeemed in the last 30 days."}</p>}
      <p className="muted small">The last 30 days. After 180 days only "redeemed" is kept, not who scanned.</p>
    </>
  );
}

function TeamLog({ pubId }: { pubId: number }) {
  const log = useQuery({ queryKey: ["team_log", pubId], queryFn: () => fetchTeamLog(pubId) });
  if (log.isPending) return <SkeletonRows rows={3} card={false} badge={false} right={false} />;
  if (!log.data?.length) return <p className="muted small">Nothing yet.</p>;
  return (
    <ul className="rows">
      {log.data.map((r, i) => (
        <li key={`${r.at}-${i}`} className="row"><span className="row-title">{r.by_name} {logWords(r.action)}<span className="muted small block">{dateTime(r.at)}</span></span></li>
      ))}
    </ul>
  );
}

// MARK: Weekly report
export function PubReportPage() {
  const id = Number(useParams().id);
  return <ManagerOnly id={id} title="Weekly report">{() => <Report pubId={id} />}</ManagerOnly>;
}

function Report({ pubId }: { pubId: number }) {
  const { city } = useCity();
  const [weeksBack, setWeeksBack] = useState(1);
  const day = reportDay(weeksBack, city.time_zone);
  const report = useQuery({ queryKey: ["week_report", pubId, day], queryFn: () => fetchWeekReport(pubId, day) });
  const r = report.data;
  function download() {
    if (!r) return;
    const url = URL.createObjectURL(new Blob([reportCsv(r)], { type: "text/csv" }));
    const name = reportFileName(r);
    const a = Object.assign(document.createElement("a"), { href: url, download: name });
    document.body.append(a);   // Safari wants the link on the page, and the file kept a moment while it saves it
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  const pair = (label: string, value: React.ReactNode, testid?: string) => <><dt>{label}</dt><dd data-testid={testid}>{value}</dd></>;
  return (
    <>
      <label className="form">Week
        <select value={weeksBack} onChange={(e) => setWeeksBack(Number(e.target.value))} aria-label="Week">
          <option value={0}>This week</option>
          <option value={1}>Last week</option>
          {[2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n} weeks ago</option>)}
        </select>
      </label>
      {report.isPending ? <SkeletonCard cards={2} /> : !r ? <p className="error" role="alert">{serverMessage(report.error, "Couldn't load the report.")}</p> : (
        <>
          {/* At the top, so it shows on a phone without scrolling (Michael, 10 Dec) */}
          <button className="primary" data-testid="report-csv" onClick={download}>⬇ Download this week as CSV</button>
          <p className="muted small">Week starting {date(`${r.week_start}T12:00:00Z`)}</p>
          {r.sales && (
            <Card title="Pint Trader sales"><dl className="pairs">
              {pair("Pints sold", `${r.sales.pints_sold} (${money(r.sales.takings, city)})`)}
              {pair("Redeemed at the bar", r.sales.pints_redeemed)}
              {pair("First visits", r.sales.first_visits)}
            </dl></Card>
          )}
          <Card title="Drinkers"><dl className="pairs">
            {pair("Came in", r.visitors, "report-visitors")}
            {pair("For the first time", r.new_visitors)}
            {r.ratings.pub_score != null && pair("Pub score", `${r.ratings.pub_score.toFixed(1)}/10 (${r.ratings.raters ?? 0} drinkers)`)}
            {pair("Pints rated this week", r.ratings.pint_ratings_this_week)}
            {r.ratings.best_pints.map((p) => <span key={p.drink} style={{ display: "contents" }}>{pair(`Best rated: ${p.drink}`, `${p.score.toFixed(1)}/10`)}</span>)}
          </dl></Card>
          <Card title="Prices"><dl className="pairs">
            {pair("Listed", r.prices.listed)}
            {pair("Checked this week", r.prices.checked_this_week)}
            {pair("Confirmed by drinkers", r.prices.confirmed_by_drinkers)}
            {r.prices.oldest_days != null && pair("Oldest price", `${r.prices.oldest_days} days`)}
            {r.area_compare?.pub != null && r.area_compare.area != null &&
              pair(`Your lager vs ${r.area_compare.district ?? "the area"}`, `${money(r.area_compare.pub, city)} vs ${money(r.area_compare.area, city)}`)}
          </dl></Card>
          <Card><dl className="pairs">
            {pair("Games shown", r.games_shown)}
            {pair("Deals running", r.deals)}
          </dl></Card>
        </>
      )}
    </>
  );
}

// MARK: Me > Work at a pub: join with a code; the pubs you work at
export function WorkPage() {
  const { session } = useAuth();
  const roles = useMyPubRoles();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const work = (roles.data ?? []).filter((r) => r.role !== "owner");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [adult, setAdult] = useState(false);
  const [working, setWorking] = useState(false);
  const [joined, setJoined] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function join() {
    setWorking(true);
    try {
      const r = await joinTeam(codeChars(code), name, adult);
      setJoined(`You're on ${r.pub_name}'s team as ${roleName(r.role).toLowerCase()}.`);
      setMessage(null); setCode("");
      await queryClient.invalidateQueries({ queryKey: ["my_pub_roles"] });
      await queryClient.invalidateQueries({ queryKey: twoStepKey(session?.user.id) });
    } catch (e) { setMessage(serverMessage(e, "Couldn't join. Please try again.")); setJoined(null); }
    setWorking(false);
  }

  if (!session) return <><PageHeader title="Work at a pub" back="/account" backLabel="Me" /><p><Link to="/account">Sign in</Link> first.</p></>;
  return (
    <div className="stack">
      <PageHeader title="Work at a pub" back="/account" backLabel="Me" />
      {!!work.length && (
        <Card title="Where you work">
          <ul className="rows">
            {work.map((w) => (
              <li key={w.pub_id}><Link className="row link-row" to={`/account/pubs/${w.pub_id}`} data-testid="work-pub">
                <span className="row-title">{w.pub_name}<span className="muted small block">{roleName(w.role)}. Scan pints in the iPhone app's Staff mode.</span></span>
                <span className="chev" aria-hidden="true">›</span></Link></li>
            ))}
          </ul>
        </Card>
      )}
      <Card title={work.length ? "Join another pub's team" : "Work at a pub? Enter your staff code"} subtitle="The pub sees the name you give here, never your email. You can leave at any time.">
        <div className="form">
          <label>Code<input className="k-code-input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. ABCD-EFGH" autoCapitalize="characters" autoComplete="off" spellCheck={false} data-testid="join-code" /></label>
          <label>Your name at the pub<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sam" autoComplete="given-name" maxLength={40} data-testid="join-name" /></label>
          <label className="check"><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} data-testid="join-adult" /> I'm 18 or over</label>
          <button className="primary" data-testid="join-submit" disabled={codeChars(code).length < 8 || !name.trim() || !adult || working} onClick={join}>{working ? "Joining…" : "Join the team"}</button>
        </div>
        {joined && <p className="notice" role="status" data-testid="join-done">✓ {joined} <button className="link" onClick={() => navigate("/account/pubs")}>Open my pubs</button></p>}
        {message && <p className="error" role="alert" data-testid="join-error">{message}</p>}
      </Card>
    </div>
  );
}

// MARK: Me > Manage my pubs > Two-step sign-in (set it up before it's required; new backup codes)
export function TwoStepPage() {
  const { session } = useAuth();
  const status = useTwoStep();
  const queryClient = useQueryClient();
  const [codes, setCodes] = useState<string[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const reload = () => queryClient.invalidateQueries();
  const s = status.data;
  return (
    <div className="stack">
      <PageHeader title="Two-step sign-in" back="/account/pubs" backLabel="My pubs" />
      {!session ? <p><Link to="/account">Sign in</Link> first.</p> : status.isPending ? <PourLoader label="Checking two-step sign-in…" /> : !s?.enrolled ? (
        <TwoStepSetup mustSetUp={!!s?.required} onDone={reload} />
      ) : (
        <TwoStepGate>
          <Card title="Two-step sign-in is on" subtitle="You'll enter a 6-digit code from your authenticator app to manage your pubs.">
            <p data-testid="backup-left">{s.backup_codes_left} backup {s.backup_codes_left === 1 ? "code" : "codes"} left.</p>
            {codes ? (
              <>
                <ul className="backup-codes" data-testid="two-step-backup-codes">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
                <p className="muted small">Each works once if you lose your phone. They're shown only now; the old ones no longer work.</p>
                <button className="link" onClick={() => copyText(codes.join("\n"))}>Copy all</button>
              </>
            ) : (
              <button className="secondary" onClick={async () => {
                try { setCodes(await newBackupCodes()); setMessage(null); reload(); } catch (e) { setMessage(serverMessage(e, "Couldn't make new codes.")); }
              }}>Make new backup codes</button>
            )}
            {message && <p className="error" role="alert">{message}</p>}
          </Card>
        </TwoStepGate>
      )}
    </div>
  );
}
