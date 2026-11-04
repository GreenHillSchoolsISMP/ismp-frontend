import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Sidebar, SIDEBAR_ITEMS } from './Sidebar';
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
  const [navOpen, setNavOpen] = useState(false);

  // Phone drawer: leave it behind on navigation, close on Escape, and keep the page still while it is open.
  useEffect(() => setNavOpen(false), [pathname]);
  useEffect(() => {
    if (!navOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNavOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [navOpen]);

  return (
    <div className="gh-dashboard">
      <Sidebar
        activeItem={activeKeyForPath(pathname)}
        open={navOpen}
        onClose={() => setNavOpen(false)}
      />
      <main className="gh-main">
        <TopBar
          title={title}
          subtitle={subtitle}
          onSearch={onSearch}
          onOpenNotifications={onOpenNotifications}
          onOpenMenu={() => setNavOpen(true)}
          menuOpen={navOpen}
        />
        <div className="gh-content">{children}</div>
      </main>
    </div>
  );
};
