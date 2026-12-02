import './AppLoading.css';

/**
 * A plain page in the app background: no logo, no words, no spinner.
 *
 * Shown while the session is being read and while the browser is on its way to
 * or back from auth, so someone who is not signed in yet sees nothing but the
 * colour of the app. Nothing is announced either: there is nothing to read.
 */
export function AppBlank() {
  return <div className="app-blank" data-testid="app-blank" aria-hidden="true" />;
}

/**
 * The app frame in grey: the rail on the left, the header band, and the blocks
 * of the page that is about to appear.
 *
 * Shown to someone who was signed in on this browser before, so the app opens
 * on the shape it will keep instead of an empty page. It is static: every block
 * is a placeholder and none of them is filled from the backend, so real data
 * can never appear here before the session is confirmed.
 */
export function AppSkeleton() {
  return (
    <div
      className="app-skeleton"
      data-testid="app-skeleton"
      role="status"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className="app-skeleton__rail">
        <span className="app-skeleton__block app-skeleton__mark" />
        <span className="app-skeleton__line" />
        <span className="app-skeleton__line" />
        <span className="app-skeleton__line" />
        <span className="app-skeleton__line" />
        <span className="app-skeleton__line" />
      </div>
      <div className="app-skeleton__page">
        <span className="app-skeleton__block app-skeleton__band" />
        <span className="app-skeleton__block app-skeleton__card" />
        <div className="app-skeleton__row">
          <span className="app-skeleton__block app-skeleton__tile" />
          <span className="app-skeleton__block app-skeleton__tile" />
          <span className="app-skeleton__block app-skeleton__tile" />
        </div>
      </div>
    </div>
  );
}

export default AppSkeleton;
