import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { clearAccessToken, finishSignIn, startSignIn } from "../api/sso";

/** Auth sends the browser here with ?code=...&state=... after sign-in. */
export default function Callback() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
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
    window.history.replaceState({}, document.title, window.location.pathname);

    if (authError || !code || !state) {
      clearAccessToken();
      setError("Sign-in was not completed. Please try again.");
      return;
    }

    finishSignIn(code, state)
      .then(() => navigate("/staff", { replace: true }))
      .catch((e: Error) => {
        clearAccessToken();
        setError(e.message);
      });
  }, [navigate]);

  if (error) {
    return (
      <div role="alert" style={{ padding: 24 }}>
        <p>{error}</p>
        <button onClick={() => void startSignIn()}>Try again</button>
      </div>
    );
  }

  return <div role="status" aria-label="Signing you in" style={{ padding: 24 }}>Signing you in…</div>;
}