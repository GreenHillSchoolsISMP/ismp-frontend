import React from 'react';
import { useLocation } from 'react-router-dom';
import { Sidebar, SIDEBAR_ITEMS } from './Sidebar';
import { TopBar } from './TopBar';
import '../pages/SupervisorDashboard/supervisorDashboard.css';

interface DashboardLayoutProps {
  title?: string;
  subtitle?: string;
  onSearch?: (value: string) => void;
  onOpenNotifications?: () => void;
  children: React.ReactNode;
}

/** Maps the current route back to its sidebar entry so the active pill follows the URL. */
export const activeKeyForPath = (pathname: string): string | undefined => {
  if (pathname === '/staff') return 'home';

  const candidates = SIDEBAR_ITEMS.filter(
    (item) => item.path !== '/staff' && (pathname === item.path || pathname.startsWith(`${item.path}/`)),
  ).sort((a, b) => b.path.length - a.path.length);

  return candidates[0]?.key;
};

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  title,
  subtitle,
  onSearch,
  onOpenNotifications,
  children,
}) => {
  const { pathname } = useLocation();

  return (
    <div className="gh-dashboard">
      <Sidebar activeItem={activeKeyForPath(pathname)} />
      <main className="gh-main">
        <TopBar title={title} subtitle={subtitle} onSearch={onSearch} onOpenNotifications={onOpenNotifications} />
        <div className="gh-content">{children}</div>
      </main>
    </div>
  );
};
