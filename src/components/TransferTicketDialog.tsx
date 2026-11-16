import { useEffect, useId, useRef, useState } from 'react';
import { useDepartments } from '../hooks/useCatalogue';
import type { TransferRequest } from '../types';

export const MIN_REASON_LENGTH = 10;
export const MAX_REASON_LENGTH = 500;

interface TransferTicketDialogProps {
  ticketId: string;
  currentDepartment: string;
  currentCampus: string;
  onCancel: () => void;
  onSubmit: (request: TransferRequest) => void;
}

export const TransferTicketDialog = ({
  ticketId,
  currentDepartment,
  currentCampus,
  onCancel,
  onSubmit,
}: TransferTicketDialogProps) => {
  const uid = useId();
  const [department, setDepartment] = useState(currentDepartment);
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const departmentRef = useRef<HTMLSelectElement>(null);

  // The departments the server really has, with the ticket's own always listed.
  const { departments: catalogue } = useDepartments({ allowFallback: false });
  const names = catalogue.map((entry) => entry.name);
  const departments = names.includes(currentDepartment)
    ? names
    : [currentDepartment, ...names];

  const trimmed = reason.trim();
  // Tickets stay on their campus; only the department changes.
  const destinationError =
    department === currentDepartment ? 'Pick a different department.' : null;
  const reasonError =
    trimmed.length < MIN_REASON_LENGTH
      ? `Explain the transfer in at least ${MIN_REASON_LENGTH} characters.`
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

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (destinationError || reasonError) return;
    onSubmit({ department, campus: currentCampus, reason: trimmed });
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
            onChange={(event) => setDepartment(event.currentTarget.value)}
          >
            {departments.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>
        {submitted && destinationError && (
          <p className="gh-field-error" role="alert">{destinationError}</p>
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

        <div className="gh-transfer-foot">
          <button type="button" className="gh-btn-outline" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="gh-btn-primary" data-testid="transfer-confirm">
            Transfer ticket
          </button>
        </div>
      </form>
    </div>
  );
};
