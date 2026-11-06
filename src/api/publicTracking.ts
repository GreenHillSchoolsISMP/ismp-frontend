import { apiClient, toApiError } from "./client";
import type { PublicReportTicket } from "./publicReport";

export interface PublicTrackStageDates {
  open: string | null;
  in_progress: string | null;
  pending: string | null;
  pending_parts: string | null;
  resolved: string | null;
  closed: string | null;
}

export interface PublicTrackUpdate {
  label: string;
  at: string;
}

export type VerifiedPublicReportTicket = PublicReportTicket & {
  stageDates?: PublicTrackStageDates;
  updates?: PublicTrackUpdate[];
};

interface PublicTrackResponse {
  ticket_number: string;
  title: string;
  status: string;
  progress_message: string;
  department_name: string | null;
  category_name: string;
  campus_name: string;
  last_updated: string;
  stage_dates: PublicTrackStageDates;
  updates: PublicTrackUpdate[];
}

export interface PublicTrackVerification {
  ticketNumber: string;
  proof: string;
}

const NO_MATCH_STATUSES = [403, 404];

/**
 * Verifies the reporter's proof with the ticket number before returning the
 * backend's public-safe tracking fields.
 */
export async function verifyPublicReport(
  query: PublicTrackVerification
): Promise<VerifiedPublicReportTicket | null> {
  let response: PublicTrackResponse;

  try {
    const result = await apiClient.post<PublicTrackResponse>(
      "/tickets/track/verify/",
      {
        ticket_number: query.ticketNumber,
        proof: query.proof,
      }
    );
    response = result.data;
  } catch (error) {
    const failure = toApiError(error);
    if (failure.status !== null && NO_MATCH_STATUSES.includes(failure.status)) {
      return null;
    }
    throw failure;
  }

  return {
    ticketNumber: response.ticket_number,
    title: response.title,
    status: response.status,
    progressMessage: response.progress_message,
    department: response.department_name,
    category: response.category_name,
    campus: response.campus_name,
    lastUpdated: response.last_updated,
    stageDates: response.stage_dates,
    updates: response.updates,
  };
}
