import { useContext, type ReactNode } from 'react';
import { UserContext, type UserContextValue } from '../context/UserContext';
import { permissionsFor, type Permission } from '../utils/permissions';

/**
 * Signs a component tree in as a given role.
 *
 * The role and permissions are exactly what `UserContext` would hold for a
 * session with that role, so permission-gated controls render as they do in
 * production. Nested inside `<UserProvider>` it keeps every other value and
 * only swaps the role; on its own (an isolated page test) it supplies just the
 * role, the permissions and `can`.
 */
export function RoleProvider({
  role,
  children,
}: {
  role: string;
  children: ReactNode;
}) {
  const parent = useContext(UserContext);
  const permissions: Permission[] = permissionsFor(role);
  const value = {
    ...parent,
    profile: { ...parent?.profile, role },
    permissions,
    can: (permission: Permission) => permissions.includes(permission),
  } as UserContextValue;

  return (
    <UserContext.Provider value={value}>{children}</UserContext.Provider>
  );
}

export default RoleProvider;
