import type { ReportDraft, ReportField } from './types';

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

/** The two halves of the report form. Part 1 opens first. */
export type ReportPart = 1 | 2;

/**
 * Every field the progress bar counts. The five required details span both
 * parts, so the bar keeps its meaning while the person moves between them.
 */
export const REPORT_FIELD_COUNT = 5;

/** Fields shown on part 1 of the form, in reading order. */
export const PART_ONE_FIELDS = ['title', 'subcategory', 'campus'] as const;

/** Fields shown on part 2 of the form, in reading order. */
export const PART_TWO_FIELDS = ['location', 'description'] as const;

/**
 * How long the "Part 1 complete" notice waits before part 2 opens by itself.
 * The only place this number is written down.
 */
export const PART1_NOTICE_SECONDS = 5;

/** Idle time after the last answer before that notice opens on its own. */
export const PART1_NOTICE_DELAY_MS = 1100;

/** The same, for a location reading, so the person can read the card first. */
export const PART1_GPS_NOTICE_DELAY_MS = 2500;

/**
 * How long the finished progress bar stays on part 2 before it fades away. The
 * green note appears straight away; only the bar needs the pause.
 */
export const PART2_BAR_FADE_DELAY_MS = 1100;

/** The answers offered by "I am a…" on the contact pop-up. */
export const CONTACT_ROLES = [
  'Parent/guardian',
  'Visitor',
  'Community member',
  'Other',
] as const;

/**
 * The contact pop-up's controls, in reading order, so the first thing that
 * needs an answer is also the first thing to take the caret.
 */
export const CONTACT_FIELDS = [
  'name',
  'phone',
  'email',
  'role',
  'consent',
] as const;

/** A field only counts as complete once it holds something usable. */
export function isFieldFilled(field: ReportField, draft: ReportDraft): boolean {
  if (field === 'title') return draft.title.trim().length > 0;
  if (field === 'description') return draft.description.trim().length > 0;
  if (field === 'location') return draft.location.trim().length > 0;
  if (field === 'campus') return draft.campusId.length > 0;
  return draft.subcategoryId.length > 0;
}

/**
 * While false, "Track your report" and "Notification settings" work from the
 * ticket number alone: the "Confirm it's you" pop-up is skipped and the
 * identity code stays in place for the day the backend can check it.
 */
export const PUBLIC_IDENTITY_CHECK_ENABLED = false;

/**
 * While false, "Notification settings" opens a short "coming soon" note
 * instead of the switches, and the settings card stays in the code for the day
 * the backend ships the endpoints behind it.
 */
export const PUBLIC_NOTIFICATIONS_ENABLED = false;

/** How many of the five required details are already filled in. */
export function filledCount(draft: ReportDraft): number {
  return (
    PART_ONE_FIELDS.filter((field) => isFieldFilled(field, draft)).length +
    PART_TWO_FIELDS.filter((field) => isFieldFilled(field, draft)).length
  );
}
