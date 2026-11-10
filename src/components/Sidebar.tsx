import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  Bell,
  BookOpen,
  ChartColumn,
  ClipboardList,
  FileText,
  House,
  Inbox,
  LayoutDashboard,
  ListFilter,
  ScrollText,
  Settings,
  TriangleAlert,
  Users,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react';
import './sidebar.css';
import { StaffLogo } from './StaffLogo';

interface SidebarProps {
  activeItem?: string;
  onNavigate?: (item: string) => void;
  /** Phones only: whether the off-canvas drawer is showing. */
  open?: boolean;
  /** Phones only: closes the drawer. */
  onClose?: () => void;
}

export interface SidebarItem {
  key: string;
  label: string;
  icon: LucideIcon;
  path: string;
}

export const SIDEBAR_ITEMS: SidebarItem[] = [
  { key: 'home',             label: 'HOME',                   icon: House,           path: '/staff' },
  { key: 'dashboard',        label: 'Dashboard',              icon: LayoutDashboard, path: '/dashboard' },
  { key: 'action-queue',     label: 'Action Queue',           icon: Inbox,           path: '/officer' },
  { key: 'change-priority', label: 'Change ticket priority', icon: ListFilter,      path: '/change-ticket-priority' },
  { key: 'incidents',        label: 'Incidents',              icon: TriangleAlert,   path: '/incidents' },
  { key: 'service-requests', label: 'Service Request',        icon: Wrench,          path: '/request-service' },
  { key: 'my-requests',      label: 'My Requests',            icon: ClipboardList,   path: '/requests' },
  { key: 'reports',          label: 'Reports',                icon: ChartColumn,     path: '/reports' },
  { key: 'knowledge-base',   label: 'Knowledge Base',         icon: BookOpen,        path: '/faqs' },
  { key: 'team',             label: 'Team',                   icon: Users,           path: '/team' },
  { key: 'sla-escalations',  label: 'SLA Escalations',        icon: FileText,        path: '/sla-escalations' },
  { key: 'ticket-movements', label: 'Ticket Movements',        icon: ArrowLeftRight,  path: '/ticket-movements' },
  { key: 'audit-log',       label: 'Audit Log',               icon: ScrollText,      path: '/admin/audit-log' },
  { key: 'notifications',   label: 'Notifications',          icon: Bell,            path: '/notifications' },
  { key: 'settings',         label: 'Settings',               icon: Settings,        path: '/settings' },
];

export const Sidebar: React.FC<SidebarProps> = ({ activeItem, onNavigate, open = false, onClose }) => (
  <>
    <div
      className={`gh-sidebar-backdrop${open ? ' is-open' : ''}`}
      onClick={onClose}
      aria-hidden="true"
    />
    <aside id="gh-sidebar" className={`gh-sidebar${open ? ' is-open' : ''}`} aria-label="Main navigation">
      <button
        type="button"
        className="gh-sidebar-close"
        aria-label="Close navigation"
        onClick={onClose}
      >
        <X size={18} strokeWidth={2.2} aria-hidden="true" />
      </button>

      <div className="gh-sidebar-brand">
        <StaffLogo alt="ISMP logo" className="gh-sidebar-logo" />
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
            onClick={() => {
              onNavigate?.(key);
              onClose?.();
            }}
          >
            <span className="gh-sidebar-icon">
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="gh-sidebar-label">{label}</span>
          </Link>
        ))}
      </nav>
    </aside>
  </>
);
