import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronRight,
  Info,
  KeyRound,
  LifeBuoy,
  Lock,
  LogOut,
  Mail,
  Moon,
  Palette,
  RotateCcw,
  Send,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import { Modal } from '../../components/Modal';
import { useTheme, type Theme } from '../../context/ThemeContext';
import { useSettings } from '../../context/SettingsContext';
import { useUser } from '../../context/UserContext';
import { useTickets, useNotifications } from '../../context/AppDataContext';
import { formatRelative } from '../../utils/format';
import './Settings.css';

const APP_VERSION = '1.4.0';
const APP_BUILD = '2026.10.12';
const SUPPORT_EMAIL = 'support@greenhill.edu';

/* -------------------------------------------------------------------------- */
/* Small building blocks                                                      */
/* -------------------------------------------------------------------------- */

interface ToggleProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

const Toggle: React.FC<ToggleProps> = ({
  label,
  description,
  checked,
  onChange,
}) => (
  <div className="settings-row">
    <div className="settings-row__text">
      <span className="settings-row__label">{label}</span>
      <span className="settings-row__desc">{description}</span>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`settings-toggle${checked ? ' is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="settings-toggle__knob" />
    </button>
  </div>
);

interface CardProps {
  id: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

const SettingsCard: React.FC<CardProps> = ({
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
      <div>
        <h2 className="settings-card__title" id={id}>
          {title}
        </h2>
        <p className="settings-card__subtitle">{subtitle}</p>
      </div>
    </header>
    <div className="settings-card__body">{children}</div>
  </section>
);

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export const Settings: React.FC = () => {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const { settings, updateSettings, resetSettings } = useSettings();
  const { profile, resetProfile } = useUser();
  const { tickets, deletedTickets, restoreTicket, purgeTicket, emptyBin } =
    useTickets();
  const { clearAll } = useNotifications();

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
  const [notice, setNotice] = useState('');

  const binSize = useMemo(
    () => formatBytes(JSON.stringify(deletedTickets).length),
    [deletedTickets]
  );

  const themeOptions: { value: Theme; label: string; icon: React.ReactNode }[] =
    [
      { value: 'light', label: 'Light', icon: <Sun size={17} /> },
      { value: 'dark', label: 'Dark', icon: <Moon size={17} /> },
    ];

  const handleSavePassword = (event: React.FormEvent) => {
    event.preventDefault();
    if (!currentPassword) {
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
    // Signing out clears the signed-in session: your details go back to
    // defaults and the notification feed is emptied.
    resetProfile();
    clearAll();
    setLogoutStage('done');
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
        <p className="settings-notice" role="status">
          <CheckCircle2 size={15} aria-hidden="true" />
          {notice}
          <button
            type="button"
            className="settings-notice__close"
            aria-label="Dismiss message"
            onClick={() => setNotice('')}
          >
            ×
          </button>
        </p>
      )}

      <div className="settings-grid">
        {/* ------------------------------ Appearance ----------------------- */}
        <SettingsCard
          id="settings-appearance"
          icon={<Palette size={18} />}
          title="Appearance"
          subtitle="Control how the ISMP portal looks on this device."
        >
          <div
            className="settings-segmented"
            role="radiogroup"
            aria-label="Interface theme"
          >
            {themeOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={theme === option.value}
                className={`settings-segment${
                  theme === option.value ? ' is-active' : ''
                }`}
                onClick={() => setTheme(option.value)}
              >
                {option.icon}
                <span>{option.label}</span>
              </button>
            ))}
          </div>
          <p className="settings-hint">
            Currently using the <strong>{theme}</strong> theme. Your choice is
            remembered on this device.
          </p>

          <Toggle
            label="Reduce motion"
            description="Tone down animations and transitions across the app."
            checked={settings.reduceMotion}
            onChange={(next) => updateSettings({ reduceMotion: next })}
          />
        </SettingsCard>

        {/* ---------------------------- Notifications ---------------------- */}
        <SettingsCard
          id="settings-notifications"
          icon={<Bell size={18} />}
          title="Notifications"
          subtitle="Choose what ISMP tells you about."
        >
          <Toggle
            label="Ticket updates"
            description="When a ticket changes status or gets a reply."
            checked={settings.notifyTicketUpdates}
            onChange={(next) => updateSettings({ notifyTicketUpdates: next })}
          />
          <Toggle
            label="Service reminders"
            description="Reminders about scheduled or outstanding service work."
            checked={settings.notifyReminders}
            onChange={(next) => updateSettings({ notifyReminders: next })}
          />
          <Toggle
            label="School announcements"
            description="Campus-wide notices from administration."
            checked={settings.notifyAnnouncements}
            onChange={(next) => updateSettings({ notifyAnnouncements: next })}
          />
          <Toggle
            label="Weekly email digest"
            description="A Monday summary of your tickets by email."
            checked={settings.notifyEmailDigest}
            onChange={(next) => updateSettings({ notifyEmailDigest: next })}
          />

          <div className="settings-inline-action">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => navigate('/notifications')}
            >
              <Bell size={15} aria-hidden="true" />
              Open notifications
            </button>
          </div>
        </SettingsCard>

        {/* ------------------------------ Security ------------------------- */}
        <SettingsCard
          id="settings-security"
          icon={<ShieldCheck size={18} />}
          title="Security"
          subtitle="Keep your GreenHill account protected."
        >
          <div className="settings-row">
            <div className="settings-row__text">
              <span className="settings-row__label">Password</span>
              <span className="settings-row__desc">
                Last changed 3 months ago.
              </span>
            </div>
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

          <Toggle
            label="Two-factor authentication"
            description="Ask for a one-time code when signing in on a new device."
            checked={settings.twoFactor}
            onChange={(next) => updateSettings({ twoFactor: next })}
          />
          <Toggle
            label="Login alerts"
            description="Email me whenever my account is used on a new device."
            checked={settings.loginAlerts}
            onChange={(next) => updateSettings({ loginAlerts: next })}
          />

          <div className="settings-row">
            <div className="settings-row__text">
              <span className="settings-row__label">
                <Smartphone size={14} aria-hidden="true" /> This device
              </span>
              <span className="settings-row__desc">
                Active now · GreenHill network
              </span>
            </div>
            <span className="settings-badge">Current</span>
          </div>
        </SettingsCard>

        {/* -------------------------- Bin / deleted ------------------------ */}
        <SettingsCard
          id="settings-bin"
          icon={<Trash2 size={18} />}
          title="Bin storage"
          subtitle="Tickets you deleted are kept here until you remove them for good."
        >
          <div className="settings-bin-summary">
            <div>
              <strong>{deletedTickets.length}</strong>
              <span>deleted ticket{deletedTickets.length === 1 ? '' : 's'}</span>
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
              The bin is empty. Tickets you delete from{' '}
              <strong>My Requests</strong> show up here with their details, and
              you can restore them any time.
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
                        <RotateCcw size={14} aria-hidden="true" />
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

              <div className="settings-inline-action">
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={emptyBin}
                >
                  <Trash2 size={15} aria-hidden="true" />
                  Empty bin permanently
                </button>
              </div>
            </>
          )}
        </SettingsCard>

        {/* ------------------------------ About ---------------------------- */}
        <SettingsCard
          id="settings-about"
          icon={<Info size={18} />}
          title="About the system"
          subtitle="GreenHill Incident & Service Management Portal."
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
              <dd>Web · student &amp; staff portal</dd>
            </div>
            <div>
              <dt>Campus</dt>
              <dd>{profile.campus}</dd>
            </div>
          </dl>

          <p className="settings-hint">
            ISMP lets students and staff report incidents, request services and
            follow every ticket from submission to resolution.
          </p>

          <div className="settings-links">
            <button type="button" className="settings-link">
              <span>Terms of use</span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
            <button type="button" className="settings-link">
              <span>Privacy policy</span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
            <button type="button" className="settings-link">
              <span>Open-source licences</span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </SettingsCard>

        {/* --------------------------- Help & feedback --------------------- */}
        <SettingsCard
          id="settings-help"
          icon={<LifeBuoy size={18} />}
          title="Help and feedback"
          subtitle="Get answers fast, or tell us how we can improve."
        >
          <div className="settings-links">
            <button
              type="button"
              className="settings-link"
              onClick={() => navigate('/faqs')}
            >
              <span>
                <strong>Help centre &amp; FAQs</strong>
                <em>Answers for every department</em>
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>

            <a className="settings-link" href={`mailto:${SUPPORT_EMAIL}`}>
              <span>
                <strong>Contact support</strong>
                <em>{SUPPORT_EMAIL}</em>
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </a>

            <button
              type="button"
              className="settings-link"
              onClick={() => {
                setFeedbackSent(false);
                setDialog('feedback');
              }}
            >
              <span>
                <strong>Send feedback</strong>
                <em>Report a problem or suggest an idea</em>
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>

          {feedbackSent && (
            <p className="settings-notice settings-notice--inline" role="status">
              <CheckCircle2 size={15} aria-hidden="true" />
              Thanks! Your feedback was sent to the ISMP team.
            </p>
          )}
        </SettingsCard>

        {/* ------------------------------ Account -------------------------- */}
        <SettingsCard
          id="settings-account"
          icon={<Lock size={18} />}
          title="Account"
          subtitle="Sign out of ISMP on this device."
        >
          <div className="settings-row">
            <div className="settings-row__text">
              <span className="settings-row__label">
                <Mail size={14} aria-hidden="true" /> {profile.email}
              </span>
              <span className="settings-row__desc">
                {profile.role} · {profile.department}
              </span>
            </div>
            <button
              type="button"
              className="btn btn-danger settings-row__btn"
              onClick={() => setLogoutStage('confirm')}
            >
              <LogOut size={15} aria-hidden="true" />
              Log out
            </button>
          </div>

          <div className="settings-inline-action">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                resetSettings();
                setNotice('Settings restored to their defaults.');
              }}
            >
              <RotateCcw size={15} aria-hidden="true" />
              Restore default settings
            </button>
          </div>
        </SettingsCard>
      </div>

      {/* ------------------------------ Dialogs --------------------------- */}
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
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              placeholder="••••••••"
            />
          </label>
          <label className="settings-dialog-field">
            <span>New password</span>
            <input
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
              placeholder="At least 8 characters"
            />
          </label>
          <label className="settings-dialog-field">
            <span>Confirm new password</span>
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              placeholder="Repeat the new password"
            />
          </label>

          {passwordError && (
            <p className="settings-dialog-error" role="alert">
              <AlertTriangle size={14} aria-hidden="true" />
              {passwordError}
            </p>
          )}

          <button type="submit" className="btn btn-primary btn-block">
            <ShieldCheck size={16} aria-hidden="true" />
            Update password
          </button>
        </form>
      </Modal>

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
              maxLength={600}
              onChange={(event) => setFeedback(event.target.value)}
              placeholder="Tell us what worked, what did not, or what you would like to see next..."
            />
          </label>
          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={!feedback.trim()}
          >
            <Send size={16} aria-hidden="true" />
            Send feedback
          </button>
        </form>
      </Modal>

      <Modal
        open={logoutStage === 'confirm'}
        onClose={() => setLogoutStage(null)}
        title="Log out of ISMP?"
        variant="center"
        footer={
          <div className="settings-dialog-actions">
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
          </div>
        }
      >
        <p className="settings-dialog-text">
          You will be signed out on this device. Your profile details go back to
          the defaults and your notification feed is cleared.
        </p>
        <p className="settings-dialog-text">
          Tickets you already submitted stay on the school&rsquo;s records.
        </p>
      </Modal>

      <Modal
        open={logoutStage === 'done'}
        onClose={() => setLogoutStage(null)}
        title="Signed out"
        variant="center"
        footer={
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => {
              setLogoutStage(null);
              navigate('/');
            }}
          >
            <CheckCircle2 size={16} aria-hidden="true" />
            Back to home
          </button>
        }
      >
        <p className="settings-dialog-text">
          <CheckCircle2 size={16} aria-hidden="true" /> You have been signed out
          of ISMP.
        </p>
      </Modal>

      <BottomNav />
    </div>
  );
};

export default Settings;
