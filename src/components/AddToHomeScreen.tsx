import { browserKind, isStandalone, useInstallPrompt } from "../lib/install";
import { Card } from "./PageHeader";

// Account > Add to Home Screen: always there (the hint at the top only shows once). Your device's steps come first.
const ShareGlyph = () => (
  <svg className="inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-label="Share icon">
    <path d="M12 3v12M8 7l4-4 4 4" /><path d="M7 10H5.5v10.5h13V10H17" />
  </svg>
);

const IPHONE = (
  <ol className="steps" data-testid="iphone-steps">
    <li>Tap <strong>Share</strong> <ShareGlyph />. It's at the bottom of the screen; on iOS 26, tap <strong>···</strong> first, then <strong>Share</strong>. On iPad it's at the top.</li>
    <li>Scroll down and tap <strong>Add to Home Screen</strong> (tap <strong>More</strong> if you don't see it).</li>
    <li>Leave <strong>Open as Web App</strong> on, then tap <strong>Add</strong>. Pint Trader opens full screen from its icon.</li>
  </ol>
);
const IPHONE_CHROME = (
  <ol className="steps" data-testid="iphone-steps">
    <li>Tap <strong>Share</strong> <ShareGlyph /> at the top right, next to the address.</li>
    <li>Tap <strong>Add to Home Screen</strong> (scroll down, or tap <strong>More</strong>), then <strong>Add</strong>.</li>
    <li>If you don't see it, open this page in <strong>Safari</strong> and follow the Safari steps.</li>
  </ol>
);
const IPHONE_OTHER = (
  <ol className="steps" data-testid="iphone-steps">
    <li>This browser can't add websites to the Home Screen. Copy the address and open it in <strong>Safari</strong>.</li>
    <li>Then tap <strong>Share</strong> <ShareGlyph /> and <strong>Add to Home Screen</strong>.</li>
  </ol>
);
const IN_APP = (
  <ol className="steps" data-testid="in-app-steps">
    <li>You've opened this inside another app (like WhatsApp or Instagram), which can't add it to your Home Screen.</li>
    <li>Tap <strong>···</strong> or the compass icon, then <strong>Open in Safari</strong> (or <strong>Open in browser</strong> on Android).</li>
    <li>Then follow the steps for your phone below.</li>
  </ol>
);
const ANDROID = (
  <ol className="steps">
    <li>Open this page in <strong>Chrome</strong>.</li>
    <li>Tap the <strong>⋮</strong> menu, then <strong>Add to Home screen</strong> (or <strong>Install app</strong>).</li>
    <li>Tap <strong>Install</strong> or <strong>Add</strong>.</li>
  </ol>
);
const COMPUTER = (
  <ol className="steps">
    <li><strong>Chrome or Edge:</strong> click the install icon at the right of the address bar, then <strong>Install</strong>.</li>
    <li><strong>Safari on a Mac:</strong> <strong>File</strong>, then <strong>Add to Dock</strong>.</li>
  </ol>
);

export function AddToHomeScreen() {
  const prompt = useInstallPrompt();
  if (isStandalone()) {
    return (
      <Card title="Add to Home Screen">
        <p className="good strong">✓ You're using Pint Trader from your Home Screen.</p>
      </Card>
    );
  }
  const kind = browserKind();
  const iphoneSteps = kind === "ios-chrome" ? IPHONE_CHROME : kind === "ios-other" ? IPHONE_OTHER : IPHONE;
  const mine = kind.startsWith("ios") ? "iphone" : kind === "android" ? "android" : kind === "in-app" ? "in-app" : "computer";
  const all = [
    ...(kind === "in-app" ? [{ key: "in-app", title: "First: open it in your browser", steps: IN_APP }] : []),
    { key: "iphone", title: kind === "ios-chrome" ? "On iPhone (Chrome)" : "On iPhone or iPad", steps: iphoneSteps },
    { key: "android", title: "On Android", steps: ANDROID },
    { key: "computer", title: "On a computer", steps: COMPUTER },
  ].sort((a, b) => (a.key === mine ? -1 : b.key === mine ? 1 : 0));

  return (
    <Card title="Add to Home Screen" subtitle="Open Pint Trader from an icon, full screen, like an app.">
      {prompt && <button className="primary" onClick={() => prompt.prompt()}>Add to Home Screen</button>}
      {all.map((d, i) => (
        <details key={d.key} className="explain" open={i === 0}>
          <summary>{d.title}</summary>
          {d.steps}
        </details>
      ))}
    </Card>
  );
}
