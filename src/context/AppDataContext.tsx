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

interface TicketsContextValue {
  tickets: Ticket[];
  deletedTickets: DeletedTicket[];
  /**
   * Store a ticket that the backend has already created. The `id` is the
   * ticket number returned by the API, so this store only ever mirrors the
   * backend — it never invents ticket numbers.
   */
  recordTicket: (input: NewTicketInput) => Ticket;
  deleteTicket: (id: string) => void;
  restoreTicket: (id: string) => void;
  purgeTicket: (id: string) => void;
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

  useEffect(() => save(TICKETS_KEY, tickets), [tickets]);
  useEffect(() => save(NOTIFICATIONS_KEY, notifications), [notifications]);
  useEffect(() => save(BIN_KEY, deletedTickets), [deletedTickets]);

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
      };
      setTickets((prev) => [
        ticket,
        ...prev.filter((item) => item.id !== ticket.id),
      ]);

      addNotification({
        kind: 'ticket',
        title: `${ticket.kind === 'incident' ? 'Incident' : 'Request'} ${ticket.id} received`,
        message: `We received "${ticket.title}" and routed it to ${ticket.categoryName}. You can track it any time.`,
      });
      return ticket;
    },
    [addNotification]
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
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  }, []);

  const clearAll = useCallback(() => setNotifications([]), []);

  const ticketsValue = useMemo(
    () => ({
      tickets,
      deletedTickets,
      recordTicket,
      deleteTicket,
      restoreTicket,
      purgeTicket,
      emptyBin,
    }),
    [
      tickets,
      deletedTickets,
      recordTicket,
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
