import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppBlank } from "../components/AppLoading/AppLoading";
import AuthErrorScreen from "../components/AuthErrorScreen/AuthErrorScreen";
import { warmLanding } from "../routePreload";
import {
  consumeReturnPath,
  endSession,
  finishSignIn,
  signInFailure,
  startSignIn,
} from "../api/sso";

/** Longest reason shown under the heading before it stops being short. */
const MAX_REASON_LENGTH = 160;

/** Auth descriptions can be a paragraph; this keeps the screen readable. */
function shortReason(message: string): string {
  const tidy = message.replace(/\s+/g, " ").trim();
  return tidy.length > MAX_REASON_LENGTH
    ? `${tidy.slice(0, MAX_REASON_LENGTH - 1)}…`
    : tidy;
}

/**
 * Auth sends the browser here with ?code=...&state=... after sign-in, or with
 * ?error=... when it could not finish. The ISMP backend swaps the code and keeps
 * the tokens, so nothing arrives here that this page has to store.
 */
export default function Callback() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [denied, setDenied] = useState<string | null>(null);
  // React may run effects twice in development. A code can only be used once,
  // so this makes sure we swap it a single time.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const state = params.get("state");
    const authError = params.get("error");
    const description = params.get("error_description") || "";
    window.history.replaceState({}, document.title, window.location.pathname);

    if (authError) {
      const failure = signInFailure(authError, description);
      if (failure.kind === "workspace") {
        // Nobody is signed in at auth. Signing in happens in the workspace, so
        // the browser leaves for it: no authorize page is ever shown from here,
        // and `signInFailure` answers this only once per tab.
        window.location.replace(failure.url);
        return;
      }
      if (failure.kind === "authorize") {
        // The staff entry's quiet ask found nobody signed in at auth, and staff
        // signing in means auth's sign-in page. Asking again with `prompt`
        // left out shows it; `signInFailure` answers this only once per tab.
        void startSignIn().catch((e: Error) => setError(e.message));
        return;
      }
      if (failure.kind === "no-access") {
        setDenied(failure.message);
        return;
      }
      setError(failure.message);
      return;
    }

    if (!code || !state) {
      setError("Sign-in was not completed. Please try again.");
      return;
    }

    finishSignIn(code, state)
      .then((user) => {
        const path = consumeReturnPath(user.role);
        // Both are known here, so the page's code starts downloading now rather
        // than after the router mounts it.
        warmLanding(path, user.role);
        navigate(path, { replace: true });
      })
      .catch((e: Error) => setError(e.message));
  }, [navigate]);

  if (denied) {
    // Signing in again would only return the same refusal, so the way out is to
    // sign out at auth first and then start over with another account.
    const switchAccount = () => {
      setDenied(null);
      endSession()
        .then((url) => window.location.replace(url))
        .catch((e: Error) => setError(e.message));
    };
    return (
      <AuthErrorScreen
        title="We couldn't sign you in."
        message={shortReason(denied)}
        onRetry={switchAccount}
        retryLabel="Sign in with a different account"
      />
    );
  }

  if (error) {
    return (
      <AuthErrorScreen
        title="We couldn't sign you in."
        message={shortReason(error)}
        onRetry={() => void startSignIn().catch(() => undefined)}
      />
    );
  }

  // Still swapping the code for a session: nothing to read, nothing to press.
  return <AppBlank />;
}