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
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const runItem = (item: MoreMenuItem) => {
    setOpen(false);
    item.onSelect();
  };

  return (
    <div className={`more-menu ${className}`} ref={containerRef}>
      <button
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
          className={`more-menu__panel more-menu__panel--${align}`}
          role="menu"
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
              setOpen(false);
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
