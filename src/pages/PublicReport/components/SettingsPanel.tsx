import { useState } from 'react';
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

const APPEARANCE_OPTIONS: readonly ChoiceOption<PublicAppearance>[] = [
  { value: 'light', label: 'Light' },
  { value: 'navy', label: 'Navy' },
];

const TEXT_SIZE_OPTIONS: readonly ChoiceOption<PublicTextSize>[] = [
  { value: 'standard', label: 'Standard' },
  { value: 'large', label: 'Large' },
];

interface SettingsPanelProps {
  settings: PublicSettings;
  /** Applies the change straight away and remembers it on this device. */
  onChange: (patch: Partial<PublicSettings>) => void;
}

/**
 * The public settings themselves, shared by the Settings screen and the
 * "Settings" chip on the start screen. Every choice is kept on the device
 * alone and applies the moment it is made.
 */
export function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  const [forgotten, setForgotten] = useState(false);

  const forgetTicket = () => {
    clearStoredValue(LAST_TICKET_KEY);
    setForgotten(true);
  };

  return (
    <>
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
    </>
  );
}
