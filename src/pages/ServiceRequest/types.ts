import type { Department } from '../../data/departments';
import type { Ticket } from '../../context/AppDataContext';

export type ServiceUrgency = 'Low' | 'Medium' | 'High' | 'Critical';

export interface AttachedFile {
  id: string;
  file: File;
  name: string;
  size: number;
  sizeFormatted: string;
  type: string;
}

export interface ServiceFormData {
  departmentId: string;
  serviceType: string;
  title: string;
  description: string;
  urgency: ServiceUrgency;
  justification: string;
  campus: string;
  location: string;
  quantity: number;
  requestedDate: string;
  accessRequirements: string;
  specifications: string;
  attachments: AttachedFile[];
}

export interface ServiceFormErrors {
  title?: string;
  serviceType?: string;
  description?: string;
  urgency?: string;
  justification?: string;
  campus?: string;
  location?: string;
  quantity?: string;
  requestedDate?: string;
  accessRequirements?: string;
  specifications?: string;
  general?: string;
}

export interface ServiceRequirementDetail {
  id: string;
  serviceName: string;
  turnaroundTime: string;
  noticeRequired: string;
  approvalsNeeded: string;
  prerequisites: string[];
  documentNotice?: string;
  quantityLabel?: string;
  specsLabel?: string;
  accessLabel?: string;
  suggestedPlaceholderTitle: string;
  suggestedPlaceholderDesc: string;
  suggestedJustificationExample: string;
}

export interface ServiceRequestFormProps {
  department?: Department;
  preselectedService?: string;
  onSubmit?: (data: ServiceFormData) => Promise<Ticket | void> | Ticket | void;
  onBack?: () => void;
  onFinish?: (ticketId: string) => void;
}
