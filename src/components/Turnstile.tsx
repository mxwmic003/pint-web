import { useEffect, useRef, useState } from "react";
import { mountTurnstile } from "../lib/turnstile";
import { report } from "../lib/monitoring";
import { useResolvedTheme } from "../lib/theme";

export type CheckState = "loading" | "done" | "failed";

/** The "are you human?" check. `resetKey` changes after each attempt, because a token can only be used once. */
export function Turnstile({ onToken, resetKey }: { onToken: (token: string | null, state: CheckState) => void; resetKey: number }) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<{ reset: () => void; remove: () => void } | null>(null);
  const [failed, setFailed] = useState(false);
  const tokenCallback = useRef(onToken);
  tokenCallback.current = onToken;
  const theme = useResolvedTheme();

  useEffect(() => {
    let cancelled = false;
    const host = box.current;
    if (!host) return;
    // Each start gets its own spot: Cloudflare refuses a second check in the same spot (React starts things twice
    // in development, which is why the box never appeared on localhost before)
    const spot = document.createElement("div");
    host.appendChild(spot);
    setFailed(false);
    tokenCallback.current(null, "loading");
    mountTurnstile(spot, (t) => {
      tokenCallback.current(t, t ? "done" : "loading");
    }, theme, () => {
      if (!cancelled) setFailed(true);
      tokenCallback.current(null, "failed");
    })
      .then((w) => {
        if (cancelled) w.remove();
        else widget.current = w;
      })
      .catch((error) => {
        if (cancelled) return;
        setFailed(true);
        tokenCallback.current(null, "failed");
        report(error, "turnstile");
      });
    return () => {
      cancelled = true;
      widget.current?.remove();
      widget.current = null;
      spot.remove();
    };
  }, [theme]);

  useEffect(() => {
    if (resetKey > 0 && widget.current) {
      tokenCallback.current(null, "loading");
      widget.current.reset();
    }
  }, [resetKey]);

  return (
    <div className="turnstile">
      <div ref={box} />
      {failed && <p className="muted small">The "are you human?" check didn't load. You can still carry on.</p>}
    </div>
  );
}
