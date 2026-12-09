import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, Search, UserRoundCog } from 'lucide-react';
import { toApiError } from '../../api/client';
import {
  fetchEligibleTechnicians,
  reassignTicket,
  type EligibleTechnician,
} from '../../api/supervisorActions';

/** Who the ticket was handed to, once the backend accepted the change. */
export interface ReassignedPerson {
  id: number;
  name: string;
}

interface ReassignControlProps {
  ticketNumber: string;
  /** Button test id; the settled chip uses `<testId>-state`. */
  testId: string;
  onReassigned: (person: ReassignedPerson) => void;
  onError: (message: string) => void;
}

type Phase = 'closed' | 'picking' | 'confirming' | 'saving' | 'done';

/** The reassign endpoint refuses a blank reason, so an empty note sends this. */
const DEFAULT_REASON = 'Reassigned from the escalations page.';

const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] || name;

/**
 * "Reassign": a dropdown of the people the ticket can be handed to, a short
 * confirm with an optional note, and a teal chip once it is done. The list
 * comes from `GET technician/tickets/<n>/eligible-technicians/`, which answers
 * with Campus Action Officers only — the backend cannot hand a ticket to a
 * department head, so that group says so instead of inventing names.
 */
export const ReassignControl = ({
  ticketNumber,
  testId,
  onReassigned,
  onError,
}: ReassignControlProps) => {
  const [phase, setPhase] = useState<Phase>('closed');
  const [people, setPeople] = useState<EligibleTechnician[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<EligibleTechnician | null>(null);
  const [note, setNote] = useState('');
  const [doneName, setDoneName] = useState('');
  const wrap = useRef<HTMLDivElement | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const search = useRef<HTMLInputElement | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const close = useCallback(() => {
    setPhase('closed');
    setSelected(null);
    setNote('');
    setQuery('');
    trigger.current?.focus();
  }, []);

  const loadPeople = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const answer = await fetchEligibleTechnicians(ticketNumber);
      if (alive.current) setPeople(answer);
    } catch (error) {
      if (!alive.current) return;
      setPeople(null);
      setLoadError(toApiError(error).message);
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [ticketNumber]);

  const open = () => {
    setPhase('picking');
    setSelected(null);
    setNote('');
    setQuery('');
    if (people === null && !loading) void loadPeople();
  };

  // The search box takes the focus as soon as the panel opens.
  useEffect(() => {
    if (phase === 'picking') search.current?.focus();
  }, [phase]);

  // Esc and a click outside close the panel.
  useEffect(() => {
    if (phase !== 'picking' && phase !== 'confirming') return;
    const onPointerDown = (event: MouseEvent) => {
      if (!wrap.current?.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      close();
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [phase, close]);

  const submit = async () => {
    if (!selected) return;
    const person = selected;
    setPhase('saving');
    try {
      await reassignTicket(
        ticketNumber,
        person.technician_id,
        note.trim() || DEFAULT_REASON
      );
      setDoneName(firstNameOf(person.name));
      setPhase('done');
      onReassigned({ id: person.technician_id, name: person.name });
    } catch (error) {
      onError(toApiError(error).message || 'Could not reassign this ticket.');
      setPhase('confirming');
    }
  };

  if (phase === 'done') {
    return (
      <span className="etm-btn etm-btn--done" data-testid={`${testId}-state`}>
        <Check size={16} aria-hidden="true" />
        Reassigned to {doneName}
      </span>
    );
  }

  const isOpen = phase !== 'closed';
  const needle = query.trim().toLowerCase();
  const filtered = (people ?? []).filter((person) =>
    needle
      ? `${person.name} ${person.campus ?? ''} ${person.department ?? ''}`
          .toLowerCase()
          .includes(needle)
      : true
  );

  return (
    <div className="etm-reassign" ref={wrap}>
      <button
        type="button"
        ref={trigger}
        className="etm-btn etm-btn--outline etm-reassign-trigger"
        data-testid={testId}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => (isOpen ? close() : open())}
      >
        <UserRoundCog size={16} aria-hidden="true" />
        Reassign
        <ChevronDown size={14} aria-hidden="true" className="etm-chevron" />
      </button>

      {isOpen ? (
        <div
          className="etm-pop"
          role="dialog"
          aria-label={`Reassign ${ticketNumber}`}
          data-no-row-open
        >
          {selected ? (
            <div className="etm-confirm">
              <p className="etm-confirm-q">
                Reassign {ticketNumber} to {selected.name}?
              </p>
              <label className="etm-confirm-note">
                <span>
                  Note for {firstNameOf(selected.name)}{' '}
                  <em>(optional)</em>
                </span>
                <textarea
                  value={note}
                  rows={2}
                  maxLength={2000}
                  placeholder="Why are you handing this over?"
                  onChange={(event) => setNote(event.target.value)}
                />
              </label>
              <div className="etm-confirm-actions">
                <button
                  type="button"
                  className="etm-btn etm-btn--ghost"
                  disabled={phase === 'saving'}
                  onClick={() => setSelected(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="etm-btn etm-btn--navy"
                  data-testid={`${testId}-confirm`}
                  disabled={phase === 'saving'}
                  aria-busy={phase === 'saving'}
                  onClick={() => void submit()}
                >
                  {phase === 'saving' ? (
                    <Loader2 className="etm-spin" size={16} aria-hidden="true" />
                  ) : (
                    <Check size={16} aria-hidden="true" />
                  )}
                  Reassign
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="etm-search field-box">
                <Search size={15} aria-hidden="true" />
                <input
                  ref={search}
                  type="search"
                  value={query}
                  placeholder="Search people…"
                  aria-label="Search people"
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>

              <div className="etm-pop-body">
                <section className="etm-pop-group">
                  <h3>Department Heads</h3>
                  <p className="etm-pop-note">
                    Not available: a ticket can only be reassigned to a Campus
                    Action Officer.
                  </p>
                </section>

                <section className="etm-pop-group">
                  <h3>Campus Action Officers</h3>
                  {loading && people === null ? (
                    <p className="etm-pop-note">Loading people…</p>
                  ) : loadError ? (
                    <div className="etm-pop-error">
                      <p>{loadError}</p>
                      <button
                        type="button"
                        className="etm-link"
                        onClick={() => void loadPeople()}
                      >
                        Try again
                      </button>
                    </div>
                  ) : filtered.length === 0 ? (
                    <p className="etm-pop-note" data-testid={`${testId}-empty`}>
                      {people && people.length > 0
                        ? 'No one matches that search.'
                        : 'No one available to reassign to.'}
                    </p>
                  ) : (
                    <ul className="etm-pop-list">
                      {filtered.map((person) => (
                        <li key={person.technician_id}>
                          <button
                            type="button"
                            className="etm-person"
                            onClick={() => setSelected(person)}
                          >
                            <span className="etm-person-text">
                              <span className="etm-person-name">
                                {person.name}
                              </span>
                              <span className="etm-person-meta">
                                Campus Action Officer ·{' '}
                                {person.campus || 'Unknown campus'}
                              </span>
                            </span>
                            {typeof person.active_ticket_count === 'number' ? (
                              <span className="etm-person-load">
                                {person.active_ticket_count} open
                              </span>
                            ) : null}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
};
