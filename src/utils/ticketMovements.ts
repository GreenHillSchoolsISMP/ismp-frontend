import { useSyncExternalStore } from 'react';

export type TicketMovementKind = 'transfer' | 'reassign';

/** One ticket being moved to another team (transfer) or person (reassign). */
export interface TicketMovement {
  id: string;
  ticketId: string;
  ticketTitle: string;
  kind: TicketMovementKind;
  /** Department and campus, or the previous assignee. */
  from: string;
  to: string;
  reason: string;
  movedBy: string;
  movedAt: string;
}

const STORAGE_KEY = 'ismp.ticket-movements';
const listeners = new Set<() => void>();
let movements: TicketMovement[] | undefined;

function isMovement(item: unknown): item is TicketMovement {
  if (typeof item !== 'object' || item === null) return false;
  const record = item as Record<string, unknown>;
  return (
    (record.kind === 'transfer' || record.kind === 'reassign') &&
    ['id', 'ticketId', 'ticketTitle', 'from', 'to', 'reason', 'movedBy', 'movedAt'].every(
      (key) => typeof record[key] === 'string'
    )
  );
}

function loadMovements(): TicketMovement[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isMovement) : [];
  } catch {
    return [];
  }
}

function getSnapshot(): TicketMovement[] {
  movements ??= loadMovements();
  return movements;
}

function notifyListeners(): void {
  listeners.forEach((listener) => listener());
}

function handleStorageChange(event: StorageEvent): void {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  movements = undefined;
  notifyListeners();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1 && typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorageChange);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorageChange);
    }
  };
}

/** Every recorded movement, oldest first. */
export function useTicketMovements(): TicketMovement[] {
  return useSyncExternalStore(subscribe, getSnapshot, () => []);
}

export function addTicketMovement(
  input: Omit<TicketMovement, 'id' | 'movedAt'>
): void {
  const updated = [
    ...getSnapshot(),
    {
      ...input,
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      movedAt: new Date().toISOString(),
    },
  ];

  // Keep the in-memory log even when storage is full or blocked.
  movements = updated;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    /* the movement still shows for this session */
  }
  notifyListeners();
}

/** Empties the log (used by tests and a future "reset demo data" action). */
export function clearTicketMovements(): void {
  movements = [];
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* nothing to clear */
  }
  notifyListeners();
}
