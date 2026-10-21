export type IncidentPriority = 'P1' | 'P2' | 'P3' | 'P4';

export type IncidentStatus = 'In progress' | 'Pending' | 'Escalated' | 'Resolved';

export type IncidentAction = 'Assigned.' | 'start.' | 'Assigned' | 'Unassigned' | 'Resolved';

export type IncidentCategory = 'IT / Systems' | 'Maintenance' | 'Facilities' | 'Security' | 'General';

export interface IncidentOfficer {
  name: string;
  avatar: string;
  online: boolean;
  role?: string;
  email?: string;
}

export interface IncidentItem {
  id: string;
  title: string;
  type: IncidentCategory;
  priority: IncidentPriority;
  status: IncidentStatus;
  sla: string;
  owner: IncidentOfficer;
  action: IncidentAction;
  location?: string;
  description?: string;
  dueTime?: string;
  createdTime?: string;
  history?: {
    time: string;
    action: string;
    actor: string;
  }[];
}

export interface DashboardStats {
  assigned: number;
  dueToday: number;
  slaAtRisk: number;
  resolved: number;
}
