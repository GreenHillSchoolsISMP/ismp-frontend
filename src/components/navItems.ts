import type { ComponentType } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  ClipboardList,
  HelpCircle,
  Home as HomeIcon,
  LayoutDashboard,
  Boxes,
  CalendarDays,
  ListChecks,
  SlidersHorizontal,
  ScrollText,
  Settings,
  ShieldCheck,
  Tags,
  Users,
  Wrench,
} from 'lucide-react';
import {
  ADMIN_PAGE_ROLES,
  CERTIFICATE_PAGE_ROLES,
  DASHBOARD_PAGE_ROLES,
  ESCALATION_PAGE_ROLES,
  OFFICER_PAGE_ROLES,
  OVERVIEW_PAGE_ROLES,
  REPORTS_PAGE_ROLES,
  RESOURCE_PAGE_ROLES,
  WORKLOAD_PAGE_ROLES,
} from '../utils/roleAccess';

export interface NavItemConfig {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number | string }>;
  end: boolean;
}

/**
 * The one address every role can open without being redirected away from it.
 * Bare `/staff` sends a privileged role on to its own dashboard, so the Home
 * entry points here instead.
 */
export const HOME_PATH = '/staff/home';

/**
 * Shared between the mobile bottom navigation and the desktop navbar so the
 * two can never drift apart.
 */
export const NAV_ITEMS: NavItemConfig[] = [
  { to: HOME_PATH, label: 'Home', icon: HomeIcon, end: true },
  { to: '/requests', label: 'My tickets', icon: ClipboardList, end: false },
  { to: '/notifications', label: 'Notifications', icon: Bell, end: false },
];

/** What only an administrator manages. Each page is already guarded in `App.tsx`. */
const ADMINISTRATION_ITEMS: NavItemConfig[] = [
  { to: '/admin/audit-log', label: 'Audit Log', icon: ScrollText, end: false },
  { to: '/sla-configuration', label: 'SLA timers', icon: SlidersHorizontal, end: false },
  { to: '/admin/catalogue', label: 'Catalogue', icon: Tags, end: false },
  { to: '/admin/faqs', label: 'FAQ editor', icon: BookOpen, end: false },
];

export interface SideNavGroupConfig {
  label: string;
  items: NavItemConfig[];
}

/**
 * Pages only one part of the organisation owns. Each entry mirrors a route
 * guard in `App.tsx`, and the role lists come from `roleAccess.ts` so the menu
 * and the guard can never disagree.
 */
const WORKSPACE_ITEMS: { roles: string[]; item: NavItemConfig }[] = [
  {
    roles: OFFICER_PAGE_ROLES,
    item: { to: '/officer', label: 'Campus queue', icon: ListChecks, end: false },
  },
  {
    roles: OVERVIEW_PAGE_ROLES,
    item: { to: '/facilities-overview', label: 'Overview', icon: LayoutDashboard, end: true },
  },
  {
    roles: REPORTS_PAGE_ROLES,
    item: { to: '/facilities-reports', label: 'Reports & analytics', icon: BarChart3, end: true },
  },
  {
    roles: DASHBOARD_PAGE_ROLES,
    item: {
      to: '/dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      end: false,
    },
  },
  {
    roles: ESCALATION_PAGE_ROLES,
    item: {
      to: '/escalations',
      label: 'Escalated to me',
      icon: AlertTriangle,
      end: false,
    },
  },
  {
    roles: WORKLOAD_PAGE_ROLES,
    item: { to: '/team-workload', label: 'Team workload', icon: Users, end: false },
  },
  {
    roles: RESOURCE_PAGE_ROLES,
    item: { to: '/resources', label: 'Resource register', icon: Boxes, end: false },
  },
  {
    roles: RESOURCE_PAGE_ROLES,
    item: { to: '/bookings', label: 'Bookings & calendar', icon: CalendarDays, end: false },
  },
  {
    roles: RESOURCE_PAGE_ROLES,
    item: { to: '/issuance', label: 'Issuance & returns', icon: ArrowLeftRight, end: false },
  },
  {
    roles: RESOURCE_PAGE_ROLES,
    item: { to: '/work-orders', label: 'Work orders', icon: Wrench, end: false },
  },
  {
    roles: CERTIFICATE_PAGE_ROLES,
    item: { to: '/certificates', label: 'Certificates', icon: Award, end: false },
  },
  {
    roles: ADMIN_PAGE_ROLES,
    // `end` keeps it from lighting up on the admin pages that live under /admin.
    item: { to: '/admin', label: 'Dashboard', icon: ShieldCheck, end: true },
  },
];

/**
 * The full left-hand navigation, grouped the way the app is used: check on
 * existing requests, raise something new, then manage the account.
 *
 * Every entry points at a real route in `App.tsx`, so the rail is wired end to
 * end on both desktop and phones. The role-specific entries only appear for a
 * role the matching route guard lets through.
 */
export function sideNavGroupsForRole(role: string): SideNavGroupConfig[] {
  const roleWorkspaceItems = WORKSPACE_ITEMS.filter((entry) =>
    entry.roles.includes(role)
  ).map((entry) =>
    role === 'Administrator' && entry.item.to === '/dashboard'
      ? { ...entry.item, label: 'Manage tickets' }
      : entry.item
  );
  const pick = (...paths: string[]) =>
    paths
      .map((path) => roleWorkspaceItems.find((item) => item.to === path))
      .filter((item): item is NavItemConfig => Boolean(item));

  // Where you land and glance: home, the dashboards, the certificates still
  // waiting for a signature and notifications.
  const workspace: NavItemConfig[] = [
    { to: HOME_PATH, label: 'Home', icon: HomeIcon, end: true },
    ...pick('/admin', '/dashboard', '/facilities-overview').filter(
      (item) => item.to !== '/dashboard' || role !== 'Administrator'
    ),
    ...pick('/certificates'),
    { to: '/notifications', label: 'Notifications', icon: Bell, end: false },
  ];
  // Handling incidents and requests. Administrators reach /dashboard as "Manage tickets".
  const tickets: NavItemConfig[] = [
    { to: '/requests', label: 'My tickets', icon: ClipboardList, end: false },
    ...pick('/officer', '/dashboard', '/escalations', '/team-workload').filter(
      (item) => item.to !== '/dashboard' || role === 'Administrator'
    ),
  ];
  // Stock, rooms, loans and repairs.
  const resources = pick('/resources', '/bookings', '/issuance', '/work-orders');
  // Looking back at how the work went.
  const insights = pick('/facilities-reports');

  const groups: SideNavGroupConfig[] = [
    { label: 'Workspace', items: workspace },
    { label: 'Tickets', items: tickets },
    { label: 'Resources', items: resources },
    { label: 'Insights', items: insights },
  ].filter((group) => group.items.length > 0);

  return [
    ...groups,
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
    ...(ADMIN_PAGE_ROLES.includes(role)
      ? [{ label: 'Administration', items: ADMINISTRATION_ITEMS }]
      : []),
    {
      label: 'Account',
      items: [
        { to: '/settings', label: 'Settings', icon: Settings, end: false },
        { to: '/faqs', label: 'Help & FAQs', icon: HelpCircle, end: false },
      ],
    },
  ];
}

/**
 * The bar along the bottom of a phone: the pages each role uses most. Everyone
 * keeps Home and Notifications, and the rest is the role's own workspace, so an
 * officer reaches the queue and an administrator reaches the dashboard without
 * opening the menu. A role that signs completion certificates also gets
 * Certificates here, because the signature must never need a typed address.
 * Everything else stays in the menu.
 */
export function bottomNavForRole(role: string): NavItemConfig[] {
  const home = NAV_ITEMS[0];
  const myTickets = NAV_ITEMS[1];
  const notifications = NAV_ITEMS[2];

  const entry = (to: string, label?: string): NavItemConfig => {
    const found = WORKSPACE_ITEMS.find(
      (workspace) => workspace.item.to === to
    )!.item;
    return label ? { ...found, label } : found;
  };

  switch (role) {
    case 'Campus Action Officer':
      return [
        home,
        entry('/officer', 'Queue'),
        myTickets,
        entry('/certificates'),
        notifications,
      ];
    case 'Department Supervisor':
      return [
        home,
        entry('/dashboard'),
        entry('/officer', 'Queue'),
        entry('/certificates'),
        notifications,
      ];
    case 'Department Head':
      return [
        home,
        entry('/dashboard'),
        entry('/escalations', 'Escalated'),
        entry('/certificates'),
        notifications,
      ];
    case 'Administrator':
      return [
        home,
        entry('/admin'),
        { ...entry('/dashboard'), label: 'Tickets' },
        entry('/certificates'),
        notifications,
      ];
    default:
      return NAV_ITEMS;
  }
}
