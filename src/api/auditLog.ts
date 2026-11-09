import { apiClient, toApiError } from "./client";

/**
 * One recorded ticket change, as the audit endpoint reports it.
 *
 * The backend keeps this log append-only: an entry is written once and never
 * updated or deleted, which is why nothing here has a mutable counterpart.
 */
export interface AuditLogEntryDto {
  id: string | number;
  /** Ticket number the change belongs to, e.g. `INC-20261104-0014`. */
  ticket_reference: string;
  /** Machine action key, e.g. `status_changed`. */
  action: string;
  actor_name?: string | null;
  summary?: string | null;
  ticket_title?: string | null;
  /** Ticket field the change touched, e.g. `status`, `assigned_to`. */
  field_name?: string | null;
  /** Field value before the change; empty when the field was newly set. */
  old_value?: string | null;
  /** Field value the change wrote. */
  new_value?: string | null;
  /** ISO-8601 timestamp of when the change happened. */
  created_at: string;
}

export interface AuditLogPage {
  entries: AuditLogEntryDto[];
  /** Total entries the server holds, which can exceed one page. */
  total: number;
}

const ENDPOINT = "/audit-logs/";

/** DRF answers with a bare list or `{ count, results }`; accept either. */
function readRows(payload: unknown): AuditLogEntryDto[] {
  const results = Array.isArray(payload)
    ? payload
    : (payload as { results?: unknown } | null)?.results;

  return Array.isArray(results)
    ? results.filter(
        (row): row is AuditLogEntryDto =>
          typeof row === "object" && row !== null && "id" in row
      )
    : [];
}

/**
 * `GET /audit-logs/` — the immutable ticket audit trail.
 *
 * Search and action filters are applied in the browser on the returned page so
 * the same table behaves identically when the log is served from this device.
 * Pass the query down to the server once the trail outgrows one page.
 */
export async function fetchAuditLogs(
  options: { page?: number; pageSize?: number; signal?: AbortSignal } = {}
): Promise<AuditLogPage> {
  try {
    const { data } = await apiClient.get<unknown>(ENDPOINT, {
      params: { page: options.page ?? 1, page_size: options.pageSize ?? 200 },
      signal: options.signal,
    });

    const entries = readRows(data);
    const total =
      (data as { count?: unknown } | null)?.count;

    return {
      entries,
      total: typeof total === "number" ? total : entries.length,
    };
  } catch (error) {
    throw toApiError(error);
  }
}
