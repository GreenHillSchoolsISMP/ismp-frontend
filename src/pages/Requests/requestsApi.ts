/**
 * Requests history adapter.
 *
 * The Django backend splits a reporter's history across two endpoints:
 *
 *   GET /incidents/history/    → paginated incidents (rich payload)
 *   GET /service-requests/     → paginated service requests (summary payload)
 *
 * Both are paginated per kind, so "All requests" fetches both and merges them
 * in the browser. No backend changes are required: the same endpoints back the
 * screens in the mobile app.
 */

import { apiClient } from '../../api/client';
import type { ServiceCategoryDto } from '../../api/types';
import { toRequestError } from './apiErrors';
import {
  initialsOf,
  mapPriority as mapPrioritySafe,
  mapStatus as mapStatusSafe,
  normalizeTicket,
  type PaginatedResponse,
  type RawIncident,
  type RawServiceRequest,
} from './normalize';
import {
  matchesTicket,
  paginate,
  sortByRequestedDesc,
  summariseTickets,
} from './query';
import type {
  Ticket,
  TicketKind,
  TicketListResult,
  TicketQuery,
} from './requestTypes';

/** Existing endpoints only — nothing new is added to the backend. */
export const ENDPOINTS = {
  incidentList: '/incidents/',
  incidentHistory: '/incidents/history/',
  /** Full incident payload. Restricted to administrators by the backend. */
  incidentDetail: (id: string) => `/incidents/${encodeURIComponent(id)}/`,
  /** Public status endpoint for a single incident. */
  incidentTrack: (id: string) => `/tickets/track/${encodeURIComponent(id)}/`,
  serviceHistory: '/service-requests/',
  serviceDetail: (id: string) => `/service-requests/${encodeURIComponent(id)}/`,
} as const;

/** The backend caps `page_size` at 100 (`IncidentHistoryPagination`). */
const MAX_PAGE_SIZE = 100;
const ADMIN_RECENT_TICKET_COUNT = 5;

async function fetchAdminTicketKind(
  kind: TicketKind,
  signal?: AbortSignal
): Promise<Ticket[]> {
  try {
    const response = await apiClient.get<
      PaginatedResponse<RawIncident | RawServiceRequest> |
      RawIncident[] |
      RawServiceRequest[]
    >(kind === 'incident' ? ENDPOINTS.incidentList : ENDPOINTS.serviceHistory, {
      params: { page: 1, page_size: MAX_PAGE_SIZE, scope: 'all' },
      signal,
    });
    const payload = response.data;
    const results = Array.isArray(payload)
      ? payload
      : payload && Array.isArray(payload.results)
        ? payload.results
        : null;

    if (!results) {
      throw new Error(`The ${kind} endpoint returned an invalid ticket list.`);
    }

    return results
      .map((raw) => normalizeTicket(raw, kind))
      .sort((a, b) => Date.parse(b.requestedAt) - Date.parse(a.requestedAt))
      .slice(0, ADMIN_RECENT_TICKET_COUNT);
  } catch (error) {
    throw toRequestError(error);
  }
}

/** Fetch the latest tickets from the administrator-facing collection endpoints. */
export async function fetchAdminRecentTickets(
  signal?: AbortSignal
): Promise<{ incidents: Ticket[]; serviceRequests: Ticket[] }> {
  const [incidents, serviceRequests] = await Promise.all([
    fetchAdminTicketKind('incident', signal),
    fetchAdminTicketKind('service', signal),
  ]);
  return { incidents, serviceRequests };
}

function historyPath(kind: TicketKind): string {
  return kind === 'incident'
    ? ENDPOINTS.incidentHistory
    : ENDPOINTS.serviceHistory;
}

async function fetchKindPage(
  kind: TicketKind,
  page: number,
  pageSize: number,
  signal?: AbortSignal,
  scope: 'mine' | 'all' = 'mine'
): Promise<{ items: Ticket[]; count: number }> {
  try {
    const response = await apiClient.get<
      PaginatedResponse<RawIncident | RawServiceRequest>
    >(historyPath(kind), {
      params: {
        page,
        page_size: Math.min(pageSize, MAX_PAGE_SIZE),
        ...(scope === 'all' ? { scope } : {}),
      },
      signal,
    });

    return {
      items: (response.data?.results ?? []).map((raw) =>
        normalizeTicket(raw, kind)
      ),
      count: response.data?.count ?? 0,
    };
  } catch (error) {
    throw toRequestError(error);
  }
}

/**
 * Fetch a page of the signed-in reporter's requests.
 *
 * The backend paginates each kind separately, so we ask for a window large
 * enough to cover the requested page, merge both kinds, then apply the
 * remaining filters (status, priority, search, needs-action) and paginate the
 * merged result in the browser.
 */
async function fetchFromApi(
  query: TicketQuery,
  signal?: AbortSignal
): Promise<TicketListResult> {
  // Always read the biggest window the backend allows. The summary tiles count
  // what was read, so a small window made them undercount the account.
  const windowSize = MAX_PAGE_SIZE;

  const kinds: TicketKind[] =
    query.kind === 'all' ? ['incident', 'service'] : [query.kind];

  const pages = await Promise.all(
    kinds.map((kind) =>
      fetchKindPage(kind, 1, windowSize, signal, query.scope ?? 'mine')
    )
  );

  const rawItems = pages.flatMap((page) => page.items);
  const merged = sortByRequestedDesc(
    rawItems.filter((ticket) => matchesTicket(ticket, query))
  );

  const serverTotal = pages.reduce((sum, page) => sum + page.count, 0);
  const filtered = merged.length !== rawItems.length;

  const page = paginate(merged, query.page, query.pageSize);

  return {
    items: page.items,
    // When client-side filters are active the server count is no longer exact,
    // so report the number of matching records we actually saw.
    total: filtered ? page.total : serverTotal,
    page: page.page,
    pageSize: query.pageSize,
    totalPages: filtered
      ? page.totalPages
      : Math.max(1, Math.ceil(serverTotal / query.pageSize)),
    // Summary tiles describe the whole account (one kind at most), never the
    // filtered subset, so they stay stable while the user filters.
    counts: summariseTickets(rawItems),
  };
}

export { fetchFromApi as fetchRequests };

/** Shape returned by `GET /tickets/track/<ticket_number>/`. */
interface RawTrackedIncident {
  ticket_number: string;
  title: string;
  status: string;
  progress_message: string;
  priority?: string | null;
  sla?: string | null;
  department_name?: string | null;
  category_name?: string | null;
  campus_name?: string | null;
  last_updated: string;
  /** Public flag: false while no officer has accepted the ticket. */
  is_assigned?: boolean | null;
  /** First name of the officer, only sent to the requester or queue staff. */
  assigned_to_name?: string | null;
}

/**
 * Incidents are the one kind whose detail endpoint is administrator-only. When
 * the reporter hits a 401/403 we fall back to the public tracking endpoint so
 * the page still shows the live status instead of an error.
 */
function normalizeTrackedIncident(raw: RawTrackedIncident): Ticket {
  const status = mapStatusSafe(raw.status);
  const updatedAt = raw.last_updated;
  const department = raw.department_name?.trim();
  const officer = raw.assigned_to_name?.trim();

  return {
    id: raw.ticket_number,
    kind: 'incident',
    title: raw.title,
    category: raw.category_name?.trim() || 'Incident',
    location: raw.campus_name?.trim() || 'Not specified',
    status,
    priority: mapPrioritySafe(raw.priority ?? raw.sla),
    requestedAt: updatedAt,
    lastUpdatedAt: updatedAt,
    assignee: officer
      ? { name: officer, initials: initialsOf(officer), team: department }
      : undefined,
    isAssigned:
      typeof raw.is_assigned === 'boolean' ? raw.is_assigned : undefined,
    requester: {
      name: 'You',
      email: '',
      department: raw.campus_name?.trim() || 'GreenHill',
    },
    description:
      raw.progress_message?.trim() ||
      'Open the original report for the full description.',
    timeline: [
      {
        at: updatedAt,
        label: 'Latest update',
        note: raw.progress_message,
      },
    ],
    // Tracking reports no attachment count, so the count stays unknown.
    attachments: [],
  };
}

async function fetchIncidentTracked(
  id: string,
  signal?: AbortSignal
): Promise<Ticket> {
  try {
    const response = await apiClient.get<RawTrackedIncident>(
      ENDPOINTS.incidentTrack(id),
      { signal }
    );
    return normalizeTrackedIncident(response.data);
  } catch (error) {
    throw toRequestError(error);
  }
}

async function fetchServiceDetail(
  id: string,
  signal?: AbortSignal
): Promise<Ticket> {
  try {
    const response = await apiClient.get<RawServiceRequest>(
      ENDPOINTS.serviceDetail(id),
      { signal }
    );
    const raw = response.data;
    const categoryName =
      typeof raw.category_name === 'string' ? raw.category_name.trim() : '';
    const hasCategoryName = categoryName.length > 0 && !/^\d+$/.test(categoryName);
    const categoryId =
      typeof raw.category === 'number'
        ? raw.category
        : typeof raw.category === 'string' && /^\d+$/.test(raw.category.trim())
          ? Number(raw.category)
          : /^\d+$/.test(categoryName)
            ? Number(categoryName)
            : undefined;

    if (hasCategoryName || categoryId === undefined) {
      return normalizeTicket(raw, 'service');
    }

    const categories = await apiClient.get<ServiceCategoryDto[]>(
      '/service-categories/',
      { signal }
    );
    const resolvedCategoryName = categories.data.find(
      (category) => category.id === categoryId
    )?.name;

    return normalizeTicket(
      {
        ...raw,
        category_name: resolvedCategoryName,
      },
      'service'
    );
  } catch (error) {
    throw toRequestError(error);
  }
}

async function fetchIncidentDetail(
  id: string,
  signal?: AbortSignal
): Promise<Ticket> {
  try {
    const response = await apiClient.get<RawIncident>(
      ENDPOINTS.incidentDetail(id),
      { signal }
    );
    return normalizeTicket(response.data, 'incident');
  } catch (error) {
    const normalised = toRequestError(error);
    // 401/403 means the reporter is not an administrator, which is expected:
    // fall back to the public tracking endpoint for the live status.
    if (normalised.code === 'http' && [401, 403].includes(normalised.status)) {
      return await fetchIncidentTracked(id, signal);
    }
    throw normalised;
  }
}

/** Everything needed to open one request from a deep link. */
export interface DetailTarget {
  id: string;
  /** Known when the row was clicked; omitted for notifications/URLs. */
  kind?: TicketKind;
}

/**
 * Full details for one request. The list payload is a summary; the detail
 * endpoint returns the description, approval, attachments and history.
 *
 * When the kind is unknown (notification or deep link) the user-scoped service
 * endpoint is tried first, because it answers 404 for incident numbers while
 * the incident endpoint answers 403 for non-administrators.
 */
export async function fetchRequestDetail(
  target: DetailTarget,
  signal?: AbortSignal
): Promise<Ticket> {
  // A ticket number says what it is: INC-… is an incident, REQ-… or SRV-… a
  // service request. So a notification or a link opens the right endpoint at
  // once, without trying one and falling back to the other.
  const kind = target.kind ?? kindFromTicketNumber(target.id);
  if (kind === 'service') return await fetchServiceDetail(target.id, signal);
  if (kind === 'incident') return await fetchIncidentDetail(target.id, signal);

  try {
    return await fetchServiceDetail(target.id, signal);
  } catch (error) {
    const normalised = toRequestError(error);
    if (
      normalised.code === 'http' &&
      [401, 403, 404].includes(normalised.status ?? 0)
    ) {
      return await fetchIncidentDetail(target.id, signal);
    }
    throw normalised;
  }
}

/** What a ticket number is, from its prefix; undefined for any other shape. */
export function kindFromTicketNumber(id: string): TicketKind | undefined {
  const number = id.trim();
  if (/^INC-/i.test(number)) return 'incident';
  if (/^(REQ|SRV)-/i.test(number)) return 'service';
  return undefined;
}
