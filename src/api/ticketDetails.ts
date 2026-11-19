import { apiClient } from "./client";

/** One line of what has been done to a ticket. */
export interface TicketHistoryDto {
  action: string;
  /** A plain sentence: "Priority changed", "Reassigned", ... */
  label: string;
  by: string;
  role: string;
  /** "Medium → Critical", or the new value alone. */
  change: string;
  reason: string;
  at: string;
}

/** The full details of one ticket, for the people who work on it. */
export interface TicketDetailsDto {
  ticket_number: string;
  kind: "incident" | "service";
  title: string;
  status: string;
  description: string;
  location: string;
  raised_by: string;
  raised_by_email: string;
  raised_by_phone: string;
  /** "Signed in" or "Public form". */
  source: string;
  category: string;
  subcategory: string;
  created_at: string | null;
  accepted_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  sla_due_at: string | null;
  resolution_summary: string;
  history: TicketHistoryDto[];
}

/** `GET /api/v1/technician/tickets/<n>/details/` (queue roles, in their own scope). */
export async function fetchTicketDetails(
  ticketNumber: string,
  signal?: AbortSignal
): Promise<TicketDetailsDto> {
  const { data } = await apiClient.get<Partial<TicketDetailsDto>>(
    `/technician/tickets/${encodeURIComponent(ticketNumber)}/details/`,
    { signal }
  );
  // Fill what an older or partial answer leaves out, so the page never breaks.
  return {
    ticket_number: ticketNumber,
    kind: "incident",
    title: "",
    status: "",
    description: "",
    location: "",
    raised_by: "",
    raised_by_email: "",
    raised_by_phone: "",
    source: "",
    category: "",
    subcategory: "",
    created_at: null,
    accepted_at: null,
    resolved_at: null,
    closed_at: null,
    sla_due_at: null,
    resolution_summary: "",
    ...(data && !Array.isArray(data) ? data : {}),
    history: Array.isArray(data?.history) ? data.history : [],
  };
}
