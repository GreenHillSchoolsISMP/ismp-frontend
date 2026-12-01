import { apiClient } from "./client";
import type { OverviewScope } from "./overview";

/**
 * Reports and analytics: how a department's service operation performed in a
 * month. Mirrors `ismp-backend/ismp/operations_report.py`. Everything is counted
 * on the server, so the page and its exports always agree.
 */

export interface MonthOption {
  value: string;
  label: string;
}

export interface ReportPeriod {
  /** "2026-11" */
  month: string;
  label: string;
  is_current: boolean;
  options: MonthOption[];
}

export interface ReportCards {
  received: number;
  /** On time against the date the requester needed it. `rate` is null with nothing due. */
  fulfilment: { rate: number | null; on_time: number; due: number };
  response: { average_hours: number | null; answered: number };
  utilisation: { percent: number | null };
}

export interface VolumeMonth {
  month: string;
  label: string;
  count: number;
  selected: boolean;
}

export interface CampusRow {
  campus: string;
  count: number;
  percent: number;
}

export interface CategoryRow {
  category: string;
  requests: number;
  fulfilled: number;
  rate: number;
}

export interface ControlRow {
  key: string;
  label: string;
  count: number;
  tone: "red" | "amber" | "blue";
  link: string;
}

export interface OperationsReportDto {
  scope: OverviewScope;
  period: ReportPeriod;
  cards: ReportCards;
  volume: { year: number; months: VolumeMonth[] };
  campuses: CampusRow[];
  categories: CategoryRow[];
  controls: ControlRow[];
}

export interface ReportFilters {
  month?: string;
  department?: string;
  campus?: string;
}

/** `GET /api/v1/reports/operations/` (supervisor, department head, administrator). */
export async function fetchOperationsReport(
  filters: ReportFilters,
  signal?: AbortSignal
): Promise<OperationsReportDto> {
  const params: Record<string, string> = {};
  if (filters.month) params.month = filters.month;
  if (filters.department) params.department = filters.department;
  if (filters.campus) params.campus = filters.campus;
  const { data } = await apiClient.get<OperationsReportDto>("/reports/operations/", { params, signal });
  return data;
}
