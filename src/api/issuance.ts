import { apiClient } from "./client";

/**
 * Issuance and returns: what is out on loan, to whom, and when it is due back.
 * Mirrors `ismp-backend/ismp/issuance.py`. The server decides what a person
 * sees and whether there is enough stock; the page only draws what it is given.
 */

export type IssueStatus = "reserved" | "in_use" | "due_today" | "overdue" | "returned";
export type IssueCondition = "good" | "damaged" | "lost";

export interface IssueRow {
  id: number;
  issue_code: string;
  resource_id: number;
  resource: string;
  code: string;
  quantity: number;
  holder: string;
  holder_department: string;
  campus_id: number;
  campus: string;
  department_id: number;
  department: string;
  issued_at: string | null;
  starts_at: string | null;
  due_at: string | null;
  status: IssueStatus;
  /** From an approved request, or handed over directly. */
  source: "request" | "direct";
  ticket_number: string;
  request_title: string;
  /** A request line can be moved along only once someone has accepted it. */
  request_ready: boolean;
  returned_at: string | null;
  condition: string;
  over_capacity: boolean;
  override_reason: string;
  notes: string;
}

export interface IssuanceDto {
  summary: { out: number; units_out: number; due_today: number; overdue: number; reserved: number };
  scope: { role: string; can_issue: boolean; can_override: boolean };
  results: IssueRow[];
}

export interface IssuanceFilters {
  campus?: string;
  department?: string;
  status?: IssueStatus | "";
  search?: string;
  include_returned?: boolean;
}

export interface NewIssue {
  resource: number;
  quantity: number;
  holder_name: string;
  holder_department?: string;
  due_at?: string | null;
  notes?: string;
  override_reason?: string;
}

/** Why an issue was refused for lack of stock. */
export interface IssueCapacity {
  resource: string;
  asked: number;
  free: number;
  usable: number;
  held: number;
  can_override: boolean;
}

export async function fetchIssuance(filters: IssuanceFilters, signal?: AbortSignal): Promise<IssuanceDto> {
  const params: Record<string, string> = {};
  if (filters.campus) params.campus = filters.campus;
  if (filters.department) params.department = filters.department;
  if (filters.status) params.status = filters.status;
  if (filters.search?.trim()) params.search = filters.search.trim();
  if (filters.include_returned) params.include_returned = "true";
  const { data } = await apiClient.get<IssuanceDto>("/issuance/", { params, signal });
  return data;
}

export async function recordIssue(payload: NewIssue): Promise<IssueRow> {
  const { data } = await apiClient.post<IssueRow>("/issuance/", payload);
  return data;
}

export async function confirmReturn(
  id: number,
  payload: { condition: IssueCondition; note?: string }
): Promise<IssueRow> {
  const { data } = await apiClient.post<IssueRow>(`/issuance/${id}/return/`, payload);
  return data;
}
