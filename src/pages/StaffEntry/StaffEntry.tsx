import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { DEMO_LOGIN_PATH, isDemoLoginEnabled } from '../../api/demoLogin';
import {
  dashboardPathForRole,
  fetchSession,
  isSsoEnabled,
  startSignIn,
} from '../../api/sso';
import { AppBlank } from '../../components/AppLoading/AppLoading';
import AuthErrorScreen from '../../components/AuthErrorScreen/AuthErrorScreen';
import SignInRedirect from '../SignInRedirect/SignInRedirect';

type Phase =
  /** Asking the ISMP session, then auth, who is signed in. */
  | { kind: 'checking' }
  /** Signed in: the role's own home is next. */
  | { kind: 'staff'; role: string }
  /** Nothing is going to happen without someone looking at it. */
  | { kind: 'error'; message: string };

/**
 * The staff entry: the address the "Are you staff? Sign in" button and the
 * ISMP card in the GreenHill workspace lead to.
 *
 * It asks the ISMP session first, so someone who is already signed in lands on
 * their own home without a trip to auth. Otherwise auth is asked quietly
 * (`prompt=none`, see `startSignIn`): a browser that is still signed in there
 * comes back with a code, and `/callback` opens the role's home; one that is
 * not comes back with `login_required`, and `/callback` asks again with auth's
 * sign-in page showing, which is the page a member of staff came here for.
 *
 * Nothing here sends anybody to the public page: a visitor who changes their
 * mind uses the browser instead.
 */
export default function StaffEntry() {
  const sso = isSsoEnabled();
  const [phase, setPhase] = useState<Phase>({ kind: 'checking' });

  useEffect(() => {
    if (!sso) return;
    const controller = new AbortController();
    let live = true;
    fetchSession(controller.signal)
      .then(async (session) => {
        if (!live) return;
        if (session.state === 'signed-in') {
          setPhase({ kind: 'staff', role: session.user.role });
          return;
        }
        // Signed out here. `startSignIn` replaces this page with auth's quiet
        // authorize request, so nothing below it runs.
        try {
          await startSignIn({ quiet: true, staff: true });
        } catch (error) {
          if (!live) return;
          setPhase({ kind: 'error', message: (error as Error).message });
        }
      });
    return () => {
      live = false;
      controller.abort();
    };
  }, [sso]);

  if (!sso) {
    // No GreenHill sign-in to ask: this address only exists in the SSO flow.
    return isDemoLoginEnabled() ? (
      <Navigate to={DEMO_LOGIN_PATH} replace />
    ) : (
      <SignInRedirect />
    );
  }

  if (phase.kind === 'staff') {
    return <Navigate to={dashboardPathForRole(phase.role)} replace />;
  }

  if (phase.kind === 'error') {
    return (
      <AuthErrorScreen
        title="We couldn't start the sign-in."
        message={phase.message}
        onRetry={() => window.location.reload()}
      />
    );
  }

  // On the way to auth: nothing to read, nothing to press.
  return <AppBlank />;
}
