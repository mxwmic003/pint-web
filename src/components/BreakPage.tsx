import type { ReactNode } from "react";
import { useServerUp } from "../lib/serverUp";
import { Pint } from "./k/PourLoader";

/** Shown when Pint Trader's server can't be reached (two failed checks in a row); comes back by itself */
export function BreakPage({ retry, checking }: { retry: () => void; checking: boolean }) {
  return (
    <div className="break-page" role="main" data-testid="break-page">
      <div className="break-glass" aria-hidden="true"><Pint size={88} once outline="#fff" /></div>
      <h1>Pint Trader is taking a short break</h1>
      <p>We'll be back soon. Nothing you saved is lost.</p>
      <button type="button" className="primary narrow" onClick={retry} disabled={checking}>{checking ? "Checking…" : "Try again"}</button>
      <p className="muted small" aria-live="polite">This page checks again by itself every 30 seconds.</p>
    </div>
  );
}

/** The whole site, or the break page while the server can't be reached */
export function ServerGate({ children }: { children: ReactNode }) {
  const { up, retry, checking } = useServerUp();
  if (!up) return <BreakPage retry={retry} checking={checking} />;
  return <>{children}</>;
}
