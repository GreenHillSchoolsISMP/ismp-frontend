import { describe, expect, it } from 'vitest';
import {
  EMPTY_IDENTITY_DRAFT,
  canonicalStatus,
  identityFromDraft,
  identityFromReceipt,
  looksLikeTicket,
  normaliseTicket,
  stageOf,
} from './tracking';
import { validateIdentity } from './tracking';
import type { ContactDraft } from './contact';

const CONTACT: ContactDraft = {
  name: 'Mary Nakimuli',
  phone: '0772 123 456',
  email: 'mary@example.com',
  role: 'Parent/guardian',
  anonymous: false,
  consent: true,
};

const NAMED_RECEIPT = {
  ticketNumber: 'INC-20261028-0016',
  trackingCode: null,
  departmentName: 'Security',
  anonymous: false,
};

describe('normaliseTicket', () => {
  it('trims and uppercases what was typed', () => {
    expect(normaliseTicket('  inc-20261028-0016 ')).toBe('INC-20261028-0016');
  });
});

describe('looksLikeTicket', () => {
  it('accepts the numbers the backend mints', () => {
    expect(looksLikeTicket('INC-20261028-0016')).toBe(true);
    expect(looksLikeTicket('REQ-20261025-0009')).toBe(true);
  });

  it('accepts a number longer than four digits', () => {
    expect(looksLikeTicket('INC-20261028-12345')).toBe(true);
  });

  it('accepts lower case and stray spaces', () => {
    expect(looksLikeTicket('  inc-20261028-0016 ')).toBe(true);
    expect(looksLikeTicket('req-20261025-0009')).toBe(true);
  });

  it('rejects anything that is not a ticket number', () => {
    expect(looksLikeTicket('nope')).toBe(false);
    expect(looksLikeTicket('INC-2026-0317')).toBe(false);
    expect(looksLikeTicket('INC-20261028')).toBe(false);
    expect(looksLikeTicket('ABC-20261028-0016')).toBe(false);
    expect(looksLikeTicket('INC-20261028-001')).toBe(false);
  });
});

describe('validateIdentity', () => {
  it('asks for a name and contact detail when details were shared', () => {
    const found = validateIdentity(EMPTY_IDENTITY_DRAFT);

    expect(found.name).toBeTruthy();
    expect(found.proof).toBeTruthy();
    expect(found.code).toBeUndefined();
  });

  it('accepts a full name and a Ugandan phone number', () => {
    expect(
      validateIdentity({ ...EMPTY_IDENTITY_DRAFT, name: 'Mary Nakimuli', proof: '0772 123 456' })
    ).toEqual({});
  });

  it('accepts a full name and a valid email address', () => {
    expect(
      validateIdentity({
        ...EMPTY_IDENTITY_DRAFT,
        name: 'Mary Nakimuli',
        proof: 'mary@example.com',
      })
    ).toEqual({});
  });

  it('rejects a contact detail that is neither a phone number nor email', () => {
    expect(
      validateIdentity({
        ...EMPTY_IDENTITY_DRAFT,
        name: 'Mary Nakimuli',
        proof: 'not a contact',
      }).proof
    ).toBe('Enter the phone number or email you gave when reporting.');
  });

  it('ignores the name and contact detail when the person stayed anonymous', () => {
    expect(
      validateIdentity({ mode: 'anon', name: '', proof: '', code: 'K7M2-9QXA' })
    ).toEqual({});
  });

  it('wants the eight characters of a tracking code, written either way', () => {
    expect(
      validateIdentity({ mode: 'anon', name: '', proof: '', code: 'K7M2-9QX' }).code
    ).toBe('Enter your tracking code, e.g. ABCD-2345.');
    expect(
      validateIdentity({ mode: 'anon', name: '', proof: '', code: 'K7M2-9Q' }).code
    ).toBe('Enter your tracking code, e.g. ABCD-2345.');
  });

  it('accepts a tracking code without its hyphen, in any case', () => {
    expect(
      validateIdentity({ mode: 'anon', name: '', proof: '', code: 'k7m29qxa' })
    ).toEqual({});
    expect(
      validateIdentity({ mode: 'anon', name: '', proof: '', code: 'K7M2 9QXA' })
    ).toEqual({});
  });
});

describe('identityFromDraft', () => {
  it('stores a phone proof the way the backend does', () => {
    expect(
      identityFromDraft({
        ...EMPTY_IDENTITY_DRAFT,
        name: 'Mary   Nakimuli',
        proof: '0772 123 456',
      })
    ).toEqual({ mode: 'named', name: 'Mary Nakimuli', proof: '+256772123456' });
  });

  it('stores an email proof without changing it', () => {
    expect(
      identityFromDraft({
        ...EMPTY_IDENTITY_DRAFT,
        name: 'Mary Nakimuli',
        proof: ' mary@example.com ',
      })
    ).toEqual({ mode: 'named', name: 'Mary Nakimuli', proof: 'mary@example.com' });
  });

  it('writes the tracking code the way the backend mints it', () => {
    expect(
      identityFromDraft({ mode: 'anon', name: '', proof: '', code: 'k7m2qxa9' })
    ).toEqual({ mode: 'anon', code: 'K7M2-QXA9' });
    expect(
      identityFromDraft({ mode: 'anon', name: '', proof: '', code: ' k7m2-9qxa ' })
    ).toEqual({ mode: 'anon', code: 'K7M2-9QXA' });
  });
});

describe('identityFromReceipt', () => {
  it('reuses the details typed for a named report', () => {
    expect(identityFromReceipt(NAMED_RECEIPT, CONTACT)).toEqual({
      mode: 'named',
      name: 'Mary Nakimuli',
      proof: '+256772123456',
    });
  });

  it('reuses email when a named report has no valid phone number', () => {
    expect(
      identityFromReceipt(NAMED_RECEIPT, { ...CONTACT, phone: '' })
    ).toEqual({
      mode: 'named',
      name: 'Mary Nakimuli',
      proof: 'mary@example.com',
    });
  });

  it('has nothing to reuse for an anonymous report without a code', () => {
    expect(
      identityFromReceipt(
        { ...NAMED_RECEIPT, anonymous: true },
        { ...CONTACT, anonymous: true }
      )
    ).toBeNull();
  });

  it('reuses the tracking code when the backend sent one', () => {
    expect(
      identityFromReceipt(
        { ...NAMED_RECEIPT, anonymous: true, trackingCode: 'k7m2-9qxa' },
        { ...CONTACT, anonymous: true }
      )
    ).toEqual({ mode: 'anon', code: 'K7M2-9QXA' });
  });

  it('falls back to email when the phone cannot be read', () => {
    expect(
      identityFromReceipt(NAMED_RECEIPT, { ...CONTACT, phone: '123' })
    ).toEqual({
      mode: 'named',
      name: 'Mary Nakimuli',
      proof: 'mary@example.com',
    });
  });

  it('has nothing to reuse when neither phone nor email is present', () => {
    expect(
      identityFromReceipt(NAMED_RECEIPT, { ...CONTACT, phone: '', email: '' })
    ).toBeNull();
  });
});

describe('canonicalStatus', () => {
  it('keeps the four steps as they are', () => {
    expect(canonicalStatus('Reported')).toBe('Reported');
    expect(canonicalStatus('In Progress')).toBe('In progress');
    expect(canonicalStatus('On Hold')).toBe('On hold');
    expect(canonicalStatus('Resolved')).toBe('Resolved');
  });

  it('shows waiting work as on hold', () => {
    expect(canonicalStatus('Awaiting Info')).toBe('On hold');
    expect(canonicalStatus('Pending Parts')).toBe('On hold');
  });

  it('ignores case and stray separators', () => {
    expect(canonicalStatus('in_progress')).toBe('In progress');
    expect(canonicalStatus(' ON-HOLD ')).toBe('On hold');
  });

  it('treats a status it does not know as just reported', () => {
    expect(canonicalStatus('escalated')).toBe('Reported');
  });
});

describe('stageOf', () => {
  it('numbers the steps from zero', () => {
    expect(stageOf('Reported')).toBe(0);
    expect(stageOf('In progress')).toBe(1);
    expect(stageOf('On hold')).toBe(2);
    expect(stageOf('Resolved')).toBe(3);
  });
});
