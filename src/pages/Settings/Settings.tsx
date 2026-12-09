import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarClock,
  ChevronRight,
  Info,
  Monitor,
  Pencil,
  Moon,
  RotateCcw,
  Sun,
  Tags,
  Trash2,
  Undo2,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { BottomNav } from '../../components/BottomNav';
import { EmailText } from '../../components/EmailText';
import { Modal } from '../../components/Modal';
import { AwayControl } from '../../components/AwayControl';
import { DEFAULT_THEME, useTheme } from '../../context/ThemeContext';
import { useUser } from '../../context/UserContext';
import { useSettings } from '../../context/SettingsContext';
import { useTickets } from '../../context/AppDataContext';
import { useAppInfo } from '../../hooks/useCatalogue';
import { AWAY_ROLES } from '../../utils/roleAccess';
import { BUILD_LABEL } from '../../utils/buildInfo';
import { formatRelative } from '../../utils/format';
import { authAccountUrl } from '../../data/systems';
import './Settings.css';

/** `jane` becomes `@jane`; a username that is already an email address stays as it is. */
function handle(username: string): string {
  return username.includes('@') ? username : `@${username}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/* -------------------------------------------------------------------------- */
/* Building blocks                                                            */
/* -------------------------------------------------------------------------- */

interface ToggleProps {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

const Toggle: React.FC<ToggleProps> = ({ label, checked, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    className={`settings-toggle${checked ? ' is-on' : ''}`}
    onClick={() => onChange(!checked)}
  >
    <span className="settings-toggle__knob" aria-hidden="true" />
  </button>
);

type Panel = 'appearance' | 'notifications' | 'away' | 'bin' | 'about' | 'catalogue';

/**
 * One card of the settings grid: a tinted icon on the left, the name and one
 * line about what is inside in the middle, then the live note and the chevron
 * on the right. The row is centred, so a card without a note is the same
 * height as one with it.
 */
const SettingsTile: React.FC<{
  icon: React.ReactNode;
  label: string;
  about: string;
  hint?: string;
  tone?: 'danger';
  onClick: () => void;
}> = ({ icon, label, about, hint, tone, onClick }) => (
  <button
    type="button"
    className={`settings-tile${tone === 'danger' ? ' settings-tile--danger' : ''}`}
    aria-label={label}
    onClick={onClick}
  >
    <span className="settings-tile__icon" aria-hidden="true">
      {icon}
    </span>
    <span className="settings-tile__text" aria-hidden="true">
      <span className="settings-tile__label">{label}</span>
      <span className="settings-tile__about">{about}</span>
    </span>
    <span className="settings-tile__foot" aria-hidden="true">
      {hint && <span className="settings-tile__hint">{hint}</span>}
      <ChevronRight size={16} className="settings-tile__chevron" />
    </span>
  </button>
);

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export const Settings: React.FC = () => {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const {
    profile,
    dto,
    isLoading: isUserLoading,
    refresh: refreshUser,
    syncIdentity,
  } = useUser();
  const { settings, updateSettings, resetSettings, isAway, awayUntil } = useSettings();
  // The bin is restore-only: the API has no permanent-delete endpoint.
  const { tickets, deletedTickets, restoreTicket, syncError } = useTickets();
  // Version, build, support address and the legal links live on the API.
  const { appInfo } = useAppInfo();

  const [notice, setNotice] = useState('');
  // The small panel opened from the list, if any.
  const [panel, setPanel] = useState<Panel | null>(null);
  const closePanel = () => setPanel(null);
  // Catalogue maintenance is an administrator-only surface; the backend still
  // enforces its own permissions on the write endpoints.
  const role = (dto?.role || profile.role || '').trim();
  const isAdministrator = /admin/i.test(role);
  // Only a signing officer can be away from a certificate.
  const canBeAway = AWAY_ROLES.includes(role);
  // Auth owns the name and photo, so opening this screen is one of the two
  // moments (the other is returning to the tab) the copy is refreshed.
  useEffect(() => {
    void syncIdentity();
  }, [syncIdentity]);
  const accountUrl = authAccountUrl();

  const binSize = useMemo(
    () => formatBytes(JSON.stringify(deletedTickets).length),
    [deletedTickets]
  );

  /**
   * The Account card reads the signed-in user from the user context, which is
   * filled from `GET /api/v1/profile/`. Fields the backend leaves empty are
   * dropped rather than shown blank.
   */
  const accountFacts = useMemo(() => {
    const facts: { label: string; value: string; kind?: 'email' }[] = [];
    if (profile.fullName) facts.push({ label: 'Name', value: profile.fullName });
    if (profile.email)
      facts.push({ label: 'Email', value: profile.email, kind: 'email' });
    if (profile.username)
      facts.push({ label: 'Username', value: handle(profile.username) });
    if (profile.role) facts.push({ label: 'Role', value: profile.role });
    if (profile.department)
      facts.push({ label: 'Department', value: profile.department });
    return facts;
  }, [profile]);

  const showAccountError = !isUserLoading && accountFacts.length === 0;

  /** The role and place shown under the name: only what the backend has. */
  const profileChips = [
    profile.role,
    profile.department,
    dto?.campus_name || profile.campus,
  ].filter((chip): chip is string => Boolean(chip));

  const notificationsOn = [
    settings.notifyTicketUpdates,
    settings.notifyReminders,
  ].filter(Boolean).length;

  const displayName = profile.fullName || profile.username || 'your account';
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || '?';

  /** Light, Dark, or System — the word the appearance tile shows. */
  const themeLabel =
    theme === 'dark' ? 'Dark' : theme === 'system' ? 'System' : 'Light';

  const handleRestoreDefaults = () => {
    resetSettings();
    // The theme is a device preference too, so restoring puts it back as well.
    setTheme(DEFAULT_THEME);
    setNotice('Default settings restored.');
  };

  /* The grid, grouped the way the sidebar groups the app. Roles that see
     nothing under a heading do not get the heading either. */
  const settingsGroups: {
    key: string;
    heading: string;
    tiles: React.ReactNode[];
  }[] = [
    {
      key: 'preferences',
      heading: 'Preferences',
      tiles: [
        <SettingsTile
          key="appearance"
          icon={<Sun size={20} />}
          label="Appearance"
          about="Theme and motion on this device."
          hint={themeLabel}
          onClick={() => setPanel('appearance')}
        />,
        <SettingsTile
          key="notifications"
          icon={<Bell size={20} />}
          label="Notifications"
          about="Choose what ISMP tells you about."
          hint={`${notificationsOn} of 2 on`}
          onClick={() => setPanel('notifications')}
        />,
        ...(canBeAway
          ? [
              <SettingsTile
                key="away"
                icon={<CalendarClock size={20} />}
                label="Away"
                about="Hand your certificate signature to a backup."
                hint={
                  !isAway
                    ? 'Not away'
                    : awayUntil
                      ? `Back on ${new Date(awayUntil).toLocaleDateString()}`
                      : 'Away'
                }
                onClick={() => setPanel('away')}
              />,
            ]
          : []),
      ],
    },
    {
      key: 'workspace',
      heading: 'Workspace',
      tiles: [
        <SettingsTile
          key="bin"
          icon={<Trash2 size={20} />}
          label="Bin storage"
          about="Deleted tickets you can still restore."
          hint={`${deletedTickets.length} deleted`}
          onClick={() => setPanel('bin')}
        />,
        ...(isAdministrator
          ? [
              <SettingsTile
                key="catalogue"
                icon={<Tags size={20} />}
                label="Catalogue"
                about="Categories and services staff choose from."
                onClick={() => setPanel('catalogue')}
              />,
            ]
          : []),
        <SettingsTile
          key="about"
          icon={<Info size={20} />}
          label="About the system"
          about="Version and build details."
          hint={appInfo.version}
          onClick={() => setPanel('about')}
        />,
      ],
    },
    {
      key: 'account',
      heading: 'Account',
      tiles: [
        <SettingsTile
          key="restore"
          icon={<RotateCcw size={20} />}
          label="Restore default settings"
          about="Put every setting back the way it was."
          onClick={handleRestoreDefaults}
        />,
      ],
    },
  ];

  return (
    <div className="page-shell settings-page">
      <PageHeader title="Settings" />

      {notice && (
        <div className="settings-notice" role="status">
          <Info size={16} aria-hidden="true" />
          <span>{notice}</span>
          <button
            type="button"
            className="settings-notice__close"
            aria-label="Dismiss message"
            onClick={() => setNotice('')}
          >
            ×
          </button>
        </div>
      )}

      <section className="settings-banner" aria-label="Account">
        <span className="settings-banner__orb settings-banner__orb--one" aria-hidden="true" />
        <span className="settings-banner__orb settings-banner__orb--two" aria-hidden="true" />

        <div className="settings-banner__avatar" aria-hidden="true">
          {profile.avatar ? <img src={profile.avatar} alt="" /> : <span>{initials}</span>}
        </div>

        <div className="settings-banner__who">
          {isUserLoading && accountFacts.length === 0 ? (
            <p className="settings-account-status" role="status">
              Loading your account…
            </p>
          ) : showAccountError ? (
            <div className="settings-account-status" role="alert">
              <strong>Could not load your account.</strong>
              <button
                type="button"
                className="settings-banner__retry"
                onClick={() => void refreshUser()}
              >
                <RotateCcw size={14} aria-hidden="true" />
                Try again
              </button>
            </div>
          ) : (
            <>
              <h2 className="settings-banner__name">
                {profile.fullName || handle(profile.username)}
              </h2>
              {profile.email && (
                <p className="settings-banner__email">
                  <EmailText email={profile.email} />
                </p>
              )}
              <ul className="settings-banner__chips" aria-label="Your role and place">
                {profileChips.map((chip) => (
                  <li key={chip}>{chip}</li>
                ))}
              </ul>
            </>
          )}
        </div>

        {accountUrl && (
          <a
            className="settings-banner__edit"
            href={accountUrl}
          >
            <Pencil size={15} aria-hidden="true" />
            Edit profile
          </a>
        )}
      </section>

      <div className="settings-groups">
        {settingsGroups.map((group) =>
          group.tiles.length === 0 ? null : (
            <section className="settings-group" key={group.key}>
              <h2 className="settings-group__label">{group.heading}</h2>
              <div className="settings-tiles">{group.tiles}</div>
            </section>
          )
        )}
      </div>

      {/* ------------------------------------------------------------ */}
      {/* One small panel for each list item                            */}
      {/* ------------------------------------------------------------ */}
      <Modal open={panel === 'appearance'} onClose={closePanel} title="Appearance" variant="center">
        <div className="settings-panel">
          <div
            className="settings-segmented"
            role="radiogroup"
            aria-label="Interface theme"
          >
            <button
              type="button"
              role="radio"
              aria-checked={theme === 'light'}
              className={`settings-segment${theme === 'light' ? ' is-active' : ''}`}
              onClick={() => setTheme('light')}
            >
              <Sun size={15} aria-hidden="true" />
              Light
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={theme === 'dark'}
              className={`settings-segment${theme === 'dark' ? ' is-active' : ''}`}
              onClick={() => setTheme('dark')}
            >
              <Moon size={15} aria-hidden="true" />
              Dark
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={theme === 'system'}
              className={`settings-segment${theme === 'system' ? ' is-active' : ''}`}
              onClick={() => setTheme('system')}
            >
              <Monitor size={15} aria-hidden="true" />
              System
            </button>
          </div>

          <p className="settings-row__desc settings-theme-note">
            New devices open in Light. System follows this device&rsquo;s dark
            mode; the choice is kept on this device only.
          </p>

          <div className="settings-row">
            <span className="settings-row__text">
              <span className="settings-row__label">Reduce motion</span>
              <span className="settings-row__desc">
                Turn off sliding and fade transitions.
              </span>
            </span>
            <Toggle
              label="Reduce motion"
              checked={settings.reduceMotion}
              onChange={(next) => updateSettings({ reduceMotion: next })}
            />
          </div>
        </div>
      </Modal>

      <Modal open={panel === 'notifications'} onClose={closePanel} title="Notifications" variant="center">
        <div className="settings-panel">
          <div className="settings-row">
            <span className="settings-row__text">
              <span className="settings-row__label">Ticket updates</span>
              <span className="settings-row__desc">
                Status changes on tickets you submitted.
              </span>
            </span>
            <Toggle
              label="Ticket updates"
              checked={settings.notifyTicketUpdates}
              onChange={(next) => updateSettings({ notifyTicketUpdates: next })}
            />
          </div>

          <div className="settings-row">
            <span className="settings-row__text">
              <span className="settings-row__label">Service reminders</span>
              <span className="settings-row__desc">
                Reminders about scheduled maintenance visits.
              </span>
            </span>
            <Toggle
              label="Service reminders"
              checked={settings.notifyReminders}
              onChange={(next) => updateSettings({ notifyReminders: next })}
            />
          </div>

          <div className="settings-row">
            <span className="settings-row__text">
              <span className="settings-row__label">Notification feed</span>
              <span className="settings-row__desc">
                See everything ISMP has sent you.
              </span>
            </span>
            <button
              type="button"
              className="btn btn-ghost settings-row__btn"
              onClick={() => navigate('/notifications')}
            >
              <Bell size={15} aria-hidden="true" />
              Open notifications
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={panel === 'away'} onClose={closePanel} title="Away" variant="center">
        <div className="settings-panel">
          <AwayControl role={role} />
          <p className="settings-row__desc settings-theme-note">
            While you are away the certificate step that waits for you goes to a
            backup: another administrator, or a deputy when you are the only
            one. The day you are back is optional and only tells people when to
            stop covering for you.
          </p>
        </div>
      </Modal>

      <Modal open={panel === 'bin'} onClose={closePanel} title="Bin storage" variant="center">
        <div className="settings-panel">
          <div className="settings-bin-summary">
            <div>
              <strong>{deletedTickets.length}</strong>
              <span>
                deleted ticket{deletedTickets.length === 1 ? '' : 's'}
              </span>
            </div>
            <div>
              <strong>{binSize}</strong>
              <span>space used</span>
            </div>
            <div>
              <strong>{tickets.length}</strong>
              <span>active tickets</span>
            </div>
          </div>

          {syncError && (
            <p className="settings-empty" role="alert">
              {syncError}
            </p>
          )}

          {deletedTickets.length === 0 ? (
            <p className="settings-empty">
              The bin is empty. Tickets you delete from <strong>My tickets</strong>{' '}
              show up here with their details, and you can restore them any time.
            </p>
          ) : (
            <>
              <ul className="settings-bin-list">
                {deletedTickets.map((ticket) => (
                  <li key={ticket.id} className="settings-bin-item">
                    <div className="settings-bin-item__main">
                      <span className="settings-bin-item__id">{ticket.id}</span>
                      <span className="settings-bin-item__title">
                        {ticket.title}
                      </span>
                      <span className="settings-bin-item__meta">
                        {ticket.categoryName} · {ticket.location} · deleted{' '}
                        {formatRelative(ticket.deletedAt)}
                      </span>
                    </div>
                    <div className="settings-bin-item__actions">
                      <button
                        type="button"
                        className="btn btn-ghost settings-row__btn"
                        onClick={() => {
                          restoreTicket(ticket.id);
                          setNotice(`${ticket.id} was restored to Dashboard.`);
                        }}
                      >
                        <Undo2 size={14} aria-hidden="true" />
                        Restore
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <p className="settings-empty">
                Tickets in the bin are kept so you can restore them later. Only
                the service desk can remove them for good.
              </p>
            </>
          )}
        </div>
      </Modal>

      <Modal open={panel === 'about'} onClose={closePanel} title="About the system" variant="center">
        <div className="settings-panel">
          <dl className="settings-facts">
            <div>
              <dt>Application</dt>
              <dd>{appInfo.application}</dd>
            </div>
            <div>
              <dt>Version</dt>
              <dd>{appInfo.version}</dd>
            </div>
            <div>
              <dt>Build</dt>
              <dd>{appInfo.build}</dd>
            </div>
            <div>
              <dt>Environment</dt>
              <dd>{appInfo.environment}</dd>
            </div>
            <div>
              <dt>Campus</dt>
              <dd>{dto?.campus_name || profile.campus}</dd>
            </div>
            <div>
              <dt>Interface</dt>
              <dd>{BUILD_LABEL}</dd>
            </div>
          </dl>
        </div>
      </Modal>

      {isAdministrator && (
        <Modal open={panel === 'catalogue'} onClose={closePanel} title="Catalogue" variant="center">
          <div className="settings-panel">
            <div className="settings-row">
              <span className="settings-row__text">
                <span className="settings-row__label">
                  Incident categories
                </span>
                <span className="settings-row__desc">
                  Add or edit categories and the subcategories under them.
                </span>
              </span>
              <button
                type="button"
                className="btn btn-ghost settings-row__btn"
                onClick={() => navigate('/admin/catalogue')}
              >
                <Tags size={15} aria-hidden="true" />
                Manage
              </button>
            </div>

            <div className="settings-row">
              <span className="settings-row__text">
                <span className="settings-row__label">Service categories</span>
                <span className="settings-row__desc">
                  Add or edit service categories and the services they offer.
                </span>
              </span>
              <button
                type="button"
                className="btn btn-ghost settings-row__btn"
                onClick={() => navigate('/admin/catalogue')}
              >
                <Tags size={15} aria-hidden="true" />
                Manage
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ------------------------------------------------------------ */}
      {/* What is deployed, at the foot of the page.                    */}
      {/* ------------------------------------------------------------ */}
      <p className="settings-version" title="App version, commit and build date">
        ISMP {BUILD_LABEL}
      </p>

      <BottomNav />
    </div>
  );
};

export default Settings;
