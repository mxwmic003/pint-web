import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";

// Who's signed in, shared by every page. Same accounts as the app.
interface AuthState {
  session: Session | null;
  ready: boolean;        // false until we've checked for a saved session
  linkProblem: boolean;  // a sign-up email link was opened in a different browser (the email is still confirmed)
}

const AuthContext = createContext<AuthState>({ session: null, ready: false, linkProblem: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, ready: false, linkProblem: false });

  useEffect(() => {
    // A confirmation link that couldn't be finished here comes back with ?error=... (or a code we can't use)
    const params = new URLSearchParams(window.location.search);
    const linkProblem = params.has("error") || params.has("error_description");

    supabase.auth.getSession().then(({ data }) => {
      setState({ session: data.session, ready: true, linkProblem: linkProblem && !data.session });
      // Tidy the address bar after a sign-up link (keeps the #/page part)
      if (params.has("code") || linkProblem) {
        window.history.replaceState(null, "", window.location.pathname + window.location.hash);
      }
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setState((s) => ({ ...s, session, ready: true, linkProblem: session ? false : s.linkProblem }));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  return useContext(AuthContext);
}

/** Supabase's messages, in plainer words where we know them */
export function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "That email and password don't match an account.";
  if (m.includes("email not confirmed")) return "Please confirm your email first: open the link we sent you, then sign in.";
  if (m.includes("already registered")) return "There's already an account with that email. Sign in instead.";
  if (m.includes("captcha")) return "The \"are you human?\" check didn't go through. Please try again.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many tries just now. Please wait a few minutes and try again.";
  if (m.includes("email address") && m.includes("invalid")) return "That email address doesn't look right. Check it and try again.";
  if (m.includes("password")) return message;
  return "Something went wrong. Please try again.";
}
