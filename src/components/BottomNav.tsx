import React from 'react';
import { NavLink } from 'react-router-dom';
import { useNotifications } from '../context/AppDataContext';
import { useAwaitingCertificates } from '../hooks/useAwaitingCertificates';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useOptionalUser } from '../context/UserContext';
import { bottomNavForRole } from './navItems';
import './BottomNav.css';

export const BottomNav: React.FC = () => {
  const { unreadCount } = useNotifications();
  const { count: waitingToSign } = useAwaitingCertificates();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const role = useOptionalUser()?.profile.role ?? '';
  const items = bottomNavForRole(role);

  // On laptop/desktop widths the horizontal navbar takes over, so the two
  // navigations are never mounted at the same time.
  if (isDesktop) return null;

  return (
    <nav className="bottom-nav" aria-label="Primary">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          aria-label={label}
          className={({ isActive }) =>
            `nav-item${isActive ? ' active' : ''}`
          }
        >
          <span className="nav-item__icon">
            <Icon size={22} />
            {label === 'Notifications' && unreadCount > 0 && (
              <span className="nav-item__badge" aria-hidden="true">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
            {label === 'Certificates' && waitingToSign > 0 && (
              <span
                className="nav-item__badge"
                data-testid="bottom-nav-certificates-badge"
                aria-hidden="true"
              >
                {waitingToSign > 9 ? '9+' : waitingToSign}
              </span>
            )}
          </span>
          <span className="nav-item__label">
            {label === 'My tickets' ? (
              <>
                <span className="nav-item__label-full">{label}</span>
                <span className="nav-item__label-short">Tickets</span>
              </>
            ) : (
              label
            )}
            {label === 'Certificates' && waitingToSign > 0 && (
              <span className="sr-only">
                {' '}
                ({waitingToSign} waiting for your signature)
              </span>
            )}
          </span>
        </NavLink>
      ))}
    </nav>
  );
};
