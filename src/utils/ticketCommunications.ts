import { useSyncExternalStore } from 'react';

export type TicketCommunicationAuthor =
  | 'Supervisor'
  | 'Campus Action Officer'
  | 'Ticket submitter';
export type TicketCommunicationType = 'action' | 'feedback';

export interface TicketCommunication {
  id: string;
  ticketId: string;
  author: TicketCommunicationAuthor;
  type: TicketCommunicationType;
  action: string;
  message: string;
  createdAt: string;
}

const STORAGE_KEY = 'ismp.ticket-communications';
const listeners = new Set<() => void>();
let communications: TicketCommunication[] | undefined;

function loadCommunications(): TicketCommunication[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is TicketCommunication =>
        typeof item === 'object' &&
        item !== null &&
        'id' in item &&
        typeof item.id === 'string' &&
        'ticketId' in item &&
        typeof item.ticketId === 'string' &&
        'author' in item &&
        (item.author === 'Supervisor' ||
          item.author === 'Campus Action Officer' ||
          item.author === 'Ticket submitter') &&
        'type' in item &&
        (item.type === 'action' || item.type === 'feedback') &&
        'action' in item &&
        typeof item.action === 'string' &&
        'message' in item &&
        typeof item.message === 'string' &&
        'createdAt' in item &&
        typeof item.createdAt === 'string'
    );
  } catch {
    return [];
  }
}

function getSnapshot(): TicketCommunication[] {
  communications ??= loadCommunications();
  return communications;
}

function notifyListeners(): void {
  listeners.forEach((listener) => listener());
}

function handleStorageChange(event: StorageEvent): void {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  communications = undefined;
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

export function useTicketCommunications(): TicketCommunication[] {
  return useSyncExternalStore(subscribe, getSnapshot, () => []);
}

export function addTicketCommunication(
  input: Omit<TicketCommunication, 'id' | 'createdAt'>
): void {
  const message = input.message.trim();
  if (!input.ticketId.trim() || !message) {
    throw new Error('A ticket and a non-empty comment are required.');
  }

  const updated = [
    ...getSnapshot(),
    {
      ...input,
      message,
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      createdAt: new Date().toISOString(),
    },
  ];

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    throw new Error('Could not save this ticket comment on this device.');
  }

  communications = updated;
  notifyListeners();
}
