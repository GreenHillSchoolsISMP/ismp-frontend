import React from 'react';
import { BellRing } from 'lucide-react';

interface TopBarProps {
  title?: string;
  subtitle?: string;
  onSearch?: (value: string) => void;
  onOpenNotifications?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  title = 'Dashboard',
  subtitle = 'Tier 2 Dispatcher | Main Campus Operations',
  onSearch,
  onOpenNotifications,
}) => (
  <header className="gh-topbar">
    <div className="gh-topbar-title">
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </div>

    <div className="gh-topbar-actions">
      <input
        data-testid="global-search"
        className="gh-search"
        type="text"
        placeholder="Search incidents, services, or anything..."
        onChange={(event) => onSearch?.(event.target.value)}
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
      <div className="gh-user">
        <div className="gh-avatar">SP</div>
        <div className="gh-user-text">
          <strong>Supervisor</strong>
          <small>Campus Lead</small>
        </div>
      </div>
    </div>
  </header>
);

export default TopBar;
