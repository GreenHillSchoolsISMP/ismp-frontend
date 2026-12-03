import React from 'react';
import { Menu } from 'lucide-react';
import { AppSwitcher } from './AppSwitcher';
import { AccountMenu } from './AccountMenu';
import { StaffLogo } from './StaffLogo';
import { useSideNav } from './SideNav';
import './AppHeader.css';

interface AppHeaderProps {
  /** Set to false to hide the profile picture. */
  showAvatar?: boolean;
  /** Hides the centred logo and the "GreenHill Schools / ISMP" wordmark. */
  hideBrand?: boolean;
  /**
   * Hides the leading buttons (the drawer menu). Used on pages whose own
   * card already provides a way back.
   */
  hideLeading?: boolean;
  /**
   * Leaves the header as a bare row instead of the navy band. For a header
   * that sits inside a card, or one with nothing in it to put on a band.
   */
  plain?: boolean;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  showAvatar = true,
  hideBrand = false,
  hideLeading = false,
  plain = false,
}) => {
  const { isOpen: sideNavOpen, toggle: toggleSideNav } = useSideNav();

  return (
    <>
      <header
        className={`app-header${plain ? '' : ' app-header--band'}`}
      >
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
          <AppSwitcher />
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
    </>
  );
};
