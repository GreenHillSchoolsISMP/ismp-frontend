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
