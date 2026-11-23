import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import type { OfficerWorkNote } from './officerQueue';

interface WorkNotesPanelProps {
  ticketId: string;
  notes: OfficerWorkNote[];
  canAdd: boolean;
  loading?: boolean;
  /** Set when the notes could not be loaded or saved. */
  error?: string;
  /** Resolves true when the note was saved, false when it was refused. */
  onAdd: (body: string) => Promise<boolean>;
}

/**
 * Technical detail for the officer's team. Always labelled Internal because
 * requesters must never see it.
 */
export const WorkNotesPanel = ({
  ticketId,
  notes,
  canAdd,
  loading = false,
  error,
  onAdd,
}: WorkNotesPanelProps) => {
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!body.trim() || saving) return;
    const text = body.trim();
    setSaving(true);
    const saved = await onAdd(text);
    setSaving(false);
    if (saved) setBody('');
  };

  return (
    <section className="gh-card co-ticket-card co-notes" aria-label="Work notes (internal)" data-testid="work-notes">
      <div className="co-notes-head">
        <h3 className="co-ticket-card-title">Internal notes</h3>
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
            onChange={(event) => setBody(event.currentTarget.value)}
          />
          <button
            type="submit"
            className="gh-btn-outline"
            data-testid={`work-note-submit-${ticketId}`}
            disabled={!body.trim() || saving}
          >
            {saving ? 'Saving...' : 'Add internal note'}
          </button>
        </form>
      )}

      {error && (
        <p className="co-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="co-hint">Loading work notes...</p>
      ) : notes.length === 0 ? (
        <p className="co-hint">No work notes yet.</p>
      ) : (
        <ul className="co-note-list">
          {[...notes].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).map((note) => (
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
