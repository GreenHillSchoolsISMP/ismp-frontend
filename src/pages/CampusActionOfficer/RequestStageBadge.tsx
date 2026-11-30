import type { RequestStage } from '../../api/officer';

export const STAGE_LABELS: Record<RequestStage, string> = {
  pending: 'Pending',
  approved: 'Approved',
  provided: 'Provided',
  completed: 'Completed',
  declined: 'Declined',
};

/**
 * Where a service request is in its delivery: Pending, Approved, Provided,
 * Completed, or Declined. Each has its own colour.
 */
export function RequestStageBadge({ stage }: { stage: RequestStage }) {
  return (
    <span className={`co-stage co-stage--${stage}`} data-testid={`stage-${stage}`}>
      {STAGE_LABELS[stage]}
    </span>
  );
}
