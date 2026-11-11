import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { LifeBuoy, X } from 'lucide-react';
import { useNotifications } from '../context/AppDataContext';
import { useIdentity } from '../hooks/useIdentity';
import { useUser } from '../context/UserContext';
import { sideNavGroupsForRole } from './navItems';
import { SideNavAccountMenu } from './SideNavAccountMenu';
import { StaffLogo } from './StaffLogo';
import './SideNav.css';

interface SideNavState {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
}

const SideNavContext = createContext<SideNavState>({
  isOpen: false,
  open: () => {},
  close: () => {},
  toggle: () => {},
});

/** Lets the app header open the phone drawer without passing props around. */
export const useSideNav = (): SideNavState => useContext(SideNavContext);

const SideNav: React.FC = () => {
  const { isOpen, close } = useSideNav();
  const { unreadCount } = useNotifications();
  const { profile } = useUser();
  const identity = useIdentity();
  const groups = useMemo(
    () => sideNavGroupsForRole(profile.role),
    [profile.role]
  );

  return (
    <>
      <div
        className={`side-nav__backdrop${isOpen ? ' is-open' : ''}`}
        onClick={close}
        aria-hidden="true"
      />

      <aside
        id="side-nav"
        className={`side-nav${isOpen ? ' is-open' : ''}`}
        aria-label="Application sections"
      >
        <div className="side-nav__head">
          <button
            type="button"
            className="side-nav__close"
            aria-label="Close navigation"
            onClick={close}
          >
            <X size={18} strokeWidth={2.2} aria-hidden="true" />
          </button>

          <div className="side-nav__brand">
            <StaffLogo alt="" className="side-nav__logo" />
          </div>
        </div>

        <nav className="side-nav__nav" aria-label="Sections">
          {groups.map((group) => (
            <div className="side-nav__group" key={group.label}>
              <p className="side-nav__group-label">{group.label}</p>

              {group.items.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={close}
                  className={({ isActive }) =>
                    `side-nav__item${isActive ? ' is-active' : ''}`
                  }
                >
                  <span className="side-nav__icon">
                    <Icon size={18} />
                    {label === 'Notifications' && unreadCount > 0 && (
                      <span className="side-nav__badge" aria-hidden="true">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </span>
                  <span className="side-nav__label">{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="side-nav__bottom">
          <div className="side-nav__user">
            <span className="side-nav__avatar" aria-hidden="true">
              {identity.initials}
            </span>
            <span className="side-nav__user-text">
              <strong className="side-nav__user-name" data-testid="side-nav-user-name">
                {identity.name}
              </strong>
              <small className="side-nav__user-role" data-testid="side-nav-user-role">
                {identity.role}
              </small>
              <small className="side-nav__user-scope" data-testid="side-nav-user-scope">
                {identity.scope}
              </small>
            </span>
            <SideNavAccountMenu onNavigate={close} />
          </div>

          <Link to="/faqs" className="side-nav__footer" onClick={close}>
            <LifeBuoy size={18} strokeWidth={1.9} aria-hidden="true" />
            <span className="side-nav__footer-text">
              <strong>Need a hand?</strong>
              <small>Browse help &amp; FAQs</small>
            </span>
          </Link>
        </div>
      </aside>
    </>
  );
};

/**
 * Owns the drawer state and renders the navigation once for the whole app.
 *
 * Desktop keeps the rail permanently visible; on phones and tablets it slides
 * in from the left and is dismissed by the close button, the backdrop, Escape,
 * picking a link, or rotating/resizing up to a desktop width.
 */
export const SideNavProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const { pathname, search } = useLocation();

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((value) => !value), []);

  // Navigating always dismisses the phone drawer.
  useEffect(() => {
    setIsOpen(false);
  }, [pathname, search]);

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    // The drawer stops applying once the rail is permanently visible.
    const wideScreen = window.matchMedia('(min-width: 1024px)');
    const closeWhenWide = () => {
      if (wideScreen.matches) setIsOpen(false);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    wideScreen.addEventListener('change', closeWhenWide);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      wideScreen.removeEventListener('change', closeWhenWide);
    };
  }, [isOpen]);

  const value = useMemo(
    () => ({ isOpen, open, close, toggle }),
    [isOpen, open, close, toggle]
  );

  return (
    <SideNavContext.Provider value={value}>
      <SideNav />
      {children}
    </SideNavContext.Provider>
  );
};
