import { apiClient } from './client';

export { escalateTicket } from './officer';

const ticketUrl = (ticketNumber: string) =>
  `/technician/tickets/${encodeURIComponent(ticketNumber)}`;

/** The server stores P1–P4; the screens show Critical–Low. */
export const PRIORITY_TO_API: Record<string, string> = {
  Critical: 'P1',
  High: 'P2',
  Medium: 'P3',
  Low: 'P4',
};

export interface EligibleTechnician {
  technician_id: number;
  name: string;
  active_ticket_count: number;
  /** Where the officer works; shown when an administrator picks from every officer. */
  campus?: string;
  department?: string;
}

export interface EligibleTechnicians {
  technicians: EligibleTechnician[];
  /** True while the ticket is reopened. */
  reopened: boolean;
  /** Who resolved it last; empty when the ticket is not reopened. */
  lastHandledBy: string;
}

/** `GET technician/tickets/<n>/eligible-technicians/`, with the reopen details. */
export async function fetchEligibleTechniciansInfo(
  ticketNumber: string
): Promise<EligibleTechnicians> {
  const { data } = await apiClient.get<{
    technicians: EligibleTechnician[];
    reopened?: boolean;
    last_handled_by?: string;
  }>(`${ticketUrl(ticketNumber)}/eligible-technicians/`);
  return {
    technicians: data?.technicians ?? [],
    reopened: Boolean(data?.reopened),
    lastHandledBy: data?.last_handled_by ?? '',
  };
}

/** `GET technician/tickets/<n>/eligible-technicians/` */
export async function fetchEligibleTechnicians(
  ticketNumber: string
): Promise<EligibleTechnician[]> {
  return (await fetchEligibleTechniciansInfo(ticketNumber)).technicians;
}

/** `POST technician/tickets/<n>/reassign/` — also assigns an unassigned ticket. */
export async function reassignTicket(
  ticketNumber: string,
  technicianId: number,
  reason: string
) {
  const { data } = await apiClient.post<{
    ticket_number: string;
    status: string;
    assigned_to_id: number | null;
    assigned_to_name: string;
  }>(`${ticketUrl(ticketNumber)}/reassign/`, {
    technician_id: technicianId,
    reason,
  });
  return data;
}

/** `PATCH technician/tickets/<n>/priority/` — `value` is P1–P4 for incidents. */
export async function changeTicketPriority(
  ticketNumber: string,
  value: string,
  reason: string
) {
  const { data } = await apiClient.patch(
    `${ticketUrl(ticketNumber)}/priority/`,
    { value, reason }
  );
  return data;
}

export interface WorkNote {
  id: number;
  body: string;
  author_id: number;
  author_name: string;
  created_at: string;
}

/** `GET technician/tickets/<n>/notes/` */
export async function fetchNotes(ticketNumber: string): Promise<WorkNote[]> {
  const { data } = await apiClient.get<WorkNote[]>(
    `${ticketUrl(ticketNumber)}/notes/`
  );
  return Array.isArray(data) ? data : [];
}

/** `POST technician/tickets/<n>/notes/` */
export async function addNote(
  ticketNumber: string,
  body: string
): Promise<WorkNote> {
  const { data } = await apiClient.post<WorkNote>(
    `${ticketUrl(ticketNumber)}/notes/`,
    { body }
  );
  return data;
}

export interface TransferPayload {
  department_id: number;
  campus_id: number;
  reason: string;
  /** Incidents, when the department changes. */
  category_id?: number;
  subcategory_id?: number;
  /** Service requests, when the department changes. */
  service_id?: number;
}

/** `POST technician/tickets/<n>/transfer/` */
export async function transferTicket(
  ticketNumber: string,
  payload: TransferPayload
) {
  const { data } = await apiClient.post(
    `${ticketUrl(ticketNumber)}/transfer/`,
    payload
  );
  return data;
}

export type ExportFormat = 'csv' | 'xlsx';

/**
 * `GET technician/tickets/export/` — downloads the tickets the signed-in
 * user can see (up to 5000 rows) as a file.
 */
export async function downloadTicketExport(
  format: ExportFormat,
  filters: Record<string, string> = {}
): Promise<void> {
  const response = await apiClient.get<Blob>('/technician/tickets/export/', {
    params: { ...filters, export_format: format },
    responseType: 'blob',
  });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = `tickets.${format}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}