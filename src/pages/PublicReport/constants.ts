/** Screens the public page can show. */
export type PublicScreen = 'start' | 'categories' | 'form' | 'track' | 'settings';

/** The two halves of the report form. Part 1 opens first. */
export type ReportPart = 1 | 2;

/** Fields shown on part 1 of the form, in reading order. */
export const PART_ONE_FIELDS = ['subcategory', 'campus', 'title'] as const;

/** Fields shown on part 2 of the form, in reading order. */
export const PART_TWO_FIELDS = ['location', 'description'] as const;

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
