import React from 'react';
import { TopBar } from './TopBar';
import '../pages/SupervisorDashboard/supervisorDashboard.css';
import './dashboardPolish.css';

interface DashboardLayoutProps {
  title?: string;
  subtitle?: string;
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
  onSearch,
  onOpenNotifications,
  children,
}) => (
  <div className="gh-dashboard">
    <main className="gh-main">
      <TopBar
        title={title}
        subtitle={subtitle}
        onSearch={onSearch}
        onOpenNotifications={onOpenNotifications}
      />
      <div className="gh-content">{children}</div>
    </main>
  </div>
);
