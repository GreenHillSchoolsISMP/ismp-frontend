import type { ComponentType } from 'react';
import {
  AlertTriangle,
  Bell,
  ClipboardList,
  HelpCircle,
  Home as HomeIcon,
  ScrollText,
  Settings,
  ShieldCheck,
  User,
  Wrench,
} from 'lucide-react';

export interface NavItemConfig {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number | string }>;
  end: boolean;
}

/**
 * Shared between the mobile bottom navigation and the desktop navbar so the
 * two can never drift apart.
 */
export const NAV_ITEMS: NavItemConfig[] = [
  { to: '/staff', label: 'Home', icon: HomeIcon, end: true },
  { to: '/requests', label: 'Requests', icon: ClipboardList, end: false },
  { to: '/notifications', label: 'Notifications', icon: Bell, end: false },
  { to: '/profile', label: 'Profile', icon: User, end: false },
];

export interface SideNavGroupConfig {
  label: string;
  items: NavItemConfig[];
}

/**
 * The full left-hand navigation, grouped the way the app is used: check on
 * existing requests, raise something new, then manage the account.
 *
 * Every entry points at a real route in `App.tsx`, so the rail is wired end to
 * end on both desktop and phones.
 */
export const SIDE_NAV_GROUPS: SideNavGroupConfig[] = [
  {
    label: 'Workspace',
    items: [
      { to: '/staff', label: 'Home', icon: HomeIcon, end: true },
      { to: '/requests', label: 'Dashboard', icon: ClipboardList, end: false },
      { to: '/notifications', label: 'Notifications', icon: Bell, end: false },
    ],
  },
  {
    label: 'Raise a request',
    items: [
      {
        to: '/report-incident',
        label: 'Report an incident',
        icon: AlertTriangle,
        end: false,
      },
      {
        to: '/request-service',
        label: 'Request a service',
        icon: Wrench,
        end: false,
      },
    ],
  },
  {
    label: 'Account',
    items: [
      { to: '/profile', label: 'Profile', icon: User, end: false },
      { to: '/settings', label: 'Settings', icon: Settings, end: false },
      { to: '/faqs', label: 'Help & FAQs', icon: HelpCircle, end: false },
    ],
  },
  {
    // Tracing who changed a ticket is an administrator job, so it sits on its
    // own instead of inside the everyday workspace entries.
    label: 'Administration',
    items: [
      { to: '/admin', label: 'Admin dashboard', icon: ShieldCheck, end: true },
      { to: '/admin/audit-log', label: 'Audit Log', icon: ScrollText, end: false },
    ],
  },
];
