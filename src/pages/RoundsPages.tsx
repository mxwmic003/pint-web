import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchFriends } from "../lib/friends";
import { fetchIous, makeIou, setMySpot, SPOTS, statusWords, tally, updateIou } from "../lib/rounds";
import { serverMessage } from "../lib/sim";
import { PageHeader } from "../components/PageHeader";
import { Gate } from "./FriendsPage";
import { toast } from "../lib/toast";

// Friends > Pint IOUs and Save my seat (32a, the app's Rounds.swift). Friends only, usernames only.

export function IousPage() {
  return <Gate title="Pint IOUs">{() => <Ious />}</Gate>;
}

function Ious() {
  const qc = useQueryClient();
  const ious = useQuery({ queryKey: ["my_ious"], queryFn: fetchIous, refetchInterval: 60_000 });
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const list = ious.data ?? [];
  const waiting = list.filter((i) => i.waiting_for_me);
  const others = list.filter((i) => !i.waiting_for_me);
  async function act(id: number, action: "accept" | "decline" | "settle" | "cancel") {
    try { await updateIou(id, action); setMessage(null); } catch (e) { setMessage(serverMessage(e)); }
    qc.invalidateQueries({ queryKey: ["my_ious"] });
  }
  return (
    <div className="stack">
      <PageHeader title="Pint IOUs" back="/friends" backLabel="Friends" />
      <section className="card stack-s">
        <p className="muted">Keep track of who owes who a drink, any drink. Nothing is paid here.</p>
        {adding ? <NewIou onDone={() => { setAdding(false); qc.invalidateQueries({ queryKey: ["my_ious"] }); }} />
          : <button className="primary" onClick={() => setAdding(true)}>＋ New IOU</button>}
      </section>
      {tally(list).length > 0 && (
        <section className="card" aria-label="Tally">
          <h2>Tally</h2>
          <ul className="rows">{tally(list).map((t) => (
            <li key={t.friend} className="row-between" data-testid="iou-tally"><span>{t.friend}</span>
              <span className={t.net > 0 ? "good strong" : "muted"}>{t.net > 0 ? `owes you ${t.net}` : `you owe ${-t.net}`}</span></li>
          ))}</ul>
        </section>
      )}
      {waiting.length > 0 && (
        <section className="card" aria-label="Waiting for you">
          <h2>Waiting for you</h2>
          <ul className="rows">{waiting.map((i) => (
            <li key={i.id} className="stack-s" data-testid="iou-waiting">
              <strong>{i.i_owe ? `${i.friend} says you owe them one` : `${i.friend} says they owe you one`}</strong>
              {i.note && <span className="muted small">{i.note}</span>}
              <div className="button-row start">
                <button className="button small" onClick={() => act(i.id, "accept")}>Accept</button>
                <button className="secondary small" onClick={() => act(i.id, "decline")}>Decline</button>
              </div>
            </li>
          ))}</ul>
        </section>
      )}
      {others.length > 0 && (
        <section className="card" aria-label="IOUs">
          <h2>IOUs</h2>
          <ul className="rows">{others.map((i) => (
            <li key={i.id} className="row-between" data-testid="iou">
              <span><span className="block">{i.i_owe ? `You owe ${i.friend} one` : `${i.friend} owes you one`}</span>
                <span className="muted small">{[statusWords(i.status), i.note].filter(Boolean).join(" · ")}</span></span>
              <span className="button-row">
                {i.status === "open" && !i.i_owe && <button className="secondary small" onClick={() => act(i.id, "settle")}>Got it</button>}
                {i.status === "pending" && <button className="secondary small" onClick={() => act(i.id, "cancel")}>Cancel</button>}
              </span>
            </li>
          ))}</ul>
        </section>
      )}
      {ious.isSuccess && list.length === 0 && <p className="muted">No IOUs yet.</p>}
      {message && <p className="error" role="alert">{message}</p>}
    </div>
  );
}

function NewIou({ onDone }: { onDone: () => void }) {
  const friends = useQuery({ queryKey: ["friends_list"], queryFn: fetchFriends });
  const [friend, setFriend] = useState("");
  const [iOwe, setIOwe] = useState(true);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  async function send() {
    try { await makeIou(friend, iOwe, note.trim() || null); onDone(); } catch (e) { setMessage(serverMessage(e)); }
  }
  return (
    <section className="form stack-s" aria-label="New IOU">
      <label>Friend
        <select value={friend} onChange={(e) => setFriend(e.target.value)}>
          <option value="">Choose</option>
          {(friends.data ?? []).map((f) => <option key={f.username} value={f.username}>{f.username}</option>)}
        </select></label>
      <div className="segmented" role="group" aria-label="Who owes" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <button type="button" className={iOwe ? "on" : ""} aria-pressed={iOwe} onClick={() => setIOwe(true)}>I owe them one</button>
        <button type="button" className={!iOwe ? "on" : ""} aria-pressed={!iOwe} onClick={() => setIOwe(false)}>They owe me one</button>
      </div>
      <input aria-label="Note" placeholder="Note (optional), e.g. for the taxi" maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} />
      <p className="muted tiny">They'll be asked to accept it. A drink means any drink.</p>
      {message && <p className="error" role="alert">{message}</p>}
      <div className="button-row start">
        <button className="primary narrow" disabled={!friend} onClick={send}>Send</button>
        <button className="link" onClick={onDone}>Cancel</button>
      </div>
    </section>
  );
}

/** Save my seat: where you're sitting on your current check-in, for the friends who can see it */
export function SaveSeatPage() {
  return <Gate title="Save my seat">{() => <SaveSeat />}</Gate>;
}

function SaveSeat() {
  const [spot, setSpot] = useState("garden");
  const [seats, setSeats] = useState(0);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const qc = useQueryClient();
  async function save() {
    try {
      await setMySpot(spot, seats, note.trim() || null);
      setMessage(null); toast("Saved: your friends can see it on your check-in.");
      qc.invalidateQueries({ queryKey: ["friends_spots"] });
    } catch (e) { setMessage(serverMessage(e)); }
  }
  return (
    <div className="stack">
      <PageHeader title="Save my seat" back="/friends" backLabel="Friends" />
      <section className="card form stack-s">
        <label>Where are you?
          <select value={spot} onChange={(e) => setSpot(e.target.value)}>{SPOTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
        <label>{seats === 0 ? "Not saving seats" : `Saving ${seats} ${seats === 1 ? "seat" : "seats"}`}
          <input type="range" min={0} max={8} value={seats} aria-label="Seats saved" onChange={(e) => setSeats(Number(e.target.value))} /></label>
        <input aria-label="Note" placeholder="Note (optional), e.g. the table by the window" maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} />
        <p className="muted tiny">Shown on your current check-in, to the friends who can see it.</p>
        <button className="primary" onClick={save}>Save</button>
        {message && <p className="small" role="status">{message}</p>}
      </section>
    </div>
  );
}
