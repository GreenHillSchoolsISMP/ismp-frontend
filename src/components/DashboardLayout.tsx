import React from 'react';
import { PageHeader } from './PageHeader';
import '../pages/SupervisorDashboard/supervisorDashboard.css';
import './dashboardPolish.css';

interface DashboardLayoutProps {
  /** Three words at most. */
  title?: string;
  /** One short line under the title: what this page wants the reader to do. */
  hint?: string;
  /** Page buttons, shown in a row just below the header. */
  actions?: React.ReactNode;
  /** Shows the page-wide search box just below the header. */
  onSearch?: (value: string) => void;
  children: React.ReactNode;
}

/**
 * Page shell for the staff dashboards. The navigation lives in the shared
 * `SideNav` mounted once by `SideNavProvider`; this layout supplies the same
 * header as every other staff page, then the page's content column.
 *
 * The header carries the controls and the title and nothing else, so a phone
 * shows the page, not a wall of text. Anything the page needs to search or
 * filter by sits below the header, at full width.
 */
export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  title = 'Dashboard',
  hint,
  actions,
  onSearch,
  children,
}) => (
  <div className="gh-dashboard">
    <main className="gh-main">
      <PageHeader title={title} hint={hint} actions={actions} />
      {onSearch && (
        <div className="gh-page-search">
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