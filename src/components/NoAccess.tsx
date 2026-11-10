import { Link } from 'react-router-dom';
import './NoAccess.css';

/**
 * Shown when a signed-in user opens a page their role does not own. The route
 * guard renders it instead of the page, so typing the address directly is
 * refused the same way the menu is.
 */
export function NoAccess({ page = 'this page' }: { page?: string }) {
  return (
    <main className="no-access" role="alert">
      <h1 className="no-access__title">No access</h1>
      <p className="no-access__text">
        You don&apos;t have access to {page}. Your role does not include it —
        contact your administrator if you think it should.
      </p>
      <Link to="/staff/home" className="no-access__link">
        Go to Home
      </Link>
    </main>
  );
}

export default NoAccess;
