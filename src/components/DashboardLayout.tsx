import React from 'react';
import { TopBar } from './TopBar';
import '../pages/SupervisorDashboard/supervisorDashboard.css';
import './dashboardPolish.css';

interface DashboardLayoutProps {
  title?: string;
  /** A full line that replaces the signed-in user's role and scope. */
  subtitle?: string;
  /** A page note shown after the role, e.g. `Breach Queue`. */
  note?: string;
  onSearch?: (value: string) => void;
  onOpenNotifications?: () => void;
  children: React.ReactNode;
}

/**
 * Page shell for the staff dashboards. The navigation lives in the shared
 * `SideNav` mounted once by `SideNavProvider`; this layout only supplies the
 * page's own header and content column.
 */
export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  title,
  subtitle,
  note,
  onSearch,
  onOpenNotifications,
  children,
}) => (
  <div className="gh-dashboard">
    <main className="gh-main">
      <TopBar
        title={title}
        subtitle={subtitle}
        note={note}
        onSearch={onSearch}
        onOpenNotifications={onOpenNotifications}
      />
      <div className="gh-content">{children}</div>
    </main>
  </div>
);
