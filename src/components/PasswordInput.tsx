import { useState } from "react";

// A password box with a show/hide (eye) button, for every password on the web: sign in, create account, set a new
// password. Hidden by default; the button sits outside the label, so the box keeps its own name for screen readers.
export function PasswordInput({ label, value, onChange, autoComplete }: {
  label: string; value: string; onChange: (v: string) => void; autoComplete: "current-password" | "new-password";
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="password-field">
      <label>
        {label}
        <input type={shown ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete}
          autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      </label>
      <button type="button" className="eye" aria-label={shown ? "Hide password" : "Show password"} aria-pressed={shown}
        title={shown ? "Hide password" : "Show password"} onClick={() => setShown(!shown)}>
        {shown ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 4.5 10 6-.5.8-1.7 2.4-3.4 3.8M6.4 7.6C4.4 9 3 10.9 2 12c1 1.5 5 6 10 6 1.5 0 2.9-.4 4.1-1" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
          </svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M2 12c1-1.5 5-6 10-6s9 4.5 10 6c-1 1.5-5 6-10 6S3 13.5 2 12z" /><circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}
