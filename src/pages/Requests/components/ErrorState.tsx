import { AlertTriangle, RefreshCw } from 'lucide-react';
import { errorMessage, isApiError } from '../apiErrors';

interface ErrorStateProps {
  error: unknown;
  onRetry: () => void;
  /** Shown above the message, e.g. "Could not load your requests". */
  title?: string;
  compact?: boolean;
}

function hintFor(error: unknown): string | null {
  if (!isApiError(error)) return null;

  if (error.code === 'timeout') {
    return 'The server took too long to respond.';
  }
  if (error.code === 'network') {
    return 'You appear to be offline, or the API is unreachable.';
  }
  if (error.code === 'http' && error.status >= 500) {
    return 'The service is having trouble right now. Try again in a moment.';
  }
  if (error.code === 'http' && error.status === 401) {
    return 'Your session may have expired. Sign in again to continue.';
  }
  return null;
}

/** Shown when the request history call fails. */
export function ErrorState({
  error,
  onRetry,
  title = 'We could not load your requests',
  compact = false,
}: ErrorStateProps) {
  const hint = hintFor(error);
  const status = isApiError(error) && error.status ? error.status : null;

  return (
    <div
      className={`error-state${compact ? ' error-state--compact' : ''}`}
      role="alert"
    >
      <span className="error-state__icon" aria-hidden="true">
        <AlertTriangle size={compact ? 16 : 22} />
      </span>

      <div className="error-state__body">
        <strong>{title}</strong>
        <p>{errorMessage(error)}</p>
        {hint && <p className="error-state__hint">{hint}</p>}
        {status && status >= 400 && (
          <p className="error-state__code">Reference: HTTP {status}</p>
        )}
      </div>

      <button type="button" className="btn btn-primary btn-sm" onClick={onRetry}>
        <RefreshCw size={14} aria-hidden="true" />
        Try again
      </button>
    </div>
  );
}
