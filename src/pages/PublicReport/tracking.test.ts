import { describe, expect, it } from 'vitest';
import {
  EMPTY_IDENTITY_DRAFT,
  canonicalStatus,
  identityFromDraft,
  identityFromReceipt,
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
  ticketNumber: 'INC-2026-0317',
  trackingCode: null,
  departmentName: 'Security',
  anonymous: false,
};

describe('normaliseTicket', () => {
  it('trims and uppercases what was typed', () => {
    expect(normaliseTicket('  inc-2026-0317 ')).toBe('INC-2026-0317');
  });
});

describe('validateIdentity', () => {
  it('asks for a name and phone when details were shared', () => {
    const found = validateIdentity(EMPTY_IDENTITY_DRAFT);

    expect(found.name).toBeTruthy();
    expect(found.phone).toBeTruthy();
    expect(found.code).toBeUndefined();
  });

  it('accepts a full name and a Ugandan number', () => {
    expect(
      validateIdentity({ ...EMPTY_IDENTITY_DRAFT, name: 'Mary Nakimuli', phone: '0772 123 456' })
    ).toEqual({});
  });

  it('ignores the name and phone when the person stayed anonymous', () => {
    expect(
      validateIdentity({ mode: 'anon', name: '', phone: '', code: 'K7P2QX' })
    ).toEqual({});
  });

  it('wants six letters or digits for the tracking code', () => {
    expect(
      validateIdentity({ mode: 'anon', name: '', phone: '', code: 'K7P2Q' }).code
    ).toBe('Enter the 6-character tracking code.');
    expect(
      validateIdentity({ mode: 'anon', name: '', phone: '', code: 'K7 2QX' }).code
    ).toBe('Enter the 6-character tracking code.');
  });
});

describe('identityFromDraft', () => {
  it('stores the phone the way the backend does', () => {
    expect(
      identityFromDraft({
        ...EMPTY_IDENTITY_DRAFT,
        name: 'Mary   Nakimuli',
        phone: '0772 123 456',
      })
    ).toEqual({ mode: 'named', name: 'Mary Nakimuli', phone: '+256772123456' });
  });

  it('uppercases the tracking code', () => {
    expect(
      identityFromDraft({ mode: 'anon', name: '', phone: '', code: 'k7p2qx' })
    ).toEqual({ mode: 'anon', code: 'K7P2QX' });
  });
});

describe('identityFromReceipt', () => {
  it('reuses the details typed for a named report', () => {
    expect(identityFromReceipt(NAMED_RECEIPT, CONTACT)).toEqual({
      mode: 'named',
      name: 'Mary Nakimuli',
      phone: '+256772123456',
    });
  });

  it('uses the tracking code of an anonymous report', () => {
    expect(
      identityFromReceipt(
        { ...NAMED_RECEIPT, anonymous: true, trackingCode: 'k7p2qx' },
        { ...CONTACT, anonymous: true }
      )
    ).toEqual({ mode: 'anon', code: 'K7P2QX' });
  });

  it('has nothing to reuse without a tracking code', () => {
    expect(
      identityFromReceipt(
        { ...NAMED_RECEIPT, anonymous: true, trackingCode: null },
        { ...CONTACT, anonymous: true }
      )
    ).toBeNull();
  });

  it('has nothing to reuse when the phone cannot be read', () => {
    expect(
      identityFromReceipt(NAMED_RECEIPT, { ...CONTACT, phone: '123' })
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
