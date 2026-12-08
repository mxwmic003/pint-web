import { PourLoader } from "./k/PourLoader";
import { lazy, Suspense, useEffect, useState } from "react";
import { KAskIcon } from "./k/KIcons";

const AskPanel = lazy(() => import("../pages/AskPage").then((m) => ({ default: m.AskPanel })));

/** A floating Ask button, bottom right above the tab bar (like a chat app's AI button), opening Ask in a sheet.
 *  The page gets extra space at the bottom (has-bubble) so it never covers content; no motion if reduced motion is on. */
export function AskBubble() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);
  return (
    <>
      <button type="button" className="ask-bubble" aria-label="Ask Pint Trader" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <KAskIcon />
      </button>
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet ask-sheet" role="dialog" aria-label="Ask" onClick={(e) => e.stopPropagation()}>
            <div className="row-between sheet-head"><h2>Ask</h2><button className="link" onClick={() => setOpen(false)}>Done</button></div>
            <div className="sheet-body"><Suspense fallback={<PourLoader label="Loading…" />}><AskPanel autoFocus /></Suspense></div>
          </div>
        </div>
      )}
    </>
  );
}
