import { createLocalStore, isRecord, newRecordId } from './localStore';

/**
 * Internal work notes: technical detail recorded for the officer's team.
 *
 * They live in their own store, apart from `ticketCommunications`, so nothing
 * a requester can open ever reads them. Do not import this module from a
 * requester-facing page.
 */
export interface WorkNote {
  id: string;
  ticketId: string;
  author: string;
  body: string;
  createdAt: string;
}

const isWorkNote = (value: unknown): value is WorkNote =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.ticketId === 'string' &&
  typeof value.author === 'string' &&
  typeof value.body === 'string' &&
  typeof value.createdAt === 'string';

const store = createLocalStore<WorkNote>('ismp.work-notes', isWorkNote);

export const useWorkNotes = store.useItems;

export function addWorkNote(
  input: Pick<WorkNote, 'ticketId' | 'author' | 'body'>
): void {
  const body = input.body.trim();
  if (!input.ticketId.trim() || !body) {
    throw new Error('A ticket and a non-empty work note are required.');
  }
  store.save([
    ...store.getSnapshot(),
    { ...input, body, id: newRecordId(), createdAt: new Date().toISOString() },
  ]);
}
