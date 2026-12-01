import { useCallback, useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { FileText, Loader2, X } from 'lucide-react';
import type { TicketAttachment } from '../requestTypes';
import { formatFileSize } from '../requestFormat';
import {
  fetchAttachmentBlob,
  fetchTicketAttachments,
} from '../requestAttachments';
import './AttachmentList.css';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const PDF_TYPE = 'application/pdf';

interface Preview {
  name: string;
  url: string;
  kind: 'image' | 'pdf';
}

interface Props {
  ticketNumber: string;
  /** What to say when there are no files. */
  emptyLabel: string;
  /** Show only the first few files (for the Details tab). */
  limit?: number;
  /** Told how many files the server listed, so a page can show the real count. */
  onCount?: (count: number) => void;
}

function PreviewDialog({
  preview,
  onClose,
}: {
  preview: Preview;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div
      className="att-preview"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview of ${preview.name}`}
      onClick={onClose}
    >
      <div
        className="att-preview__panel"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="att-preview__bar">
          <span className="att-preview__title">{preview.name}</span>
          <button
            type="button"
            className="att-preview__close"
            onClick={onClose}
            aria-label="Close preview"
            autoFocus
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="att-preview__body">
          {preview.kind === 'image' ? (
            <img src={preview.url} alt={preview.name} />
          ) : (
            <iframe src={preview.url} title={preview.name} />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

export function AttachmentList({ ticketNumber, emptyLabel, limit, onCount }: Props) {
  const onCountRef = useRef(onCount);
  onCountRef.current = onCount;
  const [files, setFiles] = useState<TicketAttachment[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setFiles(null);
    setFailed(false);
    fetchTicketAttachments(ticketNumber, controller.signal)
      .then((list) => {
        setFiles(list);
        onCountRef.current?.(list.length);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [ticketNumber]);

  // Free the temporary file URL when the preview closes.
  useEffect(() => {
    if (!preview) return;
    const url = preview.url;
    return () => URL.revokeObjectURL(url);
  }, [preview]);

  const closePreview = useCallback(() => setPreview(null), []);

  const open = async (file: TicketAttachment) => {
    setOpening(file.id);
    setOpenError(null);
    try {
      const downloaded = await fetchAttachmentBlob(ticketNumber, file);
      const type = file.contentType || downloaded.type;
      // Make sure the browser knows the real type, so images and PDFs display.
      const blob = new Blob([downloaded], { type });
      const url = URL.createObjectURL(blob);

      if (IMAGE_TYPES.includes(type)) {
        setPreview({ name: file.name, url, kind: 'image' });
      } else if (type === PDF_TYPE) {
        setPreview({ name: file.name, url, kind: 'pdf' });
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
    } catch {
      setOpenError('Could not open this file. Please try again.');
    } finally {
      setOpening(null);
    }
  };

  if (files === null && !failed) {
    return (
      <p className="detail-muted" role="status">
        <Loader2 size={14} className="is-spinning" aria-hidden="true" /> Loading files…
      </p>
    );
  }
  if (failed) {
    return (
      <p className="detail-muted">
        The files could not be loaded. Refresh to try again.
      </p>
    );
  }
  if (!files || files.length === 0) {
    return <p className="detail-muted">{emptyLabel}</p>;
  }

  return (
    <>
      <ul className="detail-files">
        {(limit ? files.slice(0, limit) : files).map((file) => (
          <li key={file.id} className="detail-file">
            <span className="detail-file__icon" aria-hidden="true">
              <FileText size={15} />
            </span>
            <span className="detail-file__meta">
              <span className="detail-file__name" title={file.name}>
                {file.name}
              </span>
              <span className="detail-file__size">
                {formatFileSize(file.sizeKb)}
              </span>
            </span>
            <button
              type="button"
              className="detail-file__open"
              onClick={() => open(file)}
              disabled={opening === file.id}
            >
              {opening === file.id ? 'Opening…' : 'Open'}
            </button>
          </li>
        ))}
      </ul>
      {openError && (
        <p className="detail-muted" role="alert">
          {openError}
        </p>
      )}
      {preview && <PreviewDialog preview={preview} onClose={closePreview} />}
    </>
  );
}