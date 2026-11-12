import { describe, it, expect } from 'vitest';
import {
  EMPTY_CONTACT,
  ROLE_MAX_LENGTH,
  contactRole,
  hasTwoNames,
  normalisePhone,
  validateContact,
  type ContactDraft,
} from './contact';

const FILLED: ContactDraft = {
  name: 'Mary Nakimuli',
  phone: '0772 123 456',
  email: '',
  role: 'Parent/guardian',
  roleOther: '',
  anonymous: false,
  consent: true,
};

describe('normalisePhone', () => {
  it('turns a local number into the stored form', () => {
    expect(normalisePhone('0772 123 456')).toBe('+256772123456');
    expect(normalisePhone('0772123456')).toBe('+256772123456');
    expect(normalisePhone('0772-123-456')).toBe('+256772123456');
  });

  it('keeps a number that already carries the country code', () => {
    expect(normalisePhone('+256 772 123 456')).toBe('+256772123456');
    expect(normalisePhone('256772123456')).toBe('+256772123456');
  });

  it('turns down anything that is not a Ugandan mobile number', () => {
    expect(normalisePhone('')).toBeNull();
    expect(normalisePhone('077212345')).toBeNull();
    expect(normalisePhone('+44772123456')).toBeNull();
    expect(normalisePhone('Mary')).toBeNull();
  });
});

describe('hasTwoNames', () => {
  it('needs a first and a last name', () => {
    expect(hasTwoNames('Mary Nakimuli')).toBe(true);
    expect(hasTwoNames('  Mary   Nakimuli  ')).toBe(true);
    expect(hasTwoNames('Mary')).toBe(false);
    expect(hasTwoNames('   ')).toBe(false);
  });
});

describe('validateContact', () => {
  it('asks for nothing at all on an anonymous report', () => {
    expect(validateContact({ ...EMPTY_CONTACT, anonymous: true })).toEqual({});
  });

  it('names every detail that is still missing', () => {
    expect(validateContact(EMPTY_CONTACT)).toEqual({
      name: 'Enter your first and last name.',
      phone: 'Enter a Ugandan phone number, e.g. 0772 123 456.',
      role: 'Choose one.',
      consent: 'Please agree so we can contact you.',
    });
  });

  it('leaves the email alone while it is empty', () => {
    expect(validateContact(FILLED)).toEqual({});
  });

  it('checks an email that was typed', () => {
    expect(validateContact({ ...FILLED, email: 'mary@' })).toEqual({
      email: 'Check the email address.',
    });
    expect(validateContact({ ...FILLED, email: 'mary@example.com' })).toEqual(
      {}
    );
  });

  it('takes a single name as not filled in', () => {
    expect(validateContact({ ...FILLED, name: 'Mary' })).toEqual({
      name: 'Enter your first and last name.',
    });
  });

  it('asks who the person is when they choose Other', () => {
    expect(validateContact({ ...FILLED, role: 'Other' })).toEqual({
      roleOther: 'Please tell us who you are.',
    });
    expect(
      validateContact({ ...FILLED, role: 'Other', roleOther: '   ' })
    ).toEqual({ roleOther: 'Please tell us who you are.' });
    expect(
      validateContact({ ...FILLED, role: 'Other', roleOther: 'Supplier' })
    ).toEqual({});
  });

  it('keeps what is written in for Other to 50 characters or fewer', () => {
    expect(
      validateContact({
        ...FILLED,
        role: 'Other',
        roleOther: 'x'.repeat(ROLE_MAX_LENGTH),
      })
    ).toEqual({});
    expect(
      validateContact({
        ...FILLED,
        role: 'Other',
        roleOther: 'x'.repeat(ROLE_MAX_LENGTH + 1),
      })
    ).toEqual({ roleOther: 'Keep this under 50 characters.' });
  });

  it('does not ask who they are for any other role', () => {
    expect(
      validateContact({ ...FILLED, role: 'Visitor', roleOther: '' })
    ).toEqual({});
  });

  it('sends what was written in as the role, or Other when it is blank', () => {
    expect(contactRole({ ...FILLED, role: 'Other', roleOther: ' Supplier ' })).toBe(
      'Supplier'
    );
    expect(contactRole({ ...FILLED, role: 'Other', roleOther: '' })).toBe('Other');
    expect(contactRole({ ...FILLED, role: 'Visitor', roleOther: 'ignored' })).toBe(
      'Visitor'
    );
  });

  it('asks for consent every time the details are shared', () => {
    expect(validateContact({ ...FILLED, consent: false })).toEqual({
      consent: 'Please agree so we can contact you.',
    });
  });
});
