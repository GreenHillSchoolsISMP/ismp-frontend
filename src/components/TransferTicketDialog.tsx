import { useEffect, useId, useRef, useState } from 'react';
import { useCategories, useDepartments, useSubcategories } from '../hooks/useCatalogue';
import type { TransferRequest } from '../types';

export const MIN_REASON_LENGTH = 10;
export const MAX_REASON_LENGTH = 500;

interface TransferTicketDialogProps {
  ticketId: string;
  currentDepartment: string;
  currentCampus: string;
  /** The ticket's own campus id. The server needs it with every transfer. */
  campusId?: number;
  /**
   * `incident` sends server ids and asks for a category and subcategory once
   * the department changes. Leave it off for the browser-only transfers.
   */
  kind?: 'incident';
  onCancel: () => void;
  /** The dialog stays open, with the button disabled, until this settles. */
  onSubmit: (request: TransferRequest) => void | boolean | Promise<boolean | void>;
}

export const TransferTicketDialog = ({
  ticketId,
  currentDepartment,
  currentCampus,
  campusId,
  kind,
  onCancel,
  onSubmit,
}: TransferTicketDialogProps) => {
  const uid = useId();
  const serverMode = kind === 'incident';
  const [department, setDepartment] = useState(currentDepartment);
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const departmentRef = useRef<HTMLSelectElement>(null);

  // The departments the server really has, with the ticket's own always listed.
  const { departments: catalogue } = useDepartments({ allowFallback: false });
  const names = catalogue.map((entry) => entry.name);
  const departments = names.includes(currentDepartment)
    ? names
    : [currentDepartment, ...names];

  const changed = department !== currentDepartment;
  const destination = catalogue.find((entry) => entry.name === department);
  const departmentId = destination ? Number(destination.id) : undefined;
  const showPickers = serverMode && changed;

  const categories = useCategories(showPickers ? departmentId : undefined, {
    allowFallback: false,
  });
  const subcategories = useSubcategories(
    showPickers && categoryId !== '' ? categoryId : undefined,
    { allowFallback: false }
  );

  const trimmed = reason.trim();
  // Tickets stay on their campus; only the department changes.
  const destinationError = changed ? null : 'Pick a different department.';
  const reasonError =
    trimmed.length < MIN_REASON_LENGTH
      ? `Explain the transfer in at least ${MIN_REASON_LENGTH} characters.`
      : null;
  const categoryError = showPickers && !categoryId ? 'Pick a category.' : null;
  const subcategoryError =
    showPickers && !subcategoryId ? 'Pick a subcategory.' : null;
  const campusError =
    serverMode && campusId === undefined
      ? "This ticket has no campus on record, so it can't be transferred from here. Reload the list and try again."
      : null;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    departmentRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      opener?.focus?.();
    };
  }, [onCancel]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (
      submitting ||
      destinationError ||
      reasonError ||
      categoryError ||
      subcategoryError ||
      campusError
    ) {
      return;
    }
    const request: TransferRequest = {
      department,
      campus: currentCampus,
      reason: trimmed,
    };
    if (serverMode) {
      request.departmentId = departmentId;
      request.campusId = campusId;
      request.categoryId = Number(categoryId);
      request.subcategoryId = Number(subcategoryId);
    }
    setSubmitting(true);
    try {
      await onSubmit(request);
    } finally {
      setSubmitting(false);
    }
  };

  const titleId = `${uid}-title`;
  const reasonId = `${uid}-reason`;

  return (
    <div
      className="gh-modal-overlay"
      data-testid="transfer-dialog"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <form
        className="gh-modal gh-transfer-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        noValidate
        onSubmit={handleSubmit}
      >
        <div className="gh-modal-head">
          <div>
            <span className="gh-modal-eyebrow">Transfer ticket</span>
            <h3 id={titleId}>Transfer {ticketId}</h3>
          </div>
          <button
            type="button"
            className="gh-modal-close"
            aria-label="Close transfer dialog"
            onClick={onCancel}
          >
            ✕
          </button>
        </div>

        <p className="gh-transfer-current">
          Currently with <strong>{currentDepartment}</strong> · stays on {currentCampus}
        </p>

        <div className="gh-transfer-field">
          <label htmlFor={`${uid}-department`}>New department</label>
          <select
            id={`${uid}-department`}
            ref={departmentRef}
            className="gh-select"
            data-testid="transfer-department"
            value={department}
            onChange={(event) => {
              setDepartment(event.currentTarget.value);
              setCategoryId('');
              setSubcategoryId('');
            }}
          >
            {departments.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>
        {submitted && destinationError && (
          <p className="gh-field-error" role="alert">{destinationError}</p>
        )}

        {showPickers && (
          <>
            <div className="gh-transfer-field">
              <label htmlFor={`${uid}-category`}>Category</label>
              <select
                id={`${uid}-category`}
                className="gh-select"
                data-testid="transfer-category"
                value={categoryId}
                disabled={categories.isLoading}
                onChange={(event) => {
                  setCategoryId(event.currentTarget.value);
                  setSubcategoryId('');
                }}
              >
                <option value="">
                  {categories.isLoading ? 'Loading categories…' : 'Select a category'}
                </option>
                {categories.options.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
            {categories.isError && (
              <p className="gh-field-error" role="alert">Could not load the categories.</p>
            )}
            {submitted && categoryError && (
              <p className="gh-field-error" role="alert">{categoryError}</p>
            )}

            <div className="gh-transfer-field">
              <label htmlFor={`${uid}-subcategory`}>Subcategory</label>
              <select
                id={`${uid}-subcategory`}
                className="gh-select"
                data-testid="transfer-subcategory"
                value={subcategoryId}
                disabled={!categoryId || subcategories.isLoading}
                onChange={(event) => setSubcategoryId(event.currentTarget.value)}
              >
                <option value="">
                  {subcategories.isLoading ? 'Loading subcategories…' : 'Select a subcategory'}
                </option>
                {subcategories.options.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
            {subcategories.isError && (
              <p className="gh-field-error" role="alert">Could not load the subcategories.</p>
            )}
            {submitted && subcategoryError && (
              <p className="gh-field-error" role="alert">{subcategoryError}</p>
            )}
          </>
        )}

        <div className="gh-transfer-field">
          <label htmlFor={reasonId}>Reason for transfer</label>
          <textarea
            id={reasonId}
            className="gh-action-comment"
            data-testid="transfer-reason"
            rows={4}
            maxLength={MAX_REASON_LENGTH}
            value={reason}
            aria-invalid={submitted && Boolean(reasonError)}
            onChange={(event) => setReason(event.currentTarget.value)}
            placeholder="Why does this ticket belong with another team?"
          />
          <div className="gh-transfer-meta">
            {submitted && reasonError ? (
              <span className="gh-field-error" role="alert">{reasonError}</span>
            ) : (
              <span />
            )}
            <span className="gh-muted">{reason.length}/{MAX_REASON_LENGTH}</span>
          </div>
        </div>
        {submitted && campusError && (
          <p className="gh-field-error" role="alert">{campusError}</p>
        )}

        <div className="gh-transfer-foot">
          <button type="button" className="gh-btn-outline" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="submit"
            className="gh-btn-primary"
            data-testid="transfer-confirm"
            disabled={submitting}
          >
            {submitting ? 'Transferring…' : 'Transfer ticket'}
          </button>
        </div>
      </form>
    </div>
  );
};