import { isAndroid, isIOS, isStandalone, useInstallPrompt } from "../lib/install";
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
    <li>Open this page in <strong>Safari</strong>.</li>
    <li>Tap <strong>Share</strong> <ShareGlyph /> (at the bottom of the screen; at the top on iPad).</li>
    <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
    <li>Tap <strong>Add</strong>. Pint Trader opens full screen from its icon, like an app.</li>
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
  const mine = isIOS() ? "iphone" : isAndroid() ? "android" : "computer";
  const all = [
    { key: "iphone", title: "On iPhone or iPad", steps: IPHONE },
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
