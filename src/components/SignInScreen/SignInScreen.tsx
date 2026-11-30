import { useEffect, useState } from 'react';
import { authWorkspaceUrl } from '../../api/auth';
import { StaffLogo } from '../StaffLogo';
import './SignInScreen.css';

/**
 * The first wait of a sign-in, or the end of one that did not work.
 *
 * `checking` is the branded screen that holds the page while the session is
 * read; `error` explains what went wrong instead of leaving a blank page.
 */
export interface SignInScreenProps {
  variant?: 'checking' | 'error';
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  /** Offers the way back to the GreenHill workspace picker when configured. */
  showWorkspaceLink?: boolean;
}

/**
 * Nothing is shown for the first moment, so a sign-in that is already finished
 * (a warm session, a same-origin redirect) never flashes a screen on the way.
 */
const REVEAL_DELAY_MS = 300;

/** After this long the screen admits the wait and offers a way out. */
const SLOW_AFTER_MS = 8_000;

export function SignInScreen({
  variant = 'checking',
  title,
  message,
  onRetry,
  retryLabel = 'Try again',
  showWorkspaceLink = false,
}: SignInScreenProps) {
  const [revealed, setRevealed] = useState(false);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setRevealed(true), REVEAL_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (variant !== 'checking') return undefined;
    const timer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [variant]);

  if (variant === 'checking' && !revealed) return null;

  const workspace = showWorkspaceLink ? authWorkspaceUrl() : '';
  const actions = onRetry || workspace ? (
    <div className="signin-screen__actions">
      {onRetry && (
        <button
          type="button"
          className="signin-screen__button"
          onClick={() => onRetry()}
        >
          {retryLabel}
        </button>
      )}
      {workspace && (
        <a className="signin-screen__link" href={workspace}>
          Back to GreenHill workspace
        </a>
      )}
    </div>
  ) : null;

  return (
    <main
      className={`signin-screen signin-screen--${variant}`}
      role={variant === 'error' ? 'alert' : 'status'}
      aria-busy={variant === 'checking'}
    >
      <div className="signin-screen__panel">
        <StaffLogo alt="ISMP" className="signin-screen__logo" />
        <h1 className="signin-screen__title">{title ?? 'Signing you in…'}</h1>
        {message ? (
          <p className="signin-screen__text">{message}</p>
        ) : (
          variant === 'checking' && (
            <p className="signin-screen__text">
              Just a moment while we check your session.
            </p>
          )
        )}

        {variant === 'checking' && (
          <>
            <div className="signin-screen__spinner" aria-hidden="true">
              <span className="signin-screen__ring" />
              <span className="signin-screen__dots">
                <span />
                <span />
                <span />
              </span>
            </div>
            {slow && (
              <div className="signin-screen__slow">
                <p className="signin-screen__text">
                  This is taking longer than usual.
                </p>
                {actions}
              </div>
            )}
          </>
        )}

        {variant === 'error' && actions}
      </div>
    </main>
  );
}

export default SignInScreen;
