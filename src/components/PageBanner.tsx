import type { ReactNode } from 'react';
import { BellRing, Search, Settings } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AccountMenu } from './AccountMenu';
import { AppSwitcher } from './AppSwitcher';
import { NavMenuButton } from './NavMenuButton';
import { StaffLogo } from './StaffLogo';
import './PageBanner.css';

interface PageBannerProps {
  title: string;
  /** One line under the title: what the page is for, or who is looking at it. */
  subtitle?: string;
  /** Page buttons, such as "Back to dashboard". They sit before the controls. */
  actions?: ReactNode;
  /** Show the site search field beside the title. */
  showSearch?: boolean;
  onSearch?: (value: string) => void;
  onOpenNotifications?: () => void;
}

/**
 * The one navy band every staff page wears.
 *
 * It is sticky, so the title and the controls stay reachable while a long list
 * scrolls, and it owns the same control cluster on every page, in the same
 * order: notifications, settings, the app grid, the menu (phones only) and the
 * avatar. Pages pass their own buttons through `actions`.
 */
export function PageBanner({
  title,
  subtitle,
  actions,
  showSearch = false,
  onSearch,
  onOpenNotifications,
}: PageBannerProps) {
  const navigate = useNavigate();

  return (
    <header className="page-banner" data-testid="page-banner">
      <span className="page-banner__orb page-banner__orb--one" aria-hidden="true" />
      <span className="page-banner__orb page-banner__orb--two" aria-hidden="true" />

      <div className="page-banner__lead">
        <span className="page-banner__brand">
          <StaffLogo alt="" className="page-banner__logo" />
          <span className="page-banner__brand-text">
            <span className="page-banner__brand-name">GreenHill Schools</span>
            <span className="page-banner__brand-sub">ISMP</span>
          </span>
        </span>

        <div className="page-banner__text">
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>

        {showSearch && (
          <label className="page-banner__search">
            <Search size={16} aria-hidden="true" />
            <input
              data-testid="global-search"
              type="search"
              aria-label="Search incidents, services, or anything"
              placeholder="Search incidents, services, or anything..."
              autoComplete="off"
              onChange={(event) => onSearch?.(event.target.value)}
            />
          </label>
        )}
      </div>

      {actions && <div className="page-banner__actions">{actions}</div>}

      <div className="page-banner__controls" data-testid="page-banner-controls">
        <button
          type="button"
          data-testid="notifications-btn"
          className="page-banner__icon-btn"
          aria-label="Open notifications"
          onClick={onOpenNotifications ?? (() => navigate('/notifications'))}
        >
          <BellRing size={20} aria-hidden="true" />
          <span className="page-banner__dot" />
        </button>

        <Link
          to="/settings"
          data-testid="settings-btn"
          className="page-banner__icon-btn"
          aria-label="Settings"
        >
          <Settings size={20} aria-hidden="true" />
        </Link>

        <AppSwitcher />

        <span className="page-banner__menu">
          <NavMenuButton />
        </span>

        <AccountMenu />
      </div>
    </header>
  );
}
