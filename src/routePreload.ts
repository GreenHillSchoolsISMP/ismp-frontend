import { useEffect, useState } from 'react';
import { dashboardPathForRole } from './api/sso';

/**
 * Staff pages are downloaded on demand. Left alone, that makes the first
 * screen after signing in appear in two goes: the side menu at once, and the
 * page itself only after its code has arrived. The loaders below are shared by
 * the router (which lazy-loads each page) and by `useWorkspaceReady`, which
 * fetches the page a person is about to land on while the session is still
 * being confirmed, so the menu and the page appear together.
 */
type Loader = () => Promise<unknown>;

export const loadHome = () => import('./pages/Home/Home');

export const loadSupervisorDashboard = () =>
  import('./pages/SupervisorDashboard').then((m) => ({
    default: m.SupervisorDashboard,
  }));

export const loadCampusActionOfficer = () =>
  import('./pages/CampusActionOfficer').then((m) => ({
    default: m.CampusActionOfficer,
  }));

export const loadAdmindashboard = () =>
  import('./pages/Admindashboard/Admindashboard').then((m) => ({
    default: m.Admindashboard,
  }));

/** The pages people are sent to straight after signing in. */
const LANDING_PAGES: Readonly<Record<string, Loader>> = {
  '/staff': loadHome,
  '/staff/home': loadHome,
  '/officer': loadCampusActionOfficer,
  '/dashboard': loadSupervisorDashboard,
  '/admin': loadAdmindashboard,
};

/**
 * The loader for the page this person lands on, or undefined for any other
 * address. `/staff` is a landing that sends each role to its own page.
 */
export function landingLoader(path: string, role: string): Loader | undefined {
  const target = path === '/' || path === '/staff' ? dashboardPathForRole(role) : path;
  return LANDING_PAGES[target];
}

/**
 * Starts downloading the page this person is about to land on.
 *
 * `/callback` knows the role the moment the session is confirmed, which is a
 * render before the router mounts that page, so its code travels while the app
 * is still setting itself up instead of after the side menu has appeared.
 */
export function warmLanding(path: string, role: string): void {
  const loader = landingLoader(path, role);
  if (!loader) return;
  // A failed download is not an error here: the router tries again.
  void loader().catch(() => undefined);
}

/** The longest anyone waits for a page's code before the app opens anyway. */
export const MAX_PRELOAD_WAIT_MS = 4000;

/**
 * True once the app is ready to draw the workspace: the person is signed in and
 * the code of the page they land on has been fetched (or fetching it failed or
 * took too long, in which case the page loads the old way). It never goes back
 * to false, so moving around the app is not held up.
 */
export function useWorkspaceReady(
  signedIn: boolean,
  role: string,
  path: string,
  maxWaitMs: number = MAX_PRELOAD_WAIT_MS
): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!signedIn || ready) return;

    const loader = landingLoader(path, role);
    if (!loader) {
      setReady(true);
      return;
    }

    let active = true;
    const finish = () => {
      if (active) setReady(true);
    };
    const timer = setTimeout(finish, maxWaitMs);
    // A failed download is not an error here: the page tries again on its own.
    loader()
      .catch(() => undefined)
      .finally(() => {
        clearTimeout(timer);
        finish();
      });

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [signedIn, role, path, ready, maxWaitMs]);

  return ready;
}
