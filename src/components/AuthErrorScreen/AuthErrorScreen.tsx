import { authWorkspaceUrl } from '../../api/auth';
import './AuthErrorScreen.css';

/**
 * What a sign-in shows when it did not work: the only screen of the sign-in
 * that has anything to say.
 *
 * A sign-in that is still running shows a blank page (see `AppBlank`), because
 * there is nothing for the person to read or do while the browser is on its way
 * to auth. A sign-in that failed has to explain itself, so this screen appears
 * only when something actually went wrong: auth refused, the network is down,
 * or the account has no access.
 */
export interface AuthErrorScreenProps {
  title: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  /** Offers the way back to the GreenHill workspace picker when configured. */
  showWorkspaceLink?: boolean;
}

export function AuthErrorScreen({
  title,
  message,
  onRetry,
  retryLabel = 'Try again',
  showWorkspaceLink = false,
}: AuthErrorScreenProps) {
  const workspace = showWorkspaceLink ? authWorkspaceUrl() : '';
  const actions =
    onRetry || workspace ? (
      <div className="auth-error__actions">
        {onRetry && (
          <button
            type="button"
            className="auth-error__button"
            onClick={() => onRetry()}
          >
            {retryLabel}
          </button>
        )}
        {workspace && (
          <a className="auth-error__link" href={workspace}>
            Back to GreenHill workspace
          </a>
        )}
      </div>
    ) : null;

  return (
    <main className="auth-error" role="alert">
      <div className="auth-error__panel">
        <h1 className="auth-error__title">{title}</h1>
        {message && <p className="auth-error__text">{message}</p>}
        {actions}
      </div>
    </main>
  );
}

export default AuthErrorScreen;
