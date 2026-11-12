/** What the contact pop-up asks for, and how it is checked. */

export interface ContactDraft {
  name: string;
  phone: string;
  email: string;
  /** One of `CONTACT_ROLES`. */
  role: string;
  /** Who they are, written in when `role` is "Other". */
  roleOther: string;
  /** True when the person chose "Stay anonymous". */
  anonymous: boolean;
  /** True when the Data Protection consent box is ticked. */
  consent: boolean;
}

/** Everything the contact pop-up can object to. */
export type ContactField =
  | 'name'
  | 'phone'
  | 'email'
  | 'role'
  | 'roleOther'
  | 'consent';

/** The typed half of the contact details. */
export type ContactTextField =
  | 'name'
  | 'phone'
  | 'email'
  | 'role'
  | 'roleOther';

/** Problems shown under the matching control. */
export type ContactErrors = Partial<Record<ContactField, string>>;

export const EMPTY_CONTACT: ContactDraft = {
  name: '',
  phone: '',
  email: '',
  role: '',
  roleOther: '',
  anonymous: false,
  consent: false,
};

/**
 * Ugandan numbers as the backend stores them: `+256` followed by the nine
 * digits, whether the person typed `07…`, `256…` or `+256…`.
 */
export function normalisePhone(value: string): string | null {
  const digits = value.replace(/[\s-]/g, '');
  if (/^0\d{9}$/.test(digits)) return `+256${digits.slice(1)}`;
  if (/^\+256\d{9}$/.test(digits)) return digits;
  if (/^256\d{9}$/.test(digits)) return `+${digits}`;
  return null;
}

/** A name only counts once it holds a first and a last name. */
export function hasTwoNames(value: string): boolean {
  return value.trim().split(/\s+/).filter(Boolean).length >= 2;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL.test(value.trim());
}

/** The longest role the backend will take. */
export const ROLE_MAX_LENGTH = 50;

/** The answer that opens a box to write in who the person is. */
export const OTHER_ROLE = 'Other';

/**
 * What is sent and shown as "I am a…": the chosen answer, or, for "Other",
 * what the person wrote in.
 */
export function contactRole(contact: ContactDraft): string {
  if (contact.role !== OTHER_ROLE) return contact.role;
  return contact.roleOther.trim() || OTHER_ROLE;
}

/**
 * Checks the contact details before they leave the browser. An anonymous
 * report carries no contact details at all, so there is nothing to object to.
 * People only get here by choosing to share their details, and the consent box
 * is what the backend asks for as soon as any of them is given.
 */
export function validateContact(contact: ContactDraft): ContactErrors {
  const found: ContactErrors = {};
  if (contact.anonymous) return found;

  if (!hasTwoNames(contact.name)) {
    found.name = 'Enter your first and last name.';
  }
  if (!normalisePhone(contact.phone)) {
    found.phone = 'Enter a Ugandan phone number, e.g. 0772 123 456.';
  }
  if (contact.email.trim() && !isValidEmail(contact.email)) {
    found.email = 'Check the email address.';
  }
  if (!contact.role) {
    found.role = 'Choose one.';
  } else if (contact.role === OTHER_ROLE) {
    const who = contact.roleOther.trim();
    if (!who) {
      found.roleOther = 'Please tell us who you are.';
    } else if (who.length > ROLE_MAX_LENGTH) {
      found.roleOther = `Keep this under ${ROLE_MAX_LENGTH} characters.`;
    }
  }
  if (!contact.consent) {
    found.consent = 'Please agree so we can contact you.';
  }
  return found;
}
