/**
 * Data transfer objects mirroring the Django REST Framework serializers.
 * Keep these in sync with `ismp-backend/ismp/serializers.py`.
 */

export interface DepartmentDto {
  id: number;
  name: string;
  description: string;
}

export interface CategoryDto {
  id: number;
  name: string;
  description: string;
  department: number | null;
  department_name: string | null;
}

export interface SubcategoryDto {
  id: number;
  name: string;
  priority: "P1" | "P2" | "P3" | "P4" | string;
  sla: string;
  description: string;
}

export interface CampusDto {
  id: number;
  name: string;
  location: string;
}

export interface ServiceDto {
  id: number;
  name: string;
  description: string;
  category: number;
  category_name: string;
  department: number;
  department_name: string;
  approval_person: string;
  fulfilment_target: string;
  requirements: string;
  eligibility: string;
  requires_purchase: boolean;
}

export type IncidentStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "PENDING"
  | "RESOLVED"
  | "CLOSED";

export interface IncidentDto {
  id: number;
  department: number;
  department_name: string;
  category: number;
  category_name: string;
  subcategory: number;
  subcategory_name: string;
  campus: number;
  campus_name: string;
  reporter_name: string;
  reporter_email: string;
  reporter_phone: string;
  title: string;
  location: string;
  required_by: string | null;
  description: string;
  priority: string;
  sla: string;
  ticket_number: string;
  status: IncidentStatus | string;
  created_at: string;
  attachment_count: number;
}

export interface TicketDto {
  id: number;
  ticketNumber: string;
  ticket_type: "INCIDENT" | "SERVICE";
  status: string;
  service: number | null;
  category: string;
  description: string;
  reportedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrackTicketDto {
  ticket_number: string;
  title: string;
  status: IncidentStatus | string;
  progress_message: string;
  priority: string;
  sla: string;
  department_name: string | null;
  category_name: string;
  campus_name: string;
  last_updated: string;
}

export interface HelpSectionDto {
  heading: string;
  text: string;
}

export interface HelpContentDto {
  title: string;
  text: string;
  sections: HelpSectionDto[];
}

export interface DepartmentFaqDto {
  question: string;
  answer: string;
}

/** Map of department name -> list of FAQs. */
export type DepartmentFaqsDto = Record<string, DepartmentFaqDto[]>;

/** Payload used by the reporting form when submitting an incident. */
export interface IncidentSubmission {
  department: number;
  category: number;
  subcategory: number;
  campus: number;
  title: string;
  location: string;
  description: string;
  reporter_name?: string;
  reporter_email?: string;
  reporter_phone?: string;
  attachments?: File[];
}

/** Payload used by the reporting form when submitting a service request. */
export interface ServiceRequestSubmission {
  service: number;
  category: string;
  description: string;
  reportedBy: string;
}
