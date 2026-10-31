import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import type { WorkNote } from '../../utils/workNotes';

interface WorkNotesPanelProps {
  ticketId: string;
  notes: WorkNote[];
  canAdd: boolean;
  onAdd: (body: string) => boolean;
}

/**
 * Technical detail for the officer's team. Always labelled Internal because
 * requesters must never see it.
 */
export const WorkNotesPanel = ({ ticketId, notes, canAdd, onAdd }: WorkNotesPanelProps) => {
  const [body, setBody] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!body.trim()) return;
    if (onAdd(body)) setBody('');
  };

  return (
    <section className="co-notes" aria-label="Work notes (internal)" data-testid="work-notes">
      <div className="co-notes-head">
        <h4>Work notes</h4>
        <span className="co-internal-badge">
          <Lock size={11} aria-hidden="true" /> Internal
        </span>
      </div>
      <p className="co-hint">Only your team can see these notes. Requesters cannot.</p>

      {canAdd && (
        <form onSubmit={submit} className="co-field">
          <label htmlFor={`work-note-${ticketId}`}>Add a work note</label>
          <textarea
            id={`work-note-${ticketId}`}
            className="gh-action-comment"
            data-testid={`work-note-input-${ticketId}`}
            rows={3}
            value={body}
            placeholder="Error codes, devices checked, commands run, parts needed..."
            onChange={(event) => setBody(event.currentTarget.value)}
          />
          <button
            type="submit"
            className="gh-btn-outline"
            data-testid={`work-note-submit-${ticketId}`}
            disabled={!body.trim()}
          >
            Add internal note
          </button>
        </form>
      )}

      {notes.length === 0 ? (
        <p className="co-hint">No work notes yet.</p>
      ) : (
        <ul className="co-note-list">
          {notes.map((note) => (
            <li key={note.id}>
              <strong>{note.author}</strong>
              <p>{note.body}</p>
              <time dateTime={note.createdAt}>{new Date(note.createdAt).toLocaleString()}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
