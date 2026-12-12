import React from 'react';
import { useContextNotice } from '../hooks/useContextNotice';
import './ContextNotice.css';

/**
 * Confirms a change of role, on whichever page the change landed.
 *
 * It sits under the header, out of the way, and says itself; the pages that
 * render the header all pick up the same message, because it is held above
 * them rather than by the page that changed the role.
 */
export const ContextNotice: React.FC = () => {
  const message = useContextNotice();
  if (!message) return null;
  return (
    <p className="context-notice" role="status" aria-live="polite">
      {message}
    </p>
  );
};
