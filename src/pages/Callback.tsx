import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  consumeReturnPath,
  endSession,
  finishSignIn,
  signInFailure,
  startSignIn,
} from "../api/sso";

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
      if (failure.kind === "retry") {
        // Nobody was signed in at auth: ask again, this time with the sign-in
        // page. `signInFailure` answers "retry" only after a quiet attempt, so
        // this cannot bounce between the two applications.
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
      .then((user) =>
        navigate(consumeReturnPath(user.role), { replace: true })
      )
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
      <div role="alert" style={{ padding: 24 }}>
        <p>{denied}</p>
        <button onClick={switchAccount}>Sign in with a different account</button>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" style={{ padding: 24 }}>
        <p>{error}</p>
        <button onClick={() => void startSignIn().catch(() => undefined)}>
          Try again
        </button>
      </div>
    );
  }

  return <div role="status" aria-label="Signing you in" style={{ padding: 24 }}>Signing you in…</div>;
}