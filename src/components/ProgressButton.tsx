import { useCallback, useEffect, useRef, useState, type ButtonHTMLAttributes } from "react";

// Button → progress → tick (Enzula Design Standard §5.1 #6; design batch 1, 24 Dec): the tapped button keeps its size,
// fills with a progress bar while the work runs, then becomes a tick drawn in (§5.1 #18) and goes back to itself.
// The words change too ("Sending…", "Sent"), and screen readers hear them. Reduce Motion: no fill or draw, the
// three states simply crossfade (--motion-fade). On an error it goes straight back, and the page shows the message.

export type Progress = "idle" | "working" | "done";

/** Runs the work and moves the button through its states; the tick stays for 1.6 s */
export function useProgress() {
  const [state, setState] = useState<Progress>("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const run = useCallback(async <T,>(work: () => Promise<T>): Promise<T | undefined> => {
    window.clearTimeout(timer.current);
    setState("working");
    try {
      const out = await work();
      setState("done");
      timer.current = window.setTimeout(() => setState("idle"), 1600);
      return out;
    } catch (e) {
      setState("idle");
      throw e;
    }
  }, []);
  return { state, run, setState };
}

export function ProgressButton({ state, label, working, done, className = "primary", disabled, ...rest }: {
  state: Progress; label: string; working: string; done: string;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const text = state === "working" ? working : state === "done" ? done : label;
  return (
    <button {...rest} className={`progress-button ${className}`} data-state={state} disabled={disabled || state !== "idle"} aria-live="polite">
      <span className="pb-fill" aria-hidden="true" />
      <span className="pb-label" key={state}>
        {state === "done" && (
          <svg className="pb-tick" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8 12.4l2.7 2.7L16 9.6" /></svg>
        )}
        {text}
      </span>
    </button>
  );
}

/** The same states without a button, for work started elsewhere (a photo picked with the file chooser) */
export function ProgressBar({ state, working, done }: { state: Progress; working: string; done: string }) {
  if (state === "idle") return null;
  return (
    <div className="progress-button secondary-button as-bar" data-state={state} role="status" aria-live="polite">
      <span className="pb-fill" aria-hidden="true" />
      <span className="pb-label" key={state}>
        {state === "done" && <svg className="pb-tick" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8 12.4l2.7 2.7L16 9.6" /></svg>}
        {state === "working" ? working : done}
      </span>
    </div>
  );
}
