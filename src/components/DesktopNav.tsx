import React from 'react';
import { NavLink } from 'react-router-dom';
import { useNotifications } from '../context/AppDataContext';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { NAV_ITEMS } from './navItems';
import './DesktopNav.css';

/**
 * Horizontal navbar shown on tablet/laptop/desktop widths.
 *
 * Renders nothing on narrow viewports — the mobile `BottomNav` takes over, so
 * the two navigations are never both present in the DOM.
 */
export const DesktopNav: React.FC = () => {
  const { unreadCount } = useNotifications();
  const isDesktop = useMediaQuery('(min-width: 1024px)');

  if (!isDesktop) return null;

  return (
    <nav className="desktop-nav" aria-label="Primary">
      {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            `desktop-nav__item${isActive ? ' active' : ''}`
          }
        >
          <span className="desktop-nav__icon">
            <Icon size={18} />
            {label === 'Notifications' && unreadCount > 0 && (
              <span className="desktop-nav__badge" aria-hidden="true">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </span>
          <span className="desktop-nav__label">{label}</span>
        </NavLink>
      ))}
    </nav>
  );
};
