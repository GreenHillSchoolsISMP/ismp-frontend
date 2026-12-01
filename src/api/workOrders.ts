import { apiClient } from "./client";

/**
 * Work orders: maintenance and facilities work to assign, do and close.
 * Mirrors `ismp-backend/ismp/work_orders.py`.
 */

export type WorkOrderStatus = "OPEN" | "IN_PROGRESS" | "COMPLETED";
export type WorkOrderPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export const PRIORITIES: { value: WorkOrderPriority; label: string }[] = [
  { value: "URGENT", label: "Urgent" },
  { value: "HIGH", label: "High" },
  { value: "NORMAL", label: "Normal" },
  { value: "LOW", label: "Low" },
];

export interface WorkOrder {
  id: number;
  code: string;
  title: string;
  description: string;
  department_id: number;
  department: string;
  campus_id: number;
  campus: string;
  location: string;
  priority: WorkOrderPriority;
  priority_label: string;
  status: WorkOrderStatus;
  status_label: string;
  assignee_id: number | null;
  assignee: string;
  due_date: string | null;
  overdue: boolean;
  ticket_number: string;
  created_at: string;
  created_by: string;
  started_at: string | null;
  completed_at: string | null;
  completed_by: string;
  completion_note: string;
}

export interface WorkOrderBoard {
  summary: { open: number; in_progress: number; completed: number; urgent: number; overdue: number };
  scope: { role: string; can_create: boolean };
  results: WorkOrder[];
}

export interface WorkOrderFilters {
  campus?: string;
  priority?: WorkOrderPriority | "";
  search?: string;
  mine?: boolean;
  /** Only the work orders linked to this ticket, however old. */
  ticket?: string;
}

export interface NewWorkOrder {
  title: string;
  description?: string;
  department: number;
  campus: number;
  location?: string;
  priority: WorkOrderPriority;
  assigned_to?: number | null;
  assignee_name?: string;
  due_date?: string | null;
  ticket_number?: string;
}

export interface WorkOrderEvent {
  id: number;
  kind: string;
  label: string;
  note: string;
  actor: string;
  created_at: string;
}

export interface WorkOrderDetail extends WorkOrder {
  /** Newest first. */
  history: WorkOrderEvent[];
}

/** What can change until the work is completed. */
export interface WorkOrderEdit {
  title?: string;
  description?: string;
  location?: string;
  priority?: WorkOrderPriority;
  due_date?: string | null;
  assigned_to?: number | null;
  assignee_name?: string;
}

export interface Assignee {
  id: number;
  name: string;
  role: string;
}

export async function fetchWorkOrders(filters: WorkOrderFilters, signal?: AbortSignal): Promise<WorkOrderBoard> {
  const params: Record<string, string> = {};
  if (filters.campus) params.campus = filters.campus;
  if (filters.priority) params.priority = filters.priority;
  if (filters.search?.trim()) params.search = filters.search.trim();
  if (filters.mine) params.mine = "true";
  if (filters.ticket) params.ticket = filters.ticket;
  const { data } = await apiClient.get<WorkOrderBoard>("/work-orders/", { params, signal });
  return data;
}

export async function createWorkOrder(payload: NewWorkOrder): Promise<WorkOrder> {
  const { data } = await apiClient.post<WorkOrder>("/work-orders/", payload);
  return data;
}

export async function fetchWorkOrder(id: number, signal?: AbortSignal): Promise<WorkOrderDetail> {
  const { data } = await apiClient.get<WorkOrderDetail>(`/work-orders/${id}/`, { signal });
  return data;
}

export async function updateWorkOrder(id: number, payload: WorkOrderEdit): Promise<WorkOrder> {
  const { data } = await apiClient.patch<WorkOrder>(`/work-orders/${id}/`, payload);
  return data;
}

export async function startWorkOrder(
  id: number,
  payload: { assigned_to?: number | null; assignee_name?: string } = {}
): Promise<WorkOrder> {
  const { data } = await apiClient.post<WorkOrder>(`/work-orders/${id}/start/`, payload);
  return data;
}

export async function completeWorkOrder(id: number, note: string): Promise<WorkOrder> {
  const { data } = await apiClient.post<WorkOrder>(`/work-orders/${id}/complete/`, { note });
  return data;
}

export async function fetchAssignees(
  department: number,
  campus: number,
  signal?: AbortSignal
): Promise<Assignee[]> {
  const { data } = await apiClient.get<{ results: Assignee[] }>("/work-orders/assignees/", {
    params: { department, campus },
    signal,
  });
  return data.results;
}
