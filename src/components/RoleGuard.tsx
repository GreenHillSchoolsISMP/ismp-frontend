import type { ReactNode } from 'react';
import { isSsoEnabled } from '../api/sso';
import { useUser } from '../context/UserContext';
import { NoAccess } from './NoAccess';

/**
 * Refuses a page to a role that does not own it.
 *
 * The role comes from the session (`GET /api/v1/auth/session/`) through
 * `UserContext`. Without GreenHill Auth there is no session role, so the guard
 * stands aside — exactly like the backend, where `ISMP_AUTH_ENFORCED` off
 * leaves the role checks dormant.
 */
export function RoleGuard({
  roles,
  page,
  children,
}: {
  roles: string[];
  page?: string;
  children: ReactNode;
}) {
  const { profile } = useUser();
  if (isSsoEnabled() && !roles.includes(profile.role)) {
    return <NoAccess page={page} />;
  }
  return <>{children}</>;
}

export default RoleGuard;
