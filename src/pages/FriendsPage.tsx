import { useFriendsExtras } from "../components/Unlocks";
import { fetchFriendsSpots, fetchIous, fetchMyCurrentCheckIn, spotWords, tally } from "../lib/rounds";
import { LIVE_SQL } from "../config";
import { PintsHere } from "../components/PintsHere";
import { FriendQrScanner } from "../components/FriendQrScanner";
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { serverMessage } from "../lib/sim";
import { useCity } from "../lib/city";
import { fetchPub, fetchPubsIn, metres, searchPubs, type Pub } from "../lib/pubs";
import { useMyLocation } from "../lib/pubHooks";
import {
  AUDIENCES, audienceTitle, checkIn, checkInCheer, checkInDelete, checkInDeleteAll, checkInLeave, checkInReport, fetchBlocked,
  fetchFriendRequests, fetchFriends, fetchFriendsFeed, fetchFriendsMe, fetchMyCheckIns, FRIEND_CODE_QR_PREFIX, friendCodeShown,
  friendsBlock, friendsCancelRequest, friendsChangeUsername, friendsFind, friendsInboxSeen, friendsLeave, friendsNewCode,
  friendsRemove, friendsRequest, friendsRespond, friendsSetClose, friendsSetUp, friendsUnblock, friendsUpdateSettings,
  requestAnswer, type Audience, type FeedItem, type FriendFound, type FriendsMe,
} from "../lib/friends";
import { useStored } from "../lib/stored";
import { Ago, Card, PageHeader, Segmented } from "../components/PageHeader";
import { QrCode } from "../components/QrCode";
import { Toggle } from "../components/Toggle";
import { SkeletonCard, SkeletonRows } from "../components/Skeleton";
import { toast } from "../lib/toast";

// Friends and check-ins (the app's FriendsViews.swift). Privacy first: friends only by default, close friends or only
// me per check-in, pause, delay, no drink logging. Pubs never see who checked in. Every rule is on the server.

const dateTime = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const dateOnly = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** You, as Friends sees you (shared by Account, the pub page and these pages) */
export function useFriendsMe() {
  const { session } = useAuth();
  return useQuery({ queryKey: ["friends_me", session?.user.id], queryFn: fetchFriendsMe, enabled: !!session });
}

function useRefreshFriends() {
  const qc = useQueryClient();
  return () => {
    for (const k of ["friends_me", "friends_feed", "friends_list", "friends_requests", "my_check_ins", "friends_blocked", "friends_here_map"]) {
      qc.invalidateQueries({ queryKey: [k] });
    }
  };
}

/** Sign-in and set-up gates shared by every Friends page */
export function Gate({ title, back = "/friends", children }: { title: string; back?: string; children: (me: FriendsMe) => React.ReactNode }) {
  const { session, ready } = useAuth();
  const me = useFriendsMe();
  if (!ready) return <PageHeader title={title} back={back} />;
  if (!session) {
    return (
      <div className="stack">
        <PageHeader title={title} back={back} />
        <section className="card empty"><h2>Sign up to use Friends</h2><p className="muted">Check in at pubs and see where your friends are.</p>
          <Link className="button primary" to="/account?create=1" data-testid="sign-up-nudge">Sign up or sign in</Link></section>
      </div>
    );
  }
  if (me.isError) return <div className="stack"><PageHeader title={title} back={back} /><p className="error">Couldn't load Friends. <button className="link" onClick={() => me.refetch()}>Try again</button></p></div>;
  if (!me.data) return <div className="stack"><PageHeader title={title} back={back} /><SkeletonRows rows={4} right={false} label="Loading Friends…" /></div>;
  if (!me.data.set_up) return <div className="stack"><PageHeader title="Friends" back="/account" backLabel="Me" /><SetUp /></div>;
  return <>{children(me.data)}</>;
}

// MARK: first use: a username and the 18+ confirmation
function SetUp() {
  const qc = useQueryClient();
  const [username, setUsername] = useState("");
  const [adult, setAdult] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const answer = await friendsSetUp(username.trim(), adult);
      if (answer.problem) setMessage(answer.problem);
      else qc.invalidateQueries({ queryKey: ["friends_me"] });
    } catch (e) { setMessage(serverMessage(e)); } finally { setSaving(false); }
  }
  return (
    <>
      <section className="card">
        <h2>See which friends are at the pub</h2>
        <p>Check in at a pub so your friends know where you are, and see where they are. You choose who sees each check-in, and you can pause sharing whenever you like. Pubs never see who checked in.</p>
      </section>
      <section className="card form">
        <label>Choose a username
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20} />
        </label>
        <p className="muted small">3 to 20 letters, numbers, dots or underscores. Friends find you by your exact username, or with your friend code. It's separate from your practice leaderboard name.</p>
        <Toggle label="I'm 18 or over" checked={adult} onChange={setAdult} />
        <p className="muted small">Friends is for people aged 18 or over.</p>
        {message && <p className="error" role="alert">{message}</p>}
        <button className="primary" disabled={saving || username.trim().length < 3 || !adult} onClick={save}>{saving ? "Setting up…" : "Set up Friends"}</button>
      </section>
    </>
  );
}

// MARK: Here now, recent check-ins, friends and requests
type Part = "here" | "recent" | "friends" | "requests";

export function FriendsPage() {
  return <Gate title="Friends" back="/account">{(me) => <FriendsHome me={me} />}</Gate>;
}

function FriendsHome({ me }: { me: FriendsMe }) {
  const refresh = useRefreshFriends();
  const extras = useFriendsExtras();   // progression (46a): Here now, Save my seat and Pint IOUs once you have a friend
  const [chosen, setPart] = useState<Part>("here");
  const part: Part = !extras.on && chosen === "here" ? "recent" : chosen;
  const [message, setMessage] = useState<string | null>(null);
  const [confirmBlock, setConfirmBlock] = useState<string | null>(null);
  const feed = useQuery({ queryKey: ["friends_feed"], queryFn: () => fetchFriendsFeed(), refetchInterval: 60_000 });
  const friends = useQuery({ queryKey: ["friends_list"], queryFn: fetchFriends, refetchInterval: 60_000 });
  const requests = useQuery({ queryKey: ["friends_requests"], queryFn: fetchFriendRequests, refetchInterval: 60_000 });
  const incoming = (requests.data ?? []).filter((r) => r.direction === "in").length;

  async function act(work: () => Promise<unknown>) {
    try { await work(); setMessage(null); } catch (e) { setMessage(serverMessage(e)); }
    refresh();
  }

  return (
    <div className="stack">
      <PageHeader title="Friends" back="/account" backLabel="Me" />
      <nav className="link-bar" aria-label="Friends">
        <Link to="/friends/add">＋ Add a friend</Link>
        <Link to="/friends/check-ins">{(me.new_cheers ?? 0) > 0 ? `My check-ins (${me.new_cheers} new cheers)` : "My check-ins"}</Link>
        <Link to="/friends/code">My friend code</Link>
        <Link to="/friends/privacy">Privacy</Link>
        {LIVE_SQL.rounds && extras.on && <Link to="/friends/ious" data-testid="friends-ious">Pint IOUs</Link>}
        {LIVE_SQL.rounds && extras.on && <Link to="/friends/seat" data-testid="friends-save-seat">Save my seat</Link>}
      </nav>
      {/* KFriends (design/k-reference-2, 9 Dec): where you're checked in (with Check out), then friends here now, then IOUs */}
      <CheckedInCard act={act} />
      {me.sharing_paused && <p className="notice small">⏸ Sharing is paused: friends can't see your check-ins.</p>}
      {LIVE_SQL.rounds && extras.on && <IousSummary />}
      {extras.early && <p className="muted small">{extras.early}</p>}
      {extras.next && <p className="muted small" data-testid="friends-coming-next">{extras.next}</p>}

      <Segmented label="Show" value={part} onChange={setPart} options={[
        ...(extras.on ? [{ label: "Here now", value: "here" as Part }] : []), { label: "Recent", value: "recent" }, { label: "Friends", value: "friends" },
        { label: incoming > 0 ? `Requests (${incoming})` : "Requests", value: "requests" },
      ]} />
      {message && <p className="error" role="alert">{message}</p>}

      {(part === "here" || part === "recent") && (
        <FeedList items={(feed.data ?? []).filter((f) => part === "recent" || f.here_now)} loading={feed.isPending}
          empty={part === "here" ? "None of your friends are sharing a check-in right now." : "No check-ins from friends in the last 7 days."}
          act={act} onBlock={setConfirmBlock} />
      )}

      {part === "friends" && (
        <section className="card">
          {friends.data?.length === 0 && <><h2>No friends yet.</h2><p className="muted">Tap "Add a friend" to find a friend by their exact username, or swap friend codes.</p></>}
          <ul className="rows">
            {(friends.data ?? []).map((f) => (
              <li key={f.username} className="row" aria-label={f.username}>
                <span className="grow">
                  <span className="strong">{f.username}</span>{f.close && <span className="accent" aria-label="Close friend"> ⭐</span>}
                  {f.here_pub && <span className="good small block">At {f.here_pub} now</span>}
                </span>
                <span className="button-row">
                  <button className="secondary small" onClick={() => act(() => friendsSetClose(f.username, !f.close))}>{f.close ? "Not a close friend" : "Close friend"}</button>
                  <button className="secondary small" onClick={() => act(() => friendsRemove(f.username))}>Remove</button>
                  <button className="secondary danger small" onClick={() => setConfirmBlock(f.username)}>Block</button>
                </span>
              </li>
            ))}
          </ul>
          {(friends.data?.length ?? 0) > 0 && <p className="muted small">Close friends see check-ins you share with close friends only. They aren't told they're on your list.</p>}
        </section>
      )}

      {part === "requests" && (
        <section className="card">
          {requests.data?.length === 0 && <p className="muted">No requests waiting.</p>}
          <ul className="rows">
            {(requests.data ?? []).map((r) => (
              <li key={r.direction + r.username} className="row" aria-label={`Request ${r.direction === "in" ? "from" : "to"} ${r.username}`}>
                <span className="grow"><span className="strong block">{r.username}</span>
                  <span className="muted small">{r.direction === "in" ? "Wants to be friends" : "You asked · waiting"}</span></span>
                <span className="button-row">
                  {r.direction === "in" ? <>
                    <button className="button small" onClick={() => act(() => friendsRespond(r.username, true))}>Accept</button>
                    <button className="secondary small" onClick={() => act(() => friendsRespond(r.username, false))}>Decline</button>
                    <button className="secondary danger small" onClick={() => setConfirmBlock(r.username)}>Block</button>
                  </> : <button className="secondary small" onClick={() => act(() => friendsCancelRequest(r.username))}>Cancel</button>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {confirmBlock && (
        <section className="card" role="alertdialog" aria-labelledby="block-title">
          <h2 id="block-title">Block {confirmBlock}?</h2>
          <p>You stop being friends, and neither of you sees the other's check-ins. They can't find you or send you requests, and they aren't told.</p>
          <div className="button-row">
            <button className="secondary" onClick={() => setConfirmBlock(null)}>Cancel</button>
            <button className="button danger-button" onClick={() => { const name = confirmBlock; setConfirmBlock(null); act(() => friendsBlock(name)); }}>Block</button>
          </div>
        </section>
      )}
    </div>
  );
}

function FeedList({ items, loading, empty, act, onBlock }: {
  items: FeedItem[]; loading: boolean; empty: string; act: (w: () => Promise<unknown>) => void; onBlock: (u: string) => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const spots = useQuery({ queryKey: ["friends_spots"], queryFn: fetchFriendsSpots, enabled: LIVE_SQL.rounds, refetchInterval: 60_000 });
  if (loading) return <SkeletonRows rows={3} card={false} right={false} />;
  if (items.length === 0) return <p className="muted">{empty}</p>;
  return (
    <section aria-label="Friends' check-ins">
      <ul className="k-feed">
        {items.map((i) => (
          <li key={i.check_in_id} className="feed-item k-feed-card" aria-label={`${i.username} at ${i.pub}`}>
            <Link className="k-feed-top" to={`/prices/pub/${i.pub_id}`}>
              <span className="k-initials" aria-hidden="true">{i.username.slice(0, 2).toUpperCase()}</span>
              <span className="k-feed-who"><strong>{i.username}</strong><span className="k-feed-where">{i.pub}{i.area ? ` · ${i.area}` : ""} · <Ago iso={i.checked_in_at} /></span></span>
              {i.here_now && <span className="here-now">HERE NOW</span>}
              <span className="chev" aria-hidden="true">›</span>
            </Link>
            {i.note && <p className="small">{i.note}</p>}
            {i.here_now && (() => { const s = spots.data?.find((x) => x.check_in_id === i.check_in_id); const w = s ? spotWords(s) : ""; return w ? <p className="small accent" data-testid="friend-spot">🪑 {w}</p> : null; })()}
            <div className="row-between small muted">
              <span />
              <span className="button-row">
                <button className={`chip ${i.cheered ? "on" : ""}`} aria-pressed={i.cheered} onClick={() => act(() => checkInCheer(i.check_in_id, !i.cheered))}>
                  👏 {i.cheered ? "Cheers sent" : "Cheers"}
                </button>
                <button className="link" aria-label={`More for ${i.username}`} onClick={() => setOpen(open === i.check_in_id ? null : i.check_in_id)}>•••</button>
              </span>
            </div>
            {open === i.check_in_id && (
              <div className="button-row start">
                {i.note && <button className="secondary small" onClick={() => { setOpen(null); act(() => checkInReport(i.check_in_id, null)); }}>Report this note</button>}
                <button className="secondary small" onClick={() => { setOpen(null); act(() => friendsRemove(i.username)); }}>Remove {i.username} as a friend</button>
                <button className="secondary danger small" onClick={() => { setOpen(null); onBlock(i.username); }}>Block {i.username}</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "You're checked in · The Crown · Borough" with Check out (KFriends); otherwise the big Check in button */
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

function CheckedInCard({ act }: { act: (w: () => Promise<unknown>) => void }) {
  const mine = useQuery({ queryKey: ["my_check_ins_now"], queryFn: () => fetchMyCheckIns(5), refetchInterval: 60_000 });
  const now = mine.data?.find((c) => c.here_now);
  const seat = useQuery({ queryKey: ["my_current_check_in"], queryFn: fetchMyCurrentCheckIn, refetchInterval: 60_000, enabled: !!now });
  const seatText = seat.data ? spotWords(seat.data) : "";
  if (!now) return <Link className="button primary" to="/friends/check-in">📍 Check in at a pub</Link>;
  return (
    <>
    <section className="k-checked-in" aria-label="You're checked in" data-testid="checked-in">
      <div className="row-between">
        <span><span className="k-ci-label">You're checked in</span>
          <Link className="k-ci-pub" to={`/prices/pub/${now.pub_id}`}>{now.pub}{now.area ? ` · ${now.area.split(" · ")[0]}` : ""}</Link></span>
        <button type="button" className="k-ci-out" onClick={() => act(async () => { await checkInLeave(); await mine.refetch(); await seat.refetch(); })}>Check out</button>
      </div>
      <p className="k-ci-note">Checking in somewhere else checks you out here, and your saved seat ends with it. <Link to="/friends/check-in">Check in somewhere else</Link></p>
    </section>
    {seat.data && seatText && (
      <section className="card row-between k-my-seat" data-testid="my-seat" aria-label={`Seat saved at ${seat.data.pub}: ${seatText}, until ${clock(seat.data.here_until)}`}>
        <span><span className="muted small block">Seat saved at {seat.data.pub}</span><span className="strong">{seatText}</span></span>
        <span className="mono">{clock(seat.data.here_until)}</span>
      </section>
    )}
    </>
  );
}

/** "Pint IOUs" (KFriends): who owes whom, from your open IOUs, plus any just declined; taps through to the IOUs page */
function IousSummary() {
  const ious = useQuery({ queryKey: ["my_ious"], queryFn: fetchIous, refetchInterval: 60_000 });
  const rows = tally(ious.data ?? []);
  const declined = (ious.data ?? []).filter((i) => i.status === "declined" && !i.i_owe).slice(0, 1);
  if (!rows.length && !declined.length) return null;
  return (
    <>
      <h2 className="k-label">Pint IOUs</h2>
      <Link className="card k-ious" to="/friends/ious" data-testid="ious-summary">
        {rows.map((r) => (
          <span key={r.friend} className="row-between">
            <span>{r.net < 0 ? <>You owe <b>{r.friend}</b></> : <><b>{r.friend}</b> owes you</>}</span>
            <span className="mono strong">{Math.abs(r.net)} {Math.abs(r.net) === 1 ? "pint" : "pints"}</span>
          </span>
        ))}
        {declined.map((d) => <span key={d.id} className="bad small">{d.friend} declined your IOU</span>)}
      </Link>
    </>
  );
}

// MARK: add a friend: exact username or friend code
export function AddFriendPage() {
  return <Gate title="Add a friend">{() => <AddFriend />}</Gate>;
}

function AddFriend() {
  const refresh = useRefreshFriends();
  const [username, setUsername] = useState("");
  const [found, setFound] = useState<FriendFound | null | undefined>(undefined);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  async function search() {
    try { setFound(await friendsFind(username.trim())); setMessage(null); } catch (e) { setMessage(serverMessage(e)); }
  }
  async function send(by: { username?: string; code?: string }) {
    try {
      setMessage(requestAnswer(await friendsRequest(by)));
      if (by.username) setFound(await friendsFind(by.username));
      setCode("");
    } catch (e) { setMessage(serverMessage(e)); }
    refresh();
  }
  const codeChars = code.replace(/[^a-z0-9]/gi, "").length;

  return (
    <div className="stack">
      <PageHeader title="Add a friend" back="/friends" backLabel="Friends" />
      <section className="card form" aria-label="By username">
        <h2>By username</h2>
        <form className="inline-form" onSubmit={(e) => { e.preventDefault(); if (username.trim().length >= 3) search(); }}>
          <input aria-label="Exact username" placeholder="Exact username" value={username} onChange={(e) => { setUsername(e.target.value); setFound(undefined); }}
            autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          <button className="secondary" disabled={username.trim().length < 3}>Find</button>
        </form>
        {found === null && <p className="muted">No one found with that username.</p>}
        {found && (
          <div className="row-between" aria-label={`Found ${found.username}`}>
            <strong>{found.username}</strong>
            {found.relation === "you" ? <span className="muted">That's you</span>
              : found.relation === "friends" ? <span className="muted">Already friends</span>
              : found.relation === "requested" ? <span className="muted">Request sent</span>
              : <button className="button small" onClick={() => send({ username: found.username })}>{found.relation === "requested you" ? "Accept" : "Add"}</button>}
          </div>
        )}
        <p className="muted small">Only exact usernames are found: nobody can browse a list of people.</p>
      </section>
      <section className="card form" aria-label="By friend code">
        <h2>By friend code</h2>
        <form className="inline-form" onSubmit={(e) => { e.preventDefault(); if (codeChars >= 10) send({ code }); }}>
          <input aria-label="Friend code" placeholder="Friend code, e.g. 7F3A9-C21B0" value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" autoCorrect="off" spellCheck={false} />
          <button className="secondary" disabled={codeChars < 10}>Add</button>
        </form>
        <FriendQrScanner onCode={(c) => { setCode(c); send({ code: c }); }} />
        <p className="muted small">They'll find their code under Friends &gt; My friend code.</p>
      </section>
      {message && <p className="notice" role="status">{message}</p>}
    </div>
  );
}

// MARK: your friend code (and QR), to share or show in person
export function FriendCodePage() {
  return <Gate title="My friend code">{(me) => <FriendCode me={me} />}</Gate>;
}

function FriendCode({ me }: { me: FriendsMe }) {
  const qc = useQueryClient();
  const [message, setMessage] = useState<string | null>(null);
  const shown = friendCodeShown(me.friend_code);
  const text = `Add me as a friend on Pint Trader: my friend code is ${shown} (Friends > Add a friend).`;
  async function share() {
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); toast("Copied. Paste it into a message to your friend."); }
    } catch { /* they closed the share sheet */ }
  }
  async function renew() {
    try { await friendsNewCode(); qc.invalidateQueries({ queryKey: ["friends_me"] }); setMessage(null); toast("New code made: the old one has stopped working."); }
    catch (e) { setMessage(serverMessage(e)); }
  }
  return (
    <div className="stack">
      <PageHeader title="My friend code" back="/friends" backLabel="Friends" />
      {me.friend_code && (
        <section className="card center stack-s">
          <div className="qr-frame"><QrCode text={FRIEND_CODE_QR_PREFIX + me.friend_code} label="QR code for your friend code" size={200} /></div>
          <p className="mono friend-code" data-testid="friend-code">{shown}</p>
          {me.friend_code_expires_at && <p className="muted small">Works until {dateTime(me.friend_code_expires_at)}</p>}
        </section>
      )}
      <button className="secondary" onClick={share}>Share my friend code</button>
      <button className="secondary" onClick={renew}>Make a new code</button>
      <p className="muted small" role="status">{message ?? "Anyone with this code can send you a request for 7 days. A new code stops the old one at once."}</p>
    </div>
  );
}

// MARK: privacy
export function FriendsPrivacyPage() {
  return <Gate title="Privacy">{(me) => <Privacy me={me} />}</Gate>;
}

function Privacy({ me }: { me: FriendsMe }) {
  const qc = useQueryClient();
  const refresh = useRefreshFriends();
  const navigate = useNavigate();
  const [showOnMap, setShowOnMap] = useStored("friendsMapLayer", false);
  const blocked = useQuery({ queryKey: ["friends_blocked"], queryFn: fetchBlocked });
  const [newName, setNewName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"all" | "leave" | null>(null);

  async function update(work: () => Promise<FriendsMe>) {
    try {
      const answer = await work();
      qc.invalidateQueries({ queryKey: ["friends_me"] });
      setMessage(answer.problem ?? null);
    } catch (e) { setMessage(serverMessage(e)); }
  }
  const changeable = me.username_changeable_at && Date.parse(me.username_changeable_at) > Date.now() ? me.username_changeable_at : null;

  return (
    <div className="stack">
      <PageHeader title="Privacy" back="/friends" backLabel="Friends" />
      <Card>
        <Toggle label="Pause sharing" checked={!!me.sharing_paused} onChange={(on) => update(() => friendsUpdateSettings({ sharingPaused: on }))} />
        <p className="muted small">While paused, friends see none of your check-ins, old or new.</p>
      </Card>
      <Card title="Who sees my check-ins">
        <Segmented label="Who sees my check-ins" value={(me.default_audience ?? "friends") as Audience}
          onChange={(v) => update(() => friendsUpdateSettings({ defaultAudience: v }))} options={AUDIENCES.map((a) => ({ label: a.title, value: a.value }))} />
        <h3 className="small">Delay before friends see it</h3>
        <Segmented label="Delay before friends see it" value={me.delay_minutes ?? 0} onChange={(v) => update(() => friendsUpdateSettings({ delayMinutes: v }))}
          options={[{ label: "No delay", value: 0 }, { label: "30 minutes", value: 30 }, { label: "1 hour", value: 60 }]} />
        <p className="muted small">You can choose who sees each check-in when you check in. "Here now" lasts 3 hours, or until you tap "I've left". Friends see your check-ins from the last 7 days.</p>
      </Card>
      <Card title="Who can send me requests">
        <Segmented label="Who can send me requests" value={me.requests_from ?? "anyone"} onChange={(v) => update(() => friendsUpdateSettings({ requestsFrom: v }))}
          options={[{ label: "Anyone with my username", value: "anyone" }, { label: "Only with my friend code", value: "code_only" }]} />
        <p className="muted small">With friend code only, a search for your username finds no one.</p>
        <Toggle label="Show friends on the Map" checked={showOnMap} onChange={setShowOnMap} />
      </Card>
      <Card title="Username">
        <form className="inline-form" onSubmit={(e) => { e.preventDefault(); update(() => friendsChangeUsername(newName.trim())).then(() => setNewName("")); }}>
          <input aria-label="New username" placeholder={me.username ?? "Username"} value={newName} onChange={(e) => setNewName(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20} />
          <button className="secondary" disabled={newName.trim().length < 3}>Change username</button>
        </form>
        <p className="muted small">{changeable ? `You can change it again from ${dateOnly(changeable)}.` : "You can change it once every 30 days."}</p>
      </Card>
      <Card title="Blocked">
        {blocked.data?.length === 0 && <p className="muted">No one</p>}
        <ul className="rows">
          {(blocked.data ?? []).map((b) => (
            <li key={b.username} className="row-between"><span>{b.username}</span>
              <button className="secondary small" onClick={async () => { await friendsUnblock(b.username).catch(() => {}); refresh(); }}>Unblock</button></li>
          ))}
        </ul>
      </Card>
      <section className="card stack-s">
        <button className="secondary danger" onClick={() => setConfirm("all")}>Delete all my check-ins</button>
        <button className="secondary danger" onClick={() => setConfirm("leave")}>Leave Friends</button>
        <p className="muted small">Check-ins are deleted after 12 months anyway. Pubs never see who checked in, and check-ins are never used in stats or marketing. Leaving Friends deletes your username, friends, requests, check-ins and cheers.</p>
      </section>
      {confirm === "all" && (
        <section className="card" role="alertdialog" aria-labelledby="del-all"><h2 id="del-all">Delete all your check-ins?</h2>
          <div className="button-row"><button className="secondary" onClick={() => setConfirm(null)}>Cancel</button>
            <button className="button danger-button" onClick={async () => { setConfirm(null); try { await checkInDeleteAll(); setMessage("All your check-ins are deleted."); } catch (e) { setMessage(serverMessage(e)); } refresh(); }}>Delete all</button></div>
        </section>
      )}
      {confirm === "leave" && (
        <section className="card" role="alertdialog" aria-labelledby="leave"><h2 id="leave">Leave Friends?</h2>
          <p>Your username, friends, requests, check-ins and cheers are deleted. This can't be undone.</p>
          <div className="button-row"><button className="secondary" onClick={() => setConfirm(null)}>Cancel</button>
            <button className="button danger-button" onClick={async () => { setConfirm(null); try { await friendsLeave(); refresh(); navigate("/account"); } catch (e) { setMessage(serverMessage(e)); } }}>Leave and delete everything</button></div>
        </section>
      )}
      {message && <p className="notice" role="status">{message}</p>}
    </div>
  );
}

// MARK: your check-ins, and who raised a glass
export function MyCheckInsPage() {
  return <Gate title="My check-ins">{() => <MyCheckIns />}</Gate>;
}

function MyCheckIns() {
  const refresh = useRefreshFriends();
  const qc = useQueryClient();
  const refreshMe = () => qc.invalidateQueries({ queryKey: ["friends_me"] });
  const items = useQuery({
    queryKey: ["my_check_ins"],
    refetchInterval: 30_000,   // new cheers show without reloading
    queryFn: async () => {
      const rows = await fetchMyCheckIns();
      friendsInboxSeen().then(refreshMe).catch(() => {}); // the cheers on the badge have now been seen
      return rows;
    },
  });
  // Opening My check-ins again (even from the same page, e.g. after checking in) shows the latest cheers
  const where = useLocation();
  useEffect(() => { items.refetch(); }, [where.key]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [message, setMessage] = useState<string | null>(null);
  const list = items.data ?? [];
  const justHere = Number(new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("pub")) || null;
  return (
    <div className="stack">
      <PageHeader title="My check-ins" back="/friends" backLabel="Friends" />
      {justHere && <PintsHere pubId={justHere} />}
      {list.some((i) => i.here_now) && (
        <button className="secondary" onClick={async () => { try { await checkInLeave(); } catch (e) { setMessage(serverMessage(e)); } refresh(); }}>🚶 I've left</button>
      )}
      {items.isFetched && list.length === 0 && <p className="muted">No check-ins yet.</p>}
      <section className="card">
        <ul className="rows">
          {list.map((i) => (
            <li key={i.check_in_id} className="feed-item" aria-label={`My check-in at ${i.pub}`}>
              <div className="row-between"><strong>{i.pub}</strong><span className="muted small">{AUDIENCES.find((a) => a.value === i.audience)?.icon} {audienceTitle(i.audience)}</span></div>
              {i.note && <p className="small">{i.note}</p>}
              <p className="muted small">{dateTime(i.checked_in_at)}{i.here_now ? " · here now" : ""}</p>
              {i.cheered_by.length > 0 && <p className="small good">👏 Cheers from {i.cheered_by.join(", ")}</p>}
              <button className="link danger-text small" onClick={async () => { await checkInDelete(i.check_in_id).catch((e) => setMessage(serverMessage(e))); refresh(); }}>Delete</button>
            </li>
          ))}
        </ul>
      </section>
      {message && <p className="error" role="alert">{message}</p>}
    </div>
  );
}

// MARK: checking in: pick a pub near you (worked out in the browser: your location is never sent)
export function CheckInPickerPage() {
  return <Gate title="Check in">{() => <CheckInPicker />}</Gate>;
}

function CheckInPicker() {
  const { city } = useCity();
  const me = useMyLocation();
  const [search, setSearch] = useState("");
  const q = search.trim();
  const centre = me.at ?? { lat: city.centre_lat, lng: city.centre_lng };
  const box = { minLat: centre.lat - 0.015, maxLat: centre.lat + 0.015, minLng: centre.lng - 0.022, maxLng: centre.lng + 0.022 };
  const around = useQuery({ queryKey: ["pubs-in", box], queryFn: () => fetchPubsIn(box), enabled: !!me.at && q.length < 2 });
  const found = useQuery({ queryKey: ["pub-search", city.id, q], queryFn: () => searchPubs(q, city), enabled: q.length >= 2 });
  const list: Pub[] = useMemo(() => {
    if (q.length >= 2) return [...(found.data ?? [])].sort((a, b) => a.name.localeCompare(b.name)).slice(0, 30);
    if (!me.at) return [];
    return (around.data ?? []).map((p) => ({ p, d: metres(me.at!.lat, me.at!.lng, p.latitude, p.longitude) }))
      .filter((x) => x.d < 1500).sort((a, b) => a.d - b.d).slice(0, 30).map((x) => x.p);
  }, [q, found.data, around.data, me.at]);

  return (
    <div className="stack">
      <PageHeader title="Check in" back="/friends" backLabel="Friends" />
      <input type="search" className="search" placeholder="Search pubs" aria-label="Search pubs" value={search} onChange={(e) => setSearch(e.target.value)} />
      {q.length < 2 && (
        <button className="secondary" onClick={me.ask} disabled={me.asking}>{me.at ? "📍 Pubs near you ✓" : me.asking ? "Finding you…" : "📍 Pubs near me"}</button>
      )}
      {me.problem && <p className="muted small">{me.problem}</p>}
      <section className="card">
        <h2>{q.length < 2 && me.at ? "Pubs near you" : "Pubs"}</h2>
        {q.length < 2 && !me.at && <p className="muted">Search for the pub, or tap "Pubs near me".</p>}
        <ul className="rows">
          {list.map((p) => (
            <li key={p.id}>
              <Link className="link-row row" to={`/friends/check-in/${p.id}`}>
                <span className="grow"><span className="row-title block">{p.name}</span>
                  <span className="muted small">{p.area}{me.at ? ` · ${Math.round(metres(me.at.lat, me.at.lng, p.latitude, p.longitude))} m` : ""}</span></span>
                <span className="muted">›</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <p className="muted small">Your location is only used in this browser to sort the list. Only the pub you choose is shared.</p>
    </div>
  );
}

/** Check in at one pub: an optional note, and who sees it */
export function CheckInPage() {
  return <Gate title="Check in" back="/friends/check-in">{(me) => <CheckInForm me={me} />}</Gate>;
}

function CheckInForm({ me }: { me: FriendsMe }) {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const refresh = useRefreshFriends();
  const pub = useQuery({ queryKey: ["pub", id], queryFn: () => fetchPub(id), enabled: Number.isFinite(id) });
  const [note, setNote] = useState("");
  const [audience, setAudience] = useState<Audience>((me.default_audience ?? "friends") as Audience);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  if (!pub.data) return <div className="stack"><PageHeader title="Check in" back="/friends/check-in" />{pub.isPending ? <SkeletonCard lines={3} /> : <p className="muted">That pub isn't on our list.</p>}</div>;
  const p = pub.data;
  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const text = note.trim();
      await checkIn(p.id, text || null, audience);
      refresh();
      navigate(`/friends/check-ins?pub=${id}`);   // shows "You have N pints here" if you do
    } catch (e) { setMessage(serverMessage(e)); setSaving(false); }
  }
  const delay = me.delay_minutes ?? 0;
  return (
    <div className="stack">
      <PageHeader title="Check in" back={`/prices/pub/${p.id}`} backLabel={p.name} />
      <section className="card"><h2>{p.name}</h2><p className="muted small">{p.address ?? p.area}</p></section>
      <section className="card form">
        <label>Add a note (optional)
          <textarea rows={2} maxLength={140} placeholder="e.g. in the garden" value={note} onChange={(e) => setNote(e.target.value.slice(0, 140))} />
        </label>
        <p className="muted small">{note.length}/140 · no links or phone numbers</p>
        <h3 className="small">Who sees it</h3>
        <Segmented label="Who sees it" value={audience} onChange={setAudience} options={AUDIENCES.map((a) => ({ label: `${a.icon} ${a.title}`, value: a.value }))} />
        <p className="muted small">
          {delay > 0 ? `Friends see it after ${delay === 60 ? "an hour" : `${delay} minutes`} (your delay setting).`
            : me.sharing_paused ? "Sharing is paused, so friends won't see it until you turn sharing back on."
            : 'Shows as "here now" for 3 hours, or until you tap "I\'ve left".'}
        </p>
        {message && <p className="error" role="alert">{message}</p>}
        <button className="primary" disabled={saving} onClick={save}>{saving ? "Checking in…" : "Check in"}</button>
      </section>
    </div>
  );
}

/** On the pub page: "Check in here" (the app's CheckInSection) */
export function CheckInHere({ pubId }: { pubId: number }) {
  const { session } = useAuth();
  const me = useFriendsMe();
  if (!session || !me.data) return null;
  return (
    <section className="card">
      {me.data.set_up ? <Link className="button primary" to={`/friends/check-in/${pubId}`}>📍 Check in here</Link>
        : <Link className="button" to="/friends">👥 Set up Friends to check in here</Link>}
      <p className="muted small">Your friends see that you're here (you choose who). The pub never sees who checked in.</p>
    </section>
  );
}
