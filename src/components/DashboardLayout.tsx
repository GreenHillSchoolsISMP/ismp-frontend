import React from 'react';
import { useLocation } from 'react-router-dom';
import { Sidebar, SIDEBAR_ITEMS } from './Sidebar';
import { TopBar } from './TopBar';
import '../pages/SupervisorDashboard/supervisorDashboard.css';

export const activeKeyForPath = (pathname: string): string | undefined => {
  if (pathname === '/') return 'home';
  return SIDEBAR_ITEMS.filter((item) => item.path !== '/' && (pathname === item.path || pathname.startsWith(`${item.path}/`)))
    .sort((a, b) => b.path.length - a.path.length)[0]?.key;
};

interface DashboardLayoutProps {
  title?: string;
  subtitle?: string;
  onSearch?: (value: string) => void;
  onOpenNotifications?: () => void;
  children: React.ReactNode;
}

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

export default DashboardLayout;
