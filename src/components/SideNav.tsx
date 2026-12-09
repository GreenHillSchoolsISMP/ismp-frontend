import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { useOptionalNotifications } from '../context/AppDataContext';
import { useOptionalUser } from '../context/UserContext';
import { useAwaitingCertificates } from '../hooks/useAwaitingCertificates';
import { sideNavGroupsForRole } from './navItems';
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
  // The rail is chrome, so it can render in stories and tests without a session.
  const unreadCount = useOptionalNotifications()?.unreadCount ?? 0;
  const waitingToSign = useAwaitingCertificates().count;
  const role = useOptionalUser()?.profile?.role ?? 'Staff';
  const closeRef = useRef<HTMLButtonElement>(null);
  const groups = useMemo(() => sideNavGroupsForRole(role), [role]);
  const { pathname } = useLocation();
  const items = useMemo(() => groups.flatMap((group) => group.items), [groups]);
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const navRef = useRef<HTMLElement>(null);
  const activeIndex = useMemo(() => {
    const index = items.findIndex(({ to, end }) =>
      end ? pathname === to : pathname.startsWith(to)
    );
    return index === -1 ? 0 : index;
  }, [items, pathname]);
  const [focusIndex, setFocusIndex] = useState(activeIndex);
  const [highlight, setHighlight] = useState<{ top: number; height: number } | null>(
    null
  );

  // The route owns the white pill; the keyboard only moves which link is next
  // in the tab order, so tabbing back into the rail lands on the current page.
  useEffect(() => {
    setFocusIndex(activeIndex);
  }, [activeIndex]);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const link = linkRefs.current[activeIndex];
    if (!nav || !link) {
      setHighlight(null);
      return;
    }
    setHighlight({ top: link.offsetTop, height: link.offsetHeight });
  }, [activeIndex, groups]);

  useEffect(() => {
    const onResize = () => {
      const link = linkRefs.current[activeIndex];
      if (link) {
        setHighlight({ top: link.offsetTop, height: link.offsetHeight });
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [activeIndex]);

  const moveFocus = (index: number) => {
    const count = items.length;
    if (count === 0) return;
    const next = ((index % count) + count) % count;
    setFocusIndex(next);
    const link = linkRefs.current[next];
    link?.focus();
    link?.scrollIntoView?.({
      block: 'nearest',
      behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    });
  };

  const onNavKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    const focusedIndex = linkRefs.current.indexOf(
      document.activeElement as HTMLAnchorElement
    );
    const index = focusedIndex === -1 ? focusIndex : focusedIndex;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveFocus(index + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveFocus(index - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      moveFocus(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      moveFocus(items.length - 1);
    } else if (event.key === ' ') {
      // A link does not activate on Space by itself.
      event.preventDefault();
      linkRefs.current[index]?.click();
    }
  };

  // On phones the drawer covers the page, so opening it moves focus inside.
  // The permanent desktop rail must never steal focus.
  useEffect(() => {
    if (!isOpen) return;
    if (window.matchMedia?.('(min-width: 1024px)').matches) return;
    closeRef.current?.focus();
  }, [isOpen]);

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
            ref={closeRef}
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

        <nav
          className="side-nav__nav"
          aria-label="Sections"
          ref={navRef}
          onKeyDown={onNavKeyDown}
        >
          {highlight && (
            <span
              className="side-nav__highlight"
              aria-hidden="true"
              style={{ transform: `translateY(${highlight.top}px)`, height: highlight.height }}
            />
          )}
          {groups.map((group) => (
            <div className="side-nav__group" key={group.label}>
              <p className="side-nav__group-label">{group.label}</p>

              {group.items.map(({ to, label, icon: Icon, end }) => {
                const index = items.findIndex((item) => item.to === to);
                return (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    ref={(node) => {
                      linkRefs.current[index] = node;
                    }}
                    tabIndex={index === focusIndex ? 0 : -1}
                    onFocus={() => setFocusIndex(index)}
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
                      {label === 'Certificates' && waitingToSign > 0 && (
                        <span
                          className="side-nav__badge side-nav__badge--certificates"
                          data-testid="side-nav-certificates-badge"
                          aria-hidden="true"
                        >
                          {waitingToSign > 9 ? '9+' : waitingToSign}
                        </span>
                      )}
                    </span>
                    <span className="side-nav__label">
                      {label}
                      {label === 'Certificates' && waitingToSign > 0 && (
                        <span className="sr-only">
                          {' '}
                          ({waitingToSign} waiting for your signature)
                        </span>
                      )}
                    </span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
};

/**
 * Owns the drawer state and renders the navigation once for the whole app.
 *
 * Desktop keeps the rail permanently visible; on phones and tablets it slides
 * in from the right and is dismissed by the close button, the backdrop, Escape,
 * picking a link, or rotating/resizing up to a desktop width.
 */
export const SideNavProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const { pathname, search } = useLocation();
  const openerRef = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);

  // Whatever opened the drawer gets focus back when it closes.
  const rememberOpener = useCallback(() => {
    const active = typeof document === 'undefined' ? null : document.activeElement;
    openerRef.current =
      active instanceof HTMLElement && active !== document.body ? active : null;
  }, []);

  const open = useCallback(() => {
    rememberOpener();
    setIsOpen(true);
  }, [rememberOpener]);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => {
    if (isOpen) {
      setIsOpen(false);
      return;
    }
    rememberOpener();
    setIsOpen(true);
  }, [isOpen, rememberOpener]);

  // Focus returns to the menu button once the drawer is dismissed.
  useEffect(() => {
    if (isOpen) {
      wasOpen.current = true;
      return;
    }
    if (!wasOpen.current) return;

    wasOpen.current = false;
    const opener = openerRef.current;
    openerRef.current = null;
    if (opener?.isConnected) opener.focus();
  }, [isOpen]);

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

    // The page behind the drawer must not scroll while it is open.
    const body = document.body;
    const html = document.documentElement;
    const previousBodyOverflow = body.style.overflow;
    const previousHtmlOverflow = html.style.overflow;
    body.style.overflow = 'hidden';
    html.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    wideScreen.addEventListener('change', closeWhenWide);

    return () => {
      body.style.overflow = previousBodyOverflow;
      html.style.overflow = previousHtmlOverflow;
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
