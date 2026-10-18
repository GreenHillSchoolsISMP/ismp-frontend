import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export type TicketKind = 'incident' | 'service';
export type TicketStatus = 'Received' | 'In Progress' | 'Resolved';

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

export function assigneeForCategory(categoryId: string): TicketAssignee {
  return CATEGORY_ASSIGNEES[categoryId] ?? UNROUTED_ASSIGNEE;
}

export type NotificationKind = 'ticket' | 'reminder' | 'announcement';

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
  kind: TicketKind;
  categoryId: string;
  categoryName: string;
  title: string;
  subcategory: string;
  location: string;
  description: string;
  campus: string;
  attachments?: TicketAttachment[];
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
      subcategory: 'Classroom Tech / A/V',
      location: 'Classroom 2A',
      description:
        'The ceiling-mounted projector in Classroom 2A does not switch on at all.',
      campus: 'GreenHill Main Campus',
      status: 'In Progress',
      createdAt: new Date(now - 2 * DAY).toISOString(),
      assignee: assigneeForCategory('ict'),
      attachments: [
        { name: 'projector-light.jpg', size: 184_320, type: 'image/jpeg' },
      ],
    },
    {
      id: 'REQ-1002',
      kind: 'service',
      categoryId: 'facilities',
      categoryName: 'Facilities Management',
      title: 'Extra chairs for the assembly hall',
      subcategory: 'Furniture',
      location: 'Assembly Hall',
      description: 'We need 20 additional chairs for Friday morning assembly.',
      campus: 'GreenHill Main Campus',
      status: 'Received',
      createdAt: new Date(now - 6 * 3_600_000).toISOString(),
      assignee: assigneeForCategory('facilities'),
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
      ticketId: 'INC-1001',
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
const NOTIFICATIONS_KEY = 'ismp.notifications';

interface TicketsContextValue {
  tickets: Ticket[];
  createTicket: (input: NewTicketInput) => Ticket;
  trackTicket: (query: string) => Ticket | undefined;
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
}

const TicketsContext = createContext<TicketsContextValue | undefined>(undefined);
const NotificationsContext = createContext<NotificationsContextValue | undefined>(
  undefined
);

function nextTicketId(kind: TicketKind, existing: Ticket[]): string {
  const prefix = kind === 'incident' ? 'INC' : 'REQ';
  const highest = existing
    .filter((ticket) => ticket.id.startsWith(prefix))
    .reduce((max, ticket) => {
      const numeric = Number.parseInt(ticket.id.split('-')[1] ?? '', 10);
      return Number.isFinite(numeric) && numeric > max ? numeric : max;
    }, 1000);
  return `${prefix}-${highest + 1}`;
}

function normaliseForMatch(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, '');
}

export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [tickets, setTickets] = useState<Ticket[]>(() =>
    load(TICKETS_KEY, seedTickets)
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    load(NOTIFICATIONS_KEY, seedNotifications)
  );

  useEffect(() => save(TICKETS_KEY, tickets), [tickets]);
  useEffect(() => save(NOTIFICATIONS_KEY, notifications), [notifications]);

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

  const createTicket = useCallback(
    (input: NewTicketInput): Ticket => {
      let created: Ticket | undefined;
      setTickets((prev) => {
        const ticket: Ticket = {
          ...input,
          id: nextTicketId(input.kind, prev),
          status: 'Received',
          createdAt: new Date().toISOString(),
          assignee: assigneeForCategory(input.categoryId),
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
        ticketId: ticket.id,
      });
      return ticket;
    },
    [addNotification]
  );

  const trackTicket = useCallback(
    (query: string): Ticket | undefined => {
      const needle = normaliseForMatch(query);
      if (!needle) return undefined;
      return tickets.find((ticket) => {
        const id = normaliseForMatch(ticket.id);
        return id === needle || id.replace(/[^0-9]/g, '') === needle.replace(/[^0-9]/g, '');
      });
    },
    [tickets]
  );

  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item))
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  }, []);

  const clearAll = useCallback(() => setNotifications([]), []);

  const ticketsValue = useMemo(
    () => ({ tickets, createTicket, trackTicket }),
    [tickets, createTicket, trackTicket]
  );

  const notificationsValue = useMemo(
    () => ({
      notifications,
      unreadCount: notifications.filter((item) => !item.read).length,
      markAsRead,
      markAllAsRead,
      clearAll,
      addNotification,
    }),
    [notifications, markAsRead, markAllAsRead, clearAll, addNotification]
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
