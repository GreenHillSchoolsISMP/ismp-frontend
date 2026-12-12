import React, { useEffect, useState } from 'react';
import { LogOut, UserRound } from 'lucide-react';
import { useOptionalUser } from '../context/UserContext';
import { useSignOut } from '../hooks/useSignOut';
import { useHeaderPanel } from '../hooks/useHeaderPanel';
import { HeaderPanel } from './HeaderPanel';
import { AwayControl } from './AwayControl';
import { authAccountUrl } from '../data/systems';
import './AppHeader.css';
import './AccountMenu.css';

/** The panel's own width; the shared cap and the screen still apply. */
const PANEL_WIDTH = 300;

/**
 * Whether the photo behind a link could not be drawn. A new link is a new
 * attempt, so the initials only stay while the photo that replaced them fails.
 */
function useBrokenPhoto(picture: string): [boolean, () => void] {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [picture]);
  return [broken, () => setBroken(true)];
}

/**
 * The header's profile pill and the menu it opens: who is signed in, the way to
 * their GreenHill account, and the one sign-out for every GreenHill system.
 *
 * Facts the session does not carry are left out rather than shown blank, and
 * the menu closes on Escape and on a click outside it, as the app switcher
 * does. Like every header panel it is a card under its button, a phone's
 * included.
 */
export const AccountMenu: React.FC = () => {
  // The banner is shared chrome: outside a session provider there is no account.
  const user = useOptionalUser();
  const { profile, dto, initials, isLoggedIn } = user ?? {
    profile: undefined,
    dto: undefined,
    initials: '',
    isLoggedIn: false,
  };
  const { signOut, signingOut, error } = useSignOut();
  const { open, toggle, close, placement, buttonRef, panelRef, panelId, buttonProps } =
    useHeaderPanel(PANEL_WIDTH);

  const name = (dto?.full_name || profile?.fullName || '').trim();
  const email = (dto?.email || profile?.email || '').trim();
  // The role in effect: what the account is working as, which is the session's
  // own role unless a context has moved it.
  const role = (profile?.role || dto?.role || '').trim();
  const campus = (profile?.campus || '').trim() || (role === 'Administrator' ? 'All campuses' : '');
  // The role and place the account is working as, when it has a choice of them.
  // The scope reads better than a bare campus name — it names the department
  // and the campus, or says that the role is held across all of them.
  const scope = (user?.workContext?.active?.scope_label || '').trim();
  const place = scope || campus;
  const avatar = (profile?.avatar || '').trim();
  // A photo that fails to load leaves the initials behind, never a broken image.
  const [photoBroken, markPhotoBroken] = useBrokenPhoto(avatar);
  const showPhoto = Boolean(avatar) && !photoBroken;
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
          {showPhoto ? (
            <img src={avatar} alt="" onError={markPhotoBroken} />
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

      <HeaderPanel
        open={open}
        onClose={close}
        panelRef={panelRef}
        panelId={panelId}
        label="Your account"
        placement={placement}
        className="account-menu__panel"
      >
        <div className="account-menu__identity">
          <span className="account-menu__avatar" aria-hidden="true">
            {showPhoto ? (
              <img src={avatar} alt="" onError={markPhotoBroken} />
            ) : (
              <span>{initials}</span>
            )}
          </span>
          <span className="account-menu__meta">
            {name && <span className="account-menu__name">{name}</span>}
            {email && <span className="account-menu__email">{email}</span>}
            {role && <span className="account-menu__role">{role}</span>}
            {place && <span className="account-menu__campus">{place}</span>}
          </span>
        </div>

        {/* A signing officer can step away from here; nobody else sees it. */}
        <div className="account-menu__away">
          <AwayControl role={role} compact />
        </div>

        <ul className="account-menu__actions">
          {accountHref && (
            <li>
              <a className="account-menu__action" href={accountHref} onClick={close}>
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
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </li>
        </ul>

        {error && (
          <p className="account-menu__error" role="alert">
            {error}
          </p>
        )}
      </HeaderPanel>
    </div>
  );
};
