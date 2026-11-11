interface ApiNoticeProps {
  title: string;
  message: string;
  /** Omit to render the notice without a retry button. */
  onRetry?: () => void;
  retryLabel?: string;
  testId?: string;
}

/**
 * The one block pages show when their data cannot be loaded: it names what
 * went wrong and offers a retry instead of falling back to sample data.
 */
export const ApiNotice = ({
  title,
  message,
  onRetry,
  retryLabel = 'Try again',
  testId,
}: ApiNoticeProps) => (
  <div className="empty-state" role="alert" data-testid={testId}>
    <h3>{title}</h3>
    <p>{message}</p>
    {onRetry && (
      <button
        type="button"
        className="gh-btn-outline"
        data-testid={testId ? `${testId}-retry` : undefined}
        onClick={onRetry}
      >
        {retryLabel}
      </button>
    )}
  </div>
);

export default ApiNotice;
