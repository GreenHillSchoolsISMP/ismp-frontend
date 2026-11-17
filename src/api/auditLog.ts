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
  ticket_number?: string;
  /** Previous spelling used by earlier audit-log responses. */
  ticket_reference?: string;
  /** Machine action key, e.g. `TICKET_CREATED`. */
  action?: string;
  actor_id?: string | number | null;
  actor_name?: string | null;
  summary?: string | null;
  reason?: string | null;
  ticket_title?: string | null;
  /** Ticket field the change touched, e.g. `status`, `assigned_to`. */
  field_name?: string | null;
  /** Field value before the change; empty when the field was newly set. */
  old_value?: string | number | boolean | null;
  /** Field value the change wrote. */
  new_value?: string | number | boolean | null;
  /** ISO-8601 timestamp of when the change happened. */
  created_at?: string;
  changed_field?: string | null;
  field?: string | null;
  previous_value?: string | number | boolean | null;
  value?: string | number | boolean | null;
  before?: string | number | boolean | null;
  before_value?: string | number | boolean | null;
  old?: string | number | boolean | null;
  oldValue?: string | number | boolean | null;
  previousValue?: string | number | boolean | null;
  from?: string | number | boolean | null;
  after?: string | number | boolean | null;
  after_value?: string | number | boolean | null;
  new?: string | number | boolean | null;
  newValue?: string | number | boolean | null;
  to?: string | number | boolean | null;
}

export interface AuditLogAction {
  value: string;
  label: string;
}

export interface AuditLogPage {
  entries: AuditLogEntryDto[];
  /** Total entries the server holds, which can exceed one page. */
  total: number;
}

const ENDPOINT = "/audit-log/";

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

function readCollection(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  const data = payload as Record<string, unknown>;
  for (const key of ["results", "actions", "actors"]) {
    if (Array.isArray(data[key])) return data[key];
  }
  return [];
}

function readString(item: unknown, keys: string[]): string {
  if (typeof item === "string" || typeof item === "number") {
    return String(item).trim();
  }
  if (!item || typeof item !== "object") return "";
  const record = item as Record<string, unknown>;
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" || typeof value === "number") {
      return String(value).trim();
    }
  }
  return "";
}

/** `GET /audit-log/actions/` — supports plain strings and labeled choices. */
export async function fetchAuditLogActions(
  signal?: AbortSignal
): Promise<AuditLogAction[]> {
  try {
    const { data } = await apiClient.get<unknown>(`${ENDPOINT}actions/`, {
      signal,
    });
    return readCollection(data)
      .map((item) => {
        if (
          item &&
          typeof item === "object" &&
          ("ticket_reference" in item || "created_at" in item)
        ) {
          return null;
        }
        const value = readString(item, ["value", "action", "code", "key", "name"]);
        const label =
          readString(item, ["label", "title", "display_name", "name"]) ||
          value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
        return value ? { value, label } : null;
      })
      .filter((item): item is AuditLogAction => item !== null);
  } catch (error) {
    throw toApiError(error);
  }
}

/** `GET /audit-log/actors/` — supports plain strings and labeled records. */
export async function fetchAuditLogActors(
  signal?: AbortSignal
): Promise<string[]> {
  try {
    const { data } = await apiClient.get<unknown>(`${ENDPOINT}actors/`, {
      signal,
    });
    return [
      ...new Set(
        readCollection(data)
          .map((item) =>
            readString(item, ["actor_name", "actor", "name", "username", "value"])
          )
          .filter(Boolean)
      ),
    ].sort((a, b) => a.localeCompare(b));
  } catch (error) {
    throw toApiError(error);
  }
}

/**
 * `GET /audit-log/` — the immutable ticket audit trail.
 *
 * The server paginates with `page` and `page_size`; search and other filters
 * are applied in the browser to the returned page.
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

/** Fetch every server page for the audit log's explicit "View all" mode. */
export async function fetchAllAuditLogs(
  signal?: AbortSignal
): Promise<AuditLogPage> {
  const pageSize = 100;
  const firstPage = await fetchAuditLogs({ page: 1, pageSize, signal });
  const entries = [...firstPage.entries];
  let total = firstPage.total;
  let page = 2;

  while (entries.length < total) {
    const nextPage = await fetchAuditLogs({ page, pageSize, signal });
    if (nextPage.entries.length === 0) break;
    entries.push(...nextPage.entries);
    total = Math.max(total, nextPage.total);
    page += 1;
  }

  return { entries, total: Math.max(total, entries.length) };
}

/** `GET /audit-log/<id>/` — the full, read-only record. */
export async function fetchAuditLog(
  id: string | number,
  signal?: AbortSignal
): Promise<AuditLogEntryDto> {
  try {
    const { data } = await apiClient.get<unknown>(
      `${ENDPOINT}${encodeURIComponent(String(id))}/`,
      { signal }
    );
    if (
      !data ||
      typeof data !== "object" ||
      !("id" in data) ||
      (typeof data.id !== "string" && typeof data.id !== "number")
    ) {
      throw new Error("The audit log detail response was invalid.");
    }
    return data as AuditLogEntryDto;
  } catch (error) {
    throw toApiError(error);
  }
}
