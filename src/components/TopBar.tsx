import React from 'react';
import { BellRing, Menu } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useIdentity } from '../hooks/useIdentity';
import { withRole } from '../utils/identity';
import { useSideNav } from './SideNav';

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
  const { isOpen, toggle } = useSideNav();
  const identity = useIdentity();
  const line = subtitle ?? (note ? withRole(identity, note) : identity.line);

  return (
    <header className="gh-topbar">
      <div className="gh-topbar-lead">
        <button
          type="button"
          data-testid="menu-btn"
          className="gh-menu-btn"
          aria-label={isOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={isOpen}
          aria-controls="side-nav"
          onClick={toggle}
        >
          <Menu size={22} aria-hidden="true" />
        </button>
        <div className="gh-topbar-title">
          <h1>{title}</h1>
          <p>{line}</p>
        </div>
      </div>
      <div className="gh-topbar-actions">
        <input
          data-testid="global-search"
          className="gh-search"
          type="text"
          placeholder="Search incidents, services, or anything..."
          onChange={(e) => onSearch?.(e.target.value)}
        />
        <button
          type="button"
          data-testid="notifications-btn"
          className="gh-bell"
          aria-label="Open notifications"
          onClick={onOpenNotifications}
        >
          <BellRing size={20} aria-hidden="true" />
          <span className="gh-bell-dot" />
        </button>
        <Link
          to="/profile"
          className="gh-user"
          aria-label={`View profile for ${identity.name}`}
        >
          <div className="gh-avatar" aria-hidden="true">
            {identity.initials}
          </div>
          <div className="gh-user-text">
            <strong>{identity.name}</strong>
            <small>{identity.role}</small>
          </div>
        </Link>
      </div>
    </header>
  );
};
