import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toApiError } from '../../api/client';
import {
  createAdminTitle,
  deleteAdminTitle,
  fetchAdminTitles,
  updateAdminTitle,
  type AdminTitle,
  type TitleKind,
} from '../../api/ismp';
import { invalidateCatalogue } from './catalogueInvalidation';

interface TitleManagerProps {
  kind: TitleKind;
  /** The incident subcategory or service the titles belong to. */
  parentId: number;
  parentName: string;
}

/**
 * The titles people pick from once they have chosen a subcategory (incident)
 * or a service (request). "Other" is not kept here: the forms always add it
 * after these, so a new entry works the same way as the existing ones.
 */
export const TitleManager: React.FC<TitleManagerProps> = ({
  kind,
  parentId,
  parentName,
}) => {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const titlesQuery = useQuery({
    queryKey: ['admin-catalogue', 'titles', kind, parentId],
    queryFn: () => fetchAdminTitles(kind, parentId),
  });
  const titles = titlesQuery.data ?? [];

  /** Runs one change, then refreshes every list that shows titles. */
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await action();
      await invalidateCatalogue(queryClient);
      return true;
    } catch (cause) {
      setError(toApiError(cause).message || 'That change could not be saved.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const addTitle = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) {
      setError('Type a title to add.');
      return;
    }
    const nextOrder = titles.reduce((top, item) => Math.max(top, item.sort_order), 0) + 1;
    if (await run(() => createAdminTitle(kind, parentId, text, nextOrder))) {
      setDraft('');
    }
  };

  const saveEdit = async (item: AdminTitle) => {
    const text = editText.trim();
    if (!text) {
      setError('A title cannot be empty.');
      return;
    }
    if (text === item.title) {
      setEditingId(null);
      return;
    }
    if (await run(() => updateAdminTitle(kind, item.id, { title: text }))) {
      setEditingId(null);
    }
  };

  const label = kind === 'incident' ? 'subcategory' : 'service';

  return (
    <div className="catalogue-titles" aria-label={`Titles for ${parentName}`}>
      <p className="catalogue-titles__hint">
        These are the titles people can pick for this {label}. &ldquo;Other&rdquo; is
        always offered after them, so you do not add it here.
      </p>

      {titlesQuery.isLoading ? (
        <p className="catalogue-muted">Loading titles…</p>
      ) : titlesQuery.isError ? (
        <p className="catalogue-error" role="alert">
          We couldn&apos;t load the titles.
        </p>
      ) : titles.length === 0 ? (
        <p className="catalogue-muted">
          No titles yet. People can still choose &ldquo;Other&rdquo; and type their own.
        </p>
      ) : (
        <ul className="catalogue-titles__list">
          {titles.map((item) => (
            <li key={item.id} className={item.is_active ? '' : 'is-hidden'}>
              {editingId === item.id ? (
                <>
                  <input
                    type="text"
                    value={editText}
                    aria-label={`New text for title ${item.title}`}
                    onChange={(event) => setEditText(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void saveEdit(item);
                      if (event.key === 'Escape') setEditingId(null);
                    }}
                    autoFocus
                  />
                  <button
                    type="button"
                    className="catalogue-btn catalogue-btn--primary"
                    onClick={() => void saveEdit(item)}
                    disabled={busy}
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    className="catalogue-btn"
                    onClick={() => setEditingId(null)}
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <span className="catalogue-titles__text">{item.title}</span>
                  {!item.is_active && (
                    <span className="catalogue-badge catalogue-badge--soft">Hidden</span>
                  )}
                  <button
                    type="button"
                    className="catalogue-btn catalogue-btn--ghost"
                    aria-label={`Edit title ${item.title}`}
                    onClick={() => {
                      setEditingId(item.id);
                      setEditText(item.title);
                      setConfirmDeleteId(null);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="catalogue-btn catalogue-btn--ghost"
                    aria-label={`${item.is_active ? 'Hide' : 'Show'} title ${item.title}`}
                    disabled={busy}
                    onClick={() =>
                      void run(() =>
                        updateAdminTitle(kind, item.id, { is_active: !item.is_active })
                      )
                    }
                  >
                    {item.is_active ? 'Hide' : 'Show'}
                  </button>
                  {confirmDeleteId === item.id ? (
                    <>
                      <button
                        type="button"
                        className="catalogue-btn catalogue-btn--danger"
                        aria-label={`Confirm delete title ${item.title}`}
                        disabled={busy}
                        onClick={async () => {
                          if (await run(() => deleteAdminTitle(kind, item.id))) {
                            setConfirmDeleteId(null);
                          }
                        }}
                      >
                        Yes, delete
                      </button>
                      <button
                        type="button"
                        className="catalogue-btn"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Keep
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="catalogue-btn catalogue-btn--ghost"
                      aria-label={`Delete title ${item.title}`}
                      onClick={() => setConfirmDeleteId(item.id)}
                    >
                      Delete
                    </button>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <form className="catalogue-titles__add" onSubmit={addTitle}>
        <input
          type="text"
          value={draft}
          maxLength={200}
          placeholder="Add a title, e.g. Printer is jammed"
          aria-label={`Add a title for ${parentName}`}
          onChange={(event) => {
            setDraft(event.target.value);
            setError('');
          }}
        />
        <button type="submit" className="catalogue-btn catalogue-btn--primary" disabled={busy}>
          Add title
        </button>
      </form>

      {error && (
        <p className="catalogue-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

export default TitleManager;
