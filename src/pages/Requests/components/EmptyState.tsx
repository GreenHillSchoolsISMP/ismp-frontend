import type { ReactNode } from 'react';
import { SearchX, Inbox } from 'lucide-react';

interface EmptyStateProps {
  /** "filtered" means results were narrowed to nothing; "account" means no reports at all. */
  variant?: 'filtered' | 'account';
  title?: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({
  variant = 'filtered',
  title,
  description,
  action,
}: EmptyStateProps) {
  const Icon = variant === 'account' ? Inbox : SearchX;
  const resolvedTitle =
    title ??
    (variant === 'account'
      ? 'You have not submitted any requests yet'
      : 'No requests match these filters');
  const resolvedDescription =
    description ??
    (variant === 'account'
      ? 'Incidents you report and service requests you submit will appear here with their latest status.'
      : 'Try a different status, priority or search term — or clear the filters to see everything.');

  return (
    <div className="empty-state">
      <Icon size={28} strokeWidth={1.6} aria-hidden="true" />
      <h3>{resolvedTitle}</h3>
      <p>{resolvedDescription}</p>
      {action}
    </div>
  );
}
