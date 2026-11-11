import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, MoreVertical, Settings, UserRound } from 'lucide-react';
import { useSignOut } from '../hooks/useSignOut';

interface SideNavAccountMenuProps {
  /** Runs after an item is chosen, so the phone drawer can close itself. */
  onNavigate?: () => void;
}

interface AccountItem {
  label: string;
  icon: React.ReactNode;
  run: () => void;
}

/**
 * The one account menu: three dots in the sidebar's user block, opening
 * Profile, Settings and Sign out. Escape closes it and returns focus to the
 * button, and a click anywhere else closes it too.
 */
export const SideNavAccountMenu: React.FC<SideNavAccountMenuProps> = ({
  onNavigate,
}) => {
  const navigate = useNavigate();
  const { signOut, signingOut, error } = useSignOut();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    panelRef.current
      ?.querySelector<HTMLButtonElement>('[role="menuitem"]')
      ?.focus();

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      triggerRef.current?.focus();
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const closeAndFocus = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const menuItems = () => [
    ...(panelRef.current?.querySelectorAll<HTMLButtonElement>(
      '[role="menuitem"]'
    ) ?? []),
  ];

  const focusItem = (index: number) => {
    const items = menuItems();
    if (items.length === 0) return;
    items[(index + items.length) % items.length].focus();
  };

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const items = menuItems();
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        focusItem(current + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        focusItem(current <= 0 ? items.length - 1 : current - 1);
        break;
      case 'Home':
        event.preventDefault();
        focusItem(0);
        break;
      case 'End':
        event.preventDefault();
        focusItem(items.length - 1);
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
        break;
    }
  };

  const goTo = (path: string) => {
    closeAndFocus();
    onNavigate?.();
    navigate(path);
  };

  const items: AccountItem[] = [
    {
      label: 'Profile',
      icon: <UserRound size={16} aria-hidden="true" />,
      run: () => goTo('/profile'),
    },
    {
      label: 'Settings',
      icon: <Settings size={16} aria-hidden="true" />,
      run: () => goTo('/settings'),
    },
  ];

  return (
    <div className="side-nav__account" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className="side-nav__account-btn"
        aria-label="Account options"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="side-nav-account-menu"
        onClick={() => setOpen((value) => !value)}
      >
        <MoreVertical size={18} aria-hidden="true" />
      </button>

      {open && (
        <div className="side-nav__account-popup">
          <div
            ref={panelRef}
            id="side-nav-account-menu"
            className="side-nav__account-panel"
            role="menu"
            aria-label="Account"
            onKeyDown={handleMenuKeyDown}
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className="side-nav__account-item"
                onClick={item.run}
              >
                <span className="side-nav__account-icon">{item.icon}</span>
                {item.label}
              </button>
            ))}

            <span className="side-nav__account-divider" aria-hidden="true" />

            <button
              type="button"
              role="menuitem"
              className="side-nav__account-item side-nav__account-item--danger"
              disabled={signingOut}
              onClick={() => {
                void signOut();
              }}
            >
              <span className="side-nav__account-icon">
                <LogOut size={16} aria-hidden="true" />
              </span>
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>

          {error && <p className="side-nav__account-error" role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
};
