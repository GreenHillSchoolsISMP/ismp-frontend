import type { ComponentType } from 'react';
import { Bell, ClipboardList, Home as HomeIcon, User } from 'lucide-react';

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
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  { to: '/requests', label: 'Requests', icon: ClipboardList, end: false },
  { to: '/notifications', label: 'Notifications', icon: Bell, end: false },
  { to: '/profile', label: 'Profile', icon: User, end: false },
];
