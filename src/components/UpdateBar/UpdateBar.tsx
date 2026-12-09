import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useServiceWorkerUpdate } from '../../hooks/useServiceWorkerUpdate';
import { resetUnsavedInput } from '../../utils/unsavedInput';
import './UpdateBar.css';

export interface UpdateBarProps {
  /** Undefined in the app: the build decides. Tests turn the check on explicitly. */
  enabled?: boolean;
}

/**
 * Tells the user a new build is waiting when the page could not reload itself,
 * because that would have thrown away what they were typing. The reload is the
 * user's decision at this point.
 */
export const UpdateBar: React.FC<UpdateBarProps> = ({ enabled }) => {
  const { updateReady, reload } = useServiceWorkerUpdate({ enabled });
  // Moving to another screen closes the forms that were open, and drops
  // whatever was typed into them. `key` changes on every navigation, including
  // a replace, so this needs no list of routes.
  const location = useLocation();

  useEffect(() => {
    resetUnsavedInput();
  }, [location.key]);

  if (!updateReady) return null;

  return (
    <div className="update-bar" role="status" aria-live="polite">
      <span className="update-bar__text">A new version is available</span>
      <button type="button" className="update-bar__action" onClick={reload}>
        Reload
      </button>
    </div>
  );
};