export type Priority = 'Critical' | 'High' | 'Medium' | 'Low';

export type SlaStatus = 'Breached' | 'At Risk' | 'On Track' | 'Needs Review';

export interface Incident {
  id: string;
  title: string;
  department: string;
  priority: Priority;
  sla: SlaStatus;
  opened: string;
  assigneeId: string;
}

export interface Technician {
  id: string;
  name: string;
}

export type RecentTicketStatus = 'Pending' | 'In Progress' | 'Resolved';

export interface RecentTicket {
  id: string;
  title: string;
  description: string;
  department: string;
  campus: string;
  priority: Priority;
  status: RecentTicketStatus;
  reportedBy: string;
  reportedOn: string;
  assigneeId?: string;
  escalated?: boolean;
}

export type ToastType = 'success' | 'info' | 'warning' | 'error';

export interface Toast {
  id: number;
  message: string;
  type: ToastType;
}
