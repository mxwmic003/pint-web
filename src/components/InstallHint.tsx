import { useState } from "react";
import { browserKind, isStandalone, useInstallPrompt } from "../lib/install";

// A one-time "Add to home screen" hint at the top, until dismissed. The steps stay in Account > Add to Home Screen.
const KEY = "installHintDismissed";
function dismissedBefore(): boolean {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}

export function InstallHint() {
  const prompt = useInstallPrompt();
  const [hidden, setHidden] = useState(dismissedBefore);
  const kind = browserKind();
  const ios = kind.startsWith("ios") || kind === "in-app";

  if (hidden || isStandalone() || (!ios && !prompt)) return null;

  function dismiss() {
    setHidden(true);
    try { localStorage.setItem(KEY, "1"); } catch { /* fine */ }
  }

  return (
    <aside className="install" aria-label="Add to home screen">
      <span>
        {ios
          ? kind === "in-app"
            ? <>To add Pint Trader to your home screen, open this page in <strong>Safari</strong> (or your browser) first. Steps in Me, Settings.</>
            : <>Add Pint Trader to your home screen: tap <strong>Share</strong>{kind === "ios-safari" ? <> (or <strong>···</strong> then Share)</> : null}, then <strong>Add to Home Screen</strong>. The steps are in Me, Settings.</>
          : <>Add Pint Trader to your home screen to open it like an app.</>}
      </span>
      {prompt && <button className="secondary" onClick={() => prompt.prompt().then(dismiss)}>Add</button>}
      <button className="link" onClick={dismiss} aria-label="Dismiss">Not now</button>
    </aside>
  );
}
