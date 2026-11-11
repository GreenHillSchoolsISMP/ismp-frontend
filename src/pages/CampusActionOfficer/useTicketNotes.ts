import { useCallback, useEffect, useState } from 'react';
import { createWorkNote, fetchWorkNotes } from '../../api/officer';
import { isRequestCancelled, toApiError } from '../../api/client';
import { workNoteFromDto, type OfficerWorkNote } from './officerQueue';

export interface UseTicketNotesResult {
  notes: OfficerWorkNote[];
  loading: boolean;
  error?: string;
  /** True when the note was stored on the server. */
  add: (body: string) => Promise<boolean>;
}

/**
 * The internal work notes of one ticket (`/technician/tickets/<n>/notes/`).
 * These live on the server only — a note never exists in the browser alone.
 */
export const useTicketNotes = (ticketNumber: string | undefined): UseTicketNotesResult => {
  const [notes, setNotes] = useState<OfficerWorkNote[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    setNotes([]);
    setError(undefined);
    if (!ticketNumber) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    fetchWorkNotes(ticketNumber, controller.signal)
      .then((answer) => setNotes(answer.map(workNoteFromDto)))
      .catch((cause: unknown) => {
        if (isRequestCancelled(cause, controller.signal)) return;
        setError(toApiError(cause).message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [ticketNumber]);

  const add = useCallback(
    async (body: string): Promise<boolean> => {
      if (!ticketNumber) return false;
      try {
        const created = await createWorkNote(ticketNumber, body);
        setNotes((current) => [...current, workNoteFromDto(created)]);
        return true;
      } catch (cause) {
        setError(toApiError(cause).message);
        return false;
      }
    },
    [ticketNumber]
  );

  return { notes, loading, error, add };
};
