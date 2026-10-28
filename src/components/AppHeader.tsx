import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, HelpCircle, Menu, UserRound } from 'lucide-react';
import { MoreMenu } from './MoreMenu';
import { StaffLogo } from './StaffLogo';
import { useSideNav } from './SideNav';
import { useUser } from '../context/UserContext';
import './AppHeader.css';

interface AppHeaderProps {
  showBack?: boolean;
  onBack?: () => void;
  /** Set to false to hide the profile picture (e.g. on the home page). */
  showAvatar?: boolean;
  /** Hides the centred logo and the "GreenHill Schools / ISMP" wordmark. */
  hideBrand?: boolean;
  /**
   * Hides the leading buttons (the drawer menu and the back arrow). Used on
   * pages whose own card already provides a way back.
   */
  hideLeading?: boolean;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  showBack,
  onBack,
  showAvatar = true,
  hideBrand = false,
  hideLeading = false,
}) => {
  const navigate = useNavigate();
  const { profile, dto, initials, isLoggedIn } = useUser();
  const { isOpen: sideNavOpen, toggle: toggleSideNav } = useSideNav();

  // The authenticated identity, straight from GET /api/v1/profile/.
  const displayName = dto?.full_name || profile.fullName;
  const displayRole = dto?.role || profile.role;
  const displayEmail = dto?.email || profile.email;

  return (
    <>
      <header className="app-header">
        <div className="app-header__side">
          {!hideLeading && (
            <>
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

              {showBack && (
                <button
                  type="button"
                  className="app-header__icon-btn"
                  aria-label="Go back"
                  onClick={() => (onBack ? onBack() : navigate(-1))}
                >
                  <ArrowLeft size={20} />
                </button>
              )}
            </>
          )}
        </div>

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
          {showAvatar && (
            <Link
              to="/profile"
              className="app-header__account"
              aria-label={isLoggedIn ? 'Open profile' : 'Not signed in'}
              title={
                isLoggedIn ? `${displayName} · ${displayEmail}` : 'Not signed in'
              }
            >
              <span className="app-header__avatar" aria-hidden="true">
                {!isLoggedIn ? (
                  <UserRound size={18} />
                ) : profile.avatar ? (
                  <img src={profile.avatar} alt="" />
                ) : (
                  <span className="app-header__initials">{initials}</span>
                )}
              </span>
              {isLoggedIn && (
                <span className="app-header__account-meta">
                  <span className="app-header__account-name">
                    {displayName}
                  </span>
                  <span className="app-header__account-role">
                    {displayRole}
                  </span>
                </span>
              )}
            </Link>
          )}

          <MoreMenu
            onSettingsSelect={() => navigate('/settings')}
            items={[
              {
                label: 'Profile',
                icon: <UserRound size={17} />,
                onSelect: () => navigate('/profile'),
              },
              {
                label: 'Help & FAQs',
                icon: <HelpCircle size={17} />,
                onSelect: () => navigate('/faqs'),
              },
            ]}
          />
        </div>
      </header>

    </>
  );
};
