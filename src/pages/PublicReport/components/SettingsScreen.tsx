import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  LAST_TICKET_KEY,
  PUBLIC_APP_NAME,
  PUBLIC_APP_VERSION,
  clearStoredValue,
  type PublicAppearance,
  type PublicSettings,
  type PublicTextSize,
} from '../settings';
import { ChoiceGroup, type ChoiceOption } from './ChoiceGroup';

/** The menu sections the About links open, by the id RightSidebar gives them. */
export type SettingsInfoSheet = 'privacy' | 'faq';

const APPEARANCE_OPTIONS: readonly ChoiceOption<PublicAppearance>[] = [
  { value: 'light', label: 'Light' },
  { value: 'navy', label: 'Navy' },
];

const TEXT_SIZE_OPTIONS: readonly ChoiceOption<PublicTextSize>[] = [
  { value: 'standard', label: 'Standard' },
  { value: 'large', label: 'Large' },
];

interface SettingsScreenProps {
  settings: PublicSettings;
  /** Applies the change straight away and remembers it on this device. */
  onChange: (patch: Partial<PublicSettings>) => void;
  /** Opens "Your privacy" or "Questions" in the menu. */
  onOpenInfo: (sheet: SettingsInfoSheet) => void;
  onHome: () => void;
}

/**
 * "Settings": how the public page looks and reads, and what this device
 * remembers. Every choice is kept on the device alone and applies the moment
 * it is made.
 */
export function SettingsScreen({
  settings,
  onChange,
  onOpenInfo,
  onHome,
}: SettingsScreenProps) {
  const [forgotten, setForgotten] = useState(false);

  const forgetTicket = () => {
    clearStoredValue(LAST_TICKET_KEY);
    setForgotten(true);
  };

  return (
    <section className="pr-screen on pr-panelwrap" aria-labelledby="pr-settings-heading">
      <div className="pr-panel">
        <div className="pr-panel-head">
          <button type="button" className="pr-back" onClick={onHome}>
            <ArrowLeft className="pr-ico" aria-hidden="true" />
            Home
          </button>
          <div className="pr-grow">
            <h2 id="pr-settings-heading">Settings</h2>
          </div>
        </div>

        <div className="pr-panel-body">
          <ChoiceGroup
            legend="Appearance"
            name="pr-appearance"
            value={settings.appearance}
            options={APPEARANCE_OPTIONS}
            onChange={(appearance) => onChange({ appearance })}
          />

          <ChoiceGroup
            legend="Text size"
            name="pr-text-size"
            value={settings.textSize}
            options={TEXT_SIZE_OPTIONS}
            onChange={(textSize) => onChange({ textSize })}
          />

          <div className="pr-set-group">
            <h3 className="pr-set-h">About</h3>
            <p className="pr-set-about">
              <b>{PUBLIC_APP_NAME}</b>
              <span>Version {PUBLIC_APP_VERSION}</span>
            </p>
            <div className="pr-set-actions pr-set-links">
              <button
                type="button"
                className="pr-btn pr-btn-line"
                onClick={() => onOpenInfo('privacy')}
              >
                Your privacy
              </button>
              <button
                type="button"
                className="pr-btn pr-btn-line"
                onClick={() => onOpenInfo('faq')}
              >
                Questions
              </button>
            </div>
          </div>

          <div className="pr-set-group">
            <div className="pr-set-actions">
              <button type="button" className="pr-btn pr-btn-line" onClick={forgetTicket}>
                Forget my last ticket number
              </button>
            </div>
            {forgotten ? (
              <p className="pr-notice pr-notice-info pr-set-note" role="status">
                Last ticket number forgotten.
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
