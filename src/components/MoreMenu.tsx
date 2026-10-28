import React, { useEffect, useRef, useState } from 'react';
import { MoreVertical, Moon, Settings, Sun } from 'lucide-react';
import { SettingsDialog } from './SettingsDialog';
import { useTheme } from '../context/ThemeContext';
import './MoreMenu.css';

export interface MoreMenuItem {
  label: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

interface MoreMenuProps {
  /** Extra items shown above Settings. */
  items?: MoreMenuItem[];
  align?: 'left' | 'right';
  label?: string;
  className?: string;
  /**
   * Where the "Settings" item should go. When given, the quick settings
   * sheet is not used and the caller handles the navigation instead.
   */
  onSettingsSelect?: () => void;
}

export const MoreMenu: React.FC<MoreMenuProps> = ({
  items = [],
  align = 'right',
  label = 'More options',
  className = '',
  onSettingsSelect,
}) => {
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    if (!open) return;

    // A role="menu" takes focus when it opens, so the arrow keys work straight
    // away for keyboard and screen-reader users.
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
        // Let focus leave the menu, but close it on the way out.
        setOpen(false);
        break;
      default:
        break;
    }
  };

  const closeAndReturnFocus = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const runItem = (item: MoreMenuItem) => {
    closeAndReturnFocus();
    item.onSelect();
  };

  return (
    <div className={`more-menu ${className}`} ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className="more-menu__trigger"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <MoreVertical size={20} />
      </button>

      {open && (
        <div
          ref={panelRef}
          className={`more-menu__panel more-menu__panel--${align}`}
          role="menu"
          onKeyDown={handleMenuKeyDown}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className="more-menu__item"
              onClick={() => runItem(item)}
            >
              <span className="more-menu__item-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}

          {items.length > 0 && <span className="more-menu__divider" />}

          <button
            type="button"
            role="menuitem"
            className="more-menu__item"
            onClick={() => {
              setOpen(false);
              if (onSettingsSelect) onSettingsSelect();
              else setSettingsOpen(true);
            }}
          >
            <span className="more-menu__item-icon">
              <Settings size={17} />
            </span>
            Settings
          </button>

          <button
            type="button"
            role="menuitem"
            className="more-menu__item"
            onClick={() => {
              closeAndReturnFocus();
              toggleTheme();
            }}
          >
            <span className="more-menu__item-icon">
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </span>
            {theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          </button>
        </div>
      )}

      {!onSettingsSelect && (
        <SettingsDialog
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
};
