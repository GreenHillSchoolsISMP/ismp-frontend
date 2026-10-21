import React from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  Bell,
  BookOpen,
  ClipboardList,
  Clock,
  Home,
  LayoutDashboard,
  Settings,
  Users,
  Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import ismpLogo from '../assets/ISMPlog.jpeg';
import './sidebar.css';

export interface SidebarItem {
  key: string;
  label: string;
  icon: LucideIcon;
  path: string;
}

export const SIDEBAR_ITEMS: SidebarItem[] = [
  { key: 'home', label: 'HOME', icon: Home, path: '/' },
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
  { key: 'change-priority', label: 'Change ticket priority', icon: ArrowUpDown, path: '/change-ticket-priority' },
  { key: 'incidents', label: 'Incidents', icon: AlertTriangle, path: '/incidents' },
  { key: 'service-requests', label: 'Service Request', icon: Wrench, path: '/request-service' },
  { key: 'my-requests', label: 'My Requests', icon: ClipboardList, path: '/requests' },
  { key: 'reports', label: 'Reports', icon: BarChart3, path: '/reports' },
  { key: 'knowledge-base', label: 'Knowledge Base', icon: BookOpen, path: '/faqs' },
  { key: 'team', label: 'Team', icon: Users, path: '/team' },
  { key: 'sla-escalations', label: 'SLA Escalations', icon: Clock, path: '/sla-escalations' },
  { key: 'notifications', label: 'Notifications', icon: Bell, path: '/notifications' },
  { key: 'settings', label: 'Settings', icon: Settings, path: '/settings' },
];

interface SidebarProps {
  activeItem?: string;
  onNavigate?: (key: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeItem, onNavigate }) => {
  const location = useLocation();
    
  // To avoid shadowing the sidebar for the Admin dashboard

  if (location.pathname.startsWith('/admin')) {
    return null;
  }

  return ( 

  <aside className="gh-sidebar">
    <div className="gh-sidebar-brand">
      <img className="gh-sidebar-logo" src={ismpLogo} alt="ISMP logo" />
      <span className="gh-sidebar-brand-name">ISMP</span>
    </div>

    <nav className="gh-sidebar-nav">
      {SIDEBAR_ITEMS.map(({ key, label, icon: Icon, path }) => (
        <Link
          key={key}
          to={path}
          data-testid={`nav-${key}`}
          title={label}
          aria-label={label}
          aria-current={activeItem === key ? 'page' : undefined}
          className={`gh-sidebar-item ${activeItem === key ? 'active' : ''}`}
          onClick={() => onNavigate?.(key)}
        >
          <span className="gh-sidebar-icon">
            <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="gh-sidebar-label">{label}</span>
        </Link>
      ))}
    </nav>
  </aside>
);
};
export default Sidebar;
