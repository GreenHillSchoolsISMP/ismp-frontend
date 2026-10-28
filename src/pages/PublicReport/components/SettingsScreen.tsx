import { useState } from 'react';
import { ArrowLeft, Bell } from 'lucide-react';
import { PUBLIC_NOTIFICATIONS_ENABLED } from '../constants';
import { NOTIFICATIONS_SOON_MESSAGE } from '../notifications';
import {
  LAST_TICKET_KEY,
  PUBLIC_APP_NAME,
  PUBLIC_APP_VERSION,
  RECENT_CATEGORIES_KEY,
  clearStoredValue,
  resolvesToReducedMotion,
  type PublicAppearance,
  type PublicSettings,
  type PublicTextSize,
} from '../settings';
import type { TrackIdentity } from '../tracking';
import { ChoiceGroup, type ChoiceOption } from './ChoiceGroup';
import { NotificationSettingsCard } from './NotificationSettingsCard';
import { NotificationToggle } from './NotificationToggle';
import { TicketSearch } from './TicketSearch';

/** The menu sections the About links open, by the id RightSidebar gives them. */
export type SettingsInfoSheet = 'privacy' | 'faq';

const APPEARANCE_OPTIONS: readonly ChoiceOption<PublicAppearance>[] = [
  { value: 'light', label: 'Light' },
  { value: 'navy', label: 'Navy' },
  { value: 'device', label: 'Match my device' },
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
  /** Who proved the report is theirs; null until "Confirm it's you" is done. */
  identity: TrackIdentity | null;
  /** When searching opens again after too many failures; 0 means now. */
  lockedUntil: number;
  /** Reopens the "Confirm it's you" pop-up. */
  onConfirmIdentity: () => void;
  /** "Not you? Start again": forgets the confirmed details. */
  onStartAgain: () => void;
  /** The backend answered, but not with a report. */
  onAttemptFailed: () => void;
  onAttemptMatched: () => void;
  /** The pause is over, so searching is allowed again. */
  onUnlock: () => void;
}

/**
 * "Settings": how the public page looks and reads, the notification switches,
 * and what this device remembers. Everything except the notifications is kept
 * on the device alone and applies the moment it is chosen.
 */
export function SettingsScreen({
  settings,
  onChange,
  onOpenInfo,
  onHome,
  identity,
  lockedUntil,
  onConfirmIdentity,
  onStartAgain,
  onAttemptFailed,
  onAttemptMatched,
  onUnlock,
}: SettingsScreenProps) {
  /** The short confirmation under "Data on this device", if any. */
  const [cleared, setCleared] = useState<string | null>(null);

  const clear = (key: string, message: string) => {
    clearStoredValue(key);
    setCleared(message);
  };

  const notifications = PUBLIC_NOTIFICATIONS_ENABLED ? (
    <TicketSearch
      identity={identity}
      lockedUntil={lockedUntil}
      actionLabel="Open settings"
      onConfirmIdentity={onConfirmIdentity}
      onStartAgain={onStartAgain}
      onAttemptFailed={onAttemptFailed}
      onAttemptMatched={onAttemptMatched}
      onUnlock={onUnlock}
    >
      {(ticket, confirmed) =>
        confirmed ? (
          <NotificationSettingsCard ticket={ticket} identity={confirmed} />
        ) : null
      }
    </TicketSearch>
  ) : (
    <div className="pr-result pr-soon">
      <Bell className="pr-ico" aria-hidden="true" />
      <p>{NOTIFICATIONS_SOON_MESSAGE}</p>
    </div>
  );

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

          {/* The switch carries its own name, so it needs no heading above it. */}
          <div className="pr-toggles pr-set-group">
            <NotificationToggle
              id="pr-set-motion"
              label="Reduce motion"
              checked={resolvesToReducedMotion(settings)}
              onChange={(reduceMotion) => onChange({ reduceMotion })}
            />
          </div>

          <div className="pr-set-group">
            <h3 className="pr-set-h">Notifications</h3>
            {notifications}
          </div>

          <div className="pr-set-group">
            <h3 className="pr-set-h">Data on this device</h3>
            <div className="pr-set-actions">
              <button
                type="button"
                className="pr-btn pr-btn-line"
                onClick={() =>
                  clear(RECENT_CATEGORIES_KEY, 'Recently used categories cleared.')
                }
              >
                Clear recently used categories
              </button>
              <button
                type="button"
                className="pr-btn pr-btn-line"
                onClick={() =>
                  clear(LAST_TICKET_KEY, 'Last ticket number forgotten.')
                }
              >
                Forget my last ticket number
              </button>
            </div>
            {cleared ? (
              <p className="pr-notice pr-notice-info pr-set-note" role="status">
                {cleared}
              </p>
            ) : null}
          </div>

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
        </div>
      </div>
    </section>
  );
}
