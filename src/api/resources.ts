import { apiClient } from "./client";

/**
 * The resource register: what each department keeps for the school to use.
 * Mirrors `ismp-backend/ismp/resources.py`. The server decides who sees and
 * changes what; the flags on each row only tell the page what to offer.
 */

export type ResourceType =
  | "FURNITURE"
  | "AV_EQUIPMENT"
  | "TEACHING_AIDS"
  | "IT_EQUIPMENT"
  | "KITCHEN_EQUIPMENT"
  | "VEHICLE"
  | "VENUE"
  | "SHARED_SERVICE"
  | "OTHER";

export const RESOURCE_TYPES: { value: ResourceType; label: string }[] = [
  { value: "FURNITURE", label: "Furniture" },
  { value: "AV_EQUIPMENT", label: "AV equipment" },
  { value: "TEACHING_AIDS", label: "Teaching aids" },
  { value: "IT_EQUIPMENT", label: "IT equipment" },
  { value: "KITCHEN_EQUIPMENT", label: "Kitchen equipment" },
  { value: "VEHICLE", label: "Vehicle" },
  { value: "VENUE", label: "Venue" },
  { value: "SHARED_SERVICE", label: "Shared service" },
  { value: "OTHER", label: "Other" },
];

/** The ways a count can change. The key is what the server expects. */
export type AdjustKind =
  | "add"
  | "remove"
  | "repair_started"
  | "repair_done"
  | "lost"
  | "disposed"
  | "correct";

export const ADJUST_LABELS: Record<AdjustKind, string> = {
  add: "Add stock",
  remove: "Remove stock",
  repair_started: "Send for repair",
  repair_done: "Back from repair",
  lost: "Mark as lost",
  disposed: "Write off a broken unit",
  correct: "Correct the count",
};

export interface ResourceRow {
  id: number;
  /** AST-001 */
  code: string;
  name: string;
  resource_type: ResourceType;
  type_label: string;
  department_id: number;
  department: string;
  campus_id: number;
  campus: string;
  /** A venue or a team, booked for a time instead of borrowed by the piece. */
  is_bookable: boolean;
  custodian_id: number | null;
  custodian: string;
  storage_location: string;
  number_plate?: string;
  serial_number?: string;
  notes: string;
  /** This venue's own setup time; null means the department's rule. */
  buffer_before_minutes: number | null;
  buffer_after_minutes: number | null;
  effective_buffer_before: number;
  effective_buffer_after: number;
  total: number;
  under_repair: number;
  /** Units out on loan. */
  allocated: number;
  /** Units asked for and not yet approved. */
  pending: number;
  available: number;
  net_available: number;
  utilisation_percent: number;
  utilisation_label: string;
  is_active: boolean;
  retired_at: string | null;
  retired_reason: string;
  created_at: string;
  updated_at: string;
  can_edit: boolean;
  can_retire: boolean;
  adjust_kinds: AdjustKind[];
}

export interface ResourceHistoryEntry {
  id: number;
  kind: string;
  label: string;
  quantity: number;
  total_after: number;
  under_repair_after: number;
  reason: string;
  actor: string;
  role: string;
  created_at: string;
}

/** Units a request has set aside from a resource, or has out on loan. */
export interface ResourceLoan {
  id: number;
  ticket_number: string;
  title: string;
  requested_by: string;
  quantity: number;
  status: "RESERVED" | "ISSUED" | "RETURNED" | "RELEASED";
  status_label: string;
  starts_at: string;
  ends_at: string | null;
  issued_at: string | null;
  returned_at: string | null;
  condition: string;
  condition_label: string;
  over_capacity: boolean;
  override_reason: string;
  override_by: string;
}

export interface ResourceDetail extends ResourceRow {
  history: ResourceHistoryEntry[];
  allocations: ResourceLoan[];
}

export interface ResourceListDto {
  summary: {
    resources: number;
    total: number;
    allocated: number;
    available: number;
    pending: number;
  };
  scope: { role: string; can_create: boolean };
  results: ResourceRow[];
}

export interface ResourceFilters {
  department?: string;
  campus?: string;
  type?: string;
  search?: string;
  includeRetired?: boolean;
}

export interface NewResource {
  name: string;
  resource_type: ResourceType;
  department: number;
  campus: number;
  is_bookable: boolean;
  total_quantity: number;
  storage_location: string;
  notes: string;
  /** Who looks after it; optional. */
  custodian?: number | null;
}

export type ResourceEdit = Partial<
  Pick<NewResource, "name" | "resource_type" | "is_bookable" | "storage_location" | "notes" | "custodian"> & {
    number_plate: string;
    serial_number: string;
  }
> & {
  /** Setup time around a booking. null clears it, so the department's rule applies. */
  buffer_before_minutes?: number | null;
  buffer_after_minutes?: number | null;
};

/** `GET /api/v1/resources/` */
export async function fetchResources(
  filters: ResourceFilters,
  signal?: AbortSignal
): Promise<ResourceListDto> {
  const params: Record<string, string> = {};
  if (filters.department) params.department = filters.department;
  if (filters.campus) params.campus = filters.campus;
  if (filters.type) params.type = filters.type;
  if (filters.search) params.search = filters.search;
  if (filters.includeRetired) params.include_retired = "true";
  const { data } = await apiClient.get<ResourceListDto>("/resources/", { params, signal });
  return data;
}

/** `GET /api/v1/resources/<id>/` — one resource with its history. */
export async function fetchResource(id: number | string, signal?: AbortSignal): Promise<ResourceDetail> {
  const { data } = await apiClient.get<ResourceDetail>(`/resources/${id}/`, { signal });
  return data;
}

/** `POST /api/v1/resources/` */
export async function createResource(payload: NewResource): Promise<ResourceRow> {
  const { data } = await apiClient.post<ResourceRow>("/resources/", payload);
  return data;
}

/** `PATCH /api/v1/resources/<id>/` — details only; counts change through `adjustResource`. */
export async function updateResource(id: number, payload: ResourceEdit): Promise<ResourceRow> {
  const { data } = await apiClient.patch<ResourceRow>(`/resources/${id}/`, payload);
  return data;
}

/** `POST /api/v1/resources/<id>/adjust/` — a count changes, with the reason kept. */
export async function adjustResource(
  id: number,
  payload: { kind: AdjustKind; quantity: number; reason?: string }
): Promise<ResourceRow> {
  const { data } = await apiClient.post<ResourceRow>(`/resources/${id}/adjust/`, payload);
  return data;
}

/** `POST /api/v1/resources/<id>/retire/` */
export async function retireResource(
  id: number,
  payload: { action: "retire" | "restore"; reason?: string }
): Promise<ResourceRow> {
  const { data } = await apiClient.post<ResourceRow>(`/resources/${id}/retire/`, payload);
  return data;
}
