/**
 * The systems the GreenHill app switcher offers, in the order it shows them.
 *
 * Addresses match the tiles on the GreenHill workspace so a user lands on the
 * same page whichever way they got there. `VITE_*_URL` overrides exist for
 * staging; the defaults are the deployments in use, compiled in rather than
 * left blank so a missing env file cannot ship a dead tile.
 */

import eidLogo from '../assets/systems/eid-logo.png';
import ismpLogo from '../assets/systems/ismp-logo.png';
import pmsLogo from '../assets/systems/pms-logo.png';

export type SystemId = 'ISMP' | 'PMS' | 'EID';

export interface SystemTile {
  id: SystemId;
  name: string;
  /** The system this page already is: named, marked, and not a link. */
  current: boolean;
  url: string;
  logo: string;
}

/**
 * Every name Auth may use for a system in `authorized_systems`, in one table.
 *
 * Auth sends the system's `name` verbatim: the short code for the systems it
 * was migrated to, and an older full name wherever a rename left one behind.
 * A tile is matched against its own names only, so adding a name is a change
 * here and nowhere else.
 */
export const SYSTEM_NAMES: Record<SystemId, readonly string[]> = {
  ISMP: [
    'ISMP',
    'Incident & Service Management Platform',
    'Incident Service Management',
    'Incident and Service Management',
    'Incident Management System',
  ],
  PMS: ['PMS', 'Procurement Management System', 'Procurement'],
  EID: ['EID', 'Executive Intelligence Dashboard', 'Executive Intelligence'],
};

/**
 * How a name from Auth is compared: surrounding space and any run of inner
 * space dropped, and letter case ignored, so `" PMS"`, `"pms"` and `"P M S"`'s
 * neighbours all agree.
 */
export function normaliseSystemName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** The names of every tile, already normalised, built once. */
const MATCH_NAMES: Record<SystemId, readonly string[]> = {
  ISMP: SYSTEM_NAMES.ISMP.map(normaliseSystemName),
  PMS: SYSTEM_NAMES.PMS.map(normaliseSystemName),
  EID: SYSTEM_NAMES.EID.map(normaliseSystemName),
};

const pmsUrl = 'https://167-99-103-237.sslip.io/';
const eidUrl = 'https://138.197.193.101';
const ismpUrl = 'https://ismp.greenhillacademy.ac.ug/';

function override(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : fallback;
}

export const SYSTEM_TILES: SystemTile[] = [
  {
    id: 'ISMP',
    name: 'Incident & Service Management',
    current: true,
    url: override(import.meta.env.VITE_ISMP_URL, ismpUrl),
    logo: ismpLogo,
  },
  {
    id: 'PMS',
    name: 'Procurement Management',
    current: false,
    url: override(import.meta.env.VITE_PMS_URL, pmsUrl),
    logo: pmsLogo,
  },
  {
    id: 'EID',
    name: 'Executive Intelligence',
    current: false,
    url: override(import.meta.env.VITE_EID_URL, eidUrl),
    logo: eidLogo,
  },
];

/**
 * The tiles this account may open, in switch order.
 *
 * Auth lists system names, and a system has been renamed before, so a tile
 * claims any name in its row of `SYSTEM_NAMES`. An empty list means auth
 * reported no systems, and the panel then offers only the workspace link.
 */
export function availableSystems(names: readonly string[]): SystemTile[] {
  const offered = new Set(
    names
      .filter((name) => typeof name === 'string')
      .map(normaliseSystemName)
      .filter((name) => name !== '')
  );
  if (offered.size === 0) return [];
  return SYSTEM_TILES.filter((tile) =>
    MATCH_NAMES[tile.id].some((name) => offered.has(name))
  );
}

/** Which generic line icon stands for a school Google app. */
export type GoogleAppIcon = 'mail' | 'calendar' | 'folder' | 'video' | 'cap';

export interface GoogleApp {
  id: string;
  /** The tile's caption, e.g. `Email`. */
  name: string;
  /** Everything up to the account, which is appended as `?authuser=`. */
  url: string;
  icon: GoogleAppIcon;
}

/**
 * The school Google apps offered to staff.
 *
 * `https://…/u/` is Google's account chooser path: with `?authuser=<address>`
 * the school account opens even when a personal Google account is also signed
 * in on the same browser. Without the hint Google would open whichever account
 * it used last, which for staff is often the wrong one.
 */
export const GOOGLE_APPS: GoogleApp[] = [
  { id: 'mail', name: 'Email', url: 'https://mail.google.com/mail/u/', icon: 'mail' },
  {
    id: 'calendar',
    name: 'Calendar',
    url: 'https://calendar.google.com/calendar/u/',
    icon: 'calendar',
  },
  { id: 'drive', name: 'Drive', url: 'https://drive.google.com/drive/u/', icon: 'folder' },
  { id: 'meet', name: 'Meet', url: 'https://meet.google.com/', icon: 'video' },
  {
    id: 'classroom',
    name: 'Classroom',
    url: 'https://classroom.google.com/u/',
    icon: 'cap',
  },
];

/** One app's address for this account; the address is escaped, never trusted. */
export function googleAppUrl(app: GoogleApp, email: string): string {
  return `${app.url}?authuser=${encodeURIComponent(email.trim())}`;
}

/**
 * Whether the school Google apps are offered.
 *
 * `VITE_SHOW_GOOGLE_APPS` turns them off for a deployment that does not use
 * Google Workspace; unset or blank means on, which is the normal case.
 */
export function googleAppsEnabled(): boolean {
  const value = String(import.meta.env.VITE_SHOW_GOOGLE_APPS ?? '')
    .trim()
    .toLowerCase();
  if (value === '') return true;
  return !['false', '0', 'off', 'no'].includes(value);
}

/** Auth's own account page: the profile tab of its workspace page. */
const ACCOUNT_PATH = '/profile';

/**
 * Where "My Account" goes, or "" when the deployment names no auth front end,
 * so the entry is left out rather than pointed at a guessed host.
 *
 * `VITE_AUTH_ACCOUNT_URL` overrides it; otherwise it is built from
 * `VITE_AUTH_LOGIN_URL`, which is the same auth front end the workspace comes
 * from.
 */
export function authAccountUrl(): string {
  const configured = override(import.meta.env.VITE_AUTH_ACCOUNT_URL, '');
  if (configured) return configured.replace(/\/$/, '');
  const login = override(import.meta.env.VITE_AUTH_LOGIN_URL, '');
  return login ? `${login.replace(/\/$/, '')}${ACCOUNT_PATH}` : '';
}

/** ISMP's own public reporting page, which needs no sign-in. */
export const REPORT_ISSUE_PATH = '/report';
