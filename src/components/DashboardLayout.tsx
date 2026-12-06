import React from 'react';
import { useIdentity } from '../hooks/useIdentity';
import { PageBanner } from './PageBanner';
import '../pages/SupervisorDashboard/supervisorDashboard.css';
import './dashboardPolish.css';

interface DashboardLayoutProps {
  /** Three words at most. */
  title?: string;
  /** One short line for the banner; falls back to `note`, then to the role. */
  subtitle?: string;
  /** A short page note, used as the subtitle when there is no subtitle. */
  note?: string;
  /** Shows the page-wide search box just below the banner. */
  onSearch?: (value: string) => void;
  children: React.ReactNode;
}

/**
 * Page shell for the staff dashboards. The navigation lives in the shared
 * `SideNav` mounted once by `SideNavProvider`; this layout supplies the same
 * banner as every other staff page, then the page's content column.
 *
 * The banner carries only the controls, the brand, the title and one line, so
 * a phone shows the page, not a wall of text. Anything the page needs to search
 * or filter by sits below the band, at full width.
 */
export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  title = 'Dashboard',
  subtitle,
  note,
  onSearch,
  children,
}) => {
  const identity = useIdentity();
  const line = subtitle ?? note ?? identity.line;

  return (
    <div className="gh-dashboard">
      <main className="gh-main">
        <PageBanner title={title} subtitle={line} />
        {onSearch && (
          <div className="gh-banner-search">
            <input
              data-testid="global-search"
              className="gh-search"
              type="search"
              placeholder="Search incidents, services, or anything..."
              aria-label="Search incidents, services, or anything"
              onChange={(event) => onSearch(event.target.value)}
            />
          </div>
        )}
        <div className="gh-content">{children}</div>
      </main>
    </div>
  );
};