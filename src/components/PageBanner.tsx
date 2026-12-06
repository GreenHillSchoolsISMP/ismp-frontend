import type { ReactNode } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { Settings } from 'lucide-react';
import { AccountMenu } from './AccountMenu';
import { AppSwitcher } from './AppSwitcher';
import { NavMenuButton } from './NavMenuButton';
import { NotificationsBell } from './NotificationsBell';
import './PageBanner.css';

interface PageBannerProps {
  /** Three words at most, so it stays on one line. */
  title: string;
  /** One short line: what the page is for. Clamped, never wrapped. */
  subtitle?: string;
  /** Page buttons, shown in a row just below the banner. */
  actions?: ReactNode;
}

/**
 * The navy band every staff page wears, so no two pages start differently.
 *
 * The same things are on every page, in the same order: the brand line, the
 * title, one line about the page, and the controls (notifications, settings,
 * the app grid, the menu on a phone and the account). The controls live here
 * and not in each page so they cannot drift apart, and the band keeps one
 * height everywhere, so moving between pages does not make it jump.
 *
 * A page's own buttons go through `actions`, which are painted under the band:
 * a phone then shows only the controls, the brand, the title and the line.
 */
export function PageBanner({ title, subtitle, actions }: PageBannerProps) {
  const inRouter = useInRouterContext();
  const settingsClass = 'page-banner__icon-btn';
  const settingsIcon = <Settings size={20} aria-hidden="true" />;

  return (
    <>
      <header className="page-banner" data-testid="page-banner">
        <span className="page-banner__orb page-banner__orb--one" aria-hidden="true" />
        <span className="page-banner__orb page-banner__orb--two" aria-hidden="true" />

        <div className="page-banner__row">
          <span className="page-banner__brand">GreenHill Schools · ISMP</span>
          <div
            className="page-banner__controls"
            data-testid="page-banner-controls"
            role="group"
            aria-label="Page controls"
          >
            <NotificationsBell />
            {inRouter ? (
              <Link
                to="/settings"
                className={settingsClass}
                aria-label="Settings"
                title="Settings"
              >
                {settingsIcon}
              </Link>
            ) : (
              <a
                href="/settings"
                className={settingsClass}
                aria-label="Settings"
                title="Settings"
              >
                {settingsIcon}
              </a>
            )}
            <AppSwitcher />
            <NavMenuButton />
            <AccountMenu />
          </div>
        </div>

        <div className="page-banner__text">
          <h1>{title}</h1>
          {subtitle && <p className="page-banner__subtitle">{subtitle}</p>}
        </div>
      </header>

      {actions && <div className="page-banner__below">{actions}</div>}
    </>
  );
}
