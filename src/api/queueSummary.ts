import { apiClient } from './client';
import type { OfficerQueueState, TicketKind } from './officer';

export interface QueueSummaryDto {
  total: number;
  states: { state: OfficerQueueState; label: string; count: number }[];
}

export async function fetchQueueSummary(
  kind: TicketKind,
  signal?: AbortSignal
): Promise<QueueSummaryDto> {
  const response = await apiClient.get<QueueSummaryDto>(
    '/technician/queue/summary/',
    { params: { kind }, signal }
  );
  return response.data;
}