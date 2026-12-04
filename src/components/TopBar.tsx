import React from 'react';
import { useIdentity } from '../hooks/useIdentity';
import { withRole } from '../utils/identity';
import { PageBanner } from './PageBanner';

interface TopBarProps {
  title?: string;
  /** A full line that replaces the signed-in user's role and scope. */
  subtitle?: string;
  /** A page note shown after the role, e.g. `Transfers and reassignments`. */
  note?: string;
  onSearch?: (v: string) => void;
  onOpenNotifications?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  title = 'Dashboard',
  subtitle,
  note,
  onSearch,
  onOpenNotifications,
}) => {
  const identity = useIdentity();
  const line = subtitle ?? (note ? withRole(identity, note) : identity.line);

  return (
    <PageBanner
      title={title}
      subtitle={line}
      showSearch
      onSearch={onSearch}
      onOpenNotifications={onOpenNotifications}
    />
  );
};
