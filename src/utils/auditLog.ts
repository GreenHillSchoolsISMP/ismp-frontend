import { useEffect, useMemo, useState } from 'react';
import {
  fetchAllAuditLogs,
  fetchAuditLogActions,
  fetchAuditLogActors,
  fetchAuditLogs,
  type AuditLogAction,
} from '../api/auditLog';
import {
  isRequestCancelled,
  toApiError,
  type ApiError,
} from '../api/client';
import { useTicketCommunications } from './ticketCommunications';
import { useTicketMovements } from './ticketMovements';
import { useTicketProgress } from './ticketProgress';
// Internal work notes are administrator-only, never requester-facing.
import { useWorkNotes } from './workNotes';

/**
 * Ticket audit trail, read-only by design.
 *
 * The backend owns the immutable log (`GET /audit-log/`). If the request fails,
 * the page shows changes this device already recorded so the administrator
 * can still trace modifications instead of facing an empty table.
 */

export type AuditActionType =
  | 'created'
  | 'updated'
  | 'status_changed'
  | 'priority_changed'
  | 'assigned'
  | 'reassigned'
  | 'transferred'
  | 'commented'
  | 'work_note_added'
  | 'reporter_feedback'
  | 'attachment_added'
  | 'escalated'
  | 'resolved'
  | 'closed'
  | 'reopened'
  | 'deleted'
  | 'other';

export type AuditActionTone = 'blue' | 'green' | 'amber' | 'rose' | 'slate';

export interface AuditActionMeta {
  label: string;
  tone: AuditActionTone;
}

/** Every action the viewer can name, in the order it is offered as a filter. */
export const AUDIT_ACTIONS: Record<AuditActionType, AuditActionMeta> = {
  created: { label: 'Ticket created', tone: 'blue' },
  updated: { label: 'Ticket updated', tone: 'slate' },
  status_changed: { label: 'Status changed', tone: 'blue' },
  priority_changed: { label: 'Priority changed', tone: 'amber' },
  assigned: { label: 'Assignee set', tone: 'blue' },
  reassigned: { label: 'Ticket reassigned', tone: 'amber' },
  transferred: { label: 'Ticket transferred', tone: 'amber' },
  commented: { label: 'Comment added', tone: 'slate' },
  work_note_added: { label: 'Work note added', tone: 'slate' },
  reporter_feedback: { label: 'Reporter feedback', tone: 'green' },
  attachment_added: { label: 'Attachment added', tone: 'slate' },
  escalated: { label: 'SLA escalated', tone: 'rose' },
  resolved: { label: 'Ticket resolved', tone: 'green' },
  closed: { label: 'Ticket closed', tone: 'green' },
  reopened: { label: 'Ticket reopened', tone: 'rose' },
  deleted: { label: 'Ticket deleted', tone: 'rose' },
  other: { label: 'Other change', tone: 'slate' },
};

export type AuditEntrySource = 'server' | 'device';

export interface AuditEntry {
  id: string;
  /** Ticket number/reference the change belongs to. */
  ticketReference: string;
  ticketTitle?: string;
  actionType: AuditActionType;
  actor: string;
  summary: string;
  /** Ticket field the change touched, e.g. `status`, as the source named it. */
  changedField?: string;
  /** Field value before the change; absent when the field was newly set. */
  previousValue?: string;
  /** Field value the change wrote. */
  newValue?: string;
  /** ISO-8601 timestamp of the change. */
  occurredAt: string;
  source: AuditEntrySource;
  /** Original backend action key, which may not be in the local action list. */
  actionCode?: string;
}

export interface AuditQuery {
  search: string;
  actionType: string | 'all';
  actor?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  viewAll?: boolean;
}

/** Unknown keys from the server fall back to "Other change" instead of vanishing. */
const ACTION_ALIASES: Record<string, AuditActionType> = {
  create: 'created',
  created: 'created',
  ticket_created: 'created',
  update: 'updated',
  updated: 'updated',
  edit: 'updated',
  status: 'status_changed',
  status_change: 'status_changed',
  status_changed: 'status_changed',
  priority: 'priority_changed',
  priority_change: 'priority_changed',
  priority_changed: 'priority_changed',
  assign: 'assigned',
  assigned: 'assigned',
  reassign: 'reassigned',
  reassigned: 'reassigned',
  transfer: 'transferred',
  transferred: 'transferred',
  comment: 'commented',
  commented: 'commented',
  work_note: 'work_note_added',
  work_note_added: 'work_note_added',
  feedback: 'reporter_feedback',
  reporter_feedback: 'reporter_feedback',
  attachment: 'attachment_added',
  attachment_added: 'attachment_added',
  escalate: 'escalated',
  escalated: 'escalated',
  resolve: 'resolved',
  resolved: 'resolved',
  close: 'closed',
  closed: 'closed',
  reopen: 'reopened',
  reopened: 'reopened',
  delete: 'deleted',
  deleted: 'deleted',
  purge: 'deleted',
};

export const toAuditAction = (value: string | null | undefined): AuditActionType =>
  ACTION_ALIASES[(value ?? '').trim().toLowerCase()] ?? 'other';

export const auditActionMeta = (actionType: AuditActionType): AuditActionMeta =>
  AUDIT_ACTIONS[actionType] ?? AUDIT_ACTIONS.other;

/** Ticket fields whose names the backend and this device already agree on. */
const FIELD_LABELS: Record<string, string> = {
  status: 'Status',
  priority: 'Priority',
  assignee: 'Assignee',
  assigned_to: 'Assignee',
  assigned_team: 'Assigned team',
  assignment: 'Assignment',
  department: 'Department',
  category: 'Category',
  subcategory: 'Sub-category',
  title: 'Title',
  description: 'Description',
  location: 'Location',
  campus: 'Campus',
  due_at: 'Due date',
  due_date: 'Due date',
  sla_due_at: 'SLA due date',
  resolution_summary: 'Resolution summary',
  attachment: 'Attachment',
};

/** `assigned_to` → `Assigned to`, so a raw backend key still reads as a label. */
export function auditFieldLabel(field: string): string {
  const key = field.trim();
  const known = FIELD_LABELS[key.toLowerCase().replace(/[\s-]+/g, '_')];
  if (known) return known;

  const words = key.replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Blank values and the stringified nulls some backends send mean "no value". */
const cleanValue = (value: unknown): string | undefined => {
  if (
    value !== null &&
    typeof value !== 'string' &&
    typeof value !== 'number' &&
    typeof value !== 'boolean'
  ) {
    return undefined;
  }
  const trimmed = String(value ?? '').trim();
  return !trimmed || /^(null|none|undefined)$/i.test(trimmed)
    ? undefined
    : trimmed;
};

const firstCleanValue = (...values: unknown[]): string | undefined => {
  for (const value of values) {
    const cleaned = cleanValue(value);
    if (cleaned !== undefined) return cleaned;
  }
  return undefined;
};

const timeOf = (entry: AuditEntry): number => {
  const parsed = Date.parse(entry.occurredAt);
  return Number.isNaN(parsed) ? 0 : parsed;
};

/** Newest change first: the trail reads backwards from now. */
export const sortAuditEntries = (entries: AuditEntry[]): AuditEntry[] =>
  [...entries].sort((a, b) => timeOf(b) - timeOf(a));

function inferMissingPreviousValues(entries: AuditEntry[]): AuditEntry[] {
  const previousValues = new Map<string, string>();
  const chronological = [...entries].reverse();

  return chronological
    .map((entry) => {
      if (!entry.ticketReference || !entry.changedField) return entry;

      const key = `${entry.ticketReference}\u0000${entry.changedField
        .trim()
        .toLowerCase()}`;
      const previousValue = entry.previousValue ?? previousValues.get(key);
      if (entry.newValue !== undefined) {
        previousValues.set(key, entry.newValue);
      }

      return previousValue === entry.previousValue
        ? entry
        : { ...entry, previousValue };
    })
    .reverse();
}

/** Matches the ticket reference, the action, the person and the details. */
export function filterAuditEntries(
  entries: AuditEntry[],
  query: AuditQuery
): AuditEntry[] {
  const needle = query.search.trim().toLowerCase();
  const start = query.startDate
    ? new Date(`${query.startDate}T00:00:00`)
    : null;
  const end = query.endDate ? new Date(`${query.endDate}T00:00:00`) : null;
  if ((start && Number.isNaN(start.getTime())) || (end && Number.isNaN(end.getTime()))) {
    return [];
  }
  if (end) end.setDate(end.getDate() + 1);

  return entries.filter((entry) => {
    if (query.actionType !== 'all') {
      const selectedAction = query.actionType.toLowerCase();
      const rawAction = entry.actionCode?.toLowerCase();
      if (
        entry.actionType !== query.actionType &&
        rawAction !== selectedAction &&
        toAuditAction(rawAction) !== query.actionType
      ) {
        return false;
      }
    }
    if (query.actor && entry.actor !== query.actor) {
      return false;
    }
    const timestamp = Date.parse(entry.occurredAt);
    if (
      (start && (!Number.isFinite(timestamp) || timestamp < start.getTime())) ||
      (end && (!Number.isFinite(timestamp) || timestamp >= end.getTime()))
    ) {
      return false;
    }
    if (!needle) return true;

    return [
      entry.ticketReference,
      entry.ticketTitle ?? '',
      entry.actor,
      entry.summary,
      auditActionMeta(entry.actionType).label,
      entry.actionType,
      entry.changedField ?? '',
      entry.changedField ? auditFieldLabel(entry.changedField) : '',
      entry.previousValue ?? '',
      entry.newValue ?? '',
    ].some((field) => field.toLowerCase().includes(needle));
  });
}

/**
 * What this device already recorded: transfers and reassignments, work notes,
 * ticket comments and the officer's status changes. Only the officer workspace
 * writes progress, which is why it is attributed to that role.
 */
export function useDeviceAuditEntries(): AuditEntry[] {
  const movements = useTicketMovements();
  const notes = useWorkNotes();
  const communications = useTicketCommunications();
  const progress = useTicketProgress();

  return useMemo(() => {
    const recorded: AuditEntry[] = [
      ...movements.map((movement) => ({
        id: `movement-${movement.id}`,
        ticketReference: movement.ticketId,
        ticketTitle: movement.ticketTitle,
        actionType: (movement.kind === 'transfer'
          ? 'transferred'
          : 'reassigned') as AuditActionType,
        actor: movement.movedBy || 'Unknown',
        summary: [`${movement.from} → ${movement.to}`, movement.reason]
          .filter(Boolean)
          .join(' — '),
        changedField: 'Assignment',
        previousValue: movement.from,
        newValue: movement.to,
        occurredAt: movement.movedAt,
        source: 'device' as const,
      })),

      ...communications.map((communication) => ({
        id: `communication-${communication.id}`,
        ticketReference: communication.ticketId,
        actionType: (communication.type === 'feedback'
          ? 'reporter_feedback'
          : 'commented') as AuditActionType,
        actor: communication.author,
        summary: [communication.action, communication.message]
          .filter(Boolean)
          .join(': '),
        occurredAt: communication.createdAt,
        source: 'device' as const,
      })),

      ...notes.map((note) => ({
        id: `work-note-${note.id}`,
        ticketReference: note.ticketId,
        actionType: 'work_note_added' as AuditActionType,
        actor: note.author,
        summary: note.body,
        occurredAt: note.createdAt,
        source: 'device' as const,
      })),

      ...progress.map((entry) => ({
        id: `progress-${entry.ticketId}-${entry.updatedAt}`,
        ticketReference: entry.ticketId,
        actionType: 'status_changed' as AuditActionType,
        actor: 'Campus Action Officer',
        summary: `Status set to ${entry.status}`,
        changedField: 'Status',
        previousValue: entry.previousStatus,
        newValue: entry.status,
        occurredAt: entry.updatedAt,
        source: 'device' as const,
      })),
    ];

    return sortAuditEntries(recorded);
  }, [movements, notes, communications, progress]);
}

export interface AuditLogView {
  entries: AuditEntry[];
  /** Available actors from the unfiltered trail. */
  actors: string[];
  /** Actions offered by the backend, or the built-in choices if unavailable. */
  actions: AuditLogAction[] | null;
  /** True until the first answer (server or fallback) arrives. */
  loading: boolean;
  /** Where the rows came from, so the page can say so. */
  source: AuditEntrySource;
  /** Entries available before filtering. */
  total: number;
  /** Current page and the number of pages in the full trail. */
  page: number;
  pageCount: number;
  error: string | null;
  filterOptionsError: string | null;
}

const PAGE_SIZE = 50;

function isApiError(error: unknown): error is ApiError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    (typeof error.status === 'number' || error.status === null) &&
    'message' in error &&
    typeof error.message === 'string' &&
    'offline' in error &&
    typeof error.offline === 'boolean'
  );
}

export function auditRequestErrorMessage(error: unknown): string {
  const apiError = isApiError(error) ? error : toApiError(error);
  if (apiError.status === 401) {
    return 'Your session has expired or is missing. Sign in again to view the server audit log.';
  }
  if (apiError.status === 403) {
    return 'Your account does not have permission to view this audit-log resource.';
  }
  return apiError.message;
}

export function useAuditLog(query: AuditQuery): AuditLogView {
  const deviceEntries = useDeviceAuditEntries();
  const [server, setServer] = useState<{
    entries: AuditEntry[];
    total: number;
  } | null>(null);
  const [serverActions, setServerActions] = useState<AuditLogAction[] | null>(
    null
  );
  const [serverActors, setServerActors] = useState<string[] | null>(null);
  const [status, setStatus] = useState<'loading' | 'server' | 'device'>(
    'loading'
  );
  const [error, setError] = useState<string | null>(null);
  const [filterOptionsError, setFilterOptionsError] = useState<string | null>(
    null
  );
  const page = query.page ?? 1;
  const viewAll = query.viewAll ?? false;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setStatus('loading');
    setError(null);
    const fetchPage = viewAll
      ? fetchAllAuditLogs(controller.signal)
      : fetchAuditLogs({ page, pageSize: PAGE_SIZE, signal: controller.signal });
    fetchPage
      .then((page) => {
        if (!active) return;
        setServer({
          entries: sortAuditEntries(page.entries.map(normalizeServerEntry)),
          total: page.total,
        });
        setStatus('server');
      }).catch((requestError: unknown) => {
        if (!active) return;
        if (isRequestCancelled(requestError, controller.signal)) return;
        setServer(null);
        setError(auditRequestErrorMessage(requestError));
        setStatus('device');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [page, viewAll]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const failures: string[] = [];

    const recordFailure = (requestError: unknown) => {
      if (!active || isRequestCancelled(requestError, controller.signal)) return;
      failures.push(auditRequestErrorMessage(requestError));
      setFilterOptionsError([...new Set(failures)].join(' '));
    };

    setFilterOptionsError(null);
    fetchAuditLogActions(controller.signal)
      .then((actions) => {
        if (active) setServerActions(actions);
      })
      .catch(recordFailure);
    fetchAuditLogActors(controller.signal)
      .then((actors) => {
        if (active) setServerActors(actors);
      })
      .catch(recordFailure);

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const { search, actionType, actor, startDate, endDate } = query;

  return useMemo(() => {
    const fromServer = status === 'server' && server !== null;
    const allRows = fromServer ? server.entries : deviceEntries;
    const total = fromServer ? server.total : deviceEntries.length;
    const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const rows = fromServer
      ? inferMissingPreviousValues(allRows)
      : viewAll
        ? allRows
        : allRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    return {
      entries: filterAuditEntries(rows, {
        search,
        actionType,
        actor,
        startDate,
        endDate,
      }),
      actors:
        serverActors ??
        [...new Set(rows.map((entry) => entry.actor))].sort((a, b) =>
          a.localeCompare(b)
        ),
      actions: serverActions,
      loading: status === 'loading',
      source: fromServer ? 'server' : 'device',
      total,
      page,
      pageCount,
      error,
      filterOptionsError,
    };
  }, [
    status,
    server,
    serverActions,
    serverActors,
    deviceEntries,
    search,
    actionType,
    actor,
    startDate,
    endDate,
    page,
    viewAll,
    error,
    filterOptionsError,
  ]);
}

/** Server rows mapped onto the shape the table renders. */
export function normalizeServerEntry(dto: {
  id: string | number;
  ticket_number?: string;
  ticket_reference?: string;
  ticket_title?: string | null;
  action?: string;
  actor_id?: string | number | null;
  actor_name?: string | null;
  summary?: string | null;
  reason?: string | null;
  created_at?: string;
  field_name?: string | null;
  /** Older rows spell the field differently; accept both. */
  changed_field?: string | null;
  field?: string | null;
  old_value?: string | number | boolean | null;
  previous_value?: string | number | boolean | null;
  new_value?: string | number | boolean | null;
  value?: string | number | boolean | null;
  before?: string | number | boolean | null;
  before_value?: string | number | boolean | null;
  old?: string | number | boolean | null;
  oldValue?: string | number | boolean | null;
  previousValue?: string | number | boolean | null;
  from?: string | number | boolean | null;
  after?: string | number | boolean | null;
  after_value?: string | number | boolean | null;
  new?: string | number | boolean | null;
  newValue?: string | number | boolean | null;
  to?: string | number | boolean | null;
}): AuditEntry {
  const actionCode = dto.action?.trim();
  const actionKey = actionCode?.toLowerCase().replace(/[\s-]+/g, '_');
  const actorName = dto.actor_name?.trim();
  const actorIsMissing =
    dto.actor_id === null ||
    (dto.actor_id === undefined && !actorName);
  const actionIsTicketCreated =
    actionCode?.replace(/-/g, '_').toUpperCase() === 'TICKET_CREATED' ||
    toAuditAction(actionCode) === 'created';
  const summary =
    dto.summary?.trim() ||
    dto.reason?.trim() ||
    (actionKey === 'status_history_started' ? 'Status history started' : '');

  return {
    id: `server-${dto.id}`,
    ticketReference: (dto.ticket_number ?? dto.ticket_reference ?? '').trim(),
    ticketTitle: dto.ticket_title?.trim() || undefined,
    actionType: toAuditAction(actionCode),
    actor:
      actorName ||
      (actorIsMissing
        ? actionIsTicketCreated
          ? 'Public report'
          : 'System'
        : 'Unknown'),
    summary,
    changedField: cleanValue(
      dto.field_name ?? dto.changed_field ?? dto.field
    ),
    previousValue: firstCleanValue(
      dto.old_value,
      dto.previous_value,
      dto.before_value,
      dto.before,
      dto.oldValue,
      dto.previousValue,
      dto.old,
      dto.from
    ),
    newValue: firstCleanValue(
      dto.new_value,
      dto.value,
      dto.after_value,
      dto.after,
      dto.newValue,
      dto.new,
      dto.to
    ),
    occurredAt: dto.created_at ?? '',
    source: 'server',
    actionCode,
  };
}
