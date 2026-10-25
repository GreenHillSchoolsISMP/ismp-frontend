/** Where staff sign in. The public page never uses staff authentication. */
export const STAFF_SIGN_IN_PATH = '/login';

/** Screens the public page can show. */
export type PublicScreen = 'start' | 'categories' | 'form' | 'track' | 'notify';

/** Sidebar navigation targets. */
export type PublicNavKey = 'report' | 'track' | 'notify';

export interface PublicNavItem {
  key: PublicNavKey;
  label: string;
}

export const PUBLIC_NAV_ITEMS: readonly PublicNavItem[] = [
  { key: 'report', label: 'Report an incident' },
  { key: 'track', label: 'Track your report' },
  { key: 'notify', label: 'Notification settings' },
];

/**
 * The sidebar mirrors the current screen onto one of its three items: every
 * step of the reporting flow belongs to "Report an incident".
 */
export function navKeyForScreen(screen: PublicScreen): PublicNavKey {
  if (screen === 'track' || screen === 'notify') return screen;
  return 'report';
}
