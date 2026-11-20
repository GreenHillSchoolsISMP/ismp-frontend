import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  ChevronRight,
  Info,
  KeyRound,
  LifeBuoy,
  LogOut,
  Mail,
  MessageSquare,
  Pencil,
  Moon,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sun,
  Tags,
  Trash2,
  Undo2,
} from 'lucide-react';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import { EmailText } from '../../components/EmailText';
import { Modal } from '../../components/Modal';
import { useTheme } from '../../context/ThemeContext';
import { useUser } from '../../context/UserContext';
import { useSettings } from '../../context/SettingsContext';
import { useTickets } from '../../context/AppDataContext';
import { useAppInfo } from '../../hooks/useCatalogue';
import { useSignOut } from '../../hooks/useSignOut';
import { formatRelative } from '../../utils/format';
import { isSsoEnabled } from '../../api/sso';
import './Settings.css';

/** `2026-07-12T09:30:00Z` → `12 Jul 2026, 09:30`. */
function formatMoment(value: string | null | undefined): string {
  if (!value) return 'Not recorded yet';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Not recorded yet';
  return parsed.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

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

type Panel = 'appearance' | 'notifications' | 'security' | 'bin' | 'help' | 'about' | 'catalogue';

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
    sessions,
    isLoading: isUserLoading,
    refresh: refreshUser,
    changePassword,
    revokeSession,
  } = useUser();
  const { settings, updateSettings, resetSettings } = useSettings();
  const { signOut, error: logoutError } = useSignOut();
  // The bin is restore-only: the API has no permanent-delete endpoint.
  const { tickets, deletedTickets, restoreTicket, syncError } = useTickets();
  // Version, build, support address and the legal links live on the API.
  const { appInfo } = useAppInfo();

  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState<'password' | 'feedback' | null>(null);
  // The small panel opened from the list, if any.
  const [panel, setPanel] = useState<Panel | null>(null);
  const closePanel = () => setPanel(null);
  // Catalogue maintenance is an administrator-only surface; the backend still
  // enforces its own permissions on the write endpoints.
  const isAdministrator = /admin/i.test(dto?.role || profile.role || '');
  const [logoutStage, setLogoutStage] = useState<'confirm' | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);

  const [feedback, setFeedback] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  const binSize = useMemo(
    () => formatBytes(JSON.stringify(deletedTickets).length),
    [deletedTickets]
  );

  /** The device the user is reading this on, straight from the API. */
  const currentSession = useMemo(
    () => sessions.find((session) => session.is_current) ?? sessions[0],
    [sessions]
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
    settings.notifyAnnouncements,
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

  const handleSavePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!currentPassword.trim()) {
      setPasswordError('Enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Your new password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('The two new passwords do not match.');
      return;
    }

    setPasswordError('');
    setPasswordSaving(true);
    try {
      await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setDialog(null);
      setNotice('Your password was updated.');
    } catch (error) {
      const data = (
        error as { response?: { data?: Record<string, string[]> } }
      )?.response?.data;
      const first = data ? Object.values(data)[0] : undefined;
      setPasswordError(
        (Array.isArray(first) && first[0]) ||
          'Could not update your password.'
      );
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleSendFeedback = (event: React.FormEvent) => {
    event.preventDefault();
    if (!feedback.trim()) return;
    setFeedback('');
    setFeedbackSent(true);
    setDialog(null);
  };

  const handleLogout = async () => {
    await signOut();
  };

  const handleRestoreDefaults = () => {
    resetSettings();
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
          hint={theme === 'dark' ? 'Dark' : 'Light'}
          onClick={() => setPanel('appearance')}
        />,
        <SettingsTile
          key="notifications"
          icon={<Bell size={20} />}
          label="Notifications"
          about="Choose what ISMP tells you about."
          hint={`${notificationsOn} of 3 on`}
          onClick={() => setPanel('notifications')}
        />,
        <SettingsTile
          key="security"
          icon={<ShieldCheck size={20} />}
          label="Security"
          about="Password, sign-in alerts and devices."
          hint={settings.twoFactor ? 'Two-factor on' : 'Two-factor off'}
          onClick={() => setPanel('security')}
        />,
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
          key="help"
          icon={<LifeBuoy size={20} />}
          label="Help and feedback"
          about="Guides, support and your ideas."
          onClick={() => setPanel('help')}
        />,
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
        <SettingsTile
          key="logout"
          icon={<LogOut size={20} />}
          label="Log out"
          about="End your session on this browser."
          tone="danger"
          onClick={() => {
            setLogoutStage('confirm');
          }}
        />,
      ],
    },
  ];

  return (
    <div className="page-shell settings-page">
      <AppHeader showBack />

      <header className="settings-hero">
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">
          Manage your account, notifications and security.
        </p>
      </header>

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

        <button
          type="button"
          className="settings-banner__edit"
          onClick={() => navigate('/profile')}
        >
          <Pencil size={15} aria-hidden="true" />
          Edit profile
        </button>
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
          </div>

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
              <span className="settings-row__label">School announcements</span>
              <span className="settings-row__desc">
                Campus-wide notices and service-hour changes.
              </span>
            </span>
            <Toggle
              label="School announcements"
              checked={settings.notifyAnnouncements}
              onChange={(next) => updateSettings({ notifyAnnouncements: next })}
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

      <Modal open={panel === 'security'} onClose={closePanel} title="Security" variant="center">
        <div className="settings-panel">
          <div className="settings-row">
            <span className="settings-row__text">
              <span className="settings-row__label">Password</span>
              <span className="settings-row__desc">
                Last changed: {formatMoment(dto?.password_changed_at)}
              </span>
            </span>
            <button
              type="button"
              className="btn btn-ghost settings-row__btn"
              onClick={() => {
                setPasswordError('');
                setDialog('password');
              }}
            >
              <KeyRound size={15} aria-hidden="true" />
              Change
            </button>
          </div>

          <div className="settings-row">
            <span className="settings-row__text">
              <span className="settings-row__label">
                Two-factor authentication
                <span className="settings-badge">Recommended</span>
              </span>
              <span className="settings-row__desc">
                Ask for a code from your phone at sign-in.
              </span>
            </span>
            <Toggle
              label="Two-factor authentication"
              checked={settings.twoFactor}
              onChange={(next) => updateSettings({ twoFactor: next })}
            />
          </div>

          <div className="settings-row">
            <span className="settings-row__text">
              <span className="settings-row__label">Login alerts</span>
              <span className="settings-row__desc">
                Email me when a new device signs in.
              </span>
            </span>
            <Toggle
              label="Login alerts"
              checked={settings.loginAlerts}
              onChange={(next) => updateSettings({ loginAlerts: next })}
            />
          </div>

          <div className="settings-row">
            <span className="settings-row__text">
              <span className="settings-row__label">This device</span>
              <span className="settings-row__desc">
                {currentSession
                  ? `${currentSession.device} · ${currentSession.network}`
                  : 'Reading your signed-in devices…'}
              </span>
            </span>
            <span className="settings-badge settings-badge--active">
              <Smartphone size={13} aria-hidden="true" />
              Current
            </span>
          </div>

          {sessions.length > 1 && (
            <ul className="settings-device-list">
              {sessions.map((session) => (
                <li key={session.id} className="settings-row">
                  <span className="settings-row__text">
                    <span className="settings-row__label">
                      {session.device}
                    </span>
                    <span className="settings-row__desc">
                      {session.network} · active {formatMoment(session.last_active)}
                    </span>
                  </span>
                  {session.is_current ? (
                    <span className="settings-badge settings-badge--active">
                      Current
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost settings-row__btn"
                      onClick={() => {
                        void revokeSession(session.id).then((ok) => {
                          setNotice(
                            ok
                              ? `Signed out of ${session.device}.`
                              : 'Could not sign that device out.'
                          );
                        });
                      }}
                    >
                      <LogOut size={14} aria-hidden="true" />
                      Sign out
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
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

      <Modal open={panel === 'help'} onClose={closePanel} title="Help and feedback" variant="center">
        <div className="settings-panel">
          <div className="settings-row">
            <span className="settings-row__text">
              <span className="settings-row__label">Help centre</span>
              <span className="settings-row__desc">
                Answers and guides for every department.
              </span>
            </span>
            <button
              type="button"
              className="btn btn-ghost settings-row__btn"
              onClick={() => navigate('/faqs')}
            >
              <BookOpen size={15} aria-hidden="true" />
              Open
            </button>
          </div>

          <div className="settings-row">
            <span className="settings-row__text">
              <span className="settings-row__label">Contact support</span>
              <span className="settings-row__desc">
                {appInfo.support_email}
              </span>
            </span>
            <a
              className="btn btn-ghost settings-row__btn"
              href={`mailto:${appInfo.support_email}`}
            >
              <Mail size={15} aria-hidden="true" />
              Email
            </a>
          </div>

          <div className="settings-row">
            <span className="settings-row__text">
              <span className="settings-row__label">Send feedback</span>
              <span className="settings-row__desc">
                Report a problem or suggest an idea.
              </span>
            </span>
            <button
              type="button"
              className="btn btn-ghost settings-row__btn"
              onClick={() => setDialog('feedback')}
            >
              <MessageSquare size={15} aria-hidden="true" />
              Write
            </button>
          </div>

          {feedbackSent && (
            <p className="settings-notice settings-notice--inline" role="status">
              <CheckIcon />
              Thanks! Your feedback was sent to the ISMP team.
            </p>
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
      {/* Change password                                               */}
      {/* ------------------------------------------------------------ */}
      <Modal
        open={dialog === 'password'}
        onClose={() => setDialog(null)}
        title="Change password"
        variant="center"
      >
        <form className="settings-dialog-form" onSubmit={handleSavePassword}>
          <label className="settings-dialog-field">
            <span>Current password</span>
            <input
              type="password"
              value={currentPassword}
              autoComplete="current-password"
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </label>

          <label className="settings-dialog-field">
            <span>New password</span>
            <input
              type="password"
              value={newPassword}
              autoComplete="new-password"
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </label>

          <label className="settings-dialog-field">
            <span>Confirm new password</span>
            <input
              type="password"
              value={confirmPassword}
              autoComplete="new-password"
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </label>

          {passwordError && (
            <p className="settings-dialog-error" role="alert">
              {passwordError}
            </p>
          )}

          <div className="settings-dialog-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setDialog(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={passwordSaving}
            >
              {passwordSaving ? 'Updating…' : 'Update password'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ------------------------------------------------------------ */}
      {/* Send feedback                                                 */}
      {/* ------------------------------------------------------------ */}
      <Modal
        open={dialog === 'feedback'}
        onClose={() => setDialog(null)}
        title="Send feedback"
        variant="center"
      >
        <form className="settings-dialog-form" onSubmit={handleSendFeedback}>
          <label className="settings-dialog-field">
            <span>What would you like to tell us?</span>
            <textarea
              rows={5}
              value={feedback}
              placeholder="Tell us what worked, what did not, or what you would like to see next..."
              onChange={(event) => setFeedback(event.target.value)}
            />
          </label>

          <div className="settings-dialog-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setDialog(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!feedback.trim()}
            >
              <MessageSquare size={15} aria-hidden="true" />
              Send feedback
            </button>
          </div>
        </form>
      </Modal>

      {/* ------------------------------------------------------------ */}
      {/* Log out confirmation                                          */}
      {/* ------------------------------------------------------------ */}
      <Modal
        open={logoutStage === 'confirm'}
        onClose={() => setLogoutStage(null)}
        title="Log out of ISMP?"
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setLogoutStage(null)}
            >
              Stay signed in
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={handleLogout}
            >
              <LogOut size={15} aria-hidden="true" />
              Yes, log out
            </button>
          </>
        }
      >
        {logoutError && <p role="alert">{logoutError}</p>}
        <p className="settings-dialog-text">
          {isSsoEnabled()
            ? 'You will be signed out of ISMP on this browser. Your profile details go back to the defaults and your notification feed is cleared.'
            : 'You will be signed out on this device. Your profile details go back to the defaults and your notification feed is cleared.'}
        </p>
        <p className="settings-dialog-text">
          Tickets you already submitted stay on the school’s records.
        </p>
      </Modal>

      <BottomNav />
    </div>
  );
};

/* Small inline check mark used in confirmations. */
function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="settings-check"
    >
      <circle cx="12" cy="12" r="10" fill="currentColor" opacity="0.15" />
      <path
        d="M8 12.5l2.5 2.5L16 9.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default Settings;
