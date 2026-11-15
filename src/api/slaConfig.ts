import { apiClient } from "./client";

export type SlaPriority = "P1" | "P2" | "P3" | "P4";

export interface SlaTargetDto {
  priority: SlaPriority;
  label: string;
  /** Working minutes; null when no target has been set yet. */
  target_minutes: number | null;
}

export interface SlaBreakDto {
  label: string;
  start: string;
  end: string;
}

export interface SlaWorkingDayDto {
  /** 0 = Monday ... 6 = Sunday. */
  weekday: number;
  label: string;
  is_working_day: boolean;
  start: string | null;
  end: string | null;
  breaks: SlaBreakDto[];
}

export interface SlaHolidayDto {
  id: number;
  date: string;
  name: string;
}

export interface SlaConfigDto {
  time_zone: string;
  default_targets: SlaTargetDto[];
  working_hours: SlaWorkingDayDto[];
  holidays: SlaHolidayDto[];
}

export interface SlaTargetInput {
  priority: SlaPriority;
  target_minutes: number;
}

export interface SlaWorkingDayInput {
  weekday: number;
  is_working_day: boolean;
  start: string | null;
  end: string | null;
  breaks: SlaBreakDto[];
}

/** `GET /api/v1/sla-config/` (Administrator only). */
export async function fetchSlaConfig(signal?: AbortSignal): Promise<SlaConfigDto> {
  const { data } = await apiClient.get<SlaConfigDto>("/sla-config/", { signal });
  return data;
}

/** `PUT /api/v1/sla-config/default-targets/`: send all four priorities. */
export async function saveSlaTargets(targets: SlaTargetInput[]): Promise<SlaTargetDto[]> {
  const { data } = await apiClient.put<SlaTargetDto[]>(
    "/sla-config/default-targets/",
    targets
  );
  return data;
}

/**
 * `PUT /api/v1/sla-config/working-hours/`: send all seven days. The server
 * replaces each day's breaks with the ones sent, so existing breaks must be
 * sent back unchanged.
 */
export async function saveSlaWorkingHours(
  days: SlaWorkingDayInput[]
): Promise<SlaWorkingDayDto[]> {
  const { data } = await apiClient.put<SlaWorkingDayDto[]>(
    "/sla-config/working-hours/",
    days
  );
  return data;
}

/** `POST /api/v1/sla-config/holidays/` */
export async function addSlaHoliday(date: string, name: string): Promise<SlaHolidayDto> {
  const { data } = await apiClient.post<SlaHolidayDto>("/sla-config/holidays/", {
    date,
    name,
  });
  return data;
}

/** `DELETE /api/v1/sla-config/holidays/<id>/` */
export async function removeSlaHoliday(id: number): Promise<void> {
  await apiClient.delete(`/sla-config/holidays/${id}/`);
}