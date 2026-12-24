import { useState } from "react";
import { Link, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  categoryLabel, deleteComment, fetchComments, fetchNewsFeed, postComment, reportComment, serverMessage, setCheer, type NewsItem,
} from "../lib/sim";
import { useAuth } from "../lib/auth";
import { report } from "../lib/monitoring";
import { Ago, Card, PageHeader } from "../components/PageHeader";
import { useCity } from "../lib/city";
import { SkeletonCard } from "../components/Skeleton";
import { toast } from "../lib/toast";

const DISCLAIMER = "Practice market news is made up to move the practice market. It isn't real news.";

/** Cheer, comment count and share, under each story */
function StoryActions({ item, showComments = true }: { item: NewsItem; showComments?: boolean }) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const [shown, setShown] = useState({ cheers: item.cheers, mine: item.cheered_by_me });
  const [note, setNote] = useState<string | null>(null);

  async function cheer() {
    if (!session) { setNote("Sign in on the Me tab to cheer."); return; }
    const on = !shown.mine;
    setShown({ cheers: shown.cheers + (on ? 1 : -1), mine: on }); // straight away; the server has the final say
    try {
      const result = await setCheer(item.id, on);
      const row = Array.isArray(result) ? result[0] : result;
      if (row) setShown({ cheers: row.cheers, mine: row.cheered_by_me });
      queryClient.invalidateQueries({ queryKey: ["news"] });
    } catch (e) {
      setShown({ cheers: item.cheers, mine: item.cheered_by_me });
      setNote(serverMessage(e));
    }
  }

  async function share() {
    const text = `${item.headline} (Pint Trader practice market) ${item.effect < 0 ? "▼ prices falling" : "▲ prices rising"}`;
    const url = `${location.origin}${location.pathname}#/market/news/${item.id}`;
    try {
      if (navigator.share) await navigator.share({ text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); setNote(null); toast("Copied to share."); }
    } catch { /* cancelled */ }
  }

  return (
    <div className="actions">
      <button className={`action ${shown.mine ? "on" : ""}`} aria-pressed={shown.mine} onClick={cheer}>👏 {shown.cheers}</button>
      {showComments && <Link className="action" to={`/market/news/${item.id}`}>💬 {item.comments} {item.comments === 1 ? "comment" : "comments"}</Link>}
      <button className="action" onClick={share}>Share</button>
      {note && <span className="muted small">{note}</span>}
    </div>
  );
}

function StoryHead({ item }: { item: NewsItem }) {
  return (
    <>
      <div className="row-between small">
        <span className="label-accent tiny">{categoryLabel(item.category).toUpperCase()}{item.drink_name ? ` · ${item.drink_name.toUpperCase()}` : ""}</span>
        {item.is_live ? <span className="tag">LIVE</span> : <span className="muted"><Ago iso={item.starts_at} /></span>}
      </div>
      <h3 className="headline">{item.headline}</h3>
      <p className={`small strong ${item.effect < 0 ? "down" : "up"}`}>{item.effect < 0 ? "▼ Prices falling" : "▲ Prices rising"}{item.is_live ? " while it lasts" : ""}</p>
    </>
  );
}

// The news feed (the app's NewsFeedView)
export function NewsPage() {
  const { city } = useCity();
  const { data: items = [], isPending } = useQuery({ queryKey: ["news", city.id, 40], queryFn: () => fetchNewsFeed(city, 40), refetchInterval: 30_000 });
  return (
    <div className="stack">
      <PageHeader title="Market news" back="/market" backLabel="Market" />
      {isPending && <SkeletonCard cards={3} lines={2} label="Loading the news…" />}
      {!isPending && items.length === 0 && <p className="muted">No news here yet. Stories break every 40 minutes or so.</p>}
      {items.map((item) => (
        <section key={item.id} className="card">
          <Link to={`/market/news/${item.id}`} className="plain"><StoryHead item={item} /></Link>
          <StoryActions item={item} />
        </section>
      ))}
      <p className="muted small note">ⓘ {DISCLAIMER}</p>
    </div>
  );
}

// One story and its comments
export function StoryPage() {
  const { city } = useCity();
  const id = Number(useParams().id);
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const feed = useQuery({ queryKey: ["news", city.id, 40], queryFn: () => fetchNewsFeed(city, 40), refetchInterval: 30_000 });
  const comments = useQuery({ queryKey: ["comments", id], queryFn: () => fetchComments(id), refetchInterval: 15_000, enabled: Number.isFinite(id) });
  const item = feed.data?.find((n) => n.id === id);
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<number | null>(null);
  const [reporting, setReporting] = useState<number | null>(null);

  const reload = () => {
    queryClient.invalidateQueries({ queryKey: ["comments", id] });
    queryClient.invalidateQueries({ queryKey: ["news"] });
  };

  async function post() {
    setPosting(true);
    setMessage(null);
    try {
      await postComment(id, draft.trim());
      setDraft("");
      reload();
    } catch (e) {
      const text = serverMessage(e);
      if (text.startsWith("Something went wrong")) report(e, "news");
      setMessage(text);
    } finally { setPosting(false); }
  }

  async function remove(commentId: number) {
    setToDelete(null);
    try {
      setMessage((await deleteComment(commentId)) ? "Your comment is deleted." : "That comment was already gone.");
      reload();
    } catch (e) { setMessage(serverMessage(e)); }
  }

  async function sendReport(commentId: number) {
    setReporting(null);
    try {
      await reportComment(commentId);
      setMessage("Thanks, we'll take a look. 3 reports hide a comment.");
      reload();
    } catch (e) { setMessage(serverMessage(e)); }
  }

  return (
    <div className="stack">
      <PageHeader title="Story" back="/market/news" backLabel="News" />
      {item ? (
        <section className="card"><StoryHead item={item} /><StoryActions item={item} showComments={false} /></section>
      ) : feed.isPending ? <SkeletonCard lines={4} /> : <p className="muted">This story isn't in the latest news any more.</p>}

      <Card title="Comments">
        {(comments.data ?? []).length === 0 && !comments.isPending && <p className="muted">No comments yet. Say what you think this does to prices.</p>}
        <ul className="comments">
          {(comments.data ?? []).map((c) => (
            <li key={c.id}>
              <div className="row-between small"><strong>{c.display_name}{c.is_mine ? " (you)" : ""}</strong><span className="muted"><Ago iso={c.created_at} /></span></div>
              <p className="comment-body">{c.body}</p>
              {c.is_mine ? (
                toDelete === c.id ? (
                  <div className="confirm">
                    <span className="small">Delete your comment? It's gone for everyone. This can't be undone.</span>
                    <button className="link danger-text" onClick={() => remove(c.id)}>Delete</button>
                    <button className="link" onClick={() => setToDelete(null)}>Cancel</button>
                  </div>
                ) : <button className="link small danger-text" onClick={() => setToDelete(c.id)}>Delete my comment</button>
              ) : session && (
                reporting === c.id ? (
                  <div className="confirm">
                    <span className="small">Report this comment?</span>
                    <button className="link danger-text" onClick={() => sendReport(c.id)}>Report</button>
                    <button className="link" onClick={() => setReporting(null)}>Cancel</button>
                  </div>
                ) : <button className="link small muted-link" onClick={() => setReporting(c.id)}>Report</button>
              )}
            </li>
          ))}
        </ul>
        {message && <p className="muted small" role="status">{message}</p>}
        {session ? (
          <div className="form">
            <textarea aria-label="Add a comment" placeholder="Add a comment" rows={2} maxLength={500} value={draft} onChange={(e) => setDraft(e.target.value)} />
            <button className="primary" disabled={posting || draft.trim().length === 0} onClick={post}>{posting ? "Posting…" : "Post"}</button>
            <p className="muted tiny">Comments show your leaderboard name, or "Anonymous trader". No links or phone numbers.</p>
          </div>
        ) : (
          <p className="small"><Link to="/account">Sign in</Link> to comment.</p>
        )}
      </Card>
      <p className="muted small note">ⓘ {DISCLAIMER}</p>
    </div>
  );
}
