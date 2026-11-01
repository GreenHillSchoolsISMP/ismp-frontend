import { useEffect, useState } from 'react';
import type { Priority, RecentTicket } from '../types';
import { isRecord, createLocalStore } from './localStore';
import {
  isSlaConfiguration,
  readSlaConfiguration,
  type SlaConfiguration,
} from './slaConfiguration';

export type EscalationTier = 0 | 1 | 2 | 3;

export interface TicketEscalationEvent {
  tier: 1 | 2 | 3;
  occurredAt: string;
  reason: string;
}

export interface TicketEscalation {
  ticketId: string;
  startedAt: string;
  currentTier: EscalationTier;
  history: TicketEscalationEvent[];
}

const TICKET_ESCALATIONS_KEY = 'ismp.ticket-escalations.v1';
const DAY_MS = 24 * 60 * 60 * 1000;
const PRIORITY_TIMER: Record<Priority, keyof SlaConfiguration['timers']> = {
  Critical: 'P1',
  High: 'P2',
  Medium: 'P3',
  Low: 'P4',
};
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DATE_FORMATTER = new Intl.DateTimeFormat('en', {
  timeZone: 'Africa/Kampala',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const isTier = (value: unknown): value is EscalationTier =>
  value === 0 || value === 1 || value === 2 || value === 3;

const isEscalationEvent = (value: unknown): value is TicketEscalationEvent =>
  isRecord(value) &&
  (value.tier === 1 || value.tier === 2 || value.tier === 3) &&
  typeof value.occurredAt === 'string' &&
  !Number.isNaN(Date.parse(value.occurredAt)) &&
  typeof value.reason === 'string';

const isTicketEscalation = (value: unknown): value is TicketEscalation =>
  isRecord(value) &&
  typeof value.ticketId === 'string' &&
  typeof value.startedAt === 'string' &&
  !Number.isNaN(Date.parse(value.startedAt)) &&
  isTier(value.currentTier) &&
  Array.isArray(value.history) &&
  value.history.every(isEscalationEvent);

const store = createLocalStore<TicketEscalation>(
  TICKET_ESCALATIONS_KEY,
  isTicketEscalation
);

function localDateKey(timestamp: number): string {
  const parts = DATE_FORMATTER.formatToParts(new Date(timestamp));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function addWorkingDay(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function localTimeToTimestamp(dateKey: string, time: string): number {
  const [year, month, day] = dateKey.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  return Date.UTC(year, month - 1, day, hours - 3, minutes);
}

function workingMillisecondsBetween(
  start: number,
  end: number,
  configuration: SlaConfiguration
): number {
  if (end <= start) return 0;
  const holidayDates = new Set(configuration.holidays.map((holiday) => holiday.date));
  let dateKey = localDateKey(start);
  const lastDateKey = localDateKey(end);
  let elapsed = 0;

  while (dateKey <= lastDateKey) {
    const date = new Date(`${dateKey}T00:00:00Z`);
    const dayName = WEEKDAY_NAMES[date.getUTCDay()];
    if (configuration.workingDays.includes(dayName) && !holidayDates.has(dateKey)) {
      const opensAt = localTimeToTimestamp(dateKey, configuration.startTime);
      const closesAt = localTimeToTimestamp(dateKey, configuration.endTime);
      elapsed += Math.max(0, Math.min(end, closesAt) - Math.max(start, opensAt));
    }
    dateKey = addWorkingDay(dateKey);
  }
  return elapsed;
}

function timestampAfterWorkingMilliseconds(
  start: number,
  duration: number,
  configuration: SlaConfiguration
): number {
  let dateKey = localDateKey(start);
  let remaining = duration;
  const holidayDates = new Set(configuration.holidays.map((holiday) => holiday.date));

  while (remaining > 0) {
    const date = new Date(`${dateKey}T00:00:00Z`);
    const dayName = WEEKDAY_NAMES[date.getUTCDay()];
    if (configuration.workingDays.includes(dayName) && !holidayDates.has(dateKey)) {
      const opensAt = localTimeToTimestamp(dateKey, configuration.startTime);
      const closesAt = localTimeToTimestamp(dateKey, configuration.endTime);
      const segmentStart = Math.max(start, opensAt);
      const available = Math.max(0, closesAt - segmentStart);
      if (remaining <= available) return segmentStart + remaining;
      remaining -= available;
    }
    dateKey = addWorkingDay(dateKey);
  }
  return start;
}

function startingTimestamp(ticket: RecentTicket, now: number): number {
  if (ticket.createdAt) {
    const parsed = Date.parse(ticket.createdAt);
    if (Number.isNaN(parsed)) {
      throw new Error(`Ticket ${ticket.id} has an invalid creation timestamp.`);
    }
    return parsed;
  }
  const relativeAge = ticket.reportedOn.trim().toLowerCase().match(
    /^(\d+)\s*(m|min|minutes?|h|hours?|d|days?)\s*ago$/
  );
  if (!relativeAge) return now;
  const amount = Number(relativeAge[1]);
  const unit = relativeAge[2];
  const duration =
    unit.startsWith('m') ? amount * 60_000 :
    unit.startsWith('h') ? amount * 60 * 60_000 :
    amount * DAY_MS;
  return now - duration;
}

function slaDurationMs(ticket: RecentTicket, configuration: SlaConfiguration): number {
  const timer = Number(configuration.timers[PRIORITY_TIMER[ticket.priority]]);
  if (!Number.isFinite(timer) || timer <= 0) {
    throw new Error(`The SLA response target for ${ticket.priority} priority must be greater than zero.`);
  }
  return timer * 60 * 60_000;
}

export function synchronizeTicketEscalations(
  tickets: RecentTicket[],
  configuration: SlaConfiguration,
  now = Date.now()
): void {
  if (!isSlaConfiguration(configuration)) {
    throw new Error('The saved SLA configuration is invalid.');
  }
  const current = store.getSnapshot();
  const byTicketId = new Map(current.map((item) => [item.ticketId, item]));
  let changed = false;

  for (const ticket of tickets) {
    let escalation = byTicketId.get(ticket.id);
    if (!escalation) {
      if (ticket.status === 'Resolved') continue;
      escalation = {
        ticketId: ticket.id,
        startedAt: new Date(startingTimestamp(ticket, now)).toISOString(),
        currentTier: 0,
        history: [],
      };
      byTicketId.set(ticket.id, escalation);
      changed = true;
    }

    if (ticket.status === 'Resolved' || escalation.currentTier === 3) continue;

    const startedAt = Date.parse(escalation.startedAt);
    const elapsed = workingMillisecondsBetween(startedAt, now, configuration);
    const responseTarget = slaDurationMs(ticket, configuration);
    const reachedTier = Math.min(3, Math.floor(elapsed / responseTarget)) as EscalationTier;
    if (reachedTier <= escalation.currentTier) continue;

    const history = [...escalation.history];
    for (let tier = escalation.currentTier + 1; tier <= reachedTier; tier += 1) {
      history.push({
        tier: tier as 1 | 2 | 3,
        occurredAt: new Date(
          timestampAfterWorkingMilliseconds(startedAt, responseTarget * tier, configuration)
        ).toISOString(),
        reason: `Unresolved past ${tier}× the ${configuration.timers[PRIORITY_TIMER[ticket.priority]]}h SLA target.`,
      });
    }
    byTicketId.set(ticket.id, {
      ...escalation,
      currentTier: reachedTier,
      history,
    });
    changed = true;
  }

  if (changed) store.save([...byTicketId.values()]);
}

export function escalateTicketToTier3(
  ticket: RecentTicket,
  reason: string,
  now = Date.now()
): void {
  const all = store.getSnapshot();
  const current = all.find((item) => item.ticketId === ticket.id);
  if (current?.currentTier === 3) return;

  const startedAt = current?.startedAt ?? new Date(startingTimestamp(ticket, now)).toISOString();
  const history = [...(current?.history ?? [])];
  for (let tier = (current?.currentTier ?? 0) + 1; tier <= 3; tier += 1) {
    history.push({
      tier: tier as 1 | 2 | 3,
      occurredAt: new Date(now).toISOString(),
      reason: `Manually escalated to Tier 3: ${reason}`,
    });
  }
  const escalation: TicketEscalation = {
    ticketId: ticket.id,
    startedAt,
    currentTier: 3,
    history,
  };
  store.save([...all.filter((item) => item.ticketId !== ticket.id), escalation]);
}

export function useTicketEscalations(tickets: RecentTicket[]): {
  escalations: TicketEscalation[];
  error: string | null;
} {
  const escalations = store.useItems();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const synchronize = () => {
      const { configuration, error: configurationError } = readSlaConfiguration();
      if (configurationError) {
        setError(configurationError);
        return;
      }
      try {
        synchronizeTicketEscalations(tickets, configuration);
        setError(null);
      } catch (syncError) {
        setError(
          syncError instanceof Error
            ? syncError.message
            : 'Could not update ticket escalations.'
        );
      }
    };

    synchronize();
    const intervalId = window.setInterval(synchronize, 60_000);
    return () => window.clearInterval(intervalId);
  }, [tickets]);

  return { escalations, error };
}

export function escalationForTicket(
  ticketId: string,
  escalations: TicketEscalation[]
): TicketEscalation | null {
  return escalations.find((item) => item.ticketId === ticketId) ?? null;
}
