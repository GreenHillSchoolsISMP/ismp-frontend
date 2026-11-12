/** Screens the public page can show. */
export type PublicScreen = 'start' | 'categories' | 'form' | 'track';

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
  'roleOther',
  'consent',
] as const;
