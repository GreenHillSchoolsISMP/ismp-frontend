import React from 'react';
import { LogOut, UserRound } from 'lucide-react';
import { useUser } from '../context/UserContext';
import { useSignOut } from '../hooks/useSignOut';
import { useHeaderPanel } from '../hooks/useHeaderPanel';
import { authAccountUrl } from '../data/systems';
import './AppHeader.css';
import './AccountMenu.css';

/** Width of the panel on a pointer-sized screen; phones get the full width. */
const PANEL_WIDTH = 300;

/**
 * The header's profile pill and the menu it opens: who is signed in, the way to
 * their GreenHill account, and the one sign-out for every GreenHill system.
 *
 * Facts the session does not carry are left out rather than shown blank, and
 * the menu closes on Escape and on a click outside it, as the app switcher
 * does. On a phone it is a full-width sheet.
 */
export const AccountMenu: React.FC = () => {
  const { profile, dto, initials, isLoggedIn } = useUser();
  const { signOut, signingOut, error } = useSignOut();
  const { open, toggle, placement, buttonRef, panelRef, panelId, buttonProps } =
    useHeaderPanel(PANEL_WIDTH);

  const name = (dto?.full_name || profile?.fullName || '').trim();
  const email = (dto?.email || profile?.email || '').trim();
  const role = (dto?.role || profile?.role || '').trim();
  const campus = (profile?.campus || '').trim() || (role === 'Administrator' ? 'All campuses' : '');
  const avatar = (profile?.avatar || '').trim();
  const accountHref = authAccountUrl();

  // A visitor who is not signed in has no menu to open, only a plain mark.
  if (!isLoggedIn) {
    return (
      <span className="app-header__account" aria-label="Not signed in" title="Not signed in">
        <span className="app-header__avatar" aria-hidden="true">
          <UserRound size={18} />
        </span>
      </span>
    );
  }

  return (
    <div className="app-header__account account-menu">
      <button
        ref={buttonRef}
        type="button"
        className="account-menu__btn"
        aria-label={open ? 'Close account menu' : 'Open account menu'}
        title={name && email ? `${name} · ${email}` : name || email || undefined}
        {...buttonProps}
        onClick={toggle}
      >
        <span className="app-header__avatar" aria-hidden="true">
          {avatar ? (
            <img src={avatar} alt="" />
          ) : (
            <span className="app-header__initials">{initials}</span>
          )}
        </span>
        {name && (
          <span className="app-header__account-meta">
            <span className="app-header__account-name">{name}</span>
            {role && (
              <span className="app-header__account-role" title={role}>
                {role}
              </span>
            )}
          </span>
        )}
      </button>

      {open && (
        <div
          ref={panelRef}
          id={panelId}
          className="account-menu__panel"
          role="dialog"
          aria-label="Your account"
          tabIndex={-1}
          style={
            placement
              ? {
                  top: placement.top,
                  left: placement.left,
                  width: placement.width,
                }
              : undefined
          }
        >
          <div className="account-menu__identity">
            <span className="account-menu__avatar" aria-hidden="true">
              {avatar ? (
                <img src={avatar} alt="" />
              ) : (
                <span>{initials}</span>
              )}
            </span>
            <span className="account-menu__meta">
              {name && <span className="account-menu__name">{name}</span>}
              {email && <span className="account-menu__email">{email}</span>}
              {role && <span className="account-menu__role">{role}</span>}
              {campus && <span className="account-menu__campus">{campus}</span>}
            </span>
          </div>

          <ul className="account-menu__actions">
            {accountHref && (
              <li>
                <a className="account-menu__action" href={accountHref}>
                  <UserRound size={18} aria-hidden="true" />
                  Manage your GreenHill Account
                </a>
              </li>
            )}
            <li>
              <button
                type="button"
                className="account-menu__action account-menu__action--signout"
                onClick={() => void signOut()}
                disabled={signingOut}
              >
                <LogOut size={18} aria-hidden="true" />
                {signingOut ? 'Signing out…' : 'Sign out of all GreenHill systems'}
              </button>
            </li>
          </ul>

          {error && (
            <p className="account-menu__error" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
