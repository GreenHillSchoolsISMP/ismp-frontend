import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Admindashboard.css';
import { NavMenuButton } from '../../components/NavMenuButton';
import {
  addSlaHoliday,
  fetchSlaConfig,
  removeSlaHoliday,
  saveSlaTargets,
  saveSlaWorkingHours,
  type SlaBreakDto,
  type SlaConfigDto,
  type SlaHolidayDto,
  type SlaPriority,
} from '../../api/slaConfig';
import { errorMessage, isApiError } from '../Requests/apiErrors';

const PRIORITIES: SlaPriority[] = ['P1', 'P2', 'P3', 'P4'];
const FALLBACK_LABELS: Record<SlaPriority, string> = {
  P1: 'Critical',
  P2: 'High',
  P3: 'Medium',
  P4: 'Low',
};
const EMPTY_TARGETS: Record<SlaPriority, string> = { P1: '', P2: '', P3: '', P4: '' };

interface DayForm {
  weekday: number;
  label: string;
  working: boolean;
  start: string;
  end: string;
  /** Kept as the server has them: this page does not edit breaks. */
  breaks: SlaBreakDto[];
}

const hoursFromMinutes = (minutes: number | null): string =>
  minutes === null ? '' : String(Math.round((minutes / 60) * 100) / 100);

const minutesFromHours = (hours: string): number => Math.round(Number(hours) * 60);

function formFromConfig(config: SlaConfigDto) {
  const targets = { ...EMPTY_TARGETS };
  const labels = { ...FALLBACK_LABELS };
  for (const target of config.default_targets) {
    targets[target.priority] = hoursFromMinutes(target.target_minutes);
    labels[target.priority] = target.label;
  }
  const days: DayForm[] = config.working_hours.map((day) => ({
    weekday: day.weekday,
    label: day.label,
    working: day.is_working_day,
    start: day.start ?? '08:00',
    end: day.end ?? '17:00',
    breaks: day.breaks,
  }));
  return { targets, labels, days, holidays: config.holidays, timeZone: config.time_zone };
}

export const SlaConfigurationPage: React.FC = () => {
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [timeZone, setTimeZone] = useState('');
  const [labels, setLabels] = useState(FALLBACK_LABELS);
  const [targets, setTargets] = useState(EMPTY_TARGETS);
  const [days, setDays] = useState<DayForm[]>([]);
  const [holidays, setHolidays] = useState<SlaHolidayDto[]>([]);
  const [holidayName, setHolidayName] = useState('');
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayBusy, setHolidayBusy] = useState(false);
  const [holidayError, setHolidayError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);

    fetchSlaConfig(controller.signal)
      .then((config) => {
        if (!active) return;
        const form = formFromConfig(config);
        setTimeZone(form.timeZone);
        setLabels(form.labels);
        setTargets(form.targets);
        setDays(form.days);
        setHolidays(form.holidays);
        setLoadError(null);
      })
      .catch((cause: unknown) => {
        if (!active || (isApiError(cause) && cause.code === 'aborted')) return;
        setLoadError(errorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt]);

  const updateDay = (weekday: number, changes: Partial<DayForm>) => {
    setDays((current) =>
      current.map((day) => (day.weekday === weekday ? { ...day, ...changes } : day))
    );
  };

  const addHoliday = async () => {
    const name = holidayName.trim();
    if (!name || !holidayDate) return;
    setHolidayBusy(true);
    setHolidayError('');
    try {
      const created = await addSlaHoliday(holidayDate, name);
      setHolidays((current) =>
        [...current, created].sort((a, b) => a.date.localeCompare(b.date))
      );
      setHolidayName('');
      setHolidayDate('');
    } catch (cause) {
      setHolidayError(errorMessage(cause));
    } finally {
      setHolidayBusy(false);
    }
  };

  const removeHoliday = async (holiday: SlaHolidayDto) => {
    setHolidayBusy(true);
    setHolidayError('');
    try {
      await removeSlaHoliday(holiday.id);
      setHolidays((current) => current.filter((item) => item.id !== holiday.id));
    } catch (cause) {
      setHolidayError(errorMessage(cause));
    } finally {
      setHolidayBusy(false);
    }
  };

  const saveConfiguration = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaveMessage('');

    const targetPayload = [];
    for (const priority of PRIORITIES) {
      const minutes = minutesFromHours(targets[priority]);
      if (!targets[priority].trim() || !Number.isFinite(minutes) || minutes < 1) {
        setSaveError(`Enter a response time for ${priority}.`);
        return;
      }
      targetPayload.push({ priority, target_minutes: minutes });
    }
    if (!days.some((day) => day.working)) {
      setSaveError('Select at least one working day.');
      return;
    }
    const backwards = days.find((day) => day.working && day.start >= day.end);
    if (backwards) {
      setSaveError(`On ${backwards.label}, the end time must be later than the start time.`);
      return;
    }

    setSaving(true);
    setSaveError('');
    try {
      await saveSlaTargets(targetPayload);
      await saveSlaWorkingHours(
        days.map((day) => ({
          weekday: day.weekday,
          is_working_day: day.working,
          start: day.working ? day.start : null,
          end: day.working ? day.end : null,
          breaks: day.working ? day.breaks : [],
        }))
      );
      setSaveMessage('SLA settings saved.');
    } catch (cause) {
      setSaveError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  const canAddHoliday =
    !holidayBusy &&
    holidayName.trim().length > 0 &&
    holidayDate.length > 0 &&
    !holidays.some((holiday) => holiday.date === holidayDate);

  const ready = days.length > 0;

  return (
    <main className="admin-main-content admin-sla-page">
      <header className="sla-page-header">
        <div className="nav-lead">
          <NavMenuButton />
          <div>
            <h1 className="admin-topbar-title">SLA Configuration</h1>
            <p>Set response targets, school working hours, and holidays.</p>
          </div>
        </div>
        <button className="admin-btn-secondary" onClick={() => navigate('/admin')}>
          Back to dashboard
        </button>
      </header>

      <section className="admin-section-card sla-configuration-card" aria-labelledby="sla-config-title">
        <h2 id="sla-config-title">Configure SLA Timers</h2>

        {!ready && loading && <p className="sla-field-help">Loading SLA settings…</p>}
        {!ready && !loading && loadError && (
          <p className="sla-field-error" role="alert">
            Unable to load the SLA settings: {loadError}{' '}
            <button type="button" onClick={() => setAttempt((current) => current + 1)}>
              Retry
            </button>
          </p>
        )}

        {ready && (
          <form onSubmit={saveConfiguration}>
            <p className="sla-field-help">
              Changes apply to tickets from now on. Deadlines already set on
              existing tickets are not recalculated.
            </p>

            <fieldset className="sla-settings-group">
              <legend>Response targets</legend>
              {PRIORITIES.map((priority) => (
                <label className="sla-inline-field" key={priority}>
                  {priority} · {labels[priority]} response time (working hours)
                  <input
                    type="number"
                    min="0.25"
                    step="0.25"
                    value={targets[priority]}
                    onChange={(event) =>
                      setTargets({ ...targets, [priority]: event.target.value })
                    }
                  />
                </label>
              ))}
            </fieldset>

            <fieldset className="sla-settings-group">
              <legend>School working hours</legend>
              <p className="sla-field-help">
                SLA time is counted only on working days and within each day's hours.
              </p>
              {days.map((day) => (
                <div className="sla-day-row" key={day.weekday}>
                  <label>
                    <input
                      type="checkbox"
                      checked={day.working}
                      onChange={() => updateDay(day.weekday, { working: !day.working })}
                    />
                    {day.label}
                  </label>
                  <input
                    type="time"
                    aria-label={`${day.label} start time`}
                    value={day.start}
                    disabled={!day.working}
                    onChange={(event) => updateDay(day.weekday, { start: event.target.value })}
                  />
                  <input
                    type="time"
                    aria-label={`${day.label} end time`}
                    value={day.end}
                    disabled={!day.working}
                    onChange={(event) => updateDay(day.weekday, { end: event.target.value })}
                  />
                  {day.working && day.breaks.length > 0 && (
                    <small className="sla-field-help">
                      {day.breaks
                        .map((item) => `${item.label || 'Break'} ${item.start}–${item.end}`)
                        .join(', ')}
                    </small>
                  )}
                </div>
              ))}
              <p className="sla-timezone">
                Time zone: {timeZone}
                {timeZone === 'Africa/Kampala' ? ' (East Africa Time, UTC+03:00)' : ''}
              </p>
            </fieldset>

            <fieldset className="sla-settings-group">
              <legend>Holidays</legend>
              <p className="sla-field-help">
                Tickets are not measured against SLA targets on listed dates.
                Holidays are added and removed straight away.
              </p>
              <div className="sla-holiday-entry">
                <label>
                  Holiday name
                  <input
                    type="text"
                    value={holidayName}
                    onChange={(event) => setHolidayName(event.target.value)}
                    placeholder="e.g. Independence Day"
                  />
                </label>
                <label>
                  Date
                  <input
                    type="date"
                    value={holidayDate}
                    onChange={(event) => setHolidayDate(event.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="admin-btn-secondary"
                  disabled={!canAddHoliday}
                  onClick={addHoliday}
                >
                  Add holiday
                </button>
              </div>
              {holidayDate && holidays.some((holiday) => holiday.date === holidayDate) && (
                <p className="sla-field-error" role="alert">
                  A holiday is already set for this date.
                </p>
              )}
              {holidayError && (
                <p className="sla-field-error" role="alert">
                  {holidayError}
                </p>
              )}
              {holidays.length > 0 ? (
                <ul className="sla-holiday-list">
                  {holidays.map((holiday) => (
                    <li key={holiday.id}>
                      <span>
                        {holiday.name} — {holiday.date}
                      </span>
                      <button
                        type="button"
                        className="sla-remove-holiday"
                        aria-label={`Remove ${holiday.name}`}
                        disabled={holidayBusy}
                        onClick={() => removeHoliday(holiday)}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="sla-field-help">No holidays added.</p>
              )}
            </fieldset>

            {saveError && (
              <p className="sla-field-error" role="alert">
                {saveError}
              </p>
            )}
            {saveMessage && (
              <p className="sla-save-message" role="status">
                {saveMessage}
              </p>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.5rem' }}>
              <button type="submit" className="admin-btn-dark" disabled={saving}>
                {saving ? 'Saving…' : 'Save settings'}
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
};

export default SlaConfigurationPage;