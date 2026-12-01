export type Priority = 'Critical' | 'High' | 'Medium' | 'Low';

export type SlaStatus = 'Breached' | 'At Risk' | 'On Track' | 'Needs Review';

export interface Incident {
  id: string;
  title: string;
  description?: string;
  department: string;
  campus?: string;
  priority: Priority;
  sla: SlaStatus;
  opened: string;
  resolutionTarget?: string;
  assigneeId?: string;
  assigneeName?: string;
  campusId?: number;
  escalated?: boolean;
}

export interface Technician {
  id: string;
  name: string;
}

export type RecentTicketStatus = 'Pending' | 'Reopened' | 'In Progress' | 'Resolved' | 'Closed';

export interface RecentTicket {
  id: string;
  title: string;
  description: string;
  department: string;
  campus: string;
  priority: Priority;
  status: RecentTicketStatus;
  /** True once the requester confirmed the resolution, or 48 hours passed. */
  closed?: boolean;
  reportedBy: string;
  reportedOn: string;
  createdAt?: string;
  assigneeId?: string;
  escalated?: boolean;
}

/** Where a ticket is being sent, and why. */
export interface TransferRequest {
  department: string;
  campus: string;
  reason: string;
  departmentId?: number;
  campusId?: number;
  categoryId?: number;
  subcategoryId?: number;
}

export interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
}
