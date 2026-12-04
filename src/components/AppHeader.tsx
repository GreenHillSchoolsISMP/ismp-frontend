import React, { type ReactNode } from 'react';
import { Menu } from 'lucide-react';
import { AccountMenu } from './AccountMenu';
import { PageBanner } from './PageBanner';
import { StaffLogo } from './StaffLogo';
import { useSideNav } from './SideNav';
import './AppHeader.css';

interface BannerHeaderProps {
  /** The page title. Every staff page shows the one shared banner. */
  title: string;
  /** The one line under the title. */
  subtitle?: string;
  /** Page buttons, shown beside the shared controls. */
  actions?: ReactNode;
  plain?: false;
}

interface PlainHeaderProps {
  /**
   * Leaves the header as a bare row instead of the navy band. For a header
   * that sits inside a card, or one with nothing to put on a band.
   */
  plain: true;
  /** Set to false to hide the profile picture. */
  showAvatar?: boolean;
  /** Hides the centred logo and the "GreenHill Schools / ISMP" wordmark. */
  hideBrand?: boolean;
  /**
   * Hides the leading buttons (the drawer menu). Used on pages whose own
   * card already provides a way back.
   */
  hideLeading?: boolean;
}

export type AppHeaderProps = BannerHeaderProps | PlainHeaderProps;

/**
 * A page heading. Wherever a page has something to announce it delegates to
 * `PageBanner`, so the sticky band and its control cluster are identical
 * everywhere. Only the bare, in-card variant renders its own row.
 */
export const AppHeader: React.FC<AppHeaderProps> = (props) => {
  const { isOpen: sideNavOpen, toggle: toggleSideNav } = useSideNav();

  if (!props.plain) {
    return (
      <PageBanner
        title={props.title}
        subtitle={props.subtitle}
        actions={props.actions}
      />
    );
  }

  const { showAvatar = true, hideBrand = false, hideLeading = false } = props;

  return (
    <header className="app-header">
      {/* Empty on purpose: it balances the centred brand against the right side. */}
      <div className="app-header__side" />

      <div className="app-header__center">
        {!hideBrand && (
          <>
            <StaffLogo alt="" className="app-header__logo" />
            <span className="app-header__brand">
              <span className="app-header__brand-name">GreenHill Schools</span>
              <span className="app-header__brand-sub">ISMP</span>
            </span>
          </>
        )}
      </div>

      <div className="app-header__side app-header__side--right">
        {showAvatar && <AccountMenu />}
        {!hideLeading && (
          <button
            type="button"
            className="app-header__icon-btn app-header__menu-btn"
            aria-label={sideNavOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={sideNavOpen}
            aria-controls="side-nav"
            onClick={toggleSideNav}
          >
            <Menu size={20} />
          </button>
        )}
      </div>
    </header>
  );
};