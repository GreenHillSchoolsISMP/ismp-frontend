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
  /** Lower-case names auth may use for this system in `authorized_systems`. */
  aliases: string[];
}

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
    aliases: [
      'ismp',
      'incident service management',
      'incident and service management',
      'incident management system',
    ],
  },
  {
    id: 'PMS',
    name: 'Procurement Management',
    current: false,
    url: override(import.meta.env.VITE_PMS_URL, pmsUrl),
    logo: pmsLogo,
    aliases: ['pms', 'procurement management system', 'procurement'],
  },
  {
    id: 'EID',
    name: 'Executive Intelligence',
    current: false,
    url: override(import.meta.env.VITE_EID_URL, eidUrl),
    logo: eidLogo,
    aliases: ['eid', 'executive intelligence dashboard', 'executive intelligence'],
  },
];

/**
 * The tiles this account may open, in switch order.
 *
 * Auth lists system *names*, and a system has been renamed before, so a tile
 * claims any name in its alias list. An empty list means auth reported no
 * systems, and the panel then offers only the workspace link.
 */
export function availableSystems(names: readonly string[]): SystemTile[] {
  const offered = names
    .filter((name) => typeof name === 'string')
    .map((name) => name.trim().toLowerCase())
    .filter((name) => name !== '');
  if (offered.length === 0) return [];
  return SYSTEM_TILES.filter((tile) => tile.aliases.some((alias) => offered.includes(alias)));
}
