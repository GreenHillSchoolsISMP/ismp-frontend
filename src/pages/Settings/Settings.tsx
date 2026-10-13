import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  ExternalLink,
  Info,
  KeyRound,
  LifeBuoy,
  LogOut,
  Mail,
  MessageSquare,
  Moon,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Undo2,
  UserRound,
} from 'lucide-react';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import { Modal } from '../../components/Modal';
import { useTheme } from '../../context/ThemeContext';
import { useUser } from '../../context/UserContext';
import { useSettings } from '../../context/SettingsContext';
import { useNotifications, useTickets } from '../../context/AppDataContext';
import { formatRelative } from '../../utils/format';
import './Settings.css';

const APP_VERSION = '1.4.0';
const APP_BUILD = '2026.10.12';
const SUPPORT_EMAIL = 'support@greenhill.edu';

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

interface SettingsCardProps {
  id: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

const SettingsCard: React.FC<SettingsCardProps> = ({
  id,
  icon,
  title,
  subtitle,
  children,
}) => (
  <section className="settings-card" aria-labelledby={id}>
    <header className="settings-card__head">
      <span className="settings-card__icon" aria-hidden="true">
        {icon}
      </span>
      <span className="settings-card__text">
        <h2 className="settings-card__title" id={id}>
          {title}
        </h2>
        <p className="settings-card__subtitle">{subtitle}</p>
      </span>
    </header>
    <div className="settings-card__body">{children}</div>
  </section>
);

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export const Settings: React.FC = () => {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const { profile, resetProfile } = useUser();
  const { settings, updateSettings, resetSettings } = useSettings();
  const { clearAll } = useNotifications();
  const { tickets, deletedTickets, restoreTicket, purgeTicket, emptyBin } =
    useTickets();

  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState<'password' | 'feedback' | null>(null);
  const [logoutStage, setLogoutStage] = useState<'confirm' | 'done' | null>(
    null
  );

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const [feedback, setFeedback] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  const binSize = useMemo(
    () => formatBytes(JSON.stringify(deletedTickets).length),
    [deletedTickets]
  );

  const handleSavePassword = (event: React.FormEvent) => {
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
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setDialog(null);
    setNotice('Your password was updated.');
  };

  const handleSendFeedback = (event: React.FormEvent) => {
    event.preventDefault();
    if (!feedback.trim()) return;
    setFeedback('');
    setFeedbackSent(true);
    setDialog(null);
  };

  const handleLogout = () => {
    resetProfile();
    clearAll();
    setLogoutStage('done');
  };

  const handleRestoreDefaults = () => {
    resetSettings();
    setNotice('Default settings restored.');
  };

  return (
    <div className="page-shell settings-page">
      <AppHeader showBack />

      <header className="settings-hero">
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">
          Signed in as <strong>@{profile.username}</strong>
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

      <div className="settings-grid">
        {/* ---------------------------------------------------------- */}
        {/* Appearance                                                 */}
        {/* ---------------------------------------------------------- */}
        <SettingsCard
          id="settings-appearance"
          icon={<Sun size={18} />}
          title="Appearance"
          subtitle="How ISMP looks and moves on this device."
        >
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
        </SettingsCard>

        {/* ---------------------------------------------------------- */}
        {/* Notifications                                              */}
        {/* ---------------------------------------------------------- */}
        <SettingsCard
          id="settings-notifications"
          icon={<Bell size={18} />}
          title="Notifications"
          subtitle="Choose what lands in your feed and inbox."
        >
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
              <span className="settings-row__label">Weekly email digest</span>
              <span className="settings-row__desc">
                A Monday summary of everything you tracked.
              </span>
            </span>
            <Toggle
              label="Weekly email digest"
              checked={settings.notifyEmailDigest}
              onChange={(next) => updateSettings({ notifyEmailDigest: next })}
            />
          </div>

          <button
            type="button"
            className="btn btn-ghost settings-inline-action"
            onClick={() => navigate('/notifications')}
          >
            <Bell size={15} aria-hidden="true" />
            Open notifications
          </button>
        </SettingsCard>

        {/* ---------------------------------------------------------- */}
        {/* Security                                                   */}
        {/* ---------------------------------------------------------- */}
        <SettingsCard
          id="settings-security"
          icon={<ShieldCheck size={18} />}
          title="Security"
          subtitle="Password, sign-in alerts and this device."
        >
          <div className="settings-row">
            <span className="settings-row__text">
              <span className="settings-row__label">Password</span>
              <span className="settings-row__desc">
                Last changed 3 months ago.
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
                Chrome · GreenHill Kibuli Campus network
              </span>
            </span>
            <span className="settings-badge settings-badge--active">
              <Smartphone size={13} aria-hidden="true" />
              Current
            </span>
          </div>
        </SettingsCard>

        {/* ---------------------------------------------------------- */}
        {/* Bin storage                                                */}
        {/* ---------------------------------------------------------- */}
        <SettingsCard
          id="settings-bin"
          icon={<Trash2 size={18} />}
          title="Bin storage"
          subtitle="Deleted ticket details you can still recover."
        >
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

          {deletedTickets.length === 0 ? (
            <p className="settings-empty">
              The bin is empty. Tickets you delete from <strong>My Requests</strong>{' '}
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
                        onClick={() => restoreTicket(ticket.id)}
                      >
                        <Undo2 size={14} aria-hidden="true" />
                        Restore
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger settings-row__btn"
                        onClick={() => purgeTicket(ticket.id)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                className="btn btn-danger settings-inline-action"
                onClick={() => {
                  emptyBin();
                  setNotice('The bin was emptied.');
                }}
              >
                <Trash2 size={15} aria-hidden="true" />
                Empty bin permanently
              </button>
            </>
          )}
        </SettingsCard>

        {/* ---------------------------------------------------------- */}
        {/* About the system                                           */}
        {/* ---------------------------------------------------------- */}
        <SettingsCard
          id="settings-about"
          icon={<Info size={18} />}
          title="About the system"
          subtitle="Version details and legal information."
        >
          <dl className="settings-facts">
            <div>
              <dt>Application</dt>
              <dd>GreenHill ISMP</dd>
            </div>
            <div>
              <dt>Version</dt>
              <dd>{APP_VERSION}</dd>
            </div>
            <div>
              <dt>Build</dt>
              <dd>{APP_BUILD}</dd>
            </div>
            <div>
              <dt>Environment</dt>
              <dd>Production</dd>
            </div>
            <div>
              <dt>Campus</dt>
              <dd>{profile.campus}</dd>
            </div>
          </dl>

          <div className="settings-links">
            <a className="settings-link" href="/faqs">
              <BookOpen size={15} aria-hidden="true" />
              <span>
                Terms of use
                <em>Rules for using the school service desk</em>
              </span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
            <a className="settings-link" href="/faqs">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>
                Privacy notice
                <em>How we store your report details</em>
              </span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
            <a className="settings-link" href="/faqs">
              <Info size={15} aria-hidden="true" />
              <span>
                Open-source licences
                <em>Libraries that power ISMP</em>
              </span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>
        </SettingsCard>

        {/* ---------------------------------------------------------- */}
        {/* Help and feedback                                          */}
        {/* ---------------------------------------------------------- */}
        <SettingsCard
          id="settings-help"
          icon={<LifeBuoy size={18} />}
          title="Help and feedback"
          subtitle="Get answers or tell us what to improve."
        >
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
              <span className="settings-row__desc">{SUPPORT_EMAIL}</span>
            </span>
            <a
              className="btn btn-ghost settings-row__btn"
              href={`mailto:${SUPPORT_EMAIL}`}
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
        </SettingsCard>

        {/* ---------------------------------------------------------- */}
        {/* Account                                                    */}
        {/* ---------------------------------------------------------- */}
        <SettingsCard
          id="settings-account"
          icon={<UserRound size={18} />}
          title="Account"
          subtitle="Your account details and session."
        >
          <div className="settings-row">
            <span className="settings-row__text">
              <span className="settings-row__label">{profile.email}</span>
              <span className="settings-row__desc">
                {profile.role} · {profile.department}
              </span>
            </span>
            <button
              type="button"
              className="btn btn-ghost settings-row__btn"
              onClick={() => navigate('/profile')}
            >
              <UserRound size={15} aria-hidden="true" />
              Profile
            </button>
          </div>

          <button
            type="button"
            className="btn btn-danger settings-inline-action"
            onClick={() => setLogoutStage('confirm')}
          >
            <LogOut size={15} aria-hidden="true" />
            Log out
          </button>

          <button
            type="button"
            className="btn btn-ghost settings-inline-action"
            onClick={handleRestoreDefaults}
          >
            <RotateCcw size={15} aria-hidden="true" />
            Restore default settings
          </button>
        </SettingsCard>
      </div>

      {/* ------------------------------------------------------------ */}
      {/* Change password                                               */}
      {/* ------------------------------------------------------------ */}
      <Modal
        open={dialog === 'password'}
        onClose={() => setDialog(null)}
        title="Change password"
        variant="sheet"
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
            <button type="submit" className="btn btn-primary">
              Update password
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
        variant="sheet"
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
        <p className="settings-dialog-text">
          You will be signed out on this device. Your profile details go back to
          the defaults and your notification feed is cleared.
        </p>
        <p className="settings-dialog-text">
          Tickets you already submitted stay on the school’s records.
        </p>
      </Modal>

      {/* ------------------------------------------------------------ */}
      {/* Signed out                                                    */}
      {/* ------------------------------------------------------------ */}
      <Modal
        open={logoutStage === 'done'}
        onClose={() => setLogoutStage(null)}
        title="Signed out"
        footer={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setLogoutStage(null);
              navigate('/');
            }}
          >
            <LogOut size={15} aria-hidden="true" />
            Back to home
          </button>
        }
      >
        <p className="settings-dialog-text">
          <CheckIcon />
          You have been signed out of ISMP.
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
