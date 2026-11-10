import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { dashboardPathForRole } from '../api/sso';

export function RoleLanding({
  role,
  children,
}: {
  role: string;
  children: ReactNode;
}) {
  const destination = dashboardPathForRole(role);
  return destination === '/staff' ? (
    <>{children}</>
  ) : (
    <Navigate to={destination} replace />
  );
}
