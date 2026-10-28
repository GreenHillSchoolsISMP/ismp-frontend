import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { type TicketStatus } from '../utils/status';

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export type TicketKind = 'incident' | 'service';

// The status vocabulary lives in `src/utils/status.ts` so the API layer, the
// UI and the Django backend all speak the same strings.
export type { TicketStatus };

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

/** A ticket the user moved to the bin. Kept so it can be restored. */
export interface DeletedTicket extends Ticket {
  deletedAt: string;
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
}

/* -------------------------------------------------------------------------- */
/* Seed data (mock backend)                                                   */
/* -------------------------------------------------------------------------- */

const DAY = 86_400_000;

function seedTickets(): Ticket[] {
  const now = Date.now();
  return [
    {
      id: 'INC-1001',
      kind: 'incident',
      categoryId: 'ict',
      categoryName: 'ICT / Technology',
      title: 'Projector will not power on',
      subcategory: 'classroom-tech',
      location: 'Classroom 2A',
      description:
        'The ceiling-mounted projector in Classroom 2A does not switch on at all.',
      campus: 'GreenHill Main Campus',
      status: 'In Progress',
      createdAt: new Date(now - 2 * DAY).toISOString(),
    },
    {
      id: 'REQ-1002',
      kind: 'service',
      categoryId: 'facilities',
      categoryName: 'Facilities Management',
      title: 'Extra chairs for the assembly hall',
      subcategory: 'furniture',
      location: 'Assembly Hall',
      description: 'We need 20 additional chairs for Friday morning assembly.',
      campus: 'GreenHill Main Campus',
      status: 'Submitted',
      createdAt: new Date(now - 6 * 3_600_000).toISOString(),
    },
  ];
}

function seedNotifications(): AppNotification[] {
  const now = Date.now();
  return [
    {
      id: 'ntf-1',
      kind: 'ticket',
      title: 'Ticket INC-1001 updated',
      message:
        'The ICT team has started working on your projector issue in Classroom 2A.',
      createdAt: new Date(now - 5 * 3_600_000).toISOString(),
      read: false,
    },
    {
      id: 'ntf-2',
      kind: 'announcement',
      title: 'New term service hours',
      message:
        'Facilities requests submitted after 4:00 PM will be handled the next working day.',
      createdAt: new Date(now - 2 * DAY).toISOString(),
      read: false,
    },
    {
      id: 'ntf-3',
      kind: 'reminder',
      title: 'Complete your profile',
      message:
        'Add your phone number and department so we can reach you faster about your tickets.',
      createdAt: new Date(now - 4 * DAY).toISOString(),
      read: true,
    },
  ];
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
const BIN_KEY = 'ismp.bin';
const NOTIFICATIONS_KEY = 'ismp.notifications';
const BIN_KEY = 'ismp.bin';

/**
 * The backend uses its own status vocabulary (`OPEN`, `IN_PROGRESS`,
 * `PENDING`, `RESOLVED`, `CLOSED`); the UI renders three friendlier stages.
 */
export function mapTicketStatus(raw: string): TicketStatus {
  switch (raw) {
    case 'RESOLVED':
    case 'CLOSED':
      return 'Resolved';
    case 'IN_PROGRESS':
    case 'PENDING':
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
  };
}

interface TicketsContextValue {
  tickets: Ticket[];
  /** Tickets the user deleted — the "bin". Newest first. */
  deletedTickets: DeletedTicket[];
  createTicket: (input: NewTicketInput) => Ticket;
  trackTicket: (query: string) => Ticket | undefined;
  /** Move a ticket out of the active list and into the bin. */
  deleteTicket: (id: string) => void;
  /** Put a binned ticket back into the active list. */
  restoreTicket: (id: string) => void;
  /** Permanently remove a single ticket from the bin. */
  purgeTicket: (id: string) => void;
  /** Permanently remove everything in the bin. */
  emptyBin: () => void;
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
  const [deletedTickets, setDeletedTickets] = useState<DeletedTicket[]>(() =>
    load(BIN_KEY, () => [] as DeletedTicket[])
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
  useEffect(() => save(BIN_KEY, deletedTickets), [deletedTickets]);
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
      let created: Ticket | undefined;
      setTickets((prev) => {
        const ticket: Ticket = {
          ...input,
          id: nextTicketId(input.kind, prev),
          status: 'Submitted',
          createdAt: new Date().toISOString(),
        };
        created = ticket;
        return [ticket, ...prev];
      });

      // `setTickets` updater runs synchronously in React, so `created` is set.
      const ticket = created as Ticket;
      addNotification({
        kind: 'ticket',
        title: `${ticket.kind === 'incident' ? 'Incident' : 'Request'} ${ticket.id} received`,
        message: `We received "${ticket.title}" and routed it to ${ticket.categoryName}. You can track it any time.`,
      });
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

  const deleteTicket = useCallback(
    (id: string) => {
      const target = tickets.find((ticket) => ticket.id === id);
      if (!target) return;
      setDeletedTickets((bin) => [
        { ...target, deletedAt: new Date().toISOString() },
        ...bin,
      ]);
      setTickets((prev) => prev.filter((ticket) => ticket.id !== id));
    },
    [tickets]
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
        status: target.status,
        createdAt: target.createdAt,
      };
      setTickets((prev) => [restored, ...prev]);
      setDeletedTickets((prev) => prev.filter((ticket) => ticket.id !== id));
    },
    [deletedTickets]
  );

  const purgeTicket = useCallback((id: string) => {
    setDeletedTickets((prev) => prev.filter((ticket) => ticket.id !== id));
  }, []);

  const emptyBin = useCallback(() => setDeletedTickets([]), []);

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
      createTicket,
      trackTicket,
      deleteTicket,
      restoreTicket,
      purgeTicket,
      emptyBin,
    }),
    [
      tickets,
      deletedTickets,
      createTicket,
      trackTicket,
      deleteTicket,
      restoreTicket,
      purgeTicket,
      emptyBin,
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
