import { apiClient } from "./client";

export interface ExecutiveSlaTotals {
  met: number;
  breached: number;
  pending: number;
  not_measured: number;
  /** A percentage, or null when no ticket has been measured yet. */
  compliance_rate: number | null;
}

export interface ExecutiveReportDto {
  totals: { sla: ExecutiveSlaTotals };
}

export interface ReportPeriod {
  from: string;
  to: string;
}

const ymd = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;

/** The last `days` days, today included, as YYYY-MM-DD dates. */
export function lastDaysPeriod(days: number): ReportPeriod {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - (days - 1));
  return { from: ymd(from), to: ymd(to) };
}

/** `GET /api/v1/reports/executive/` (Administrator or Department Head). */
export async function fetchExecutiveReport(
  period: ReportPeriod,
  signal?: AbortSignal
): Promise<ExecutiveReportDto> {
  const { data } = await apiClient.get<ExecutiveReportDto>("/reports/executive/", {
    params: period,
    signal,
  });
  return data;
}

/** `GET /api/v1/reports/executive/?export=csv` as a file. */
export async function downloadExecutiveReportCsv(period: ReportPeriod): Promise<Blob> {
  const { data } = await apiClient.get<Blob>("/reports/executive/", {
    params: { ...period, export: "csv" },
    responseType: "blob",
  });
  return data;
}