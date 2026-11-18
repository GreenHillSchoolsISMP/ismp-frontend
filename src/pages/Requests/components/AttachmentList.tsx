import { useEffect, useState } from 'react';
import { FileText, Loader2 } from 'lucide-react';
import type { TicketAttachment } from '../requestTypes';
import { formatFileSize } from '../requestFormat';
import './AttachmentList.css';
import {
  fetchAttachmentBlob,
  fetchTicketAttachments,
} from '../requestAttachments';

const PREVIEW_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
];

interface Props {
  ticketNumber: string;
  /** What to say when there are no files. */
  emptyLabel: string;
  /** Show only the first few files (for the Details tab). */
  limit?: number;
}

export function AttachmentList({ ticketNumber, emptyLabel, limit }: Props) {
  const [files, setFiles] = useState<TicketAttachment[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setFiles(null);
    setFailed(false);
    fetchTicketAttachments(ticketNumber, controller.signal)
      .then(setFiles)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [ticketNumber]);

  const open = async (file: TicketAttachment) => {
    setOpening(file.id);
    setOpenError(null);
    // Open the tab now so the browser does not block it after the request.
    const canPreview = PREVIEW_TYPES.includes(file.contentType ?? '');
    const tab = canPreview ? window.open('', '_blank') : null;
    try {
      const blob = await fetchAttachmentBlob(ticketNumber, file);
      const url = URL.createObjectURL(blob);
      if (tab) {
        tab.location.href = url;
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = file.name;
        link.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      tab?.close();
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
    return <p className="detail-muted">The files could not be loaded. Refresh to try again.</p>;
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
            <span className="detail-file__name">{file.name}</span>
            <span className="detail-file__size">{formatFileSize(file.sizeKb)}</span>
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
      {openError && <p className="detail-muted" role="alert">{openError}</p>}
    </>
  );
}