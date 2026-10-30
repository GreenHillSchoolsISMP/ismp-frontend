import { useEffect } from 'react';
import {
  AUTH_LOGIN_MISSING_MESSAGE,
  authLoginUrl,
  goToSignIn,
} from '../../utils/authLogin';
import './SignInRedirect.css';

/**
 * Root route. Visitors belong in the auth front end, so send them there as soon
 * as the page mounts. When the address was not configured for this deployment,
 * say so instead of showing a blank screen.
 */
export default function SignInRedirect() {
  const url = authLoginUrl();

  useEffect(() => {
    if (url) goToSignIn(url);
  }, [url]);

  if (!url) {
    return (
      <main className="signin-redirect">
        <div className="signin-redirect__card" role="alert">
          <h1 className="signin-redirect__title">Sign in unavailable</h1>
          <p className="signin-redirect__text">{AUTH_LOGIN_MISSING_MESSAGE}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="signin-redirect" role="status" aria-live="polite">
      <p className="signin-redirect__text">Taking you to sign in…</p>
    </main>
  );
}
