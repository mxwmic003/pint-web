// The toast stack (see src/lib/toast.ts). Rendered once, on <body>, above sheets and the tab bar.
// Closed: the newest in front, older ones peek out above it, a little smaller. Open (pointer on it, keyboard focus in
// it, or a tap): they spread out in a column. Reduce Motion: no sliding or scaling, a 150 ms crossfade.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { dismissToast, removeToast, toast, TOAST_MS, useToasts, useToastSaid, type Toast } from "../lib/toast";
import { IS_TEST_PROJECT } from "../config";
import { MOTION } from "../lib/motion";

// test builds only: e2e/toast.spec.ts stacks toasts without a screen to make each one
if (IS_TEST_PROJECT && typeof window !== "undefined") (window as unknown as { __toast: typeof toast }).__toast = toast;

const GAP = 8;     // between toasts when open
const PEEK = 10;   // how far each older toast shows above the one in front when closed

export function Toaster() {
  const all = useToasts();
  const said = useToastSaid();
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [tapped, setTapped] = useState(false);
  const open = hover || focus || tapped;
  const heights = useRef(new Map<number, number>());
  const [, measured] = useState(0);

  // timers: each toast has its own time left, paused while the stack is open
  const left = useRef(new Map<number, number>());
  useEffect(() => {
    if (open) return;
    const started = Date.now();
    const timers = all.filter((t) => !t.leaving).map((t) => {
      const ms = left.current.get(t.id) ?? t.ms ?? TOAST_MS;
      return { id: t.id, ms, timer: window.setTimeout(() => dismissToast(t.id), ms) };
    });
    return () => timers.forEach(({ id, ms, timer }) => {
      window.clearTimeout(timer);
      left.current.set(id, Math.max(1500, ms - (Date.now() - started)));   // back from open: at least 1.5 s more
    });
  }, [all, open]);

  // gone ones fade out, then leave the page
  useEffect(() => {
    const going = all.filter((t) => t.leaving);
    const timers = going.map((t) => window.setTimeout(() => { removeToast(t.id); left.current.delete(t.id); heights.current.delete(t.id); }, MOTION.exit));
    return () => timers.forEach((x) => window.clearTimeout(x));
  }, [all]);

  // the stack closes again when the last toast goes
  useEffect(() => { if (!all.some((t) => !t.leaving)) { setTapped(false); setHover(false); setFocus(false); } }, [all]);

  // newest first, for the positions
  const order = [...all].reverse();
  let y = 0;
  const placed = order.map((t, i) => {
    const h = heights.current.get(t.id) ?? 48;
    const at = open ? y : 0;
    if (!t.leaving) y += h + GAP;
    const depth = order.slice(0, i).filter((x) => !x.leaving).length;
    return { t, at, depth };
  });

  return createPortal(
    <>
      <p className="visually-hidden" aria-live="polite" data-testid="toast-said">{said}</p>
      {all.length > 0 && (
        <section className="toasts" aria-label="Notifications" data-open={open ? "1" : undefined} data-testid="toasts"
          style={{ height: open ? y : (heights.current.get(order.find((t) => !t.leaving)?.id ?? -1) ?? 48) }}
          onPointerEnter={(e) => { if (e.pointerType === "mouse") setHover(true); }}
          onPointerLeave={(e) => { if (e.pointerType === "mouse") setHover(false); }}
          onFocus={() => setFocus(true)}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocus(false); }}
          onClick={(e) => { if (!(e.target as HTMLElement).closest("button")) setTapped((v) => !v); }}>
          {placed.map(({ t, at, depth }) => (
            <ToastCard key={t.id} t={t} at={at} depth={depth} open={open}
              onHeight={(h) => { if (heights.current.get(t.id) !== h) { heights.current.set(t.id, h); measured((n) => n + 1); } }} />
          ))}
        </section>
      )}
    </>,
    document.body,
  );
}

function ToastCard({ t, at, depth, open, onHeight }: { t: Toast; at: number; depth: number; open: boolean; onHeight: (h: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [entered, setEntered] = useState(false);
  useLayoutEffect(() => { if (ref.current) onHeight(ref.current.offsetHeight); });
  useEffect(() => { const f = requestAnimationFrame(() => setEntered(true)); return () => cancelAnimationFrame(f); }, []);
  const [busy, setBusy] = useState(false);
  const hidden = !open && depth >= 3;
  const style = {
    "--toast-y": open ? `${-at}px` : `${-depth * PEEK}px`,
    "--toast-scale": open ? 1 : 1 - depth * 0.05,
    zIndex: 10 - depth,
  } as React.CSSProperties;
  return (
    <div ref={ref} className="toast-card" style={style} data-testid={t.testid ?? "toast"}
      data-state={t.leaving ? "leaving" : entered ? "in" : "entering"} data-depth={depth}
      aria-hidden={(!open && depth > 0) || t.leaving ? true : undefined} inert={(!open && depth > 0) || t.leaving || hidden ? true : undefined}>
      <span className="toast-text">{t.text}{t.action ? " ·" : ""}</span>
      {t.action && (
        <button type="button" className="link toast-action" disabled={busy}
          onClick={async () => { setBusy(true); try { await t.action!.run(); } finally { setBusy(false); dismissToast(t.id); } }}>
          {t.action.label}
        </button>
      )}
    </div>
  );
}
