import { apiClient } from '../../api/client';
import { toRequestError } from './apiErrors';
import type { TicketAttachment } from './requestTypes';

interface RawAttachment {
  id: number;
  original_name: string;
  content_type: string;
  size: number;
  created_at: string;
}

interface DownloadLink {
  url: string;
  expires_in_seconds: number;
}

const attachmentsPath = (ticketNumber: string) =>
  `/tickets/${encodeURIComponent(ticketNumber)}/attachments/`;

export async function fetchTicketAttachments(
  ticketNumber: string,
  signal?: AbortSignal
): Promise<TicketAttachment[]> {
  try {
    const response = await apiClient.get<{ attachments: RawAttachment[] }>(
      attachmentsPath(ticketNumber),
      { signal }
    );
    return (response.data.attachments ?? []).map((raw) => ({
      id: String(raw.id),
      name: raw.original_name,
      sizeKb: raw.size / 1024,
      contentType: raw.content_type,
    }));
  } catch (error) {
    throw toRequestError(error);
  }
}

/** Ask for a short-lived link, then fetch the file with the same session. */
export async function fetchAttachmentBlob(
  ticketNumber: string,
  attachment: TicketAttachment
): Promise<Blob> {
  try {
    const link = await apiClient.get<DownloadLink>(
      `${attachmentsPath(ticketNumber)}${encodeURIComponent(
        attachment.id
      )}/download-link/`
    );
    // Keep only the path: the absolute URL may carry the proxy's host.
    const parsed = new URL(link.data.url, window.location.origin);
    const path = parsed.pathname.replace(/^\/api\/v1/, '');
    const file = await apiClient.get<Blob>(path, {
      params: { inline: 1 },
      responseType: 'blob',
    });
    return file.data;
  } catch (error) {
    throw toRequestError(error);
  }
}