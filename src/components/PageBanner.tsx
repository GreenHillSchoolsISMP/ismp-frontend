import type { ReactNode } from 'react';
import { NavMenuButton } from './NavMenuButton';
import './PageBanner.css';
import { UserChip } from './UserChip';

interface PageBannerProps {
  title: string;
  /** One line under the title: what the page is for, or who is looking at it. */
  subtitle?: string;
  /** Buttons on the right, such as "Back to dashboard". */
  actions?: ReactNode;
}

/**
 * The navy header band every staff page wears, so no page starts with a plain
 * white bar. Pages built on `DashboardLayout` get the same band from the
 * dashboard polish; the admin settings pages, which have their own layout, use
 * this one. It carries the menu button, the title and the page's actions.
 */
export function PageBanner({ title, subtitle, actions }: PageBannerProps) {
  return (
    <header className="page-banner">
      <span className="page-banner__orb page-banner__orb--one" aria-hidden="true" />
      <span className="page-banner__orb page-banner__orb--two" aria-hidden="true" />

      <div className="page-banner__lead">
        <div className="page-banner__text">
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>

      <div className="page-banner__actions">
        {actions}
        <UserChip onNavy />
        <NavMenuButton />
      </div>
    </header>
  );
}
