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
 * ISMP is always drawn: this page *is* ISMP, so a tile saying "You're here" is
 * never wrong and the grid is never empty. Every other system is drawn only
 * when Auth's `authorized_systems` names it, since a tile the account may not
 * open is a dead end.
 *
 * Auth lists system names, and a system has been renamed before, so a tile
 * claims any name in its row of `SYSTEM_NAMES`.
 */
export function availableSystems(
  names: readonly string[] | null | undefined
): SystemTile[] {
  // A page test may hand in a partial session, where the list is missing.
  const offered = new Set(
    (Array.isArray(names) ? names : [])
      .filter((name): name is string => typeof name === 'string')
      .map(normaliseSystemName)
      .filter((name) => name !== '')
  );
  return SYSTEM_TILES.filter(
    (tile) => tile.current || MATCH_NAMES[tile.id].some((name) => offered.has(name))
  );
}

/** Which generic line icon stands for a Google app. */
export type GoogleAppIcon = 'mail' | 'calendar';

export interface GoogleApp {
  id: string;
  /** The tile's caption, e.g. `Email`. */
  name: string;
  /** The app's own address; the account chooser continues to it. */
  url: string;
  icon: GoogleAppIcon;
}

/**
 * The Google apps offered in the switcher, in the order they are shown.
 *
 * These are the app roots, without Google's `…/u/` account path: that path
 * answers the bare address with a page Google does not have (a 404), so the
 * account is chosen first and Google then continues on to the app root.
 */
export const GOOGLE_APPS: GoogleApp[] = [
  { id: 'mail', name: 'Email', url: 'https://mail.google.com/mail/', icon: 'mail' },
  {
    id: 'calendar',
    name: 'Calendar',
    url: 'https://calendar.google.com/calendar/',
    icon: 'calendar',
  },
];

/** Google's account chooser: pick the account here, then continue to the app. */
const GOOGLE_ACCOUNT_CHOOSER = 'https://accounts.google.com/AccountChooser';

/**
 * One app's address for this account.
 *
 * The chooser is asked for the school address and sent on to the app
 * afterwards, so the right account opens whether or not it is already signed
 * in on this device. Both values are escaped: the address comes from the
 * session and the app address contains characters that would otherwise end
 * the query early.
 */
export function googleAppUrl(app: GoogleApp, email: string): string {
  const account = encodeURIComponent(email.trim());
  const continueTo = encodeURIComponent(app.url);
  return `${GOOGLE_ACCOUNT_CHOOSER}?Email=${account}&continue=${continueTo}`;
}

/**
 * Whether the Google apps are offered.
 *
 * `VITE_SHOW_GOOGLE_APPS` turns them off for a deployment that does not use
 * Google Workspace; unset or blank means on, which is the normal case. Any
 * account with an address sees them -- there is no domain test.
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

/**
 * Sends the browser to Auth's account page, where the name and photo live.
 * Does nothing when the deployment names no auth front end.
 */
export function openAccountPage(): void {
  const url = authAccountUrl();
  if (url) window.location.assign(url);
}

/** ISMP's own public reporting page, which needs no sign-in. */
export const REPORT_ISSUE_PATH = '/report';
