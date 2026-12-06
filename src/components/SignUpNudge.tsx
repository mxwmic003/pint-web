import { Link } from "react-router";

/** For guests where an account is needed: the reason, and a button straight to Create account on Me (the app's SignUpNudge) */
export function SignUpNudge({ text, className = "" }: { text: string; className?: string }) {
  return (
    <div className={`stack-tight ${className}`}>
      <p className="muted small">{text}</p>
      <Link className="button small" to="/account?create=1" data-testid="sign-up-nudge">Sign up or sign in</Link>
    </div>
  );
}
