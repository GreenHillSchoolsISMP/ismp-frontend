import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Send, X } from 'lucide-react';
import { Modal } from '../../Modal';
import { PhotoThumb } from './PhotoThumb';

function DocumentAttachment({ file }: { file: File }) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setPreviewUrl(null), []);

  useEffect(() => {
    if (!previewUrl) return;
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      URL.revokeObjectURL(previewUrl);
      if (opener?.isConnected) opener.focus();
    };
  }, [close, previewUrl]);

  const handleBackdrop = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) close();
  };

  return (
    <>
      <button
        type="button"
        className="staff-review-attachment"
        onClick={() => setPreviewUrl(URL.createObjectURL(file))}
      >
        {file.name}
      </button>
      {previewUrl &&
        createPortal(
          <div
            className="photo-viewer"
            role="dialog"
            aria-modal="true"
            aria-label={`Attachment: ${file.name}`}
            onClick={handleBackdrop}
          >
            <button
              type="button"
              className="photo-viewer-close"
              ref={closeRef}
              onClick={close}
              aria-label="Close attachment"
              title="Close"
            >
              <X size={22} aria-hidden="true" />
            </button>
            <figure className="photo-viewer-figure">
              <iframe
                src={previewUrl}
                title={file.name}
                className="attachment-viewer-frame"
              />
              <figcaption className="photo-viewer-caption">
                {file.name}
              </figcaption>
            </figure>
          </div>,
          document.body
        )}
    </>
  );
}

export interface StaffReviewRow {
  label: string;
  value: string;
}

interface StaffReviewModalProps {
  open: boolean;
  rows: readonly StaffReviewRow[];
  /** The attached photos, shown as thumbnails that open full size. */
  attachments: readonly File[];
  sending: boolean;
  submitLabel: string;
  /** Closes the review and goes back to the form, keeping every answer. */
  onEdit: () => void;
  onSubmit: () => void;
  /** Gives the report up: shown as a Cancel button when provided. */
  onCancel?: () => void;
  /** The pop-up's heading. */
  title?: string;
  /** What the attached files are called; a request may carry documents too. */
  attachmentsLabel?: string;
}

/**
 * A last look at the report before it is sent: every answer read back, and the
 * attached photos shown so they can be checked (a thumbnail opens the full
 * photo, with an X to come back here).
 */
export function StaffReviewModal({
  open,
  rows,
  attachments,
  sending,
  submitLabel,
  onEdit,
  onSubmit,
  onCancel,
  title = 'Review your report',
  attachmentsLabel = 'Photos',
}: StaffReviewModalProps) {
  const photos = attachments.filter((file) => file.type.startsWith('image/'));
  const documents = attachments.filter((file) => !file.type.startsWith('image/'));

  return (
    <Modal
      open={open}
      onClose={onEdit}
      title={title}
      labelledById="staff-review-title"
      variant="center"
      footer={
        <div className="staff-review-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onEdit}
            disabled={sending}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Edit
          </button>
          {onCancel && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={onCancel}
              disabled={sending}
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={onSubmit}
            disabled={sending}
          >
            {sending ? 'Sending…' : submitLabel}
            <Send size={16} aria-hidden="true" />
          </button>
        </div>
      }
    >
      <p className="staff-review-lead">
        Please check everything below. You can go back and change any answer.
      </p>
      <dl className="staff-review-rows">
        {rows.map((row) => (
          <div className="staff-review-row" key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
        <div className="staff-review-row">
          <dt>{attachmentsLabel}</dt>
          <dd>
            {photos.length > 0 && (
              <ul className="pr-review-photos" aria-label="Attached photos">
                {photos.map((file, index) => (
                  <li key={`${file.name}-${index}`} className="pr-review-photo">
                    <PhotoThumb file={file} openable className="photo-thumb--large" />
                    <span className="pr-review-photo-name" title={file.name}>
                      {file.name}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {documents.length > 0 && (
              <ul aria-label="Attached documents">
                {documents.map((file, index) => (
                  <li key={`${file.name}-${index}`}>
                    <DocumentAttachment file={file} />
                  </li>
                ))}
              </ul>
            )}
            {photos.length === 0 && documents.length === 0 && 'None'}
          </dd>
        </div>
      </dl>
    </Modal>
  );
}
