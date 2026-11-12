import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  clearNotifications,
  fetchBinTickets,
  fetchMyTickets,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  setTicketBinState,
} from '../api/ismp';
import type { BinTicketDto, NotificationDto } from '../api/types';

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export type TicketKind = 'incident' | 'service';
export type TicketStatus =
  | 'Received'
  | 'In Progress'
  | 'On Hold'
  | 'Resolved';

/** Metadata for a file that was attached to the submitted form. */
export interface TicketAttachment {
  name: string;
  size: number;
  type: string;
}

/** Staff member responsible for working on a ticket. */
export interface TicketAssignee {
  name: string;
  role: string;
  team: string;
}

export interface Ticket {
  id: string;
  kind: TicketKind;
  categoryId: string;
  categoryName: string;
  title: string;
  subcategory: string;
  location: string;
  description: string;
  campus: string;
  requiredBy?: string;
  status: TicketStatus;
  /**
   * The status exactly as the backend sent it. `status` folds the backend's
   * wording onto the four stages the list views use; the staff tracker needs
   * the original so it can tell "CLOSED" from "RESOLVED".
   */
  rawStatus?: string;
  createdAt: string;
  assignee?: TicketAssignee;
  attachments?: TicketAttachment[];
}

/**
 * Tickets are routed to the officer who owns the category, so every ticket
 * always has someone responsible for it.
 */
const CATEGORY_ASSIGNEES: Record<string, TicketAssignee> = {
  ict: { name: 'Daniel Mensah', role: 'IT Support Officer', team: 'ICT' },
  security: { name: 'Samuel Adeyemi', role: 'Security Supervisor', team: 'Security' },
  facilities: {
    name: 'Grace Owusu',
    role: 'Facilities Coordinator',
    team: 'Facilities Management',
  },
  transport: { name: 'Ibrahim Bello', role: 'Transport Officer', team: 'Transport' },
  'student-affairs': {
    name: 'Naomi Boateng',
    role: 'Student Affairs Officer',
    team: 'Student Affairs',
  },
  hr: { name: 'Linda Ansah', role: 'HR Officer', team: 'Human Resources' },
  administration: {
    name: 'Peter Ayodele',
    role: 'Administrative Officer',
    team: 'Administration',
  },
  marketing: {
    name: 'Esther Nwosu',
    role: 'Communications Officer',
    team: 'Marketing',
  },
  pastoral: { name: 'Rev. John Kariuki', role: 'Pastoral Lead', team: 'Pastoral Care' },
};

const UNROUTED_ASSIGNEE: TicketAssignee = {
  name: 'Front Office',
  role: 'Ticket triage',
  team: 'Administration',
};

export function assigneeForCategory(
  categoryId: string,
  categoryName = ''
): TicketAssignee {
  const direct = CATEGORY_ASSIGNEES[categoryId.trim().toLowerCase()];
  if (direct) return direct;

  // Tickets that came from the backend carry a numeric department id as their
  // category, so fall back to the department/category name.
  const name = categoryName.trim().toLowerCase();
  if (name) {
    const match = Object.values(CATEGORY_ASSIGNEES).find(
      (assignee) => assignee.team.toLowerCase() === name
    );
    if (match) return match;
  }

  return UNROUTED_ASSIGNEE;
}

export type NotificationKind = 'ticket' | 'reminder' | 'announcement';

/** A ticket that was removed from the active list but can still be restored. */
export interface DeletedTicket extends Ticket {
  deletedAt: string;
}

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  /** Set for ticket updates so the notification can open the ticket details. */
  ticketId?: string;
}

export interface NewTicketInput {
  /** Ticket number returned by the backend (e.g. `INC-...` / `SRV-...`). */
  id: string;
  kind: TicketKind;
  /** Id of the backend department that owns the ticket. */
  categoryId: string;
  categoryName: string;
  title: string;
  subcategory: string;
  location: string;
  description: string;
  campus: string;
  requiredBy?: string;
  attachments?: TicketAttachment[];
}

/* -------------------------------------------------------------------------- */
/* Persistence helpers                                                        */
/* -------------------------------------------------------------------------- */

function load<T>(key: string, fallback: () => T): T {
  if (typeof window === 'undefined') return fallback();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

function save<T>(key: string, value: T) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore storage failures */
  }
}

/* -------------------------------------------------------------------------- */
/* Context                                                                    */
/* -------------------------------------------------------------------------- */

const TICKETS_KEY = 'ismp.tickets';
const NOTIFICATIONS_KEY = 'ismp.notifications';
const BIN_KEY = 'ismp.bin';

/**
 * The backend uses its own status vocabulary (`OPEN`, `IN_PROGRESS`,
 * `PENDING`, `RESOLVED`, `CLOSED`); the UI renders four friendlier stages.
 * A pending ticket is waiting on someone, so it shows as on hold.
 */
export function mapTicketStatus(raw: string): TicketStatus {
  switch (raw.trim().toUpperCase().replace(/[\s-]+/g, '_')) {
    case 'RESOLVED':
    case 'CLOSED':
    case 'COMPLETED':
      return 'Resolved';
    case 'PENDING':
    case 'ON_HOLD':
    case 'HOLD':
    case 'AWAITING_INFO':
    case 'PENDING_PARTS':
      return 'On Hold';
    case 'IN_PROGRESS':
    case 'ASSIGNED':
    case 'IN_REVIEW':
      return 'In Progress';
    default:
      return 'Received';
  }
}

/** A row from `GET /tickets/` or `GET /tickets/bin/` → the UI ticket shape. */
export function binTicketToTicket(dto: BinTicketDto): Ticket {
  const title =
    (typeof dto.title === 'string' && !/^\d+$/.test(dto.title.trim())
      ? dto.title.trim()
      : undefined) ||
    dto.service_name?.trim() ||
    'Service request';

  return {
    id: dto.id,
    kind: dto.kind === 'service' ? 'service' : 'incident',
    categoryId: String(dto.categoryId ?? ''),
    categoryName: dto.categoryName ?? '',
    title,
    subcategory: dto.subcategory ?? '',
    location: dto.service_location ?? dto.location ?? '',
    description: dto.description ?? '',
    campus: dto.campus_name ?? String(dto.campus ?? ''),
    requiredBy: dto.required_by ?? undefined,
    status: mapTicketStatus(dto.status),
    rawStatus: dto.status,
    createdAt: dto.createdAt,
  };
}

function preserveSubmittedDetail(value: string, cached: string | undefined): string {
  const trimmed = value.trim();
  if (
    cached &&
    (!trimmed || trimmed === 'Not specified' || /^\d+$/.test(trimmed))
  ) {
    return cached;
  }
  return value;
}

/** The same row, kept in the bin with the moment it was removed. */
export function binTicketToDeletedTicket(dto: BinTicketDto): DeletedTicket {
  return {
    ...binTicketToTicket(dto),
    deletedAt: dto.deletedAt ?? new Date().toISOString(),
  };
}

/** `GET /notifications/` → the shape the notifications screen renders. */
export function dtoToNotification(dto: NotificationDto): AppNotification {
  const kind: NotificationKind =
    dto.kind === 'reminder' || dto.kind === 'announcement'
      ? dto.kind
      : 'ticket';
  return {
    id: String(dto.id),
    kind,
    title: dto.title,
    message: dto.message,
    createdAt: dto.created_at,
    read: dto.read,
    // Without the ticket number a notification cannot open its ticket.
    ticketId: dto.ticket_number?.trim() || undefined,
  };
}

interface TicketsContextValue {
  tickets: Ticket[];
  deletedTickets: DeletedTicket[];
  /** True while the first backend read is in flight. */
  isLoading: boolean;
  /** Set when the backend is unreachable; the local copy stays usable. */
  syncError: string | null;
  /**
   * Store a ticket that the backend has already created. The `id` is the
   * ticket number returned by the API, so this store only ever mirrors the
   * backend — it never invents ticket numbers.
   */
  recordTicket: (input: NewTicketInput) => Ticket;
  /** Moves a ticket into the bin (`POST /tickets/<n>/delete/`). */
  deleteTicket: (id: string) => void;
  /** Pulls a ticket back out of the bin (`POST /tickets/<n>/restore/`). */
  restoreTicket: (id: string) => void;
  /** Re-reads my tickets, the bin and my notifications from the backend. */
  refresh: () => Promise<void>;
}

interface NotificationsContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearAll: () => void;
  addNotification: (
    notification: Omit<AppNotification, 'id' | 'createdAt' | 'read'>
  ) => void;
  refresh: () => Promise<void>;
}

const TicketsContext = createContext<TicketsContextValue | undefined>(undefined);
const NotificationsContext = createContext<NotificationsContextValue | undefined>(
  undefined
);

export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [tickets, setTickets] = useState<Ticket[]>(() =>
    load(TICKETS_KEY, () => [] as Ticket[])
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    load(NOTIFICATIONS_KEY, () => [] as AppNotification[])
  );
  const [deletedTickets, setDeletedTickets] = useState<DeletedTicket[]>(() =>
    load(BIN_KEY, () => [] as DeletedTicket[])
  );
  const [isLoading, setIsLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  /**
   * A submit that happened while the backend was unreachable is remembered
   * locally; the cache below is only cleared once every read succeeds.
   */
  const loadedFromBackend = useRef(false);

  useEffect(() => save(TICKETS_KEY, tickets), [tickets]);
  useEffect(() => save(NOTIFICATIONS_KEY, notifications), [notifications]);
  useEffect(() => save(BIN_KEY, deletedTickets), [deletedTickets]);

  /**
   * Everything on this screen is owned by the backend: the list of my
   * tickets, the bin and my notifications are all read-only mirrors of the
   * API. A failed read leaves the cached copies in place so the app still
   * works offline.
   */
  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const [mine, bin, alerts] = await Promise.all([
        fetchMyTickets(),
        fetchBinTickets(),
        fetchNotifications(),
      ]);
      setTickets((previous) =>
        mine.results.map((dto) => {
          const ticket = binTicketToTicket(dto);
          const cached = previous.find((item) => item.id === ticket.id);
          if (!cached) return ticket;

          return {
            ...ticket,
            title:
              cached.kind === 'service'
                ? cached.title
                : preserveSubmittedDetail(ticket.title, cached.title),
            categoryName: preserveSubmittedDetail(
              ticket.categoryName,
              cached.categoryName
            ),
            campus: preserveSubmittedDetail(ticket.campus, cached.campus),
            location: preserveSubmittedDetail(ticket.location, cached.location),
            requiredBy:
              preserveSubmittedDetail(
                ticket.requiredBy ?? '',
                cached.requiredBy
              ) || undefined,
          };
        })
      );
      setDeletedTickets(bin.results.map(binTicketToDeletedTicket));
      setNotifications(alerts.map(dtoToNotification));
      loadedFromBackend.current = true;
      setSyncError(null);
    } catch {
      setSyncError(
        'Could not reach the server. Showing the data saved on this device.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (loadedFromBackend.current) return;
    void refresh();
  }, [refresh]);

  const addNotification = useCallback(
    (notification: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) => {
      setNotifications((prev) => [
        {
          ...notification,
          id: `ntf-${Date.now()}`,
          createdAt: new Date().toISOString(),
          read: false,
        },
        ...prev,
      ]);
    },
    []
  );

  const recordTicket = useCallback(
    (input: NewTicketInput): Ticket => {
      const ticket: Ticket = {
        ...input,
        status: 'Received',
        createdAt: new Date().toISOString(),
        assignee: assigneeForCategory(input.categoryId),
      };
      setTickets((prev) => [
        ticket,
        ...prev.filter((item) => item.id !== ticket.id),
      ]);

      // The backend has already stored the ticket and written the "we received
      // it" notification, so re-read instead of inventing a local copy.
      void refresh();
      return ticket;
    },
    [refresh]
  );

  const deleteTicket = useCallback(
    (id: string) => {
      const target = tickets.find((ticket) => ticket.id === id);
      if (!target) return;
      setDeletedTickets((prev) => [
        { ...target, deletedAt: new Date().toISOString() },
        ...prev,
      ]);
      setTickets((prev) => prev.filter((ticket) => ticket.id !== id));
      void setTicketBinState(id, 'delete')
        .then(() => refresh())
        .catch(() =>
          setSyncError('Could not move that ticket to the bin.')
        );
    },
    [tickets, refresh]
  );

  const restoreTicket = useCallback(
    (id: string) => {
      const target = deletedTickets.find((ticket) => ticket.id === id);
      if (!target) return;
      const restored: Ticket = {
        id: target.id,
        kind: target.kind,
        categoryId: target.categoryId,
        categoryName: target.categoryName,
        title: target.title,
        subcategory: target.subcategory,
        location: target.location,
        description: target.description,
        campus: target.campus,
        requiredBy: target.requiredBy,
        status: target.status,
        rawStatus: target.rawStatus,
        createdAt: target.createdAt,
      };
      setTickets((prev) => [restored, ...prev]);
      setDeletedTickets((prev) => prev.filter((ticket) => ticket.id !== id));
      void setTicketBinState(id, 'restore')
        .then(() => refresh())
        .catch(() => setSyncError('Could not restore that ticket.'));
    },
    [deletedTickets, refresh]
  );

  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item))
    );
    const numericId = Number(id);
    if (Number.isFinite(numericId)) {
      void markNotificationRead(numericId).catch(() => undefined);
    }
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
    void markAllNotificationsRead().catch(() => undefined);
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
    void clearNotifications().catch(() => undefined);
  }, []);

  const ticketsValue = useMemo(
    () => ({
      tickets,
      deletedTickets,
      isLoading,
      syncError,
      recordTicket,
      deleteTicket,
      restoreTicket,
      refresh,
    }),
    [
      tickets,
      deletedTickets,
      isLoading,
      syncError,
      recordTicket,
      deleteTicket,
      restoreTicket,
      refresh,
    ]
  );

  const notificationsValue = useMemo(
    () => ({
      notifications,
      unreadCount: notifications.filter((item) => !item.read).length,
      markAsRead,
      markAllAsRead,
      clearAll,
      addNotification,
      refresh,
    }),
    [
      notifications,
      markAsRead,
      markAllAsRead,
      clearAll,
      addNotification,
      refresh,
    ]
  );

  return (
    <TicketsContext.Provider value={ticketsValue}>
      <NotificationsContext.Provider value={notificationsValue}>
        {children}
      </NotificationsContext.Provider>
    </TicketsContext.Provider>
  );
};

export function useTickets(): TicketsContextValue {
  const context = useContext(TicketsContext);
  if (!context) {
    throw new Error('useTickets must be used inside an <AppDataProvider>');
  }
  return context;
}

export function useNotifications(): NotificationsContextValue {
  const context = useContext(NotificationsContext);
  if (!context) {
    throw new Error('useNotifications must be used inside an <AppDataProvider>');
  }
  return context;
}
