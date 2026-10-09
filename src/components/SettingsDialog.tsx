import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { Modal } from './Modal';
import { useTheme, type Theme } from '../context/ThemeContext';
import './SettingsDialog.css';

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
}

const THEME_OPTIONS: { value: Theme; label: string; icon: React.ReactNode }[] = [
  { value: 'light', label: 'Light', icon: <Sun size={18} /> },
  { value: 'dark', label: 'Dark', icon: <Moon size={18} /> },
];

export const SettingsDialog: React.FC<SettingsDialogProps> = ({
  open,
  onClose,
}) => {
  const { theme, setTheme } = useTheme();

  return (
    <Modal open={open} onClose={onClose} title="Settings" variant="sheet">
      <section className="settings-section">
        <h3 className="settings-heading">Appearance</h3>
        <p className="settings-help">
          Choose how the ISMP portal looks on this device.
        </p>

        <div
          className="settings-segmented"
          role="radiogroup"
          aria-label="Interface theme"
        >
          {THEME_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={theme === option.value}
              className={`settings-segment ${
                theme === option.value ? 'is-active' : ''
              }`}
              onClick={() => setTheme(option.value)}
            >
              {option.icon}
              <span>{option.label}</span>
            </button>
          ))}
        </div>

        <p className="settings-note">
          Currently using the <strong>{theme}</strong> theme. Your choice is
          saved for next time.
        </p>
      </section>
    </Modal>
  );
};
