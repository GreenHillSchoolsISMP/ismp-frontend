import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '../../api/queryClient';
import { DEMO_LOGIN_PATH, isDemoLoginEnabled } from '../../api/demoLogin';
import {
  dashboardPathForRole,
  fetchSession,
  isSsoEnabled,
  leaveForWorkspace,
  signedOutWorkspaceUrl,
  type SsoUser,
} from '../../api/sso';
import { AppBlank } from '../../components/AppLoading/AppLoading';
import { hasSignedInBefore } from '../../utils/returningUser';
import PublicReport from '../PublicReport/PublicReport';
import SignInRedirect from '../SignInRedirect/SignInRedirect';

/**
 * The root path: the public page for a visitor, the role's home for staff.
 *
 * The only question asked here is the ISMP session cookie, straight from
 * `/api/v1/auth/session/`. Auth is never visited from this path by itself: a
 * visitor who is not signed in sees the public page at once, and signing in
 * belongs to the "Are you staff? Sign in" button, which leads to `/signin`.
 *
 * A browser that signed in here before waits on a plain page for that one
 * answer, so staff do not see the public page flash past on their way to their
 * own home. Everyone else is shown the page immediately.
 *
 * The one exception is someone who has just signed out: auth brings the browser
 * back to this address, and from here they go to the GreenHill workspace, the
 * page that lists every system, instead of landing on the public page.
 */
export default function PublicHome() {
  const sso = isSsoEnabled();
  const [staff, setStaff] = useState<SsoUser | null>(null);
  const [checking, setChecking] = useState(sso && hasSignedInBefore());
  const [workspaceUrl] = useState(() => (sso ? signedOutWorkspaceUrl() : ''));

  useEffect(() => {
    if (workspaceUrl) leaveForWorkspace(workspaceUrl);
  }, [workspaceUrl]);

  useEffect(() => {
    if (!sso || workspaceUrl) return;
    const controller = new AbortController();
    let live = true;
    fetchSession(controller.signal)
      .then((session) => {
        if (!live) return;
        if (session.state === 'signed-in') setStaff(session.user);
      })
      .finally(() => {
        if (live) setChecking(false);
      });
    return () => {
      live = false;
      controller.abort();
    };
  }, [sso, workspaceUrl]);

  // On the way to the workspace: show nothing rather than the public page.
  if (workspaceUrl) return <AppBlank />;

  if (staff) {
    // Asked for with `replace`: the public page must not come back on Back.
    return <Navigate to={dashboardPathForRole(staff.role)} replace />;
  }

  if (checking) return <AppBlank />;

  if (!sso) {
    // A deployment without the GreenHill sign-in has no ISMP session cookie to
    // ask about, so the root path keeps leaving for the sign-in it always did.
    return isDemoLoginEnabled() ? (
      <Navigate to={DEMO_LOGIN_PATH} replace />
    ) : (
      <SignInRedirect />
    );
  }

  // The public page keeps its own query client: it is open to visitors, so it
  // must not depend on the signed-in app's data.
  return (
    <QueryClientProvider client={queryClient}>
      <PublicReport />
    </QueryClientProvider>
  );
}
