import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Check, EyeOff } from 'lucide-react';
import {
  getPublicNotificationSettings,
  savePublicNotificationSettings,
  type NotificationPrefKey,
  type NotificationPrefs,
  type PublicNotificationSettings,
  type PublicReportTicket,
} from '../../../api/publicReport';
import {
  ANONYMOUS_NOTIFICATIONS_MESSAGE,
  NOT_AVAILABLE_MESSAGE,
  NOTIFICATION_EVENTS,
  NOTIFICATION_SAVED_MESSAGE,
  NOTIFICATION_SAVED_MS,
} from '../notifications';
import {
  TICKET_MISMATCH_MESSAGE,
  TRACK_FAILED_MESSAGE,
  trackQuery,
  type TrackIdentity,
} from '../tracking';
import { NotificationToggle } from './NotificationToggle';

interface NotificationSettingsCardProps {
  /** The report the switches belong to, already matched to this person. */
  ticket: PublicReportTicket;
  /** How this person proved the report is theirs; kept for the save request. */
  identity: TrackIdentity;
}

/** What went wrong, and whether it is an error or just news. */
interface Problem {
  message: string;
  alert: boolean;
}

/**
 * The switches for one report: how updates go out, and which moments are worth
 * a message. Anonymous reports have no contact details, so they get an
 * explanation instead of a form.
 */
export function NotificationSettingsCard({
  ticket,
  identity,
}: NotificationSettingsCardProps) {
  const anonymous = identity.mode === 'anon';

  const [settings, setSettings] = useState<PublicNotificationSettings | null>(null);
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [loading, setLoading] = useState(!anonymous);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (anonymous) return;

    let live = true;
    setSettings(null);
    setPrefs(null);
    setProblem(null);
    setSaved(false);
    setLoading(true);

    getPublicNotificationSettings(trackQuery(identity, ticket.ticketNumber))
      .then((outcome) => {
        if (!live) return;
        if (outcome.status === 'found') {
          setSettings(outcome.settings);
          setPrefs(outcome.settings.prefs);
          return;
        }
        setProblem(
          outcome.status === 'unavailable'
            ? { message: NOT_AVAILABLE_MESSAGE, alert: false }
            : { message: TICKET_MISMATCH_MESSAGE, alert: true }
        );
      })
      .catch(() => {
        if (live) setProblem({ message: TRACK_FAILED_MESSAGE, alert: true });
      })
      .finally(() => {
        if (live) setLoading(false);
      });

    return () => {
      live = false;
    };
  }, [anonymous, identity, ticket.ticketNumber]);

  // The confirmation is a passing note, not a state the screen stays in.
  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(false), NOTIFICATION_SAVED_MS);
    return () => window.clearTimeout(timer);
  }, [saved]);

  const change = (key: NotificationPrefKey, value: boolean) => {
    setPrefs((current) => (current ? { ...current, [key]: value } : current));
    setSaved(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!prefs || saving) return;

    setSaving(true);
    setProblem(null);
    setSaved(false);
    try {
      const outcome = await savePublicNotificationSettings(
        trackQuery(identity, ticket.ticketNumber),
        prefs
      );
      if (outcome.status === 'saved') {
        setPrefs(outcome.prefs);
        setSaved(true);
        return;
      }
      setProblem(
        outcome.status === 'unavailable'
          ? { message: NOT_AVAILABLE_MESSAGE, alert: false }
          : { message: TICKET_MISMATCH_MESSAGE, alert: true }
      );
    } catch {
      setProblem({ message: TRACK_FAILED_MESSAGE, alert: true });
    } finally {
      setSaving(false);
    }
  };

  const notice = problem ? (
    <p
      className={`pr-notice ${problem.alert ? 'pr-notice-bad' : 'pr-notice-info'} pr-prefs-note`}
      role={problem.alert ? 'alert' : 'status'}
    >
      <AlertCircle className="pr-ico" aria-hidden="true" />
      <span>{problem.message}</span>
    </p>
  ) : null;

  if (anonymous) {
    return (
      <p className="pr-notice pr-notice-info pr-prefs-note" role="status">
        <EyeOff className="pr-ico" aria-hidden="true" />
        <span>{ANONYMOUS_NOTIFICATIONS_MESSAGE}</span>
      </p>
    );
  }

  if (loading) {
    return (
      <p className="pr-panel-status pr-prefs-note" role="status">
        Loading your notification settings…
      </p>
    );
  }

  if (!settings || !prefs) return notice;

  const channels: { key: NotificationPrefKey; label: string; hint: string }[] = [
    {
      key: 'sms',
      label: 'SMS',
      hint: settings.phone ? `To ${settings.phone}` : 'To the number you gave',
    },
    {
      key: 'whatsapp',
      label: 'WhatsApp',
      hint: 'To the same number',
    },
    {
      key: 'email',
      label: 'Email',
      hint: settings.hasEmail
        ? 'To the email you gave'
        : 'You didn’t give an email address',
    },
  ];

  return (
    <form className="pr-result pr-prefs" noValidate onSubmit={handleSubmit}>
      <h3 className="pr-result-h">Send updates by</h3>
      <div className="pr-toggles">
        {channels.map((channel) => (
          <NotificationToggle
            key={channel.key}
            id={`pr-p-${channel.key}`}
            label={channel.label}
            hint={channel.hint}
            checked={prefs[channel.key]}
            disabled={channel.key === 'email' && !settings.hasEmail}
            onChange={(value) => change(channel.key, value)}
          />
        ))}
      </div>

      <h3 className="pr-result-h pr-prefs-h">Tell me when</h3>
      <div className="pr-toggles">
        {NOTIFICATION_EVENTS.map((event) => (
          <NotificationToggle
            key={event.key}
            id={`pr-p-${event.key}`}
            label={event.label}
            hint={event.hint}
            checked={prefs[event.key]}
            onChange={(value) => change(event.key, value)}
          />
        ))}
      </div>

      {notice}

      <div className="pr-prefs-foot">
        <button type="submit" className="pr-btn pr-btn-navy" disabled={saving}>
          {saving ? 'Saving…' : 'Save settings'}
          <span className="pr-arrow">
            <Check className="pr-ico" aria-hidden="true" />
          </span>
        </button>
      </div>

      {saved ? (
        <p className="pr-toast" role="status">
          {NOTIFICATION_SAVED_MESSAGE}
        </p>
      ) : null}
    </form>
  );
}
