import { useEffect, useState } from "react";

// "Add to home screen", so the site opens full screen like an app. Shown once until dismissed.
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

const KEY = "installHintDismissed";
function dismissedBefore(): boolean {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}

export function InstallHint() {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(dismissedBefore);

  const standalone =
    window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPromptEvent); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (hidden || standalone || (!isIOS && !prompt)) return null;

  function dismiss() {
    setHidden(true);
    try { localStorage.setItem(KEY, "1"); } catch { /* fine */ }
  }

  return (
    <aside className="install" aria-label="Add to home screen">
      <span>
        {isIOS
          ? <>Add Pint Trader to your home screen: tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.</>
          : <>Add Pint Trader to your home screen to open it like an app.</>}
      </span>
      {prompt && <button className="secondary" onClick={() => prompt.prompt().then(dismiss)}>Add</button>}
      <button className="link" onClick={dismiss} aria-label="Dismiss">Not now</button>
    </aside>
  );
}
