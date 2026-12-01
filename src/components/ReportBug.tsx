import { useState } from "react";
import { canSendFeedback, sendFeedback } from "../lib/monitoring";
import { Card } from "./PageHeader";

// "Report a bug": goes to our error reports (Sentry) with the page it came from. No email or account id is sent.
export function ReportBug() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  if (!canSendFeedback()) return null;

  async function send() {
    setState("sending");
    try {
      await sendFeedback(text.trim());
      setState("sent");
      setText("");
    } catch {
      setState("failed");
    }
  }

  return (
    <Card title="Report a bug">
      {!open ? (
        <button className="link" onClick={() => { setOpen(true); setState("idle"); }}>Something not working? Tell us</button>
      ) : state === "sent" ? (
        <p className="good small">Thanks, it's on its way. We read every report.</p>
      ) : (
        <div className="form">
          <textarea aria-label="What went wrong?" placeholder="What went wrong, and what were you doing?" rows={4} maxLength={2000}
            value={text} onChange={(e) => setText(e.target.value)} />
          <p className="muted small">We send your message and the page you're on. Not your email, name or account. Please don't include personal details.</p>
          <button className="primary" disabled={text.trim().length < 5 || state === "sending"} onClick={send}>
            {state === "sending" ? "Sending…" : "Send"}
          </button>
          {state === "failed" && <p className="error">It didn't send. Please try again in a moment.</p>}
        </div>
      )}
    </Card>
  );
}
