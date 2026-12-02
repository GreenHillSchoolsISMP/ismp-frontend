import { apiClient } from "./client";
import type { ReportPeriod } from "./executiveReport";

/** A rating someone gave a resolved ticket. */
export interface FeedbackDto {
  rating: number;
  comment: string;
  channel: "app" | "email";
  created_at: string;
}

/**
 * Who ended the ticket: the requester who confirmed it, the 48-hour job, or
 * the officer who took a borrowed item back.
 */
export type ClosedBy = "requester" | "auto" | "return" | "procurement";

/** What the rating page needs to know about one ticket. */
export interface TicketFeedbackDto {
  ticket_number: string;
  title: string;
  kind: "incident" | "service";
  status: string;
  /** Set once the ticket is closed, so the page can say how it ended. */
  closed_by: ClosedBy | null;
  department: string;
  /** True while the ticket is resolved or closed and nobody has rated it. */
  can_rate: boolean;
  /** True once the ticket was reopened and resolved again: the rating may be updated. */
  can_change_rating?: boolean;
  feedback: FeedbackDto | null;
}

export interface FeedbackInput {
  rating: number;
  comment?: string;
}

export interface FeedbackSummaryDto {
  count: number;
  average: number | null;
  /** Number of ratings per star, keyed "1" to "5". */
  distribution: Record<string, number>;
  by_department: { department: string; count: number; average: number }[];
  needs_attention: {
    ticket_number: string;
    rating: number;
    comment: string;
    department: string;
    created_at: string;
  }[];
}

const ticketPath = (ticketNumber: string) =>
  `/tickets/${encodeURIComponent(ticketNumber)}/feedback/`;
const linkPath = (token: string) =>
  `/feedback/link/${encodeURIComponent(token)}/`;

/** `GET /api/v1/tickets/<number>/feedback/` (the requester, resolver or an admin). */
export async function fetchTicketFeedback(
  ticketNumber: string,
  signal?: AbortSignal
): Promise<TicketFeedbackDto> {
  const { data } = await apiClient.get<TicketFeedbackDto>(
    ticketPath(ticketNumber),
    { signal }
  );
  return data;
}

/** `POST /api/v1/tickets/<number>/feedback/` (only the requester; once, or again after a reopen). */
export async function submitTicketFeedback(
  ticketNumber: string,
  input: FeedbackInput
): Promise<TicketFeedbackDto> {
  const { data } = await apiClient.post<TicketFeedbackDto>(
    ticketPath(ticketNumber),
    input
  );
  return data;
}

/** `GET /api/v1/feedback/link/<token>/`: the page behind the email link. */
export async function fetchFeedbackByLink(
  token: string,
  signal?: AbortSignal
): Promise<TicketFeedbackDto> {
  const { data } = await apiClient.get<TicketFeedbackDto>(linkPath(token), {
    signal,
  });
  return data;
}

/** `POST /api/v1/feedback/link/<token>/`: rate without signing in. */
export async function submitFeedbackByLink(
  token: string,
  input: FeedbackInput
): Promise<TicketFeedbackDto> {
  const { data } = await apiClient.post<TicketFeedbackDto>(
    linkPath(token),
    input
  );
  return data;
}

/** What the reporter decides once they have rated a resolved ticket. */
export interface ResolutionActions {
  /** Satisfied: close the ticket. */
  confirm: () => Promise<void>;
  /** Not satisfied: reopen it, with the reason the team will read. */
  reopen: (reason: string) => Promise<void>;
}

/** Close or reopen from the signed-in ticket page. */
export function ticketResolution(ticketNumber: string): ResolutionActions {
  const base = `/tickets/${encodeURIComponent(ticketNumber)}`;
  return {
    confirm: async () => {
      await apiClient.post(`${base}/confirm/`, {});
    },
    reopen: async (reason) => {
      await apiClient.post(`${base}/reopen/`, { reason });
    },
  };
}

/** Close or reopen from the rating link in the email, no sign in needed. */
export function linkResolution(token: string): ResolutionActions {
  const base = linkPath(token);
  return {
    confirm: async () => {
      await apiClient.post(`${base}confirm/`, {});
    },
    reopen: async (reason) => {
      await apiClient.post(`${base}reopen/`, { reason });
    },
  };
}

/** `GET /api/v1/reports/feedback/` (Administrator or Department Head). */
export async function fetchFeedbackSummary(
  period: ReportPeriod,
  signal?: AbortSignal
): Promise<FeedbackSummaryDto> {
  const { data } = await apiClient.get<FeedbackSummaryDto>(
    "/reports/feedback/",
    { params: period, signal }
  );
  return data;
}
